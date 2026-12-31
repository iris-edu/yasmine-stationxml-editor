/* 2026-12-17, version 4.4.0-beta: ISTI, Xander */
'use strict';

// Issue #25: Compare must allow any two channel epochs, not only the
// auto-matched one with the same station, location and channel code.

const test = require('node:test');
const assert = require('node:assert/strict');
const {loadSingleton} = require('./ext-singleton');

const CONTROLLER = 'classic/src/view/builder/comparison/ComparisonController.js';

const CHANNELS = [
  {id: 21, network: 'XX', station: 'AAA', location: '00', channel: 'BHZ',
    startDate: '2020-01-01T00:00:00', endDate: '2022-01-01T00:00:00', hasResponse: true},
  {id: 22, network: 'XX', station: 'BBB', location: '', channel: 'HHZ',
    startDate: '2022-01-01T00:00:00', endDate: null, hasResponse: true},
  {id: 23, network: 'XX', station: 'BBB', location: '', channel: 'LOG',
    startDate: '2022-01-01T00:00:00', endDate: null, hasResponse: false}
];

function memoryStore() {
  let rows = [];
  return {
    loadData: (data) => { rows = data.slice(); },
    getById: function (id) {
      const row = rows.find((x) => x.id === id);
      return row ? {get: (key) => row[key]} : null;
    },
    rows: () => rows
  };
}

function record(values) {
  return {get: (key) => values[key]};
}

function tick() {
  return new Promise((resolve) => setImmediate(resolve));
}

function setup(options) {
  options = options || {};
  const data = Object.assign({
    xml1NodeInstanceId: 11,
    xml2Id: null,
    xml2NodeInstanceId: null,
    xml2ChannelPinned: false,
    minFrequency: 0.001,
    maxFrequency: null
  }, options.data || {});
  const channelStore = memoryStore();
  const vm = {
    get: (key) => data[key],
    set: (key, value) => { data[key] = value; },
    getStore: (name) => (name === 'xml2ChannelStore' ? channelStore : null)
  };
  const calls = {similar: [], plot: [], diff: []};
  const pending = {similar: []};
  const yasmine = {
    services: {
      NodeService: {
        loadXmlChannels: options.loadXmlChannels || (() => Promise.resolve(CHANNELS)),
        findSimilarChannel: function (xmlId, nodeId) {
          calls.similar.push([xmlId, nodeId]);
          if (options.deferSimilar) {
            return new Promise((resolve) => pending.similar.push(resolve));
          }
          return Promise.resolve(options.similar || {nodeInstanceId: 21, hasResponse: true});
        }
      },
      ChannelPlotService: {
        loadPlot: function (nodeId) {
          calls.plot.push(nodeId);
          return Promise.resolve({plot_url: `/plot/${nodeId}`, csv_url: `/csv/${nodeId}`});
        },
        loadPlotDifference: function (a, b) {
          calls.diff.push([a, b]);
          return Promise.resolve(`/diff/${a}/${b}`);
        }
      }
    },
    utils: {ResponseRecalculateUtil: {applyPlotMaxFrequency: () => {}}}
  };
  const controller = loadSingleton(CONTROLLER, {yasmine: yasmine});
  const urls = {};
  controller.getViewModel = () => vm;
  controller.getView = () => ({destroyed: false});
  controller.setPlotsUrl = (name, url) => { urls[name] = url; };
  controller.setPlotsCsv = () => {};
  return {controller, data, channelStore, calls, pending, urls};
}

test('selecting an XML lists all its channel epochs and keeps auto-matching', async () => {
  const ctx = setup();
  ctx.controller.onXml2Select(null, record({id: 7}));
  await tick();
  assert.deepEqual(ctx.channelStore.rows().map((x) => x.id), [21, 22, 23]);
  assert.deepEqual(ctx.calls.similar, [[7, 11]]);
  assert.equal(ctx.data.xml2NodeInstanceId, 21);
  assert.deepEqual(ctx.calls.plot, [21]);
  assert.deepEqual(ctx.calls.diff, [[11, 21]]);
});

test('auto-matching still runs when the channel list fails to load', async () => {
  const ctx = setup({loadXmlChannels: () => Promise.reject(new Error('HTTP 500'))});
  ctx.controller.onXml2Select(null, record({id: 7}));
  await tick();
  assert.equal(ctx.channelStore.rows().length, 0);
  assert.deepEqual(ctx.calls.similar, [[7, 11]]);
  assert.equal(ctx.data.xml2NodeInstanceId, 21);
  assert.deepEqual(ctx.calls.plot, [21]);
  assert.deepEqual(ctx.calls.diff, [[11, 21]]);
});

test('a channel list that fails after another XML was selected is ignored', async () => {
  let failFirst;
  const ctx = setup({
    loadXmlChannels: (xmlId) => (xmlId === 7
      ? new Promise((resolve, reject) => { failFirst = reject; })
      : Promise.resolve(CHANNELS))
  });
  ctx.controller.onXml2Select(null, record({id: 7}));
  ctx.controller.onXml2Select(null, record({id: 8}));
  await tick();
  failFirst(new Error('HTTP 500'));
  await tick();
  assert.deepEqual(ctx.calls.similar, [[8, 11]]);
  assert.deepEqual(ctx.channelStore.rows().map((x) => x.id), [21, 22, 23]);
});

test('a picked channel with a different SNCL is compared against the left channel', async () => {
  const ctx = setup({data: {xml2Id: 7}});
  ctx.channelStore.loadData(CHANNELS);
  ctx.controller.onXml2ChannelSelect(null, record(CHANNELS[1]));
  await tick();
  assert.equal(ctx.data.xml2ChannelPinned, true);
  assert.equal(ctx.data.xml2NodeInstanceId, 22);
  assert.deepEqual(ctx.calls.plot, [22]);
  assert.deepEqual(ctx.calls.diff, [[11, 22]]);
  assert.equal(ctx.urls.xml3Chart, '/diff/11/22');
});

test('a picked channel survives rebuilding the plots and a new left channel', async () => {
  const ctx = setup({data: {xml2Id: 7}});
  ctx.channelStore.loadData(CHANNELS);
  ctx.controller.onXml2ChannelSelect(null, record(CHANNELS[1]));
  await tick();
  ctx.data.xml1NodeInstanceId = 12;
  ctx.controller.loadXml2ChannelResponsePlotIfPossible();
  await tick();
  assert.deepEqual(ctx.calls.similar, [], 'auto-match must not override the pick');
  assert.equal(ctx.data.xml2NodeInstanceId, 22);
  assert.deepEqual(ctx.calls.diff[ctx.calls.diff.length - 1], [12, 22]);
});

test('clearing the picker goes back to the auto-matched channel', async () => {
  const ctx = setup({data: {xml2Id: 7, xml2ChannelPinned: true, xml2NodeInstanceId: 22}});
  ctx.channelStore.loadData(CHANNELS);
  ctx.controller.onXml2ChannelClear(null);
  await tick();
  assert.equal(ctx.data.xml2ChannelPinned, false);
  assert.deepEqual(ctx.calls.similar, [[7, 11]]);
  assert.equal(ctx.data.xml2NodeInstanceId, 21);
});

test('an auto-match still in flight cannot replace a picked channel', async () => {
  const ctx = setup({data: {xml2Id: 7}, deferSimilar: true});
  ctx.channelStore.loadData(CHANNELS);
  ctx.controller.loadXml2ChannelResponsePlotIfPossible();
  ctx.controller.onXml2ChannelSelect(null, record(CHANNELS[1]));
  ctx.pending.similar[0]({nodeInstanceId: 21, hasResponse: true});
  await tick();
  assert.equal(ctx.data.xml2NodeInstanceId, 22);
  assert.deepEqual(ctx.calls.plot, [22]);
});

test('a picked channel without a response shows no plot and no difference', async () => {
  const ctx = setup({data: {xml2Id: 7}});
  ctx.channelStore.loadData(CHANNELS);
  ctx.controller.onXml2ChannelSelect(null, record(CHANNELS[2]));
  await tick();
  assert.deepEqual(ctx.calls.plot, []);
  assert.deepEqual(ctx.calls.diff, []);
  assert.equal(ctx.data.xml2ChartIsLoading, false);
});

test('channel labels show SNCL, epoch and missing responses', () => {
  const ctx = setup();
  assert.equal(ctx.controller.formatChannelLabel(CHANNELS[0]), 'XX.AAA.00.BHZ  2020-01-01 → 2022-01-01');
  assert.equal(ctx.controller.formatChannelLabel(CHANNELS[2]), 'XX.BBB.--.LOG  2022-01-01 → open (no response)');
  assert.equal(ctx.controller.formatChannelLabel({network: 'NE', station: 'BC0', location: '', channel: 'BHZ',
    startDate: null, endDate: null, hasResponse: true}), 'NE.BC0.--.BHZ');
});

test('the Compare ViewModel declares plotStageStore so plots cannot wipe its stores', () => {
  // ResponseRecalculateUtil.applyPlotStages calls vm.setStores() when the store is
  // missing; ExtJS 6.2 then replaces xmlStore and xml2ChannelStore.
  const model = loadSingleton('classic/src/view/builder/comparison/ComparisonModel.js');
  assert.deepEqual(Object.keys(model.stores).sort(), ['plotStageStore', 'xml2ChannelStore', 'xmlStore']);
});
