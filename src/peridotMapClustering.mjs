// Map-only screen-space aggregation settings; independent of symbol appearance.
export const MAP_CLUSTERING_DEFAULTS = Object.freeze({ enabled: true, distance: 9 });
export const MAP_CLUSTERING_DISTANCE_RANGE = Object.freeze({ min: 1, max: 100, step: 1 });
export function normalizeMapClustering(value = {}) {
  const { min, max } = MAP_CLUSTERING_DISTANCE_RANGE;
  return {
    enabled: typeof value?.enabled === 'boolean' ? value.enabled : MAP_CLUSTERING_DEFAULTS.enabled,
    distance: Number.isFinite(value?.distance) ? Math.min(max, Math.max(min, Math.round(value.distance))) : MAP_CLUSTERING_DEFAULTS.distance,
  };
}
export function mapClusteringTuning(value) {
  const settings = normalizeMapClustering(value);
  return { clusteringEnabled: settings.enabled, clusterThreshold: settings.distance };
}
