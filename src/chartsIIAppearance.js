/* Charts II appearance: presentation-only identity and automatic allocation. */
import {allocateCategoryColors} from './peridotCategoryColorAllocation.js';
import {AUTOMATIC_CATEGORY_COLORS} from './peridotSharedCategoryColors.js';

// Aggregate Other tiles have their own identity, independent of their changing
// count label. Real members keep their semantic identity when entering/leaving
// an Other tile. Parent paths distinguish identical names under different roots.
export function chartsIIHierarchyIdentity(ancestors, item) {
  const path = (ancestors || []).filter(node => !node.other).map(node => ['label', String(node.label)]);
  path.push(item.other ? ['other'] : ['label', String(item.label)]);
  return JSON.stringify(path);
}

export function getChartsIIAppearanceEntries(chart) {
  if (!chart) return [];
  const type = chart.chartType;
  const seen = new Set();
  const entries = [];
  const add = (identity, label) => {
    if (!identity || !String(label).trim() || seen.has(identity)) return;
    seen.add(identity);
    entries.push({identity, label});
  };
  if (type === 'treemap' || type === 'sunburst') {
    const deferred = [];
    const walk = (items, ancestors = [], visibleOnly = false) => {
      for (const item of items || []) {
        const identity = chartsIIHierarchyIdentity(ancestors, item);
        const label = [...ancestors.filter(node => !node.other).map(node => node.label), item.label].join(' → ');
        add(identity, label);
        const path = [...ancestors, item];
        walk(item.children, path, visibleOnly);
        if (item.members?.length) {
          if (visibleOnly) deferred.push({items: item.members, path});
          else walk(item.members, path);
        }
      }
    };
    // Allocate the overview's actual marks before drill-down-only members.
    walk(chart.parents, [], true);
    for (const {items, path} of deferred) walk(items, path);
    return entries;
  }
  const items = type === 'box' ? chart.boxes : type === 'dot' ? chart.points : type === 'slope' ? chart.series
    : type === 'scatter' ? [{label:'All points'}] : type === 'heatmap' ? [{label:'Heatmap intensity'}]
    : ['stackedArea','multiLine','groupedBar','stackedBar'].includes(type) ? chart.series
    : ['area','line'].includes(type) ? [{label:'Series'}] : chart.data || [];
  for (const item of Array.isArray(items) ? items : []) {
    const label = typeof item === 'string' ? item : item?.label;
    if (label != null) add(String(label), String(label));
  }
  return entries;
}
export function getChartsIIAppearanceLabels(chart) {
  return getChartsIIAppearanceEntries(chart).map(entry => entry.identity);
}

// A chart family may display unrelated fields with identical textual values.
// Scope colors by the semantic source of its series, not by filtered results.
// Single-series charts retain their established one-series identity.
export function chartsIIColorScope(family, chart, contractKey) {
  const provenance = chart?.provenance || {};
  const type = chart?.chartType;
  let identityFields = [];
  if (['bar','pie','histogram'].includes(type)) identityFields = [provenance.groupField || ''];
  else if (['groupedBar','stackedBar','stackedArea'].includes(type)) identityFields = [provenance.seriesField || ''];
  else if (type === 'multiLine') identityFields = contractKey === 'line-wide'
    ? ['columns'] : ['category', provenance.seriesField || ''];
  else if (['box','dot','slope'].includes(type)) identityFields = provenance.groupField === 'selected numerical columns'
    ? ['columns'] : ['category', provenance.groupField || ''];
  else if (['treemap','sunburst'].includes(type)) identityFields = [provenance.groupField || '', provenance.seriesField || ''];
  return JSON.stringify([family, type, ...identityFields]);
}

// Keep only one dataset revision's colors. The persistent Visualize shell
// owns this object independently of the temporarily mounted Builder.
export function reconcileChartsIIColorSession(previous, revision) {
  if (previous && previous.revision === revision) return previous;
  return {revision, historyByChart: Object.create(null), overridesByChart: {}};
}

// Hidden labels stay in history: ordinary filtering, ranking, and playback
// are not explicit removal of a category from a visualization configuration.
export function allocateChartsIIColors(history = [], labels = [], overrides = {}, options = {}) {
  return allocateCategoryColors(history, labels, {
    ...options, reservedColors: Object.values(overrides),
  });
}
export function chartsIIStableColor(label, fallbackIndex, defaults, overrides, palette = AUTOMATIC_CATEGORY_COLORS) {
  const key = String(label ?? '');
  const chosen = overrides && Object.hasOwn(overrides, key) ? overrides[key] : undefined;
  if (typeof chosen === 'string' && /^#[0-9a-f]{6}$/i.test(chosen)) return chosen;
  const automatic = defaults && Object.hasOwn(defaults, key) ? defaults[key] : undefined;
  if (typeof automatic === 'string' && /^#[0-9a-f]{6}$/i.test(automatic)) return automatic;
  return palette[Math.abs(fallbackIndex || 0) % palette.length];
}
