# Discord Bump Bot with Web Control Panel

A Discord self-bot that automatically bumps/votes on Discord servers every 2 hours, with a web-based control panel to start/stop the bot remotely.

## Features

- 🤖 **Automated Bumping**: Bumps Discodus, DS.ME, Discordfy, and Disboard every 2 hours
- 🌐 **Web Control Panel**: Start/Stop bot, view status, and see live logs
- 🔐 **Simple Token Auth**: Secure access with a shared admin token
- ☁️ **Cloud Deploy Ready**: Dockerized for Google Cloud Run or Compute Engine
- 💰 **Free Tier Friendly**: Runs on Compute Engine e2-micro (always free) or Cloud Run

## Quick Start (Local)

### 1. Clone and Install
```bash
cd dc
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
# Edit .env with your Discord token and admin token
```

### 3. Get Your Discord Token
1. Open Discord in browser (web version)
2. Press `F12` → Console tab
3. Paste: `webpackChunkdiscord_app.push([[{}],{},e=>{console.log(e.c.find(m=>m.exports?.default?.getToken)?.exports.default.getToken())}])`
4. Copy the token (it's your **user token**, not a bot token)

⚠️ **Warning**: Using a user token violates Discord ToS. Use at your own risk.

### 4. Generate Admin Token
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 5. Run Locally
```bash
npm start
```
Open http://localhost:8080 and enter your admin token.

---

## Google Cloud Deployment

### Option 1: Compute Engine (Always Free Tier) ⭐ Recommended

**Prerequisites:**
- Google Cloud account
- `gcloud` CLI installed and authenticated
- Billing enabled (required for Compute Engine, but e2-micro is free)

**Deploy:**
```bash
# Set your project
export PROJECT_ID=your-project-id

# Run deployment script
./deploy-compute.sh $PROJECT_ID
```

**Set Secrets (one time):**
```bash
# Discord user token
gcloud secrets create discord-token --data-file=- <<< 'your_discord_token'

# Admin token for web UI
gcloud secrets create admin-token --data-file=- <<< 'your_admin_token'
```

**Access:**
- Web UI: `http://EXTERNAL_IP:8080`
- Logs: `gcloud compute ssh discord-bump-bot --zone=us-central1-a --command='docker logs -f $(docker ps -q)'`

---

### Option 2: Cloud Run (Pay per use, scales to zero)

**Deploy:**
```bash
./deploy-cloudrun.sh $PROJECT_ID
```

**Set Secrets:**
```bash
gcloud secrets create discord-token --data-file=- <<< 'your_discord_token'
gcloud secrets create admin-token --data-file=- <<< 'your_admin_token'
```

**Note**: Cloud Run scales to zero. For continuous 2-hour bumps, set `--min-instances=1` (costs ~$5-10/month) or use Cloud Scheduler to trigger via HTTP.

---

## Project Structure

```
dc/
├── bot.js              # Bot class (start/stop/status/logs)
├── server.js           # Express web server + API
├── public/
│   └── index.html      # Web UI (single file)
├── Dockerfile          # Container definition
├── package.json
├── .env.example
├── deploy-cloudrun.sh  # Cloud Run deployment
└── deploy-compute.sh   # Compute Engine deployment
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Web UI |
| GET | `/health` | Health check |
| GET | `/api/status` | Bot status (running, logged in user) |
| POST | `/api/start` | Start the bot |
| POST | `/api/stop` | Stop the bot |
| POST | `/api/restart` | Restart the bot |
| GET | `/api/logs` | Get recent logs |

**Authentication**: Include `X-Admin-Token` header with your admin token.

---

## Web UI Features

- **Start/Stop/Restart** buttons with loading states
- **Real-time status** (Running/Stopped, logged-in user)
- **Live logs** with color-coded levels (error, warning, info, success)
- **Auto-refresh** toggle (5s status, 3s logs)
- **Token management** (stored in localStorage)

---

## Configuration

Environment variables (`.env`):

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `ACCOUNT_TOKEN` | Yes | - | Discord user token |
| `ADMIN_TOKEN` | Yes | - | Web UI admin token |
| `PORT` | No | 8080 | Web server port |
| `NODE_ENV` | No | production | Environment |
| `GUILD_ID` | No | (hardcoded) | Discord server ID |
| `TARGET_CHANNEL_ID` | No | (hardcoded) | Channel to bump in |
| `BUMP_INTERVAL_MS` | No | 7300000 | Interval between bumps (ms) |

---

## Security Notes

1. **Discord User Token**: This bot uses a **user token** (self-bot), which violates Discord ToS. Your account may be banned. Use a burner account.

2. **Admin Token**: Use a strong random token. In production, consider:
   - Google OAuth (IAP)
   - Cloud Run with `--no-allow-unauthenticated` + IAP
   - VPN/Private network

3. **HTTPS**: For production, put behind Cloud Load Balancer with managed SSL certs.

---

## Troubleshooting

### Bot doesn't start
- Check `ACCOUNT_TOKEN` is valid (not a bot token)
- Check logs in web UI or `docker logs`

### Disboard bump fails
- Disboard uses browser automation (Puppeteer)
- May fail if Discord UI changes
- Check logs for "Disboard Browser Error"

### Web UI shows "Invalid token"
- Ensure `ADMIN_TOKEN` in `.env` matches what you enter in UI
- Check `X-Admin-Token` header is sent

### Puppeteer/Chrome issues on Cloud
- Dockerfile installs Chrome and dependencies
- Uses `--no-sandbox` for container environments
- If issues persist, try `--disable-gpu` flag

---

## License

MIT - Use at your own risk. Discord self-bots violate ToS.