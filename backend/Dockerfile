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
# 2019/10/07 : version 2.0.0 initial commit
# 2026-09-25, version 4.3.3-beta: ASGSR, Alexey Emanov
# 2026-12-16, Xander - install libc6-dev so obspy compiles on ARM (no Linux arm64 wheel)
#
# ****************************************************************************/

# Multi-stage build: gcc and libc6-dev stay in the builder only (smaller runtime image, fewer CVEs).
# libc6-dev provides the C headers pip needs to compile obspy where PyPI has no
# wheel for the platform (Linux arm64, e.g. Docker on Apple Silicon).
# setuptools is installed explicitly in runtime for dependency compatibility on Python 3.12+.
#
# Chrome/ChromeDriver are intentionally omitted: the app runtime does not need them.
# GUI selenium tests (yasmine.app.tests.gui) require a separate test image/host with
# a matching browser if re-enabled.
FROM python:3.13-slim AS builder
WORKDIR /opt/yasmine/src

RUN apt-get update && \
    apt-get install -y --no-install-recommends gcc libc6-dev && \
    rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt requirements.txt
RUN pip install --no-cache-dir --upgrade pip setuptools && \
    pip install --no-cache-dir -r requirements.txt

FROM python:3.13-slim
WORKDIR /opt/yasmine/src

RUN pip install --no-cache-dir --upgrade pip setuptools

COPY --from=builder /usr/local/lib/python3.13/site-packages /usr/local/lib/python3.13/site-packages
COPY --from=builder /usr/local/bin /usr/local/bin
COPY backend/ .
# .gi[t] matches only .git and copies nothing when it is missing (a release
# archive has no .git), so the build works from a clone or a release download.
COPY .gi[t] /tmp/yasmine-git/
RUN python -c "from yasmine.app.utils.build_info import write_image_build_info; write_image_build_info('/tmp/yasmine-git', '/opt/yasmine/build-info.json')" \
    && rm -rf /tmp/yasmine-git
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1/healthz')"
CMD python yasmineapp.py syncdb upgrade heads ; python yasmineapp.py runserver
