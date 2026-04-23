# Job Application Tracker

Full-stack Dockerized dashboard that syncs Gmail, parses job-application emails with a **local Ollama** LLM (with keyword fallback), stores history in **PostgreSQL**, caches OAuth state in **Redis**, and serves a **React + Tailwind** UI on **port 3000** (nginx proxies `/api` to FastAPI).

## Cost: $0 (self-hosted)

This stack is built to stay **free**:

| Piece | Cost |
|--------|------|
| **Docker / Postgres / Redis / nginx** | Free (your machine) |
| **Ollama** | Free (models download once; runs locally) |
| **Gmail API + OAuth** | Free within [Google’s usage limits](https://developers.google.com/gmail/api/guides) for personal use |
| **Tailscale** | Free for personal tailnets — private network between your devices, **no public domain or hosting bill** |

There is **no** cloud LLM, **no** subscription service, and **no** paid domain required.

## Prerequisites

- Docker Desktop running
- A Google Cloud project for OAuth (billing can stay disabled for typical Gmail API use)
- Recommended **16 GB+ RAM** for the full Docker stack + Ollama; **phi3** is the default tuned setting on typical 16 GB desktops
- Node.js 18+ **only** if you develop the frontend outside Docker

## Access from every device with Tailscale

Tailscale does **not** issue a “random public domain.” Each device gets:

- A **Tailscale IP** in `100.x.x.x`, and  
- Optional **MagicDNS** names like **`your-machine-name.<your-tailnet>.ts.net`** (the tailnet suffix is **unique to your account**, shown in the [Tailscale admin console](https://login.tailscale.com/admin/machines)).

**Find your hostname / IP on the Docker host:**

```bash
tailscale fqdn          # full MagicDNS name, if enabled
tailscale ip -4         # Tailscale IPv4 (100.x.x.x)
```

**Flow:**

1. Install Tailscale on the **PC or server where Docker runs** and on **phone / tablet / laptop**.
2. Run `docker compose up` on that host. Port **3000** is bound to all interfaces, so it is reachable on the host’s Tailscale IP.
3. From **any** connected device, open a browser to either:
   - **`http://<Tailscale-IP>:3000`** (e.g. `http://100.64.0.2:3000`), or  
   - **`http://<MagicDNS-name>:3000`** if MagicDNS is enabled (see `tailscale fqdn` or the admin UI).

**Google OAuth must use the same host you type in the browser.** For each URL you use, add an **Authorized redirect URI** in Google Cloud Console that matches **exactly**:

```text
http://<same-host-as-browser>:3000/api/auth/callback
```

Then set in `.env`:

```env
GOOGLE_REDIRECT_URI=http://<same-host-as-browser>:3000/api/auth/callback
APP_BASE_URL=http://<same-host-as-browser>:3000
```

Examples:

- Only ever open the app at `http://lab-pc.tailabc12.ts.net:3000` → use that host in both Google Console and `.env`.
- If you sometimes use `localhost` and sometimes Tailscale, add **both** redirect URIs in Google Console and pick **one** pair in `.env` for the session you care about (or standardize on Tailscale only).

Restart containers after changing `.env`:

```bash
docker compose up -d --build
```

You do **not** need to expose port 3000 to the public internet; Tailscale keeps traffic on your private mesh.

## Quick start

1. **Generate an encryption key** for OAuth tokens at rest:

   ```bash
   python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
   ```

2. Copy `.env.example` to `.env` and fill in:

   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REDIRECT_URI` and `APP_BASE_URL` — same host/port you will use in the browser (see Tailscale section above)
   - `ENCRYPTION_KEY=<output from step 1>`
   - Optionally `POSTGRES_PASSWORD`, `OLLAMA_MODEL`, `SYNC_INTERVAL_HOURS`

3. **Google Cloud OAuth setup**

   - APIs & Services → Enable **Gmail API**
   - Credentials → Create **OAuth client ID** → Application type **Web application**
   - **Authorized redirect URIs**: every URL you will use, e.g.  
     `http://localhost:3000/api/auth/callback` **and** (if using Tailscale)  
     `http://your-machine.<your-tailnet>.ts.net:3000/api/auth/callback`
   - Scopes (handled by the app): `https://www.googleapis.com/auth/gmail.readonly`

4. Run:

   ```bash
   docker compose up --build
   ```

5. Open the app at your chosen URL (localhost or Tailscale) → **Settings** → **Authenticate Gmail**.

6. Pull a model inside the Ollama container (example):

   ```bash
   docker exec -it ollama ollama pull phi3
   ```

   Defaults and memory limits are tuned for **~16 GB RAM / CPU-only inference** (common on desktops without an NVIDIA GPU). See **`docs/HOST_TUNING.md`** for the detected profile and rationale.

   Other models (pull one at a time; watch RAM):

   - **`phi3`** — default in `.env.example`; lightest reasonable choice for parsing  
   - `mistral` — heavier than phi3  
   - `llama3.2` — better quality if you have free RAM  
   - `llama3.1:8b` — avoid on 16 GB with the full stack unless you stop other services  

## Architecture

| Service    | Role |
|-----------|------|
| `frontend` | nginx → static React build; proxies `/api` to backend |
| `backend`  | FastAPI, APScheduler (Gmail sync + daily digest placeholder), Gmail + Ollama clients |
| `db`       | PostgreSQL 15 |
| `redis`    | OAuth `state` + optional cache |
| `ollama`   | Local LLM HTTP API (`11434` exposed for debugging / `ollama pull`) |

Only **port 3000** is required for normal use (UI + OAuth redirect through nginx). Ollama is published on **11434** for pulling models from the host.

## Configuration

| Variable | Purpose |
|----------|---------|
| `SYNC_INTERVAL_HOURS` | `1`, `2`, `6`, or `24` (scheduler also respects Settings UI) |
| `LLM_ENABLED` | `true`/`false` — keyword-only parsing when false |
| `OLLAMA_MODEL` | Model tag known to Ollama |
| `DATABASE_URL` | Override if not using compose defaults |
| `APP_BASE_URL` | Where the browser opens the app — must match OAuth redirect host |

Editable **sender domains** and **subject keywords** are stored in the `settings` table (Settings page) without redeploying.

## API overview

- `/api/applications` — CRUD + filters  
- `/api/metrics/*` — dashboard aggregates and charts  
- `/api/sync/*` — trigger sync, status, logs  
- `/api/ai/*` — daily insight, match score, Ollama status, model switch  
- `/api/settings` — sync interval, LLM toggle, export CSV  
- `/api/auth/*` — Google OAuth  

## Troubleshooting

- **Backend logs “ENCRYPTION_KEY invalid or missing”** — set a valid Fernet key in `.env` and recreate containers.  
- **OAuth redirect mismatch** — redirect URI in Google Console must equal `GOOGLE_REDIRECT_URI` (same scheme, host, port, path).  
- **Works on localhost but not via Tailscale** — update `.env` `GOOGLE_REDIRECT_URI` / `APP_BASE_URL`, add that redirect URI in Google Console, restart compose.  
- **Ollama unreachable from backend** — ensure `ollama` service is healthy; from host, `docker exec -it ollama ollama pull <model>`.  
- **Empty dashboard after sync** — widen sender/subject keywords under Settings; confirm Gmail has matching threads.  
- **First historical sync is slow** — normal; watch **Settings** progress or `GET /api/sync/status`.  

## Development (without Docker for frontend)

```bash
cd frontend
npm install
npm run dev
```

Point Vite at a local API (see `vite.config.js` proxy) or run the backend on port 8000.

## License

Generated for personal job-search use; adapt as needed.
