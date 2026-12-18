# Deploy

Two services, two targets. Neither one auto-deploys on `git push` — run the
scripts below after pushing `main`.

| part | where | how |
|---|---|---|
| `web/` (Vite + React) | Cloudflare Pages, project `awa-edura` | `node scripts/cf-deploy.mjs dist awa-edura main` |
| `backend/` (Express + Turso) | Coolify app `awa-edura-api` (`cjmaysjtxjsdsgwxwmozj2o8`) | `node scripts/coolify-deploy.mjs` |

## Frontend – Cloudflare Pages

```sh
cd web
node node_modules/vite/bin/vite.js build      # no VITE_API_BASE: production uses same-origin /api
node scripts/cf-deploy.mjs dist awa-edura main
```

Reads `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from the environment.
It talks to the Pages REST API directly instead of wrangler (npm install is
unreliable on the device). Live: <https://sdncb09-edura.awatech.my.id>.
To test a local build against a local API: `VITE_API_BASE=http://127.0.0.1:3111`
before `build`.

## Backend – Coolify

The Coolify API token and app uuid live **outside the repo**, in
`~/.coolify.env` (mode 600, never committed):

```sh
# ~/.coolify.env
COOLIFY_URL=http://43.134.91.79:8000
COOLIFY_TOKEN='<api token from Coolify → Keys & Tokens → API tokens>'
COOLIFY_APP_AWA_EDURA_API=cjmaysjtxjsdsgwxwmozj2o8
```

Then:

```sh
cd web
set -a; . ~/.coolify.env; set +a
COOLIFY_APP_UUID=$COOLIFY_APP_AWA_EDURA_API node scripts/coolify-deploy.mjs
```

The script queues a forced deployment, polls it until `finished`/`failed`, then
polls `https://sdncb09-api.awatech.my.id/health` until it answers. A healthy
reply carries a `version`:

```json
{"ok":true,"database":"turso","version":"1.1.0","time":"…"}
```

`--no-wait` only queues. `--wait 300` caps the poll at 5 minutes.

### A 401 from Coolify

Coolify returns `{"message":"Unauthenticated."}` for a revoked or rotated
token. Mint a new one in the Coolify UI (Keys & Tokens → API tokens, permission
`root` for deploys) and update `~/.coolify.env`. Tokens are shown once.

### Runtime environment variables (Coolify app, not the repo)

Set in the Coolify UI → app → Environment Variables:

```
TURSO_DATABASE_URL=libsql://…        # Turso
TURSO_AUTH_TOKEN=…
OWNER_CONTROL_KEY=…                   # long random
AUTH_SECRET=…                         # long random, signs session tokens
ALLOWED_ORIGINS=https://sdncb09-edura.awatech.my.id,https://awa-edura.pages.dev
OPENAI_API_KEY=…                      # or GROQ_/OPENROUTER_/GEMINI_API_KEY
SCHEDULER=1                           # reminders H-1 19.00 + 06.00 WIB
# optional login accounts; without them the app issues scoped local sessions
OWNER_EMAIL= / OWNER_PASSWORD=
EDURA_ADMIN_EMAIL= / EDURA_ADMIN_PASSWORD=
SCHOOL_ADMIN_EMAIL= / SCHOOL_ADMIN_PASSWORD=
HOMEROOM_EMAIL= / HOMEROOM_PASSWORD=
SCANNER_EMAIL= / SCANNER_PASSWORD=
PARENT_EMAIL= / PARENT_PASSWORD=
HOMEROOM_CLASS=6A                     # scopes a wali to one class
PARENT_STUDENT_ID=stu-1               # scopes a parent to one child
```

`SCHEDULER=0` turns the reminder job off. `DISABLE_LOCAL_SESSIONS=1` forbids
local sessions so only the env accounts can sign in.

## Verify a deploy (by hand)

```sh
curl -s https://sdncb09-api.awatech.my.id/health
curl -s -o /dev/null -w '%{http_code}\n' https://sdncb09-api.awatech.my.id/api/state/bundle   # 401
TOK=$(curl -s -X POST https://sdncb09-api.awatech.my.id/api/auth/session \
  -H 'content-type: application/json' -d '{"role":"edura_admin"}' | sed 's/.*"token":"\([^"]*\)".*/\1/')
curl -s -H "Authorization: Bearer $TOK" https://sdncb09-api.awatech.my.id/api/state/bundle | head -c 120  # 200
```

Then open <https://sdncb09-edura.awatech.my.id/dashboard/admin>: no "Lokal" or
"Sesi" badge, and the network tab shows `/api/auth/session` → `/api/state/bundle`
both 200.
