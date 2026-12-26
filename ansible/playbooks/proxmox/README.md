# proxmox

Disk failure warnings for `pve-g3-1` and `pve-g3-2`. `smartd` checks every
physical disk and sends each warning to Gotify twice:

- `smartd-gotify.sh` pushes it at priority 10, using the server and token of
  Proxmox's `gotify` notification target. iGotify turns 10 into an iOS critical
  alert, which sounds on a muted phone if Critical Alerts are allowed for
  iGotify in the iOS settings;
- mail to root, which Proxmox forwards at a priority that makes no sound, is
  the fallback.

The hosts do this for the TrueNAS and `cinema` VMs too, whose virtual disks
hide SMART data.

`storage-health.sh` runs every hour (`storage-health.timer`) and pushes to
Gotify once each time a level is crossed:

- an LVM thin pool reaches 85, 90 or 95% (data or metadata). 95% sounds on a
  muted phone, because guests get write errors when a pool is full;
- an NVMe drive has used 70, 80, 90 or 100% of its rated writes. SATA SSDs are
  not covered: their wear attributes differ by vendor;
- the check cannot read a pool or drive.

`journalctl -u storage-health` shows the readings.

```sh
just run proxmox                          # apply
just run proxmox --tags all,smartd_test   # apply, then send a test warning per host
```

Expect two Gotify messages per host from the test, one of them with a sound. If
the loud one is missing, check `journalctl -u smartmontools`; for the other,
`journalctl -t proxmox-mail-forward` and `postqueue -p`.

- Other root mail, such as cron errors, reaches Gotify through the same rule.
- The playbook creates the `system-mail` matcher but does not change an
  existing one. To change it, delete it under Datacenter > Notifications and
  run the playbook again.
- `smartctl -l selftest /dev/<disk>` shows self-test results, and
  `smartd -q showtests` shows upcoming tests.

## Control-plane backup

`staged-vm-backup` backs up `k8s-cp-1` (VM 142) at 01:15 to `backup-staging`, a
60 GiB volume on the WD Blue in `pve-g3-1`. It then copies the finished dump to
the `proxmox-backups` NFS share on TrueNAS. One dump stays local and two stay on
TrueNAS. A failure of any step is pushed to Gotify.

Do not add VM 142 back to the Proxmox 02:00 job, which writes to TrueNAS
directly. While a VM is backed up live, its disk writes can wait for the backup
target. On 2026-12-26 that caused etcd timeouts, lost leader elections and 503s
on both gateways. Fleecing and `iothread=1` did not prevent it; the same backup
to a local disk caused no timeouts.

The 02:00 job lives only in Proxmox (`/etc/pve/jobs.cfg`). It uses fleecing on
`local-lvm`, and `talos-cluster/configure-backups.yml` sets which Talos VMs are
in it.

```sh
just run proxmox --tags staged_backup             # apply
ssh pve-g3-1 systemctl start staged-vm-backup     # run now, about 40 minutes
ssh pve-g3-1 journalctl -u staged-vm-backup       # result
```
