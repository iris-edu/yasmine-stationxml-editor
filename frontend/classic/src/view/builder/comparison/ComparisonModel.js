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
*
* 2026-12-17, version 4.4.0-beta: ISTI, Xander
*
* ****************************************************************************/


Ext.define('yasmine.view.xml.builder.comparison.ComparisonModel', {
  extend: 'Ext.app.ViewModel',
  alias: 'viewmodel.comparison',
  data: {
    xml1ChartIsLoading: false,
    xml2ChartIsLoading: false,
    xml3ChartIsLoading: false,
    xml1ChannelTitle: 'N/A',
    xml1NodeInstanceId: null,
    xml2NodeInstanceId: null,
    xml1ChartChannelResponseImageUrl: null,
    xml2ChartChannelResponseImageUrl: null,
    xml2Id: null,
    // True once the user picked the right-hand channel; auto-matching stops (issue #25).
    xml2ChannelPinned: false,
    xml3Id: null,
    minFrequency: 0.001,
    maxFrequency: null,
    plotLoading: false
  },
  stores: {
    xmlStore: {
      model: 'yasmine.model.Xml',
      autoLoad: true,
      remoteFilter: false,
      remoteSort: false,
      autoSync: false,
      pageSize: 0,
      sorters: [{
        property: 'name',
        direction: 'ASC'
      }],
    },
    xml2ChannelStore: {
      fields: ['id', 'label', 'title', 'network', 'station', 'location', 'channel',
        'startDate', 'endDate', 'hasResponse'],
      proxy: 'memory',
      data: []
    },
    // ResponseRecalculateUtil.applyPlotStages falls back to vm.setStores() when this
    // store is missing, and in ExtJS 6.2 that replaces every store of the ViewModel
    // (xmlStore, xml2ChannelStore) after the first plot.
    plotStageStore: {
      fields: ['number', 'label'],
      data: []
    }
  },
  formulas: {
    xml1ChartMessage: function (get) {
      if (get('xml1ChartIsLoading')) {
        return 'Loading ...';
      }
      if (!get('xml1NodeInstanceId')) {
        return 'Please select a channel!';
      }
      if (!get('xml1ChartChannelResponseImageUrl')) {
        return 'Selected channel doesn\'t have a response.';
      }
      return '';
    },
    xml2ChartMessage: function (get) {
      if (!get('xml2Id')) {
        return 'Please select an XML!'
      }
      if (get('xml2ChartIsLoading')) {
        return 'Loading ...';
      }
      if (!get('xml2NodeInstanceId')) {
        if (!get('xml1NodeInstanceId')) {
          return 'Please select a channel!'
        }
        return 'Cannot find a similar channel. Pick one from the Channel list.'
      }
      if (!get('xml2ChartChannelResponseImageUrl')) {
        return 'Channel was found, but it doesn\'t have a response.'
      }
      return '';
    },
    xml3ChartMessage: function (get) {
      if (get('xml3ChartIsLoading')) {
        return 'Loading ...';
      }
      if (!get('xml1ChartChannelResponseImageUrl') || !get('xml2ChartChannelResponseImageUrl')) {
        return 'Both responses should be selected to see their difference here.'
      }
      return '';
    }
  }
});
