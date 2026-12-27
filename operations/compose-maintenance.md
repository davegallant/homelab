# Compose maintenance

Normal deployment pulls missing images and starts the desired stack. It does
not remove networks or images. Retain the previous configuration and image for
rollback; registry availability must not be the only rollback path.

A weekly timer (`docker-image-prune`, from `roles/host_maintenance`) removes
images that no container uses and that were pulled over 30 days ago. It keeps
the newest unused image of every repository still in use, for rollback. A failed
run shows up in `host-health`. To preview it on a host:
`DRY_RUN=1 docker-image-prune`.

To free space sooner, run `just prune-images <inventory-host>`. It has no such
rollback guard: it removes every unused image created more than 30 days ago,
which can include the previous release. Both leave containers, volumes, networks
and build cache alone.
