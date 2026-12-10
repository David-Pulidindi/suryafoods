# Putting the site online (and keeping the business data safe)

The site has not been deployed for you: that needs a server and a domain that only you can set up. This is the shortest safe route (about 30 minutes).

1. **Get a small server** (1 GB RAM is enough): any VPS (DigitalOcean, Hetzner, AWS Lightsail, etc.) running Ubuntu. Install Docker: `curl -fsSL https://get.docker.com | sh`.
2. **Point your domain** (`surya3startea.com` and `www`) to the server’s IP with an `A` record at your registrar.
3. **Copy this folder** to the server (`scp`, or `git clone`).
4. In the folder: `cp .env.example .env`, then edit `.env`:
   - set `DOMAIN` and `SITE_URL`;
   - make the encryption key (below) and put it in `DATA_ENCRYPTION_KEY`;
   - optionally set `SESSION_SECRET` from `openssl rand -hex 32`.
5. Start: `docker compose up -d --build`. Caddy fetches and renews the HTTPS certificate by itself.
6. Check `https://your-domain/api/health` (should say ok), then sign in at `/admin`.
7. In **Admin → Security**, turn on **two-step sign-in** for the owner and save the recovery codes.
8. In **Admin → Billing & GST** and **Settings**, enter the GSTIN (if registered), invoice prefix, bank/UPI details and terms. Then add each pack’s price and your cost price under **Products**.
9. Do the Search Console steps in the README (SEO section).

## The encryption key (important)

```bash
openssl rand -base64 32
```

Put the result in `.env` as `DATA_ENCRYPTION_KEY=...` **before you enter real data**, and keep a second copy somewhere safe and separate (a password manager, not the same server).

- With the key set, the data file on the server’s disk is encrypted (AES-256-GCM). Someone who copies the disk, a server snapshot or the volume gets unreadable data.
- **If you lose the key, the data cannot be recovered by anyone.** The app refuses to start on an encrypted file without the key, and never overwrites it.
- Do not change the key later. If you set it after data already exists, the file is encrypted the next time anything is saved. Daily copies made *before* that remain readable, so delete old ones from the `backups` folder after your first encrypted save.
- It does not protect against someone who is signed in to the admin, or who controls the running server (the key is in its memory). That is what roles, 2-step sign-in and server hygiene are for.
- Uploaded pictures are public product photos and are not encrypted.

## Updating later

Copy the new code, run `docker compose up -d --build`. Your data lives in the `surya-data` volume and is not touched.

## Backups

- The app keeps 30 daily copies inside the volume (encrypted too, once the key is set). These protect against mistakes, not against losing the server.
- **Admin → Security → Encrypted backup** (owner only) downloads everything in one file locked with a passphrase you type. Do this weekly and keep the file off the server. Sign-in secrets (password hashes, 2-step secrets) are left out, so after a restore you set the passwords again.
- To open a backup file on any computer with Node installed: `node scripts/decrypt-backup.mjs surya-backup-DATE.sfbackup restored.json` (asks for the passphrase). The result is plain JSON: keep it private and delete it when done. Without the passphrase nobody can open the file, including us.
- To restore: stop the app, put the JSON back as `db.json` in the data folder, start the app. Sign-in secrets were left out of the backup, so the owner password goes back to the one set at installation (or `ADMIN_PASSWORD` in `.env`), two-step sign-in is off, and each team member needs a new password from Admin → Team. Sign in as owner, change the password and turn two-step on again right away.
- Whole volume: `docker run --rm -v surya-foods_surya-data:/d -v $PWD:/b alpine tar czf /b/surya-data.tgz -C /d .`

## Keeping the server safe

- Keep Ubuntu updated (`unattended-upgrades`), allow only ports 22, 80 and 443 in the firewall, use SSH keys and turn off password SSH.
- Nobody should have shell access to the server except you.
- Give each team member their own sign-in (Admin → Team) with the lowest role that does the job. Switch people off the day they leave.
- Use a long, unique owner password and keep two-step sign-in on.

**Not using Docker?** `npm ci && npm run build`, then `DATA_DIR=/var/lib/surya-foods DATA_ENCRYPTION_KEY=... SITE_URL=https://your-domain PORT=3000 node .next/standalone/server.js` (copy `public` and `.next/static` next to it as in the Dockerfile) behind any HTTPS proxy.
