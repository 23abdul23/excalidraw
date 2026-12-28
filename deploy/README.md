# Deploying to the production server

Every push to `master` is checked and published as `ghcr.io/23abdul23/excalidraw:latest` by [`master.yml`](../.github/workflows/master.yml), unless it changes only `apps/mobile/`. The server checks for a new image every minute and runs it. If the new image doesn't become healthy, the server goes back to the previous one and doesn't try that image again. The site is down for a few seconds during an update, and for about 45 seconds when it is rolled back.

GitHub never connects to the server: the server only makes outgoing requests.

## Set up the server

You need Linux with systemd, Docker Engine and Docker Compose 2.20 or later, on amd64 or arm64. The image must be published and public first (GitHub → your profile → Packages → `excalidraw` → Package settings → Change visibility).

1. Download the files:

   ```bash
   sudo mkdir -p /opt/excalidraw
   cd /opt/excalidraw
   for file in docker-compose.yml update.sh excalidraw-update.service excalidraw-update.timer; do
     sudo curl -fsSLO "https://raw.githubusercontent.com/23abdul23/excalidraw/master/deploy/$file"
   done
   ```

2. Set the port **the Cloudflare tunnel points to**. The default is 3003.

   ```bash
   echo "EXCALIDRAW_PORT=127.0.0.1:3003" | sudo tee .env
   ```

   `127.0.0.1:` keeps the port off your network. Leave it out if `cloudflared` runs in a container, as it couldn't reach the port.

3. Stop the Excalidraw that uses that port now, then start the new one:

   ```bash
   sudo bash update.sh
   ```

4. Turn on automatic updates:

   ```bash
   sudo cp excalidraw-update.service excalidraw-update.timer /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now excalidraw-update.timer
   ```

5. Purge the Cloudflare cache once (Caching → Configuration), since it still holds the old service worker.

## Check a deploy

The version ends with the commit that is running:

```bash
curl https://excalli.aegisid.app/version.json
```

Logs of the updates: `journalctl -u excalidraw-update`

## Common tasks

- **Undo a deploy:** revert the commit on `master`.
- **Pause updates:** `sudo systemctl stop excalidraw-update.timer`. Do this before stopping the site too, or the next update starts it again.
- **Try a rolled back image again:** `sudo rm /opt/excalidraw/bad-image`

Changes to the files in this folder don't reach the server by themselves: repeat step 1, and step 4 if a `.service` or `.timer` file changed.
