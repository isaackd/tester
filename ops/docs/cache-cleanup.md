# Cache Cleanup

Protomass keeps disposable slice output artifacts under `/var/cache/protomass`. Those files are not part of the durable backup set and should be pruned automatically so they do not grow without bound.

## What gets cleaned

The included cleanup script targets the slice output directory:

- `/var/cache/protomass/slices`

It removes regular files older than the configured retention window and then removes any empty directories left behind.

## Files in this repo

- [scripts/cleanup-protomass-cache.sh](../../scripts/cleanup-protomass-cache.sh): deletes stale slice output files
- [ops/systemd/protomass-cache-cleanup.service](../systemd/protomass-cache-cleanup.service): systemd service template
- [ops/systemd/protomass-cache-cleanup.timer](../systemd/protomass-cache-cleanup.timer): daily timer template

## Default retention

By default, the cleanup script keeps the last 2 days of slice output files.

You can override that at runtime with:

```sh
CACHE_RETENTION_DAYS=2
```

You can also override the target directory:

```sh
CACHE_DIR=/var/cache/protomass/slices
```

If `CACHE_DIR` is not set, the script uses `PROTOMASS_SLICE_OUTPUT_DIR` when available, otherwise it falls back to `/var/cache/protomass/slices`.

## Install the systemd units

The included service template assumes the app is deployed at `/opt/protomass/app`.

If your deploy path is different, update `ExecStart` in [ops/systemd/protomass-cache-cleanup.service](../systemd/protomass-cache-cleanup.service) before installing.

Install the units:

```sh
sudo cp ops/systemd/protomass-cache-cleanup.service /etc/systemd/system/protomass-cache-cleanup.service
sudo cp ops/systemd/protomass-cache-cleanup.timer /etc/systemd/system/protomass-cache-cleanup.timer
sudo systemctl daemon-reload
sudo systemctl enable --now protomass-cache-cleanup.timer
```

## Run a manual cleanup

Run an immediate cleanup:

```sh
sudo systemctl start protomass-cache-cleanup.service
```

Inspect logs:

```sh
sudo journalctl -u protomass-cache-cleanup.service -n 100 --no-pager
```

## Validate timer state

Confirm the timer is active:

```sh
sudo systemctl status protomass-cache-cleanup.timer
sudo systemctl list-timers protomass-cache-cleanup.timer
```

## Notes

- Only cache artifacts under `/var/cache/protomass` should be cleaned here. Durable data under `/var/lib/protomass` should never be managed by this script.
