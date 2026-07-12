# Protomass Restic Backups

Protomass uses `restic` with Backblaze B2's S3-compatible API to back up durable production data from a single VPS.

## Backup scope

Backed up:

- `/var/lib/protomass`

This should include:

- the production SQLite database
- uploaded model files
- generated thumbnails
- order completion photos

Not backed up:

- `/var/cache/protomass`

Slice outputs and other disposable artifacts should stay outside the backup set.

Those cache artifacts should be pruned separately by the cache cleanup job described in [cache-cleanup.md](cache-cleanup.md).

## Files in this repo

- [scripts/backup-protomass.sh](../../scripts/backup-protomass.sh): runs `restic backup` and applies retention
- [scripts/restore-protomass.sh](../../scripts/restore-protomass.sh): restores a snapshot into a target directory
- [ops/systemd/protomass-backup.service](../systemd/protomass-backup.service): systemd service template
- [ops/systemd/protomass-backup.timer](../systemd/protomass-backup.timer): daily timer template
- [ops/restic.env.example](../restic.env.example): example secret env file

## Prerequisites

Install host dependencies first:

```sh
sudo bash ops/setup-vps.sh
```

That installs `restic` on the VPS.

## Server-side secret file

Create a root-owned env file at `/etc/protomass/restic.env`:

```sh
sudo install -d -m 0750 /etc/protomass
sudo cp ops/restic.env.example /etc/protomass/restic.env
sudo chmod 600 /etc/protomass/restic.env
sudo chown root:root /etc/protomass/restic.env
```

Fill it with real values:

```sh
RESTIC_REPOSITORY="s3:https://s3.<your-region>.backblazeb2.com/<your-bucket>/protomass"
RESTIC_PASSWORD="replace-with-a-long-random-password"
AWS_ACCESS_KEY_ID="replace-me"
AWS_SECRET_ACCESS_KEY="replace-me"
AWS_DEFAULT_REGION="<your-region>"
RESTIC_HOST="protomass-vps"
```

Replace the bucket path and region with the exact values from your Backblaze S3-compatible endpoint.

## Generate a secure `RESTIC_PASSWORD`

`RESTIC_PASSWORD` is the encryption password for the backup repository. Backblaze does not generate this for you. You must create it yourself and keep it safe.

Generate a strong random password on the VPS:

```sh
openssl rand -base64 32
```

Important:

- do not reuse an existing app password or server password
- store a copy in your team password manager or another secure recovery location
- if you lose `RESTIC_PASSWORD`, you will not be able to restore the backups

## Create the Backblaze B2 bucket and S3 credentials

1. Create a private B2 bucket for Protomass backups.
2. Create an S3-compatible application key limited to that bucket.
3. Put the S3 key ID, S3 application key, and region into `/etc/protomass/restic.env`.
4. Set a B2 lifecycle rule to keep only the last version of each file so hidden old object versions do not accumulate forever.

This repo intentionally uses restic's `s3:` backend instead of its native `b2:` backend because restic currently recommends the S3-compatible path for Backblaze B2.

## Initialize the restic repository

Initialize the repository once:

```sh
sudo bash -lc 'set -a; . /etc/protomass/restic.env; set +a; restic init'
```

You can run this from any directory on the server because it loads `/etc/protomass/restic.env` explicitly.

## Install the systemd units

The included service template assumes the app is deployed at `/opt/protomass/app`.

If your deploy path is different, update `ExecStart` in [ops/systemd/protomass-backup.service](../systemd/protomass-backup.service) before installing.

Install the units:

```sh
sudo cp ops/systemd/protomass-backup.service /etc/systemd/system/protomass-backup.service
sudo cp ops/systemd/protomass-backup.timer /etc/systemd/system/protomass-backup.timer
sudo systemctl daemon-reload
sudo systemctl enable --now protomass-backup.timer
```

## Run a manual backup

Run an immediate backup:

```sh
sudo systemctl start protomass-backup.service
```

Inspect logs:

```sh
sudo journalctl -u protomass-backup.service -n 100 --no-pager
```

## Validate timer state

Confirm the timer is active:

```sh
sudo systemctl status protomass-backup.timer
sudo systemctl list-timers protomass-backup.timer
```

## Inspect snapshots

List snapshots:

```sh
sudo bash -lc 'set -a; . /etc/protomass/restic.env; set +a; restic snapshots'
```

The backup script keeps:

- 7 daily
- 4 weekly
- 6 monthly

If restic cannot reach the repository, double-check that:

- `RESTIC_REPOSITORY` points at your exact S3 endpoint and bucket path
- `AWS_DEFAULT_REGION` matches the region embedded in that endpoint
- the S3-compatible application key has access to the target bucket

## Restore into a safe staging path

Restore the latest snapshot into a temporary directory:

```sh
sudo mkdir -p /srv/restore/protomass
sudo /opt/protomass/app/scripts/restore-protomass.sh latest /srv/restore/protomass
```

Restore a specific snapshot:

```sh
sudo /opt/protomass/app/scripts/restore-protomass.sh 8f4ab2c1 /srv/restore/protomass
```

The restore script refuses to write into `/var/lib/protomass` unless you explicitly pass `--allow-live-target`.

## Post-restore validation

After restoring into a safe target, verify that the restored tree contains:

- `var/lib/protomass/db/` with the production SQLite database
- `var/lib/protomass/models/` with uploaded model files
- `var/lib/protomass/thumbnails/` with generated thumbnails
- `var/lib/protomass/order-photos/` with completion photos

Also verify that:

- the database file opens cleanly
- expected recent uploads are present
- directory ownership and file permissions look sane before any manual copy-back

Do not restore directly into `/var/lib/protomass` unless you intentionally mean to overwrite the live data tree.
