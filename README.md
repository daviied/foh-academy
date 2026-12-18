# FOH Academy

Training software for the X32 console. Learners do each task on a simulated console, and the software checks the result. Unofficial project: it makes no sound and does not connect to a console.

## Functions

- **Learners:** own login, courses, progress, practice mode, test mode, free practice.
- **Practice:** live checks, guide lights that show the next control, hints.
- **Test:** no help, one try for each task, score, list of mistakes. The server holds the answers and gives the grade.
- **Admin (`/admin`):** courses, lesson builder, people, results (CSV export), settings.
- **Console:** screen section, 6 encoders, 16 input faders, 8 group faders, main fader, banks, SENDS ON FADER.

## Make a lesson

1. Open **Admin > Courses > New lesson**.
2. Select the console state at the start, in **Lesson settings**.
3. Press **Record steps**. Do one task on the console, then press **Next step**.
4. Press **Finish**. The software wrote the instructions, hints, checks and guide lights.
5. Change the text and the limits as necessary. Add information steps and questions.
6. Press **Preview**, then **Save**, then set **Published**.

**Fail if other settings change** rejects a step if the learner also changes something else.

## Install on CasaOS

1. Paste `docker-compose.yml` into *Install a customized app*.
2. Change `ADMIN_PASSWORD` (minimum 8 characters). The container does not start with the default value.
3. Open port 8093 and log in as `admin`.

All data is in `/DATA/AppData/foh-academy`. Make a backup of this folder.

## Publish the image

1. Push all files to the `main` branch of `daviied/foh-academy`.
2. GitHub Actions builds `ghcr.io/daviied/foh-academy:latest` (amd64 and arm64).
3. Set the package to **public** in the GitHub package settings.

## Run without CasaOS

```sh
cp .env.example .env    # set ADMIN_PASSWORD
docker build -t foh-academy .
docker run -d --env-file .env -p 8093:8080 -v foh-academy:/data foh-academy
```

Python 3.12 or later only, no packages:

```powershell
$env:ADMIN_PASSWORD = "your-password"; $env:PORT = "8093"; python server.py
```

Tests: `python tests/test_server.py`

## nginx

HTTPS is necessary to install the app on a phone or a laptop.

```nginx
location / {
    proxy_pass http://SERVER:8093;
    client_max_body_size 12m;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

## Variables

| Name | Function |
|---|---|
| `ADMIN_USER` | Name of the first admin (`admin`) |
| `ADMIN_PASSWORD` | Password of the first admin. Used only at the first start |
| `ADMIN_RESET` | Set to `1` for one start to set the admin password again |
| `TRUST_PROXY` | `1` = read the proxy headers. Use only behind a proxy |
| `SESSION_DAYS` | Login time in days (30) |
| `DATA_DIR` | Data folder (`/data`) |
| `PORT` | Server port (8080) |

Do not commit `.env`, the data folder, or a compose file that contains your password.

## Limits

- The console simulator is based on public manuals, photos and videos. Small differences from your firmware are possible.
- The site does not send email. An admin resets a forgotten password.
- The browser reports the console state for a test. A skilled person could send false values, so do not use this for official certification without supervision.

X32 is a trademark of its owner, who has no connection with this project. Font: Barlow Semi Condensed, SIL Open Font License (`static/fonts/OFL.txt`).
