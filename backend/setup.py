#!/usr/bin/env python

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
# 2026-09-20, version 4.2.0-beta: ASGSR, Alexey Emanov
# 2026-12-11: skip comment lines in requirements.txt, Xander
# 2026-12-16: release package name and version from VERSION file (issue #28), Xander
#
# ****************************************************************************/


import os

from setuptools import find_packages, setup

HERE = os.path.dirname(os.path.abspath(__file__))

# CI writes the release version (e.g. 4.5.0 from tag v4.5.0) to VERSION before it
# builds the package, and the file travels inside the .tar.gz so pip sees the same
# version when it installs it. A plain checkout has no VERSION file.
version = '1.0'
version_file = os.path.join(HERE, 'VERSION')
if os.path.exists(version_file):
    with open(version_file, 'rt') as f:
        version = f.read().strip() or version

with open(os.path.join(HERE, 'README.md'), 'rt', encoding='utf-8') as f:
    long_description = f.read()

requires = []
with open(os.path.join(HERE, 'requirements.txt'), 'rt') as f:
    for line in f:
        line = line.split('#', 1)[0].strip()
        if line:
            requires.append(line)

setup(
    name='yasmine-stationxml-editor',
    version=version,
    packages=find_packages(),
    package_data={
        '': [
            '*.xml',
            'data/*.*',
            'arol/*.json',
            'gatito/*.json',
            'resources/schemas/stationxml/1.2/*',
        ]
    },
    include_package_data=True,
    description='Yet Another Station Metadata INformation Editor: create and edit FDSN StationXML',
    long_description=long_description,
    long_description_content_type='text/markdown',
    url='https://github.com/iris-edu/yasmine-stationxml-editor',
    license='LGPL-3.0-or-later',
    scripts=['yasmineapp.py'],
    install_requires=requires,
    python_requires='>=3.9,<3.14',
    classifiers=[
        'Environment :: Web Environment',
        'Operating System :: OS Independent',
        'Programming Language :: Python',
        'Programming Language :: Python :: 3',
        'Programming Language :: Python :: 3.9',
        'Programming Language :: Python :: 3.10',
        'Programming Language :: Python :: 3.11',
        'Programming Language :: Python :: 3.12',
        'Programming Language :: Python :: 3.13',
        'Topic :: Internet :: WWW/HTTP',
        'Topic :: Internet :: WWW/HTTP :: Dynamic Content'
    ]
)
