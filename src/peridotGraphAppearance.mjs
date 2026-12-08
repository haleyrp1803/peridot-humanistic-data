// Shared screen-space appearance defaults. These do not control graph layout
// forces, geographic positions, aggregation membership or evidence scope.
export const GRAPH_APPEARANCE_GROUPS = Object.freeze([
  { label: 'Nodes', controls: [
    { key: 'nodeSize', label: 'Size', min: 25, max: 300, step: 5, defaultValue: 230 },
    { key: 'nodeOpacity', label: 'Opacity', min: 10, max: 100, step: 1, defaultValue: 90 },
  ] },
  { label: 'Clusters', controls: [
    { key: 'clusterSize', label: 'Size', min: 25, max: 300, step: 5, defaultValue: 210 },
    { key: 'clusterOpacity', label: 'Opacity', min: 10, max: 100, step: 1, defaultValue: 90 },
  ] },
  { label: 'Relationship lines', controls: [
    { key: 'edgeSize', label: 'Width', min: 10, max: 300, step: 5, defaultValue: 175 },
    { key: 'edgeOpacity', label: 'Opacity', min: 10, max: 100, step: 0.5, defaultValue: 26.5 },
  ] },
  { label: 'Labels', controls: [
    { key: 'labelSize', label: 'Text size', min: 50, max: 200, step: 5, defaultValue: 105 },
  ] },
]);
const controls = GRAPH_APPEARANCE_GROUPS.flatMap(group => group.controls);
export const GRAPH_APPEARANCE_DEFAULTS = Object.freeze(Object.fromEntries(controls.map(c => [c.key, c.defaultValue])));
export function normalizeGraphAppearance(values = {}) {
  return Object.fromEntries(controls.map(c => {
    const n = values?.[c.key];
    return [c.key, typeof n === 'number' && Number.isFinite(n) ? Math.min(c.max, Math.max(c.min, n)) : c.defaultValue];
  }));
}
export function graphAppearanceTuning(values) {
  const a = normalizeGraphAppearance(values);
  return {
    nodeMinRadius: 2.5 * a.nodeSize / 100,
    clusterMinRadius: 2.5 * a.clusterSize / 100,
    edgeMinWidth: 0.6 * a.edgeSize / 100,
    nodeMultiplier: 0.6 * a.nodeSize / 100,
    clusterMultiplier: 0.6 * a.clusterSize / 100,
    edgeMultiplier: 1.5 * a.edgeSize / 100,
    nodeOpacity: a.nodeOpacity / 100,
    clusterOpacity: a.clusterOpacity / 100,
    edgeOpacity: a.edgeOpacity / 100,
    labelFontSize: 12 * a.labelSize / 100,
    labelOffset: 6 * a.labelSize / 100,
    labelThreshold: 1,
    clusterThreshold: 42,
  };
}
export function graphScreenRadius(node, tuning) {
  return Math.max(node.isCluster ? tuning.clusterMinRadius : tuning.nodeMinRadius,
    (node.radius || 0) * (node.isCluster ? tuning.clusterMultiplier : tuning.nodeMultiplier));
}
