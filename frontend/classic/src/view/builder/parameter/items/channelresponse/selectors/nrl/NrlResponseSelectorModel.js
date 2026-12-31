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
* 2026-09-24, version 4.3.0-beta: ASGSR, Alexey Emanov
*
* ****************************************************************************/


Ext.define('yasmine.view.xml.builder.parameter.items.channelresponse.nrlselector.NrlResponseSelectorModel', {
  extend: 'Ext.app.ViewModel',
  alias: 'viewmodel.nrl-response-selector',
  data: {
    sensorSelection: null,
    sensorKeys: [],
    sensorPreview: null,

    dataloggerSelection: null,
    dataloggerKeys: [],
    dataloggerPreview: null,

    minFrequency: 0.001,
    maxFrequency: null,

    channelResponseImageUrl: null,
    channelResponseCsvUrl: null,
    channelResponseText: null,
    channelResponseWarningHtml: null,

    wizardMode: false,
    responseTree: null,
    activeSelectorTab: 0,
    responseElement: null,
    plotStartStage: null,
    plotEndStage: null,
    hasPlotStages: false,
    plotLoading: false
  },
  stores: {
    plotStageStore: {
      fields: ['number', 'label'],
      data: []
    },
    sensorStore: {
      type: 'tree',
      model: 'yasmine.view.xml.builder.parameter.items.channelresponse.nrllselector.Response',
      proxy: {
        type: 'rest',
        url: '/api/nrl/sensors/',
        paramsAsJson: true
      },
      autoLoad: false,
      root: {
        id: 0,
        text: '<b>sensor</b>'
      }
    },
    dataloggerStore: {
      type: 'tree',
      model: 'yasmine.view.xml.builder.parameter.items.channelresponse.nrllselector.Response',
      proxy: {
        type: 'rest',
        url: '/api/nrl/dataloggers/',
        paramsAsJson: true
      },
      autoLoad: false,
      root: {
        id: 0,
        text: '<b>datalogger</b>'
      }
    }
  },
  formulas: {
    dataloggerStatus: function (get) {
      return (get('dataloggerPreview'))
        ? ' <i class="x-fa fa-check yasmine-status-success"></i>'
        : ' <i class="x-fa fa-ban yasmine-status-danger"></i>';
    },
    sensorStatus: function (get) {
      return (get('sensorPreview'))
        ? ' <i class="x-fa fa-check yasmine-status-success"></i>'
        : ' <i class="x-fa fa-ban yasmine-status-danger"></i>';
    },
    responseStatus: function (get) {
      let element = get('responseElement');
      let ready = (element === 'integrated' || element === 'soh')
        ? !!get('dataloggerPreview')
        : (get('sensorPreview') && get('dataloggerPreview'));
      return ready
        ? ' <i class="x-fa fa-check yasmine-status-success"></i>'
        : ' <i class="x-fa fa-ban yasmine-status-danger"></i>';
    },
    instrumentTabTitle: function (get) {
      let element = get('responseElement');
      let label = element === 'integrated' ? 'Integrated' : (element === 'soh' ? 'SOH' : 'Datalogger');
      return get('dataloggerStatus') + ' ' + label;
    },
    responsePreviewWizardCls: function (get) {
      return get('wizardMode') ? 'response-preview-wizard' : '';
    },
  }
});


Ext.define('yasmine.view.xml.builder.parameter.items.channelresponse.nrllselector.Response', {
  extend: 'Ext.data.TreeModel',
  fields: [
    { name: 'text', type: 'string', persist: false },
    { name: 'key', type: 'string', persist: false },
    { name: 'leaf', type: 'boolean', persist: false },
    {
      name: 'title',
      type: 'string',
      persist: false,
      convert: function (value, record) {
        let delimiter = record.get('key') ? ':' : '';
        let text = record.get('text').replace('Select the', '').trim();
        if (!text) {
          text = '';
          delimiter = '';
        }
        return `<b>${text}${delimiter}</b> ${record.get('key')}`
      }
    }
  ]
});
