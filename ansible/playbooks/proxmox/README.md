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

## Staged VM backups

At 01:15 `staged-vm-backup` backs up the VMs in `proxmox_staged_vms`
(`group_vars/proxmox/vars.yaml`): `k8s-cp-1`, `k8s-w-2` and Home Assistant. It
dumps each VM to `backup-staging`, a volume on a local SSD, then copies the
finished dump to the `proxmox-backups` NFS share on TrueNAS. One dump per VM
stays local and two stay on TrueNAS. A failure is pushed to Gotify and does not
stop the VMs after it.

Do not add these VMs back to the Proxmox 02:00 job, which writes to TrueNAS
directly. While a VM is backed up live, its disk writes can wait for the backup
target. On 2026-12-26 that caused etcd timeouts, lost leader elections and 503s
on both gateways. Fleecing and `iothread=1` did not prevent it; the same backup
to a local disk caused no timeouts.

`k8s-w-1` stays in the 02:00 job. Its disk is on the same WD Blue as the staging
volume. In a test at 80 MiB/s its I/O stalled for 26–52% of the time and Grafana
and FreshRSS restarted; the NFS backup stalls it for 1–4%.

TrueNAS takes the ZFS snapshot that goes off-site at 03:00 Eastern (00:00
Pacific). A dump copied after that reaches Google Drive a day later.

`proxmox_nightly_backup` in the same file sets the 02:00 job's guests and
settings. To back up a new guest, add it there and run `configure-backups`; the
playbook stops if the job has a guest that is not listed. `mullvad-toronto`
(108) and `mullvad-tokyo` (109) are in neither job. TrueNAS (111) and OPNsense
(132) have a local job at 06:00, which is set only in Proxmox.

### Disks

| Host | Disk | Proxmox storage | Holds |
|---|---|---|---|
| `pve-g3-1` | Toshiba 256 GB NVMe | `local-lvm` | `k8s-cp-1`, Home Assistant, `cinema`, the containers |
| `pve-g3-1` | WD Blue 1 TB SATA | `moredata` | `k8s-w-1`, `backup-staging` |
| `pve-g3-2` | WD Black SN750 1 TB NVMe | `local-lvm` | every guest, `backup-staging` |

Keep `k8s-cp-1` on a different disk from `backup-staging`: a SATA SSD cannot
read and write a dump at once without stalling the VM.

### Test results from 2026-12-26

Backups of `k8s-cp-1`. Write latency is normally about 0.7 ms.

| Backup | Write latency | etcd and lease errors |
|---|---|---|
| To NFS, the night of the outage | 19–32 ms | 20 log lines |
| To NFS with fleecing | up to 18 ms | none, but node-exporter restarted |
| To NFS with fleecing and `iothread=1` | 3–22 ms | 39 log lines, stopped halfway |
| Staged, whole job | under 1 ms | none |

The staged jobs took 37 minutes for `k8s-cp-1` (at 20 MiB/s), 10 for Home
Assistant and 38 for `k8s-w-2`.

```sh
just run proxmox --tags staged_backup             # apply
just run talos-cluster/configure-backups          # after changing either VM list
ssh pve-g3-1 systemctl start staged-vm-backup     # run now
ssh pve-g3-1 journalctl -u staged-vm-backup       # result
```

## WD Black PCIe errors

On `pve-g3-2`, `nvme-disable-l1.service` turns off L1, a PCIe power-saving
state, for the WD Black SN750 at every boot. With L1 on, the drive logged about
157 corrected `RxErr` a day; with it off on 2026-12-26 the count stopped. The
kernel does not manage this link's power states, so the script uses `setpci`.

```sh
just run proxmox --tags nvme_l1
ssh pve-g3-2 'grep TOTAL /sys/bus/pci/devices/0000:01:00.0/aer_dev_correctable'
```

The count restarts at 0 on a reboot. If it climbs, check
`systemctl status nvme-disable-l1`.
