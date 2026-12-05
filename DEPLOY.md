# Hosting After Image for People

After Image (`version neo`) is now **100% self-contained** (zero npm dependencies, Node >= 22, vendored UI in `vendor/app.html`) with **private per-visitor fields** via an `HttpOnly` cookie (`ai_sid`) and per-visitor daily rate limits (`30` keeps / `60` drift syntheses per UTC day).

> **Important:** Never commit your `.env` file. `.gitignore` already excludes `.env`, `data/`, and `.cache/`.

---

## Option A: Render (Easiest — Free Tier Available)

1. Push the `after-image` folder to a new GitHub repo:
   ```bash
   cd C:\Users\Sanchit\Downloads\AFTERIMAGE\after-image
   git init
   git add .
   git commit -m "Initial After Image cloud deploy"
   git branch -M main
   git remote add origin https://github.com/<your-username>/after-image.git
   git push -u origin main
   ```
2. Go to [dashboard.render.com](https://dashboard.render.com) → **New +** → **Blueprint** (or **Web Service**) → select your `after-image` repo.
3. Render automatically reads `render.yaml` and `Dockerfile`.
4. Add your secret environment variable:
   - `LLM_API_KEY` = your Google AI Studio (or Groq) API key
5. Click **Apply** / **Create Web Service**. Your public HTTPS URL (`https://after-image-xxxx.onrender.com`) goes live in ~1 minute.

*Note on persistence:* On Render's Free tier, the filesystem resets on redeploy/sleep. To make visitors' private fields persist across restarts, upgrade the service to Starter and attach a Persistent Disk mounted at `/data`.

---

## Option B: Railway (Persistent Volume + Fast Deploys)

1. Push `after-image` to GitHub (same step 1 as above).
2. Go to [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub repo** → choose `after-image`.
3. Railway detects `Dockerfile` automatically.
4. In **Variables**, add:
   - `LLM_API_KEY` = your key
   - `LLM_BASE_URL` = `https://generativelanguage.googleapis.com/v1beta/openai`
   - `LLM_MODEL` = `gemini-3.5-flash`
   - `LLM_FALLBACK_MODELS` = `gemini-3.5-flash,gemini-3.5-flash-lite`
   - `LLM_REASONING` = `none`
   - `DATA_DIR` = `/data`
5. In **Volumes**, add a volume mounted at `/data` (so visitors' fields survive restarts).
6. In **Settings → Networking**, click **Generate Domain** to get your public `https://*.up.railway.app` URL.

---

## Option C: Fly.io (Persistent Volume in Mumbai `bom` Region)

`fly.toml` is already configured for `bom` (Mumbai) with a persistent `/data` volume and auto-sleep when idle:

```bash
cd C:\Users\Sanchit\Downloads\AFTERIMAGE\after-image
fly auth login
fly launch --no-deploy
fly volumes create afterimage_data --size 1 --region bom
fly secrets set LLM_API_KEY="YOUR_KEY_HERE"
fly deploy
```

---

## Environment Variables Reference

| Variable | Default | Purpose |
|---|---|---|
| `LLM_API_KEY` | *(required)* | Google AI Studio or Groq API key |
| `LLM_BASE_URL` | `https://generativelanguage.googleapis.com/v1beta/openai` | OpenAI-compatible API base URL |
| `LLM_MODEL` | `gemini-3.5-flash` | Primary synthesis model |
| `LLM_FALLBACK_MODELS` | `gemini-3.5-flash,gemini-3.5-flash-lite` | Automatic fallback chain on 429/503 |
| `DATA_DIR` | `data` | Directory where `sessions/<sid>/` files are stored |
| `DAILY_KEEPS_LIMIT` | `30` | Max keeps per visitor per UTC day (`0` = unlimited) |
| `DAILY_DRIFT_LIMIT` | `60` | Max drift / stranger syntheses per visitor per UTC day |
| `SINGLE_USER_MODE` | `0` | Set to `1` locally if you want a single shared `data/synthesis.md` |
