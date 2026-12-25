# Got Your Back (Gmail backup) from its official release, plus a wrapper that
# keeps gyb's SQLite database off NFS. Upstream publishes no image. Bump
# GYB_VERSION, GYB_SHA256 and the justfile tag together.
FROM docker.io/library/python:3.14-slim-trixie@sha256:6d1ef73b35eb9aa9e2e268517bc82e2e8ec7a74dbac397b46c70b020331084d0 AS builder
ARG GYB_VERSION=1.97
ARG GYB_SHA256=112270a87200313fc0a73f3a89e9b53e1d610dba07d0b7b0a061673200911878
ADD --checksum=sha256:${GYB_SHA256} \
    https://github.com/GAM-team/got-your-back/releases/download/v${GYB_VERSION}/gyb-${GYB_VERSION}-linux-x86_64-glibc2.35.tar.xz \
    /tmp/gyb.tar.xz
RUN python3 -c "import tarfile; tarfile.open('/tmp/gyb.tar.xz').extractall('/opt', filter='data')" \
    && chmod -R a+rX /opt/gyb

FROM docker.io/library/python:3.14-slim-trixie@sha256:6d1ef73b35eb9aa9e2e268517bc82e2e8ec7a74dbac397b46c70b020331084d0
COPY --from=builder /opt/gyb /opt/gyb
COPY gyb_backup.py /app/gyb_backup.py
ENV PYTHONDONTWRITEBYTECODE=1
USER 1000:1000
ENTRYPOINT ["python3", "/app/gyb_backup.py"]
