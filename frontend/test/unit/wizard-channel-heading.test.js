/* 2026/12/16 : Xander - channel wizard step headings name the channel (issue #45) */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {htmlEncode, loadSingleton} = require('./ext-singleton');

const model = loadSingleton(
  'classic/src/view/builder/wizard/channelsteps/steps/WizardCreateChannelModel.js',
  {Ext: {String: {htmlEncode: htmlEncode}}}
);
const formulas = model.formulas;

// Resolve formulas the way a ViewModel does: data first, then formulas.
function makeGet(data) {
  const get = function (name) {
    if (Object.prototype.hasOwnProperty.call(data, name)) {
      return data[name];
    }
    if (formulas[name]) {
      return formulas[name](get);
    }
    return undefined;
  };
  return get;
}

test('location step heading names the network and station', () => {
  const get = makeGet({networkCode: 'XX', stationCode: 'ST01', multiSampleRate: false, selectedLibrary: 'none'});
  assert.equal(get('locationStepHeading'), 'New channel for XX.ST01 · Location / Step 1 of 5');
});

test('every step heading keeps the channel label and sample rate', () => {
  const get = makeGet({networkCode: 'XX', stationCode: 'ST01', multiSampleRate: true, sampleRateNumber: 2});
  assert.equal(get('locationStepHeading'), 'New channel for XX.ST01 · Sample Rate #2 · Location / Step 1 of 6');
  assert.match(get('codeStepHeading'), /^New channel for XX\.ST01 · Sample Rate #2 · Channel code/);
});

test('heading falls back to New channel when codes are unknown, and encodes codes', () => {
  assert.equal(makeGet({})('channelHeadingLabel'), 'New channel');
  assert.equal(makeGet({networkCode: 'XX', stationCode: ''})('channelHeadingLabel'), 'New channel for XX');
  assert.equal(makeGet({networkCode: '<b>', stationCode: 'S'})('channelHeadingLabel'), 'New channel for &lt;b&gt;.S');
});
