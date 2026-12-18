"""FOH Academy server: accounts, courses, lessons, grading, static files. Python standard library only."""
import gzip, hashlib, hmac, json, os, re, secrets, sqlite3, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
ROOT = HERE / "static"
DATA = Path(os.environ.get("DATA_DIR") or HERE / "data")
ADMIN_USER = (os.environ.get("ADMIN_USER") or "admin").strip().lower()
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "")
DAYS = int(os.environ.get("SESSION_DAYS") or 30)
PROXY = os.environ.get("TRUST_PROXY", "0") == "1"
PORT = int(os.environ.get("PORT") or 8080)
COOKIE = "academy_session"
MIN_PW = 8
PUBLIC = {"/login.html", "/app.css", "/js/login.js", "/js/ui.js", "/manifest.webmanifest", "/sw.js"}
ADMIN_ONLY = {"/admin.html", "/js/admin.js", "/js/editor.js"}
TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
         ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json",
         ".txt": "text/plain; charset=utf-8"}
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; "
       "manifest-src 'self'; worker-src 'self'; frame-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'self'")
# Only files that exist at start-up are served, so a request cannot leave the static folder.
FILES = {"/" + p.relative_to(ROOT).as_posix(): p for p in ROOT.rglob("*") if p.is_file() and p.suffix in TYPES}
cache, cache_lock = {}, threading.Lock()


def now():
    return int(time.time())


class Err(Exception):
    def __init__(self, code, text):
        self.code, self.text = code, text


# ---------------------------------------------------------------- database
SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, name TEXT NOT NULL, pw TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'learner', active INTEGER NOT NULL DEFAULT 1, must_change INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL, seen INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, exp INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS courses(id INTEGER PRIMARY KEY, title TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', color INTEGER NOT NULL DEFAULT 6,
  published INTEGER NOT NULL DEFAULT 0, pos INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS lessons(id INTEGER PRIMARY KEY, course INTEGER NOT NULL REFERENCES courses ON DELETE CASCADE, title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '', minutes INTEGER NOT NULL DEFAULT 5, practice INTEGER NOT NULL DEFAULT 1, test INTEGER NOT NULL DEFAULT 1,
  pass INTEGER NOT NULL DEFAULT 80, published INTEGER NOT NULL DEFAULT 0, pos INTEGER NOT NULL DEFAULT 0,
  start TEXT NOT NULL DEFAULT '"demo"', steps TEXT NOT NULL DEFAULT '[]', updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY, user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  lesson INTEGER NOT NULL REFERENCES lessons ON DELETE CASCADE, mode TEXT NOT NULL, score INTEGER, passed INTEGER, hints INTEGER NOT NULL DEFAULT 0,
  started INTEGER NOT NULL, finished INTEGER, snap TEXT, detail TEXT NOT NULL DEFAULT '[]');
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS a_user ON attempts(user, lesson);
CREATE INDEX IF NOT EXISTS l_course ON lessons(course, pos);
"""
db_lock = threading.RLock()
db = None


def q(sql, *a):
    with db_lock:
        return [dict(r) for r in db.execute(sql, a).fetchall()]


def one(sql, *a):
    r = q(sql, *a)
    return r[0] if r else None


def run(sql, *a):
    with db_lock, db:
        c = db.execute(sql, a)
        return c.lastrowid if sql.startswith("INSERT") else c.rowcount


def setting(k, d=""):
    r = one("SELECT v FROM settings WHERE k=?", k)
    return r["v"] if r else d


# ---------------------------------------------------------------- passwords and sessions
pw_gate = threading.BoundedSemaphore(4)  # scrypt uses 16 MB for each call


def scrypt(pw, salt):
    with pw_gate:
        return hashlib.scrypt(pw.encode("utf-8", "replace"), salt=salt, n=2 ** 14, r=8, p=1, dklen=32)


def hash_pw(pw):
    salt = secrets.token_bytes(16)
    return salt.hex() + "$" + scrypt(pw, salt).hex()


def check_pw(pw, stored):
    salt, _, h = stored.partition("$")
    return hmac.compare_digest(scrypt(pw, bytes.fromhex(salt)).hex(), h)


DUMMY = hash_pw(secrets.token_hex(8))  # an unknown name takes the same time as a wrong password


def token_id(t):
    return hashlib.sha256(t.encode("utf-8", "replace")).hexdigest()


def new_session(uid):
    t = secrets.token_urlsafe(32)
    run("DELETE FROM sessions WHERE exp<?", now())
    run("INSERT INTO sessions VALUES(?,?,?)", token_id(t), uid, now() + DAYS * 86400)
    run("UPDATE users SET seen=? WHERE id=?", now(), uid)
    return t


class Limiter:
    def __init__(self, each, total, span):
        self.each, self.total, self.span, self.t, self.lock = each, total, span, {}, threading.Lock()

    def blocked(self, key):
        with self.lock:
            old = time.monotonic() - self.span
            self.t = {k: v for k, v in ((k, [x for x in v if x > old]) for k, v in self.t.items()) if v}
            return len(self.t.get(key, ())) >= self.each or sum(map(len, self.t.values())) >= self.total

    def hit(self, key):
        with self.lock:
            self.t.setdefault(key, []).append(time.monotonic())

    def clear(self, key):
        with self.lock:
            self.t.pop(key, None)


login_user = Limiter(8, 500, 900)      # failed logins for one name from one address
login_ip = Limiter(40, 500, 900)       # failed logins from one address
signup_ip = Limiter(40, 200, 3600)     # a full class can sign up from one network


# ---------------------------------------------------------------- validation
def text(d, k, hi, lo=0, default=""):
    v = d.get(k, default)
    if not isinstance(v, str):
        raise Err(400, f"'{k}' must be text.")
    v = v.strip()
    if len(v) < lo:
        raise Err(400, f"Enter a {k}.")
    return v[:hi]


def num(d, k, lo, hi, default):
    v = d.get(k, default)
    if not isinstance(v, (int, float)) or v != v:
        raise Err(400, f"'{k}' must be a number.")
    return int(min(hi, max(lo, v)))


def password(v):
    if not isinstance(v, str) or len(v) < MIN_PW:
        raise Err(400, f"Use a password with {MIN_PW} characters or more.")
    if len(v) > 200:
        raise Err(400, "The password is too long.")
    return v


def add_user(d, role="learner", must=0):
    name, u, pw = text(d, "name", 60, 1), text(d, "username", 41).lower(), password(d.get("password"))
    if not re.fullmatch(r"[a-z0-9][a-z0-9._@+-]{2,39}", u):
        raise Err(400, "Use 3 to 40 letters, digits or . _ - @ for the username.")
    if one("SELECT 1 FROM users WHERE username=?", u):
        raise Err(409, "That username is not available.")
    try:
        return run("INSERT INTO users(username,name,pw,role,must_change,created) VALUES(?,?,?,?,?,?)", u, name, hash_pw(pw), role, must, now())
    except sqlite3.IntegrityError:
        raise Err(409, "That username is not available.")


OPS = {"eq", "range", "text", "any"}
PATH = re.compile(r"page|sel|(mix|sys|lib)(\.[A-Za-z0-9_]+)+(\.\*)?|mix\.\*")
BAD = {"__proto__", "constructor", "prototype"}


def good_path(p):
    return isinstance(p, str) and len(p) < 120 and bool(PATH.fullmatch(p)) and not BAD & set(p.split("."))


def is_num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)


def clean_steps(steps):
    if not isinstance(steps, list) or len(steps) > 200:
        raise Err(400, "A lesson can have 200 steps at most.")
    out = []
    for n, s in enumerate(steps, 1):
        if not isinstance(s, dict) or s.get("kind") not in ("do", "info", "quiz"):
            raise Err(400, f"Step {n} is not valid.")
        o = {"kind": s["kind"], "title": text(s, "title", 120), "text": text(s, "text", 4000), "hint": text(s, "hint", 2000), "ask": text(s, "ask", 4000)}
        if o["kind"] == "do":
            checks = []
            for c in s.get("checks") or []:
                if not isinstance(c, dict) or not good_path(c.get("p")) or c.get("op") not in OPS:
                    raise Err(400, f"Step {n} has a check that is not valid.")
                k = {"p": c["p"], "op": c["op"], "v": c.get("v"), "label": text(c, "label", 160), "want": text(c, "want", 200)}
                if c["op"] == "range":
                    for b in ("lo", "hi"):
                        if c.get(b) is not None and not is_num(c[b]):
                            raise Err(400, f"Step {n} has a range that is not valid.")
                        k[b] = c.get(b)
                checks.append(k)
            o["checks"] = checks[:600]
            o["strict"], o["auto"] = bool(s.get("strict", True)), bool(s.get("auto"))
            o["after"] = [[a[0], a[1]] for a in s.get("after") or [] if isinstance(a, list) and len(a) == 2 and good_path(a[0])]
            o["route"] = [{"c": text(r, "c", 40), "l": text(r, "l", 80), "n": num(r, "n", 1, 999, 1)} for r in (s.get("route") or [])[:200] if isinstance(r, dict)]
        elif o["kind"] == "quiz":
            ch = [c.strip()[:300] for c in s.get("choices") or [] if isinstance(c, str)][:8]
            ans = num(s, "answer", 0, 7, 0)
            keep = [i for i, c in enumerate(ch) if c]
            o["choices"], o["answer"] = [ch[i] for i in keep], keep.index(ans) if ans in keep else 0
        out.append(o)
    return out


def problem(steps):
    """Text of the first problem that makes a lesson unusable, or None."""
    if not steps:
        return "Add a step before you publish."
    for n, s in enumerate(steps, 1):
        if s["kind"] == "do" and not any(c["op"] != "any" for c in s["checks"]):
            return f"Step {n} has nothing to check. Record it, or change it to an information step."
        if s["kind"] == "quiz" and len(s["choices"]) < 2:
            return f"Step {n} needs two answers or more."
        if not (s["title"] or s["text"]):
            return f"Step {n} needs a title or instructions."
    return None


def clean_lesson(d, old=None):
    o = old or {}
    start = d.get("start", json.loads(o["start"]) if o else "demo")
    if start not in ("demo", "factory") and not (isinstance(start, dict) and all(isinstance(start.get(k), dict) for k in ("mix", "sys", "lib"))):
        raise Err(400, "The start state is not valid.")
    steps = clean_steps(d["steps"]) if "steps" in d else json.loads(o.get("steps", "[]"))
    r = {"title": text(d, "title", 120, 1, o.get("title", "")), "summary": text(d, "summary", 400, 0, o.get("summary", "")),
         "minutes": num(d, "minutes", 1, 240, o.get("minutes", 5)), "practice": num(d, "practice", 0, 1, o.get("practice", 1)),
         "test": num(d, "test", 0, 1, o.get("test", 1)), "pass": num(d, "pass", 1, 100, o.get("pass", 80)),
         "published": num(d, "published", 0, 1, o.get("published", 0)), "start": json.dumps(start, separators=(",", ":")),
         "steps": json.dumps(steps, separators=(",", ":")), "updated": now()}
    if not (r["practice"] or r["test"]):
        raise Err(400, "Set practice, test or both.")
    if r["published"]:
        p = problem(steps)
        if not p and r["test"] and all(s["kind"] == "info" for s in steps):
            p = "A test needs a task or a question. Add one, or set the lesson to practice only."
        if p:
            raise Err(400, p)
    return r


def insert_lesson(course, r):
    pos = one("SELECT COALESCE(MAX(pos),0)+1 p FROM lessons WHERE course=?", course)["p"]
    r = {**r, "course": course, "pos": pos}
    return run(f"INSERT INTO lessons({','.join(r)}) VALUES({','.join('?' * len(r))})", *r.values())


def import_course(d, published=0):
    if d.get("app") != "foh-academy" or not isinstance(d.get("course"), dict) or not isinstance(d.get("lessons"), list):
        raise Err(400, "This is not a course file.")
    c = d["course"]
    vals = text(c, "title", 120, 1), text(c, "summary", 600), num(c, "color", 1, 7, 6)
    rows = [clean_lesson({**x, "published": x.get("published", 0) if published else 0}) for x in d["lessons"][:200] if isinstance(x, dict)]
    with db_lock:
        pos = one("SELECT COALESCE(MAX(pos),0)+1 p FROM courses")["p"]
        cid = run("INSERT INTO courses(title,summary,color,published,pos,created) VALUES(?,?,?,?,?,?)", *vals, published, pos, now())
        for r in rows:
            insert_lesson(cid, r)
    return cid


# ---------------------------------------------------------------- grading (the page has the same rules in js/grade.js)
IGNORE = ("sys.rta", "sys.usb", "sys.cf.view", "sys.bank", "lib.clip")


def same(a, b):
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return abs(a - b) <= 1e-6 * max(1, abs(a), abs(b))
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(map(same, a, b))
    return type(a) is type(b) and a == b


def check_ok(c, v):
    if c["op"] == "any":
        return True
    if c["op"] == "range":
        lo, hi = c.get("lo"), c.get("hi")
        return is_num(v) and (lo is None or v >= lo - 1e-6 * max(1, abs(lo))) and (hi is None or v <= hi + 1e-6 * max(1, abs(hi)))
    if c["op"] == "text":
        return isinstance(v, str) and " ".join(v.split()).lower() == " ".join(str(c.get("v") or "").split()).lower()
    return same(v, c.get("v"))


def allowed(step):
    """Test for changes that are part of the recorded step."""
    known = {c["p"] for c in step["checks"]} | {a[0] for a in step["after"]}
    wild = tuple(k[:-1] for k in known if k.endswith(".*"))
    return lambda p: p in ("page", "sel") or p.startswith(IGNORE + wild) or p in known


def grade(step, d):
    r = {"title": step["title"] or step["text"][:80], "kind": step["kind"]}
    if step["kind"] == "quiz":
        a = d.get("answer")
        got = step["choices"][a] if isinstance(a, int) and 0 <= a < len(step["choices"]) else "No answer"
        ok = a == step["answer"]
        return {**r, "ok": ok, "items": [{"label": "Answer", "want": step["choices"][step["answer"]], "got": got, "ok": ok}], "extra": []}
    seen = d.get("seen") if isinstance(d.get("seen"), dict) else {}
    texts = d.get("texts") if isinstance(d.get("texts"), dict) else {}
    items = [{"label": c["label"], "want": c["want"], "got": str(texts.get(c["p"], ""))[:200], "ok": check_ok(c, seen.get(c["p"]))}
             for c in step["checks"] if c["op"] != "any"]
    fine, changed = allowed(step), d.get("changed") if isinstance(d.get("changed"), list) else []
    extra = [str(x[1])[:200] for x in changed[:2000] if isinstance(x, list) and len(x) == 2 and not fine(str(x[0]))][:20] if step["strict"] else []
    return {**r, "ok": all(i["ok"] for i in items) and not extra, "items": items, "extra": extra}


def final_state(step):
    """Recorded end state of a step. If a range was edited, the value moves into it."""
    edit, out = {c["p"]: c for c in step["checks"] if c["op"] == "range"}, []
    for p, v in step["after"]:
        c = edit.get(p)
        if c and is_num(v):
            v = max(v, c["lo"]) if c["lo"] is not None else v
            v = min(v, c["hi"]) if c["hi"] is not None else v
        out.append([p, v])
    return out


# ---------------------------------------------------------------- API
ROUTES = []


def api(method, pattern, role="user"):
    def wrap(f):
        ROUTES.append((method, re.compile(pattern), role, f))
        return f
    return wrap


@api("GET", "/api/public", None)
def a_public(r):
    return {"signup": setting("signup", "1") == "1", "school": setting("school", "FOH Academy")}


@api("POST", "/api/register", None)
def a_register(r):
    d = r.body()
    if setting("signup", "1") != "1":
        raise Err(403, "Sign-up is closed. Ask your administrator for an account.")
    if d.get("website"):  # hidden field, only robots fill it
        raise Err(400, "Sign-up failed.")
    if signup_ip.blocked(r.ip()):
        raise Err(429, "Too many new accounts from this network. Try again later.")
    uid = add_user(d)
    signup_ip.hit(r.ip())
    r.set_session(new_session(uid))
    return {"ok": 1}


@api("POST", "/api/login", None)
def a_login(r):
    d, ip = r.body(), r.ip()
    u, pw = str(d.get("username", "")).strip().lower()[:60], str(d.get("password", ""))[:200]
    if login_ip.blocked(ip) or login_user.blocked((ip, u)):
        raise Err(429, "Too many attempts. Try again in 15 minutes.")
    row = one("SELECT * FROM users WHERE username=?", u)
    ok = check_pw(pw, row["pw"] if row else DUMMY)
    if not row or not ok:
        login_ip.hit(ip)
        login_user.hit((ip, u))
        raise Err(401, "The username or password is not correct.")
    if not row["active"]:
        raise Err(403, "This account is not active. Ask your administrator.")
    login_user.clear((ip, u))
    r.set_session(new_session(row["id"]))
    return {"ok": 1, "role": row["role"]}


@api("POST", "/api/logout", None)
def a_logout(r):
    if r.token():
        run("DELETE FROM sessions WHERE token=?", token_id(r.token()))
    r.headers_out.append(("Set-Cookie", r.cookie("", 0)))
    return {"ok": 1}


@api("GET", "/api/me")
def a_me(r):
    return {**{k: r.user[k] for k in ("id", "username", "name", "role", "must_change")}, "school": setting("school", "FOH Academy")}


@api("POST", "/api/me")
def a_me_set(r):
    d, u, ip = r.body(), r.user, r.ip()
    if d.get("password"):
        if login_user.blocked((ip, u["username"])):
            raise Err(429, "Too many attempts. Try again in 15 minutes.")
        if not check_pw(str(d.get("current", ""))[:200], u["pw"]):
            login_user.hit((ip, u["username"]))
            raise Err(400, "The current password is not correct.")
        run("UPDATE users SET pw=?, must_change=0 WHERE id=?", hash_pw(password(d["password"])), u["id"])
        run("DELETE FROM sessions WHERE user=? AND token<>?", u["id"], token_id(r.token()))
    if "name" in d:
        run("UPDATE users SET name=? WHERE id=?", text(d, "name", 60, 1), u["id"])
    return {"ok": 1}


def progress(uid):
    p = {}
    for x in q("SELECT lesson, mode, MAX(passed) passed, MAX(score) best, COUNT(*) n FROM attempts WHERE user=? AND finished IS NOT NULL GROUP BY lesson, mode", uid):
        p.setdefault(x["lesson"], {})[x["mode"]] = {"passed": bool(x["passed"]), "best": x["best"], "n": x["n"]}
    return p


def is_done(l, p):
    """A lesson with a test is complete when the test is passed. Other lessons are complete after practice."""
    return p.get(l["id"], {}).get("test" if l["test"] else "practice", {}).get("passed", False)


@api("GET", "/api/courses")
def a_courses(r):
    p, out = progress(r.user["id"]), []
    ls = q("SELECT id,course,title,summary,minutes,practice,test,pass,steps FROM lessons WHERE published=1 ORDER BY pos,id")
    for c in q("SELECT id,title,summary,color FROM courses WHERE published=1 ORDER BY pos,id"):
        c["lessons"] = [{**{k: l[k] for k in ("id", "title", "summary", "minutes", "practice", "test", "pass")}, "steps": len(json.loads(l["steps"])),
                         "progress": p.get(l["id"], {}), "done": is_done(l, p)} for l in ls if l["course"] == c["id"]]
        out.append(c)
    return out


def get_lesson(r, lid):
    l = one("SELECT l.*, c.published cp, c.title ctitle, c.color color FROM lessons l JOIN courses c ON c.id=l.course WHERE l.id=?", lid)
    if not l or (r.user["role"] != "admin" and not (l["published"] and l["cp"])):
        raise Err(404, "This lesson is not available.")
    return l


def lesson_head(l):
    return {**{k: l[k] for k in ("id", "course", "ctitle", "color", "title", "summary", "minutes", "practice", "test", "pass")}, "start": json.loads(l["start"])}


@api("GET", r"/api/lessons/(\d+)")
def a_lesson(r, lid):
    l = get_lesson(r, lid)
    if not l["practice"] and r.user["role"] != "admin":
        raise Err(403, "This lesson has a test only.")
    return {**lesson_head(l), "steps": json.loads(l["steps"])}


@api("POST", r"/api/lessons/(\d+)/practice")
def a_practice(r, lid):
    l, d = get_lesson(r, lid), r.body()
    if not l["practice"]:
        raise Err(403, "This lesson has a test only.")
    run("INSERT INTO attempts(user,lesson,mode,score,passed,hints,started,finished) VALUES(?,?,'practice',100,1,?,?,?)",
        r.user["id"], l["id"], num(d, "hints", 0, 999, 0), now() - num(d, "seconds", 0, 86400, 0), now())
    return {"ok": 1}


@api("POST", r"/api/lessons/(\d+)/test")
def a_test(r, lid):
    l = get_lesson(r, lid)
    if not l["test"]:
        raise Err(403, "This lesson has no test.")
    steps = [s for s in json.loads(l["steps"]) if s["kind"] != "info"]
    if not steps or problem(steps):
        raise Err(400, "This lesson has no tasks to test.")
    run("DELETE FROM attempts WHERE user=? AND finished IS NULL AND (lesson=? OR started<?)", r.user["id"], l["id"], now() - 7 * 86400)
    aid = run("INSERT INTO attempts(user,lesson,mode,started,snap) VALUES(?,?,'test',?,?)", r.user["id"], l["id"], now(), json.dumps(steps))
    # The answers stay on the server. The page gets only the paths that it must report.
    pub = [{"kind": s["kind"], "title": s["title"], "text": s["ask"] or s["text"], "choices": s.get("choices", []),
            "paths": [c["p"] for c in s.get("checks", []) if c["op"] != "any"]} for s in steps]
    return {**lesson_head(l), "attempt": aid, "steps": pub}


@api("POST", r"/api/tests/(\d+)")
def a_test_step(r, aid):
    d = r.body()
    with db_lock:
        a = one("SELECT a.*, l.pass FROM attempts a JOIN lessons l ON l.id=a.lesson WHERE a.id=? AND a.user=? AND a.mode='test'", aid, r.user["id"])
        if not a or a["finished"]:
            raise Err(404, "This test is not open. Start it again.")
        steps, detail = json.loads(a["snap"]), json.loads(a["detail"])
        if d.get("i") != len(detail):
            raise Err(409, "This is not the current step. Start the test again.")
        s = steps[len(detail)]
        g = grade(s, d)
        detail.append(g)
        out = {"fix": None if g["ok"] or s["kind"] != "do" else final_state(s)}
        if len(detail) < len(steps):
            run("UPDATE attempts SET detail=? WHERE id=?", json.dumps(detail), a["id"])
            return out
        score = round(100 * sum(x["ok"] for x in detail) / len(steps))
        ok = score >= a["pass"]
        run("UPDATE attempts SET detail=?, score=?, passed=?, finished=?, snap=NULL WHERE id=?", json.dumps(detail), score, int(ok), now(), a["id"])
        return {**out, "result": {"score": score, "passed": ok, "pass": a["pass"], "detail": detail}}


# ---- administration
def results(limit, where="1", *a):
    return q(f"""SELECT a.id, a.mode, a.score, a.passed, a.hints, a.started, a.finished, u.name, u.username, u.id uid, l.title lesson, c.title course
      FROM attempts a JOIN users u ON u.id=a.user JOIN lessons l ON l.id=a.lesson JOIN courses c ON c.id=l.course
      WHERE a.finished IS NOT NULL AND {where} ORDER BY a.finished DESC, a.id DESC LIMIT {int(limit)}""", *a)


@api("GET", "/api/admin/overview", "admin")
def ad_overview(r):
    week, miss = now() - 7 * 86400, {}

    def count(s, *a):
        return one("SELECT COUNT(*) n FROM " + s, *a)["n"]
    for a in q("SELECT a.detail, l.id, l.title FROM attempts a JOIN lessons l ON l.id=a.lesson WHERE a.mode='test' AND a.finished IS NOT NULL ORDER BY a.id DESC LIMIT 500"):
        for s in json.loads(a["detail"]):
            m = miss.setdefault((a["id"], s["title"]), {"lesson": a["title"], "step": s["title"], "n": 0, "bad": 0})
            m["n"] += 1
            m["bad"] += not s["ok"]
    return {"learners": count("users WHERE role='learner'"), "active": one("SELECT COUNT(DISTINCT user) n FROM attempts WHERE started>?", week)["n"],
            "tests": count("attempts WHERE mode='test' AND finished>?", week), "passed": count("attempts WHERE mode='test' AND passed=1 AND finished>?", week),
            "lessons": count("lessons WHERE published=1"), "drafts": count("lessons WHERE published=0"), "recent": results(8),
            "hard": sorted((m for m in miss.values() if m["bad"]), key=lambda m: (-m["bad"] / m["n"], -m["n"]))[:6]}


@api("GET", "/api/admin/results", "admin")
def ad_results(r):
    return results(500)


@api("GET", r"/api/admin/results/(\d+)", "admin")
def ad_result(r, i):
    x = results(1, "a.id=?", i)
    if not x:
        raise Err(404, "Result not found.")
    return {**x[0], "detail": json.loads(one("SELECT detail FROM attempts WHERE id=?", i)["detail"])}


@api("GET", "/api/admin/users", "admin")
def ad_users(r):
    ls, out = q("SELECT l.id,l.test FROM lessons l JOIN courses c ON c.id=l.course WHERE l.published=1 AND c.published=1"), []
    for u in q("SELECT id,username,name,role,active,must_change,created,seen FROM users ORDER BY name COLLATE NOCASE"):
        p = progress(u["id"])
        out.append({**u, "done": sum(is_done(l, p) for l in ls), "total": len(ls)})
    return out


@api("POST", "/api/admin/users", "admin")
def ad_user_add(r):
    d = r.body()
    return {"id": add_user(d, "admin" if d.get("role") == "admin" else "learner", 1)}


@api("GET", r"/api/admin/users/(\d+)", "admin")
def ad_user(r, i):
    return results(200, "a.user=?", i)


@api("POST", r"/api/admin/users/(\d+)", "admin")
def ad_user_set(r, i):
    d, i = r.body(), int(i)
    pw = hash_pw(password(d["password"])) if d.get("password") else None
    with db_lock:
        u = one("SELECT * FROM users WHERE id=?", i)
        if not u:
            raise Err(404, "User not found.")
        role, active = ("admin" if d.get("role", u["role"]) == "admin" else "learner"), num(d, "active", 0, 1, u["active"])
        if i == r.user["id"] and (role != "admin" or not active):
            raise Err(400, "You cannot remove your own admin access.")
        run("UPDATE users SET name=?, role=?, active=? WHERE id=?", text(d, "name", 60, 1, u["name"]), role, active, i)
        if pw:
            run("UPDATE users SET pw=?, must_change=1 WHERE id=?", pw, i)
        if pw or not active:
            run("DELETE FROM sessions WHERE user=? AND token<>?", i, token_id(r.token()))
    return {"ok": 1}


@api("DELETE", r"/api/admin/users/(\d+)", "admin")
def ad_user_del(r, i):
    if int(i) == r.user["id"]:
        raise Err(400, "You cannot delete your own account.")
    run("DELETE FROM users WHERE id=?", i)
    return {"ok": 1}


@api("GET", "/api/admin/courses", "admin")
def ad_courses(r):
    ls = q("SELECT id,course,title,summary,minutes,practice,test,pass,published,updated,steps FROM lessons ORDER BY pos,id")
    for l in ls:
        l["steps"] = len(json.loads(l["steps"]))
    return [{**c, "lessons": [l for l in ls if l["course"] == c["id"]]} for c in q("SELECT * FROM courses ORDER BY pos,id")]


@api("POST", "/api/admin/courses", "admin")
def ad_course_add(r):
    d, pos = r.body(), one("SELECT COALESCE(MAX(pos),0)+1 p FROM courses")["p"]
    return {"id": run("INSERT INTO courses(title,summary,color,pos,created) VALUES(?,?,?,?,?)", text(d, "title", 120, 1), text(d, "summary", 600), num(d, "color", 1, 7, 6), pos, now())}


@api("POST", "/api/admin/courses/import", "admin")
def ad_course_import(r):
    return {"id": import_course(r.body())}


@api("POST", r"/api/admin/(courses|lessons)/order", "admin")
def ad_order(r, t):
    ids = r.body().get("ids")
    if not isinstance(ids, list) or not all(isinstance(i, int) for i in ids):
        raise Err(400, "The order is not valid.")
    for n, i in enumerate(ids):
        run(f"UPDATE {t} SET pos=? WHERE id=?", n + 1, i)
    return {"ok": 1}


@api("POST", r"/api/admin/courses/(\d+)", "admin")
def ad_course_set(r, i):
    d, c = r.body(), one("SELECT * FROM courses WHERE id=?", i)
    if not c:
        raise Err(404, "Course not found.")
    run("UPDATE courses SET title=?, summary=?, color=?, published=? WHERE id=?", text(d, "title", 120, 1, c["title"]), text(d, "summary", 600, 0, c["summary"]),
        num(d, "color", 1, 7, c["color"]), num(d, "published", 0, 1, c["published"]), i)
    return {"ok": 1}


@api("DELETE", r"/api/admin/(courses|lessons)/(\d+)", "admin")
def ad_delete(r, t, i):
    run(f"DELETE FROM {t} WHERE id=?", i)
    return {"ok": 1}


@api("GET", r"/api/admin/courses/(\d+)/export", "admin")
def ad_export(r, i):
    c = one("SELECT title,summary,color FROM courses WHERE id=?", i)
    if not c:
        raise Err(404, "Course not found.")
    ls = q("SELECT title,summary,minutes,practice,test,pass,published,start,steps FROM lessons WHERE course=? ORDER BY pos,id", i)
    return {"app": "foh-academy", "v": 1, "course": c, "lessons": [{**l, "start": json.loads(l["start"]), "steps": json.loads(l["steps"])} for l in ls]}


@api("POST", r"/api/admin/courses/(\d+)/lessons", "admin")
def ad_lesson_add(r, i):
    if not one("SELECT 1 FROM courses WHERE id=?", i):
        raise Err(404, "Course not found.")
    return {"id": insert_lesson(int(i), clean_lesson(r.body()))}


@api("POST", r"/api/admin/lessons/(\d+)/copy", "admin")
def ad_lesson_copy(r, i):
    l = one("SELECT * FROM lessons WHERE id=?", i)
    if not l:
        raise Err(404, "Lesson not found.")
    cid = l["course"]
    for k in ("id", "course", "pos"):
        l.pop(k)
    return {"id": insert_lesson(cid, {**l, "title": l["title"][:112] + " (copy)", "published": 0, "updated": now()})}


@api("GET", r"/api/admin/lessons/(\d+)", "admin")
def ad_lesson(r, i):
    l = get_lesson(r, i)
    return {**lesson_head(l), "published": l["published"], "updated": l["updated"], "steps": json.loads(l["steps"])}


@api("POST", r"/api/admin/lessons/(\d+)", "admin")
def ad_lesson_set(r, i):
    d = r.body()
    with db_lock:
        o = one("SELECT * FROM lessons WHERE id=?", i)
        if not o:
            raise Err(404, "Lesson not found.")
        if "base" in d and d["base"] != o["updated"]:
            raise Err(409, "Another tab or person changed this lesson. Open it again to get the new version.")
        n = clean_lesson(d, o)
        n["updated"] = max(now(), o["updated"] + 1)
        run(f"UPDATE lessons SET {','.join(k + '=?' for k in n)} WHERE id=?", *n.values(), i)
    return {"ok": 1, "updated": n["updated"]}


@api("POST", "/api/admin/settings", "admin")
def ad_settings_set(r):
    d = r.body()
    if "signup" in d:
        run("INSERT OR REPLACE INTO settings VALUES('signup',?)", "1" if d["signup"] else "0")
    if "school" in d:
        run("INSERT OR REPLACE INTO settings VALUES('school',?)", text(d, "school", 40, 1))
    return {"ok": 1}


# ---------------------------------------------------------------- HTTP
def load(path):
    p = FILES[path]
    stamp = p.stat().st_mtime_ns
    with cache_lock:
        hit = cache.get(path)
    if hit and hit[0] == stamp:
        return hit
    raw = p.read_bytes()
    zipped = gzip.compress(raw, 6) if p.suffix in (".html", ".js", ".css", ".svg", ".webmanifest") else None
    hit = (stamp, raw, zipped, '"%s"' % hashlib.sha256(raw).hexdigest()[:20])
    with cache_lock:
        cache[path] = hit
    return hit


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version, sys_version = "academy", ""
    timeout = 20

    def log_message(self, fmt, *args):
        if os.environ.get("ACCESS_LOG") == "1":
            super().log_message(fmt, *args)

    def ip(self):
        if PROXY:  # the last entry is the one that the own proxy added
            f = self.headers.get("X-Forwarded-For", "").split(",")[-1].strip()
            if f:
                return f[:64]
        return self.client_address[0]

    def cookie(self, value, age):
        sec = PROXY and self.headers.get("X-Forwarded-Proto", "").lower() == "https"
        return f"{COOKIE}={value}; Path=/; Max-Age={age}; HttpOnly; SameSite=Lax" + ("; Secure" if sec else "")

    def set_session(self, t):
        self.headers_out.append(("Set-Cookie", self.cookie(t, DAYS * 86400)))

    def token(self):
        for part in self.headers.get("Cookie", "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == COOKIE and v:
                return v
        return ""

    def who(self):
        t = self.token()
        return one("SELECT u.* FROM sessions s JOIN users u ON u.id=s.user WHERE s.token=? AND s.exp>? AND u.active=1", token_id(t), now()) if t else None

    def body(self):
        if self.headers.get("Content-Type", "").split(";")[0].strip().lower() != "application/json":
            raise Err(415, "Send JSON.")  # also stops form posts from other sites
        size, u = self.headers.get("Content-Length", ""), self.user
        if not size.isdigit() or int(size) > (12_000_000 if u and u["role"] == "admin" else 400_000 if u else 8_000):
            raise Err(413, "The request is too large.")
        raw = self.rfile.read(int(size))
        self.was_read = True
        try:
            d = json.loads(raw or b"{}", parse_constant=lambda c: None)
        except (ValueError, RecursionError):
            raise Err(400, "The request is not valid JSON.")
        if not isinstance(d, dict):
            raise Err(400, "The request is not valid.")
        return d

    def reply(self, code, body=b"", ctype="text/plain; charset=utf-8", extra=()):
        self.send_response(code)
        head = {"Content-Type": ctype, "Content-Length": str(len(body)), "Cache-Control": "no-store", "Content-Security-Policy": CSP,
                "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "SAMEORIGIN"}
        head.update(extra)
        for k, v in [*head.items(), *self.headers_out]:
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def handle_api(self, method, path):
        self.was_read, self.headers_out, self.user = False, [], None
        try:
            hit = next(((f, role, m) for mt, rx, role, f in ROUTES if mt == method and (m := rx.fullmatch(path))), None)
            if not hit:
                raise Err(404, "Not found.")
            f, role, m = hit
            self.user = self.who()
            if role and not self.user:
                raise Err(401, "Log in first.")
            if role == "admin" and self.user["role"] != "admin":
                raise Err(403, "Only an administrator can do this.")
            if role and self.user["must_change"] and path != "/api/me":
                raise Err(403, "Change your password first.")
            code, out = 200, f(self, *m.groups())
        except Err as e:
            code, out = e.code, {"error": e.text}
        except (ConnectionError, TimeoutError):
            raise
        except Exception as e:
            print(f"Error in {method} {path}: {e!r}", file=sys.stderr, flush=True)
            code, out = 500, {"error": "The server had a problem."}
        if method != "GET" and not self.was_read and self.headers.get("Content-Length", "0") != "0":
            self.close_connection = True
        raw, extra = json.dumps(out, separators=(",", ":")).encode(), {}
        if len(raw) > 1400 and "gzip" in self.headers.get("Accept-Encoding", ""):
            raw, extra["Content-Encoding"] = gzip.compress(raw, 5), "gzip"
        self.reply(code, raw, "application/json", extra)

    def go(self, where):
        self.reply(303, extra={"Location": where})

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        self.headers_out = []
        path = urlsplit(self.path).path
        if path == "/healthz":
            return self.reply(200, b"ok")
        if path.startswith("/api/"):
            return self.handle_api("GET", path)
        if path == "/login":
            path = "/login.html"
        elif not (path in PUBLIC or path.startswith(("/fonts/", "/icons/"))):
            user = self.who()
            if path in ("/", "/admin"):
                if not user:
                    return self.go("/login")
                if path == "/admin" and user["role"] != "admin":
                    return self.go("/")
                path = "/index.html" if path == "/" else "/admin.html"
            elif path == "/sim/":
                path = "/sim/index.html"
            if not user:
                return self.reply(401, b"Log in first")
            if path in ADMIN_ONLY and user["role"] != "admin":
                return self.reply(403, b"Administrators only")
        if path not in FILES:
            return self.reply(404, b"Not found")
        _, raw, zipped, tag = load(path)
        extra = {"ETag": tag, "Cache-Control": "no-cache", "Vary": "Accept-Encoding, Cookie"}
        if self.headers.get("If-None-Match") == tag:
            self.send_response(304)
            for k, v in extra.items():
                self.send_header(k, v)
            return self.end_headers()
        if zipped and "gzip" in self.headers.get("Accept-Encoding", ""):
            raw, extra["Content-Encoding"] = zipped, "gzip"
        self.reply(200, raw, TYPES[FILES[path].suffix], extra)

    def do_POST(self):
        self.handle_api("POST", urlsplit(self.path).path)

    def do_DELETE(self):
        self.handle_api("DELETE", urlsplit(self.path).path)


def setup():
    global db
    DATA.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DATA / "academy.db", check_same_thread=False)
    db.row_factory = sqlite3.Row
    for p in ("journal_mode=WAL", "foreign_keys=ON", "synchronous=NORMAL", "temp_store=MEMORY", "busy_timeout=5000"):
        db.execute("PRAGMA " + p)
    db.executescript(SCHEMA)
    if not one("SELECT 1 FROM users WHERE role='admin'") or os.environ.get("ADMIN_RESET") == "1":
        if len(ADMIN_PASSWORD) < MIN_PW or ADMIN_PASSWORD == "change-this-password":
            sys.exit(f"Set ADMIN_PASSWORD to your own password (minimum {MIN_PW} characters).")
        u = one("SELECT id FROM users WHERE username=?", ADMIN_USER)
        if u:
            run("UPDATE users SET pw=?, role='admin', active=1, must_change=0 WHERE id=?", hash_pw(ADMIN_PASSWORD), u["id"])
            run("DELETE FROM sessions WHERE user=?", u["id"])
        else:
            add_user({"name": "Administrator", "username": ADMIN_USER, "password": ADMIN_PASSWORD}, "admin")
    if not setting("seeded"):
        seed = HERE / "seed.json"
        if seed.is_file() and not one("SELECT 1 FROM courses"):
            for course in json.loads(seed.read_text("utf-8")):
                import_course(course, 1)
        run("INSERT OR REPLACE INTO settings VALUES('seeded','1')")


if __name__ == "__main__":
    setup()
    ThreadingHTTPServer.daemon_threads = True
    srv = ThreadingHTTPServer((os.environ.get("HOST", "0.0.0.0"), PORT), Handler)
    print(f"FOH Academy: port {PORT}", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
