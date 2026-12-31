# check=skip=FromPlatformFlagConstDisallowed
# ****************************************************************************
#
# This file is part of the yasmine editing tool.
#
# yasmine (Yet Another Station Metadata INformation Editor), a tool to
# create and edit station metadata information in FDSN stationXML format,
# is a common development of IRIS and RESIF.
# Development and addition of new features is shared and agreed between * IRIS and RESIF.
#
#
# Version 1.0 of the software was funded by SAGE, a major facility fully
# funded by the National Science Foundation (EAR-1261681-SAGE),
# development done by ISTI and led by IRIS Data Services.
# Version 2.0 of the software was funded by CNRS and development led by * RESIF.
#
# This program is free software; you can redistribute it
# and/or modify it under the terms of the GNU Lesser General Public
# License as published by the Free Software Foundation; either
# version 3 of the License, or (at your option) any later version. *
# This program is distributed in the hope that it will be
# useful, but WITHOUT ANY WARRANTY; without even the implied warranty
# of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
# GNU Lesser General Public License (GNU-LGPL) for more details. *
# You should have received a copy of the GNU Lesser General Public
# License along with this software. If not, see
# <https://www.gnu.org/licenses/>
#
#
# 2026/12/10 : Xander - single self-contained image (UI + API + SQLite)
# 2026/12/16 : Xander - frontend-dist stage exports the compiled UI for the pip package
#
# ****************************************************************************/

# Self-contained yasmine image: the ExtJS production build is served by the
# Tornado backend, and all state (SQLite database, NRL/IAL libraries, logs)
# lives in /opt/yasmine/data. Run it with:
#
#   docker run -d -p 8801:80 -v yasmine-data:/opt/yasmine/data \
#       ghcr.io/iris-edu/yasmine-stationxml-editor:latest
#
# Build it from the repository root:  docker build -t yasmine .
# The docker-compose.yml setup (live-reloading dev containers) is unchanged.

# ---------------------------------------------------------------------------
# Stage 1: build the ExtJS UI with Sencha Cmd.
# Sencha Cmd ships x86-64 binaries (PhantomJS for theme slicing), so this stage
# always runs as linux/amd64; its output is plain JS/CSS usable on any platform.
# ---------------------------------------------------------------------------
FROM --platform=linux/amd64 eclipse-temurin:8-jre AS frontend

ARG SENCHA_CMD_VERSION=6.5.3.6

RUN apt-get update && \
    apt-get install -y --no-install-recommends wget unzip fontconfig libfreetype6 && \
    rm -rf /var/lib/apt/lists/*

RUN wget -q "http://cdn.sencha.com/cmd/${SENCHA_CMD_VERSION}/no-jre/SenchaCmd-${SENCHA_CMD_VERSION}-linux-amd64.sh.zip" \
        -O /tmp/senchacmd.zip && \
    unzip -q -p /tmp/senchacmd.zip > /tmp/senchacmd.sh && \
    sh /tmp/senchacmd.sh -q -dir /opt/Sencha/Cmd -Dall=true && \
    rm /tmp/senchacmd.zip /tmp/senchacmd.sh

ENV PATH="/opt/Sencha/Cmd:${PATH}" \
    OPENSSL_CONF=/dev/null

# The Ext 6.2 framework is committed under frontend/ext. The production build
# writes to ../backend/yasmine/static/js/yasmine and updates the page template
# ../backend/yasmine/templates/index.html (see frontend/app.json).
WORKDIR /code/frontend
COPY backend/yasmine/templates/ /code/backend/yasmine/templates/
COPY frontend/ ./
RUN sencha app build production

# Stamp the version shown in Help > About (same variables the old CI job set).
ARG VERSION=""
ARG COMMIT_SHA=""
ARG BUILD_TIMESTAMP=""
RUN app=/code/backend/yasmine/static/js/yasmine/classic/app.js && \
    { echo "var releaseVersion=\"${VERSION}\";"; \
      echo "var buildTimestamp=\"${BUILD_TIMESTAMP}\";"; \
      echo "var commitRevision=\"${COMMIT_SHA}\";"; \
      cat "$app"; } > /tmp/app.js && \
    mv /tmp/app.js "$app"

# Only the compiled UI and the templates Sencha rewrites, for CI to export with
#   docker build --target frontend-dist --output type=local,dest=<dir> .
# and put into the pip package (see the "package" job in .github/workflows/yasmine.yml).
# The final image does not use this stage.
FROM scratch AS frontend-dist
COPY --from=frontend /code/backend/yasmine/static/js/yasmine /static/js/yasmine
COPY --from=frontend /code/backend/yasmine/templates /templates

# ---------------------------------------------------------------------------
# Stage 2: install Python dependencies (gcc stays out of the final image).
# ---------------------------------------------------------------------------
FROM python:3.13-slim AS backend-deps

RUN apt-get update && \
    apt-get install -y --no-install-recommends gcc libc6-dev && \
    rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir --upgrade pip setuptools && \
    pip install --no-cache-dir -r /tmp/requirements.txt

# ---------------------------------------------------------------------------
# Stage 3: runtime.
# ---------------------------------------------------------------------------
FROM python:3.13-slim

ARG VERSION=""
LABEL org.opencontainers.image.title="yasmine" \
      org.opencontainers.image.description="yasmine StationXML editor (UI and API in one container)" \
      org.opencontainers.image.source="https://github.com/iris-edu/yasmine-stationxml-editor" \
      org.opencontainers.image.licenses="LGPL-3.0-or-later" \
      org.opencontainers.image.version="${VERSION}"

COPY --from=backend-deps /usr/local/lib/python3.13/site-packages /usr/local/lib/python3.13/site-packages
COPY --from=backend-deps /usr/local/bin /usr/local/bin

WORKDIR /opt/yasmine/src
COPY backend/ ./
COPY --from=frontend /code/backend/yasmine/static/js/yasmine ./yasmine/static/js/yasmine
COPY --from=frontend /code/backend/yasmine/templates ./yasmine/templates

ENV PYTHONUNBUFFERED=1
VOLUME /opt/yasmine/data
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1/', timeout=4)" || exit 1

# Create/upgrade the SQLite schema in the data volume, then serve UI + API on port 80.
CMD ["sh", "-c", "python yasmineapp.py syncdb upgrade heads && exec python yasmineapp.py runserver"]
