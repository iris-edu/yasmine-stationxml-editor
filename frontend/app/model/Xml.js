/* ****************************************************************************
*
* This file is part of the yasmine editing tool.
*
* yasmine (Yet Another Station Metadata INformation Editor), a tool to
* create and edit station metadata information in FDSN stationXML format,
* is a common development of IRIS and RESIF.
* Development and addition of new features is shared and agreed between * IRIS and RESIF.
*
*
* Version 1.0 of the software was funded by SAGE, a major facility fully
* funded by the National Science Foundation (EAR-1261681-SAGE),
* development done by ISTI and led by IRIS Data Services.
* Version 2.0 of the software was funded by CNRS and development led by * RESIF.
*
* This program is free software; you can redistribute it
* and/or modify it under the terms of the GNU Lesser General Public
* License as published by the Free Software Foundation; either
* version 3 of the License, or (at your option) any later version. *
* This program is distributed in the hope that it will be
* useful, but WITHOUT ANY WARRANTY; without even the implied warranty
* of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
* GNU Lesser General Public License (GNU-LGPL) for more details. *
* You should have received a copy of the GNU Lesser General Public
* License along with this software. If not, see
* <https://www.gnu.org/licenses/>
*
*
* 2019/10/07 : version 2.0.0 initial commit
* 2026-09-24, version 4.3.1-beta: ASGSR, Alexey Emanov
*
* ****************************************************************************/


Ext.define('yasmine.model.Xml', {
    extend: 'Ext.data.Model',
    requires: [
        'Ext.data.identifier.Negative'
    ],
    identifier: 'negative',
    proxy: {
        type: 'rest',
        url: '/api/xml/',
        reader: {
            type: 'json',
            rootProperty: 'data',
            totalProperty: 'totalCount'
        }
    },
    fields: [
        { name: 'id', type: 'int', persist: false },
        { name: 'name', type: 'string', persist: true },
        { name: 'source', type: 'string', persist: true },
        { name: 'module', type: 'string', persist: true },
        { name: 'uri', type: 'string', persist: true },
        { name: 'sender', type: 'string', persist: true },
        {
            name: 'schemaVersion',
            type: 'string',
            mapping: 'schema_version',
            defaultValue: '1.2',
            persist: false,
            convert: function () { return '1.2'; }
        },
        { name: 'updated_at', type: 'date', persist: false, dateFormat: 'Y-m-d\\TH:i:s'},
        { name: 'created_at', type: 'date', persist: true, dateFormat: 'Y-m-d\\TH:i:s'}
    ],
    validators: {
        name: { type: 'presence', allowEmpty: false },
        source: { type: 'presence', allowEmpty: false },
        created_at: { type: 'presence', allowEmpty: false }
    }
});
