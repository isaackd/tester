# Deployment

Deploying Protomass on a single VPS with durable storage, backups, and the background worker.

## Prepare the VPS

The repo includes [ops/setup-vps.sh](../setup-vps.sh) to prepare a production VPS with the base system dependencies Protomass expects.

It installs and configures:

- Node.js
- PM2
- `pm2-logrotate`
- `restic`
- PrusaSlicer
- `stl-thumb`

Run it as root:

```sh
sudo bash ops/setup-vps.sh
```

If needed, set the PM2 user explicitly:

```sh
sudo PM2_USER=ubuntu bash ops/setup-vps.sh
```

If the app will not be deployed at `/opt/protomass/app`, set `PROTOMASS_APP_DIR` before running the script so it can seed the printer profile correctly.

## Set production env values

Use [.env.production.example](../../.env.production.example) as the template.

Make sure these are correct:

- `BETTER_AUTH_BASE_URL`
- `BETTER_AUTH_SECRET`
- `DB_FILE_NAME`
- `AUTH_DRIZZLE_URL`
- `PROTOMASS_MODEL_STORAGE_DIR`
- `PROTOMASS_THUMBNAIL_DIR`
- `PROTOMASS_ORDER_PHOTO_DIR`
- `PROTOMASS_SLICE_OUTPUT_DIR`
- `PRUSA_SLICER_CONFIG_PATH`

## Put storage outside the repo

The repo checkout should live at `/opt/protomass/app`.

The database and uploaded files should live in durable directories like `/var/lib/protomass/...`, not inside that repo checkout.

The PM2 or deploy user must be able to write every runtime path under:

- `/var/lib/protomass`
- `/var/cache/protomass`

The printer profile should live outside the repo checkout at `/etc/protomass/printer.ini`.

## Configure restic backups

Follow [restic-backups.md](restic-backups.md).

Create the root-owned backup env file:

```sh
sudo install -d -m 0750 /etc/protomass
sudo cp ops/restic.env.example /etc/protomass/restic.env
sudo chmod 600 /etc/protomass/restic.env
sudo chown root:root /etc/protomass/restic.env
```

Fill `/etc/protomass/restic.env` with the real Backblaze S3 endpoint, region, application key, and `RESTIC_PASSWORD`.

Then complete the backup setup:

- create the private Backblaze B2 bucket
- create a limited S3-compatible application key for that bucket
- set the B2 lifecycle rule so old hidden object versions do not pile up
- confirm `RESTIC_REPOSITORY` uses the bucket's exact S3 endpoint and correct region

Initialize the restic repository once:

```sh
sudo bash -lc 'set -a; . /etc/protomass/restic.env; set +a; restic init'
```

Install and enable the backup timer:

```sh
sudo cp ops/systemd/protomass-backup.service /etc/systemd/system/protomass-backup.service
sudo cp ops/systemd/protomass-backup.timer /etc/systemd/system/protomass-backup.timer
sudo systemctl daemon-reload
sudo systemctl enable --now protomass-backup.timer
```

Run the first backup immediately:

```sh
sudo systemctl start protomass-backup.service
sudo journalctl -u protomass-backup.service -n 100 --no-pager
```

Confirm backup state:

```sh
sudo bash -lc 'set -a; . /etc/protomass/restic.env; set +a; restic snapshots'
sudo systemctl status protomass-backup.timer
sudo systemctl list-timers protomass-backup.timer
```

Test a restore into a safe non-live path:

```sh
sudo mkdir -p /srv/restore/protomass
sudo /opt/protomass/app/scripts/restore-protomass.sh latest /srv/restore/protomass
```

Before going live, confirm:

- `/etc/protomass/restic.env` exists with real credentials
- `restic init` has been run against the production repository
- `protomass-backup.timer` is enabled
- at least one manual backup completed successfully
- `restic snapshots` shows the new snapshot
- `ops/systemd/protomass-backup.service` points at the real repo checkout path if it is not `/opt/protomass/app`
- at least one restore test succeeded into a safe non-live directory

## Configure cache cleanup

Follow [cache-cleanup.md](cache-cleanup.md).

Install and enable the cleanup timer:

```sh
sudo cp ops/systemd/protomass-cache-cleanup.service /etc/systemd/system/protomass-cache-cleanup.service
sudo cp ops/systemd/protomass-cache-cleanup.timer /etc/systemd/system/protomass-cache-cleanup.timer
sudo systemctl daemon-reload
sudo systemctl enable --now protomass-cache-cleanup.timer
```

Run the first cleanup immediately:

```sh
sudo systemctl start protomass-cache-cleanup.service
sudo journalctl -u protomass-cache-cleanup.service -n 100 --no-pager
```

Confirm cleanup state:

```sh
sudo systemctl status protomass-cache-cleanup.timer
sudo systemctl list-timers protomass-cache-cleanup.timer
```

## Bootstrap the app

Run the app bootstrap commands as the deploy user:

```sh
npm ci
npm run storage:init
npm run dbpush
npm run seed:config
npm run build
```

`npm run seed:config` bootstraps the pricing, packing, and material config tables the app expects.

If any of the runtime paths already exist with the wrong owner, fix them before bootstrapping:

```sh
sudo chown -R ubuntu:ubuntu /var/lib/protomass /var/cache/protomass
sudo find /var/lib/protomass /var/cache/protomass -type d -exec chmod 0755 {} \;
```

Replace `ubuntu` with your real PM2 or deploy user.

## Start the processes

Start both long-lived processes under PM2:

```sh
pm2 start "npm run start" --name protomass-web
pm2 start "npm run worker:slicer" --name protomass-worker
pm2 save
pm2 startup
```

## Verify the deployment

Verify:

- the web app loads
- the worker stays alive
- `pm2 status` shows both `protomass-web` and `protomass-worker` online
- the SQLite file is created under `/var/lib/protomass/db`
- uploads, thumbnails, order photos, and slice output all write successfully
- no config startup failure appears
- no fatal DB or path errors appear
- the backup timer is active
- the cache cleanup timer is active

## Run manual smoke tests

### Auth

- sign up a fresh account
- confirm verification email arrives
- test password reset

### Quote flow

- upload a real model
- generate a quote
- confirm slice and preview complete

### Order submission

- submit one manual-review order
- if instant checkout is enabled, submit one quoted order too

### Admin flow

- log into `/admin`
- confirm the new order appears
- open order details
- download the model
- change order status
- confirm customer email behavior

### Persistence

- restart app processes
- confirm quotes still exist
- confirm orders still exist
- confirm uploaded files still exist

### Backup verification

- trigger `protomass-backup.service`
- confirm backup logs show success
- confirm a fresh snapshot exists in restic
- confirm the daily timer is scheduled
- if not already done today, restore the latest snapshot into a safe staging path and inspect the restored data tree

### Cache cleanup verification

- trigger `protomass-cache-cleanup.service`
- confirm cleanup logs show success
- confirm the daily cleanup timer is scheduled
