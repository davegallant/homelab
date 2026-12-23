# Anki's official sync server, compiled from upstream source at a release tag.
# Ankitects publishes no image; this public, credential-holding service is not
# built by a third party. Bump ANKI_VERSION and the justfile tag together.
ARG ANKI_VERSION=26.11

FROM docker.io/library/rust:1.100.1-alpine3.23@sha256:3157e5819a3f58357087727fe303b55d8a135258d965fc99ad6060f33dd870c3 AS builder
ARG ANKI_VERSION
RUN apk add --no-cache build-base protobuf
# Newer Cargo nests build output per package, which breaks the relative path
# Anki's crates use to share this file under cargo install.
ENV DESCRIPTORS_BIN=/tmp/anki_descriptors.bin
RUN cargo install --locked --root /out \
    --git https://github.com/ankitects/anki.git --tag "${ANKI_VERSION}" \
    anki-sync-server

FROM docker.io/library/alpine:3.25@sha256:deacde40308b959536d03736c06b3d40e090189155a25fe244ec5c606cf9dc2e
COPY --from=builder /out/bin/anki-sync-server /usr/local/bin/anki-sync-server
USER 1000:1000
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/anki-sync-server"]
