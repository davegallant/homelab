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
