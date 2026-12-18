# Anki's official sync server, compiled from upstream source at a release tag.
# Ankitects publishes no image; this public, credential-holding service is not
# built by a third party. Bump ANKI_VERSION and the justfile tag together.
ARG ANKI_VERSION=26.11

FROM docker.io/library/rust:1.100.0-alpine3.23@sha256:9577a4edf61be25721f5fa4006ad463b83ea52c0a17c6e6b673c72c794aee738 AS builder
ARG ANKI_VERSION
RUN apk add --no-cache build-base protobuf
RUN cargo install --locked --root /out \
    --git https://github.com/ankitects/anki.git --tag "${ANKI_VERSION}" \
    anki-sync-server

FROM docker.io/library/alpine:3.23@sha256:469c9ea410b9215eaee7976ba6c0639039b444be8e5d638f7abbada189971eb2
COPY --from=builder /out/bin/anki-sync-server /usr/local/bin/anki-sync-server
USER 1000:1000
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/anki-sync-server"]
