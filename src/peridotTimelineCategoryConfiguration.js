/*
 * Timeline II — researcher-controlled category configuration (schema v1).
 *
 * This module is a presentation-only projection of the canonical, mapped
 * Evidence memberships on Timeline events. It NEVER mutates source rows,
 * category memberships, Search scope, or canonical research assertions.
 *
 * Configuration and ordered automatic color assignments are session-only.
 * Reconciliation never mutates its inputs; it draws random colors only for
 * newly tracked identities. Callers retain the returned configuration so that
 * subsequent resolution is stable. No browser/server persistence is used here.
 *
 * Stable category identity is the serialized [fieldKey, exact source value]
 * tuple. Never key categories by editable display names, symbols, list positions,
 * or colors. This matters for multi-valued Evidence and future project files.
 */

import {AUTOMATIC_CATEGORY_COLORS, RESERVED_UNCATEGORIZED_COLOR} from './peridotSharedCategoryColors.js';
import {allocateCategoryColors, categoryColorAssignments} from './peridotCategoryColorAllocation.js';

export const TIMELINE_CATEGORY_CONFIG_VERSION = 1;
export const TIMELINE_UNCATEGORIZED_COLOR = RESERVED_UNCATEGORIZED_COLOR;
export const TIMELINE_CATEGORY_COLORS = AUTOMATIC_CATEGORY_COLORS;
// Charcoal is reserved for uncategorized marks by default, but remains
// available as an explicit researcher override.
export const TIMELINE_CATEGORY_DISPLAY_MODES = Object.freeze(['colors', 'colors-and-symbols', 'expanded']);

const own = (object, key) => Object.prototype.hasOwnProperty.call(object || {}, key);
const list = (value) => Array.isArray(value) ? value : [];
const text = (value) => String(value ?? '').trim();

export function timelineCategoryIdentity(fieldKey, value) {
  const key = text(fieldKey);
  const sourceValue = String(value ?? '');
  if (!key || !sourceValue.trim()) return '';
  return JSON.stringify([key, sourceValue]);
}

function validColor(value) {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

// Validate the ordered active assignment history. Released identities may
// leave uneven usage counts; the allocator fills the least-used colors first.
// Legacy configurations have no history; malformed histories start fresh.
const EMPTY_COLOR_HISTORY = Object.freeze([]);
const automaticColorSet = new Set(TIMELINE_CATEGORY_COLORS);
function validColorHistory(value) {
  if (!Array.isArray(value)) return EMPTY_COLOR_HISTORY;
  const identities = new Set();
  for (const entry of value) {
    if (typeof entry?.identity !== 'string' || !entry.identity
      || identities.has(entry.identity) || !automaticColorSet.has(entry.color)) return EMPTY_COLOR_HISTORY;
    identities.add(entry.identity);
  }
  return value;
}

export function createTimelineCategoryConfiguration() {
  return {
    version: TIMELINE_CATEGORY_CONFIG_VERSION,
    // The researcher selects a field, then either all its distinct values or
    // an explicit subset. A field absent here is not an active category source.
    fields: [],
    // Explicit per-source association semantics; these never alter canonical data.
    fieldScopes: {},
    // Keyed by stable field/value identity. Overrides are not evidence edits.
    overrides: {},
    // Ordered automatic assignments, retained only while a category is active.
    colorAllocationHistory: [],
    // Optional order for deterministic primary-category selection in Grouped.
    priority: [],
    primaryFieldKey: null,
    // null preserves the existing all-category priority until stars are edited.
    // [] explicitly means no categories are eligible for swimlanes.
    starredCategoryIds: null,
    eventPrimaryOverrides: {},
    displayMode: 'colors-and-symbols',
  };
}

function availableInventory(fields) {
  const inventory = new Map();
  list(fields).forEach((field) => {
    const key = text(field?.key);
    if (!key || inventory.has(key)) return;
    const values = new Map();
    list(field?.values).forEach((entry) => {
      const value = String(entry?.value ?? '');
      if (value.trim() && !values.has(value)) values.set(value, entry);
    });
    inventory.set(key, { field, values });
  });
  return inventory;
}

/**
 * Normalize a configuration against the complete (unfiltered) dataset's
 * category inventory. Discard unavailable field/value selections to prevent
 * category controls from leaking into a newly uploaded dataset. Callers must
 * also scope stored state by dataset identity; identical field/value text does
 * not prove two datasets are the same research project.
 *
 * This does not infer a selection: the default is no active categories.
 * The returned history is the authoritative automatic assignment record for
 * this dataset session. `random` is injectable for focused regression tests.
 */
export function reconcileTimelineCategoryConfiguration(configuration, availableFields = [], {random = Math.random} = {}) {
  const source = configuration && typeof configuration === 'object' ? configuration : {};
  const inventory = availableInventory(availableFields);
  const fields = [];
  const fieldKeys = new Set();

  list(source.fields).forEach((entry) => {
    const key = text(entry?.key);
    if (!inventory.has(key) || fieldKeys.has(key)) return;
    fieldKeys.add(key);
    const mode = entry?.mode === 'selected' ? 'selected' : 'all';
    const candidates = inventory.get(key).values;
    const values = [...new Set(list(entry?.values).map((value) => String(value ?? '')))]
      .filter((value) => candidates.has(value));
    fields.push({ key, mode, values: mode === 'selected' ? values : [] });
  });

  const activeIdentities = new Set();
  fields.forEach((entry) => {
    const values = entry.mode === 'all'
      ? [...inventory.get(entry.key).values.keys()]
      : entry.values;
    values.forEach((value) => activeIdentities.add(timelineCategoryIdentity(entry.key, value)));
  });

  const fieldScopes = {};
  for (const entry of fields) {
    const inventoryField = inventory.get(entry.key)?.field;
    const requested = inventoryField?.associationScopes || ['record'];
    const fallback = inventoryField?.defaultAssociationScope || 'record';
    fieldScopes[entry.key] = requested.includes(source.fieldScopes?.[entry.key])
      ? source.fieldScopes[entry.key] : fallback;
  }
  const overrides = {};
  for (const id of activeIdentities) {
    const entry = source.overrides?.[id];
    if (!entry || typeof entry !== 'object') continue;
    const normalized = {};
    if (typeof entry.label === 'string' && entry.label.trim()) normalized.label = entry.label.trim();
    if (validColor(entry.color)) normalized.color = entry.color;
    if (typeof entry.symbol === 'string' && entry.symbol.trim()) normalized.symbol = entry.symbol.trim();
    // An empty override has no meaning; do not retain arbitrary unknown props.
    if (Object.keys(normalized).length) overrides[id] = normalized;
  }

  const ordered = [...new Set(list(source.priority).filter((id) => activeIdentities.has(id)))];
  // Default priority is alphabetical by source field/value, independent of
  // custom label, so display-name edits never move an event's Grouped lane.
  const remaining = [...activeIdentities].filter((id) => !ordered.includes(id))
    .sort((a, b) => a.localeCompare(b));
  const priority = [...ordered, ...remaining];
  const history = validColorHistory(source.colorAllocationHistory);
  const activeHistory = history.every(entry => activeIdentities.has(entry.identity))
    ? history : history.filter(entry => activeIdentities.has(entry.identity));
  const colorAllocationHistory = allocateCategoryColors(
    activeHistory, priority, {
      reservedColors: Object.values(overrides).map(entry => entry.color).filter(Boolean),
      random,
    });
  const primaryFieldKey = fields.some(entry=>entry.key===source.primaryFieldKey) ? source.primaryFieldKey : null;
  const starredCategoryIds = Array.isArray(source.starredCategoryIds)
    ? [...new Set(source.starredCategoryIds.filter(id=>activeIdentities.has(id)))] : null;
  // Overrides reference only stable event IDs and currently tracked category IDs.
  // Event membership is checked again at resolution time, so an override can
  // never create an unsupported historical association.
  const eventPrimaryOverrides = {};
  if (source.eventPrimaryOverrides && typeof source.eventPrimaryOverrides==='object') {
    for (const [eventId,categoryId] of Object.entries(source.eventPrimaryOverrides)) {
      if (eventId && activeIdentities.has(categoryId)) eventPrimaryOverrides[eventId]=categoryId;
    }
  }
  return {
    version: TIMELINE_CATEGORY_CONFIG_VERSION,
    fields,
    fieldScopes,
    primaryFieldKey,
    starredCategoryIds,
    eventPrimaryOverrides,
    overrides,
    colorAllocationHistory,
    priority,
    displayMode: TIMELINE_CATEGORY_DISPLAY_MODES.includes(source.displayMode)
      ? source.displayMode : 'colors-and-symbols',
  };
}

/**
 * Apply a single researcher action; selectors must never modify the source.
 * Passing [] for values intentionally selects none, not all. Reconcile after
 * applying the change to discard stale values and normalize priority.
 */
export function configureTimelineCategoryField(configuration, availableFields, fieldKey, mode = 'all', values = []) {
  const current = reconcileTimelineCategoryConfiguration(configuration, availableFields);
  const key = text(fieldKey);
  const next = {
    ...current,
    fields: current.fields.filter((field) => field.key !== key),
  };
  if (availableInventory(availableFields).has(key)) {
    next.fields.push({key, mode: mode === 'selected' ? 'selected' : 'all', values: [...list(values)]});
  }
  return reconcileTimelineCategoryConfiguration(next, availableFields);
}

export function removeTimelineCategoryField(configuration, availableFields, fieldKey) {
  const current = reconcileTimelineCategoryConfiguration(configuration, availableFields);
  return reconcileTimelineCategoryConfiguration({
    ...current,
    fields: current.fields.filter((field) => field.key !== text(fieldKey)),
  }, availableFields);
}

export function configureTimelineCategoryAppearance(configuration, availableFields, categoryId, appearance = {}) {
  const current = reconcileTimelineCategoryConfiguration(configuration, availableFields);
  if (!current.priority.includes(categoryId)) return current;
  const previous = current.overrides[categoryId] || {};
  const override = {...previous};
  if (own(appearance, 'label')) {
    if (typeof appearance.label === 'string' && appearance.label.trim()) override.label = appearance.label.trim();
    else delete override.label;
  }
  if (own(appearance, 'color')) {
    if (validColor(appearance.color)) override.color = appearance.color;
    else if (appearance.color === null || appearance.color === '') delete override.color;
  }
  if (own(appearance, 'symbol')) {
    // 'none' explicitly disables category symbols; symbol names are validated
    // against the final curated library in the UI layer in Pass 2.
    if (typeof appearance.symbol === 'string' && appearance.symbol.trim()) override.symbol = appearance.symbol.trim();
    else delete override.symbol;
  }
  return reconcileTimelineCategoryConfiguration({
    ...current,
    overrides: {...current.overrides, [categoryId]: override},
  }, availableFields);
}

export function configureTimelineCategoryPriority(configuration, availableFields, orderedIds) {
  const current = reconcileTimelineCategoryConfiguration(configuration, availableFields);
  return reconcileTimelineCategoryConfiguration({...current, priority: list(orderedIds)}, availableFields);
}


/** Select only a supported, explicit association scope for an active field. */
export function configureTimelineCategoryFieldScope(configuration, availableFields, fieldKey, scope) {
  const current = reconcileTimelineCategoryConfiguration(configuration, availableFields);
  const field = list(availableFields).find((item) => item?.key === fieldKey);
  if (!current.fields.some((item) => item.key === fieldKey) || !field) return current;
  const scopes = list(field.associationScopes);
  if (!scopes.includes(scope)) return current;
  return reconcileTimelineCategoryConfiguration({
    ...current, fieldScopes: {...current.fieldScopes, [fieldKey]:scope},
  }, availableFields);
}

/**
 * Resolve active categories and event memberships for the eventual renderer.
 * All event records are returned, including those with no active category;
 * category selection is NEVER a filtering operation. Grouped mode can use
 * primaryCategoryId, while Chronological mode can use every membership.
 */
export function resolveTimelineCategories(events = [], availableFields = [], configuration = null) {
  const config = reconcileTimelineCategoryConfiguration(configuration, availableFields);
  const inventory = availableInventory(availableFields);
  const automaticColors = categoryColorAssignments(config.colorAllocationHistory);
  const membershipById = new Map();
  for (const entry of config.fields) {
    const field = inventory.get(entry.key);
    const values = entry.mode === 'all' ? [...field.values.keys()] : entry.values;
    for (const value of values) {
      const id = timelineCategoryIdentity(entry.key, value);
      const override = config.overrides[id] || {};
      membershipById.set(id, Object.freeze({
        id, fieldKey: entry.key, sourceValue: value,
        sourceLabel: text(field.field.label) || entry.key,
        label: override.label || value,
        color: override.color || automaticColors.get(id),
        symbol: override.symbol || 'none',
      }));
    }
  }
  const categoryOrder = config.priority.filter((id) => membershipById.has(id));
  const starredIds = new Set(config.starredCategoryIds === null ? categoryOrder : config.starredCategoryIds);
  const priorityIndex = new Map(categoryOrder.map((id, index) => [id, index]));
  const categories = Object.freeze(categoryOrder.map((id) => membershipById.get(id)));
  const eventCategories = Object.freeze(list(events).map((event) => {
    const ids = [...new Set(list(event?.categoryMemberships).map((member) =>
      timelineCategoryIdentity(member?.fieldKey, member?.value)))].filter((id) => membershipById.has(id));
    ids.sort((a, b) => priorityIndex.get(a) - priorityIndex.get(b));
    return Object.freeze({
      eventId: event?.id,
      categoryIds: Object.freeze(ids),
      primaryCategoryId: (ids.includes(config.eventPrimaryOverrides[String(event?.id)])
        && starredIds.has(config.eventPrimaryOverrides[String(event?.id)])
        ? config.eventPrimaryOverrides[String(event?.id)]
        : (ids.find(id=>starredIds.has(id)) || null)),
      uncategorized: ids.length === 0,
    });
  }));
  return Object.freeze({config, categories, eventCategories, starredCategoryIds: Object.freeze(categoryOrder.filter(id=>starredIds.has(id)))});
}

/** Category stars define eligible swimlanes, independent of visual memberships. */
export function configureTimelineStarredCategories(configuration,availableFields,categoryIds) {
  const current=reconcileTimelineCategoryConfiguration(configuration,availableFields);
  const eligible=new Set(current.priority);
  const starredCategoryIds=[...new Set(list(categoryIds).filter(id=>eligible.has(id)))];
  return reconcileTimelineCategoryConfiguration({...current,starredCategoryIds,primaryFieldKey:null},availableFields);
}

/** Backwards-compatible field selection converts the old field-based choice
 * into explicit starred categories; spatial assignment remains membership-based. */
export function configureTimelinePrimaryField(configuration,availableFields,fieldKey) {
  const current=reconcileTimelineCategoryConfiguration(configuration,availableFields);
  const value=current.fields.some(field=>field.key===fieldKey) ? fieldKey : null;
  const starredCategoryIds=value ? current.priority.filter(id=>JSON.parse(id)[0]===value) : null;
  return reconcileTimelineCategoryConfiguration({...current,primaryFieldKey:value,starredCategoryIds},availableFields);
}

/** An event override is permitted only for a category already attached to it. */
export function configureTimelineEventPrimary(configuration,availableFields,events,eventId,categoryId) {
  const current=reconcileTimelineCategoryConfiguration(configuration,availableFields);
  const row=resolveTimelineCategories(events,availableFields,current).eventCategories
    .find(entry=>String(entry.eventId)===String(eventId));
  if(!row) return current;
  const eligible=new Set(current.starredCategoryIds === null ? current.priority : current.starredCategoryIds);
  if(categoryId && (!row.categoryIds.includes(categoryId) || !eligible.has(categoryId))) return current;
  const next={...current.eventPrimaryOverrides};
  if(categoryId) next[String(eventId)]=categoryId;
  else delete next[String(eventId)];
  return reconcileTimelineCategoryConfiguration({...current,eventPrimaryOverrides:next},availableFields);
}
