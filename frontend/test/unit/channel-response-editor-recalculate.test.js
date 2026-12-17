/* 2026-12-14, version 4.4.0-beta: ISTI, Xander */
'use strict';

// Issue #49: Recalculate Sensitivity in the Edit Response tree must send the
// edited (unsaved) tree, not fall back to the channel saved in the database.

const test = require('node:test');
const assert = require('node:assert/strict');
const {loadSingleton} = require('./ext-singleton');

const CONTROLLER =
  'app/view/builder/parameter/items/channelresponse/ChannelResponseEditorController.js';

function recordWith(values) {
  return {
    get: function (key) {
      return values[key];
    },
    set: function (key, value) {
      values[key] = value;
    }
  };
}

function viewModelWith(values) {
  return {
    get: function (key) {
      return values[key];
    },
    set: function (key, value) {
      values[key] = value;
    }
  };
}

function setup(options) {
  const sent = [];
  const prepareCalls = [];
  const editedResponse = {Response: {Stage: [{StageGain: {Value: 3000}}]}};
  const root = {
    isRoot: true,
    data: {children: [{key: 'InstrumentSensitivity'}, {key: 'Stage'}]}
  };
  const treeController = {
    prepareResponse: function (rootNode) {
      prepareCalls.push(rootNode);
      // The real serializer reads a single node; an array serializes to {}.
      return rootNode === root ? editedResponse : {};
    },
    lookup: function (ref) {
      return ref === 'channelresponsetree' ? {getStore: () => ({getRoot: () => root})} : null;
    }
  };
  const treeView = {getController: () => treeController};

  const yasmine = {
    utils: {
      ResponseRecalculateUtil: {
        nodeInstanceId: (record) => record.get('nodeId'),
        plotStageParams: () => ({}),
        promptRecalculateSensitivityWithReview: function (payload) {
          sent.push(payload);
        }
      }
    }
  };
  const controller = loadSingleton(CONTROLLER, {yasmine: yasmine});
  const record = recordWith({nodeId: 49, value: options.recordValue});
  const vm = viewModelWith({
    record: record,
    currentViewReference: options.currentViewReference,
    minFrequency: 0.001,
    maxFrequency: 20
  });
  controller.getViewModel = () => vm;
  controller.getView = () => ({items: {getAt: () => treeView}});
  controller.lookup = (ref) => (ref === 'channel-response-tree-editor' ? treeView : null);

  return {controller, sent, prepareCalls, root, editedResponse};
}

test('tree editor recalculate sends the edited tree, serialized from the root node', () => {
  const ctx = setup({currentViewReference: 'channel-response-tree-editor', recordValue: 'stored preview'});
  ctx.controller.recalculateSensitivity();
  assert.equal(ctx.sent.length, 1);
  assert.deepEqual(ctx.prepareCalls, [ctx.root]);
  assert.equal(ctx.sent[0].nodeInstanceId, 49);
  assert.deepEqual(ctx.sent[0].response, ctx.editedResponse);
});

test('tree editor recalculate never sends an empty response', () => {
  const ctx = setup({currentViewReference: 'channel-response-tree-editor', recordValue: 'stored preview'});
  ctx.controller.recalculateSensitivity();
  const response = ctx.sent[0].response;
  assert.ok(response && Object.keys(response).length > 0,
    'an empty response makes the backend recalculate the saved channel instead');
});

test('outside the tree editor recalculate sends a pending response from the record', () => {
  const pending = {Response: {Stage: []}};
  const ctx = setup({currentViewReference: 'response-preview', recordValue: {response: pending}});
  ctx.controller.recalculateSensitivity();
  assert.deepEqual(ctx.prepareCalls, []);
  assert.equal(ctx.sent[0].response, pending);
});
