import test from 'node:test';
import assert from 'node:assert/strict';
import { GRAPH_APPEARANCE_DEFAULTS, normalizeGraphAppearance, graphAppearanceTuning, graphScreenRadius } from './peridotGraphAppearance.mjs';
test('shared defaults reproduce the researcher-approved appearance without modifying aggregation', () => {
  assert.deepEqual(GRAPH_APPEARANCE_DEFAULTS, {nodeSize: 230, nodeOpacity: 90, clusterSize: 210, clusterOpacity: 90, edgeSize: 175, edgeOpacity: 26.5, labelSize: 105});
  const t = graphAppearanceTuning();
  const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10);
  near(t.nodeMultiplier, 1.38); near(t.clusterMultiplier, 1.26); near(t.edgeMultiplier, 2.625);
  near(t.nodeMinRadius, 5.75); near(t.clusterMinRadius, 5.25); near(t.edgeMinWidth, 1.05);
  near(t.nodeOpacity, .9); near(t.clusterOpacity, .9); near(t.edgeOpacity, .265);
  assert.equal(t.clusterThreshold, 42); near(t.labelFontSize, 12.6); near(t.labelOffset, 6.3);
  near(graphScreenRadius({radius: 32}, t), 44.16);
});
test('node and cluster sizes and opacity are independent', () => {
  const t = graphAppearanceTuning({nodeSize: 50, clusterSize: 200, nodeOpacity: 40, clusterOpacity: 75});
  assert.equal(graphScreenRadius({radius: 10}, t), 3);
  assert.equal(graphScreenRadius({radius: 10, isCluster: true}, t), 12);
  assert.equal(t.nodeOpacity, .4); assert.equal(t.clusterOpacity, .75);
  assert.equal(t.clusterThreshold, 42);
});
test('normalization constrains values and preserves defaults for invalid entries', () => {
  assert.deepEqual(normalizeGraphAppearance(), GRAPH_APPEARANCE_DEFAULTS);
  const a = normalizeGraphAppearance({nodeSize: -100, edgeSize: 999, nodeOpacity: NaN, labelSize: 'invalid'});
  assert.equal(a.nodeSize, 25); assert.equal(a.edgeSize, 300); assert.equal(a.nodeOpacity, 90); assert.equal(a.labelSize, 105);
});
