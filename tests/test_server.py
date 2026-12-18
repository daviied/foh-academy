"""API tests. Run: python tests/test_server.py"""
import http.cookiejar, json, os, socket, subprocess, sys, tempfile, time, unittest, urllib.error, urllib.request as ur
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    PORT = s.getsockname()[1]
URL = f"http://127.0.0.1:{PORT}/"


class Client:
    def __init__(self):
        self.o = ur.build_opener(ur.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def __call__(self, method, path, body=None, ctype="application/json"):
        r = ur.Request(URL + path, method=method, data=None if body is None else json.dumps(body).encode(), headers={"Content-Type": ctype})
        try:
            with self.o.open(r) as x:
                raw, code = x.read(), x.status
        except urllib.error.HTTPError as e:
            raw, code = e.read(), e.code
        try:
            return code, json.loads(raw)
        except ValueError:
            return code, raw


def step(**k):
    return {"kind": "do", "title": "Gain", "text": "Set it", "strict": True, "route": [{"c": "enc:0:turn", "l": "Gain", "n": 1}],
            "checks": [{"p": "mix.ha.0.g", "op": "range", "v": 30, "lo": 28, "hi": 32, "label": "Gain", "want": "28 to 32"}], "after": [["mix.ha.0.g", 30]], **k}


class Api(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        env = {**os.environ, "ADMIN_PASSWORD": "admin-test-1", "PORT": str(PORT), "HOST": "127.0.0.1", "DATA_DIR": cls.dir.name, "PYTHONDONTWRITEBYTECODE": "1"}
        cls.p = subprocess.Popen([sys.executable, str(ROOT / "server.py")], env=env, stdout=subprocess.DEVNULL)
        for _ in range(100):
            try:
                ur.urlopen(URL + "healthz")
                break
            except OSError:
                time.sleep(.1)
        cls.admin = Client()
        assert cls.admin("POST", "api/login", {"username": "Admin", "password": "admin-test-1"})[0] == 200
        cls.user = Client()
        assert cls.user("POST", "api/register", {"name": "Sam", "username": "sam", "password": "learner-1"})[0] == 200

    @classmethod
    def tearDownClass(cls):
        cls.p.terminate()
        cls.p.wait()
        cls.dir.cleanup()

    def lesson(self, steps, **k):
        c = self.admin("POST", "api/admin/courses", {"title": "T"})[1]["id"]
        self.admin("POST", f"api/admin/courses/{c}", {"published": 1})
        code, r = self.admin("POST", f"api/admin/courses/{c}/lessons", {"title": "L", "steps": steps, "published": 1, **k})
        self.assertEqual(code, 200, r)
        return r["id"]

    def test_seed(self):
        cs = self.user("GET", "api/courses")[1]
        self.assertGreaterEqual(len(cs), 2)
        self.assertTrue(all(c["lessons"] for c in cs[:2]))

    def test_access(self):
        no = Client()
        for p in ("api/me", "api/courses", "api/admin/users", "js/app.js", "sim/index.html"):
            self.assertEqual(no("GET", p)[0], 401, p)
        for m, p in (("GET", "api/admin/users"), ("GET", "api/admin/results"), ("POST", "api/admin/settings"), ("DELETE", "api/admin/courses/1"), ("GET", "js/admin.js"), ("GET", "admin.html")):
            self.assertEqual(self.user(m, p, {} if m == "POST" else None)[0], 403, p)
        for p in ("../server.py", "%2e%2e/server.py", "data/academy.db", "seed.json"):
            self.assertIn(no("GET", p)[0], (401, 404), p)
        self.assertEqual(no("POST", "api/login", {"username": "admin", "password": "x"}, "text/plain")[0], 415)

    def test_accounts(self):
        c = Client()
        self.assertEqual(c("POST", "api/register", {"name": "A", "username": "SAM", "password": "learner-2"})[0], 409)
        self.assertEqual(c("POST", "api/register", {"name": "A", "username": "abc", "password": "short"})[0], 400)
        self.assertEqual(c("POST", "api/register", {"name": "A", "username": "abc", "password": "learner-2", "role": "admin"})[0], 200)
        self.assertEqual(c("GET", "api/me")[1]["role"], "learner")
        uid = c("GET", "api/me")[1]["id"]
        self.admin("POST", f"api/admin/users/{uid}", {"password": "temporary-1"})
        self.assertEqual(c("GET", "api/me")[0], 401)
        c("POST", "api/login", {"username": "abc", "password": "temporary-1"})
        self.assertEqual(c("GET", "api/courses")[0], 403)
        self.assertEqual(c("POST", "api/me", {"current": "temporary-1", "password": "learner-3"})[0], 200)
        self.assertEqual(c("GET", "api/courses")[0], 200)
        self.admin("POST", f"api/admin/users/{uid}", {"active": 0})
        self.assertEqual(c("GET", "api/me")[0], 401)
        self.assertEqual(self.admin("DELETE", "api/admin/users/1")[0], 400)

    def test_signup_switch(self):
        self.admin("POST", "api/admin/settings", {"signup": False})
        self.assertEqual(Client()("POST", "api/register", {"name": "B", "username": "bbb", "password": "learner-2"})[0], 403)
        self.admin("POST", "api/admin/settings", {"signup": True})

    def test_login_limit(self):
        c = Client()
        codes = [c("POST", "api/login", {"username": "nobody", "password": "x"})[0] for _ in range(9)]
        self.assertEqual(codes, [401] * 8 + [429])

    def test_grading(self):
        quiz = {"kind": "quiz", "title": "Q", "text": "?", "choices": ["a", "b"], "answer": 1}
        i = self.lesson([{"kind": "info", "title": "Read", "text": "x"}, step(), step(), step(strict=False), quiz], **{"pass": 70})
        t = self.user("POST", f"api/lessons/{i}/test", {})[1]
        self.assertEqual(len(t["steps"]), 4)
        for k in ("answer", "checks", "after", "route", "hint"):
            self.assertNotIn(k, t["steps"][0])
            self.assertNotIn(k, t["steps"][3])
        go = lambda n, **k: self.user("POST", f"api/tests/{t['attempt']}", {"i": n, **k})
        good = {"seen": {"mix.ha.0.g": 31}, "texts": {"mix.ha.0.g": "31"}}
        self.assertIsNone(go(0, **good, changed=[["mix.ha.0.g", "Gain"]])[1]["fix"])
        self.assertEqual(go(0, **good)[0], 409)
        self.assertEqual(go(1, **good, changed=[["mix.st.3.mute", "CH 4 mute"]])[1]["fix"], [["mix.ha.0.g", 30]])
        self.assertIsNone(go(2, **good, changed=[["mix.st.3.mute", "CH 4 mute"]])[1]["fix"])
        r = go(3, answer=1)[1]["result"]
        self.assertEqual((r["score"], r["passed"], [x["ok"] for x in r["detail"]]), (75, True, [True, False, True, True]))
        self.assertEqual(go(3, answer=1)[0], 404)
        self.assertEqual(self.admin("POST", f"api/tests/{t['attempt']}", {"i": 0})[0], 404)
        t = self.user("POST", f"api/lessons/{i}/test", {})[1]
        for n, bad in enumerate(({"seen": {"mix.ha.0.g": 33}}, {"seen": {"mix.ha.0.g": True}}, {})):
            self.assertIsNotNone(self.user("POST", f"api/tests/{t['attempt']}", {"i": n, **bad})[1]["fix"])
        self.assertEqual(self.user("POST", f"api/tests/{t['attempt']}", {"i": 3, "answer": "1"})[1]["result"]["score"], 0)

    def test_lesson_rules(self):
        c = self.admin("POST", "api/admin/courses", {"title": "R"})[1]["id"]
        new = lambda **k: self.admin("POST", f"api/admin/courses/{c}/lessons", {"title": "L", **k})
        self.assertEqual(new(published=1)[0], 400)
        self.assertEqual(new(steps=[step(checks=[])], published=1)[0], 400)
        for p in ("mix.__proto__.x", "ui.pg", "constructor", "mix"):
            self.assertEqual(new(steps=[step(checks=[{"p": p, "op": "eq", "v": 1}])])[0], 400, p)
        i = new(steps=[step()])[1]["id"]
        self.assertEqual(self.user("GET", f"api/lessons/{i}")[0], 404)
        l = self.admin("GET", f"api/admin/lessons/{i}")[1]
        self.assertEqual(self.admin("POST", f"api/admin/lessons/{i}", {"title": "New", "base": l["updated"]})[0], 200)
        self.assertEqual(self.admin("POST", f"api/admin/lessons/{i}", {"title": "Old", "base": l["updated"]})[0], 409)
        x = self.admin("GET", f"api/admin/courses/{c}/export")[1]
        n = self.admin("POST", "api/admin/courses/import", x)[1]["id"]
        self.assertEqual(self.admin("GET", f"api/admin/courses/{n}/export")[1]["lessons"], x["lessons"])


if __name__ == "__main__":
    unittest.main()
