# YAKSH Bug Tracker (self-hosted)
Node.js 18+ · Express · SQLite · no external services.

## Setup
    npm ci --omit=dev
    export HTTPS=1          # required in production (secure cookie + HSTS)
    export TRUST_PROXY=1    # ONLY when running behind nginx/Apache; leave unset if Node is exposed directly
    node adduser.js admin ADMIN     # asks for the password on screen (10+ chars, letters and digits)
    node adduser.js agra  Agra      # one login per zone; zone must be in config.json
    NODE_ENV=production node server.js   # PORT=3000 by default; HOST to bind (e.g. HOST=127.0.0.1 behind a proxy)

Other user commands:
    node adduser.js agra Agra        # re-run to reset a password (signs that user out everywhere)
    node adduser.js --delete agra    # remove a user

Optional env: PORT, HOST, DB_PATH (default tracker.db), UPLOAD_DIR (default uploads).
`JWT_SECRET` is no longer used (sessions are now stored in the database and can be revoked).

Put nginx/Apache in front for HTTPS (`client_max_body_size 60m;`, and pass `X-Forwarded-For`). Run under pm2/systemd.
Back up `tracker.db` (plus `tracker.db-wal`) and the `uploads/` folder. Upgrading from the old version: just replace the files;
existing bugs get permanent numbers on first start.

## Lists
Zones, modules, statuses, severities and priorities live in `config.json` (one place, used by both the server and the page).
Restart the server after editing it.

## Rules enforced on the server
- Zone users: report bugs (zone forced to their own) and view all bugs. Cannot edit/delete or change status.
- Super Admin: status, priority, remark, merge, delete. Status changes, bug creation, deletion and logins are logged (GET /api/audit, admin only).
- Every value is checked against `config.json`; merges must point at a real, un-merged bug; resolved date is set by the server.
- Uploads: JPG/PNG/GIF/WebP and MP4/MOV/WebM only, content checked, 50 MB each, 60 per user per hour,
  served only to logged-in users and with a sandbox policy so they can never run scripts.
- Login throttled per username (10 failed tries / 15 min) and per IP (100 / 15 min).
