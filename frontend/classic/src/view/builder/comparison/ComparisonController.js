/* ****************************************************************************
* 2026-09-24, version 4.3.1-beta: ASGSR, Alexey Emanov
* 2026-12-17, version 4.4.0-beta: ISTI, Xander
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
* ****************************************************************************/


Ext.define('yasmine.view.xml.builder.comparison.ComparisonController', {
  extend: 'Ext.app.ViewController',
  alias: 'controller.comparison',
  requires: ['yasmine.utils.ResponseRecalculateUtil'],
  init: function () {
    this.mon(Ext.ux.Mediator, 'node-selected', this.onXml1NodeSelected, this);
    this.mon(Ext.GlobalEvents, 'resize', this.syncComparisonSplit, this, {buffer: 200});
    this.configureComparisonCharts();
  },
  configureComparisonCharts: function () {
    var names = ['xml1Chart', 'xml2Chart', 'xml3Chart'];
    var i, chart, chartModel;
    for (i = 0; i < names.length; i++) {
      chart = this.lookup(names[i]);
      chartModel = chart && chart.getViewModel && chart.getViewModel();
      if (!chartModel) {
        continue;
      }
      chartModel.set('showChartControls', false);
      chartModel.set('showDownloadButtons', false);
      // chartImageHtml does not publish until every get() dependency has a
      // value. plotLoading is set by the response editor, not by Compare.
      chartModel.set('plotLoading', false);
      chartModel.set('channelResponsePlotMessage', null);
      if (chartModel.notify) {
        chartModel.notify();
      }
    }
  },
  syncComparisonSplit: function () {
    var view = this.getView();
    yasmine.utils.ResponsiveUtil.applyComparisonSplit(this.lookup('comparisonSplit'));
    if (this.isAlive() && view.rendered && view.updateLayout) {
      view.updateLayout();
    }
  },
  _getNodeData: function (node) {
    if (!node) {
      return null;
    }
    return (typeof node.getData === 'function') ? node.getData() : node;
  },
  initData: function (node) {
    this.onXml1NodeSelected(this._getNodeData(node));
  },
  isAlive: function () {
    var view = this.getView();
    return !!(view && !view.destroyed && this.getViewModel());
  },
  onXml2Select: function (cmp, record) {
    if (!this.isAlive()) {
      return;
    }
    let vm = this.getViewModel();
    let xmlId = record.get('id');
    // An auto-match for the previous XML must not land in this one.
    this.xml2MatchToken = (this.xml2MatchToken || 0) + 1;
    this.setLoading('xml2Chart', false);
    vm.set('xml2Id', xmlId);
    vm.set('xml2ChannelPinned', false);
    vm.set('xml2NodeInstanceId', null);
    this.setPlotsUrl('xml2Chart', null);
    this.setPlotsUrl('xml3Chart', null);
    this.loadXml2Channels(xmlId).then((current) => {
      if (current) {
        this.loadXml2ChannelResponsePlotIfPossible();
      }
    });
  },
  // Issue #25: list every channel epoch of the right-hand XML so any of them can be compared.
  // Resolves to true while xmlId is still the selected XML, even when the list failed to load:
  // auto-matching does not need the list.
  loadXml2Channels: function (xmlId) {
    let token = this.xml2ChannelsToken = (this.xml2ChannelsToken || 0) + 1;
    let store = this.getViewModel().getStore('xml2ChannelStore');
    store.loadData([]);
    return yasmine.services.NodeService.loadXmlChannels(xmlId).then((rows) => {
      if (!this.isAlive() || token !== this.xml2ChannelsToken) {
        return false;
      }
      store.loadData((rows || []).map((row) => Object.assign({}, row, {label: this.formatChannelLabel(row)})));
      return true;
    }, () => this.isAlive() && token === this.xml2ChannelsToken);
  },
  formatChannelLabel: function (row) {
    let date = (value) => (value ? String(value).substring(0, 10) : '');
    let sncl = [row.network, row.station, row.location || '--', row.channel].join('.');
    let start = date(row.startDate);
    let end = date(row.endDate);
    let label = (start || end) ? `${sncl}  ${start || '?'} \u2192 ${end || 'open'}` : sncl;
    return row.hasResponse ? label : `${label} (no response)`;
  },
  onXml2ChannelSelect: function (cmp, record) {
    if (!this.isAlive() || !record) {
      return;
    }
    let vm = this.getViewModel();
    // Cancel an auto-match still in flight so it cannot replace the picked channel.
    this.xml2MatchToken = (this.xml2MatchToken || 0) + 1;
    vm.set('xml2ChannelPinned', true);
    vm.set('xml2NodeInstanceId', record.get('id'));
    this.showXml2Channel(record.get('id'), record.get('hasResponse'));
  },
  onXml2ChannelClear: function (field) {
    if (!this.isAlive()) {
      return;
    }
    let vm = this.getViewModel();
    vm.set('xml2ChannelPinned', false);
    vm.set('xml2NodeInstanceId', null);
    if (field && field.clearValue) {
      field.clearValue();
    }
    this.showXml2Channel(null, false);
    this.loadXml2ChannelResponsePlotIfPossible();
  },
  onXml1NodeSelected: function (item) {
    item = this._getNodeData(item);
    if (!item || item.nodeType !== yasmine.NodeTypeEnum.channel) {
      return;
    }
    yasmine.services.NodeService.findNodePath(item.id).then(x => {
      if (!this.isAlive()) {
        return;
      }
      let stationCode = x.path[1].code;
      let channelCode = item.code;
      let channelLocationCode = item.location_code;
      this.getViewModel().set('xml1ChannelTitle', `${stationCode} / ${channelLocationCode}.${channelCode}`);
      this.getViewModel().set('xml1NodeInstanceId', item.id);
      this.rebuildPlots();
    });
  },
  rebuildPlots: function() {
    this.setPlotsUrl('xml1Chart', null);
    this.setPlotsUrl('xml2Chart', null);
    this.setPlotsUrl('xml3Chart', null);
    this.loadXml1ChannelResponsePlotIfPossible();
    this.loadXml2ChannelResponsePlotIfPossible();
  },
  loadXml1ChannelResponsePlotIfPossible: function () {
    if (!this.isAlive()) {
      return;
    }
    let xml1NodeInstanceId = this.getViewModel().get('xml1NodeInstanceId');
    if (!xml1NodeInstanceId) {
      return;
    }
    this.setLoading('xml1Chart', true);
    yasmine.services.NodeService.loadNodeAttributes(xml1NodeInstanceId).then((attributes) => {
      if (!this.isAlive()) {
        return;
      }
      this.setLoading('xml1Chart', false);
      if (attributes.findIndex(x => x['attr_name'] === 'response') > -1) {
        this.loadChannelResponsePlot(xml1NodeInstanceId, 'xml1Chart');
      }
    })
  },
  loadXml2ChannelResponsePlotIfPossible: function () {
    if (!this.isAlive()) {
      return;
    }
    let vm = this.getViewModel();
    let xml2Id = vm.get('xml2Id');
    if (!xml2Id) {
      return;
    }

    // A channel the user picked stays until the XML changes or the picker is cleared.
    let pinnedId = vm.get('xml2ChannelPinned') ? vm.get('xml2NodeInstanceId') : null;
    if (!pinnedId) {
      vm.set('xml2ChannelPinned', false);
    } else {
      let record = vm.getStore('xml2ChannelStore').getById(pinnedId);
      this.showXml2Channel(pinnedId, record ? record.get('hasResponse') : true);
      return;
    }

    let xml1NodeInstanceId = vm.get('xml1NodeInstanceId');
    if (!xml1NodeInstanceId) {
      return;
    }

    let token = this.xml2MatchToken = (this.xml2MatchToken || 0) + 1;
    this.setLoading('xml2Chart', true);
    yasmine.services.NodeService.findSimilarChannel(xml2Id, xml1NodeInstanceId).then((data) => {
      if (!this.isAlive() || token !== this.xml2MatchToken) {
        return;
      }
      this.setLoading('xml2Chart', false);
      let nodeInstanceId = (data && data.nodeInstanceId) || null;
      this.getViewModel().set('xml2NodeInstanceId', nodeInstanceId);
      this.showXml2Channel(nodeInstanceId, !!(data && data.hasResponse));
    });
  },
  showXml2Channel: function (nodeInstanceId, hasResponse) {
    this.setPlotsUrl('xml2Chart', null);
    this.setPlotsUrl('xml3Chart', null);
    if (!nodeInstanceId || !hasResponse) {
      this.plotTokens = this.plotTokens || {};
      this.plotTokens.xml2Chart = (this.plotTokens.xml2Chart || 0) + 1;
      this.plotTokens.xml3Chart = (this.plotTokens.xml3Chart || 0) + 1;
      this.setLoading('xml2Chart', false);
      this.setLoading('xml3Chart', false);
      return;
    }
    this.loadChannelResponsePlot(nodeInstanceId, 'xml2Chart');
    if (this.getViewModel().get('xml1NodeInstanceId')) {
      this.loadChannelResponsePlotDifference();
    }
  },
  loadChannelResponsePlotDifference: function () {
    this.setLoading('xml3Chart', true);
    let max = this.getViewModel().get('maxFrequency');
    let min = this.getViewModel().get('minFrequency');
    let xml1NodeId = this.getViewModel().get('xml1NodeInstanceId');
    let xml2NodeId = this.getViewModel().get('xml2NodeInstanceId');
    this.plotTokens = this.plotTokens || {};
    let token = this.plotTokens.xml3Chart = (this.plotTokens.xml3Chart || 0) + 1;
    yasmine.services.ChannelPlotService.loadPlotDifference(xml1NodeId, xml2NodeId, max, min).then((url) => {
      if (!this.isAlive() || token !== this.plotTokens.xml3Chart) {
        return;
      }
      this.setLoading('xml3Chart', false);
      this.setPlotsUrl('xml3Chart', url);
    });
  },
  downloadChannelResponsePlot: function () {
    // let win = window.open('', '_blank');
    // win.location = this.getViewModel().get('channelResponseImageUrl');
    // win.focus();
  },
  downloadChannelResponseCsv: function () {
    // let win = window.open('', '_self');
    // win.location = this.getViewModel().get('channelResponseCsvUrl');
    // win.focus();
  },
  loadChannelResponsePlot: function (nodeInstanceId, chartCmpName) {
    let max = this.getViewModel().get('maxFrequency');
    let min = this.getViewModel().get('minFrequency');
    this.plotTokens = this.plotTokens || {};
    let token = this.plotTokens[chartCmpName] = (this.plotTokens[chartCmpName] || 0) + 1;
    this.setLoading(chartCmpName, true);
    yasmine.services.ChannelPlotService.loadPlot(nodeInstanceId, max, min).then((result) => {
      // A newer request for this pane owns the loading state and the plot.
      if (!this.isAlive() || token !== this.plotTokens[chartCmpName]) {
        return;
      }
      this.setLoading(chartCmpName, false);
      // Drop a plot for a channel that is no longer shown in this pane.
      let shownId = this.getViewModel().get(`${chartCmpName.replace('Chart', '')}NodeInstanceId`);
      if (shownId !== nodeInstanceId) {
        return;
      }
      this.setPlotsUrl(chartCmpName, result.plot_url);
      this.setPlotsCsv(chartCmpName, result.csv_url);
      yasmine.utils.ResponseRecalculateUtil.applyPlotMaxFrequency(this.getViewModel(), result);
    });
  },
  setPlotsUrl: function (cmpName, url) {
    let chart = this.lookup(cmpName);
    let chartModel = chart && chart.getViewModel && chart.getViewModel();
    if (!this.isAlive() || !chartModel) {
      return;
    }
    chartModel.set('channelResponseImageUrl', url);
    if (chartModel.notify) {
      chartModel.notify();
    }
    this.getViewModel().set(`${cmpName}ChannelResponseImageUrl`, url);
    if (this.getViewModel().notify) {
      this.getViewModel().notify();
    }
    this.syncComparisonSplit();
  },
  setPlotsCsv: function (cmpName, csv) {
    let chart = this.lookup(cmpName);
    let chartModel = chart && chart.getViewModel && chart.getViewModel();
    if (!this.isAlive() || !chartModel) {
      return;
    }
    chartModel.set('channelResponseCsvUrl', csv);
    this.getViewModel().set(`${cmpName}ChannelResponseCsvUrl`, csv);
  },
  setLoading: function (cmpName, value) {
    if (!this.isAlive()) {
      return;
    }
    this.getViewModel().set(`${cmpName}IsLoading`, value);
  }
});
