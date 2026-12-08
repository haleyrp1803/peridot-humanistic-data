/*
 * Explore-direct routing pass.
 *
 * Peridot application shell and orchestration boundary.
 * 
 * This file is intentionally the broadest file in the app. It owns the top-level React state that has to be shared across workspaces: loaded data, normalized rows, derived graph structures, timeline/playback state, Search & Filter draft/applied state, Inspector selection/history, theme tokens, export wiring, and workspace routing. Most visual surfaces are now delegated to extracted `Peridot*Workspace` and Inspector/map helper components, but this file remains the place where those surfaces are composed and where cross-workflow data dependencies are coordinated.
 * 
 * Important relationships:
 * - Data ingestion flows through `peridotCsv*`, `peridotColumnMapping`, and `peridotWorkbook*` helpers before becoming the active internal row/model state here.
 * - Visualization rendering is delegated to `PeridotVisualizationsWorkspace`, map-stage helpers, Analytics helpers, and Inspector components, but those consumers receive data derived here.
 * - Search & Filter defines the active filtered dataset; Timeline, Analytics, Inspector, and Export should consume that filtered scope rather than independently recomputing incompatible scopes.
 * - Inspector compact/full presentation is coordinated here so both modes share the same selection and history.
 * 
 * Maintenance cautions:
 * - Treat this as a fragile orchestration file. Prefer extracting pure helpers or UI boundaries rather than adding more long inline sections.
 * - Do not rename legacy side-panel compatibility props casually; they still protect Inspector auto-open behavior.
 * - When changing data shape, test Data upload, Search, Timeline, Analytics, Inspector, and Export together because each consumes derived state from this file.
 */

// Core React hooks used throughout the app.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './PeridotEvidenceWorkspace.css';
import { usePeridotFullscreen } from './usePeridotFullscreen.js';
import { shouldHandleInspectorEscape } from './peridotFullscreen.mjs';
import { NETWORK_LAYOUT_SIZE, resizeCenteredView } from './peridotViewportResize.mjs';
import { MAP_CLUSTERING_DEFAULTS, normalizeMapClustering, mapClusteringTuning } from './peridotMapClustering.mjs';
import { buildNetworkViewportTargets, centerNetworkViewport, buildNetworkFollowView } from './peridotNetworkViewport.mjs';
import { NETWORK_SETTINGS_DEFAULTS, NETWORK_SPACING, normalizeNetworkSettings, normalizeNetworkSpacing, scaleSettledNetworkGraph } from './peridotNetworkSettings.mjs';
import { GRAPH_APPEARANCE_DEFAULTS, graphAppearanceTuning, graphScreenRadius, normalizeGraphAppearance } from './peridotGraphAppearance.mjs';
import { getPeridotResearchTrailLabel } from './peridotResearchTrailLabels.mjs';
import { geoMercator, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import countries50m from 'world-atlas/countries-50m.json';
import {
  buildClusteredNodes,
  buildDefaultMapView,
  buildVisibleLabelIds,
  parseQuadraticPath,
} from './mapLayoutHelpers';
import {
  buildNearbyCandidates,
  enrichSelectedLetters,
  resolveSelection,
} from './interactionHelpers';
import { buildMapInteractionHandlers } from './mapInteractionHandlers';
import { projectVisibleEdgeHitCandidates } from './peridotVisibleEdgeHitGeometry.mjs';
import {
  buildPlaybackRows,
  buildTimelineMonths,
  buildTimelineEntries,
  filterRowsByTimelineCalendarWindow,
  getAvailableTemporalRoles,
  getRowPrimaryTemporalDisplay,
  getRowTemporalDateParts,
  getRowTemporalSortKey,
  getRowTimelineCapability,
  getTimelineRangeSortBounds,
  PERIDOT_TIMELINE_PLAYBACK_MODES,
  filterRowsByTimelineWindow,
  filterRowsForPlayback,
} from './timelinePlaybackHelpers';
import { parsePeridotTemporalValue } from './peridotTemporalAssertions.js';
import { HoverCardOverlay, MapControlsOverlay, MapLegendOverlay, MapTitleBar } from './mapStageComponents';
import {
  buildExportEdgeRows,
  buildExportNodeRows,
  renderSvgElementToPngBlob,
  rowsToCsv,
  serializeSvgForExport,
  serializeSvgWithEmbeddedImagesForExport,
  slugifyFilenamePart,
  makeDownloadUrl,
  revokeObjectUrl,
} from './exportHelpers';
import { buildForcePersonPositions } from './personForceLayoutHelpers';
import { derivePeridotEntityNetworkSemantics, derivePeridotGeographicEntityNetworkSemantics, derivePeridotGeographicPersonAnchors, derivePeridotGeographicRelationshipLineSegments, getPeridotGeographicAnchorRoles, getPeridotRowEntityParticipantEntries, getPeridotRowEntityParticipants, getPeridotRowEntityRelationshipLabels, getPeridotRowEntityRelationships } from './peridotEntityNetwork.js';
import { InspectorConnectedCorrespondents } from './InspectorConnectedCorrespondents';
import { InspectorPersonPlaces } from './InspectorPersonPlaces';
import { InspectorBackButton } from './InspectorBackButton';
import { InspectorContent } from './InspectorPanel.jsx';
import { InspectorChartMarkView } from './InspectorChartMarkView.jsx';
import { refreshSelectedTimelinePresentation } from './peridotTimelineInspectorPresentationUpdate.js';
import { collectPeridotNetworkNodeMarkEvidence } from './peridotInspectorSelectionEvidence.js';
import { PeridotRecordStructure } from './PeridotRecordStructure.jsx';
import { PeridotRecordDossier } from './PeridotRecordDossier.jsx';
import { PeridotInvestigateContext, PeridotInvestigateFurther } from './PeridotInvestigateFurther.jsx';
import { buildPeridotRecordStructure } from './peridotRecordStructure.js';
import { LeftControlPanel } from './LeftControlPanel';
import { PeridotGlobalHeader } from './PeridotGlobalHeader';
import { PeridotTransitionOverlay } from './PeridotTransitionOverlay';
import { PeridotHomeWorkspace } from './PeridotHomeWorkspace';
import { PeridotDataWorkspace } from './PeridotDataWorkspace';
import { PeridotThemeWorkspace } from './PeridotThemeWorkspace';
import { PeridotVisualizationsWorkspace } from './PeridotVisualizationsWorkspace';
import { buildPeridotTimelineWorkspaceEvents } from './peridotTimelineWorkspaceModel.js';
import { PeridotExploreWorkspace } from './PeridotExploreWorkspace';
import { PeridotLearnMoreWorkspace } from './PeridotLearnMoreWorkspace';
import { PeridotTutorialsWorkspace } from './PeridotTutorialsWorkspace';
import { PeridotDatasetRequiredWorkspace } from './PeridotDatasetRequiredWorkspace';
import { PeridotTutorial } from './PeridotTutorial';
import {
  getPeridotTutorialStep,
  PERIDOT_TUTORIAL_START_INDEX,
  PERIDOT_TUTORIAL_STEPS,
} from './peridotTutorialConfig.js';
import { PeridotSearchWorkspace } from './PeridotSearchWorkspace';
import { buildPeridotSearchRecords, buildStructuredCountContext, getCapabilityFilterLabel, rowMatchesSearchCapabilityFilter, rowMatchesSearchText, rowMatchesStructuredCriteria } from './peridotSearchResultHelpers.js';
import {
  DEFAULT_PERIDOT_WORKSPACE_MODE,
  PERIDOT_WORKSPACE_MODES,
  resolvePeridotWorkspaceMode,
} from './peridotWorkspaceConfig';
import { getAvailableAnalyticsFields } from './analyticsDerivationHelpers';
import { InspectorEmptyState as InspectorEmptyStateView } from './InspectorEmptyState';
import { InspectorClusterView as InspectorClusterViewView } from './InspectorClusterView';
import { InspectorEdgeView as InspectorEdgeViewView } from './InspectorEdgeView';
import { InspectorNodeView as InspectorNodeViewView } from './InspectorNodeView';
import { InspectorTimelineEventView as InspectorTimelineEventViewView } from './InspectorTimelineEventView';
import { PERIDOT_TEMPLATE_COLUMNS } from './peridotCsvSchema.js';
import { buildPeridotCanonicalRuntimeModel } from './peridotCanonicalRuntimeModel.js';
import {
  buildPeridotCanonicalEntityDisplayLabelMap,
  resolvePeridotCanonicalEntityDisplayLabel,
} from './peridotEntityDisplayLabels.js';
import {
  buildPeridotCanonicalEntityEvidenceMap,
  getPeridotCanonicalEntityEvidence,
} from './peridotEntityEvidence.js';
import { buildPeridotGenealogyRuntimeModel } from './peridotGenealogyRuntimeModel.js';
import { buildPeridotCsvValidationSummary } from './peridotCsvValidation.js';
import { buildInitialPeridotColumnMappingState } from './peridotColumnMapping.js';
import { applyPeridotGeneralizedColumnMapping } from './peridotGeneralizedMappingRuntime.js';
import { parsePeridotTableFile, summarizePeridotWorkbook } from './peridotWorkbookParsing.js';
import { buildInitialPeridotWorkbookMappingState, buildPeridotRowsFromWorkbookMapping, validatePeridotWorkbookMapping } from './peridotWorkbookMapping.js';
import { PeridotColumnMappingModal } from './PeridotColumnMappingModal.jsx';
import {
  DEFAULT_PERIDOT_DATASET_PROFILE_ID,
  getPeridotDatasetProfile,
  isPeridotCorrespondenceProfile,
  isPeridotGenealogyProfile,
  resolvePeridotDatasetProfileId,
} from './peridotDatasetProfiles.js';
import { PERIDOT_APP_THEME_DEFAULTS, PERIDOT_MAP_STYLE_PRESETS } from './peridotTheme.js';
import {chronologySourceBoundsFromEntries, chronologyWindowSortBounds} from './peridotChronologyWindow.js';
import {
  PERIDOT_SAMPLE_DATASETS,
  getPeridotSampleDataset,
  getPeridotSampleDatasetUrl,
} from './peridotSampleDatasets.js';

// Inspector presentation modes are introduced as inert state first.
// Later passes will wire these values into compact side-panel and full-workspace routing.
const INSPECTOR_PRESENTATION_MODES = Object.freeze({
  CLOSED: 'closed',
  COMPACT: 'compact',
  WORKSPACE: 'workspace',
  EMPTY_WORKSPACE: 'empty-workspace',
});

// ============================================================
// DATA INGESTION HELPERS
// ============================================================
// Everything below this heading is about taking uploaded text tables and
// turning them into reliable JavaScript objects the app can use.
//
// Full-world basemap configuration.

// Low-level CSV/TSV line parser that respects quoted fields.
function parseDelimitedLine(line, delimiter) {
  const cells = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    const next = line[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === delimiter && !inQuotes) {
      cells.push(current);
      current = '';
      continue;
    }

    current += char;
  }

  cells.push(current);
  return cells;
}

// Full CSV/TSV parser that preserves quoted commas and multiline quoted values.
function parseCsv(csvText) {
  const text = String(csvText ?? '')
    .replace(/^\ufeff/, '')
    .replace(/\r\n|\r/g, '\n')
    .trim();
  if (!text) return [];

  const lines = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"') {
      current += char;
      if (inQuotes && next === '"') {
        current += next;
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === '\n' && !inQuotes) {
      if (current.trim()) lines.push(current);
      current = '';
      continue;
    }

    current += char;
  }

  if (current.trim()) lines.push(current);
  if (!lines.length) return [];

  const delimiter = lines[0].includes('\t') ? '\t' : ',';
  const headers = parseDelimitedLine(lines[0], delimiter).map((cell) => cell.trim());

  return lines.slice(1).map((line) => {
    const values = parseDelimitedLine(line, delimiter);
    const row = {};
    headers.forEach((header, index) => {
      row[header] = (values[index] ?? '').trim();
    });
    return row;
  });
}

function detectDelimitedTableFormat(csvText) {
  const text = String(csvText ?? '')
    .replace(/^\ufeff/, '')
    .replace(/\r\n|\r/g, '\n')
    .trim();
  if (!text) return { delimiter: ',', label: 'CSV' };

  let headerLine = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"') {
      headerLine += char;
      if (inQuotes && next === '"') {
        headerLine += next;
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === '\n' && !inQuotes) break;
    headerLine += char;
  }

  const delimiter = headerLine.includes('\t') ? '\t' : ',';
  return { delimiter, label: delimiter === '\t' ? 'TSV' : 'CSV' };
}

function getCsvHeaders(csvText) {
  const text = String(csvText ?? '')
    .replace(/^\ufeff/, '')
    .replace(/\r\n|\r/g, '\n')
    .trim();
  if (!text) return [];

  let headerLine = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"') {
      headerLine += char;
      if (inQuotes && next === '"') {
        headerLine += next;
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === '\n' && !inQuotes) break;
    headerLine += char;
  }

  const { delimiter } = detectDelimitedTableFormat(text);
  return parseDelimitedLine(headerLine, delimiter).map((cell) => cell.trim());
}


// Basic text normalization helpers.
function asText(value) {
  return String(value ?? '').trim();
}

function normalizeHeaderName(header) {
  return asText(header)
    .replace(/^ï»¿/, '')
    .toLowerCase()
    .replace(/\*/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function getFieldValue(row, candidateHeaders) {
  for (const header of candidateHeaders) {
    if (header in row && asText(row[header]) !== '') return row[header];
  }

  const normalizedEntries = Object.entries(row).map(([key, value]) => [normalizeHeaderName(key), value]);
  for (const header of candidateHeaders) {
    const normalizedCandidate = normalizeHeaderName(header);
    const match = normalizedEntries.find(([normalizedKey, value]) => normalizedKey === normalizedCandidate && asText(value) !== '');
    if (match) return match[1];
  }

  return '';
}

function asNumber(value) {
  const cleaned = asText(value);
  if (!cleaned || cleaned === '-' || cleaned.toLowerCase() === 'unknown') return NaN;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

function validCoord(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon);
}

function makePlaceKey(label, lat, lon) {
  return `${label}__${lat}__${lon}`;
}

// Canonical temporal projection for the old direct geography/linked-record input
// path. Even compatibility inputs now enter active consumers through canonical
// temporal assertions; no independent parsed-date object is maintained.
function buildCanonicalTemporalState(rawValue, role = 'Date') {
  return {
    temporalAssertions: [parsePeridotTemporalValue(rawValue, { role })],
  };
}

// ============================================================
// HEADER ALIAS MAPS
// ============================================================
// These alias lists are the app's translation dictionaries.
// They let a user upload spreadsheets whose column names vary slightly
// while still mapping those columns into the internal schema.
//
// Keeping these lists centralized makes later maintenance safer:
// if a new spreadsheet uses a slightly different header name, the change
// can usually be made here without touching the rest of the logic.
const GEOGRAPHY_HEADER_ALIASES = {
  date: ['Date*', 'Date'],
  sourceLoc: ['Source_Loc', 'Source Loc', 'Source Location', 'Source Place', 'From_Loc', 'From Location', 'From Place'],
  sourceLat: ['Source_Lat', 'Source Latitude', 'Source Lat', 'Source_Latitude', 'SourceLatitude', 'Source_Y', 'From_Lat', 'From Latitude', 'From Lat'],
  sourceLon: ['Source_Long', 'Source Longitude', 'Source Lon', 'Source Lng', 'Source_Longitude', 'SourceLongitude', 'Source_X', 'From_Long', 'From Longitude', 'From Lon', 'From Lng'],
  sourcePerson: ['Source', 'Sender', 'From', 'Source_Name', 'Source Name'],
  targetPerson: ['Target', 'Recipient', 'To', 'Target_Name', 'Target Name'],
  targetLoc: ['Target_Inferred_Loc', 'Target_Inferred_Location', 'Target Loc', 'Target Location', 'Target Place', 'Target_Inferred Location', 'Target Inferred Loc', 'Target Inferred Location', 'Recipient_Loc', 'Recipient Location', 'Recipient Place', 'To_Loc', 'To Location', 'To Place'],
  targetLat: ['Target_Lat', 'Target Latitude', 'Target Lat', 'Target_Latitude', 'TargetLatitude', 'Target_Y', 'Target_Inferred_Lat', 'Target_Inferred_Latitude', 'Target Inferred Lat', 'Target Inferred Latitude', 'Recipient_Lat', 'Recipient Latitude', 'Recipient Lat', 'To_Lat', 'To Latitude', 'To Lat'],
  targetLon: ['Target_Long', 'Target Longitude', 'Target Lon', 'Target Lng', 'Target_Longitude', 'TargetLongitude', 'Target_X', 'Target_Inferred_Long', 'Target_Inferred_Longitude', 'Target Inferred Long', 'Target Inferred Longitude', 'Target_Inferred_Lng', 'Recipient_Long', 'Recipient Longitude', 'Recipient Lon', 'Recipient Lng', 'To_Long', 'To Longitude', 'To Lon', 'To Lng'],
};

const LETTER_HEADER_ALIASES = {
  source: ['Source', 'Sender', 'From'],
  target: ['Target', 'Recipient', 'To'],
  archivalCollection: ['Archival Collection', 'Archival Collection ', 'Collection', 'Archive Collection'],
  archivalPage: ['Archival Page (r/v)', 'Archival Page', 'Archival Page r/v'],
  pdfPage: ['PDF Page', 'Pdf Page', 'PDF_Page'],
  date: ['Date*', 'Date'],
  sourceLoc: ['Source_Loc', 'Source Loc', 'Source Location'],
  sourceTitle: ['Source_Title', 'Source Title'],
  targetTitle: ['Target_Title', 'Target Title'],
  relationship: ['Relationship', 'Relation'],
  cipher: ['Cipher?', 'Cipher'],
  topic: ['Topic', 'Subject'],
  language: ['Language', 'Lang'],
  transcription: ['Transcription', 'Transcript'],
  translation: ['Rough Translation', 'Translation'],
  notes: ['Notes', 'Note'],
};

const PERSON_METADATA_HEADER_ALIASES = {
  person: ['Person', 'Name', 'Person Name'],
  wikiEn: ['Wiki_EN', 'Wiki EN', 'English Wikipedia', 'Wikipedia_EN', 'Wikipedia EN'],
  wikiIt: ['Wiki_IT', 'Wiki IT', 'Italian Wikipedia', 'Wikipedia_IT', 'Wikipedia IT'],
  treccani: ['Treccani'],
  imageCreativeCommons: ['Image_CreativeCommons', 'Image CreativeCommons', 'Creative Commons Image', 'Creative Commons', 'Image'],
};

// Geography-table normalization: maps uploaded headers into the internal route schema.
function normalizeGeographyRows(rows) {
  const cleaned = rows.map((row) => {
    const date = asText(getFieldValue(row, GEOGRAPHY_HEADER_ALIASES.date));
    return {
    date,
    ...buildCanonicalTemporalState(date),
    sourceLoc: asText(getFieldValue(row, GEOGRAPHY_HEADER_ALIASES.sourceLoc)),
    sourceLat: asNumber(getFieldValue(row, GEOGRAPHY_HEADER_ALIASES.sourceLat)),
    sourceLon: asNumber(getFieldValue(row, GEOGRAPHY_HEADER_ALIASES.sourceLon)),
    sourcePerson: asText(getFieldValue(row, GEOGRAPHY_HEADER_ALIASES.sourcePerson)),
    sourcePoliticalHint: extractPoliticalHintFromRow(row, 'source'),
    targetPerson: asText(getFieldValue(row, GEOGRAPHY_HEADER_ALIASES.targetPerson)),
    targetLoc: asText(getFieldValue(row, GEOGRAPHY_HEADER_ALIASES.targetLoc)),
    targetLat: asNumber(getFieldValue(row, GEOGRAPHY_HEADER_ALIASES.targetLat)),
    targetLon: asNumber(getFieldValue(row, GEOGRAPHY_HEADER_ALIASES.targetLon)),
    targetPoliticalHint: extractPoliticalHintFromRow(row, 'target'),
    };
  });

  const placeMap = new Map();

  const addPlace = (label, lat, lon, roleHint, politicalHint = '') => {
    if (!label || !validCoord(lat, lon) || (lat === 0 && lon === 0)) return null;
    const key = makePlaceKey(label, lat, lon);
    if (!placeMap.has(key)) {
      placeMap.set(key, {
        id: key,
        label,
        lat,
        lon,
        type: 'place',
        roleHint,
        politicalHints: mergePoliticalHint([], politicalHint),
      });
    } else if (politicalHint) {
      const existing = placeMap.get(key);
      existing.politicalHints = mergePoliticalHint(existing.politicalHints, politicalHint);
    }
    return key;
  };

  const normalizedRows = cleaned.map((row, idx) => {
    const sourcePlaceId = addPlace(row.sourceLoc, row.sourceLat, row.sourceLon, 'source', row.sourcePoliticalHint);
    const targetPlaceId = addPlace(row.targetLoc, row.targetLat, row.targetLon, 'target', row.targetPoliticalHint);
    return {
      id: `geo_${idx + 1}`,
      ...row,
      sourcePlaceId,
      targetPlaceId,
      mappable: Boolean(sourcePlaceId && targetPlaceId),
    };
  });
  return { normalizedRows, places: Array.from(placeMap.values()) };
}

// Raw linked-record normalization: maps uploaded headers into the inspector schema.
// Terminology note: many internal helpers below still use legacy `letter` names
// because the Inspector began as a correspondence dossier. User-facing copy should
// say linked records where possible; internal identifiers should wait for a
// deliberate Inspector/data-model refactor.
function normalizeLettersRows(rows) {
  return rows.map((row, idx) => {
    const source = asText(getFieldValue(row, LETTER_HEADER_ALIASES.source));
    const target = asText(getFieldValue(row, LETTER_HEADER_ALIASES.target));
    const date = asText(getFieldValue(row, LETTER_HEADER_ALIASES.date));
    return {
      id: `letter_${idx + 1}`,
      archivalCollection: asText(getFieldValue(row, LETTER_HEADER_ALIASES.archivalCollection)),
      archivalPage: asText(getFieldValue(row, LETTER_HEADER_ALIASES.archivalPage)),
      pdfPage: asText(getFieldValue(row, LETTER_HEADER_ALIASES.pdfPage)),
      date,
      ...buildCanonicalTemporalState(date),
      sourceLoc: asText(getFieldValue(row, LETTER_HEADER_ALIASES.sourceLoc)),
      source,
      sourceTitle: asText(getFieldValue(row, LETTER_HEADER_ALIASES.sourceTitle)),
      target,
      targetTitle: asText(getFieldValue(row, LETTER_HEADER_ALIASES.targetTitle)),
      relationship: asText(getFieldValue(row, LETTER_HEADER_ALIASES.relationship)),
      cipher: asText(getFieldValue(row, LETTER_HEADER_ALIASES.cipher)),
      topic: asText(getFieldValue(row, LETTER_HEADER_ALIASES.topic)),
      language: asText(getFieldValue(row, LETTER_HEADER_ALIASES.language)),
      transcription: asText(getFieldValue(row, LETTER_HEADER_ALIASES.transcription)),
      translation: asText(getFieldValue(row, LETTER_HEADER_ALIASES.translation)),
      notes: asText(getFieldValue(row, LETTER_HEADER_ALIASES.notes)),
      personKey: `${source}-->${target}`,
    };
  });
}

// Person metadata joins by exact person-name match only.
// This is intentional for this prototype: no fuzzy matching, no silent
// normalization, and no guessed identity merges.
function normalizePersonMetadataRows(rows) {
  return rows
    .map((row, idx) => ({
      id: `person_meta_${idx + 1}`,
      person: asText(getFieldValue(row, PERSON_METADATA_HEADER_ALIASES.person)),
      wikiEn: asText(getFieldValue(row, PERSON_METADATA_HEADER_ALIASES.wikiEn)),
      wikiIt: asText(getFieldValue(row, PERSON_METADATA_HEADER_ALIASES.wikiIt)),
      treccani: asText(getFieldValue(row, PERSON_METADATA_HEADER_ALIASES.treccani)),
      imageCreativeCommons: asText(getFieldValue(row, PERSON_METADATA_HEADER_ALIASES.imageCreativeCommons)),
    }))
    .filter((row) => row.person);
}

// ============================================================
// EDGE AGGREGATION HELPERS
// ============================================================
// These helpers break aggregation into three clearer steps:
// 1. collect raw geographic rows into route buckets
// 2. index letter rows by person-to-person key
// 3. build final edge records used by the map and inspector
function buildEdgeBuckets(rows) {
  const edgeMap = new Map();

  for (const row of rows) {
    if (!row.mappable) continue;
    const key = `${row.sourcePlaceId}-->${row.targetPlaceId}`;
    if (!edgeMap.has(key)) {
      edgeMap.set(key, {
        id: key,
        sourcePlaceId: row.sourcePlaceId,
        targetPlaceId: row.targetPlaceId,
        dates: new Set(),
        monthKeys: new Set(),
        sources: new Set(),
        targets: new Set(),
        personKeys: new Set(),
        rows: [],
        count: 0,
      });
    }

    const bucket = edgeMap.get(key);
    bucket.count += 1;
    const temporalDisplay = getRowPrimaryTemporalDisplay(row);
    const temporalParts = getRowTemporalDateParts(row);
    if (temporalDisplay) bucket.dates.add(temporalDisplay);
    if (temporalParts?.year) bucket.monthKeys.add(String(temporalParts.year));
    if (row.sourcePerson) bucket.sources.add(row.sourcePerson);
    if (row.targetPerson) bucket.targets.add(row.targetPerson);
    bucket.personKeys.add(`${row.sourcePerson}-->${row.targetPerson}`);
    bucket.rows.push(row);
  }

  return edgeMap;
}

function buildLettersByPersonKey(letters) {
  const lettersByPersonKey = new Map();
  for (const letter of letters) {
    if (!lettersByPersonKey.has(letter.personKey)) lettersByPersonKey.set(letter.personKey, []);
    lettersByPersonKey.get(letter.personKey).push(letter);
  }
  return lettersByPersonKey;
}

function finalizeAggregatedEdges(edgeMap, lettersByPersonKey) {
  return Array.from(edgeMap.values()).map((edge) => {
    const samplePairs = edge.rows.map((d) => `${d.sourcePerson} → ${d.targetPerson}`);
    const matches = new Map();

    edge.personKeys.forEach((personKey) => {
      (lettersByPersonKey.get(personKey) || []).forEach((letter) => {
        matches.set(letter.id, letter);
      });
    });

    const matchingLetters = Array.from(matches.values()).sort((a, b) => {
      const aDate = getRowTemporalSortKey(a) ?? Number.MAX_SAFE_INTEGER;
      const bDate = getRowTemporalSortKey(b) ?? Number.MAX_SAFE_INTEGER;
      if (aDate !== bDate) return aDate - bDate;
      return a.source.localeCompare(b.source);
    });

    return {
      ...edge,
      dates: Array.from(edge.dates),
      monthKeys: Array.from(edge.monthKeys).sort(),
      sources: Array.from(edge.sources),
      targets: Array.from(edge.targets),
      samplePairs: Array.from(new Set(samplePairs)).slice(0, 8),
      letterMetadata: matchingLetters,
    };
  });
}

// Geographic aggregation: turns normalized rows into weighted place-to-place route edges.
function aggregateEdgesFromRows(rows, letters) {
  const edgeMap = buildEdgeBuckets(rows);
  const lettersByPersonKey = buildLettersByPersonKey(letters);
  return finalizeAggregatedEdges(edgeMap, lettersByPersonKey);
}

// ============================================================
// GRAPH + PROJECTION HELPERS
// ============================================================
// These helpers convert normalized data into map-ready structures.
// Basemap projection helpers.
// Geographic map uses Web Mercator for a tile-compatible coordinate reference.
// Retain the Natural Earth helper branch as a non-active fallback during the
// forthcoming viewport and tiled-basemap integration work.
const PERIDOT_PROJECTION_NATURAL_EARTH = 'natural-earth';
const PERIDOT_PROJECTION_WEB_MERCATOR = 'web-mercator';
const PERIDOT_MAX_MERCATOR_LAT = 85.05112878;
// Standard 256px Web Mercator tiles. Geographic zoom is measured against the
// full projected world width, not the SVG's arbitrary view.scale multiplier.
// Level 20 covers CARTO's advertised raster zoom range.
const PERIDOT_TILE_SIZE = 256;
const PERIDOT_TEST_MIN_TILE_ZOOM = 3.2;
const PERIDOT_TEST_MAX_TILE_ZOOM = 20;
function geographicWorldExtent(width, height) {
  return Math.max(1, Math.min(width - 48, height - 48));
}
function mercatorTileZoom(width, height, viewScale) {
  const pixelWorldWidth = geographicWorldExtent(width, height) * viewScale;
  return Math.log2(pixelWorldWidth / PERIDOT_TILE_SIZE);
}
function mercatorScaleForTileZoom(width, height, tileZoom) {
  return (PERIDOT_TILE_SIZE * Math.pow(2, tileZoom)) / geographicWorldExtent(width, height);
}
// Pass 1C CARTO comparison: one tile coordinate system and three CARTO raster
// styles. CARTO raster is a temporary D3/SVG integration choice, not a promise
// of long-term availability: CARTO recommends vector tiles for new projects.
// A browser-exposed Vite key must be restricted by the CARTO dashboard; never
// describe VITE_ environment variables as secrets.
const PERIDOT_DETAIL_MIN_ZOOM = 0;
// Allow deeper zoom testing before we blank the basemap; if a requested
// integer zoom would exceed this count, the loader falls back to the nearest
// coarser level instead of returning an empty basemap.
const PERIDOT_DETAIL_TILE_CAP = 144;
const PERIDOT_CARTO_STYLES = [
  { id: 'light_all', label: 'Positron' },
  { id: 'dark_all', label: 'Dark Matter' },
  { id: 'rastertiles/voyager', label: 'Voyager' },
];
const PERIDOT_CARTO_API_KEY = String(import.meta.env.VITE_CARTO_BASEMAP_KEY || '').trim();
const PERIDOT_DETAIL_TILE_URL = (style, z, x, y) => {
  const prefix = `https://basemaps.cartocdn.com/${style}/${z}/${x}/${y}.png`;
  return PERIDOT_CARTO_API_KEY ? `${prefix}?key=${encodeURIComponent(PERIDOT_CARTO_API_KEY)}` : prefix;
};
function calculateVisibleMercatorTiles(width, height, view, zoom) {
  if (!width || !height || !Number.isFinite(view?.scale) || view.scale <= 0 || !Number.isFinite(zoom) || zoom < PERIDOT_DETAIL_MIN_ZOOM) return [];
  const requestedZoom = Math.max(PERIDOT_DETAIL_MIN_ZOOM, Math.min(PERIDOT_TEST_MAX_TILE_ZOOM, Math.floor(zoom)));
  const extent = geographicWorldExtent(width, height);
  const worldX = (svgX) => (svgX - width / 2) / extent + 0.5;
  const worldY = (svgY) => (svgY - height / 2) / extent + 0.5;
  // Prefetch around the live geographic viewport. These tiles are not a
  // second basemap: they are real CARTO tiles that will enter the view when
  // the user drags. Keep request caps in force for slow connections.
  const bufferX = width * 0.65;
  const bufferY = height * 0.65;
  const left = (-bufferX - view.tx) / view.scale;
  const right = (width + bufferX - view.tx) / view.scale;
  const top = (-bufferY - view.ty) / view.scale;
  const bottom = (height + bufferY - view.ty) / view.scale;

  for (let z = requestedZoom; z >= PERIDOT_DETAIL_MIN_ZOOM; z -= 1) {
    const count = 2 ** z;
    const baseTile = extent / count;
  // X is deliberately unbounded: repeated tile columns represent repeated
  // copies of the same world when the viewport crosses the antimeridian.
  const xMin = Math.floor(worldX(left) * count);
  const xMax = Math.floor(worldX(right) * count);
    const yMin = Math.max(0, Math.floor(worldY(top) * count));
    const yMax = Math.min(count - 1, Math.floor(worldY(bottom) * count));
    const tileCount = (xMax - xMin + 1) * (yMax - yMin + 1);
    if (xMax < xMin || yMax < yMin || tileCount > PERIDOT_DETAIL_TILE_CAP) continue;

    const tiles = [];
    for (let y = yMin; y <= yMax; y += 1) {
      for (let x = xMin; x <= xMax; x += 1) {
        tiles.push({ z, requestedZ: requestedZoom, x: ((x % count) + count) % count, worldX: x, y, left: width / 2 + (x / count - 0.5) * extent, top: height / 2 + (y / count - 0.5) * extent, size: baseTile });
      }
    }
    return tiles;
  }

  return [];
}

// Determine the visible horizontal copies of the finite projected world.
// At tile zoom >= 3.2 this is usually one or two copies, not an unbounded list.
function visibleWorldCopies(width, height, view) {
  if (!width || !height || !Number.isFinite(view?.scale) || view.scale <= 0) return [0];
  const extent = geographicWorldExtent(width, height);
  const left = (0 - view.tx) / view.scale;
  const right = (width - view.tx) / view.scale;
  const minCopy = Math.ceil((left - width / 2) / extent - 0.5);
  const maxCopy = Math.floor((right - width / 2) / extent + 0.5);
  const result = [];
  for (let copy = minCopy; copy <= maxCopy && result.length < 4; copy += 1) result.push(copy);
  return result.length ? result : [0];
}

function createWorldProjection(width, height, projectionMode = PERIDOT_PROJECTION_NATURAL_EARTH) {
  if (projectionMode === PERIDOT_PROJECTION_WEB_MERCATOR) {
    // The EPSG:3857 tile latitude cutoff creates a square world in projected
    // coordinates. Using an explicit scale avoids fitting a dateline-crossing
    // GeoJSON polygon, whose seam can otherwise produce surprising results.
    const extent = geographicWorldExtent(width, height);
    return geoMercator()
      .scale(extent / (2 * Math.PI))
      .translate([width / 2, height / 2])
      .clipExtent([[0, 0], [width, height]]);
  }
  return geoNaturalEarth1()
    .fitExtent(
      [
        [24, 24],
        [width - 24, height - 24],
      ],
      { type: 'Sphere' }
    );
}

function projectToSvg(lon, lat, width, height, projectionMode = PERIDOT_PROJECTION_NATURAL_EARTH, sharedProjection = null) {
  const projection = sharedProjection || createWorldProjection(width, height, projectionMode);
  // Coordinates outside Web Mercator's practical tile domain are clipped to
  // the projection edge for this comparison only; source values are untouched.
  const visibleLat = projectionMode === PERIDOT_PROJECTION_WEB_MERCATOR
    ? Math.max(-PERIDOT_MAX_MERCATOR_LAT, Math.min(PERIDOT_MAX_MERCATOR_LAT, Number(lat)))
    : lat;
  const point = projection([lon, visibleLat]);
  if (!point) return { x: width / 2, y: height / 2 };
  return { x: point[0], y: point[1] };
}


const POLITICAL_HINT_TOKENS = ['country', 'state', 'nation', 'region', 'territory'];

function normalizePoliticalKey(value) {
  return asText(value)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function extractPoliticalHintFromRow(row, role) {
  const roleTokens = role === 'source' ? ['source', 'from', 'sender'] : ['target', 'to', 'recipient'];
  const otherRoleTokens = role === 'source' ? ['target', 'to', 'recipient'] : ['source', 'from', 'sender'];
  const exactMatches = [];
  const genericMatches = [];

  Object.entries(row || {}).forEach(([rawKey, rawValue]) => {
    const key = String(rawKey || '').toLowerCase();
    if (!POLITICAL_HINT_TOKENS.some((token) => key.includes(token))) return;

    const value = asText(rawValue);
    if (!value) return;

    const matchesRole = roleTokens.some((token) => key.includes(token));
    const matchesOtherRole = otherRoleTokens.some((token) => key.includes(token));

    if (matchesRole) {
      exactMatches.push(value);
    } else if (!matchesOtherRole) {
      genericMatches.push(value);
    }
  });

  return exactMatches[0] || genericMatches[0] || '';
}

function mergePoliticalHint(existingHints, nextHint) {
  const merged = new Set(existingHints || []);
  const normalized = normalizePoliticalKey(nextHint);
  if (normalized) merged.add(normalized);
  return Array.from(merged);
}

function extractPoliticalHintsFromNode(node) {
  const hints = new Set(Array.isArray(node.politicalHints) ? node.politicalHints : []);
  Object.entries(node || {}).forEach(([key, value]) => {
    const lower = String(key || '').toLowerCase();
    if (!POLITICAL_HINT_TOKENS.some((token) => lower.includes(token))) return;
    const normalized = normalizePoliticalKey(value);
    if (normalized) hints.add(normalized);
  });
  return Array.from(hints);
}

// Decorative water labels for the historical-map treatment.
// These are intentionally centralized so future design iterations can
// easily adjust wording, placement, or which oceans are shown.
// Use `lines` for stacked two-line labels while keeping the text horizontal.
const MAP_WATER_LABELS = [
  { id: 'atlantic-ocean', lines: ['Atlantic', 'Ocean'], lon: -43, lat: 29.5, size: 12 },
  { id: 'pacific-ocean-east', lines: ['Pacific', 'Ocean'], lon: -155, lat: 8, size: 12 },
  { id: 'pacific-ocean-west', lines: ['Pacific', 'Ocean'], lon: 138, lat: 19, size: 12 },
  { id: 'indian-ocean', lines: ['Indian', 'Ocean'], lon: 79, lat: -23, size: 12 },
  { id: 'arctic-ocean', lines: ['Arctic Ocean'], lon: 20, lat: 88, size: 11 },
  { id: 'southern-ocean', lines: ['Southern', 'Ocean'], lon: 25, lat: -58, size: 11 },
];

function curvedPath(a, b, bend = 0.16) {
  const midX = (a.x + b.x) / 2;
  const midY = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const cx = midX + nx * len * bend;
  const cy = midY + ny * len * bend;
  return `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`;
}

// Clip quadratic relationship geometry before creating SVG paths. Projecting
// enormous offscreen curves into an SVG transform creates costly paint bounds
// at city-level zoom. Recursive subdivision retains the visible curve and
// rejects branches whose entire control hull is outside the viewport.
function clippedResearchCurvePath(curve, copyOffset, view, bounds, coarse = false) {
  if (!curve) return null;
  const scale = view.scale;
  const tx = view.tx + copyOffset * scale;
  const ty = view.ty;
  const points = [
    [curve.ax * scale + tx, curve.ay * scale + ty],
    [curve.cx * scale + tx, curve.cy * scale + ty],
    [curve.bx * scale + tx, curve.by * scale + ty],
  ];
  if (points.flat().some((value) => !Number.isFinite(value))) return null;
  const { left, right, top, bottom } = bounds;
  const inside = (p) => p[0] >= left && p[0] <= right && p[1] >= top && p[1] <= bottom;
  const commands = [];
  let end = null;
  let leafCount = 0;
  // Liang-Barsky segment clipping keeps all emitted coordinates near the viewport.
  const append = (a, b) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    let u0 = 0; let u1 = 1;
    for (const [p, q] of [[-dx, a[0] - left], [dx, right - a[0]], [-dy, a[1] - top], [dy, bottom - a[1]]]) {
      if (Math.abs(p) < 1e-12) { if (q < 0) return; continue; }
      const r = q / p;
      if (p < 0) u0 = Math.max(u0, r);
      else u1 = Math.min(u1, r);
      if (u0 > u1) return;
    }
    const x0 = a[0] + u0 * dx; const y0 = a[1] + u0 * dy;
    const x1 = a[0] + u1 * dx; const y1 = a[1] + u1 * dy;
    if (!end || Math.abs(end[0] - x0) + Math.abs(end[1] - y0) > 0.05) commands.push(`M${x0.toFixed(2)},${y0.toFixed(2)}`);
    commands.push(`L${x1.toFixed(2)},${y1.toFixed(2)}`);
    end = [x1, y1];
  };
  const walk = (a, c, b, depth) => {
    if (leafCount > 1200) return;
    const minX = Math.min(a[0], c[0], b[0]); const maxX = Math.max(a[0], c[0], b[0]);
    const minY = Math.min(a[1], c[1], b[1]); const maxY = Math.max(a[1], c[1], b[1]);
    if (maxX < left || minX > right || maxY < top || minY > bottom) return;
    const deviation = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1]));
    if (depth >= 26 || (deviation <= (coarse ? 5 : 0.7) && Math.max(maxX - minX, maxY - minY) <= (coarse ? 70 : 40))) {
      leafCount += 1;
      append(a, b);
      return;
    }
    const ac = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    const cb = [(c[0] + b[0]) / 2, (c[1] + b[1]) / 2];
    const mid = [(ac[0] + cb[0]) / 2, (ac[1] + cb[1]) / 2];
    walk(a, ac, mid, depth + 1);
    walk(mid, cb, b, depth + 1);
  };
  walk(points[0], points[1], points[2], 0);
  return commands.length ? { path: commands.join(' '), endpointVisible: inside(points[2]) } : null;
}

function createAdaptiveNodeRadiusScale(values, minRadius, maxRadius, contrastPower = 1.35) {
  const sortedValues = values
    .map((value) => Number(value) || 0)
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((a, b) => a - b);

  if (!sortedValues.length) {
    return () => minRadius;
  }

  const minValue = sortedValues[0];
  const maxValue = sortedValues[sortedValues.length - 1];

  if (minValue === maxValue) {
    return () => minRadius;
  }

  const logDenominator = Math.log1p(maxValue - minValue);

  return (value) => {
    const safeValue = Math.max(0, Number(value) || 0);
    if (safeValue <= minValue) {
      return minRadius;
    }

    const normalized = Math.min(1, Math.log1p(safeValue - minValue) / logDenominator);
    const contrasted = Math.pow(normalized, contrastPower);
    return minRadius + contrasted * (maxRadius - minRadius);
  };
}

// Geographic graph builder: projected place nodes plus curved route paths.
function buildGraph(places, aggregatedEdges, width, height, projectionMode = PERIDOT_PROJECTION_NATURAL_EARTH) {
  // A projection is a viewport property, not a per-node or per-edge property.
  // Reuse one instance throughout this graph build (especially during playback).
  const sharedProjection = createWorldProjection(width, height, projectionMode);
  const placeById = new Map(places.map((place) => [place.id, place]));
  const edgeCountsByPlaceId = new Map();

  aggregatedEdges.forEach((edge) => {
    edgeCountsByPlaceId.set(edge.sourcePlaceId, (edgeCountsByPlaceId.get(edge.sourcePlaceId) || 0) + edge.count);
    edgeCountsByPlaceId.set(edge.targetPlaceId, (edgeCountsByPlaceId.get(edge.targetPlaceId) || 0) + edge.count);
  });

  const nodeDrafts = places.map((place) => {
    const projected = projectToSvg(place.lon, place.lat, width, height, projectionMode, sharedProjection);
    const degree = edgeCountsByPlaceId.get(place.id) || 0;
    return {
      ...place,
      x: projected.x,
      y: projected.y,
      degree,
    };
  });

  const radiusForDegree = createAdaptiveNodeRadiusScale(
    nodeDrafts.map((node) => node.degree),
    5,
    32
  );

  const nodes = nodeDrafts.map((node) => ({
    ...node,
    radius: radiusForDegree(node.degree),
  }));

  const edges = aggregatedEdges
    .map((edge) => {
      const source = placeById.get(edge.sourcePlaceId);
      const target = placeById.get(edge.targetPlaceId);
      if (!source || !target) return null;
      const a = projectToSvg(source.lon, source.lat, width, height, projectionMode, sharedProjection);
      const b = projectToSvg(target.lon, target.lat, width, height, projectionMode, sharedProjection);
      return {
        ...edge,
        sourceLabel: source.label,
        targetLabel: target.label,
        sourceNodeId: source.id,
        targetNodeId: target.id,
        path: curvedPath(a, b),
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
        width: Math.max(0.4, Math.min(3.1, 0.4 + Math.pow(edge.count, 0.72) * 0.34)),
      };
    })
    .filter(Boolean);

  return { nodes, edges, edgeCountsByPlaceId };
}

function computePersonEdgeWidth(count) {
  return Math.max(0.6, Math.min(4.2, 0.6 + Math.pow(count, 0.72) * 0.42));
}

// Person-network graph builder shared by geographic and force-directed layouts.
// Relationship semantics are derived in peridotEntityNetwork.js so layout no
// longer determines (or reconstructs) what the user's relationships mean.
function buildPersonGraph(rows, width, height, layoutMode, searchQuery = '', semanticOptions = null) {
  const projectionMode = semanticOptions?.projectionMode || PERIDOT_PROJECTION_NATURAL_EARTH;
  // A geographic graph's projection is fixed for this build. Creating it once
  // avoids repeated D3 projection setup as the chronology selection changes.
  const sharedProjection = layoutMode === 'geographic'
    ? createWorldProjection(width, height, projectionMode)
    : null;
  const personMap = new Map();
  const { relationships, locations } = layoutMode === 'geographic' && semanticOptions
    ? derivePeridotGeographicEntityNetworkSemantics(
        semanticOptions.relationshipRows,
        semanticOptions.locationRows,
        { entityLabelById: semanticOptions.entityLabelById },
      )
    : derivePeridotEntityNetworkSemantics(rows, { entityLabelById: semanticOptions?.entityLabelById });

  const relationshipPersonKey = (relationship, side) => (
    side === 'source'
      ? (relationship.sourceId || relationship.source)
      : (relationship.targetId || relationship.target)
  );

  // Force/network rows can encounter an ID-reference appearance before the
  // canonical labelled appearance of the same entity. Build a local label
  // registry from the complete relationship semantics so graph construction
  // never freezes that first raw ID in as the node's display label.
  const relationshipLabelByEntityId = new Map();
  const sourceIdToken = (entityId) => String(entityId || '').trim().split(':').pop() || '';
  const isRawIdentityReferenceLabel = (label, entityId) => {
    const normalizedLabel = String(label || '').trim();
    if (!normalizedLabel) return true;
    const token = sourceIdToken(entityId);
    return Boolean(token && normalizedLabel === token);
  };
  const rememberRelationshipLabel = (entityId, label) => {
    const id = String(entityId || '').trim();
    const candidate = String(label || '').trim();
    if (!id || !candidate) return;
    const existing = relationshipLabelByEntityId.get(id);
    if (!existing || (isRawIdentityReferenceLabel(existing, id) && !isRawIdentityReferenceLabel(candidate, id))) {
      relationshipLabelByEntityId.set(id, candidate);
    }
  };

  relationships.forEach((relationship) => {
    rememberRelationshipLabel(relationship.sourceId, relationship.source);
    rememberRelationshipLabel(relationship.targetId, relationship.target);
  });

  const canonicalPersonLabel = (entityId, fallbackLabel) => {
    const id = String(entityId || '').trim();
    const canonicalLabel = id && semanticOptions?.entityLabelById?.get
      ? semanticOptions.entityLabelById.get(id)
      : '';
    const relationshipLabel = id ? relationshipLabelByEntityId.get(id) : '';
    return String(canonicalLabel || relationshipLabel || fallbackLabel || id).trim();
  };

  relationships.forEach((relationship) => {
    [
      { key: relationshipPersonKey(relationship, 'source'), label: canonicalPersonLabel(relationship.sourceId, relationship.source), entityId: relationship.sourceId || '' },
      { key: relationshipPersonKey(relationship, 'target'), label: canonicalPersonLabel(relationship.targetId, relationship.target), entityId: relationship.targetId || '' },
    ].forEach((person) => {
      if (!person.key) return;
      if (!personMap.has(person.key)) {
        personMap.set(person.key, {
          id: person.key,
          entityId: person.entityId,
          label: person.label || person.key,
          appearances: 0,
          locationCounts: new Map(),
        });
      }
      personMap.get(person.key).appearances += relationship.count;
    });
  });

  locations.forEach((location) => {
    const personKey = location.personId || location.person;
    if (!personKey) return;
    if (!personMap.has(personKey)) {
      personMap.set(personKey, {
        id: personKey,
        entityId: location.personId || '',
        label: canonicalPersonLabel(location.personId, location.person || personKey),
        appearances: 0,
        locationCounts: new Map(),
      });
    }
    const key = `${location.label}__${location.latitude}__${location.longitude}`;
    const personRecord = personMap.get(personKey);
    personRecord.locationCounts.set(key, (personRecord.locationCounts.get(key) || 0) + 1);
  });

  const q = searchQuery.trim().toLowerCase();
  const filteredEdgeRecords = relationships.filter((edge) => {
    if (!q) return true;
    const haystack = [
      edge.source,
      edge.target,
      edge.relationshipType,
      edge.relationshipLabel,
      edge.sourceRole,
      edge.targetRole,
      ...(edge.dates || []),
      ...edge.rows.flatMap((row) => [row?.sourceLoc, row?.targetLoc, row?.sourcePerson, row?.targetPerson]),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  const peopleInUse = new Set();
  filteredEdgeRecords.forEach((edge) => {
    peopleInUse.add(edge.sourceId || edge.source);
    peopleInUse.add(edge.targetId || edge.target);
  });

  if (layoutMode === 'geographic') {
    const anchorSettings = semanticOptions?.geographicAnchorSettings || {
      selectedRoles: [],
      includeMostFrequent: true,
    };
    const relationshipLineSettings = semanticOptions?.geographicRelationshipLineSettings || {
      lineAnchorRule: 'event-location',
      fallbackRule: 'most-frequent',
    };
    const resolvedAnchors = derivePeridotGeographicPersonAnchors(locations, anchorSettings);
    const degreeByEntity = new Map();
    filteredEdgeRecords.forEach((edge) => {
      const sourceKey = edge.sourceId || edge.source;
      const targetKey = edge.targetId || edge.target;
      degreeByEntity.set(sourceKey, (degreeByEntity.get(sourceKey) || 0) + edge.count);
      degreeByEntity.set(targetKey, (degreeByEntity.get(targetKey) || 0) + edge.count);
    });

    const people = resolvedAnchors
      .filter((anchor) => peopleInUse.has(anchor.personKey))
      .map((anchor) => {
        const projected = projectToSvg(anchor.longitude, anchor.latitude, width, height, projectionMode, sharedProjection);
        return {
          id: anchor.id,
          entityKey: anchor.personKey,
          entityId: anchor.personId || '',
          label: canonicalPersonLabel(anchor.personId, anchor.person || anchor.personKey),
          appearances: degreeByEntity.get(anchor.personKey) || 0,
          locationCounts: new Map(),
          x: projected.x,
          y: projected.y,
          anchorLabel: anchor.label,
          anchorLatitude: anchor.latitude,
          anchorLongitude: anchor.longitude,
          anchorReasons: anchor.reasons || [],
          anchorRoles: anchor.roles || [],
          anchorOccurrenceCount: anchor.occurrenceCount || 0,
          anchorSourceRowsForMark: anchor.sourceRowsForMark || [],
          isMostFrequentPlace: Boolean(anchor.isMostFrequentPlace),
          isMappable: true,
          degree: degreeByEntity.get(anchor.personKey) || 0,
          radius: 6,
        };
      });

    const radiusForPersonDegree = createAdaptiveNodeRadiusScale(
      people.map((person) => person.degree),
      5.5,
      34
    );
    people.forEach((person) => {
      person.radius = radiusForPersonDegree(person.degree);
    });

    const nodeByEntityCoordinate = new Map();
    people.forEach((person) => {
      nodeByEntityCoordinate.set(
        `${person.entityKey}::${Number(person.anchorLatitude)}__${Number(person.anchorLongitude)}`,
        person,
      );
    });

    const geographicSegments = derivePeridotGeographicRelationshipLineSegments(
      filteredEdgeRecords,
      locations,
      relationshipLineSettings,
    );
    const edges = geographicSegments.flatMap((edge) => {
      const sourceKey = edge.sourceId || edge.source;
      const targetKey = edge.targetId || edge.target;
      const sourceNode = nodeByEntityCoordinate.get(`${sourceKey}::${Number(edge.sourceLocation.latitude)}__${Number(edge.sourceLocation.longitude)}`);
      const targetNode = nodeByEntityCoordinate.get(`${targetKey}::${Number(edge.targetLocation.latitude)}__${Number(edge.targetLocation.longitude)}`);

      // Geographic connections are a visible-node layer, not an independent
      // route overlay. Only render a connection when both resolved endpoint
      // anchor instances are currently visible under the applied map settings.
      // This also ensures relationship-line settings move the rendered edge to
      // the same node instances that the researcher can actually see.
      if (!sourceNode || !targetNode) return [];

      const sourcePoint = { x: sourceNode.x, y: sourceNode.y };
      const targetPoint = { x: targetNode.x, y: targetNode.y };
      const sourceLabel = canonicalPersonLabel(edge.sourceId, edge.source);
      const targetLabel = canonicalPersonLabel(edge.targetId, edge.target);
      const directionalGlyph = edge.direction === 'directed' ? '→' : '—';
      return [{
        ...edge,
        sourceLabel,
        targetLabel,
        sourceEntityId: edge.sourceId || '',
        targetEntityId: edge.targetId || '',
        sourceNodeId: sourceNode.id,
        targetNodeId: targetNode.id,
        path: curvedPath(sourcePoint, targetPoint, 0.12),
        width: computePersonEdgeWidth(edge.count),
        letterMetadata: edge.rows,
        samplePairs: [`${sourceLabel} ${directionalGlyph} ${targetLabel}`],
        sources: [sourceLabel],
        targets: [targetLabel],
        sourceAnchorLabel: sourceNode.anchorLabel || edge.sourceLocation.label,
        targetAnchorLabel: targetNode.anchorLabel || edge.targetLocation.label,
        sourceX: sourcePoint.x,
        sourceY: sourcePoint.y,
        targetX: targetPoint.x,
        targetY: targetPoint.y,
      }];
    });

    return { nodes: people, edges };
  }

  let people = Array.from(personMap.values())
    .filter((person) => peopleInUse.has(person.id))
    .map((person) => {
      let x = width / 2;
      let y = height / 2;
      let anchorLabel = '';
      let isMappable = true;

      if (layoutMode === 'geographic') {
        if (!person.locationCounts.size) {
          isMappable = false;
        } else {
          const best = Array.from(person.locationCounts.entries()).sort((a, b) => b[1] - a[1])[0][0];
          const [label, lat, lon] = best.split('__');
          const projected = projectToSvg(Number(lon), Number(lat), width, height, projectionMode, sharedProjection);
          x = projected.x;
          y = projected.y;
          anchorLabel = label;
        }
      }

      return {
        ...person,
        x,
        y,
        anchorLabel,
        isMappable,
        degree: 0,
        radius: 6,
      };
    });

  if (layoutMode === 'geographic') {
    people = people.filter((person) => person.isMappable);
  }

  let personById = new Map(people.map((p) => [p.id, p]));

  filteredEdgeRecords.forEach((edge) => {
    const source = personById.get(edge.sourceId || edge.source);
    const target = personById.get(edge.targetId || edge.target);
    if (!source || !target) return;
    source.degree += edge.count;
    target.degree += edge.count;
  });

  const radiusForPersonDegree = createAdaptiveNodeRadiusScale(
    people.map((person) => person.degree),
    5.5,
    34
  );

  people.forEach((person) => {
    person.radius = radiusForPersonDegree(person.degree);
  });

  if (layoutMode === 'force') {
    const settledPositions = buildForcePersonPositions({
      nodes: people,
      links: filteredEdgeRecords.map((edge) => ({
        source: edge.sourceId || edge.source,
        target: edge.targetId || edge.target,
        count: edge.count,
      })),
      width,
      height,
    });

    const settledById = new Map(settledPositions.map((node) => [node.id, node]));

    people = people.map((person) => {
      const settled = settledById.get(person.id);
      if (!settled) return person;
      return {
        ...person,
        x: settled.x,
        y: settled.y,
      };
    });

    personById = new Map(people.map((p) => [p.id, p]));
  }

  const edges = filteredEdgeRecords
    .map((edge) => {
      const source = personById.get(edge.sourceId || edge.source);
      const target = personById.get(edge.targetId || edge.target);
      if (!source || !target) return null;
      const directionalGlyph = edge.direction === 'directed' ? '→' : '—';
      return {
        ...edge,
        sourceLabel: source.label,
        targetLabel: target.label,
        sourceEntityId: edge.sourceId || source.entityId || '',
        targetEntityId: edge.targetId || target.entityId || '',
        sourceNodeId: source.id,
        targetNodeId: target.id,
        path: curvedPath({ x: source.x, y: source.y }, { x: target.x, y: target.y }, layoutMode === 'geographic' ? 0.12 : 0.22),
        width: computePersonEdgeWidth(edge.count),
        letterMetadata: edge.rows,
        samplePairs: [`${edge.source} ${directionalGlyph} ${edge.target}`],
        sources: [edge.source],
        targets: [edge.target],
        dates: edge.dates || [],
      };
    })
    .filter(Boolean);

  return { nodes: people, edges };
}

function normalizeFilterTerm(value) {
  return String(value ?? '').trim().toLowerCase();
}

function matchesFilterTerm(values, filterTerm) {
  const q = normalizeFilterTerm(filterTerm);
  if (!q) return true;

  return values
    .filter((value) => value !== null && value !== undefined)
    .some((value) => String(value).toLowerCase().includes(q));
}

function summarizeStructuredCriterionForExport(criterion = {}) {
  const fieldLabels = {
    any: 'Any record text',
    person: 'Person / entity',
    place: 'Place',
    routePlace: 'Route place',
    routePeople: 'Entity relationship',
    entityPair: 'Connected entity pair',
    date: 'Date',
    metadataValue: 'Evidence value',
    metadataFieldPresent: 'Evidence field is present',
    capability: 'Capability',
  };
  const modeLabels = {
    contains: 'contains',
    exact: 'exactly matches',
    startsWith: 'starts with',
    isEmpty: 'is empty',
    isNotEmpty: 'is not empty',
  };
  const operatorLabels = { must: 'Required', should: 'Any-of', exclude: 'Excluded' };
  const field = criterion.field || 'any';
  const operator = operatorLabels[criterion.operator] || 'AND';

  if (field === 'entityPair') {
    const first = String(criterion.firstValue || '').trim();
    const second = String(criterion.secondValue || '').trim();
    return [operator, fieldLabels.entityPair, first && second ? `${first} + ${second}` : first || second].filter(Boolean).join(' ');
  }


  const fieldLabel = fieldLabels[field] || field;
  const metadataField = field === 'metadataValue' ? String(criterion.metadataField || '').trim() : '';
  const modeLabel = modeLabels[criterion.mode] || criterion.mode || 'contains';
  const value = String(criterion.value || '').trim();
  const scopedFieldLabel = metadataField ? `${fieldLabel} (${metadataField})` : fieldLabel;
  const primarySummary = [operator, scopedFieldLabel, modeLabel, value].filter(Boolean).join(' ');
  const countCondition = criterion?.countCondition;
  if (!countCondition) return primarySummary;

  const parsedThreshold = Number.parseInt(String(countCondition.threshold ?? '').trim(), 10);
  const threshold = Number.isFinite(parsedThreshold) ? Math.max(1, parsedThreshold) : 2;
  const anchorLabel = field === 'person'
    ? 'this person'
    : field === 'place'
      ? 'this place'
      : countCondition.anchor === 'placesInRecord'
        ? 'places in these records'
        : 'people in these records';
  const metricLabel = {
    connectedEntities: 'connected entities',
    connectedPlaces: 'connected places',
    records: 'records',
  }[countCondition.metric] || 'records';
  return `${primarySummary}; ${anchorLabel} has at least ${threshold} ${metricLabel}`;
}

function filterRowsBySearchAndEntity(rows, {
  searchQuery = '',
  personQuery = '',
  placeQuery = '',
  routePlaceQuery = '',
  routePeopleQuery = '',
    capabilityFilters = [],
    structuredCriteria = [],
    countRows = rows,
} = {}) {
  const q = normalizeFilterTerm(searchQuery);
  const personQ = normalizeFilterTerm(personQuery);
  const placeQ = normalizeFilterTerm(placeQuery);
  const routePlaceQ = normalizeFilterTerm(routePlaceQuery);
  const routePeopleQ = normalizeFilterTerm(routePeopleQuery);
  const activeCapabilityFilters = Array.isArray(capabilityFilters) ? capabilityFilters.filter(Boolean) : [];
  const activeStructuredCriteria = Array.isArray(structuredCriteria) ? structuredCriteria : [];
  const structuredCountContext = activeStructuredCriteria.some((criterion) => Boolean(criterion?.countCondition))
    ? buildStructuredCountContext(countRows)
    : null;

  if (!q && !personQ && !placeQ && !routePlaceQ && !routePeopleQ && !activeCapabilityFilters.length && !activeStructuredCriteria.length) {
    return rows;
  }

  const baseRows = rows.filter((row) => {
    const placeRouteLabel = [row.sourceLoc, row.targetLoc].filter(Boolean).join(' → ');
    const mappedPlaceValues = buildPeridotRecordStructure(row).places
      .map((entry) => entry.value)
      .filter(Boolean);
    const networkParticipants = getPeridotRowEntityParticipants(row);
    const networkRelationshipLabels = getPeridotRowEntityRelationshipLabels(row);
    const placeRouteSearchText = [
      placeRouteLabel,
      [row.sourceLoc, row.targetLoc].filter(Boolean).join(' to '),
      row.sourceLoc,
      row.targetLoc,
    ];
    const peopleRouteSearchText = [
      ...networkRelationshipLabels,
      ...networkRelationshipLabels.map((label) => label.replace(/→|—/g, ' to ')),
      ...networkParticipants,
    ];

    if (activeStructuredCriteria.length && !rowMatchesStructuredCriteria(row, activeStructuredCriteria, { countContext: structuredCountContext })) {
      return false;
    }

    if (activeCapabilityFilters.length && !activeCapabilityFilters.every((filterId) => rowMatchesSearchCapabilityFilter(row, filterId))) {
      return false;
    }

    if (personQ && !matchesFilterTerm(networkParticipants, personQ)) {
      return false;
    }

    if (placeQ && !matchesFilterTerm(mappedPlaceValues, placeQ)) {
      return false;
    }

    if (routePlaceQ && !matchesFilterTerm(placeRouteSearchText, routePlaceQ)) {
      return false;
    }

    if (routePeopleQ && !matchesFilterTerm(peopleRouteSearchText, routePeopleQ)) {
      return false;
    }

    if (!q) {
      return true;
    }

    return rowMatchesSearchText(row, q);
  });

  return baseRows;
}


function buildSearchFilterSuggestions(rows) {
  const people = new Set();
  const places = new Set();
  const placeRoutes = new Set();
  const peopleRoutes = new Set();

  rows.forEach((row) => {
    getPeridotRowEntityParticipants(row).forEach((value) => {
      const label = asText(value);
      if (label) people.add(label);
    });

    buildPeridotRecordStructure(row).places.forEach((entry) => {
      const label = asText(entry?.value);
      if (label) places.add(label);
    });

    const sourcePlace = asText(row.sourceLoc);
    const targetPlace = asText(row.targetLoc);
    if (sourcePlace && targetPlace) {
      placeRoutes.add(`${sourcePlace} → ${targetPlace}`);
    }

    getPeridotRowEntityRelationshipLabels(row).forEach((label) => {
      if (label) peopleRoutes.add(label);
    });
  });

  return {
    people: Array.from(people).sort((a, b) => a.localeCompare(b)),
    places: Array.from(places).sort((a, b) => a.localeCompare(b)),
    placeRoutes: Array.from(placeRoutes).sort((a, b) => a.localeCompare(b)),
    peopleRoutes: Array.from(peopleRoutes).sort((a, b) => a.localeCompare(b)),
  };
}


function readFileText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsText(file);
  });
}


// -----------------------------
// Theme system
// -----------------------------
// Major interface and map style defaults are now sourced from the semantic
// palette system. Keeping these aliases preserves existing App.jsx behavior
// while making palette/image-import edits flow through `peridotTheme.js`.
const THEME_DEFAULTS = PERIDOT_APP_THEME_DEFAULTS;
const MAP_STYLE_PRESETS = PERIDOT_MAP_STYLE_PRESETS;

// ============================================================
// SHARED STYLE HELPERS + SMALL UI BUILDING BLOCKS
// ============================================================
// These functions do not hold core project data logic.
// They exist to keep repeated styling and small reusable UI pieces in
// one place so the large app component below stays more readable.
//
// Small inspector row component used throughout the right-hand panel.
function museumShellClassName() {
  return 'h-screen w-full bg-[var(--shell-bg)] text-[var(--text-main)]';
}

function sidebarSurfaceClassName() {
  return 'relative overflow-visible border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] backdrop-blur-sm transition-all duration-300';
}


function floatingCardClassName() {
  return 'rounded-2xl border border-[var(--floating-border)] bg-[var(--floating-bg)] text-[var(--text-main)] shadow-[0_18px_40px_var(--peridot-role-card-shadow)] backdrop-blur';
}

function panelHeadingClassName() {
  return 'text-[32px] font-bold leading-tight tracking-[-0.02em] text-[var(--heading-text)]';
}


function serifHeadingClassName() {
  return '[font-family:Georgia,"Palatino_Linotype","Book_Antiqua",Palatino,serif] tracking-[-0.02em] text-[var(--heading-text)]';
}


// Reusable summary/diagnostic stat tile.
// Use this whenever a section needs the same small card pattern:
// muted label on top, large value below.

// Reusable linked-record card used in both node and edge inspector views.
// Internal component names still use linked-letter terminology for compatibility
// with the current Inspector path; user-facing labels should say linked records.
// This keeps the record summary, expandable long-text sections, and metadata
// display consistent no matter how the user reached the inspector.
function normalizeLinkedLetterCustomInspectorFields(letter) {
  const fields = Array.isArray(letter?.customInspectorFields) ? letter.customInspectorFields : [];

  return fields
    .map((field) => {
      const label = String(field?.label || field?.sourceColumn || field?.key || '').trim();
      const value = field?.value ?? '';
      const displayValue = String(value ?? '').trim();

      return {
        label,
        value: displayValue,
      };
    })
    .filter((field) => field.label && field.value);
}

function getLinkedLetterUniqueId(letter, fallbackIndex = 0) {
  const originalRow = letter?.originalTemplateRow || {};
  const uploadedRow = letter?.originalUploadedRow || {};
  const sheetRows = uploadedRow?.sheetRows || {};
  const firstSheetRow = Object.values(sheetRows)[0] || {};

  const candidates = [
    letter?.Letter_ID,
    letter?.letterId,
    letter?.letterID,
    letter?.recordId,
    letter?.id,
    originalRow?.Letter_ID,
    originalRow?.['Letter ID'],
    originalRow?.letter_id,
    originalRow?.ID,
    originalRow?.id,
    uploadedRow?.Letter_ID,
    uploadedRow?.['Letter ID'],
    uploadedRow?.letter_id,
    uploadedRow?.primaryId,
    firstSheetRow?.Letter_ID,
    firstSheetRow?.['Letter ID'],
    firstSheetRow?.letter_id,
    firstSheetRow?.ID,
    firstSheetRow?.id,
  ];

  const found = candidates.map((value) => String(value ?? '').trim()).find(Boolean);
  return found || `Record ${fallbackIndex + 1}`;
}

function DetailFieldList({ rows }) {
  const visibleRows = rows.filter((row) => {
    const value = row?.value;
    return value !== null && value !== undefined && String(value).trim() !== '';
  });

  if (!visibleRows.length) return null;

  return (
    <div className="divide-y divide-[var(--section-border)]/70 rounded-xl border border-[var(--section-border)]/70 bg-[var(--section-bg)]/70 px-3">
      {visibleRows.map((row) => {
        const isLinkedValue = typeof row.onClick === 'function';

        return (
          <div key={row.label} className="py-2 first:pt-2 last:pb-2">
            <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--detail-label-text)]">
              {row.label}
            </div>
            {isLinkedValue ? (
              <button
                type="button"
                onClick={row.onClick}
                className="mt-1 inline-flex max-w-full rounded-lg border border-[var(--button-border)] bg-[var(--button-bg)] px-2.5 py-1.5 text-left text-sm font-medium text-[var(--button-text)] transition hover:border-[var(--button-hover-border)] hover:bg-[var(--button-hover-bg)] hover:text-[var(--button-hover-text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/35"
              >
                <span className="break-words">{row.value}</span>
              </button>
            ) : (
              <div className="mt-0.5 break-words text-sm text-[var(--panel-card-text)]">
                {row.value}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function CustomInspectorFieldsBlock({ fields }) {
  if (!fields?.length) return null;

  return (
    <div className="mt-3 rounded-lg border border-[var(--section-border)]/70 bg-[var(--section-bg)]/70 p-3">
      <div className="font-semibold uppercase tracking-[0.14em] text-[11px] text-[var(--panel-card-muted-text)]">
        User-selected fields
      </div>
      <div className="mt-2 divide-y divide-[var(--section-border)]/70">
        {fields.map((field, index) => (
          <div key={`${field.label}:${index}`} className="py-1.5 first:pt-0 last:pb-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--detail-label-text)]">
              {field.label}
            </div>
            <div className="mt-0.5 break-words text-sm text-[var(--panel-card-text)]">
              {field.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function getLinkedRecordDateLabel(letter) {
  return getRowPrimaryTemporalDisplay(letter) || 'undated';
}

function getLinkedRecordSortKey(letter, fallbackIndex = 0) {
  const canonicalSortKey = getRowTemporalSortKey(letter);
  if (Number.isFinite(canonicalSortKey)) return canonicalSortKey;
  return Number.MAX_SAFE_INTEGER - 100000 + fallbackIndex;
}

function sortLinkedRecordsChronologically(records = []) {
  return records
    .map((letter, index) => ({ letter, index, sortKey: getLinkedRecordSortKey(letter, index) }))
    .sort((a, b) => {
      if (a.sortKey !== b.sortKey) return a.sortKey - b.sortKey;
      const aLabel = getLinkedRecordEntityLabel(a.letter);
      const bLabel = getLinkedRecordEntityLabel(b.letter);
      return aLabel.localeCompare(bLabel) || a.index - b.index;
    })
    .map((item) => item.letter);
}

function getLinkedRecordEntityLabel(letter) {
  const structure = buildPeridotRecordStructure(letter || {});
  const values = structure.participants
    .map((entry) => entry.label ? `${entry.label}: ${entry.value}` : entry.value)
    .filter(Boolean);
  return values.join(' · ') || letter?.entity || letter?.person || letter?.personName || letter?.name || letter?.label || 'No entity recorded';
}

function getLinkedRecordLocationLabel(letter) {
  const structure = buildPeridotRecordStructure(letter || {});
  const values = structure.places
    .map((entry) => entry.label ? `${entry.label}: ${entry.value}` : entry.value)
    .filter(Boolean);
  return values.join(' · ') || 'No place recorded';
}

function getLinkedRecordRelationshipLabel(letter) {
  const structure = buildPeridotRecordStructure(letter || {});
  return structure.relationships
    .map((entry) => `${entry.label}: ${entry.value}`)
    .filter(Boolean)
    .join(' · ');
}

function normalizeLinkedRecordTableEvidenceFields(letter) {
  const generalized = Array.isArray(letter?.generalizedObservation?.evidenceFields)
    ? letter.generalizedObservation.evidenceFields
    : [];
  const combined = [
    ...generalized.map((field) => ({
      label: String(field?.label || field?.sourceColumn || '').trim(),
      value: String(field?.value ?? '').trim(),
    })),
    ...normalizeLinkedLetterCustomInspectorFields(letter),
  ].filter((field) => field.label && field.value);

  const seen = new Set();
  return combined.filter((field) => {
    const key = field.label.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function getLinkedRecordCustomFieldValue(letter, label) {
  const normalizedLabel = String(label || '').trim().toLowerCase();
  if (!normalizedLabel) return '';

  return normalizeLinkedRecordTableEvidenceFields(letter)
    .find((field) => String(field.label || '').trim().toLowerCase() === normalizedLabel)
    ?.value || '';
}

function getLinkedRecordColumnValue(letter, columnKey, fallbackIndex = 0) {
  if (columnKey === 'date') return getLinkedRecordDateLabel(letter);
  if (columnKey === 'entities') return getLinkedRecordEntityLabel(letter);
  if (columnKey === 'places') return getLinkedRecordLocationLabel(letter);
  if (columnKey === 'relationships') return getLinkedRecordRelationshipLabel(letter);
  if (columnKey.startsWith('custom:')) return getLinkedRecordCustomFieldValue(letter, columnKey.slice('custom:'.length));
  if (columnKey === 'record') return getLinkedLetterUniqueId(letter, fallbackIndex);
  return '';
}

function buildConnectedRecordColumns(records = []) {
  const customLabels = [];
  const seen = new Set();

  records.forEach((letter) => {
    normalizeLinkedRecordTableEvidenceFields(letter).forEach((field) => {
      const label = String(field.label || '').trim();
      const key = label.toLowerCase();
      if (!label || seen.has(key)) return;
      seen.add(key);
      customLabels.push(label);
    });
  });

  return [
    { key: 'date', label: 'Date / period', className: 'min-w-[8rem] w-[9rem]' },
    { key: 'entities', label: 'People / entities', className: 'min-w-[18rem]' },
    { key: 'places', label: 'Places', className: 'min-w-[14rem]' },
    { key: 'relationships', label: 'Relationships', className: 'min-w-[18rem]' },
    ...customLabels.map((label) => ({
      key: `custom:${label}`,
      label,
      className: 'min-w-[11rem]',
    })),
  ];
}

function getConnectedRecordSortValue(letter, columnKey, fallbackIndex = 0) {
  if (columnKey === 'date') return getLinkedRecordSortKey(letter, fallbackIndex);
  return getLinkedRecordColumnValue(letter, columnKey, fallbackIndex).toLowerCase();
}

function getConnectedRecordPaginationItems(currentPage, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);

  const pages = new Set([1, totalPages, currentPage, currentPage - 1, currentPage + 1]);
  if (currentPage <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }
  if (currentPage >= totalPages - 2) {
    pages.add(totalPages - 1);
    pages.add(totalPages - 2);
    pages.add(totalPages - 3);
  }

  const sortedPages = Array.from(pages)
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((a, b) => a - b);

  return sortedPages.reduce((items, page, index) => {
    if (index > 0 && page - sortedPages[index - 1] > 1) items.push('ellipsis');
    items.push(page);
    return items;
  }, []);
}

function LinkedLetterListItem({ letter, index, onOpenLetter }) {
  const uniqueId = getLinkedLetterUniqueId(letter, index);
  const entityLabel = getLinkedRecordEntityLabel(letter);
  const dateLabel = getLinkedRecordDateLabel(letter);
  const placeLabel = getLinkedRecordLocationLabel(letter);

  return (
    <button
      type="button"
      onClick={() => onOpenLetter(letter, index)}
      className="w-full rounded-lg border border-[var(--button-border)] bg-[var(--button-bg)] px-3 py-2 text-left text-sm text-[var(--button-text)] transition hover:border-[var(--button-hover-border)] hover:bg-[var(--button-hover-bg)] hover:text-[var(--button-hover-text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/35"
    >
      <div className="grid grid-cols-[minmax(5.8rem,0.24fr)_minmax(0,1fr)] gap-3">
        <div className="shrink-0 text-xs font-bold tabular-nums text-[var(--button-text)]">
          {dateLabel}
        </div>
        <div className="min-w-0">
          <div className="truncate font-medium text-[var(--button-text)]">
            {entityLabel}
          </div>
          <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[var(--button-text)]/80">
            <span className="truncate">{placeLabel}</span>
            <span className="truncate">Record: {uniqueId}</span>
          </div>
        </div>
      </div>
    </button>
  );
}

function LinkedLetterDetailPage({ letter, index, onBack, onOpenPersonDetail, onOpenPlaceDetail }) {
  const uniqueId = getLinkedLetterUniqueId(letter, index);
  return <PeridotRecordDossier
    key={uniqueId}
    row={letter}
    recordId={uniqueId}
    onBack={onBack}
    onOpenPersonDetail={onOpenPersonDetail}
    onOpenPlaceDetail={onOpenPlaceDetail}
  />;
}

function LinkedLetterCard({
  letter,
  index,
  onOpenLetter,
}) {
  return <LinkedLetterListItem letter={letter} index={index} onOpenLetter={onOpenLetter} />;
}

// Shared expand/collapse wrapper used throughout the side panels.
// This keeps section behavior consistent and makes future editing easier:
// title, optional header content, and expandable body all live in one place.


function buttonClassName({ active = false, variant = 'secondary' } = {}) {
  const base = 'rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 focus:ring-offset-2 focus:ring-offset-[var(--shell-bg)]';
  const variants = {
    primary: 'border border-[var(--button-primary-border)] bg-[var(--button-primary-bg)] text-[var(--button-primary-text)] hover:bg-[var(--button-primary-hover)] shadow-[0_8px_18px_var(--peridot-role-card-shadow)]',
    secondary: 'border border-[var(--button-secondary-border)] bg-[var(--button-secondary-bg)] text-[var(--button-secondary-text)] hover:bg-[var(--button-secondary-hover)]',
    ghost: 'bg-transparent text-[var(--muted-text)] hover:bg-[var(--ghost-hover)] hover:text-[var(--text-main)]',
  };

  if (active) {
    return `${base} border border-[var(--button-primary-active-border)] bg-[var(--button-primary-active-bg)] text-[var(--button-primary-text)] shadow-[0_10px_22px_var(--peridot-role-card-shadow)] hover:bg-[var(--button-primary-active-hover)]`;
  }
  return `${base} ${variants[variant] || variants.secondary}`;
}


// Sidebar toggle behavior:
// - when collapsed, Controls shows a cog and Inspector shows a hamburger/menu icon
// - when open, both become dark blue circular close buttons
function SidebarToggle({ side, open, onToggle }) {
  const left = side === 'left';
  const panelName = left ? 'Controls' : 'Inspector';

  const closedIcon = left ? (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="currentColor">
      <path d="M12 2.4c-.7 0-1.4.1-2 .3l-.7 2.2c-.5.2-1 .4-1.5.7l-2.1-.9c-1 .6-1.8 1.4-2.4 2.4l.9 2.1c-.3.5-.5 1-.7 1.5l-2.2.7c-.2.7-.3 1.3-.3 2s.1 1.4.3 2l2.2.7c.2.5.4 1 .7 1.5l-.9 2.1c.6 1 1.4 1.8 2.4 2.4l2.1-.9c.5.3 1 .5 1.5.7l.7 2.2c.7.2 1.3.3 2 .3s1.4-.1 2-.3l.7-2.2c.5-.2 1-.4 1.5-.7l2.1.9c1-.6 1.8-1.4 2.4-2.4l-.9-2.1c.3-.5.5-1 .7-1.5l2.2-.7c.2-.7.3-1.3.3-2s-.1-1.4-.3-2l-2.2-.7c-.2-.5-.4-1-.7-1.5l.9-2.1c-.6-1-1.4-1.8-2.4-2.4l-2.1.9c-.5-.3-1-.5-1.5-.7l-.7-2.2c-.6-.2-1.3-.3-2-.3Zm0 5.4a4.2 4.2 0 1 1 0 8.4a4.2 4.2 0 0 1 0-8.4Z" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 7h15" />
      <path d="M4.5 12h15" />
      <path d="M4.5 17h15" />
    </svg>
  );

  const openIcon = (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );

  return (
    <button
      type="button"
      onClick={onToggle}
      className={[
        'absolute top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full border shadow-[0_8px_20px_var(--peridot-role-card-shadow)] transition-all duration-150 hover:shadow-[0_12px_24px_var(--peridot-role-card-shadow)]',
        left ? 'right-3' : 'left-3',
        open
          ? 'border-[var(--button-primary-border)] bg-[var(--button-primary-bg)] text-[var(--button-primary-text)] hover:bg-[var(--button-primary-hover)]'
          : 'border-[var(--toggle-border)] bg-[var(--toggle-bg-open)] text-[var(--toggle-text)] hover:bg-[var(--utility-panel-bg)] hover:text-[var(--toggle-text-hover)]',
      ].join(' ')}
      aria-label={open ? `Collapse ${side} panel` : `Expand ${side} panel`}
      title={open ? `Hide ${panelName}` : `Show ${panelName}`}
    >
      <span className="sr-only">{open ? `Hide ${panelName}` : `Show ${panelName}`}</span>
      {open ? openIcon : closedIcon}
    </button>
  );
}

// Selection helpers.
// These centralize the logic that converts a lightweight remembered
// selection ({ kind, id }) into the full inspector-ready object.
// Keeping this outside the main app component reduces the risk of
// selection bugs when filtering, relayout, or clustering changes.
// Timeline and export helpers.
// These move date-window math and export shaping out of the main app
// component so the top-level React state reads more clearly.


function formatRelationshipEndpointPair(edge) {
  const glyph = edge?.direction === 'directed' ? '→' : '—';
  return `${edge?.sourceLabel || 'Unknown'} ${glyph} ${edge?.targetLabel || 'Unknown'}`;
}

function buildEdgeHoverSummary(edge) {
  const parts = [];
  const relationshipLabel = String(edge?.relationshipLabel || edge?.relationshipType || '').trim();
  if (relationshipLabel) parts.push(relationshipLabel);

  const sourceAnchorLabel = String(edge?.sourceAnchorLabel || '').trim();
  const targetAnchorLabel = String(edge?.targetAnchorLabel || '').trim();
  if (sourceAnchorLabel && targetAnchorLabel) {
    const glyph = edge?.direction === 'directed' ? '→' : '—';
    parts.push(`${sourceAnchorLabel} ${glyph} ${targetAnchorLabel}`);
  }

  const occurrenceCount = Number(edge?.count || 0);
  if (occurrenceCount > 0) {
    parts.push(`${occurrenceCount} ${occurrenceCount === 1 ? 'occurrence' : 'occurrences'}`);
  }

  return parts.join(' · ');
}

function buildNodeHoverTitle(node, viewMode) {
  if (node?.isCluster) {
    const topLabel = String(node?.topLabel || '').trim();
    if (topLabel) {
      const remainder = Math.max(0, Number(node?.clusterSize || 0) - 1);
      return remainder > 0 ? `${topLabel} +${remainder}` : topLabel;
    }
    return viewMode === 'geographic' ? 'Node cluster' : 'Entity cluster';
  }

  const entityLabel = String(node?.entityLabel || '').trim();
  const placeLabel = String(node?.placeLabel || node?.anchorLabel || '').trim();
  if (entityLabel && placeLabel && entityLabel !== placeLabel) {
    return `${entityLabel} · ${placeLabel}`;
  }
  if (entityLabel) return entityLabel;
  if (placeLabel) return placeLabel;

  const visibleLabel = String(node?.label || '').trim();
  if (visibleLabel) return visibleLabel;
  return viewMode === 'geographic' ? 'Geographic node' : 'Mapped entity';
}

function buildNodeHoverSummary(node, viewMode) {
  if (node.isCluster) {
    const singularLabel = viewMode === 'geographic' ? 'node' : 'entity';
    const pluralLabel = viewMode === 'geographic' ? 'nodes' : 'entities';
    return `${node.clusterSize} ${node.clusterSize === 1 ? singularLabel : pluralLabel}`;
  }

  const parts = [];
  const placeLabel = String(node?.placeLabel || node?.anchorLabel || '').trim();
  const visibleLabel = String(node?.label || '').trim();
  if (viewMode === 'geographic' && placeLabel && !visibleLabel.includes(placeLabel)) {
    parts.push(`Location: ${placeLabel}`);
  }

  const anchorRoles = Array.from(new Set((node?.anchorRoles || []).map((role) => String(role || '').trim()).filter(Boolean)));
  if (anchorRoles.length) {
    parts.push(`${anchorRoles.length === 1 ? 'Role' : 'Roles'}: ${anchorRoles.join(', ')}`);
  }

  if (node?.isMostFrequentPlace) {
    const occurrenceCount = Number(node?.anchorOccurrenceCount || 0);
    parts.push(occurrenceCount > 0
      ? `Most frequent mapped place · ${occurrenceCount} ${occurrenceCount === 1 ? 'occurrence' : 'occurrences'}`
      : 'Most frequent mapped place');
  }

  const relationshipOccurrences = Number(node?.degree || 0);
  if (relationshipOccurrences > 0) {
    parts.push(`${relationshipOccurrences} relationship ${relationshipOccurrences === 1 ? 'occurrence' : 'occurrences'}`);
  }

  return parts.join(' · ') || (viewMode === 'geographic' ? 'Mapped geographic node' : 'Mapped entity');
}

function buildHoverCardState(title, subtitle, point) {
  return {
    title,
    subtitle,
    x: point?.x ?? 24,
    y: point?.y ?? 24,
    clientX: point?.clientX ?? 0,
    clientY: point?.clientY ?? 0,
  };
}

function getLinkEndpointId(endpoint) {
  if (endpoint && typeof endpoint === 'object') {
    return String(endpoint.id ?? endpoint.label ?? '').trim();
  }

  return String(endpoint ?? '').trim();
}

function getNodeNetworkWeight(node) {
  const candidates = [
    node?.degree,
    node?.count,
    node?.weight,
    node?.recordCount,
    node?.radius,
  ];

  const numericValues = candidates
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value > 0);

  return numericValues.length ? Math.max(...numericValues) : 1;
}

function averageWeightedNodePosition(weightedNodes, fallbackNode) {
  if (!weightedNodes.length) {
    return {
      x: fallbackNode?.x ?? 0,
      y: fallbackNode?.y ?? 0,
    };
  }

  const totals = weightedNodes.reduce(
    (acc, item) => {
      const x = Number(item.node?.x);
      const y = Number(item.node?.y);
      const weight = Number.isFinite(item.weight) && item.weight > 0 ? item.weight : 1;

      if (!Number.isFinite(x) || !Number.isFinite(y)) return acc;

      return {
        x: acc.x + x * weight,
        y: acc.y + y * weight,
        weight: acc.weight + weight,
      };
    },
    { x: 0, y: 0, weight: 0 },
  );

  if (!totals.weight) {
    return {
      x: fallbackNode?.x ?? 0,
      y: fallbackNode?.y ?? 0,
    };
  }

  return {
    x: totals.x / totals.weight,
    y: totals.y / totals.weight,
  };
}

function buildDenseForceNetworkView(nodes = [], edges = [], width, height, clampScale) {
  if (!nodes.length || !width || !height) {
    return buildDefaultMapView(nodes, width, height, clampScale);
  }

  const positionedNodes = nodes.filter((node) => Number.isFinite(node?.x) && Number.isFinite(node?.y));
  if (!positionedNodes.length) {
    return buildDefaultMapView(nodes, width, height, clampScale);
  }

  const nodesById = new Map(positionedNodes.map((node) => [String(node.id), node]));
  const adjacency = new Map(positionedNodes.map((node) => [String(node.id), []]));

  edges.forEach((edge) => {
    const sourceId = getLinkEndpointId(edge?.source);
    const targetId = getLinkEndpointId(edge?.target);
    const source = nodesById.get(sourceId);
    const target = nodesById.get(targetId);

    if (!source || !target) return;

    const linkWeight = Math.max(1, Number(edge?.count) || Number(edge?.weight) || 1);
    adjacency.get(sourceId)?.push({ node: target, weight: linkWeight });
    adjacency.get(targetId)?.push({ node: source, weight: linkWeight });
  });

  const rankedNodes = positionedNodes
    .map((node) => {
      const nodeId = String(node.id);
      const nodeWeight = getNodeNetworkWeight(node);
      const neighbors = adjacency.get(nodeId) || [];
      const neighborScore = neighbors.reduce((sum, neighbor) => {
        return sum + neighbor.weight + getNodeNetworkWeight(neighbor.node) * 0.35;
      }, 0);

      return {
        node,
        score: nodeWeight * 1.8 + neighborScore + neighbors.length * 4,
      };
    })
    .sort((a, b) => b.score - a.score || String(a.node.label || a.node.id).localeCompare(String(b.node.label || b.node.id)));

  const anchorNode = rankedNodes[0]?.node || positionedNodes[0];
  const anchorId = String(anchorNode.id);
  const immediateNeighbors = [...(adjacency.get(anchorId) || [])]
    .sort((a, b) => {
      const aScore = a.weight + getNodeNetworkWeight(a.node);
      const bScore = b.weight + getNodeNetworkWeight(b.node);
      return bScore - aScore;
    })
    .slice(0, 14)
    .map((item) => item.node);

  const focusNodesById = new Map();
  [anchorNode, ...immediateNeighbors].forEach((node) => {
    if (node) focusNodesById.set(String(node.id), node);
  });

  rankedNodes.slice(0, 8).forEach(({ node }) => {
    if (focusNodesById.size < 9 && node) focusNodesById.set(String(node.id), node);
  });

  const focusNodes = Array.from(focusNodesById.values());
  const focusBounds = focusNodes.reduce(
    (bounds, node) => ({
      minX: Math.min(bounds.minX, node.x),
      maxX: Math.max(bounds.maxX, node.x),
      minY: Math.min(bounds.minY, node.y),
      maxY: Math.max(bounds.maxY, node.y),
    }),
    { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
  );

  const boundsAreUsable = Number.isFinite(focusBounds.minX)
    && Number.isFinite(focusBounds.maxX)
    && Number.isFinite(focusBounds.minY)
    && Number.isFinite(focusBounds.maxY);

  const fullView = buildDefaultMapView(nodes, width, height, clampScale);
  const clusterSpanX = boundsAreUsable ? Math.max(1, focusBounds.maxX - focusBounds.minX) : width;
  const clusterSpanY = boundsAreUsable ? Math.max(1, focusBounds.maxY - focusBounds.minY) : height;
  const horizontalPadding = Math.max(120, width * 0.18);
  const verticalPadding = Math.max(96, height * 0.18);
  const candidateScale = Math.min(
    (width - horizontalPadding * 2) / clusterSpanX,
    (height - verticalPadding * 2) / clusterSpanY,
  );
  const fullScale = Number.isFinite(fullView.scale) && fullView.scale > 0 ? fullView.scale : 1;
  const scale = clampScale(Math.max(fullScale, Math.min(2.15, Math.max(0.9, candidateScale))));

  const weightedFocusNodes = [
    { node: anchorNode, weight: getNodeNetworkWeight(anchorNode) * 2.75 },
    ...immediateNeighbors.map((node) => ({ node, weight: getNodeNetworkWeight(node) })),
  ];
  const focusCenter = averageWeightedNodePosition(weightedFocusNodes, anchorNode);

  return {
    scale,
    tx: width / 2 - focusCenter.x * scale,
    ty: height / 2 - focusCenter.y * scale,
  };
}

function buildMapStageProps(args) {
  return {
    mapViewportRef: args.mapViewportRef,
    mapViewportSize: args.mapViewportSize,
    graph: args.graph,
    hoveredEdgeId: args.hoveredEdgeId,
    hoveredNodeId: args.hoveredNodeId,
    handleEdgeEnter: args.handleEdgeEnter,
    handleEdgeLeave: args.handleEdgeLeave,
    handleEdgeClick: args.handleEdgeClick,
    handleNodeHover: args.handleNodeHover,
    handleNodeLeave: args.handleNodeLeave,
    handleNodeClick: args.handleNodeClick,
    showLabels: args.showLabels,
    activeAnimationEdgeIds: args.activeAnimationEdgeIds,
    activeAnimationNodeIds: args.activeAnimationNodeIds,
    viewMode: args.viewMode,
    personLayoutMode: args.personLayoutMode,
    handleBlankMapClick: args.handleBlankMapClick,
    selectedProps: args.selectedProps,
    zoomTuning: args.zoomTuning,
    viewResetKey: args.viewResetKey,
    viewStateRef: args.viewStateRef,
    initialFocusStrategy: args.initialFocusStrategy,
    initialFitReady: args.initialFitReady,
    projectionMode: args.projectionMode,
    cartoStyle: args.cartoStyle,
    hoverCard: args.hoverCard,
    networkFollowActive: args.networkFollowActive,
    networkFollowEnabled: args.networkFollowEnabled,
    onSuspendNetworkFollow: args.onSuspendNetworkFollow,
  };
}

// CONTROL PANEL PROP STAGING AREA
// This function is the main bundling boundary for the left control panel.
// Why it matters:
// - It gathers top-level app state and setters into grouped prop buckets.
// - The LeftControlPanel subtree depends on this shape staying consistent.
// - Extraction attempts tend to fail when a child component expects a value
//   that was available in App.jsx scope but was not forwarded through here.
// Maintenance rule: when moving anything out of App.jsx, audit this function
// first and treat it as the authoritative contract for the control panel.
function buildLeftControlPanelProps(args) {
  return {
    sidebarState: {
      showLeftSidebar: args.showLeftSidebar,
      showRightSidebar: args.showRightSidebar,
      setShowLeftSidebar: args.setShowLeftSidebar,
      setShowRightSidebar: args.setShowRightSidebar,
      showDataInputsPanel: args.showDataInputsPanel,
      setShowDataInputsPanel: args.setShowDataInputsPanel,
      showVisualizationTypePanel: args.showVisualizationTypePanel,
      setShowVisualizationTypePanel: args.setShowVisualizationTypePanel,
      showDisplayControlsPanel: args.showDisplayControlsPanel,
      setShowDisplayControlsPanel: args.setShowDisplayControlsPanel,
      showTimelinePanel: args.showTimelinePanel,
      setShowTimelinePanel: args.setShowTimelinePanel,
      showExportPanel: args.showExportPanel,
      setShowExportPanel: args.setShowExportPanel,
      showSummaryPanel: args.showSummaryPanel,
      setShowSummaryPanel: args.setShowSummaryPanel,
      showThemePanel: args.showThemePanel,
      setShowThemePanel: args.setShowThemePanel,
    },
    dataInputState: {
      peridotFileLabel: args.peridotFileLabel,
      peridotValidationSummary: args.peridotValidationSummary,
      isPeridotValidationModalOpen: args.isPeridotValidationModalOpen,
      handlePeridotCsvUpload: args.handlePeridotCsvUpload,
      handleDownloadPeridotTemplate: args.handleDownloadPeridotTemplate,
      closePeridotValidationModal: args.closePeridotValidationModal,
      columnMappingStaging: args.columnMappingStaging,
      isColumnMappingModalOpen: args.isColumnMappingModalOpen,
      handleColumnMappingTableUpload: args.handleColumnMappingTableUpload,
      openColumnMappingModal: args.openColumnMappingModal,
      clearColumnMappingStaging: args.clearColumnMappingStaging,
      rowDiagnostics: args.rowDiagnostics,
    },
    displayState: {
      showLabels: args.showLabels,
      setShowLabels: args.setShowLabels,
      viewMode: args.viewMode,
      setViewMode: args.setViewMode,
      personLayoutMode: args.personLayoutMode,
      setPersonLayoutMode: args.setPersonLayoutMode,
      search: args.search,
      setSearch: args.setSearch,
      personFilter: args.personFilter,
      setPersonFilter: args.setPersonFilter,
      placeFilter: args.placeFilter,
      setPlaceFilter: args.setPlaceFilter,
      routePlaceFilter: args.routePlaceFilter,
      setRoutePlaceFilter: args.setRoutePlaceFilter,
      routePeopleFilter: args.routePeopleFilter,
      setRoutePeopleFilter: args.setRoutePeopleFilter,
      personSuggestions: args.searchFilterSuggestions?.people || [],
      placeSuggestions: args.searchFilterSuggestions?.places || [],
      routePlaceSuggestions: args.searchFilterSuggestions?.placeRoutes || [],
      routePeopleSuggestions: args.searchFilterSuggestions?.peopleRoutes || [],
    },
    timelineState: {
      timelineMode: args.timelineMode,
      setTimelineMode: args.setTimelineMode,
      currentRangeLabel: args.currentRangeLabel,
      timelineMonths: args.timelineMonths,
      rangeStart: args.rangeStart,
      setRangeStart: args.setRangeStart,
      rangeEnd: args.rangeEnd,
      setRangeEnd: args.setRangeEnd,
      currentPlaybackLabel: args.currentPlaybackLabel,
      currentPlaybackSpeedLabel: args.currentPlaybackSpeedLabel,
      playbackSpeedOptions: args.playbackSpeedOptions,
      playbackSpeed: args.playbackSpeed,
      setPlaybackSpeed: args.setPlaybackSpeed,
      isPlaying: args.isPlaying,
      setIsPlaying: args.setIsPlaying,
      playbackIndex: args.playbackIndex,
      setPlaybackIndex: args.setPlaybackIndex,
      selectedRowsForPlayback: args.selectedRowsForPlayback,
    },
    themeState: {
      applyThemePreset: args.applyThemePreset,
      resetTheme: args.resetTheme,
    },
    exportState: { handleExportSvg: args.handleExportSvg, handleExportPng: args.handleExportPng, handleExportEdgesCsv: args.handleExportEdgesCsv, handleExportNodesCsv: args.handleExportNodesCsv, graph: args.graph, exportStatus: args.exportStatus },
  };
}

function buildInspectorPanelProps(args) {
  return {
    sidebar: {
      showRightSidebar: args.showRightSidebar,
      setShowRightSidebar: args.setShowRightSidebar,
      setShowLeftSidebar: args.setShowLeftSidebar,
      showInspectorInfo: args.showInspectorInfo,
      setShowInspectorInfo: args.setShowInspectorInfo,
    },
    inspectorState: {
      selectedProps: args.selectedProps,
      selectedKind: args.selectedProps?.__kind || null,
      clearSelection: args.clearSelection,
      viewMode: args.viewMode,
      onOpenPersonDetail: args.onOpenPersonDetail,
      onOpenPlaceDetail: args.onOpenPlaceDetail,
      onOpenLetterDetail: args.onOpenLetterDetail,
      onOpenMappedConnection: args.onOpenMappedConnection,
      onSearchRelated: args.onSearchRelated,
      inspectorHistoryLength: args.inspectorHistoryLength,
      canGoBack: args.inspectorHistoryLength > 0,
      onBackInspector: args.onBackInspector,
      onCloseInspector: args.onCloseInspector,
      onExpandInspector: args.onExpandInspector,
    },
    letterState: {
      linkedLettersToShow: args.linkedLettersToShow,
      selectedLetterMetadata: args.selectedLetterMetadata,
      showAllLinkedLetters: args.showAllLinkedLetters,
      setShowAllLinkedLetters: args.setShowAllLinkedLetters,
      isLetterSectionExpanded: args.isLetterSectionExpanded,
      toggleLetterSection: args.toggleLetterSection,
    },
  };
}

// ============================================================
// MAIN MAP RENDERER
// ============================================================
// Map viewport memory uses a small composite reset key. Layout switches create
// a fresh key object even when returning to the same dataset + layout, so key
// equality must be semantic rather than object-identity based. Otherwise the
// geographic/force viewport is treated as new every time the researcher moves
// between visualization modes.
function areMapViewResetKeysEqual(left, right) {
  if (left === right) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
  return left.dataset === right.dataset && left.layout === right.layout && left.projection === right.projection;
}

// Main map renderer.
// Important sections inside this component:
// 1. viewport state
// 2. basemap and water labels
// 3. clustering and label visibility
// 4. edge rendering
// 5. node rendering
// 6. label rendering
// 7. map controls
function SvgMap({
  width,
  height,
  edges,
  nodes,
  hoveredEdgeId,
  hoveredNodeId,
  onEdgeEnter,
  onEdgeLeave,
  onEdgeClick,
  onNodeHover,
  onNodeLeave,
  onNodeClick,
  showLabels,
  activeAnimationEdgeIds,
  activeAnimationNodeIds,
  clusterSingularLabel = 'place',
  clusterPluralLabel = 'places',
  showBasemap = true,
  showGeographicBackdrop = true,
  onBlankClick,
  selectedFeature,
  zoomTuning = {},
  viewResetKey = 'default',
  viewStateRef = null,
  initialFocusStrategy = 'fit-all',
  initialFitReady = true,
  projectionMode = PERIDOT_PROJECTION_NATURAL_EARTH,
  cartoStyle = 'rastertiles/voyager',
  networkFollowActive = false,
  networkFollowEnabled = false,
  onSuspendNetworkFollow,
}) {
  // Temporary diagnostics only: collect samples in refs so instrumentation
  // does not trigger React renders on pointer movement or tile requests.
  const perfMetricsRef = useRef({ frames: [], clusterMs: 0, clusterCount: 0, nodeMs: 0, nodeCount: 0, tileHits: 0, tileMisses: 0, tileErrors: 0, tileSelectionMs: 0, tileSelectionCount: 0 });
  const svgRef = useRef(null);
  const transientViewportRef = useRef(null);
  const transientPanDeltaRef = useRef({ x: 0, y: 0 });
  const liveGeographicDragFrameRef = useRef(null);
  const liveGeographicDragCandidateRef = useRef(null);
  const lastGeographicDragCommitRef = useRef(0);
  const clearTransientPanAfterCommitRef = useRef(false);
  const transientWheelViewRef = useRef(null);
  const wheelCommitTimerRef = useRef(null);
  const rememberedInitialView = areMapViewResetKeysEqual(viewStateRef?.current?.resetKey, viewResetKey)
    ? viewStateRef.current.view
    : null;
  const [view, setView] = useState(rememberedInitialView || { scale: 1, tx: 0, ty: 0 });
  const [dragState, setDragState] = useState(null);
  const [basemapError, setBasemapError] = useState('');
  // Diagnostic isolation only. Retain the loaded dataset in every mode.
  // Inactive rendering calculations are skipped, not merely made transparent.
  // Production geographic maps always render all research layers.
  const renderCartoForDiagnostic = true;
  const renderResearchNodesForDiagnostic = true;
  const renderResearchEdgesForDiagnostic = true;
  const renderResearchLabelsForDiagnostic = true;
  const renderResearchSymbolsForDiagnostic = true;
  // Until a key is configured, request watermarked preview tiles ONLY when a
  // developer intentionally opts in. The default remains an offline-capable
  // SVG background and never sends automatic third-party map requests.
  const showDetailTiles = true; // CARTO displays watermarked preview tiles when no key is configured.
  const animationFrameRef = useRef(null);
  const followDestinationRef = useRef(null);
  const resizedFollowFrameRef = useRef(false);
  const holdActionRef = useRef(null);
  const hasInitializedViewRef = useRef(false);
  const lastViewResetKeyRef = useRef('');
  const skipViewPersistenceRef = useRef(false);
  const lastViewportSizeRef = useRef({ width: 0, height: 0 });

  // Force graph keeps its established 0.6–160 range. The geographic Web
  // Mercator map needs a zoom ceiling based on tile scale, not an SVG factor.
  const maxScale = showGeographicBackdrop && projectionMode === PERIDOT_PROJECTION_WEB_MERCATOR
    ? mercatorScaleForTileZoom(width, height, PERIDOT_TEST_MAX_TILE_ZOOM)
    : 160;
  const isForceNetwork = initialFocusStrategy === 'force-dense-cluster' && !showGeographicBackdrop;
  const networkViewportTargets = useMemo(() => isForceNetwork ? buildNetworkViewportTargets({
    nodes, edges, width, height, showLabels, maxScale,
    tuning: { ...graphAppearanceTuning(GRAPH_APPEARANCE_DEFAULTS), ...zoomTuning },
  }) : null, [isForceNetwork, nodes, edges, width, height, showLabels, maxScale, zoomTuning]);
  const minScale = showGeographicBackdrop && projectionMode === PERIDOT_PROJECTION_WEB_MERCATOR
    ? mercatorScaleForTileZoom(width, height, PERIDOT_TEST_MIN_TILE_ZOOM)
    : isForceNetwork ? Math.min(0.6, networkViewportTargets?.fit.scale ?? 0.6) : 0.6;
  const clampScale = (scale) => Math.max(minScale, Math.min(maxScale, scale));
  const tileZoom = showGeographicBackdrop && projectionMode === PERIDOT_PROJECTION_WEB_MERCATOR
    ? mercatorTileZoom(width, height, view.scale)
    : null;
  // The visible viewport moves continuously, but buffered tile selection does
  // not need to be recomputed and re-requested on every pointer event.
  // Sample tile coverage at most about five times per second while moving,
  // with one trailing update so the final resting viewport is covered.
  const [tileRequestView, setTileRequestView] = useState(view);
  const tileRequestLastUpdateRef = useRef(0);
  const tileRequestTimerRef = useRef(null);
  useEffect(() => {
    const now = performance.now();
    const elapsed = now - tileRequestLastUpdateRef.current;
    if (elapsed >= 180) {
      if (tileRequestTimerRef.current != null) clearTimeout(tileRequestTimerRef.current);
      tileRequestTimerRef.current = null;
      tileRequestLastUpdateRef.current = now;
      setTileRequestView(view);
    } else {
      if (tileRequestTimerRef.current != null) clearTimeout(tileRequestTimerRef.current);
      tileRequestTimerRef.current = setTimeout(() => {
        tileRequestTimerRef.current = null;
        tileRequestLastUpdateRef.current = performance.now();
        setTileRequestView(view);
      }, Math.max(0, 180 - elapsed));
    }
    return () => {
      if (tileRequestTimerRef.current != null) {
        clearTimeout(tileRequestTimerRef.current);
        tileRequestTimerRef.current = null;
      }
    };
  }, [view]);
  const tileRequestZoom = showGeographicBackdrop && projectionMode === PERIDOT_PROJECTION_WEB_MERCATOR
    ? mercatorTileZoom(width, height, tileRequestView.scale)
    : null;
  const detailTiles = useMemo(() => {
    const began = performance.now();
    const result = renderCartoForDiagnostic && showDetailTiles && showGeographicBackdrop && projectionMode === PERIDOT_PROJECTION_WEB_MERCATOR
      ? calculateVisibleMercatorTiles(width, height, tileRequestView, tileRequestZoom)
      : [];
    const stats = perfMetricsRef.current;
    stats.tileSelectionMs += performance.now() - began;
    stats.tileSelectionCount += 1;
    return result;
  }, [renderCartoForDiagnostic, showDetailTiles, showGeographicBackdrop, projectionMode, width, height, tileRequestView, tileRequestZoom]);
  // Retain the last complete CARTO layer as a fallback. Newly loaded tiles
  // appear above it in visible-first batches; incomplete downloads never
  // remove previously available geography.
  const [readyCartoLayer, setReadyCartoLayer] = useState(null);
  const [progressiveCartoLayer, setProgressiveCartoLayer] = useState(null);
  // Component-lifetime cache shared by successive pans, zooms and styles.
  // Entries store promises, so simultaneous requests to a URL share one load.
  // Bound the cache to avoid retaining an unlimited navigation history.
  const cartoImageCacheRef = useRef(new Map());
  const [cartoTileDiagnostics, setCartoTileDiagnostics] = useState({ status: 'idle', attemptedZ: null, requested: 0, failed: 0 });
  const cartoDiagnosticSequenceRef = useRef(0);
  useEffect(() => {
    if (!renderCartoForDiagnostic || !showDetailTiles || !showGeographicBackdrop || projectionMode !== PERIDOT_PROJECTION_WEB_MERCATOR) {
      setReadyCartoLayer(null);
      setProgressiveCartoLayer(null);
      setCartoTileDiagnostics({ status: 'disabled', attemptedZ: null, requested: 0, failed: 0 });
      return undefined;
    }
    let cancelled = false;
    const sequence = ++cartoDiagnosticSequenceRef.current;
    const cache = cartoImageCacheRef.current;
    const loadTile = (url) => {
      if (cache.has(url)) {
        perfMetricsRef.current.tileHits += 1;
        const entry = cache.get(url);
        // Refresh insertion order for bounded LRU-style eviction.
        cache.delete(url);
        cache.set(url, entry);
        return entry;
      }
      perfMetricsRef.current.tileMisses += 1;
      const promise = new Promise((resolve) => {
        const img = new window.Image();
        img.onload = () => resolve(true);
        img.onerror = () => { perfMetricsRef.current.tileErrors += 1; resolve(false); };
        img.src = url;
      });
      cache.set(url, promise);
      promise.then((success) => { if (!success && cache.get(url) === promise) cache.delete(url); });
      while (cache.size > 700) cache.delete(cache.keys().next().value);
      return promise;
    };
    const loadLayer = async () => {
      const topZoom = detailTiles[0]?.z;
      if (!Number.isFinite(topZoom)) {
        setProgressiveCartoLayer(null);
        setCartoTileDiagnostics({ status: 'no-tile-selection', attemptedZ: null, requested: 0, failed: 0 });
        return;
      }
      setProgressiveCartoLayer(null);
      setCartoTileDiagnostics({ status: 'loading', attemptedZ: topZoom, requested: detailTiles.length, failed: 0 });
      for (let z = topZoom; z >= PERIDOT_DETAIL_MIN_ZOOM; z -= 1) {
        if (cancelled) return;
        const tiles = z === topZoom ? detailTiles : calculateVisibleMercatorTiles(width, height, tileRequestView, z);
        if (!tiles.length || tiles[0].z !== z) continue;
        // Prioritize tiles intersecting the visible viewport over the 65%
        // drag buffer; within each tier, request nearest the center first.
        const ordered = tiles.map((tile) => {
          const x = tile.left * tileRequestView.scale + tileRequestView.tx;
          const y = tile.top * tileRequestView.scale + tileRequestView.ty;
          const size = tile.size * tileRequestView.scale;
          const visible = x < width && x + size > 0 && y < height && y + size > 0;
          const distance = Math.abs(x + size / 2 - width / 2) + Math.abs(y + size / 2 - height / 2);
          return { tile, visible, distance };
        }).sort((a, b) => Number(b.visible) - Number(a.visible) || a.distance - b.distance);
        const loaded = [];
        let failed = 0;
        // Small bounded batches avoid firing the entire buffered viewport's
        // requests simultaneously. Previously loaded cache entries resolve fast.
        for (let index = 0; index < ordered.length; index += 12) {
          if (cancelled) return;
          const batch = ordered.slice(index, index + 12);
          const results = await Promise.all(batch.map(({ tile }) => loadTile(PERIDOT_DETAIL_TILE_URL(cartoStyle, tile.z, tile.x, tile.y))));
          if (cancelled) return;
          results.forEach((ok, position) => {
            if (ok) loaded.push(batch[position].tile);
            else failed += 1;
          });
          setProgressiveCartoLayer({ style: cartoStyle, tiles: [...loaded] });
          setCartoTileDiagnostics({ status: index + batch.length < ordered.length ? 'loading-progressive' : failed ? 'retrying-coarser' : 'ready', attemptedZ: z, requested: tiles.length, failed, sequence });
        }
        if (!failed) {
          setReadyCartoLayer({ style: cartoStyle, tiles });
          setProgressiveCartoLayer(null);
          return;
        }
      }
      if (!cancelled) {
        setCartoTileDiagnostics((previous) => ({ ...previous, status: 'all-levels-failed' }));
      }
    };
    loadLayer();
    return () => { cancelled = true; };
  }, [cartoStyle, detailTiles, height, projectionMode, showDetailTiles, showGeographicBackdrop, tileRequestView, width]);
  const displayedCartoTiles = readyCartoLayer?.tiles || [];
  const displayedCartoStyle = readyCartoLayer?.style || cartoStyle;
  const progressiveCartoTiles = progressiveCartoLayer?.tiles || [];
  const progressiveCartoStyle = progressiveCartoLayer?.style || cartoStyle;
  const detailTilesActive = detailTiles.length > 0;
  const isWrappedMap = showGeographicBackdrop && projectionMode === PERIDOT_PROJECTION_WEB_MERCATOR;
  const worldCopies = useMemo(() => isWrappedMap ? visibleWorldCopies(width, height, view) : [0], [isWrappedMap, width, height, view]);
  const worldWidth = geographicWorldExtent(width, height);
  const renderedTileZoom = displayedCartoTiles.length ? displayedCartoTiles[0]?.z ?? null : null;
  // Use the entire SVG drawing surface. The single visible frame belongs to
  // the outer CSS plate; SVG clipping and node/label bounds share these limits.
  const frame = { x: 0, y: 0, w: width, h: height };

  const projection = useMemo(() => createWorldProjection(width, height, projectionMode), [width, height, projectionMode]);

  const defaultView = useMemo(() => {
    if (initialFocusStrategy === 'force-dense-cluster') {
      return buildDenseForceNetworkView(nodes, edges, width, height, clampScale);
    }

    const geographicEdgeEndpoints = edges.flatMap((edge) => {
      const points = [];
      if (Number.isFinite(edge.sourceX) && Number.isFinite(edge.sourceY)) {
        points.push({ x: edge.sourceX, y: edge.sourceY, radius: 0, degree: 0 });
      }
      if (Number.isFinite(edge.targetX) && Number.isFinite(edge.targetY)) {
        points.push({ x: edge.targetX, y: edge.targetY, radius: 0, degree: 0 });
      }
      return points;
    });

    return buildDefaultMapView([...nodes, ...geographicEdgeEndpoints], width, height, clampScale);
  }, [edges, initialFocusStrategy, nodes, width, height]);

  const basemapPathGenerator = useMemo(() => geoPath(projection), [projection]);

  const screenWaterLabels = useMemo(() => {
    return MAP_WATER_LABELS.map((item) => {
      const point = projectToSvg(item.lon, item.lat, width, height, projectionMode);
      return {
        ...item,
        x: point.x,
        y: point.y,
      };
    });
  }, [width, height, projectionMode]);
  const basemapFeatures = useMemo(() => {
    try {
      const collection = feature(countries50m, countries50m.objects.countries);
      const features = collection.features || [];
      return features
        .map((country, index) => {
          const matchKeys = new Set();
          [
            country.properties?.name,
            country.properties?.NAME,
            country.properties?.admin,
            country.properties?.name_long,
            country.properties?.formal_en,
            country.properties?.geounit,
            country.properties?.sovereignt,
          ].forEach((value) => {
            const normalized = normalizePoliticalKey(value);
            if (normalized) matchKeys.add(normalized);
          });

          return {
            id: country.id || country.properties?.name || index,
            d: basemapPathGenerator(country),
            geometry: country,
            matchKeys: Array.from(matchKeys),
          };
        })
        .filter((country) => country.d);
    } catch (error) {
      return [];
    }
  }, [basemapPathGenerator]);

  // The former activeCountryIds computation was never consumed by the SVG.
  // It performed geographic containment searches on every playback graph change,
  // even though CARTO is the only active geographic basemap. Do not reinstate
  // this calculation without an actual consumer.

  useEffect(() => {
    setBasemapError(basemapFeatures.length ? '' : 'Basemap unavailable');
  }, [basemapFeatures.length]);

  const resizeStageView = (camera, previous) => constrainGeographicView(resizeCenteredView(
    camera, previous, { width, height },
    showGeographicBackdrop ? createWorldProjection(previous.width, previous.height, projectionMode) : null,
    showGeographicBackdrop ? createWorldProjection(width, height, projectionMode) : null,
    clampScale,
  ));

  useEffect(() => {
    // Wait for dataset-derived chronology roles and full-range initialization
    // before taking the one-time geographic fit. Otherwise an intermediate
    // filtered graph can become the permanently remembered initial view.
    if (!initialFitReady || (!nodes.length && !edges.length) || !width || !height) return;

    const shouldRecenter =
      !hasInitializedViewRef.current ||
      !areMapViewResetKeysEqual(lastViewResetKeyRef.current, viewResetKey);

    if (!shouldRecenter) return;
    // A new dataset/layout must not inherit an in-flight playback camera.
    if (followDestinationRef.current) stopControlAnimation();

    const remembered = areMapViewResetKeysEqual(viewStateRef?.current?.resetKey, viewResetKey)
      ? viewStateRef.current.view
      : null;
    skipViewPersistenceRef.current = true;
    setView(remembered ? resizeStageView(remembered, viewStateRef.current.viewportSize || { width, height }) : defaultView);
    hasInitializedViewRef.current = true;
    lastViewResetKeyRef.current = viewResetKey;
    lastViewportSizeRef.current = { width, height };
  }, [defaultView, edges.length, initialFitReady, nodes.length, viewResetKey, viewStateRef, width, height]);

  useEffect(() => {
    if (!viewStateRef || !hasInitializedViewRef.current) return;
    if (skipViewPersistenceRef.current) {
      skipViewPersistenceRef.current = false;
      return;
    }
    viewStateRef.current = { resetKey: viewResetKey, view, viewportSize: { width, height } };
  }, [view, viewResetKey, viewStateRef]);

  useLayoutEffect(() => {
    if (!clearTransientPanAfterCommitRef.current) return;
    clearTransientPanAfterCommitRef.current = false;
    transientPanDeltaRef.current = { x: 0, y: 0 };
    if (transientViewportRef.current) {
      transientViewportRef.current.removeAttribute('transform');
    }
  }, [view]);

  useEffect(() => {
    const previous = lastViewportSizeRef.current;

    if (!width || !height) {
      lastViewportSizeRef.current = { width, height };
      return;
    }

    if (!hasInitializedViewRef.current || !previous.width || !previous.height) {
      lastViewportSizeRef.current = { width, height };
      return;
    }

    const deltaWidth = width - previous.width;
    const deltaHeight = height - previous.height;

    if (!deltaWidth && !deltaHeight) return;

    // Cancel camera animations whose destination belongs to the old viewport.
    // If following is active, immediately contain the current population in
    // the resized frame; later playback updates retain their normal easing.
    stopControlAnimation();
    const pendingWheel = transientWheelViewRef.current;
    const pendingGeographicDrag = liveGeographicDragCandidateRef.current;
    if (liveGeographicDragFrameRef.current != null) {
      cancelAnimationFrame(liveGeographicDragFrameRef.current);
      liveGeographicDragFrameRef.current = null;
    }
    liveGeographicDragCandidateRef.current = null;
    const pendingPan = dragState && !showGeographicBackdrop ? { ...transientPanDeltaRef.current } : null;
    if (dragState) {
      setDragState(null);
      clearTransientPanAfterCommitRef.current = true;
    }
    if (pendingWheel) {
      if (wheelCommitTimerRef.current != null) window.clearTimeout(wheelCommitTimerRef.current);
      wheelCommitTimerRef.current = null;
      transientWheelViewRef.current = null;
      clearTransientPanAfterCommitRef.current = true;
    }
    resizedFollowFrameRef.current = true;
    setView(prev => {
      const camera = pendingWheel || pendingGeographicDrag || (pendingPan
        ? { ...prev, tx: dragState.startTx + pendingPan.x, ty: dragState.startTy + pendingPan.y }
        : prev);
      const resized = resizeStageView(camera, previous);
      return isForceNetwork && networkFollowActive
        ? buildNetworkFollowView(networkViewportTargets, resized, width, height) || resized
        : resized;
    });

    lastViewportSizeRef.current = { width, height };
  }, [width, height, projectionMode, showGeographicBackdrop]);

  const tuning = {
    ...graphAppearanceTuning(GRAPH_APPEARANCE_DEFAULTS),
    ...zoomTuning,
  };

  const clusterThresholdScreenPx = Math.max(0, tuning.clusterThreshold);
  const clusterThresholdPx = clusterThresholdScreenPx / Math.max(view.scale, 0.001);
  const labelDensityThreshold = Math.max(0, tuning.labelThreshold);
  const semanticNodeScale = Math.max(0, tuning.nodeMultiplier);
  const semanticClusterScale = Math.max(0, tuning.clusterMultiplier);
  const semanticEdgeScale = Math.max(0, tuning.edgeMultiplier);
  const baseEdgeOpacity = Math.max(0, tuning.edgeOpacity);
  const labelFontSize = Math.max(0, tuning.labelFontSize);
  const labelOffset = Math.max(0, tuning.labelOffset);

  const clusteredNodes = useMemo(() => {
    const began = performance.now();
    const result = renderResearchNodesForDiagnostic ? buildClusteredNodes(nodes, clusterThresholdPx, clusterSingularLabel, clusterPluralLabel, tuning.clusteringEnabled !== false) : [];
    const stats = perfMetricsRef.current;
    stats.clusterMs += performance.now() - began;
    stats.clusterCount += 1;
    return result;
  }, [renderResearchNodesForDiagnostic, nodes, clusterThresholdPx, clusterPluralLabel, clusterSingularLabel, tuning.clusteringEnabled]);

  const screenNodes = useMemo(() => {
    const began = performance.now();
    const result = clusteredNodes.map((node) => {
      const screenX = view.tx + node.x * view.scale;
      const screenY = view.ty + node.y * view.scale;
      const screenRadius = graphScreenRadius(node, tuning);

      return {
        ...node,
        screenX,
        screenY,
        screenRadius,
        screenHitRadius: Math.max(7, screenRadius),
        clusterTextSize: 8.8,
      };
    });
    const stats = perfMetricsRef.current;
    stats.nodeMs += performance.now() - began;
    stats.nodeCount += 1;
    return result;
  }, [clusteredNodes, view.tx, view.ty, view.scale, semanticNodeScale, semanticClusterScale, tuning.nodeMinRadius, tuning.clusterMinRadius]);

  const renderedScreenNodes = useMemo(() => worldCopies.flatMap((copy) => screenNodes.map((node) => ({
    ...node,
    worldCopy: copy,
    screenX: node.screenX + copy * worldWidth * view.scale,
  }))), [screenNodes, worldCopies, worldWidth, view.scale]);

  const labelCandidates = useMemo(() => {
    if (!renderResearchLabelsForDiagnostic) return [];
    return renderedScreenNodes
      .map((node) => ({
        ...node,
        priority: (node.degree || 0) * 10 + (node.radius || 0),
      }))
      .sort((a, b) => b.priority - a.priority);
  }, [renderResearchLabelsForDiagnostic, renderedScreenNodes]);

  const screenEdges = useMemo(() => {
    if (!renderResearchEdgesForDiagnostic) return [];
    return edges.map((edge) => {
      let path = edge.path;
      if (isWrappedMap && typeof path === 'string') {
        const numbers = path.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)?.map(Number);
        if (numbers?.length === 6) {
          const [sx, sy, , , tx, ty] = numbers;
          const delta = tx - sx;
          if (Math.abs(delta) > worldWidth / 2) {
            // Use the shorter dateline-crossing manifestation; duplicate it
            // with the research layer in other visible world copies.
            const shiftedTargetX = tx - Math.round(delta / worldWidth) * worldWidth;
            path = curvedPath({ x: sx, y: sy }, { x: shiftedTargetX, y: ty }, 0.12);
          }
        }
      }
      return {
        ...edge,
        screenPath: path,
        screenWidth: Math.max(tuning.edgeMinWidth, edge.width * semanticEdgeScale),
        screenOpacity: baseEdgeOpacity,
        curve: parseQuadraticPath(path),
      };
    });
  }, [renderResearchEdgesForDiagnostic, edges, semanticEdgeScale, baseEdgeOpacity, tuning.edgeMinWidth, isWrappedMap, worldWidth]);

  // Only intersecting research geometry reaches SVG. Keep research data and
  // full quadratic curves unchanged for Inspector hit tests and exports.
  const visibleResearchEdgePaths = useMemo(() => {
    if (!renderResearchEdgesForDiagnostic) return [];
    const coarse = Boolean(dragState);
    const bounds = { left: frame.x - 24, top: frame.y - 24, right: frame.x + frame.w + 24, bottom: frame.y + frame.h + 24 };
    const copies = Array.from(new Set(worldCopies.flatMap((copy) => isWrappedMap ? [copy - 1, copy, copy + 1] : [copy])));
    const result = [];
    for (const edge of screenEdges) {
      for (const copy of copies) {
        const clipped = clippedResearchCurvePath(edge.curve, copy * worldWidth, view, bounds, coarse);
        if (clipped) result.push({ edge, copy, ...clipped });
      }
    }
    return result;
  }, [renderResearchEdgesForDiagnostic, dragState, screenEdges, worldCopies, isWrappedMap, worldWidth, view, frame.x, frame.y, frame.w, frame.h]);

  // Background-click proximity must use the same visible world copies and
  // viewport transform as SVG; the untransformed `screenEdges.curve` is in
  // research coordinates, not screen pixels. Keep the actual edge object as
  // the selection payload so Inspector IDs and provenance are unchanged.
  const visibleEdgeHitCandidates = useMemo(() => projectVisibleEdgeHitCandidates(
    visibleResearchEdgePaths, view, worldWidth,
  ), [visibleResearchEdgePaths, view, worldWidth]);

  const visibleLabelIds = useMemo(
    () => renderResearchLabelsForDiagnostic ? buildVisibleLabelIds(labelCandidates, showLabels, labelDensityThreshold, labelFontSize, labelOffset) : new Set(),
    [renderResearchLabelsForDiagnostic, showLabels, labelCandidates, labelDensityThreshold, labelFontSize, labelOffset]
  );

  const constrainGeographicView = (candidate) => {
    if (!isWrappedMap || !Number.isFinite(candidate?.scale) || candidate.scale <= 0) return candidate;
    const projectedTop = candidate.scale * (height / 2 - worldWidth / 2);
    const projectedBottom = candidate.scale * (height / 2 + worldWidth / 2);
    // Ensure no latitude outside Mercator's finite supported range is exposed.
    return { ...candidate, ty: Math.max(height - projectedBottom, Math.min(-projectedTop, candidate.ty)) };
  };

  const zoomAtPoint = (clientX, clientY, nextScale) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;

    setView((prev) => {
      const clamped = clampScale(nextScale);
      const worldX = (px - prev.tx) / prev.scale;
      const worldY = (py - prev.ty) / prev.scale;
      return constrainGeographicView({
        scale: clamped,
        tx: px - worldX * clamped,
        ty: py - worldY * clamped,
      });
    });
  };

  const getPointerPosition = (event) => {
    const svg = svgRef.current;
    if (!svg) return { x: 24, y: 24, clientX: 0, clientY: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: Math.max(16, Math.min(rect.width - 16, event.clientX - rect.left)),
      y: Math.max(16, Math.min(rect.height - 16, event.clientY - rect.top)),
      clientX: event.clientX,
      clientY: event.clientY,
    };
  };

  const getNearbyCandidates = (point) => buildNearbyCandidates(point, renderedScreenNodes, visibleEdgeHitCandidates, clusterSingularLabel, clusterPluralLabel);

  const dispatchSelectionFromPoint = (point, fallbackKind = null, fallbackPayload = null) => {
    const candidates = getNearbyCandidates(point);

    if (fallbackKind === 'node' && fallbackPayload) {
      onNodeClick(fallbackPayload, point);
      return;
    }

    if (fallbackKind === 'edge' && fallbackPayload) {
      onEdgeClick(fallbackPayload, point);
      return;
    }

    if (candidates.length) {
      const hit = candidates[0];
      if (hit.kind === 'node') onNodeClick(hit.payload, point);
      if (hit.kind === 'edge') onEdgeClick(hit.payload, point);
      return;
    }

    onBlankClick?.();
  };

  const selectedKind = selectedFeature?.__kind || '';
  const selectedId = selectedFeature?.id || '';

  const handleWheel = (event) => {
    event.preventDefault();
    // Do not combine a transient wheel transform with an active pointer pan.
    if (dragState) return;
    if (isForceNetwork) { suspendNetworkFollow(); stopControlAnimation(); }
    const svg = svgRef.current;
    if (!svg || !transientViewportRef.current) return;

    const rect = svg.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    const currentView = transientWheelViewRef.current || view;
    const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15;
    const nextScale = clampScale(currentView.scale * factor);

    if (nextScale === currentView.scale) return;

    const worldX = (px - currentView.tx) / currentView.scale;
    const worldY = (py - currentView.ty) / currentView.scale;
    const nextView = constrainGeographicView({
      scale: nextScale,
      tx: px - worldX * nextScale,
      ty: py - worldY * nextScale,
    });
    transientWheelViewRef.current = nextView;

    const relativeScale = nextView.scale / view.scale;
    const relativeTx = nextView.tx - view.tx * relativeScale;
    const relativeTy = nextView.ty - view.ty * relativeScale;
    transientViewportRef.current.setAttribute(
      'transform',
      `translate(${relativeTx} ${relativeTy}) scale(${relativeScale})`
    );

    if (wheelCommitTimerRef.current) {
      window.clearTimeout(wheelCommitTimerRef.current);
    }
    wheelCommitTimerRef.current = window.setTimeout(() => {
      const committedView = transientWheelViewRef.current;
      transientWheelViewRef.current = null;
      wheelCommitTimerRef.current = null;
      if (!committedView) return;
      clearTransientPanAfterCommitRef.current = true;
      setView(committedView);
    }, 120);
  };

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return undefined;
    const onWheel = (event) => handleWheel(event);
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [view, dragState, networkFollowActive, minScale, maxScale]);

  const suspendNetworkFollow = () => {
    if (isForceNetwork && networkFollowActive) onSuspendNetworkFollow?.();
  };

  const stopControlAnimation = () => {
    holdActionRef.current = null;
    followDestinationRef.current = null;
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  };

  const handleMouseDown = (event) => {
    stopControlAnimation();
    if (wheelCommitTimerRef.current) {
      window.clearTimeout(wheelCommitTimerRef.current);
      wheelCommitTimerRef.current = null;
    }
    if (transientWheelViewRef.current) {
      // Rapid wheel -> mouse-down can interrupt the 120ms wheel commit. Remove
      // its imperative group transform immediately; otherwise both the raster
      // basemap and research overlays may be translated out of the SVG viewport.
      const committedView = transientWheelViewRef.current;
      transientWheelViewRef.current = null;
      if (transientViewportRef.current) transientViewportRef.current.removeAttribute('transform');
      clearTransientPanAfterCommitRef.current = false;
      setView(committedView);
      // Wait for React to render the committed zoom before beginning a new pan.
      // This intentionally discards only the mouse-down that interrupted zoom.
      return;
    }
    if (event.button !== 0) return;
    liveGeographicDragCandidateRef.current = null;
    lastGeographicDragCommitRef.current = 0;
    setDragState({
      startX: event.clientX,
      startY: event.clientY,
      startTx: view.tx,
      startTy: view.ty,
    });
  };

  const handleMouseMove = (event) => {
    if (!dragState) return;
    const nextDelta = {
      x: event.clientX - dragState.startX,
      y: event.clientY - dragState.startY,
    };
    if (Math.abs(nextDelta.x) + Math.abs(nextDelta.y) > 2) suspendNetworkFollow();
    if (isWrappedMap) {
      // Geographic maps need live committed coordinates for tile selection.
      // Clamp while moving so the SVG never overshoots a pole and snaps back.
      // Queue at most one map-state update per animation frame.
      liveGeographicDragCandidateRef.current = constrainGeographicView({
        ...view,
        tx: dragState.startTx + nextDelta.x,
        ty: dragState.startTy + nextDelta.y,
      });
      if (liveGeographicDragFrameRef.current == null) {
        liveGeographicDragFrameRef.current = requestAnimationFrame(() => {
          liveGeographicDragFrameRef.current = null;
          const candidate = liveGeographicDragCandidateRef.current;
          if (candidate) {
            const now = performance.now();
            // At most ~30 state commits/s: keep the most recent pointer
            // position for the next frame, never accumulate stale updates.
            if (now - lastGeographicDragCommitRef.current >= 32) {
              lastGeographicDragCommitRef.current = now;
              setView(candidate);
            } else {
              liveGeographicDragFrameRef.current = requestAnimationFrame(() => {
                liveGeographicDragFrameRef.current = null;
                lastGeographicDragCommitRef.current = performance.now();
                const latest = liveGeographicDragCandidateRef.current;
                if (latest) setView(latest);
              });
            }
          }
        });
      }
      return;
    }
    // Preserve the established low-cost transient behavior for Force Network.
    transientPanDeltaRef.current = nextDelta;
    if (transientViewportRef.current) {
      transientViewportRef.current.setAttribute('transform', `translate(${nextDelta.x} ${nextDelta.y})`);
    }
  };

  const commitPointerPan = () => {
    if (!dragState) return;
    if (isWrappedMap) {
      if (liveGeographicDragFrameRef.current != null) {
        cancelAnimationFrame(liveGeographicDragFrameRef.current);
        liveGeographicDragFrameRef.current = null;
      }
      if (liveGeographicDragCandidateRef.current) {
        setView(liveGeographicDragCandidateRef.current);
        liveGeographicDragCandidateRef.current = null;
      }
      setDragState(null);
      return;
    }
    const { x, y } = transientPanDeltaRef.current;
    if (x || y) {
      clearTransientPanAfterCommitRef.current = true;
      setView((prev) => constrainGeographicView({
        ...prev,
        tx: dragState.startTx + x,
        ty: dragState.startTy + y,
      }));
    } else if (transientViewportRef.current) {
      transientViewportRef.current.removeAttribute('transform');
    }
    setDragState(null);
  };

  useEffect(() => {
    return () => {
      stopControlAnimation();
      if (liveGeographicDragFrameRef.current != null) {
        cancelAnimationFrame(liveGeographicDragFrameRef.current);
        liveGeographicDragFrameRef.current = null;
      }
      if (wheelCommitTimerRef.current) {
        window.clearTimeout(wheelCommitTimerRef.current);
        wheelCommitTimerRef.current = null;
      }
    };
  }, []);

  const handleMouseUp = () => commitPointerPan();
  const handleMouseLeave = () => {
    commitPointerPan();
    onEdgeLeave();
    onNodeLeave?.();
  };

  const panStep = 4.5;
  const zoomFactorPerFrame = 1.012;

  const applyZoomAroundCenter = (prev, factor) => {
    const nextScale = clampScale(prev.scale * factor);
    if (nextScale === prev.scale) return prev;
    const centerX = width / 2;
    const centerY = height / 2;
    const worldX = (centerX - prev.tx) / prev.scale;
    const worldY = (centerY - prev.ty) / prev.scale;
    return constrainGeographicView({
      ...prev,
      scale: nextScale,
      tx: centerX - worldX * nextScale,
      ty: centerY - worldY * nextScale,
    });
  };

  const startControlAnimation = (action) => {
    suspendNetworkFollow();
    stopControlAnimation();
    holdActionRef.current = action;
    let lastTime = null;

    const tick = (now) => {
      if (!holdActionRef.current) return;
      if (lastTime == null) lastTime = now;
      const delta = Math.min(32, now - lastTime || 16.67);
      lastTime = now;
      const frameScale = delta / 16.67;

      setView((prev) => {
        switch (holdActionRef.current) {
          case 'panUp':
            return constrainGeographicView({ ...prev, ty: prev.ty + panStep * frameScale });
          case 'panDown':
            return constrainGeographicView({ ...prev, ty: prev.ty - panStep * frameScale });
          case 'panLeft':
            return { ...prev, tx: prev.tx + panStep * frameScale };
          case 'panRight':
            return { ...prev, tx: prev.tx - panStep * frameScale };
          case 'zoomIn':
            return applyZoomAroundCenter(prev, Math.pow(zoomFactorPerFrame, frameScale));
          case 'zoomOut':
            return applyZoomAroundCenter(prev, Math.pow(1 / zoomFactorPerFrame, frameScale));
          default:
            return prev;
        }
      });

      animationFrameRef.current = requestAnimationFrame(tick);
    };

    animationFrameRef.current = requestAnimationFrame(tick);
  };

  const animateToView = (targetView) => {
    if (!targetView) return;
    stopControlAnimation();
    const duration = 220;
    const startView = { ...(isForceNetwork ? transientWheelViewRef.current || view : view) };
    if (isForceNetwork && transientWheelViewRef.current) {
      if (wheelCommitTimerRef.current != null) window.clearTimeout(wheelCommitTimerRef.current);
      wheelCommitTimerRef.current = null;
      transientWheelViewRef.current = null;
      clearTransientPanAfterCommitRef.current = true;
      setView(startView);
    }
    let startTime = null;
    const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const tick = (now) => {
      if (startTime == null) startTime = now;
      const t = Math.min(1, (now - startTime) / duration);
      const eased = easeInOutCubic(t);
      setView({
        scale: startView.scale + (targetView.scale - startView.scale) * eased,
        tx: startView.tx + (targetView.tx - startView.tx) * eased,
        ty: startView.ty + (targetView.ty - startView.ty) * eased,
      });
      if (t < 1) {
        animationFrameRef.current = requestAnimationFrame(tick);
      } else {
        animationFrameRef.current = null;
        followDestinationRef.current = null;
      }
    };
    animationFrameRef.current = requestAnimationFrame(tick);
  };

  const resetView = () => { suspendNetworkFollow(); animateToView(defaultView); };
  const recenterNetwork = () => { suspendNetworkFollow(); animateToView(centerNetworkViewport(networkViewportTargets, width, height, transientWheelViewRef.current?.scale ?? view.scale)); };
  const fitNetwork = () => { suspendNetworkFollow(); animateToView(networkViewportTargets?.fit); };

  // One continuously retargetable camera animation. Fast playback can update
  // its destination without restarting the easing curve on every record.
  const followNetworkTo = (targetView) => {
    if (followDestinationRef.current) {
      followDestinationRef.current = targetView;
      return;
    }
    stopControlAnimation();
    followDestinationRef.current = targetView;
    let current = { ...(transientWheelViewRef.current || view) };
    if (transientWheelViewRef.current) {
      if (wheelCommitTimerRef.current != null) window.clearTimeout(wheelCommitTimerRef.current);
      wheelCommitTimerRef.current = null;
      transientWheelViewRef.current = null;
      clearTransientPanAfterCommitRef.current = true;
      setView(current);
    }
    let previousTime = null;
    const tick = (now) => {
      const destination = followDestinationRef.current;
      if (!destination) return;
      const elapsed = previousTime === null ? 16 : Math.min(50, Math.max(1, now - previousTime));
      previousTime = now;
      const blend = 1 - Math.exp(-elapsed / 70);
      const next = {
        scale: current.scale + (destination.scale - current.scale) * blend,
        tx: current.tx + (destination.tx - current.tx) * blend,
        ty: current.ty + (destination.ty - current.ty) * blend,
      };
      if (Math.abs(next.tx - destination.tx) < 0.5 &&
          Math.abs(next.ty - destination.ty) < 0.5 &&
          Math.abs(next.scale - destination.scale) < Math.max(1e-7, destination.scale * 0.001)) {
        setView(destination);
        followDestinationRef.current = null;
        animationFrameRef.current = null;
        return;
      }
      current = next;
      setView(next);
      animationFrameRef.current = requestAnimationFrame(tick);
    };
    animationFrameRef.current = requestAnimationFrame(tick);
  };

  // Respond to playback population changes, not each animated camera frame.
  // Keep the current camera if the next population already fits; do not zoom
  // in automatically on shrinking concurrent frames. Empty frames are no-ops.
  useEffect(() => {
    if (resizedFollowFrameRef.current) { resizedFollowFrameRef.current = false; return; }
    if (!isForceNetwork || !networkFollowActive || !networkViewportTargets || dragState) return;
    const target = buildNetworkFollowView(networkViewportTargets, followDestinationRef.current || transientWheelViewRef.current || view, width, height);
    if (target) followNetworkTo(target);
  }, [isForceNetwork, networkFollowActive, networkViewportTargets, width, height]);
  useEffect(() => {
    // On normal pause/end, finish the last short transition. Switching Follow
    // off explicitly or leaving Network cancels it, as does manual navigation.
    if ((!networkFollowEnabled || !isForceNetwork) && followDestinationRef.current) stopControlAnimation();
  }, [networkFollowEnabled, isForceNetwork]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[var(--map-canvas-bg)]" style={{ userSelect: 'none', WebkitUserSelect: 'none' }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="h-full w-full bg-[var(--map-canvas-bg)]"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onDragStart={(event) => event.preventDefault()}
        onClick={(event) => {
          if (dragState) return;
          dispatchSelectionFromPoint(getPointerPosition(event));
        }}
        style={{ cursor: dragState ? 'grabbing' : 'grab' }}
      >
        <defs>
          {/* -----------------------------
              Map texture system
              -----------------------------
              These definitions are intentionally grouped and labeled so the
              historical-map styling can be iterated on safely in future passes.
              1. clip path for the framed map area
              2. paper grain for parchment-like surface variation
              3. sea-line pattern inspired by hand-colored portolan/atlas water treatment
              4. land-line pattern for engraved hachure-style tinting
              5. ornamental compass marker for early-modern atmosphere
          */}
          <clipPath id="map-frame-clip">
            <rect x={frame.x} y={frame.y} width={frame.w} height={frame.h} />
          </clipPath>

          <marker
            id="peridot-directed-edge-arrow"
            markerWidth="7"
            markerHeight="7"
            refX="6"
            refY="3.5"
            orient="auto"
            markerUnits="strokeWidth"
          >
            <path d="M0,0 L7,3.5 L0,7 Z" fill="context-stroke" />
          </marker>

          <filter id="map-paper-grain" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="noise" />
            <feColorMatrix in="noise" type="saturate" values="0" result="monoNoise" />
            <feComponentTransfer in="monoNoise" result="softNoise">
              <feFuncA type="table" tableValues="0 0.035" />
            </feComponentTransfer>
          </filter>

          <pattern id="map-sea-lines" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)">
            <rect width="24" height="24" fill="transparent" />
            <path d="M -6 6 C 2 2, 10 2, 18 6 C 26 10, 34 10, 42 6" fill="none" stroke="var(--map-texture-sea-line)" strokeOpacity="0.28" strokeWidth="0.9" />
            <path d="M -6 18 C 2 14, 10 14, 18 18 C 26 22, 34 22, 42 18" fill="none" stroke="var(--map-texture-sea-line)" strokeOpacity="0.24" strokeWidth="0.8" />
          </pattern>

          <pattern id="map-land-lines" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(22)">
            <rect width="12" height="12" fill="transparent" />
            <path d="M -2 2 L 14 2" fill="none" stroke="var(--map-texture-land-line)" strokeOpacity="0.18" strokeWidth="0.55" />
            <path d="M -2 6 L 14 6" fill="none" stroke="var(--map-texture-land-line)" strokeOpacity="0.14" strokeWidth="0.48" />
            <path d="M -2 10 L 14 10" fill="none" stroke="var(--map-texture-land-line)" strokeOpacity="0.11" strokeWidth="0.42" />
          </pattern>

          <g id="map-compass-rose">
            <circle cx="0" cy="0" r="18" fill="none" stroke="var(--map-texture-compass)" strokeOpacity="0.42" strokeWidth="1" />
            <path d="M 0 -24 L 4 -4 L 0 0 L -4 -4 Z" fill="var(--map-texture-compass)" fillOpacity="0.55" />
            <path d="M 24 0 L 4 4 L 0 0 L 4 -4 Z" fill="var(--map-texture-compass)" fillOpacity="0.32" />
            <path d="M 0 24 L -4 4 L 0 0 L 4 4 Z" fill="var(--map-texture-compass)" fillOpacity="0.2" />
            <path d="M -24 0 L -4 -4 L 0 0 L -4 4 Z" fill="var(--map-texture-compass)" fillOpacity="0.32" />
            <text x="0" y="-30" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--map-texture-compass)">N</text>
          </g>
        </defs>
        {/* CARTO is the sole Geographic Map basemap. A neutral surface remains
            outside the finite Web Mercator tile world; no legacy map textures,
            countries, grid, compass, or water labels are rendered. */}
        <rect x="0" y="0" width={width} height={height} fill={showGeographicBackdrop ? '#ffffff' : 'var(--map-canvas-bg)'} />
        <g clipPath="url(#map-frame-clip)">
          <g ref={transientViewportRef}>
          {/* Render CARTO raster tiles directly in viewport coordinates. At high
              Mercator zoom, tiny world-coordinate SVG images under a huge parent
              scale can vanish even after all their image requests succeed.
              Keep the existing geographic transform for research edges below. */}
          {renderCartoForDiagnostic && showGeographicBackdrop && displayedCartoTiles.length > 0 ? (
            <g pointerEvents="none" aria-label="CARTO geographic basemap">
              {displayedCartoTiles.map((tile) => (
                <image
                  key={`carto-${displayedCartoStyle}-${tile.z}-${tile.worldX}-${tile.y}`}
                  href={PERIDOT_DETAIL_TILE_URL(displayedCartoStyle, tile.z, tile.x, tile.y)}
                  x={tile.left * view.scale + view.tx}
                  y={tile.top * view.scale + view.ty}
                  width={tile.size * view.scale}
                  height={tile.size * view.scale}
                  preserveAspectRatio="none"
                  opacity="1"
                  style={{ filter: 'none', mixBlendMode: 'normal' }}
                />
              ))}
            </g>
          ) : null}
          {renderCartoForDiagnostic && showGeographicBackdrop && progressiveCartoTiles.length > 0 ? (
            <g pointerEvents="none" aria-label="Newly loaded CARTO tiles">
              {progressiveCartoTiles.map((tile) => (
                <image
                  key={`carto-progress-${progressiveCartoStyle}-${tile.z}-${tile.worldX}-${tile.y}`}
                  href={PERIDOT_DETAIL_TILE_URL(progressiveCartoStyle, tile.z, tile.x, tile.y)}
                  x={tile.left * view.scale + view.tx}
                  y={tile.top * view.scale + view.ty}
                  width={tile.size * view.scale}
                  height={tile.size * view.scale}
                  preserveAspectRatio="none"
                  opacity="1"
                  style={{ filter: 'none', mixBlendMode: 'normal' }}
                />
              ))}
            </g>
          ) : null}
          <g>
            <g>
              {visibleResearchEdgePaths.map(({ edge, copy, path, endpointVisible }) => {
                const isAnimated = activeAnimationEdgeIds?.has(edge.id);
                const isSelected = selectedKind === 'edge' && selectedId === edge.id;
                const edgeStroke = isSelected
                  ? 'var(--map-edge-selected)'
                  : isAnimated
                    ? 'var(--map-edge-active)'
                    : edge.id === hoveredEdgeId
                      ? 'var(--map-edge-hover)'
                      : 'var(--map-edge)';
                const edgeOpacity = isSelected
                  ? 0.92
                  : isAnimated
                    ? Math.max(0.85, edge.screenOpacity + 0.28)
                    : edge.id === hoveredEdgeId
                      ? Math.max(0.6, edge.screenOpacity + 0.2)
                      : edge.screenOpacity;
                const edgeStrokeWidth = isAnimated
                  ? edge.screenWidth + 0.5
                  : edge.id === hoveredEdgeId
                    ? edge.screenWidth + 0.3
                    : edge.screenWidth;
                return (
                  <React.Fragment key={`${edge.id}-world-${copy}`}>
                    {/* Keep the visual stroke unchanged; the larger transparent
                        stroke makes fine or dashed connections selectable. */}
                    <path
                      d={path}
                      fill="none"
                      stroke={edgeStroke}
                      strokeOpacity={edgeOpacity}
                      strokeWidth={edgeStrokeWidth}
                      vectorEffect="non-scaling-stroke"
                      strokeLinecap="round"
                      strokeDasharray={dragState ? 'none' : isAnimated ? 'none' : edge.count <= 2 ? '2.5 2' : 'none'}
                      markerEnd={!dragState && endpointVisible && edge.direction === 'directed' ? 'url(#peridot-directed-edge-arrow)' : undefined}
                      pointerEvents="none"
                    />
                    <path
                      d={path}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={Math.max(12, edgeStrokeWidth + 7)}
                      vectorEffect="non-scaling-stroke"
                      strokeLinecap="round"
                      pointerEvents={dragState ? 'none' : 'stroke'}
                      role="button"
                      aria-label={`Inspect connection: ${edge.sourceLabel} ${edge.direction === 'directed' ? 'to' : 'and'} ${edge.targetLabel}`}
                      tabIndex={dragState ? -1 : 0}
                      onMouseEnter={dragState ? undefined : (event) => onEdgeEnter(edge, getPointerPosition(event))}
                      onFocus={dragState ? undefined : () => {
                        const svg = svgRef.current;
                        const rect = svg?.getBoundingClientRect();
                        onEdgeEnter(edge, {
                          x: rect ? rect.width / 2 : width / 2,
                          y: rect ? rect.height / 2 : height / 2,
                          clientX: rect ? rect.left + rect.width / 2 : 0,
                          clientY: rect ? rect.top + rect.height / 2 : 0,
                        });
                      }}
                      onBlur={dragState ? undefined : () => onEdgeLeave()}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (!dragState) dispatchSelectionFromPoint(getPointerPosition(event), 'edge', edge);
                      }}
                      onKeyDown={(event) => {
                        if (dragState || (event.key !== 'Enter' && event.key !== ' ')) return;
                        event.preventDefault();
                        event.stopPropagation();
                        const svg = svgRef.current;
                        const rect = svg?.getBoundingClientRect();
                        dispatchSelectionFromPoint({
                          x: rect ? rect.width / 2 : width / 2,
                          y: rect ? rect.height / 2 : height / 2,
                          clientX: rect ? rect.left + rect.width / 2 : 0,
                          clientY: rect ? rect.top + rect.height / 2 : 0,
                        }, 'edge', edge);
                      }}
                      style={{ cursor: dragState ? 'grabbing' : 'pointer', outline: 'none' }}
                    />
                  </React.Fragment>
                );
              })}
            </g>
          </g>
          <g>
            {(renderResearchSymbolsForDiagnostic ? renderedScreenNodes : []).map((node) => {
              const isAnimated = node.isCluster
                ? (node.members || []).some((member) => activeAnimationNodeIds?.has(member.id))
                : activeAnimationNodeIds?.has(node.id);
              const isSelected =
                (selectedKind === 'node' && selectedId === node.id) ||
                (selectedKind === 'cluster' && selectedId === node.id);
              const inFrame = node.screenX >= frame.x && node.screenX <= frame.x + frame.w && node.screenY >= frame.y && node.screenY <= frame.y + frame.h;
              if (!inFrame) return null;

              const isHovered = node.id === hoveredNodeId;
              const nodeFill = isSelected
                ? 'var(--map-node-selected)'
                : isHovered
                  ? 'var(--map-node-hover)'
                  : node.isCluster
                    ? 'var(--map-node-cluster)'
                    : isAnimated
                      ? 'var(--map-node-animated)'
                      : 'var(--map-node)';
              const nodeStroke = 'var(--map-node-stroke)';
              const nodeStrokeWidth = isSelected ? 1.6 : isHovered || isAnimated ? 1.2 : node.isCluster ? 0.9 : 0.65;
              const nodeRadius = node.screenRadius * (isAnimated ? 1.2 : isHovered ? 1.12 : 1);

              return (
                <g
                  key={`${node.id}-world-${node.worldCopy}`}
                  onMouseEnter={(event) => onNodeHover(node, getPointerPosition(event))}
                  onMouseLeave={() => onNodeLeave?.()}
                  onClick={(event) => {
                    event.stopPropagation();
                    dispatchSelectionFromPoint(getPointerPosition(event), 'node', node);
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <circle
                    cx={node.screenX}
                    cy={node.screenY}
                    r={node.screenHitRadius}
                    fill="transparent"
                    onClick={(event) => {
                      event.stopPropagation();
                      const point = getPointerPosition(event);
                      const nearest = getNearbyCandidates(point).find((candidate) => candidate.kind === 'node');
                      dispatchSelectionFromPoint(point, 'node', nearest?.payload || node);
                    }}
                  />
                  <circle
                    cx={node.screenX}
                    cy={node.screenY}
                    r={nodeRadius}
                    fill={nodeFill}
                    fillOpacity={isSelected ? 0.98 : node.isCluster ? tuning.clusterOpacity : tuning.nodeOpacity}
                    stroke={nodeStroke}
                    strokeOpacity={isSelected || isHovered || isAnimated ? 1 : node.isCluster ? tuning.clusterOpacity : tuning.nodeOpacity}
                    strokeWidth={nodeStrokeWidth}
                  />
                  {node.isCluster ? (
                    <text x={node.screenX} y={node.screenY} textAnchor="middle" dominantBaseline="middle" fontSize={node.clusterTextSize} fontWeight="700" fill="var(--map-node-stroke)" stroke="var(--map-edge-selected)" strokeWidth="1.2" paintOrder="stroke">
                      {node.clusterSize}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </g>
          <g pointerEvents="none">
            {(renderResearchLabelsForDiagnostic ? renderedScreenNodes : []).map((node) => {
              const shouldShowLabel = visibleLabelIds.has(node.id);
              const inFrame = node.screenX >= frame.x && node.screenX <= frame.x + frame.w && node.screenY >= frame.y && node.screenY <= frame.y + frame.h;
              if (!shouldShowLabel || !inFrame) return null;
              const labelText = node.isCluster && node.topLabel ? `${node.topLabel} +${node.clusterSize - 1}` : node.label;
              return (
                <text
                  key={`label-${node.id}-world-${node.worldCopy}`}
                  x={node.screenX}
                  y={node.screenY + node.screenRadius + labelOffset}
                  textAnchor="middle"
                  fontSize={labelFontSize}
                  fontWeight="var(--map-label-font-weight)"
                  fontStyle="var(--map-label-font-style)"
                  fontFamily="var(--map-label-font-family)"
                  fill="var(--map-label-text)"
                  stroke="var(--map-label-stroke)"
                  strokeWidth="var(--map-label-stroke-width)"
                  paintOrder="stroke"
                  strokeLinejoin="round"
                  style={{ letterSpacing: '0.01em' }}
                >
                  {labelText}
                </text>
              );
            })}
          </g>
          </g>
        </g>
      </svg>

      {detailTilesActive ? (
        <div className="absolute bottom-3 right-3 z-10 rounded bg-[var(--map-canvas-bg)]/95 px-2 py-1 text-xs shadow-sm">
          © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">OpenStreetMap contributors</a>
          {' · '}© <a href="https://carto.com/attributions/" target="_blank" rel="noopener noreferrer" className="underline">CARTO</a>
        </div>
      ) : null}
      {!showGeographicBackdrop && showBasemap && basemapError ? (
        <div className="pointer-events-none absolute left-4 top-4 rounded-2xl bg-[var(--map-warning-bg)] px-3 py-2 text-xs text-[var(--map-warning-text)] shadow">
          {basemapError}
        </div>
      ) : null}
      <MapLegendOverlay
        nodes={nodes}
        edges={edges}
        clusterPluralLabel={clusterPluralLabel}
        floatingCardClassName={floatingCardClassName}
      />
      <MapControlsOverlay
        floatingCardClassName={floatingCardClassName}
        buttonClassName={buttonClassName}
        onPanUp={() => startControlAnimation('panUp')}
        onPanLeft={() => startControlAnimation('panLeft')}
        onPanDown={() => startControlAnimation('panDown')}
        onPanRight={() => startControlAnimation('panRight')}
        onZoomIn={() => startControlAnimation('zoomIn')}
        onZoomOut={() => startControlAnimation('zoomOut')}
        onStop={stopControlAnimation}
        onReset={resetView}
        isNetwork={isForceNetwork}
        networkViewportAvailable={Boolean(networkViewportTargets)}
        onRecenter={recenterNetwork}
        onFitNetwork={fitNetwork}
      />
    </div>
  );
}

function InspectorSummaryCard({ children }) {
  return (
    <div className="rounded-2xl border border-[var(--summary-card-border)] bg-[var(--summary-card-bg)] p-4 text-[var(--summary-card-text)] shadow-[0_10px_28px_var(--peridot-role-card-shadow)]">
      {children}
    </div>
  );
}

function InspectorClearSelectionButton({ onClear }) {
  return (
    <div className="flex justify-center">
      <button type="button" onClick={onClear} className={buttonClassName()}>
        Clear selection
      </button>
    </div>
  );
}

function PersonMetadataCard({ selectedProps }) {
  if (!selectedProps?.personMetadata) return null;

  return (
    <div className="mt-4 rounded-2xl border border-[var(--panel-card-border)]/70 bg-[var(--panel-card-bg)] p-4">
      <div className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--panel-card-text)]">Person metadata</div>
      {selectedProps.personMetadata.imageCreativeCommons ? (
        <div className="mb-3 overflow-hidden rounded-xl border border-[var(--panel-card-border)]/70 bg-[var(--panel-card-bg)]">
          <img
            src={selectedProps.personMetadata.imageCreativeCommons}
            alt={`${selectedProps.label} portrait`}
            className="h-48 w-full object-cover"
            onError={(event) => {
              event.currentTarget.style.display = 'none';
            }}
          />
        </div>
      ) : null}
      <div className="space-y-2 text-sm">
        {selectedProps.personMetadata.wikiEn ? <a href={selectedProps.personMetadata.wikiEn} target="_blank" rel="noreferrer" className="block text-[var(--link-text)] underline underline-offset-2 hover:text-[var(--link-hover-text)]">English Wikipedia</a> : null}
        {selectedProps.personMetadata.wikiIt ? <a href={selectedProps.personMetadata.wikiIt} target="_blank" rel="noreferrer" className="block text-[var(--link-text)] underline underline-offset-2 hover:text-[var(--link-hover-text)]">Italian Wikipedia</a> : null}
        {selectedProps.personMetadata.treccani ? <a href={selectedProps.personMetadata.treccani} target="_blank" rel="noreferrer" className="block text-[var(--link-text)] underline underline-offset-2 hover:text-[var(--link-hover-text)]">Treccani</a> : null}
        {selectedProps.personMetadata.imageCreativeCommons ? <a href={selectedProps.personMetadata.imageCreativeCommons} target="_blank" rel="noreferrer" className="block text-[var(--link-text)] underline underline-offset-2 hover:text-[var(--link-hover-text)]">Creative Commons image</a> : null}
      </div>
    </div>
  );
}

function MissingPersonMetadataCard() {
  return (
    <div className="mt-4 rounded-2xl border border-dashed border-[var(--panel-card-border)]/80 bg-[var(--panel-card-bg)] p-4 text-sm text-[var(--panel-card-muted-text)]">
      No exact-match person metadata was found for this selected person.
    </div>
  );
}

function LinkedLettersPanel({
  selectedLetterMetadata,
  onOpenLetterDetail,
}) {
  const columns = useMemo(() => buildConnectedRecordColumns(selectedLetterMetadata), [selectedLetterMetadata]);
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortState, setSortState] = useState({ key: 'date', direction: 'asc' });
  const [columnFilters, setColumnFilters] = useState({});

  const setColumnFilter = (columnKey, value) => {
    setColumnFilters((prev) => ({ ...prev, [columnKey]: value }));
    setCurrentPage(1);
  };

  const toggleSort = (columnKey) => {
    setSortState((prev) => ({
      key: columnKey,
      direction: prev.key === columnKey && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
    setCurrentPage(1);
  };

  const visibleRecords = useMemo(() => {
    const activeFilters = Object.entries(columnFilters)
      .map(([key, value]) => [key, String(value || '').trim().toLowerCase()])
      .filter(([, value]) => value);

    const filtered = selectedLetterMetadata.filter((letter, index) => activeFilters.every(([key, value]) => (
      getLinkedRecordColumnValue(letter, key, index).toLowerCase().includes(value)
    )));

    return filtered
      .map((letter, index) => ({ letter, index, sortValue: getConnectedRecordSortValue(letter, sortState.key, index) }))
      .sort((a, b) => {
        if (typeof a.sortValue === 'number' && typeof b.sortValue === 'number') {
          return sortState.direction === 'asc' ? a.sortValue - b.sortValue : b.sortValue - a.sortValue;
        }
        const comparison = String(a.sortValue).localeCompare(String(b.sortValue));
        return sortState.direction === 'asc' ? comparison : -comparison;
      });
  }, [selectedLetterMetadata, columnFilters, sortState]);

  const totalPages = Math.max(1, Math.ceil(visibleRecords.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const pageRecords = visibleRecords.slice(startIndex, startIndex + pageSize);
  const paginationItems = getConnectedRecordPaginationItems(safeCurrentPage, totalPages);
  const showingStart = visibleRecords.length ? startIndex + 1 : 0;
  const showingEnd = Math.min(startIndex + pageSize, visibleRecords.length);

  const goToPage = (page) => setCurrentPage(Math.min(Math.max(1, page), totalPages));

  return (
    <div className="rounded-2xl border border-[var(--section-border)]/80 bg-[var(--section-bg)] p-3 shadow-[0_8px_24px_var(--peridot-role-card-shadow)]">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3 text-sm">
        <div>
          <div className="font-semibold uppercase tracking-[0.16em] text-[var(--panel-card-muted-text)]">Connected records</div>
          <div className="mt-1 text-xs text-[var(--panel-card-muted-text)]">
            Records are ordered chronologically by default. Sort or filter each column, then select a row to open the full record page.
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--panel-card-muted-text)]">
          View
          <select
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setCurrentPage(1);
            }}
            className="rounded-lg border border-[var(--button-border)] bg-[var(--button-bg)] px-2 py-1 text-xs font-bold text-[var(--button-text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/35"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
        </label>
      </div>

      {selectedLetterMetadata.length ? (
        <>
          <div className="overflow-x-auto rounded-xl border border-[var(--section-border)]/80 bg-[#e1d1aa]">
            <table className="min-w-full border-collapse text-left text-xs text-[#102515]">
              <thead className="bg-[#d7c18f] text-[10px] uppercase tracking-[0.12em] text-[#6f4d17]">
                <tr>
                  {columns.map((column) => (
                    <th key={column.key} className={`${column.className} border-b border-[var(--section-border)]/80 px-3 py-2 align-bottom`}>
                      <button
                        type="button"
                        onClick={() => toggleSort(column.key)}
                        className="flex w-full items-center justify-between gap-2 text-left font-bold text-[var(--detail-label-text)] hover:text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
                      >
                        <span className="truncate">{column.label}</span>
                        <span className="shrink-0 text-[9px] text-[var(--panel-card-muted-text)]">
                          {sortState.key === column.key ? (sortState.direction === 'asc' ? '▲' : '▼') : '↕'}
                        </span>
                      </button>
                    </th>
                  ))}
                </tr>
                <tr>
                  {columns.map((column) => (
                    <th key={`${column.key}:filter`} className={`${column.className} border-b border-[var(--section-border)]/80 px-3 py-1.5`}>
                      <input
                        type="search"
                        value={columnFilters[column.key] || ''}
                        onChange={(event) => setColumnFilter(column.key, event.target.value)}
                        placeholder={`Filter ${column.label}`}
                        className="w-full rounded-md border border-[#b58b42]/70 bg-[#eadfc3] px-2 py-1 text-[11px] normal-case tracking-normal text-[#102515] placeholder:text-[#314331] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
                      />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--section-border)]/70">
                {pageRecords.length ? pageRecords.map(({ letter, index }) => (
                  <tr
                    key={letter.id || `${getLinkedLetterUniqueId(letter, index)}-${index}`}
                    className="cursor-pointer bg-[#eadfc3] text-[#102515] transition odd:bg-[#e1d1aa] hover:bg-[#18391f] hover:text-[#fff3c8]"
                    onClick={() => onOpenLetterDetail?.(letter, index)}
                  >
                    {columns.map((column) => (
                      <td key={`${letter.id || index}:${column.key}`} className={`${column.className} max-w-[24rem] px-3 py-2 align-top`}>
                        <div className="truncate font-semibold text-inherit">
                          {getLinkedRecordColumnValue(letter, column.key, index) || '—'}
                        </div>
                      </td>
                    ))}
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={columns.length} className="px-3 py-4 text-sm text-[var(--panel-card-muted-text)]">
                      No connected records match the active column filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--panel-card-muted-text)]">
            <div>
              Showing {showingStart}–{showingEnd} of {visibleRecords.length} connected record{visibleRecords.length === 1 ? '' : 's'}
              {visibleRecords.length !== selectedLetterMetadata.length ? `, filtered from ${selectedLetterMetadata.length}` : ''}.
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={() => goToPage(1)} disabled={safeCurrentPage === 1} className={buttonClassName({ variant: 'secondary' })}>First</button>
              <button type="button" onClick={() => goToPage(safeCurrentPage - 1)} disabled={safeCurrentPage === 1} className={buttonClassName({ variant: 'secondary' })}>Previous</button>
              {paginationItems.map((item, index) => item === 'ellipsis' ? (
                <span key={`ellipsis:${index}`} className="px-1 text-[var(--panel-card-muted-text)]">…</span>
              ) : (
                <button
                  type="button"
                  key={item}
                  onClick={() => goToPage(item)}
                  className={buttonClassName({ active: item === safeCurrentPage, variant: 'secondary' })}
                >
                  {item}
                </button>
              ))}
              <button type="button" onClick={() => goToPage(safeCurrentPage + 1)} disabled={safeCurrentPage === totalPages} className={buttonClassName({ variant: 'secondary' })}>Next</button>
              <button type="button" onClick={() => goToPage(totalPages)} disabled={safeCurrentPage === totalPages} className={buttonClassName({ variant: 'secondary' })}>End</button>
            </div>
          </div>
        </>
      ) : (
        <div className="text-sm text-[var(--panel-card-muted-text)]">No connected records were found for this selection in the current matching logic.</div>
      )}
    </div>
  );
}

function LegacyD3MapStage({
  projectionMode,
  mapViewportRef,
  mapViewportSize,
  graph,
  hoveredEdgeId,
  hoveredNodeId,
  handleEdgeEnter,
  handleEdgeLeave,
  handleEdgeClick,
  handleNodeHover,
  handleNodeLeave,
  handleNodeClick,
  showLabels,
  activeAnimationEdgeIds,
  activeAnimationNodeIds,
  viewMode,
  personLayoutMode,
  handleBlankMapClick,
  selectedProps,
  zoomTuning,
  viewResetKey,
  viewStateRef,
  initialFocusStrategy,
  initialFitReady = true,
  cartoStyle,
  hoverCard,
  networkFollowActive,
  networkFollowEnabled,
  onSuspendNetworkFollow,
}) {
  return (
    <div ref={mapViewportRef} className="relative min-h-0 flex-1" data-peridot-tutorial-anchor="visualization-stage">
      {mapViewportSize.width > 0 && mapViewportSize.height > 0 ? (
        <SvgMap
          width={mapViewportSize.width}
          height={mapViewportSize.height}
          edges={graph.edges}
          nodes={graph.nodes}
          hoveredEdgeId={hoveredEdgeId}
          hoveredNodeId={hoveredNodeId}
          onEdgeEnter={handleEdgeEnter}
          onEdgeLeave={handleEdgeLeave}
          onEdgeClick={handleEdgeClick}
          onNodeHover={handleNodeHover}
          onNodeLeave={handleNodeLeave}
          onNodeClick={handleNodeClick}
          showLabels={showLabels}
          activeAnimationEdgeIds={activeAnimationEdgeIds}
          activeAnimationNodeIds={activeAnimationNodeIds}
          clusterSingularLabel={viewMode === 'geographic' ? 'node' : 'person'}
          clusterPluralLabel={viewMode === 'geographic' ? 'nodes' : 'people'}
          showBasemap={viewMode === 'geographic' || personLayoutMode === 'geographic'}
          showGeographicBackdrop={viewMode === 'geographic' || personLayoutMode === 'geographic'}
          onBlankClick={handleBlankMapClick}
          selectedFeature={selectedProps}
          zoomTuning={zoomTuning}
          viewResetKey={viewResetKey}
          viewStateRef={viewStateRef}
          initialFocusStrategy={initialFocusStrategy}
          initialFitReady={initialFitReady}
          projectionMode={projectionMode}
          cartoStyle={cartoStyle}
          networkFollowActive={networkFollowActive}
          networkFollowEnabled={networkFollowEnabled}
          onSuspendNetworkFollow={onSuspendNetworkFollow}
        />
      ) : null}

      <HoverCardOverlay hoverCard={hoverCard} mapViewportSize={mapViewportSize} />

    </div>
  );
}


function MapStage(props) {
  // Stable map-stage boundary. The dormant MapLibre preview was removed, so
  // this wrapper now deliberately routes every production and development map
  // render through the SVG/D3 stage used by the rest of the app.
  return <LegacyD3MapStage {...props} />;
}

// DISPLAY CONTROLS SECTION
// This subsection is relatively self-contained, but it still depends on
// shared helper components and several top-level setters. It is safer than the
// timeline/export sections, but it is still part of the control-panel render
// boundary that only activates once the cog opens the sidebar.


function InspectorHeader({ showInspectorInfo, setShowInspectorInfo }) {
  return (
    <div className="mb-0 w-full">
      <div className="flex min-w-0 items-center gap-2">
        <h2 className="[font-family:Georgia,'Palatino_Linotype','Book_Antiqua',Palatino,serif] text-[26px] font-bold leading-tight tracking-[-0.01em] text-[var(--peridot-role-inspector-heading-text)] drop-shadow-[0_1px_1px_var(--peridot-role-card-shadow)]">
          Inspector
        </h2>
        <button
          type="button"
          onClick={() => setShowInspectorInfo((v) => !v)}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--peridot-role-inspector-card-border)] bg-[var(--peridot-role-inspector-clickable-bg)] text-[13px] font-bold leading-none text-[var(--peridot-role-inspector-clickable-text)] shadow-sm transition-colors hover:bg-[var(--peridot-role-inspector-clickable-hover-bg)] hover:text-[var(--peridot-role-inspector-clickable-text)] focus:outline-none focus:ring-2 focus:ring-[var(--peridot-role-interface-focus-ring)]"
          aria-label="Toggle inspector information"
          title="Inspector information"
        >
          i
        </button>
      </div>
      {showInspectorInfo ? (
        <div className="mt-3 w-full rounded-2xl border border-[var(--peridot-role-inspector-card-border)] bg-[var(--peridot-role-inspector-card-bg)] p-3 text-sm leading-relaxed text-[var(--peridot-role-inspector-body-text)] shadow-inner shadow-[var(--peridot-role-card-shadow)]">
          Summary details in this panel reflect the currently selected view and applied Search / Timeline scope, not the full dataset.
        </div>
      ) : null}
    </div>
  );
}


function AppMainWorkspace({
  pageTitle,
  setPageTitle,
  mapStageProps,
  workspaceMode,
  keepVisualizationsMounted = false,
  keepSearchMounted = false,
  homeWorkspaceProps,
  dataWorkspaceProps,
  columnMappingWorkspaceProps,
  themeWorkspaceProps,
  visualizationWorkspaceProps,
  exploreWorkspaceProps,
  tutorialsWorkspaceProps,
  learnMoreWorkspaceProps,
  datasetRequiredWorkspaceProps,
  searchWorkspaceProps,
  inspectorWorkspaceProps,
}) {
  // The expanded Evidence Workspace shares existing Inspector and Explore state.
  // Switching folder tabs does not change the applied query or research history.
  const [evidenceTab, setEvidenceTab] = useState('inspector');
  const [dossierSheet, setDossierSheet] = useState('overview');
  const continueInvestigation = (criteria) => {
    searchWorkspaceProps?.onPrepareInvestigateDraft?.(criteria);
    setEvidenceTab('explore');
  };
  const selection = inspectorWorkspaceProps?.selectedSelection;
  const selectionIdentifier = `${selection?.kind || ''}:${selection?.id || selection?.entityId || selection?.detailLabel || selection?.label || ''}`;
  useEffect(() => {
    setDossierSheet('overview');
  }, [selectionIdentifier]);
  const isEntityDossier = Boolean(selection) && (
    selection?.kind === 'person-detail' || selection?.kind === 'place-detail' || selection?.kind === 'node'
  );
  const isConnectionDossier = selection?.kind === 'edge' || selection?.kind === 'registered-connection';
  const isChartDossier = selection?.kind === 'chart-mark';
  const isTimelineDossier = selection?.kind === 'timeline-event';
  const hasSheetIndex = isEntityDossier || isConnectionDossier || isChartDossier || isTimelineDossier;
  const sheetIndex = (isConnectionDossier || isChartDossier || isTimelineDossier)
    ? [['overview', 'Overview'], ['records', 'Contributing records'], ['investigate', 'Investigate further']]
    : [
      ['overview', 'Overview'], ['people', 'Connected people'], ['places', 'Connected places'],
      ['relationships', 'Relationships'], ['records', 'Contributing records'],
      ['investigate', 'Investigate further'],
    ];
  useEffect(() => {
    if (inspectorWorkspaceProps?.inspectorPresentationMode === INSPECTOR_PRESENTATION_MODES.WORKSPACE
      || inspectorWorkspaceProps?.inspectorPresentationMode === INSPECTOR_PRESENTATION_MODES.EMPTY_WORKSPACE) {
      setEvidenceTab('inspector');
    }
  }, [inspectorWorkspaceProps?.inspectorPresentationMode]);

  const workspaceInspectorPanelProps = inspectorWorkspaceProps?.inspectorPanelProps
    ? {
        ...inspectorWorkspaceProps.inspectorPanelProps,
        inspectorState: {
          ...inspectorWorkspaceProps.inspectorPanelProps.inspectorState,
          onCloseInspector: inspectorWorkspaceProps.onCloseInspectorWorkspace,
        },
      }
    : null;
  const isInspectorWorkspaceOpen = [
    INSPECTOR_PRESENTATION_MODES.WORKSPACE,
    INSPECTOR_PRESENTATION_MODES.EMPTY_WORKSPACE,
  ].includes(inspectorWorkspaceProps?.inspectorPresentationMode);

  const evidenceTrailLabel = inspectorWorkspaceProps?.getTrailLabel || getPeridotResearchTrailLabel;
  const evidenceTrail = [
    ...(inspectorWorkspaceProps?.inspectorHistory || []),
    ...(inspectorWorkspaceProps?.selectedSelection ? [inspectorWorkspaceProps.selectedSelection] : []),
  ];

  // Explore owns the dataset suggestion inventories. The shared Investigate sheet
  // consumes those same options; neither suggestions nor selections apply filters.
  const investigateSuggestions = {
    people: searchWorkspaceProps?.personSuggestions || [],
    places: searchWorkspaceProps?.placeSuggestions || [],
    peopleRoutes: searchWorkspaceProps?.routePeopleSuggestions || [],
    placeRoutes: searchWorkspaceProps?.routePlaceSuggestions || [],
    years: Array.from(new Set((searchWorkspaceProps?.timelineMonths || [])
      .map((month) => String(month || '').slice(0, 4)).filter(Boolean)))
      .sort((a, b) => Number(a) - Number(b)),
  };
  const inspectorWorkspaceOverlay = isInspectorWorkspaceOpen ? (
    <PeridotInvestigateContext.Provider value={{ onContinue: continueInvestigation, suggestions: investigateSuggestions }}>
    <div className="peridot-evidence-scrim">
      <section className="peridot-evidence-workspace" aria-label="Evidence Workspace" role="dialog" aria-modal="true">
        <div className="peridot-evidence-masthead">
          <div className="peridot-evidence-brand">
            <span className="peridot-evidence-compass" aria-hidden="true">✥</span>
            <div>
              <div className="peridot-evidence-eyebrow">Peridot · Research evidence</div>
              <h2>Evidence Workspace</h2>
            </div>
          </div>
          <p className="peridot-evidence-description">Inspect sources, explore your data, and follow a research trail.</p>
          <button type="button" className="peridot-evidence-close" aria-label="Close Evidence Workspace"
            onClick={inspectorWorkspaceProps.onCloseInspectorWorkspace}>×</button>
        </div>
        <div className="peridot-evidence-folder-tabs" role="tablist" aria-label="Evidence Workspace views">
          <button type="button" role="tab" id="peridot-evidence-inspector-tab"
            aria-controls="peridot-evidence-inspector-panel" aria-selected={evidenceTab === 'inspector'}
            className={`peridot-evidence-folder-tab ${evidenceTab === 'inspector' ? 'is-active' : ''}`}
            onClick={() => setEvidenceTab('inspector')}>Inspector</button>
          <button type="button" role="tab" id="peridot-evidence-explore-tab"
            aria-controls="peridot-evidence-explore-panel" aria-selected={evidenceTab === 'explore'}
            className={`peridot-evidence-folder-tab ${evidenceTab === 'explore' ? 'is-active' : ''}`}
            onClick={() => setEvidenceTab('explore')}>Explore</button>
        </div>
        <div className="peridot-evidence-paper">
          <div className="peridot-evidence-trail" aria-label="Research navigation trail">
            <div className="peridot-evidence-trail-label">Research trail</div>
            <nav className="peridot-evidence-trail-items" aria-label="Visited research objects">
              {evidenceTrail.length ? evidenceTrail.map((entry, index) => {
                const isCurrent = index === evidenceTrail.length - 1;
                return (
                  <React.Fragment key={`${entry.kind || 'selection'}-${entry.id || entry.name || entry.label || index}-${index}`}>
                    {index > 0 ? <span className="peridot-evidence-trail-chevron" aria-hidden="true">›</span> : null}
                    {isCurrent ? (
                      <span className="peridot-evidence-crumb is-current" aria-current="page" title={evidenceTrailLabel(entry)}>{evidenceTrailLabel(entry)}</span>
                    ) : (
                      <button type="button" className="peridot-evidence-crumb" title={evidenceTrailLabel(entry)}
                        onClick={() => { inspectorWorkspaceProps.onJumpToHistory(index); setEvidenceTab('inspector'); }}>
                        {evidenceTrailLabel(entry)}
                      </button>
                    )}
                  </React.Fragment>
                );
              }) : <span className="peridot-evidence-empty-trail">Select a record or mark to begin a trail.</span>}
            </nav>
            {selection && !hasSheetIndex && selection.kind !== 'letter-detail' ? (
              <button type="button" className="peridot-evidence-back peridot-evidence-investigate-shortcut"
                onClick={() => { setDossierSheet((current) => current === 'investigate' ? 'overview' : 'investigate'); setEvidenceTab('inspector'); }}>
                {dossierSheet === 'investigate' ? 'Return to inspection' : 'Investigate further'}
              </button>
            ) : null}
            {workspaceInspectorPanelProps?.inspectorState?.canGoBack ? (
              <button type="button" className="peridot-evidence-back" onClick={workspaceInspectorPanelProps.inspectorState.onBackInspector}>Back</button>
            ) : null}
          </div>
          <div className={`peridot-evidence-inspector-layout ${hasSheetIndex ? 'has-sheet-index' : ''}`}
            id="peridot-evidence-inspector-panel" role="tabpanel" aria-labelledby="peridot-evidence-inspector-tab"
            hidden={evidenceTab !== 'inspector'}>
            {hasSheetIndex ? <nav className="peridot-evidence-sheet-index" aria-label="Dossier sheets">
              <div className="peridot-evidence-sheet-index-heading">{isConnectionDossier ? 'Connection dossier' : isChartDossier ? 'Chart mark dossier' : isTimelineDossier ? (['interval', 'openInterval'].includes(selection?.event?.temporalKind) ? 'Timeline period dossier' : 'Timeline event dossier') : selection?.kind === 'place-detail' || selection?.entityType === 'place' ? 'Place dossier' : 'Person dossier'}</div>
              {sheetIndex.map(([key, label]) => (
                <button key={key} type="button" className={`peridot-evidence-sheet-link ${dossierSheet === key ? 'is-active' : ''}`}
                  aria-current={dossierSheet === key ? 'page' : undefined}
                  onClick={() => setDossierSheet(key)}>{label}</button>
              ))}
            </nav> : null}
            <div className="peridot-evidence-content peridot-evidence-dossier-reading" key={`${selectionIdentifier}:${dossierSheet}`}>
              {selection && !hasSheetIndex && selection.kind !== 'letter-detail' && dossierSheet === 'investigate' ? (
                <div className="peridot-evidence-general-investigate">
                  <header className="peridot-evidence-subject-heading"><h2>{evidenceTrailLabel(selection)}</h2></header>
                  <PeridotInvestigateFurther />
                </div>
              ) : workspaceInspectorPanelProps ? (
                <InspectorContent
                  {...workspaceInspectorPanelProps}
                  shellComponents={inspectorWorkspaceProps.inspectorShellComponents}
                  viewComponents={inspectorWorkspaceProps.inspectorViewComponents}
                  showHeader={false}
                  showExpandButton={false}
                  presentation="workspace"
                  dossierSheet={hasSheetIndex ? dossierSheet : 'overview'}
                  onOpenExplore={() => setEvidenceTab('explore')}
                />
              ) : null}
            </div>
          </div>
          <div className="peridot-evidence-content peridot-evidence-search-content" id="peridot-evidence-explore-panel" role="tabpanel"
            aria-labelledby="peridot-evidence-explore-tab" hidden={evidenceTab !== 'explore'}>
            <PeridotSearchWorkspace {...searchWorkspaceProps} />
          </div>
        </div>
      </section>
    </div>
    </PeridotInvestigateContext.Provider>
  ) : null;

  const isVisualizationRoute = [
    PERIDOT_WORKSPACE_MODES.VISUALIZATIONS,
    PERIDOT_WORKSPACE_MODES.INSPECTOR,
  ].includes(workspaceMode);
  const isExploreRoute = workspaceMode === PERIDOT_WORKSPACE_MODES.EXPLORE;
  const isSearchRoute = workspaceMode === PERIDOT_WORKSPACE_MODES.SEARCH;
  const isPersistentRoute = isVisualizationRoute || isExploreRoute || isSearchRoute;

  const workspaceLayerClass = (active) => [
    'absolute inset-0 min-h-0 overflow-hidden',
    active ? 'block' : 'hidden',
  ].join(' ');

  const renderTransientWorkspace = () => {
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.HOME) {
      return <PeridotHomeWorkspace {...homeWorkspaceProps} />;
    }
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.DATA) {
      if (columnMappingWorkspaceProps?.open) {
        return <PeridotColumnMappingModal {...columnMappingWorkspaceProps} presentation="page" />;
      }
      return <PeridotDataWorkspace {...dataWorkspaceProps} />;
    }
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.THEME) {
      return <PeridotThemeWorkspace {...themeWorkspaceProps} />;
    }
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.TUTORIALS) {
      return <PeridotTutorialsWorkspace {...tutorialsWorkspaceProps} />;
    }
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.LEARN_MORE) {
      return <PeridotLearnMoreWorkspace {...learnMoreWorkspaceProps} />;
    }
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.DATA_REQUIRED) {
      return <PeridotDatasetRequiredWorkspace {...datasetRequiredWorkspaceProps} />;
    }
    if (!isPersistentRoute) {
      return (
        <div className="flex h-full flex-col">
          <div className="shrink-0 bg-[var(--title-bar-bg)] py-3 pl-[76px] pr-4 sm:pl-[80px]">
            <MapTitleBar pageTitle={pageTitle} setPageTitle={setPageTitle} />
          </div>
          <MapStage {...mapStageProps} />
        </div>
      );
    }
    return null;
  };

  return (
    <main
      className="relative h-full min-h-0 overflow-hidden"
      data-peridot-workspace-mode={workspaceMode}
    >
      {(keepVisualizationsMounted || isVisualizationRoute) ? (
        <div
          className={workspaceLayerClass(isVisualizationRoute)}
          data-peridot-persistent-workspace="visualizations"
          aria-hidden={isVisualizationRoute ? undefined : 'true'}
        >
          <div
            className="relative h-full overflow-hidden"
            data-peridot-visualizations-with-inspector={isInspectorWorkspaceOpen && isVisualizationRoute ? 'true' : 'false'}
            data-peridot-tutorial-anchor="visualizations-workspace"
          >
            <PeridotVisualizationsWorkspace
              {...visualizationWorkspaceProps}
              suppressFloatingFrameToggles={isInspectorWorkspaceOpen && isVisualizationRoute}
            />
          </div>
        </div>
      ) : null}

      {isExploreRoute ? (
        <div
          className={workspaceLayerClass(isExploreRoute)}
          data-peridot-persistent-workspace="explore"
          aria-hidden={isExploreRoute ? undefined : 'true'}
        >
          <div className="relative h-full overflow-hidden" data-peridot-explore-with-inspector={isInspectorWorkspaceOpen && isExploreRoute ? 'true' : 'false'}>
            <PeridotExploreWorkspace {...exploreWorkspaceProps} />
          </div>
        </div>
      ) : null}

      {((keepSearchMounted || isSearchRoute) && !(isInspectorWorkspaceOpen && evidenceTab === 'explore')) ? (
        <div
          className={workspaceLayerClass(isSearchRoute)}
          data-peridot-persistent-workspace="search"
          aria-hidden={isSearchRoute ? undefined : 'true'}
        >
          <div className="relative h-full overflow-hidden" data-peridot-search-with-inspector={isInspectorWorkspaceOpen && isSearchRoute ? 'true' : 'false'}>
            <PeridotSearchWorkspace {...searchWorkspaceProps} />
          </div>
        </div>
      ) : null}

      {!isPersistentRoute ? renderTransientWorkspace() : null}
      {inspectorWorkspaceOverlay}
    </main>
  );
}

export default function EuropeNetworkMapApp() {
  // ------------------------------------------------------------
  // Current data source
  // ------------------------------------------------------------
  const [peridotFileLabel, setPeridotFileLabel] = useState('No data selected');
  const [peridotValidationSummary, setPeridotValidationSummary] = useState(null);
  const [isPeridotValidationModalOpen, setIsPeridotValidationModalOpen] = useState(false);
  const [peridotNormalizedData, setPeridotNormalizedData] = useState(null);
  const [columnMappingStaging, setColumnMappingStaging] = useState(null);
  // Preserve the original uploaded source + accepted mapping configuration so
  // researchers can reopen and revise mapped roles without re-uploading the file.
  // This is intentionally separate from transient `columnMappingStaging`: cancelling
  // an edit abandons only the draft edit, never the currently active dataset.
  const [activeMappedDataSource, setActiveMappedDataSource] = useState(null);
  const [isColumnMappingModalOpen, setIsColumnMappingModalOpen] = useState(false);
  const [isSampleChooserOpen, setIsSampleChooserOpen] = useState(false);
  const [sampleLoadingId, setSampleLoadingId] = useState('');
  const [pendingTutorialSampleSelection, setPendingTutorialSampleSelection] = useState(false);

  // ------------------------------------------------------------
  // Workspace routing state
  // ------------------------------------------------------------
  // Home, Data, Visualizations, Explore, Learn More, Search, and Theme render
  // as full workspace modes. Search and Inspector remain internal/compatibility
  // routes because the simplified product menu now presents a smaller stack.
  const [workspaceMode, setWorkspaceMode] = useState(DEFAULT_PERIDOT_WORKSPACE_MODE);
  const { targetRef: fullscreenWorkspaceRef, controls: fullscreenControls } = usePeridotFullscreen(
    [PERIDOT_WORKSPACE_MODES.VISUALIZATIONS, PERIDOT_WORKSPACE_MODES.INSPECTOR].includes(workspaceMode),
  );
  const [datasetRequiredDestination, setDatasetRequiredDestination] = useState('visualize');
  const [visualizationsWorkspacePanel, setVisualizationsWorkspacePanel] = useState('geographic-map');
  const [isTutorialActive, setIsTutorialActive] = useState(false);
  const [tutorialStepIndex, setTutorialStepIndex] = useState(PERIDOT_TUTORIAL_START_INDEX);
  const tutorialReturnFocusRef = useRef(null);
  const [hasInitializedVisualizations, setHasInitializedVisualizations] = useState(false);
  const [hasInitializedSearch, setHasInitializedSearch] = useState(false);
  const [transitionState, setTransitionState] = useState({ active: false, label: 'Opening…' });
  const transitionSequenceRef = useRef(0);
  const transitionFrameIdsRef = useRef([]);
  const transitionTimerRef = useRef(null);

  const clearPeridotTransitionSchedule = () => {
    transitionFrameIdsRef.current.forEach((frameId) => window.cancelAnimationFrame(frameId));
    transitionFrameIdsRef.current = [];
    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
  };

  useEffect(() => () => {
    transitionSequenceRef.current += 1;
    clearPeridotTransitionSchedule();
  }, []);

  useEffect(() => {
    if ([PERIDOT_WORKSPACE_MODES.VISUALIZATIONS, PERIDOT_WORKSPACE_MODES.INSPECTOR].includes(workspaceMode)) {
      setHasInitializedVisualizations(true);
    }
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.SEARCH) {
      setHasInitializedSearch(true);
    }
  }, [workspaceMode]);

  const setResolvedWorkspaceMode = (nextMode) => {
    setWorkspaceMode((currentMode) => resolvePeridotWorkspaceMode(nextMode, currentMode));
  };

  // ------------------------------------------------------------
  // User interaction and view state
  // ------------------------------------------------------------
  const [showLabels, setShowLabels] = useState(true);
  const [search, setSearch] = useState('');
  const [personFilter, setPersonFilter] = useState('');
  const [placeFilter, setPlaceFilter] = useState('');
  const [routePlaceFilter, setRoutePlaceFilter] = useState('');
  const [routePeopleFilter, setRoutePeopleFilter] = useState('');
  const [capabilityFilters, setCapabilityFilters] = useState([]);
  const [structuredCriteria, setStructuredCriteria] = useState([]);
  // Explicit cross-workspace draft handoff; never applies a global filter.
  const [inspectorExploreDraft, setInspectorExploreDraft] = useState(null);
  const [selectedSelection, setSelectedSelection] = useState(null);
  const [inspectorPresentationMode, setInspectorPresentationMode] = useState(
    INSPECTOR_PRESENTATION_MODES.CLOSED,
  );
  const [inspectorHistory, setInspectorHistory] = useState([]);
  const inspectorNavigationRef = useRef(false);
  const [hoveredEdgeId, setHoveredEdgeId] = useState('');
  const [hoveredNodeId, setHoveredNodeId] = useState('');
  const [hoverCard, setHoverCard] = useState(null);

  // Registered pair selections retain their exact mapped definition and
  // contributing rows. They are not reconstructed from a visual edge ID or
  // from endpoint names, which may represent several distinct relationships.
  const openInspectorMappedConnection = (entry) => {
    if (!entry || !Array.isArray(entry.records)) return;
    if (selectedSelection) setInspectorHistory((previous) => [...previous, selectedSelection]);
    inspectorNavigationRef.current = true;
    setInspectorPresentationMode(INSPECTOR_PRESENTATION_MODES.WORKSPACE);
    setIsSidePanelOpen(false);
    setActivePanelTab('inspector');
    setSelectedSelection({
      ...entry,
      kind: 'registered-connection',
      mappedConnectionKind: entry.kind,
      id: `registered-connection:${entry.kind}:${entry.sourceId || entry.source}:${entry.targetId || entry.target}:${entry.relationshipType || ''}:${entry.direction}:${entry.sourceRole || ''}:${entry.targetRole || ''}`,
      // Never mistake a geographic origin/destination for an individual.
      endpointType: entry.kind === 'place' ? 'place' : 'person',
      label: `${entry.source} ${entry.direction === 'directed' ? '→' : '—'} ${entry.target}`,
      letterMetadata: [...entry.records],
      count: entry.occurrences,
    });
    setShowAllLinkedLetters(false);
  };

  const openInspectorPersonDetail = (name, entityId = '') => {
    if (!name && !entityId) return;
    if (selectedSelection) {
      setInspectorHistory((prev) => [...prev, selectedSelection]);
    }
    inspectorNavigationRef.current = true;
    setInspectorPresentationMode(INSPECTOR_PRESENTATION_MODES.WORKSPACE);
    setIsSidePanelOpen(false);
    setActivePanelTab('inspector');
    setSelectedSelection({ kind: 'person-detail', name, entityId: String(entityId || '').trim() });
    setShowAllLinkedLetters(false);
  };

  const openInspectorPlaceDetail = (label) => {
    if (!label) return;
    if (selectedSelection) {
      setInspectorHistory((prev) => [...prev, selectedSelection]);
    }
    inspectorNavigationRef.current = true;
    setInspectorPresentationMode(INSPECTOR_PRESENTATION_MODES.WORKSPACE);
    setIsSidePanelOpen(false);
    setActivePanelTab('inspector');
    setSelectedSelection({ kind: 'place-detail', label });
    setShowAllLinkedLetters(false);
  };

  const openInspectorLetterDetail = (letter, index = 0) => {
    if (!letter) return;
    if (selectedSelection) {
      setInspectorHistory((prev) => [...prev, selectedSelection]);
    }
    const uniqueId = getLinkedLetterUniqueId(letter, index);
    inspectorNavigationRef.current = true;
    setInspectorPresentationMode(INSPECTOR_PRESENTATION_MODES.WORKSPACE);
    setIsSidePanelOpen(false);
    setActivePanelTab('inspector');
    setSelectedSelection({
      kind: 'letter-detail',
      id: `letter-detail:${uniqueId}:${index}`,
      label: uniqueId,
      detailLabel: uniqueId,
      letter,
      index,
    });
    setShowAllLinkedLetters(false);
  };

  const prepareInspectorExploreSearch = (field, value) => {
    const normalized = String(value || '').trim();
    if (!normalized || !['person', 'place', 'keyword'].includes(field)) return;
    setInspectorExploreDraft((previous) => ({ field, value: normalized, id: (previous?.id || 0) + 1 }));
    // Preserve the current selection for return navigation, but dismiss its
    // overlay while the researcher edits (and decides whether to Apply) a query.
    setInspectorPresentationMode(INSPECTOR_PRESENTATION_MODES.CLOSED);
    setShowRightSidebar(false);
    setIsSidePanelOpen(false);
    setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.SEARCH);
  };

  const openInspectorSearchResult = (result) => {
    const row = result?.row || result?.letter || null;
    if (!row) return;
    openInspectorLetterDetail(row, result?.index || 0);
  };

  // Jumping to an earlier breadcrumb is equivalent to repeated Back actions:
  // discard the forward branch and retain the trail up to the visited item.
  const jumpToInspectorHistory = (index) => {
    if (index < 0 || index >= inspectorHistory.length) return;
    const entry = inspectorHistory[index];
    inspectorNavigationRef.current = true;
    setSelectedSelection(entry);
    setInspectorHistory(inspectorHistory.slice(0, index));
    setShowAllLinkedLetters(false);
    setInspectorPresentationMode(INSPECTOR_PRESENTATION_MODES.WORKSPACE);
  };

  const goBackInspector = () => {
    setInspectorHistory((prev) => {
      if (!prev.length) return prev;
      const previous = prev[prev.length - 1];
      inspectorNavigationRef.current = true;
      if (inspectorPresentationMode === INSPECTOR_PRESENTATION_MODES.WORKSPACE || inspectorPresentationMode === INSPECTOR_PRESENTATION_MODES.EMPTY_WORKSPACE) {
        setInspectorPresentationMode(INSPECTOR_PRESENTATION_MODES.WORKSPACE);
        setIsSidePanelOpen(false);
      } else {
        setShowRightSidebar(true);
      }
      setSelectedSelection(previous);
      setShowAllLinkedLetters(false);
      return prev.slice(0, -1);
    });
  };

  useEffect(() => {
    if (!inspectorNavigationRef.current) {
      if (!selectedSelection || ['node', 'edge', 'cluster', 'timeline-event'].includes(selectedSelection.kind)) {
        setInspectorHistory([]);
      }
    }
    inspectorNavigationRef.current = false;
  }, [selectedSelection]);

  // A separate chronology session belongs to each Map, Network, and Charts
  // visualization. The shared chronology dock remains one presentation
  // component; switching views must not transplant its controls or playhead.
  // Timeline II retains its calendar-day controller and is consolidated in a
  // separate pass to avoid changing its packing and animation lifecycle here.
  const createIndexedChronologySession = () => ({
    timelineMode: 'range',
    isPlaying: false,
    rangeStart: 0,
    rangeEnd: null, // Indexed projection retained for legacy filtering until pass C.
    calendarWindowStart: null, // Null pair means full padded dataset domain.
    calendarWindowEnd: null,
    playbackIndex: -1,
    playbackSpeed: 700,
    timelinePlaybackMode: PERIDOT_TIMELINE_PLAYBACK_MODES.CUMULATIVE,
  });
  // Timeline II has its own Gregorian-day controller. Save its session in a ref
  // rather than App state: a playback frame must not rerender the whole app or
  // rebuild expensive geographic/force calculations. A new mapped dataset
  // increments this identity; Search filters and visualization navigation do not.
  const timelineIIDatasetIdentityRef = useRef({dataset: peridotNormalizedData, revision: 0});
  if (timelineIIDatasetIdentityRef.current.dataset !== peridotNormalizedData) {
    timelineIIDatasetIdentityRef.current = {
      dataset: peridotNormalizedData,
      revision: timelineIIDatasetIdentityRef.current.revision + 1,
    };
  }
  const timelineIIDatasetRevision = timelineIIDatasetIdentityRef.current.revision;
  const timelineIISavedSessionRef = useRef(null);
  const restoreTimelineIISession = timelineIISavedSessionRef.current?.revision === timelineIIDatasetRevision
    ? timelineIISavedSessionRef.current.session : null;
  const saveTimelineIISession = (session, sourceRevision) => {
    // A departing old-dataset component cannot replace a new dataset's state,
    // even when React updates its callback props before unmount cleanup.
    if (sourceRevision !== timelineIIDatasetIdentityRef.current.revision) return;
    timelineIISavedSessionRef.current = {revision: sourceRevision, session};
  };
  const [indexedChronologySessions, setIndexedChronologySessions] = useState(() => ({
    'geographic-map': createIndexedChronologySession(),
    'force-directed': createIndexedChronologySession(),
    analytics: createIndexedChronologySession(),
  }));
  const chronologySessionKey = visualizationsWorkspacePanel === 'force-directed'
    ? 'force-directed'
    : visualizationsWorkspacePanel === 'analytics'
      ? 'analytics'
      : 'geographic-map';
  const activeChronologySession = indexedChronologySessions[chronologySessionKey];
  // React-compatible setter facade. Functional updates apply to the stored
  // session even when a playback timer advances its index asynchronously.
  const updateChronologySetting = (field, value) => {
    setIndexedChronologySessions((previous) => {
      const current = previous[chronologySessionKey];
      const oldValue = current[field];
      const nextValue = typeof value === 'function' ? value(oldValue) : value;
      return Object.is(nextValue, oldValue) ? previous : {
        ...previous,
        [chronologySessionKey]: { ...current, [field]: nextValue },
      };
    });
  };
  const timelineMode = activeChronologySession.timelineMode;
  const setTimelineMode = (value) => updateChronologySetting('timelineMode', value);
  const isPlaying = activeChronologySession.isPlaying;
  const setIsPlaying = (value) => updateChronologySetting('isPlaying', value);
  const rangeStart = activeChronologySession.rangeStart;
  const setRangeStart = (value) => updateChronologySetting('rangeStart', value);
  const setRangeEnd = (value) => updateChronologySetting('rangeEnd', value);
  const calendarWindowStart = activeChronologySession.calendarWindowStart;
  const calendarWindowEnd = activeChronologySession.calendarWindowEnd;
  // Save the continuous navigation window AND its temporary indexed data-scope
  // projection in one React update. Other visualization sessions are untouched.
  const setCalendarWindow = (startDay, endDay, projectedStart, projectedEnd) => {
    setIndexedChronologySessions((previous) => {
      const session = previous[chronologySessionKey];
      return { ...previous, [chronologySessionKey]: {
        ...session,
        calendarWindowStart: startDay,
        calendarWindowEnd: endDay,
        rangeStart: projectedStart,
        rangeEnd: projectedEnd,
        timelineMode: 'range',
        isPlaying: false,
        playbackIndex: -1,
      } };
    });
  };
  const playbackIndex = activeChronologySession.playbackIndex;
  const setPlaybackIndex = (value) => updateChronologySetting('playbackIndex', value);
  const playbackSpeed = activeChronologySession.playbackSpeed;
  const setPlaybackSpeed = (value) => updateChronologySetting('playbackSpeed', value);
  const timelinePlaybackMode = activeChronologySession.timelinePlaybackMode;
  const setTimelinePlaybackMode = (value) => updateChronologySetting('timelinePlaybackMode', value);
  const [enabledTemporalRoles, setEnabledTemporalRoles] = useState([]);

  useEffect(() => {
    // Leaving a view pauses its playback; neither its playhead nor its clamps
    // are reset. Pausing all sessions also avoids background playback when the
    // researcher moves to Data, Explore, or Timeline II.
    setIndexedChronologySessions((previous) => {
      if (!Object.values(previous).some((session) => session.isPlaying)) return previous;
      return Object.fromEntries(Object.entries(previous).map(([key, session]) => [
        key, session.isPlaying ? { ...session, isPlaying: false } : session,
      ]));
    });
  }, [workspaceMode, visualizationsWorkspacePanel]);
  const [showAllLinkedLetters, setShowAllLinkedLetters] = useState(false);
  const [expandedLetterSections, setExpandedLetterSections] = useState({});
  const [viewMode, setViewMode] = useState('person');
  // Accepted geographic projection following the Phase 1A visual comparison.
  // Keep this fixed for the viewport compatibility and map-tile prototypes.
  const geographicProjectionMode = PERIDOT_PROJECTION_WEB_MERCATOR;
  const [personLayoutMode, setPersonLayoutMode] = useState('geographic');
  const [geographicAnchorSettings, setGeographicAnchorSettings] = useState({
    selectedRoles: [],
    includeMostFrequent: true,
  });
  const [geographicRelationshipLineSettings, setGeographicRelationshipLineSettings] = useState({
    lineAnchorRule: 'event-location',
    fallbackRule: 'most-frequent',
  });
  const [geographicNodeLabelSettings, setGeographicNodeLabelSettings] = useState({
    showPlaces: true,
    showEntities: false,
  });
  const [geographicCartoStyle, setGeographicCartoStyle] = useState('rastertiles/voyager');

  
  // CONTROL PANEL OPEN/CLOSED STATE FOR INDIVIDUAL SECTIONS
  // These booleans control whether each accordion-like section renders its body.
  // They are separate from `showLeftSidebar`, which controls whether the entire
  // left panel subtree renders at all.
  const [showDataInputsPanel, setShowDataInputsPanel] = useState(true);
  const [showVisualizationTypePanel, setShowVisualizationTypePanel] = useState(false);
  const [showDisplayControlsPanel, setShowDisplayControlsPanel] = useState(false);
  const [showTimelinePanel, setShowTimelinePanel] = useState(false);
  const [showExportPanel, setShowExportPanel] = useState(false);
  const [showSummaryPanel, setShowSummaryPanel] = useState(false);
  const [showThemePanel, setShowThemePanel] = useState(false);
  // MASTER SIDE PANEL STATE
  // The side panel now has two separate concepts:
  // - isSidePanelOpen controls whether the shared panel shell is open.
  // - activePanelTab controls which tab the open shell displays.
  // Existing panel components still receive show/set props for compatibility,
  // but those setters now route through this split model.
  const [isSidePanelOpen, setIsSidePanelOpen] = useState(false);
  const [activePanelTab, setActivePanelTab] = useState('controls');
  const showLeftSidebar = isSidePanelOpen && activePanelTab === 'controls';
  const showRightSidebar = isSidePanelOpen && activePanelTab === 'inspector';

  const resolvePanelToggleValue = (nextValue, currentValue) => (
    typeof nextValue === 'function' ? nextValue(currentValue) : nextValue
  );

  const setShowLeftSidebar = (nextValue) => {
    setIsSidePanelOpen((currentlyOpen) => {
      const currentlyShowingControls = currentlyOpen && activePanelTab === 'controls';
      const shouldOpen = resolvePanelToggleValue(nextValue, currentlyShowingControls);
      if (shouldOpen) {
        setActivePanelTab('controls');
        return true;
      }
      return currentlyShowingControls ? false : currentlyOpen;
    });
  };

  const setShowRightSidebar = (nextValue) => {
    setIsSidePanelOpen((currentlyOpen) => {
      const currentlyShowingInspector = currentlyOpen && activePanelTab === 'inspector';
      const shouldOpen = resolvePanelToggleValue(nextValue, currentlyShowingInspector);
      if (shouldOpen) {
        setInspectorPresentationMode(INSPECTOR_PRESENTATION_MODES.COMPACT);
        setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.VISUALIZATIONS);
        setActivePanelTab('inspector');
        return true;
      }
      if (currentlyShowingInspector) {
        setInspectorPresentationMode(INSPECTOR_PRESENTATION_MODES.CLOSED);
        return false;
      }
      return currentlyOpen;
    });
  };

  const [showInspectorInfo, setShowInspectorInfo] = useState(false);

  // ------------------------------------------------------------
  // Presentation and layout state
  // ------------------------------------------------------------
  const [pageTitle, setPageTitle] = useState('Correspondence Visualizer');
  const [exportStatus, setExportStatus] = useState(null);
  const mapViewportRef = useRef(null);
  // The Map stage mounts conditionally inside the visualization workspace.
  // A ref-only observer effect can run before the stage exists and never retry.
  // Track the actual DOM attachment so measurement follows its lifecycle.
  const [mapViewportElement, setMapViewportElement] = useState(null);
  const registerMapViewport = useCallback((element) => {
    mapViewportRef.current = element; // Preserve the existing map interaction/export ref contract.
    setMapViewportElement(element);
  }, []);
  const geographicMapViewStateRef = useRef(null);
  const forceNetworkViewStateRef = useRef(null);
  const geographicPersonGraphCacheRef = useRef(null);
  const [mapViewportSize, setMapViewportSize] = useState({ width: 0, height: 0 });

  // Appearance-only drafts preview immediately; graph settings remain transactional.
  // App owns both values so navigation does not lose an unapplied preview.
  const [mapAppearance, setMapAppearance] = useState(GRAPH_APPEARANCE_DEFAULTS);
  const [mapAppearanceDraft, setMapAppearanceDraft] = useState(GRAPH_APPEARANCE_DEFAULTS);
  const [mapClustering, setMapClustering] = useState(MAP_CLUSTERING_DEFAULTS);
  const [mapClusteringDraft, setMapClusteringDraft] = useState(MAP_CLUSTERING_DEFAULTS);
  const [networkSettings, setNetworkSettings] = useState(NETWORK_SETTINGS_DEFAULTS);
  const [networkSettingsDraft, setNetworkSettingsDraft] = useState(NETWORK_SETTINGS_DEFAULTS);
  const [networkSpacing, setNetworkSpacing] = useState(NETWORK_SPACING.defaultValue);
  const [networkFollowPlayback, setNetworkFollowPlayback] = useState(true);
  const zoomTuning = useMemo(() => ({
    ...graphAppearanceTuning(
    visualizationsWorkspacePanel === 'geographic-map' ? mapAppearanceDraft : networkSettingsDraft.appearance
  ),
    ...mapClusteringTuning(visualizationsWorkspacePanel === 'geographic-map' ? mapClusteringDraft : networkSettingsDraft.clustering),
  }), [visualizationsWorkspacePanel, mapAppearanceDraft, mapClusteringDraft, networkSettingsDraft]);
  const [themeTuning, setThemeTuning] = useState(THEME_DEFAULTS);
  const [themePresetKey, setThemePresetKey] = useState('peridot');

  const playbackSpeedOptions = [
    { label: 'Very Slow', value: 1200 },
    { label: 'Slow', value: 700 },
    { label: 'Medium', value: 350 },
    { label: 'Fast', value: 175 },
    { label: 'Very Fast', value: 90 },
  ];

  // ------------------------------------------------------------
  // Derived theme variables
  // ------------------------------------------------------------
  const themeStyleVars = useMemo(() => {
    const vars = {};
    Object.entries(themeTuning).forEach(([key, value]) => {
      const kebab = key.replace(/([A-Z])/g, '-$1').toLowerCase();
      vars[`--${kebab}`] = value;
    });
    return vars;
  }, [themeTuning]);

  // ------------------------------------------------------------
  // Parsed and normalized source tables
  // ------------------------------------------------------------
  // No dataset is preloaded. A new visitor sees an empty application state until
  // they explicitly choose a built-in sample or upload their own source file.
  const geographyRows = useMemo(
    () => (peridotNormalizedData ? peridotNormalizedData.normalizedRows : []),
    [peridotNormalizedData]
  );
  const normalizedLetters = useMemo(
    () => (peridotNormalizedData ? peridotNormalizedData.normalizedLetters : []),
    [peridotNormalizedData]
  );
  const normalizedPersonMetadata = useMemo(
    () => (peridotNormalizedData ? peridotNormalizedData.normalizedPersonMetadata : []),
    [peridotNormalizedData]
  );
  const personMetadataByName = useMemo(() => {
    const map = new Map();
    normalizedPersonMetadata.forEach((row) => {
      if (!map.has(row.person)) map.set(row.person, row);
    });
    return map;
  }, [normalizedPersonMetadata]);
  const personMetadataById = useMemo(() => {
    const map = new Map();
    normalizedPersonMetadata.forEach((row) => {
      const entityId = String(row?.canonicalEntityId || row?.id || '').trim();
      if (entityId && !map.has(entityId)) map.set(entityId, row);
    });
    return map;
  }, [normalizedPersonMetadata]);
  const { places, normalizedRows } = useMemo(
    () => (peridotNormalizedData ? {
      places: peridotNormalizedData.places,
      normalizedRows: peridotNormalizedData.normalizedRows,
    } : normalizeGeographyRows(geographyRows)),
    [peridotNormalizedData, geographyRows]
  );

  const entityDisplayLabelById = useMemo(
    () => buildPeridotCanonicalEntityDisplayLabelMap(peridotNormalizedData?.canonicalDataset),
    [peridotNormalizedData?.canonicalDataset],
  );
  const entityEvidenceById = useMemo(
    () => buildPeridotCanonicalEntityEvidenceMap(peridotNormalizedData?.canonicalDataset),
    [peridotNormalizedData?.canonicalDataset],
  );

  /*
   * Search records preserve every geographic field required by maps and graphs,
   * while attaching metadata only when Peridot can establish an exact source-row
   * relationship. Search, Results, and Refine must share this enriched row
   * collection; using normalizedRows directly would silently omit linked
   * Language, Archival collection, and custom-field values from Refine.
   */
  const searchRecords = useMemo(
    () => buildPeridotSearchRecords(normalizedRows, normalizedLetters, {
      allowValidatedParallelRows: !peridotNormalizedData,
      canonicalDataset: peridotNormalizedData?.canonicalDataset || null,
      canonicalEvidenceAuthoritative: normalizedRows.some((row) => Boolean(row?.generalizedObservation)),
    }),
    [normalizedRows, normalizedLetters, peridotNormalizedData],
  );
  const searchFilterSuggestions = useMemo(() => buildSearchFilterSuggestions(searchRecords), [searchRecords]);

  // Geographic person-map controls intentionally derive their available place
  // roles from the full mapped Search dataset rather than the current
  // Timeline/Search/playback scope. The choices remain stable while the
  // researcher filters or animates the visualization; the resolved geographic
  // anchors themselves still come from the current visualization row scope.
  const geographicAnchorDatasetSemantics = useMemo(
    () => derivePeridotEntityNetworkSemantics(searchRecords, { entityLabelById: entityDisplayLabelById }),
    [searchRecords, entityDisplayLabelById]
  );
  const geographicAnchorRoleOptions = useMemo(
    () => getPeridotGeographicAnchorRoles(geographicAnchorDatasetSemantics.locations),
    [geographicAnchorDatasetSemantics]
  );

  // Until mapping-time anchor defaults are added, preserve the existing
  // geographic People Network convention as the compatibility default: one
  // representative most-frequent place. Dataset changes reset the temporary
  // visualization override so settings cannot leak from one upload into another.
  useEffect(() => {
    setMapAppearance(GRAPH_APPEARANCE_DEFAULTS);
    setMapAppearanceDraft(GRAPH_APPEARANCE_DEFAULTS);
    setMapClustering(MAP_CLUSTERING_DEFAULTS);
    setMapClusteringDraft(MAP_CLUSTERING_DEFAULTS);
    setNetworkSettings(NETWORK_SETTINGS_DEFAULTS);
    setNetworkSettingsDraft(NETWORK_SETTINGS_DEFAULTS);
    setNetworkSpacing(NETWORK_SPACING.defaultValue);
    setNetworkFollowPlayback(true);
    setGeographicAnchorSettings({ selectedRoles: [], includeMostFrequent: true });
    setGeographicRelationshipLineSettings({
      lineAnchorRule: 'event-location',
      fallbackRule: 'most-frequent',
    });
    setGeographicNodeLabelSettings({ showPlaces: true, showEntities: false });
    geographicMapViewStateRef.current = null;
    forceNetworkViewStateRef.current = null;
    geographicPersonGraphCacheRef.current = null;
  }, [searchRecords]);

  const applyGeographicMapSettings = (nextSettings = {}) => {
    setGeographicAnchorSettings({
      selectedRoles: Array.from(new Set(
        (Array.isArray(nextSettings.selectedRoles) ? nextSettings.selectedRoles : [])
          .map((role) => String(role || '').trim())
          .filter(Boolean)
      )),
      includeMostFrequent: Boolean(nextSettings.includeMostFrequent),
    });
    setGeographicRelationshipLineSettings({
      lineAnchorRule: nextSettings.lineAnchorRule || 'event-location',
      fallbackRule: nextSettings.lineFallbackRule || 'most-frequent',
    });
    setGeographicNodeLabelSettings({
      showPlaces: nextSettings.showPlaceLabels !== false,
      showEntities: Boolean(nextSettings.showEntityLabels),
    });
    setGeographicCartoStyle(nextSettings.cartoStyle || 'rastertiles/voyager');
  };

  // ------------------------------------------------------------
  // Timeline / filter / playback scope contract
  // ------------------------------------------------------------
  // `normalizedRows` is the loaded dataset after parsing, validation, and
  // normalization. It is intentionally the broadest row scope in the app.
  //
  // Search scope and visualization scope deliberately diverge after committed
  // filters are applied:
  // 1. `timelineWindowRows` applies the global timeline range when Timeline is
  //    not in "all dates" mode.
  // 2. `filteredRowsForActiveFilters` applies committed Search & Filter
  //    conditions on top of that timeline window. This is the authoritative
  //    scope for Advanced Search Results and Refine facets.
  // 3. `selectedRowsForPlayback` derives assertion-level temporal entries from that committed scope and sorts them into playback order.
  // 4. `filteredRowsByTime` deduplicates active temporal entries back to rows and applies only current playback progress. It is the
  //    narrower scope for graph/map/network rendering and visualization export.
  //
  // Playback must never redefine Search Results or Refine. Moving the playback
  // scrubber may change visible map/network content, but it must not change the
  // count, rows, or facets of the already committed Search scope.
  //
  // Inspector entity/place dossiers consume `filteredRowsForActiveFilters` so
  // playback animation cannot silently shrink an evidence profile. Analytics
  // keeps playback-visible dated rows but restores Search-filtered rows that have
  // no usable temporal position. Its local date controls can therefore constrain
  // dated records without silently discarding undated evidence.
  const availableTemporalRoles = useMemo(() => getAvailableTemporalRoles(searchRecords), [searchRecords]);
  const temporalRoleSignature = availableTemporalRoles.join('\u0001');

  // A newly loaded/mapped dataset starts with every positionable temporal role
  // enabled. T3 keeps the selection dataset-derived rather than hard-coding
  // historian-specific role names such as Creation date or Lifespan.
  useEffect(() => {
    setEnabledTemporalRoles(availableTemporalRoles);
    // Reconfigured temporal roles must not leave a stale playback index in
    // another visualization's session.
    setIndexedChronologySessions((previous) => Object.fromEntries(
      Object.entries(previous).map(([key, session]) => [
        key, { ...session, isPlaying: false, playbackIndex: -1 },
      ])
    ));
  }, [temporalRoleSignature]);

  const enabledTemporalRoleSet = useMemo(() => new Set(enabledTemporalRoles), [enabledTemporalRoles]);
  // Ruler extent is based on all positionable date roles in the complete
  // dataset. Disabling a playback role must not shrink the historical domain;
  // the role selection is still applied when deciding which events can play.
  const timelineMonths = useMemo(() => buildTimelineMonths(searchRecords), [searchRecords]);

  // `timelineMonths` comes from the complete mapped dataset, not the
  // current Search result or playback selection. A null range end means the
  // session has never been adjusted: its initial end tracks the actual full
  // dataset domain without resetting the other sessions on navigation.
  const rangeEnd = activeChronologySession.rangeEnd ?? Math.max(0, timelineMonths.length - 1);
  useEffect(() => {
    // Clamp saved indices if the available chronology actually changes. Do
    // not reset to the full range merely because the researcher changes tabs.
    setIndexedChronologySessions((previous) => {
      const last = Math.max(0, timelineMonths.length - 1);
      let changed = false;
      const next = Object.fromEntries(Object.entries(previous).map(([key, session]) => {
        const start = Math.min(session.rangeStart, last);
        const end = session.rangeEnd === null ? null : Math.min(Math.max(start, session.rangeEnd), last);
        if (start === session.rangeStart && end === session.rangeEnd) return [key, session];
        changed = true;
        return [key, { ...session, rangeStart: start, rangeEnd: end, playbackIndex: -1, isPlaying: false }];
      }));
      return changed ? next : previous;
    });
  }, [timelineMonths.length]);

  // Entity relationships can be structural and therefore legitimately lack a
  // usable Timeline position (genealogy parent/partner assertions are the
  // clearest example). Keep a Search-filtered pre-Timeline relationship scope
  // here so those structural rows can be restored explicitly later. Dated,
  // Timeline-positionable relationships must still obey the active Timeline
  // range and playback state; this broader scope is never passed directly to
  // the geographic People Network.
  const entityRelationshipStructureRows = useMemo(() => {
    return filterRowsBySearchAndEntity(searchRecords, {
      searchQuery: search,
      personQuery: personFilter,
      placeQuery: placeFilter,
      routePlaceQuery: routePlaceFilter,
      routePeopleQuery: routePeopleFilter,
      capabilityFilters,
      structuredCriteria,
      countRows: searchRecords,
    });
  }, [searchRecords, search, personFilter, placeFilter, routePlaceFilter, routePeopleFilter, capabilityFilters, structuredCriteria]);

  const inspectorStructuralRelationshipRows = useMemo(() => (
    entityRelationshipStructureRows.filter((row) => (
      getPeridotRowEntityRelationships(row).length > 0
      && !getRowPrimaryTemporalDisplay(row)
    ))
  ), [entityRelationshipStructureRows]);

  // One unfiltered source-supported domain governs the Timeline and every
  // Map/Network/Charts chronology dock. Search and playback cannot resize it.
  const chronologySourceBounds = useMemo(() => (
    chronologySourceBoundsFromEntries(buildTimelineEntries(searchRecords))
  ), [searchRecords]);

  const timelineWindowRows = useMemo(() => {
    // Exact day-coordinate filtering starts only after a researcher adjusts
    // the continuous window. A new/Reset session retains the established full
    // dataset handling, including role-selection and undated-row semantics.
    if (Number.isFinite(calendarWindowStart) && Number.isFinite(calendarWindowEnd)) {
      return filterRowsByTimelineCalendarWindow(searchRecords, timelineMode, calendarWindowStart, calendarWindowEnd, {
        enabledRoles: enabledTemporalRoleSet,
      });
    }
    return filterRowsByTimelineWindow(searchRecords, timelineMode, timelineMonths, rangeStart, rangeEnd, {
      enabledRoles: enabledTemporalRoleSet,
    });
  }, [searchRecords, timelineMode, timelineMonths, rangeStart, rangeEnd,
      calendarWindowStart, calendarWindowEnd, enabledTemporalRoleSet]);

  const filteredRowsForActiveFilters = useMemo(() => {
    return filterRowsBySearchAndEntity(timelineWindowRows, {
      searchQuery: search,
      personQuery: personFilter,
      placeQuery: placeFilter,
      routePlaceQuery: routePlaceFilter,
      routePeopleQuery: routePeopleFilter,
      capabilityFilters,
      structuredCriteria,
      countRows: searchRecords,
    });
  }, [timelineWindowRows, search, personFilter, placeFilter, routePlaceFilter, routePeopleFilter, capabilityFilters, structuredCriteria]);

  const playbackWindowBounds = useMemo(() => (
    timelineMode !== 'range' ? null
      : Number.isFinite(calendarWindowStart) && Number.isFinite(calendarWindowEnd)
        ? chronologyWindowSortBounds(calendarWindowStart, calendarWindowEnd)
        : getTimelineRangeSortBounds(timelineMonths, rangeStart, rangeEnd)
  ), [timelineMode, timelineMonths, rangeStart, rangeEnd, calendarWindowStart, calendarWindowEnd]);

  const selectedRowsForPlayback = useMemo(() => {
    return buildPlaybackRows(filteredRowsForActiveFilters, {
      enabledRoles: enabledTemporalRoleSet,
      windowStart: playbackWindowBounds?.start ?? null,
      windowEnd: playbackWindowBounds?.end ?? null,
      playbackMode: timelinePlaybackMode,
    });
  }, [filteredRowsForActiveFilters, enabledTemporalRoleSet, playbackWindowBounds, timelinePlaybackMode]);

  useEffect(() => {
    if (!isPlaying || !selectedRowsForPlayback.length) return undefined;
    const timer = window.setInterval(() => {
      setPlaybackIndex((current) => {
        const next = current + 1;
        if (next >= selectedRowsForPlayback.length) {
          setIsPlaying(false);
          return selectedRowsForPlayback.length - 1;
        }
        return next;
      });
    }, playbackSpeed);
    return () => window.clearInterval(timer);
  }, [isPlaying, selectedRowsForPlayback, playbackSpeed]);

  const filteredRowsByTime = useMemo(() => {
    return filterRowsForPlayback(filteredRowsForActiveFilters, selectedRowsForPlayback, playbackIndex, {
      playbackMode: timelinePlaybackMode,
    });
  }, [filteredRowsForActiveFilters, playbackIndex, selectedRowsForPlayback, timelinePlaybackMode]);

  // Geographic People Network relationship scope follows the same temporal
  // contract as the visible visualization rows, with one deliberate exception:
  // explicit relationship rows that cannot be positioned on Timeline remain as
  // structural context because Peridot has no temporal evidence with which to
  // exclude them. This prevents undated genealogy structure from disappearing
  // without allowing dated out-of-range relationships to leak back in.
  const nonPositionableStructuralRelationshipRows = useMemo(
    () => entityRelationshipStructureRows.filter((row) => (
      getPeridotRowEntityRelationships(row).length > 0
      && !getRowTimelineCapability(row).timelineReady
    )),
    [entityRelationshipStructureRows]
  );
  const geographicRelationshipRows = useMemo(
    () => Array.from(new Set([
      ...filteredRowsByTime,
      ...nonPositionableStructuralRelationshipRows,
    ])),
    [filteredRowsByTime, nonPositionableStructuralRelationshipRows]
  );
  const geographicAvailabilityRelationshipRows = useMemo(
    () => Array.from(new Set([
      ...filteredRowsForActiveFilters,
      ...nonPositionableStructuralRelationshipRows,
    ])),
    [filteredRowsForActiveFilters, nonPositionableStructuralRelationshipRows]
  );

  // Analytics treats records with no usable temporal position as legitimate
  // non-temporal evidence rather than silently dropping them at the global
  // Timeline boundary. Search criteria still apply because these rows come from
  // the pre-Timeline committed Search scope. Dated rows continue to obey both
  // the global Timeline window and playback visibility.
  const undatedAnalyticsRows = useMemo(
    () => entityRelationshipStructureRows.filter((row) => !getRowTimelineCapability(row).timelineReady),
    [entityRelationshipStructureRows]
  );
  const analyticsAvailabilityRows = useMemo(
    () => Array.from(new Set([...filteredRowsForActiveFilters, ...undatedAnalyticsRows])),
    [filteredRowsForActiveFilters, undatedAnalyticsRows]
  );
  const analyticsRows = useMemo(
    () => Array.from(new Set([...filteredRowsByTime, ...undatedAnalyticsRows])),
    [filteredRowsByTime, undatedAnalyticsRows]
  );

  // ------------------------------------------------------------
  // Graph derivations
  // ------------------------------------------------------------
  const aggregatedEdges = useMemo(() => aggregateEdgesFromRows(filteredRowsByTime, normalizedLetters), [filteredRowsByTime, normalizedLetters]);

  // Edge counts remain available for visual encoding and inspection, but the
  // legacy global minimum-weight threshold has been retired. Count-based
  // refinement now lives in explicit Structured Search criteria.
  const filteredAggregatedEdges = aggregatedEdges;

  const placeIdsInUse = useMemo(() => {
    const ids = new Set();
    filteredAggregatedEdges.forEach((edge) => {
      ids.add(edge.sourcePlaceId);
      ids.add(edge.targetPlaceId);
    });
    return ids;
  }, [filteredAggregatedEdges]);

  const filteredPlaces = useMemo(
    () => (placeIdsInUse.size ? places.filter((place) => placeIdsInUse.has(place.id)) : places),
    [places, placeIdsInUse]
  );
  const geographicGraph = useMemo(
    () => buildGraph(filteredPlaces, filteredAggregatedEdges, mapViewportSize.width, mapViewportSize.height, geographicProjectionMode),
    [filteredPlaces, filteredAggregatedEdges, mapViewportSize.width, mapViewportSize.height, geographicProjectionMode]
  );
  // Force layout is intentionally expensive (hundreds of synchronous D3 ticks).
  // Do not compute it merely because Force Directed was the last selected person
  // layout while the researcher is viewing Maps, Charts, Search, or another
  // workspace. A lightweight semantic graph is sufficient for off-stage
  // Inspector/export fallbacks; geometry is derived only for the active person
  // visualization.
  const isGeographicMapGeometryActive = workspaceMode === PERIDOT_WORKSPACE_MODES.VISUALIZATIONS
    && visualizationsWorkspacePanel === 'geographic-map'
    && viewMode === 'geographic';
  const isForceNetworkGeometryActive = workspaceMode === PERIDOT_WORKSPACE_MODES.VISUALIZATIONS
    && visualizationsWorkspacePanel === 'force-directed'
    && viewMode === 'person'
    && personLayoutMode === 'force';
  const personGraphLayoutMode = isGeographicMapGeometryActive
    ? 'geographic'
    : isForceNetworkGeometryActive
      ? 'force'
      : 'semantic';
  const semanticPersonGraph = useMemo(() => {
    if (isForceNetworkGeometryActive) return { nodes: [], edges: [] };
    return buildPersonGraph(
      filteredRowsByTime,
      mapViewportSize.width,
      mapViewportSize.height,
      'semantic',
      '',
      { entityLabelById: entityDisplayLabelById }
    );
  }, [
    isForceNetworkGeometryActive,
    filteredRowsByTime,
    mapViewportSize.width,
    mapViewportSize.height,
    entityDisplayLabelById,
  ]);

  // Force geometry belongs to the committed Timeline/Search scope, not to the
  // current playback frame. Playback changes membership and emphasis, but the
  // spatial vocabulary stays fixed so Peridot does not run hundreds of
  // synchronous D3 ticks for every playback step.
  const stableForcePersonGraph = useMemo(() => {
    if (!isForceNetworkGeometryActive) return null;
    // Fixed layout space is independent of measured stage dimensions.
    return buildPersonGraph(
      filteredRowsForActiveFilters,
      NETWORK_LAYOUT_SIZE.width,
      NETWORK_LAYOUT_SIZE.height,
      'force',
      '',
      { entityLabelById: entityDisplayLabelById }
    );
  }, [
    isForceNetworkGeometryActive,
    filteredRowsForActiveFilters,
    entityDisplayLabelById,
  ]);

  const playbackForcePersonGraph = useMemo(() => {
    if (!stableForcePersonGraph) return semanticPersonGraph;

    // The full playback graph is already loaded and laid out. Playback now
    // changes only which pre-existing edge provenance is visible. This avoids
    // rebuilding entity-network semantics, nodes, edges, and force geometry on
    // every timer tick.
    const visibleRowRefs = new Set(filteredRowsByTime);
    const visibleRowIds = new Set(
      filteredRowsByTime.map((row) => row?.id).filter(Boolean)
    );

    const edges = stableForcePersonGraph.edges
      .map((edge) => {
        const provenanceRows = Array.isArray(edge?.rows) && edge.rows.length
          ? edge.rows
          : Array.isArray(edge?.letterMetadata)
            ? edge.letterMetadata
            : [];
        const visibleRows = provenanceRows.filter((row) => (
          visibleRowRefs.has(row)
          || (row?.id && visibleRowIds.has(row.id))
        ));
        if (!visibleRows.length) return null;

        const dates = Array.from(new Set(
          visibleRows
            .map((row) => String(getRowPrimaryTemporalDisplay(row) || '').trim())
            .filter(Boolean)
        ));
        const count = visibleRows.length;

        return {
          ...edge,
          count,
          rows: visibleRows,
          letterMetadata: visibleRows,
          dates,
          width: computePersonEdgeWidth(count),
        };
      })
      .filter(Boolean);

    const visibleNodeIds = new Set();
    const degreeByNodeId = new Map();
    edges.forEach((edge) => {
      if (edge.sourceNodeId) {
        visibleNodeIds.add(edge.sourceNodeId);
        degreeByNodeId.set(
          edge.sourceNodeId,
          (degreeByNodeId.get(edge.sourceNodeId) || 0) + edge.count
        );
      }
      if (edge.targetNodeId) {
        visibleNodeIds.add(edge.targetNodeId);
        degreeByNodeId.set(
          edge.targetNodeId,
          (degreeByNodeId.get(edge.targetNodeId) || 0) + edge.count
        );
      }
    });

    const visibleStableNodes = stableForcePersonGraph.nodes.filter(
      (node) => visibleNodeIds.has(node.id)
    );
    const radiusForPersonDegree = createAdaptiveNodeRadiusScale(
      visibleStableNodes.map((node) => degreeByNodeId.get(node.id) || 0),
      5.5,
      34
    );
    const nodes = visibleStableNodes.map((node) => {
      const degree = degreeByNodeId.get(node.id) || 0;
      return {
        ...node,
        appearances: degree,
        degree,
        radius: radiusForPersonDegree(degree),
      };
    });

    return { nodes, edges };
  }, [filteredRowsByTime, semanticPersonGraph, stableForcePersonGraph]);

  const spacedForcePersonGraph = useMemo(() => isForceNetworkGeometryActive
    ? scaleSettledNetworkGraph(playbackForcePersonGraph, networkSpacing, NETWORK_LAYOUT_SIZE.width, NETWORK_LAYOUT_SIZE.height)
    : null, [isForceNetworkGeometryActive, playbackForcePersonGraph, networkSpacing]);

  const personGraph = useMemo(() => {
    if (personGraphLayoutMode === 'geographic') {
      const cached = geographicPersonGraphCacheRef.current;
      if (
        cached
        && cached.rows === filteredRowsByTime
        && cached.relationshipRows === geographicRelationshipRows
        && cached.width === mapViewportSize.width
        && cached.height === mapViewportSize.height
        && cached.projectionMode === geographicProjectionMode
        && cached.entityLabelById === entityDisplayLabelById
        && cached.anchorSettings === geographicAnchorSettings
        && cached.relationshipLineSettings === geographicRelationshipLineSettings
      ) {
        return cached.graph;
      }

      const graphResult = buildPersonGraph(
        filteredRowsByTime,
        mapViewportSize.width,
        mapViewportSize.height,
        'geographic',
        '',
        {
          relationshipRows: geographicRelationshipRows,
          locationRows: filteredRowsByTime,
          entityLabelById: entityDisplayLabelById,
          geographicAnchorSettings,
          geographicRelationshipLineSettings,
          projectionMode: geographicProjectionMode,
        }
      );
      geographicPersonGraphCacheRef.current = {
        rows: filteredRowsByTime,
        relationshipRows: geographicRelationshipRows,
        width: mapViewportSize.width,
        height: mapViewportSize.height,
        projectionMode: geographicProjectionMode,
        entityLabelById: entityDisplayLabelById,
        anchorSettings: geographicAnchorSettings,
        relationshipLineSettings: geographicRelationshipLineSettings,
        graph: graphResult,
      };
      return graphResult;
    }

    if (personGraphLayoutMode === 'force') {
      return spacedForcePersonGraph;
    }

    return semanticPersonGraph;
  }, [
    personGraphLayoutMode,
    semanticPersonGraph,
    spacedForcePersonGraph,
    filteredRowsByTime,
    geographicRelationshipRows,
    mapViewportSize.width,
    mapViewportSize.height,
    entityDisplayLabelById,
    geographicAnchorSettings,
    geographicRelationshipLineSettings,
    geographicProjectionMode,
  ]);
  const unifiedGeographicGraph = useMemo(() => {
    // Generalized entity/place semantics are authoritative whenever they can
    // produce a geographic projection. The older place-route graph remains a
    // compatibility fallback for point/site and route-only datasets that do
    // not yet expose participant-owned geographic assertions.
    const hasGeneralizedGeographicProjection = Boolean(
      (geographicAnchorDatasetSemantics.relationships || []).length
      && (geographicAnchorDatasetSemantics.locations || []).length
    );
    const baseGraph = personGraphLayoutMode === 'geographic' && hasGeneralizedGeographicProjection
      ? personGraph
      : geographicGraph;
    const showPlaces = Boolean(geographicNodeLabelSettings.showPlaces);
    const showEntities = Boolean(geographicNodeLabelSettings.showEntities);
    const nodes = baseGraph.nodes.map((node) => {
      const entityLabel = String(node.entityKey || node.entityId ? (node.label || '') : '').trim();
      const placeLabel = String(node.anchorLabel || (!entityLabel ? node.label : '') || '').trim();
      const labelParts = [];
      if (showEntities && entityLabel) labelParts.push(entityLabel);
      if (showPlaces && placeLabel && !labelParts.includes(placeLabel)) labelParts.push(placeLabel);
      return {
        ...node,
        entityLabel,
        placeLabel,
        label: labelParts.join(' · '),
        entityType: entityLabel ? 'person' : 'place',
      };
    });
    return { ...baseGraph, nodes };
  }, [personGraph, geographicGraph, personGraphLayoutMode, geographicNodeLabelSettings, geographicAnchorDatasetSemantics]);
  const graph = viewMode === 'person' && personLayoutMode === 'force' ? personGraph : unifiedGeographicGraph;

  // Playback visibility and visualization capability are intentionally separate.
  // Co-current playback can legitimately reach a moment with zero active rows;
  // that should render an empty stage without revoking the visualization itself.
  // Capability is therefore derived from the committed Timeline/Search scope
  // before playback, while the graph/map/chart body continues to use
  // `filteredRowsByTime` for the current playback moment.
  const availabilityAggregatedEdges = useMemo(
    () => aggregateEdgesFromRows(filteredRowsForActiveFilters, normalizedLetters),
    [filteredRowsForActiveFilters, normalizedLetters]
  );
  const availabilityFilteredAggregatedEdges = availabilityAggregatedEdges;
  const availabilityEntityNetworkSemantics = useMemo(
    () => derivePeridotEntityNetworkSemantics(filteredRowsForActiveFilters),
    [filteredRowsForActiveFilters]
  );
  const availabilityGeographicEntityNetworkSemantics = useMemo(
    () => derivePeridotGeographicEntityNetworkSemantics(
      geographicAvailabilityRelationshipRows,
      filteredRowsForActiveFilters
    ),
    [geographicAvailabilityRelationshipRows, filteredRowsForActiveFilters]
  );
  const availabilityAnalyticsFields = useMemo(
    () => getAvailableAnalyticsFields(analyticsAvailabilityRows),
    [analyticsAvailabilityRows]
  );


  // Timeline II has its own calendar-day clamps and playback. Its input must
  // therefore be the Search-applied dataset, not the active indexed session's
  // Timeline-window or playback rows (which belong to Map/Network/Charts).
  // This also keeps the complete available temporal extent stable when the
  // researcher returns from a narrowed Map or Network chronology.
  const timelineWorkspaceAvailabilityEvents = useMemo(() => (
    buildPeridotTimelineWorkspaceEvents(entityRelationshipStructureRows, {
      enabledRoles: enabledTemporalRoleSet,
    })
  ), [entityRelationshipStructureRows, enabledTemporalRoleSet]);

  const timelineWorkspaceEvents = timelineWorkspaceAvailabilityEvents;
  // Dataset-level chronology is independent of Search, indexed ranges, and
  // playback. Timeline II uses these events only to establish its calendar
  // domain; the Search-scoped events above remain the displayed evidence.
  const timelineWorkspaceDomainEvents = useMemo(() => (
    buildPeridotTimelineWorkspaceEvents(searchRecords)
  ), [searchRecords]);

  const visualizationAvailability = useMemo(() => {
    const rowCount = filteredRowsForActiveFilters.length;
    const chartRowCount = analyticsAvailabilityRows.length;
    const pointCount = places.length;
    const routeCount = availabilityFilteredAggregatedEdges.length;
    // Network availability is semantic, not layout-dependent. A dataset can
    // contain valid entity relationships even when none of its entities has a
    // geographic anchor. In that case the force-directed network must remain
    // available while the geographic person/entity layout may have nothing to
    // position.
    const availableNetworkRelationships = availabilityEntityNetworkSemantics.relationships || [];
    const availableNetworkEntities = new Set();
    availableNetworkRelationships.forEach((edge) => {
      if (edge.source) availableNetworkEntities.add(edge.source);
      if (edge.target) availableNetworkEntities.add(edge.target);
    });
    const networkNodeCount = availableNetworkEntities.size;
    const networkEdgeCount = availableNetworkRelationships.length;

    // Geographic person/entity networks have a stricter capability boundary
    // than force-directed networks. A semantic relationship is sufficient for
    // force layout, but a geographic network requires at least one relationship
    // whose two endpoints can both be positioned from explicit mapped coordinates.
    const geographicallyMappableEntities = new Set(
      (availabilityGeographicEntityNetworkSemantics.locations || [])
        .filter((location) => Number.isFinite(Number(location.latitude)) && Number.isFinite(Number(location.longitude)))
        .map((location) => location.person)
        .filter(Boolean)
    );
    const availableGeographicRelationships = availabilityGeographicEntityNetworkSemantics.relationships || [];
    const geographicNetworkEdgeCount = availableGeographicRelationships.filter((edge) => (
      geographicallyMappableEntities.has(edge.source)
      && geographicallyMappableEntities.has(edge.target)
    )).length;
    const geographicNetworkNodeCount = new Set(
      availableGeographicRelationships
        .filter((edge) => (
          geographicallyMappableEntities.has(edge.source)
          && geographicallyMappableEntities.has(edge.target)
        ))
        .flatMap((edge) => [edge.source, edge.target])
    ).size;

    const chartFieldCount = [
      ...(availabilityAnalyticsFields.barGroupOptions || []),
      ...(availabilityAnalyticsFields.segmentGroupOptions || []),
      ...(availabilityAnalyticsFields.heatmapRowOptions || []),
      ...(availabilityAnalyticsFields.xAxisOptions || []),
      ...(availabilityAnalyticsFields.yMetricOptions || []),
      ...(availabilityAnalyticsFields.numericMeasureOptions || []),
    ].length;

    return {
      rowCount,
      pointCount,
      routeCount,
      networkNodeCount,
      networkEdgeCount,
      geographicNetworkNodeCount,
      geographicNetworkEdgeCount,
      chartFieldCount,
      timelineEventCount: timelineWorkspaceAvailabilityEvents.length,
      hasTimeline: timelineWorkspaceAvailabilityEvents.length > 0,
      hasPointMap: pointCount > 0,
      hasRouteMap: routeCount > 0,
      hasNetwork: networkNodeCount > 0 && networkEdgeCount > 0,
      hasForceNetwork: networkNodeCount > 0 && networkEdgeCount > 0,
      hasEntityNetwork: geographicNetworkNodeCount > 0 && geographicNetworkEdgeCount > 0,
      hasCharts: chartRowCount > 0 && chartFieldCount > 0,
      hasExploreData: rowCount > 0,
    };
  }, [analyticsAvailabilityRows.length, availabilityAnalyticsFields, availabilityEntityNetworkSemantics, availabilityGeographicEntityNetworkSemantics, availabilityFilteredAggregatedEdges.length, filteredRowsForActiveFilters.length, places.length, timelineWorkspaceAvailabilityEvents.length]);
  const activeMapLayoutKey = viewMode === 'person' && personLayoutMode === 'force'
    ? 'force'
    : 'geographic';
  const mapViewDatasetKey = peridotNormalizedData || normalizedRows;
  const viewResetKey = useMemo(
    () => ({ dataset: mapViewDatasetKey, layout: activeMapLayoutKey, projection: activeMapLayoutKey === 'geographic' ? geographicProjectionMode : null }),
    [mapViewDatasetKey, activeMapLayoutKey, geographicProjectionMode]
  );
  const activeMapViewStateRef = activeMapLayoutKey === 'force'
    ? forceNetworkViewStateRef
    : geographicMapViewStateRef;

  // ------------------------------------------------------------
  // Selection and inspector derivations
  // ------------------------------------------------------------
  const selectedProps = useMemo(() => {
    if (selectedSelection?.kind === 'registered-connection') {
      return {
        ...selectedSelection,
        __kind: 'edge',
        sourceLabel: selectedSelection.source,
        targetLabel: selectedSelection.target,
        sourceEntityId: selectedSelection.sourceId || '',
        targetEntityId: selectedSelection.targetId || '',
        sourceRole: selectedSelection.sourceRole,
        targetRole: selectedSelection.targetRole,
        relationshipLabel: selectedSelection.relationshipType || '',
        letterMetadata: selectedSelection.letterMetadata || selectedSelection.records || [],
        endpointType: selectedSelection.endpointType,
      };
    }
    if (selectedSelection?.kind === 'chart-mark') {
      return { ...selectedSelection, __kind: 'chart-mark' };
    }
    if (selectedSelection?.kind === 'timeline-event') {
      const event = selectedSelection.event || null;
      const row = event?.row || selectedSelection.row || null;
      if (!event || !row) return null;
      return {
        __kind: 'timeline-event',
        id: selectedSelection.id || event.id,
        label: event.temporalRole || 'Timeline event',
        detailLabel: event.temporalRole || 'Timeline event',
        event,
        row,
      };
    }

    if (selectedSelection?.kind === 'letter-detail') {
      const uniqueId = selectedSelection.label || getLinkedLetterUniqueId(selectedSelection.letter, selectedSelection.index || 0);
      return {
        __kind: 'letter-detail',
        id: selectedSelection.id || `letter-detail:${uniqueId}:${selectedSelection.index || 0}`,
        label: uniqueId,
        detailLabel: uniqueId,
        letter: selectedSelection.letter,
        index: selectedSelection.index || 0,
      };
    }

    const resolvedSelection = resolveSelection(selectedSelection, graph, personMetadataByName, {
      personGraphFallback: personGraph,
      personMetadataById,
      viewMode,
      inspectorRows: filteredRowsForActiveFilters,
      inspectorRelationshipRows: inspectorStructuralRelationshipRows,
    });

    // Mark-specific Network provenance is derived from the graph actually being
    // displayed, never from the full entity-related record ledger. Do not apply
    // this to dossier-only person details or geographic Map selections.
    const networkMark = selectedSelection?.kind === 'node' && viewMode === 'person'
      ? collectPeridotNetworkNodeMarkEvidence(graph, selectedSelection.id)
      : null;
    const markedSelection = networkMark && resolvedSelection
      ? { ...resolvedSelection, networkMarkEvidence: networkMark }
      : resolvedSelection;
    if (!markedSelection || markedSelection?.entityType === 'place' || markedSelection?.__kind === 'place-detail') {
      return markedSelection;
    }

    const resolvedEntityId = String(
      markedSelection?.entityId
      || markedSelection?.personMetadata?.canonicalEntityId
      || markedSelection?.personMetadata?.id
      || '',
    ).trim();
    const canonicalDisplayLabel = resolvePeridotCanonicalEntityDisplayLabel(
      entityDisplayLabelById,
      resolvedEntityId,
      markedSelection?.detailLabel || markedSelection?.label,
    );

    const canonicalEntityEvidence = getPeridotCanonicalEntityEvidence(entityEvidenceById, resolvedEntityId);

    if (!canonicalDisplayLabel && !canonicalEntityEvidence.length) return markedSelection;

    return {
      ...markedSelection,
      ...(canonicalDisplayLabel ? { label: canonicalDisplayLabel, detailLabel: canonicalDisplayLabel } : {}),
      canonicalEntityEvidence,
    };
  }, [selectedSelection, graph, personMetadataByName, personMetadataById, personGraph, viewMode, filteredRowsForActiveFilters, inspectorStructuralRelationshipRows, entityDisplayLabelById, entityEvidenceById]);

  const selectedLetterMetadata = useMemo(() => {
    if (selectedProps?.__kind === 'letter-detail') return [];
    return sortLinkedRecordsChronologically(enrichSelectedLetters(selectedProps, personMetadataByName, personMetadataById));
  }, [selectedProps, personMetadataByName, personMetadataById]);

  const linkedLettersToShow = showAllLinkedLetters ? selectedLetterMetadata : selectedLetterMetadata.slice(0, 10);

  const toggleLetterSection = (letterId, section) => {
    setExpandedLetterSections((prev) => {
      const key = `${letterId}__${section}`;
      return {
        ...prev,
        [key]: !prev[key],
      };
    });
  };

  const isLetterSectionExpanded = (letterId, section) => Boolean(expandedLetterSections[`${letterId}__${section}`]);

  useEffect(() => {
    setExpandedLetterSections({});
  }, [selectedSelection?.id, selectedSelection?.kind]);

  const currentRangeLabel = timelineMonths.length && timelineMode === 'range'
    ? `${timelineMonths[Math.min(rangeStart, rangeEnd)] || '—'} to ${timelineMonths[Math.max(rangeStart, rangeEnd)] || '—'}`
    : 'All available dates';
  const currentPlaybackLabel = playbackIndex >= 0 && selectedRowsForPlayback[playbackIndex] ? (selectedRowsForPlayback[playbackIndex].displayLabel || selectedRowsForPlayback[playbackIndex].row?.date || 'dated record') : 'not running';
  const hasActivePlayback = playbackIndex >= 0 && Boolean(selectedRowsForPlayback[playbackIndex]);
  const currentPlaybackSpeedLabel = playbackSpeedOptions.find((option) => option.value === playbackSpeed)?.label || 'Slow';

  // ------------------------------------------------------------
  // Diagnostics and export helpers
  // ------------------------------------------------------------
  const rowDiagnostics = useMemo(() => {
    const mappableRows = normalizedRows.filter((row) => row.mappable);
    const unknownDateRows = normalizedRows.filter((row) => !getRowTimelineCapability(row).hasTemporalEvidence).length;
    const timelineUsableRows = normalizedRows.filter((row) => getRowTimelineCapability(row).timelineReady).length;
    const peopleInFilteredRows = Array.from(new Set(filteredRowsByTime.flatMap((row) => getPeridotRowEntityParticipants(row)).filter(Boolean)));
    const exactPersonMetadataMatches = peopleInFilteredRows.filter((name) => personMetadataByName.has(name)).length;
    const visibleLinkedLetters = graph.edges.reduce((sum, edge) => sum + ((edge.letterMetadata || []).length), 0);

    return {
      geographyRows: geographyRows.length,
      normalizedRows: normalizedRows.length,
      mappableRows: mappableRows.length,
      unmappableRows: Math.max(0, normalizedRows.length - mappableRows.length),
      unknownDateRows,
      timelineUsableRows,
      timelineMonths: timelineMonths.length,
      filteredRows: filteredRowsByTime.length,
      routeCount: graph.edges.length,
      nodeCount: graph.nodes.length,
      linkedLetterMatches: visibleLinkedLetters,
      letterRows: normalizedLetters.length,
      personMetadataRows: normalizedPersonMetadata.length,
      exactPersonMetadataMatches,
    };
  }, [normalizedRows, filteredRowsByTime, graph.edges, graph.nodes, normalizedLetters.length, normalizedPersonMetadata.length, geographyRows.length, timelineMonths.length, personMetadataByName]);

  const exportVisibleDateLabel = useMemo(() => {
    const visibleYears = buildTimelineMonths(filteredRowsByTime, { enabledRoles: enabledTemporalRoles });
    let baseRange = currentRangeLabel;

    if (visibleYears.length) {
      const start = visibleYears[0];
      const end = visibleYears[visibleYears.length - 1];
      baseRange = start === end ? start : `${start} to ${end}`;
    }

    if (hasActivePlayback) {
      return `${baseRange} (visible through playback pause)`;
    }

    return baseRange;
  }, [filteredRowsByTime, enabledTemporalRoles, currentRangeLabel, hasActivePlayback]);

  const exportSubtitleLines = useMemo(() => {
    const activeFilterLabels = [
      search.trim() ? `Keyword: ${search.trim()}` : '',
      personFilter.trim() ? `Person: ${personFilter.trim()}` : '',
      placeFilter.trim() ? `Place: ${placeFilter.trim()}` : '',
      routePlaceFilter.trim() ? `Route place: ${routePlaceFilter.trim()}` : '',
      routePeopleFilter.trim() ? `Route people: ${routePeopleFilter.trim()}` : '',
      ...capabilityFilters.map((filterId) => `Capability: ${getCapabilityFilterLabel(filterId)}`),
      ...structuredCriteria.map((criterion) => `Structured: ${summarizeStructuredCriterionForExport(criterion)}`),
    ].filter(Boolean);

    return [
      `View: ${viewMode === 'geographic' ? 'Geographic routes' : 'Person network'}`,
      `Visible dates: ${exportVisibleDateLabel}`,
      activeFilterLabels.length ? `Filters: ${activeFilterLabels.join(' · ')}` : '',
    ].filter(Boolean);
  }, [viewMode, search, personFilter, placeFilter, routePlaceFilter, routePeopleFilter, capabilityFilters, structuredCriteria, exportVisibleDateLabel]);

  const buildMapPngExportFooterLines = (exportOptions = {}) => {
    const footerLines = [];

    if (exportOptions.includeDateRange) {
      footerLines.push(`Visible dates: ${exportVisibleDateLabel}`);
    }

    if (exportOptions.includeActiveFilters) {
      const activeFilterLabels = [
        search.trim() ? `Keyword: ${search.trim()}` : '',
        personFilter.trim() ? `Person: ${personFilter.trim()}` : '',
        placeFilter.trim() ? `Place: ${placeFilter.trim()}` : '',
        routePlaceFilter.trim() ? `Route place: ${routePlaceFilter.trim()}` : '',
        routePeopleFilter.trim() ? `Route people: ${routePeopleFilter.trim()}` : '',
        ...capabilityFilters.map((filterId) => `Capability: ${getCapabilityFilterLabel(filterId)}`),
        ...structuredCriteria.map((criterion) => `Structured: ${summarizeStructuredCriterionForExport(criterion)}`),
        ].filter(Boolean);

      if (activeFilterLabels.length) {
        footerLines.push(`Filters: ${activeFilterLabels.join(' · ')}`);
      }
    }

    if (exportOptions.includeResultCounts) {
      const nodeCount = graph.nodes.length;
      const edgeCount = graph.edges.length;
      footerLines.push(
        viewMode === 'geographic'
          ? `${nodeCount} visible map ${nodeCount === 1 ? 'item' : 'items'}${edgeCount ? ` · ${edgeCount} ${edgeCount === 1 ? 'route' : 'routes'}` : ''}`
          : `${nodeCount} visible ${nodeCount === 1 ? 'node' : 'nodes'} · ${edgeCount} ${edgeCount === 1 ? 'relationship' : 'relationships'}`
      );
    }

    return footerLines;
  };

  // Export rows are intentionally built from the current `graph`, not directly
  // from `normalizedRows`. `graph` has already absorbed the active timeline
  // window, Search & Filter state, playback progress, selected visualization
  // mode, and minimum-count threshold. This keeps header export aligned with
  // what the user is seeing, but it also means export behavior must be tested
  // whenever timeline/filter/playback graph derivation changes.
  const exportEdgesRows = useMemo(() => buildExportEdgeRows(graph.edges), [graph.edges]);

  const exportNodesRows = useMemo(() => buildExportNodeRows(graph.nodes), [graph.nodes]);

  const activePlaybackEntry = hasActivePlayback ? selectedRowsForPlayback[playbackIndex] || null : null;
  const activePlaybackRows = useMemo(() => {
    if (!activePlaybackEntry) return [];
    if (timelinePlaybackMode === PERIDOT_TIMELINE_PLAYBACK_MODES.CO_CURRENT) {
      // Co-current playback emphasizes the complete set of records active at
      // this playback moment, matching the graph membership shown on screen.
      return filteredRowsByTime;
    }
    // Cumulative playback emphasizes only the newly reached assertion's source
    // record rather than every record accumulated so far.
    return activePlaybackEntry.row ? [activePlaybackEntry.row] : [];
  }, [activePlaybackEntry, filteredRowsByTime, timelinePlaybackMode]);

  const activePlaybackRowIds = useMemo(() => (
    new Set(activePlaybackRows.map((row) => row?.id).filter(Boolean))
  ), [activePlaybackRows]);
  const activePlaybackRowRefs = useMemo(() => new Set(activePlaybackRows), [activePlaybackRows]);

  const activeAnimationEdgeIds = useMemo(() => {
    if (!activePlaybackRows.length) return new Set();
    const activeIds = new Set();
    graph.edges.forEach((edge) => {
      const provenanceRows = Array.isArray(edge?.rows) && edge.rows.length
        ? edge.rows
        : Array.isArray(edge?.letterMetadata)
          ? edge.letterMetadata
          : [];
      const isActive = provenanceRows.some((row) => (
        activePlaybackRowRefs.has(row)
        || (row?.id && activePlaybackRowIds.has(row.id))
      ));
      if (isActive) activeIds.add(edge.id);
    });
    return activeIds;
  }, [graph.edges, activePlaybackRows, activePlaybackRowIds, activePlaybackRowRefs]);

  const activeAnimationNodeIds = useMemo(() => {
    if (!activePlaybackRows.length) return new Set();
    const activeNodeIds = new Set();

    // Rendered generalized edges already know their exact rendered endpoints.
    // Consume those IDs instead of reconstructing source/target identities from
    // correspondence-shaped row fields. Multipart records therefore highlight
    // every explicit rendered relationship without inventing co-participant edges.
    graph.edges.forEach((edge) => {
      if (!activeAnimationEdgeIds.has(edge.id)) return;
      if (edge.sourceNodeId) activeNodeIds.add(edge.sourceNodeId);
      if (edge.targetNodeId) activeNodeIds.add(edge.targetNodeId);
    });

    // Temporal assertions can belong to an entity even when the source row does
    // not assert a relationship (birth/death/lifespan events are common cases).
    // Preserve those visible entity nodes as active without manufacturing edges.
    const participantKeys = new Set();
    activePlaybackRows.forEach((row) => {
      getPeridotRowEntityParticipantEntries(row).forEach((participant) => {
        if (participant?.id) participantKeys.add(String(participant.id));
        if (participant?.label) participantKeys.add(String(participant.label));
      });
    });
    graph.nodes.forEach((node) => {
      const nodeKeys = [node?.entityId, node?.entityKey, node?.id, node?.entityLabel, node?.label]
        .filter(Boolean)
        .map(String);
      if (nodeKeys.some((key) => participantKeys.has(key))) activeNodeIds.add(node.id);
    });

    return activeNodeIds;
  }, [graph.edges, graph.nodes, activeAnimationEdgeIds, activePlaybackRows]);

  const clearSelection = () => {
    setSelectedSelection(null);
    setInspectorHistory([]);
    setHoveredNodeId('');
    setShowAllLinkedLetters(false);
    setExpandedLetterSections({});
  };

  const closeCompactInspector = () => {
    setShowRightSidebar(false);
  };

  const closeInspectorWorkspace = () => {
    setInspectorPresentationMode(INSPECTOR_PRESENTATION_MODES.CLOSED);
    setIsSidePanelOpen(false);
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.INSPECTOR) {
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.VISUALIZATIONS);
    }
  };

  const expandInspectorToWorkspace = () => {
    setInspectorPresentationMode(
      selectedSelection
        ? INSPECTOR_PRESENTATION_MODES.WORKSPACE
        : INSPECTOR_PRESENTATION_MODES.EMPTY_WORKSPACE,
    );
    setIsSidePanelOpen(false);
  };

  useEffect(() => {
    const handleInspectorEscape = (event) => {
      if (!shouldHandleInspectorEscape(event, document, fullscreenControls.active)) return;

      if (
        inspectorPresentationMode === INSPECTOR_PRESENTATION_MODES.WORKSPACE
        || inspectorPresentationMode === INSPECTOR_PRESENTATION_MODES.EMPTY_WORKSPACE
      ) {
        event.preventDefault();
        closeInspectorWorkspace();
        return;
      }

      if (inspectorPresentationMode === INSPECTOR_PRESENTATION_MODES.COMPACT || showRightSidebar) {
        event.preventDefault();
        closeCompactInspector();
      }
    };

    window.addEventListener('keydown', handleInspectorEscape);
    return () => window.removeEventListener('keydown', handleInspectorEscape);
  }, [inspectorPresentationMode, showRightSidebar, fullscreenControls.active]);

  const triggerDownload = (blob, filename) => {
    const url = makeDownloadUrl(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => revokeObjectUrl(url), 0);

    return {
      filename,
      bytes: blob.size,
      timestamp: new Date().toLocaleTimeString(),
    };
  };

  const handleDownloadPeridotTemplate = () => {
    const emptyTemplateRow = Object.fromEntries(PERIDOT_TEMPLATE_COLUMNS.map((column) => [column, '']));
    const templateCsv = rowsToCsv([emptyTemplateRow]);
    triggerDownload(
      new Blob([templateCsv], { type: 'text/csv;charset=utf-8' }),
      'peridot_template.csv'
    );
  };

  const resetActiveDataInteractionState = () => {
    // A new data source should not inherit stale active filters,
    // playback position, or map/inspector selection from the prior dataset.
    setSearch('');
    setPersonFilter('');
    setPlaceFilter('');
    setRoutePlaceFilter('');
    setRoutePeopleFilter('');
    // A genuinely new upload/sample is the session reset boundary. Ordinary
    // filtering, playback, and cross-visualization navigation are not.
    setIndexedChronologySessions({
      'geographic-map': createIndexedChronologySession(),
      'force-directed': createIndexedChronologySession(),
      analytics: createIndexedChronologySession(),
    });
    clearSelection();
  };

  const handlePeridotCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await readFileText(file);
      const parsedRows = parseCsv(text);
      const headers = getCsvHeaders(text);
      const validationSummary = buildPeridotCsvValidationSummary(parsedRows, headers);
      const fileLabel = file.name || 'Uploaded Peridot CSV';
      const normalized = buildPeridotCanonicalRuntimeModel(parsedRows, {
        fileLabel,
        sourceKind: 'public-template-csv',
        sourceSheet: 'Uploaded table',
      });

      setPeridotNormalizedData(normalized);
      setActiveMappedDataSource(null);

      setPeridotFileLabel(fileLabel);

      setPeridotValidationSummary(validationSummary);
      setIsPeridotValidationModalOpen(true);

      resetActiveDataInteractionState();
    } catch (error) {
      setIsPeridotValidationModalOpen(true);
      setPeridotValidationSummary({
        popup: {
          title: 'Upload failed',
          intro: `Peridot could not read this CSV: ${error instanceof Error ? error.message : 'Unknown error'}`,
          capabilityLines: [],
          warningLines: [],
          closingLines: ['No data was changed.'],
        },
        summaryLines: ['Upload failed.'],
        warnings: [],
        hasWarnings: true,
        totalRows: 0,
        acceptedRecordCount: 0,
        unsupportedRowCount: 0,
        capabilityCounts: {},
      });
    } finally {
      e.target.value = '';
    }
  };


  const handleColumnMappingTableUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.DATA);
    setIsSidePanelOpen(false);

    const fileLabel = file.name || 'Uploaded table';
    // The public upload flow now always enters the generalized mapper. Dataset
    // profiles remain an internal compatibility token while legacy profile-specific
    // code is retired separately; researchers no longer choose correspondence vs.
    // genealogy before mapping.
    const datasetProfileId = DEFAULT_PERIDOT_DATASET_PROFILE_ID;
    const datasetProfile = getPeridotDatasetProfile(datasetProfileId);
    const lowerName = fileLabel.toLowerCase();
    const displayFileType = lowerName.endsWith('.tsv')
      ? 'TSV'
      : lowerName.endsWith('.xlsx') || lowerName.endsWith('.xlsm') || lowerName.endsWith('.xls')
        ? 'Excel workbook'
        : 'CSV';

    setIsColumnMappingModalOpen(false);
    setColumnMappingStaging({
      status: 'parsing',
      datasetProfileId,
      datasetProfile,
      fileLabel,
      fileType: displayFileType,
      rowCount: 0,
      columnCount: 0,
      sheetCount: 0,
      sheets: [],
      headers: [],
      rows: [],
      previewRows: [],
      mappingState: null,
      workbookModel: null,
      workbookSummary: null,
      stagedAt: new Date().toLocaleTimeString(),
      statusMessage: 'Reading workbook structure. Large Excel files may take a moment.',
    });

    try {
      // Let React paint the parsing state before the synchronous workbook parser
      // does heavier Excel work on the main thread.
      await new Promise((resolve) => window.requestAnimationFrame(resolve));

      const workbookParseStartedAt = window.performance.now();
      const workbookModel = await parsePeridotTableFile(file);
      const workbookSummary = summarizePeridotWorkbook(workbookModel);
      if (import.meta.env.DEV) {
        console.info('[Peridot workbook timing]', {
          operation: 'Workbook parse and summary',
          fileType: displayFileType,
          elapsedMs: Math.round((window.performance.now() - workbookParseStartedAt) * 10) / 10,
        });
      }

      if (workbookModel.fileType === 'unsupported') {
        throw new Error(workbookSummary.warnings?.[0]?.message || 'Unsupported file type.');
      }

      const usableSheets = (workbookModel.sheets || []).filter((sheet) => sheet.headers?.length && sheet.rows?.length);
      if (!usableSheets.length) {
        throw new Error('Peridot opened the file but found no usable data tables. Check that at least one sheet contains a header row followed by data rows, then save the file and try again.');
      }
      const primarySheet = usableSheets[0] || workbookModel.sheets?.[0] || null;
      const isSingleSheetWorkbook = usableSheets.length === 1;
      const canUseCurrentSingleTableMapper = Boolean(primarySheet && isSingleSheetWorkbook);

      const isMultiSheetWorkbook = usableSheets.length > 1;
      const mappingState = canUseCurrentSingleTableMapper
        ? buildInitialPeridotColumnMappingState(
            primarySheet.headers || [],
            primarySheet.rows || [],
            { datasetProfileId }
          )
        : buildInitialPeridotWorkbookMappingState(workbookModel, { datasetProfileId });

      setColumnMappingStaging({
        status: 'ready',
        datasetProfileId,
        datasetProfile,
        fileLabel,
        fileType: workbookModel.fileType === 'excel'
          ? 'Excel workbook'
          : workbookModel.fileType === 'tsv'
            ? 'TSV'
            : 'CSV',
        delimiter: workbookModel.fileType === 'tsv' ? '\t' : ',',
        rowCount: workbookSummary.totalRows,
        columnCount: workbookSummary.totalColumns,
        sheetCount: workbookSummary.sheetCount,
        sheets: workbookSummary.sheets,
        workbookModel,
        workbookSummary,
        activeSheetName: primarySheet?.sheetName || '',
        headers: primarySheet?.headers || [],
        rows: canUseCurrentSingleTableMapper ? primarySheet.rows || [] : [],
        previewRows: primarySheet?.previewRows || [],
        mappingState,
        mappingMode: isMultiSheetWorkbook ? 'workbook' : 'single-table',
        stagedAt: new Date().toLocaleTimeString(),
        multiSheetWorkbook: isMultiSheetWorkbook,
        workbookMappingRequired: isMultiSheetWorkbook,
        workbookMappingMessage: isMultiSheetWorkbook
          ? 'This workbook has multiple usable sheets. You can now open the workbook mapping workspace to choose a primary record sheet, select a primary unique ID column, and preview Sheet + Column mappings. Multi-sheet import will be wired in the next pass.'
          : '',
      });
      if (mappingState) {
        openColumnMappingWorkspace();
      } else {
        setIsColumnMappingModalOpen(false);
      }
    } catch (error) {
      setColumnMappingStaging({
        status: 'error',
        datasetProfileId,
        datasetProfile,
        fileLabel,
        fileType: displayFileType,
        rowCount: 0,
        columnCount: 0,
        sheetCount: 0,
        sheets: [],
        headers: [],
        rows: [],
        previewRows: [],
        mappingState: null,
        workbookModel: null,
        workbookSummary: null,
        stagedAt: new Date().toLocaleTimeString(),
        errorMessage: error instanceof Error ? error.message : 'An unexpected error prevented Peridot from reading the file. Check the file and try again.',
      });
      setIsColumnMappingModalOpen(false);
    } finally {
      e.target.value = '';
    }
  };

  const loadPeridotSampleWorkbook = async (sample) => {
    const sampleUrl = getPeridotSampleDatasetUrl(sample);
    const response = await fetch(sampleUrl);
    if (!response.ok) {
      throw new Error(`Could not load ${sample.title} (${response.status}).`);
    }
    const blob = await response.blob();
    const file = new File([blob], sample.fileName, { type: blob.type || 'application/octet-stream' });
    return parsePeridotTableFile(file);
  };

  const buildPeridotSampleStaging = (sample, workbookModel) => {
    const workbookSummary = summarizePeridotWorkbook(workbookModel);
    const usableSheets = (workbookModel.sheets || []).filter((sheet) => sheet.headers?.length && sheet.rows?.length);
    const primarySheetName = sample.mappingMode === 'workbook'
      ? sample.mappingState.primarySheetName
      : (usableSheets[0]?.sheetName || 'Uploaded table');
    const primarySheet = usableSheets.find((sheet) => sheet.sheetName === primarySheetName) || usableSheets[0] || null;
    const mappingState = JSON.parse(JSON.stringify(sample.mappingState || {}));
    if (sample.mappingMode !== 'workbook') mappingState.sourceSheet = primarySheet?.sheetName || 'Uploaded table';

    return {
      status: 'ready',
      datasetProfileId: DEFAULT_PERIDOT_DATASET_PROFILE_ID,
      datasetProfile: getPeridotDatasetProfile(DEFAULT_PERIDOT_DATASET_PROFILE_ID),
      fileLabel: sample.fileName,
      fileType: workbookModel.fileType === 'excel' ? 'Excel workbook' : workbookModel.fileType === 'tsv' ? 'TSV' : 'CSV',
      delimiter: workbookModel.fileType === 'tsv' ? '\t' : ',',
      rowCount: workbookSummary.totalRows,
      columnCount: workbookSummary.totalColumns,
      sheetCount: workbookSummary.sheetCount,
      sheets: workbookSummary.sheets,
      workbookModel,
      workbookSummary,
      activeSheetName: primarySheet?.sheetName || '',
      headers: primarySheet?.headers || [],
      rows: sample.mappingMode === 'workbook' ? [] : (primarySheet?.rows || []),
      previewRows: primarySheet?.previewRows || [],
      mappingState,
      canonicalSampleMapping: JSON.parse(JSON.stringify(sample.mappingState || {})),
      mappingMode: sample.mappingMode,
      multiSheetWorkbook: sample.mappingMode === 'workbook' && usableSheets.length > 1,
      workbookMappingRequired: sample.mappingMode === 'workbook',
      isSampleData: true,
      sampleDatasetId: sample.id,
      sampleDatasetTitle: sample.title,
      stagedAt: new Date().toLocaleTimeString(),
    };
  };

  const editPeridotSampleMapping = async (sampleId) => {
    const sample = getPeridotSampleDataset(sampleId);
    if (!sample) return;
    setSampleLoadingId(sampleId);
    try {
      const workbookModel = await loadPeridotSampleWorkbook(sample);
      const baseStaging = buildPeridotSampleStaging(sample, workbookModel);
      const activeSampleMapping = activeMappedDataSource?.isSampleData
        && activeMappedDataSource?.sampleDatasetId === sampleId
        ? JSON.parse(JSON.stringify(activeMappedDataSource.mappingState || sample.mappingState || {}))
        : JSON.parse(JSON.stringify(sample.mappingState || {}));
      setColumnMappingStaging({
        ...baseStaging,
        mappingState: activeSampleMapping,
        canonicalSampleMapping: JSON.parse(JSON.stringify(sample.mappingState || {})),
        editingSampleMapping: true,
        editingActiveData: Boolean(activeMappedDataSource?.isSampleData && activeMappedDataSource?.sampleDatasetId === sampleId),
        stagedAt: new Date().toLocaleTimeString(),
      });
      openColumnMappingWorkspace();
    } catch (error) {
      setPeridotValidationSummary({
        popup: {
          title: 'Sample could not be opened',
          intro: error instanceof Error ? error.message : 'Unknown sample-loading error.',
          capabilityLines: [], warningLines: [], closingLines: ['No data was changed.'],
        },
        summaryLines: ['Sample loading failed.'], warnings: [], hasWarnings: true, totalRows: 0, acceptedRecordCount: 0, unsupportedRowCount: 0, capabilityCounts: {},
      });
      setIsPeridotValidationModalOpen(true);
    } finally {
      setSampleLoadingId('');
    }
  };

  const resetPeridotSampleMapping = () => {
    setColumnMappingStaging((current) => {
      if (!current?.editingSampleMapping || !current?.canonicalSampleMapping) return current;
      return {
        ...current,
        mappingState: JSON.parse(JSON.stringify(current.canonicalSampleMapping)),
        stagedAt: new Date().toLocaleTimeString(),
      };
    });
  };

  const activatePeridotSampleData = async (sampleId) => {
    const sample = getPeridotSampleDataset(sampleId);
    if (!sample) return;
    setSampleLoadingId(sampleId);
    try {
      const workbookModel = await loadPeridotSampleWorkbook(sample);
      const staging = buildPeridotSampleStaging(sample, workbookModel);
      let mappedRows = [];
      let finalValidationSummary = null;

      if (sample.mappingMode === 'workbook') {
        const workbookValidation = validatePeridotWorkbookMapping(workbookModel, staging.mappingState);
        if (!workbookValidation.isValid) {
          const firstError = workbookValidation.issues?.find((issue) => issue.severity === 'error');
          throw new Error(firstError?.message || `${sample.title} has an invalid saved mapping.`);
        }
        mappedRows = buildPeridotRowsFromWorkbookMapping(workbookModel, staging.mappingState);
        finalValidationSummary = buildPeridotCsvValidationSummary(mappedRows, PERIDOT_TEMPLATE_COLUMNS);
      } else {
        mappedRows = applyPeridotGeneralizedColumnMapping(staging.rows || [], staging.mappingState);
        finalValidationSummary = buildPeridotCsvValidationSummary(mappedRows, PERIDOT_TEMPLATE_COLUMNS);
      }

      const normalized = buildPeridotCanonicalRuntimeModel(mappedRows, {
        fileLabel: `${sample.title} (sample)`,
        sourceKind: sample.mappingMode === 'workbook' ? 'mapped-workbook-sample' : 'mapped-single-table-sample',
        sourceSheet: staging.mappingState.primarySheetName || staging.activeSheetName || 'Uploaded table',
      });

      setPeridotNormalizedData(normalized);
      setPeridotFileLabel(`${sample.title} (sample)`);
      setPeridotValidationSummary(finalValidationSummary);
      setIsPeridotValidationModalOpen(false);
      setActiveMappedDataSource({
        ...staging,
        status: 'ready',
        mappingState: staging.mappingState,
        isSampleData: true,
        sampleDatasetId: sample.id,
        savedMappingAt: new Date().toLocaleTimeString(),
      });
      setColumnMappingStaging(null);
      setIsColumnMappingModalOpen(false);
      setIsSampleChooserOpen(false);
      resetActiveDataInteractionState();
      setVisualizationsWorkspacePanel('geographic-map');
      setViewMode('geographic');
      setPersonLayoutMode('geographic');
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.VISUALIZATIONS);
      setIsSidePanelOpen(false);

      if (pendingTutorialSampleSelection) {
        setPendingTutorialSampleSelection(false);
        window.requestAnimationFrame(() => {
          const startStep = getPeridotTutorialStep(PERIDOT_TUTORIAL_START_INDEX);
          setTutorialStepIndex(PERIDOT_TUTORIAL_START_INDEX);
          setIsTutorialActive(true);
          routeTutorialStepToWorkspace(startStep);
        });
      }
    } catch (error) {
      setPeridotValidationSummary({
        popup: {
          title: 'Sample could not be loaded',
          intro: error instanceof Error ? error.message : 'Unknown sample-loading error.',
          capabilityLines: [], warningLines: [], closingLines: ['No data was changed.'],
        },
        summaryLines: ['Sample loading failed.'], warnings: [], hasWarnings: true, totalRows: 0, acceptedRecordCount: 0, unsupportedRowCount: 0, capabilityCounts: {},
      });
      setIsPeridotValidationModalOpen(true);
    } finally {
      setSampleLoadingId('');
    }
  };

  const handleSaveColumnMappingState = ({ datasetProfileId, tableOrientation, placeParts, relationshipParts, identityMapping, relationshipMetadataMapping, coreMapping, temporalMapping, temporalNoteMappings, temporalAssertionMappings, pointMapping, routeCoordinatePairMapping, customFieldSelections, validationSummary, workbookMappingState, workbookValidation, workbookSummary, genealogyMappingState, supplementalResolution } = {}) => {
    setColumnMappingStaging((current) => {
      if (!current || current.status !== 'ready') return current;

      if (genealogyMappingState) {
        return {
          ...current,
          datasetProfileId: resolvePeridotDatasetProfileId(datasetProfileId || current.datasetProfileId),
          datasetProfile: getPeridotDatasetProfile(datasetProfileId || current.datasetProfileId),
          mappingState: {
            ...genealogyMappingState,
            datasetProfileId: resolvePeridotDatasetProfileId(datasetProfileId || current.datasetProfileId),
          },
          genealogySupplementalResolution: supplementalResolution || current.genealogySupplementalResolution || null,
          genealogyMappingValidation: genealogyMappingState.validation || current.genealogyMappingValidation || null,
          savedMappingAt: new Date().toLocaleTimeString(),
        };
      }

      if (workbookMappingState) {
        return {
          ...current,
          datasetProfileId: resolvePeridotDatasetProfileId(datasetProfileId || current.datasetProfileId),
          datasetProfile: getPeridotDatasetProfile(datasetProfileId || current.datasetProfileId),
          mappingState: {
            ...workbookMappingState,
            datasetProfileId: resolvePeridotDatasetProfileId(datasetProfileId || current.datasetProfileId),
          },
          workbookMappingValidation: workbookValidation || current.workbookMappingValidation || null,
          workbookMappingSummary: workbookSummary || current.workbookMappingSummary || null,
          savedMappingAt: new Date().toLocaleTimeString(),
        };
      }

      return {
        ...current,
        datasetProfileId: resolvePeridotDatasetProfileId(datasetProfileId || current.datasetProfileId),
        datasetProfile: getPeridotDatasetProfile(datasetProfileId || current.datasetProfileId),
        mappingState: {
          ...(current.mappingState || {}),
          datasetProfileId: resolvePeridotDatasetProfileId(datasetProfileId || current.datasetProfileId),
          tableOrientation: tableOrientation || current.mappingState?.tableOrientation || 'columns',
          placeParts: placeParts || current.mappingState?.placeParts || [],
          relationshipParts: relationshipParts || current.mappingState?.relationshipParts || [],
          identityMapping: identityMapping || current.mappingState?.identityMapping || { record: { strategy: 'row', columns: [] }, entityGroups: [] },
          relationshipMetadataMapping: relationshipMetadataMapping || current.mappingState?.relationshipMetadataMapping || {},
          coreMapping: coreMapping || current.mappingState?.coreMapping || {},
          temporalMapping: temporalMapping || current.mappingState?.temporalMapping || {},
          temporalNoteMappings: temporalNoteMappings || current.mappingState?.temporalNoteMappings || {},
          temporalAssertionMappings: temporalAssertionMappings || current.mappingState?.temporalAssertionMappings || [],
          pointMapping: pointMapping || current.mappingState?.pointMapping || {},
          routeCoordinatePairMapping: routeCoordinatePairMapping || current.mappingState?.routeCoordinatePairMapping || {},
          customFieldSelections: customFieldSelections || current.mappingState?.customFieldSelections || [],
        },
        mappingValidationSummary: validationSummary || current.mappingValidationSummary || null,
        savedMappingAt: new Date().toLocaleTimeString(),
      };
    });
  };

  const handleConfirmColumnMappingImport = ({ datasetProfileId, tableOrientation, placeParts, relationshipParts, identityMapping, relationshipMetadataMapping, coreMapping, temporalMapping, temporalNoteMappings, temporalAssertionMappings, pointMapping, routeCoordinatePairMapping, customFieldSelections, validationSummary, workbookMappingState, workbookValidation, workbookSummary, genealogyMappingState, supplementalResolution } = {}) => {
    if (!columnMappingStaging || columnMappingStaging.status !== 'ready') return;
    const activeDatasetProfileId = resolvePeridotDatasetProfileId(
      datasetProfileId
      || columnMappingStaging.datasetProfileId
      || columnMappingStaging.mappingState?.datasetProfileId
    );

    if (isPeridotGenealogyProfile(activeDatasetProfileId)) {
      try {
        const nextGenealogyMapping = genealogyMappingState || columnMappingStaging.mappingState;
        const nextResolution = supplementalResolution
          || nextGenealogyMapping?.validation?.supplementalResolution
          || columnMappingStaging.genealogySupplementalResolution;

        if (!nextGenealogyMapping?.validation?.isValid || !nextResolution?.isResolved) {
          const firstError = nextGenealogyMapping?.validation?.issues?.find((issue) => issue.severity === 'error');
          throw new Error(firstError?.message || 'Genealogy mapping is not valid.');
        }

        const sourceRows = Array.isArray(nextResolution.rows) ? nextResolution.rows : [];
        const isWorkbookImport = Boolean(columnMappingStaging.workbookMappingRequired || columnMappingStaging.mappingMode === 'workbook');
        const fieldMapping = isWorkbookImport
          ? Object.fromEntries(
              Object.entries(nextGenealogyMapping.fieldMappings || {}).map(([field, ref]) => [field, ref?.columnName || ''])
            )
          : (nextGenealogyMapping.fieldMapping || {});

        const fileLabel = `${columnMappingStaging.fileLabel || 'Mapped genealogy'} (genealogy)`;
        const sourceSheet = isWorkbookImport
          ? (nextGenealogyMapping.primarySheetName || columnMappingStaging.activeSheetName || 'People')
          : (columnMappingStaging.activeSheetName || 'Uploaded table');

        const normalized = buildPeridotGenealogyRuntimeModel(sourceRows, fieldMapping, {
          fileLabel,
          sourceKind: isWorkbookImport ? 'mapped-genealogy-workbook' : 'mapped-genealogy-table',
          sourceSheet,
          supplementalResolution: nextResolution,
        });

        setPeridotNormalizedData(normalized);
        setPeridotFileLabel(fileLabel);
        setPeridotValidationSummary(normalized.validationSummary);
        setIsPeridotValidationModalOpen(true);
        setColumnMappingStaging(null);
        setIsColumnMappingModalOpen(false);
        resetActiveDataInteractionState();
        setViewMode('person');
        setPersonLayoutMode('force');
        setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.VISUALIZATIONS);
        setIsSidePanelOpen(false);
        return;
      } catch (error) {
        setPeridotValidationSummary({
          popup: {
            title: 'Genealogy import failed',
            intro: `Peridot could not activate the genealogy dataset: ${error instanceof Error ? error.message : 'Unknown error'}`,
            capabilityLines: [],
            warningLines: [],
            closingLines: ['No data was changed.'],
          },
          summaryLines: ['Genealogy import failed.'],
          warnings: [],
          hasWarnings: true,
          totalRows: columnMappingStaging.rowCount || 0,
          acceptedRecordCount: 0,
          unsupportedRowCount: 0,
          capabilityCounts: {},
        });
        setIsPeridotValidationModalOpen(true);
        return;
      }
    }

    if (!isPeridotCorrespondenceProfile(activeDatasetProfileId)) {
      setPeridotValidationSummary({
        popup: {
          title: 'Unsupported dataset profile',
          intro: 'Peridot could not identify an active import route for this dataset profile.',
          capabilityLines: [],
          warningLines: ['No data was changed.'],
          closingLines: ['Return to Manage Your Data and select a supported profile.'],
        },
        summaryLines: ['Unsupported dataset profile.'],
        warnings: [],
        hasWarnings: true,
        totalRows: columnMappingStaging.rowCount || 0,
        acceptedRecordCount: 0,
        unsupportedRowCount: 0,
        capabilityCounts: {},
      });
      setIsPeridotValidationModalOpen(true);
      return;
    }

    if (!columnMappingStaging.mappingState) {
      setPeridotValidationSummary({
        popup: {
          title: 'Import not ready',
          intro: 'Peridot could not find a saved mapping configuration for this staged file.',
          capabilityLines: [],
          warningLines: ['No data was changed.'],
          closingLines: ['Reopen the mapping workspace and review the mapping choices before importing.'],
        },
        summaryLines: ['Import not ready.'],
        warnings: [],
        hasWarnings: true,
        totalRows: 0,
        acceptedRecordCount: 0,
        unsupportedRowCount: 0,
        capabilityCounts: {},
      });
      setIsPeridotValidationModalOpen(true);
      return;
    }

    try {
      const isWorkbookImport = Boolean(columnMappingStaging.workbookMappingRequired || columnMappingStaging.mappingMode === 'workbook');

      if (isWorkbookImport) {
        const nextWorkbookMapping = workbookMappingState || columnMappingStaging.mappingState;
        const nextWorkbookValidation = workbookValidation || validatePeridotWorkbookMapping(columnMappingStaging.workbookModel, nextWorkbookMapping);

        if (!nextWorkbookValidation?.isValid) {
          const firstError = nextWorkbookValidation?.issues?.find((issue) => issue.severity === 'error');
          throw new Error(firstError?.message || 'Workbook mapping is not valid.');
        }

        const mappedRows = buildPeridotRowsFromWorkbookMapping(columnMappingStaging.workbookModel, nextWorkbookMapping);
        const finalValidationSummary = buildPeridotCsvValidationSummary(mappedRows, PERIDOT_TEMPLATE_COLUMNS);
        const editingSample = Boolean(columnMappingStaging.editingSampleMapping && columnMappingStaging.sampleDatasetId);
        const sampleDefinition = editingSample ? getPeridotSampleDataset(columnMappingStaging.sampleDatasetId) : null;
        const fileLabel = editingSample
          ? `${sampleDefinition?.title || columnMappingStaging.sampleDatasetTitle || 'Sample'} (sample)`
          : `${columnMappingStaging.fileLabel || 'Mapped workbook'} (mapped workbook)`;
        const normalized = buildPeridotCanonicalRuntimeModel(mappedRows, {
          fileLabel,
          sourceKind: editingSample ? 'mapped-workbook-sample' : 'mapped-workbook',
          sourceSheet: nextWorkbookMapping.primarySheetName || 'Mapped workbook',
        });

        setPeridotNormalizedData(normalized);
        setPeridotFileLabel(fileLabel);
        setPeridotValidationSummary(finalValidationSummary);
        setIsPeridotValidationModalOpen(true);
        setActiveMappedDataSource({
          ...columnMappingStaging,
          status: 'ready',
          mappingState: nextWorkbookMapping,
          mappingMode: 'workbook',
          workbookMappingRequired: true,
          savedMappingAt: new Date().toLocaleTimeString(),
        });
        // The transient editing/staging copy can now be removed. The active mapped
        // source above retains the original workbook plus accepted mapping state.
        setColumnMappingStaging(null);
        setIsColumnMappingModalOpen(false);
        resetActiveDataInteractionState();
        setVisualizationsWorkspacePanel('geographic-map');
        setViewMode('geographic');
        setPersonLayoutMode('geographic');
        setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.VISUALIZATIONS);
        setIsSidePanelOpen(false);
        return;
      }

      const nextCoreMapping = coreMapping || columnMappingStaging.mappingState?.coreMapping || {};
      const nextTemporalMapping = temporalMapping || columnMappingStaging.mappingState?.temporalMapping || {};
      const nextTemporalNoteMappings = temporalNoteMappings || columnMappingStaging.mappingState?.temporalNoteMappings || {};
      const nextTemporalAssertionMappings = temporalAssertionMappings || columnMappingStaging.mappingState?.temporalAssertionMappings || [];
      const nextPointMapping = pointMapping || columnMappingStaging.mappingState?.pointMapping || {};
      const nextRouteCoordinatePairMapping = routeCoordinatePairMapping || columnMappingStaging.mappingState?.routeCoordinatePairMapping || {};
      const nextPlaceParts = placeParts || columnMappingStaging.mappingState?.placeParts || [];
      const nextRelationshipParts = relationshipParts || columnMappingStaging.mappingState?.relationshipParts || [];
      const nextIdentityMapping = identityMapping || columnMappingStaging.mappingState?.identityMapping || { record: { strategy: 'row', columns: [] }, entityGroups: [] };
      const nextRelationshipMetadataMapping = relationshipMetadataMapping || columnMappingStaging.mappingState?.relationshipMetadataMapping || {};
      const nextCustomFieldSelections = customFieldSelections || columnMappingStaging.mappingState?.customFieldSelections || [];
      const mappedRows = applyPeridotGeneralizedColumnMapping(columnMappingStaging.rows || [], {
        tableOrientation: tableOrientation || columnMappingStaging.mappingState?.tableOrientation || 'columns',
        placeParts: nextPlaceParts,
        relationshipParts: nextRelationshipParts,
        identityMapping: nextIdentityMapping,
        relationshipMetadataMapping: nextRelationshipMetadataMapping,
        coreMapping: nextCoreMapping,
        temporalMapping: nextTemporalMapping,
        temporalNoteMappings: nextTemporalNoteMappings,
        temporalAssertionMappings: nextTemporalAssertionMappings,
        pointMapping: nextPointMapping,
        routeCoordinatePairMapping: nextRouteCoordinatePairMapping,
        customFieldSelections: nextCustomFieldSelections,
      });
      const finalValidationSummary = validationSummary || buildPeridotCsvValidationSummary(mappedRows, PERIDOT_TEMPLATE_COLUMNS);
      const editingSample = Boolean(columnMappingStaging.editingSampleMapping && columnMappingStaging.sampleDatasetId);
      const sampleDefinition = editingSample ? getPeridotSampleDataset(columnMappingStaging.sampleDatasetId) : null;
      const fileLabel = editingSample
        ? `${sampleDefinition?.title || columnMappingStaging.sampleDatasetTitle || 'Sample'} (sample)`
        : `${columnMappingStaging.fileLabel || 'Mapped table'} (mapped)`;
      const normalized = buildPeridotCanonicalRuntimeModel(mappedRows, {
        fileLabel,
        sourceKind: editingSample ? 'mapped-single-table-sample' : 'mapped-single-table',
        sourceSheet: columnMappingStaging.mappingState?.sourceSheet || 'Uploaded table',
      });

      setPeridotNormalizedData(normalized);
      setPeridotFileLabel(fileLabel);
      setPeridotValidationSummary(finalValidationSummary);
      setIsPeridotValidationModalOpen(true);
      const acceptedMappingState = {
        ...(columnMappingStaging.mappingState || {}),
        datasetProfileId: activeDatasetProfileId,
        tableOrientation: tableOrientation || columnMappingStaging.mappingState?.tableOrientation || 'columns',
        placeParts: nextPlaceParts,
        relationshipParts: nextRelationshipParts,
        identityMapping: nextIdentityMapping,
        relationshipMetadataMapping: nextRelationshipMetadataMapping,
        coreMapping: nextCoreMapping,
        temporalMapping: nextTemporalMapping,
        temporalNoteMappings: nextTemporalNoteMappings,
        temporalAssertionMappings: nextTemporalAssertionMappings,
        pointMapping: nextPointMapping,
        routeCoordinatePairMapping: nextRouteCoordinatePairMapping,
        customFieldSelections: nextCustomFieldSelections,
      };
      setActiveMappedDataSource({
        ...columnMappingStaging,
        status: 'ready',
        mappingState: acceptedMappingState,
        mappingMode: 'single-table',
        workbookMappingRequired: false,
        savedMappingAt: new Date().toLocaleTimeString(),
      });
      // The transient editing/staging copy can now be removed. The active mapped
      // source above retains the original rows plus accepted mapping state.
      setColumnMappingStaging(null);
      setIsColumnMappingModalOpen(false);
      resetActiveDataInteractionState();
      setVisualizationsWorkspacePanel('geographic-map');
      setViewMode('geographic');
      setPersonLayoutMode('geographic');
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.VISUALIZATIONS);
      setIsSidePanelOpen(false);
    } catch (error) {
      setPeridotValidationSummary({
        popup: {
          title: 'Import failed',
          intro: `Peridot could not import the mapped table: ${error instanceof Error ? error.message : 'Unknown error'}`,
          capabilityLines: [],
          warningLines: [],
          closingLines: ['No data was changed.'],
        },
        summaryLines: ['Import failed.'],
        warnings: [],
        hasWarnings: true,
        totalRows: 0,
        acceptedRecordCount: 0,
        unsupportedRowCount: 0,
        capabilityCounts: {},
      });
      setIsPeridotValidationModalOpen(true);
    }
  };

  const openActiveMappedDataEditor = () => {
    if (!activeMappedDataSource) return;
    setColumnMappingStaging({
      ...activeMappedDataSource,
      status: 'ready',
      editingActiveData: true,
      stagedAt: new Date().toLocaleTimeString(),
    });
    openColumnMappingWorkspace();
  };

  const clearColumnMappingStaging = () => {
    setColumnMappingStaging(null);
    setIsColumnMappingModalOpen(false);
  };

  // Closing or cancelling the mapping workspace means abandoning the currently
  // staged upload. Peridot should not surface abandoned staged files as public
  // resumable state in the Data workspace.
  const discardColumnMappingStaging = () => {
    setColumnMappingStaging(null);
    setIsColumnMappingModalOpen(false);
  };

  const getMapSvgElement = () => mapViewportRef.current?.querySelector('svg') || null;

  const handleExportSvg = async () => {
    try {
      const svgElement = getMapSvgElement();
      if (!svgElement) {
        setExportStatus({ kind: 'error', message: 'SVG export failed: map not found.' });
        return;
      }
      const cartoMap = viewMode === 'geographic' || (viewMode === 'person' && personLayoutMode === 'geographic');
      const serialized = cartoMap
        ? await serializeSvgWithEmbeddedImagesForExport(svgElement, {
          title: pageTitle,
          subtitleLines: exportSubtitleLines,
          cartoAttribution: true,
        })
        : serializeSvgForExport(svgElement, {
          title: pageTitle,
          subtitleLines: exportSubtitleLines,
        });
      const result = triggerDownload(
        new Blob([serialized.markup], { type: 'image/svg+xml;charset=utf-8' }),
        `${slugifyFilenamePart(pageTitle, 'correspondence-visualizer')}-${viewMode}-map.svg`
      );
      setExportStatus({ kind: 'success', message: 'SVG export triggered.', ...result });
    } catch (error) {
      setExportStatus({ kind: 'error', message: `SVG export failed: ${error instanceof Error ? error.message : 'Unknown error'}` });
    }
  };

  const handleExportPng = async (exportOptions = {}) => {
    try {
      const svgElement = getMapSvgElement();
      if (!svgElement) {
        setExportStatus({ kind: 'error', message: 'PNG export failed: map not found.' });
        return;
      }

      const includeTitle = Boolean(exportOptions.includeTitle);
      const title = includeTitle ? String(exportOptions.title || pageTitle || '').trim() : '';
      const footerLines = buildMapPngExportFooterLines(exportOptions);
      const cartoMap = viewMode === 'geographic' || (viewMode === 'person' && personLayoutMode === 'geographic');
      const pngBlob = await renderSvgElementToPngBlob(svgElement, {
        title,
        footerLines,
        embedExternalImages: cartoMap,
        cartoAttribution: cartoMap,
      });
      const result = triggerDownload(
        pngBlob,
        `${slugifyFilenamePart(title || pageTitle, 'correspondence-visualizer')}-${viewMode}-map.png`
      );
      setExportStatus({ kind: 'success', message: 'PNG export triggered.', ...result });
    } catch (error) {
      setExportStatus({ kind: 'error', message: `PNG export failed: ${error instanceof Error ? error.message : 'Unknown error'}` });
    }
  };

  const handleExportEdgesCsv = () => {
    try {
      const csv = rowsToCsv(exportEdgesRows);
      const result = triggerDownload(
        new Blob([csv], { type: 'text/csv;charset=utf-8' }),
        `${slugifyFilenamePart(pageTitle, 'correspondence-visualizer')}-${viewMode}-edges.csv`
      );
      setExportStatus({ kind: 'success', message: 'Routes CSV export triggered.', ...result });
    } catch (error) {
      setExportStatus({ kind: 'error', message: `Routes CSV export failed: ${error instanceof Error ? error.message : 'Unknown error'}` });
    }
  };

  const handleExportNodesCsv = () => {
    try {
      const csv = rowsToCsv(exportNodesRows);
      const result = triggerDownload(
        new Blob([csv], { type: 'text/csv;charset=utf-8' }),
        `${slugifyFilenamePart(pageTitle, 'correspondence-visualizer')}-${viewMode}-nodes.csv`
      );
      setExportStatus({ kind: 'success', message: 'Nodes CSV export triggered.', ...result });
    } catch (error) {
      setExportStatus({ kind: 'error', message: `Nodes CSV export failed: ${error instanceof Error ? error.message : 'Unknown error'}` });
    }
  };

  const applyThemePreset = (presetKey) => {
    const preset = MAP_STYLE_PRESETS[presetKey];
    if (!preset) return;
    setThemePresetKey(presetKey);
    setThemeTuning((prev) => ({
      ...prev,
      ...preset,
    }));
  };

  const resetTheme = () => {
    setThemePresetKey('peridot');
    setThemeTuning(THEME_DEFAULTS);
  };

  const handleEdgeEnter = (edge, point) => {
    setHoveredEdgeId(edge.id);
    setHoverCard(buildHoverCardState(formatRelationshipEndpointPair(edge), buildEdgeHoverSummary(edge), point));
  };

  const handleEdgeLeave = () => {
    setHoveredEdgeId('');
    setHoverCard(null);
  };


  const {
    handleBlankMapClick: handleBlankMapClickBase,
    handleEdgeClick,
    handleNodeHover,
    handleNodeClick,
  } = buildMapInteractionHandlers({
    clearSelection,
    setHoverCard,
    setHoveredEdgeId,
    setSelectedSelection,
    setShowAllLinkedLetters,
    setShowRightSidebar,
    buildHoverCardState,
    buildNodeHoverTitle,
    buildNodeHoverSummary,
    buildEdgeHoverSummary,
    formatRelationshipEndpointPair,
    viewMode,
  });

  const handleBlankMapClick = (...args) => {
    handleBlankMapClickBase(...args);
    if (showRightSidebar || inspectorPresentationMode === INSPECTOR_PRESENTATION_MODES.COMPACT) {
      closeCompactInspector();
    }
  };

  const handleNodeHoverWithHighlight = (node, point) => {
    setHoveredNodeId(node?.id || '');
    handleNodeHover(node, point);
  };

  const clearHoveredNodeHighlight = () => {
    setHoveredNodeId('');
  };


  // Measure whenever the Map stage actually attaches, not only when a route
  // selection changes. On initial workbook activation the visualization shell
  // and its selected Map stage can commit in separate React renders.
  useLayoutEffect(() => {
    const element = mapViewportElement;
    if (!element) {
      // An absent stage must not retain dimensions from a previous view.
      setMapViewportSize((prev) => (
        prev.width === 0 && prev.height === 0 ? prev : { width: 0, height: 0 }
      ));
      return undefined;
    }

    const updateSize = () => {
      const nextWidth = Math.max(0, Math.round(element.clientWidth || 0));
      const nextHeight = Math.max(0, Math.round(element.clientHeight || 0));
      setMapViewportSize((prev) => (
        prev.width === nextWidth && prev.height === nextHeight
          ? prev
          : { width: nextWidth, height: nextHeight }
      ));
    };

    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(element);
    window.addEventListener('resize', updateSize);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [mapViewportElement]);

  useEffect(() => {
    if (!hoverCard) return undefined;
    const handleMove = (event) => {
      const dx = event.clientX - (hoverCard.clientX ?? 0);
      const dy = event.clientY - (hoverCard.clientY ?? 0);
      if (Math.sqrt(dx * dx + dy * dy) > 110) {
        setHoverCard(null);
        setHoveredEdgeId('');
      }
    };
    const handleDown = () => {
      setHoverCard(null);
      setHoveredEdgeId('');
        };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mousedown', handleDown);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mousedown', handleDown);
    };
  }, [hoverCard]);

  // The first geographic fit must use the complete dataset-derived chronology.
  // Later user range changes and playback do not trigger a new fit.
  const mapInitialFitReady = availableTemporalRoles.every((role) => enabledTemporalRoleSet.has(role))
    && (timelineMonths.length === 0 || (rangeStart === 0 && rangeEnd === timelineMonths.length - 1));

  const mapStageProps = buildMapStageProps({
    mapViewportRef: registerMapViewport,
    mapViewportSize,
    graph,
    hoveredEdgeId,
    hoveredNodeId,
    handleEdgeEnter,
    handleEdgeLeave,
    handleEdgeClick,
    handleNodeHover: handleNodeHoverWithHighlight,
    handleNodeLeave: clearHoveredNodeHighlight,
    handleNodeClick,
    showLabels: visualizationsWorkspacePanel === 'force-directed' ? networkSettingsDraft.showLabels : showLabels,
    activeAnimationEdgeIds,
    activeAnimationNodeIds,
    viewMode,
    handleBlankMapClick,
    selectedProps,
    zoomTuning,
    viewResetKey,
    viewStateRef: activeMapViewStateRef,
    projectionMode: geographicProjectionMode,
    cartoStyle: geographicCartoStyle,
    initialFocusStrategy: viewMode === 'person' && personLayoutMode === 'force' ? 'force-dense-cluster' : 'fit-all',
    initialFitReady: mapInitialFitReady,
    networkFollowActive: visualizationsWorkspacePanel === 'force-directed' && networkFollowPlayback && isPlaying && playbackIndex >= 0,
    networkFollowEnabled: networkFollowPlayback,
    onSuspendNetworkFollow: () => setNetworkFollowPlayback(false),
    hoverCard,
    personLayoutMode,
  });

  // PREPARE THE FULL LEFT PANEL PROP CONTRACT
  // This object is the handoff from App.jsx orchestration into the control
  // panel subtree. If the panel ever whites out when opened, inspect this
  // contract and the receiving child props before attempting new extraction.
  const leftControlPanelProps = buildLeftControlPanelProps({
    showLeftSidebar,
    showRightSidebar,
    setShowLeftSidebar,
    setShowRightSidebar,
    showDataInputsPanel,
    setShowDataInputsPanel,
    showVisualizationTypePanel,
    setShowVisualizationTypePanel,
    showDisplayControlsPanel,
    setShowDisplayControlsPanel,
    showTimelinePanel,
    setShowTimelinePanel,
    showExportPanel,
    setShowExportPanel,
    showSummaryPanel,
    setShowSummaryPanel,
    showThemePanel,
    setShowThemePanel,
    peridotFileLabel,
    peridotValidationSummary,
    isPeridotValidationModalOpen,
    handlePeridotCsvUpload,
    handleDownloadPeridotTemplate,
    closePeridotValidationModal: () => setIsPeridotValidationModalOpen(false),
    columnMappingStaging,
    isColumnMappingModalOpen,
    handleColumnMappingTableUpload,
    openColumnMappingModal: openColumnMappingWorkspace,
    clearColumnMappingStaging,
    rowDiagnostics,
    showLabels,
    setShowLabels,
    viewMode,
    setViewMode,
    personLayoutMode,
    setPersonLayoutMode,
    search,
    setSearch,
    personFilter,
    setPersonFilter,
    placeFilter,
    setPlaceFilter,
    routePlaceFilter,
    setRoutePlaceFilter,
    routePeopleFilter,
    setRoutePeopleFilter,
    searchFilterSuggestions,
    timelineMode,
    setTimelineMode,
    currentRangeLabel,
    timelineMonths,
    rangeStart,
    setRangeStart,
    rangeEnd,
    setRangeEnd,
    currentPlaybackLabel,
    currentPlaybackSpeedLabel,
    playbackSpeedOptions,
    playbackSpeed,
    setPlaybackSpeed,
    isPlaying,
    setIsPlaying,
    playbackIndex,
    setPlaybackIndex,
    selectedRowsForPlayback,
    applyThemePreset,
    resetTheme,
    handleExportSvg,
    handleExportPng,
    handleExportEdgesCsv,
    handleExportNodesCsv,
    graph, exportStatus, }); const inspectorPanelProps = buildInspectorPanelProps({
    showRightSidebar,
    setShowRightSidebar,
    setShowLeftSidebar,
    showInspectorInfo,
    setShowInspectorInfo,
    selectedProps,
    clearSelection,
    viewMode,
    onOpenPersonDetail: openInspectorPersonDetail,
    onOpenPlaceDetail: openInspectorPlaceDetail,
    onOpenLetterDetail: openInspectorLetterDetail,
    onOpenMappedConnection: openInspectorMappedConnection,
    onSearchRelated: prepareInspectorExploreSearch,
    inspectorHistoryLength: inspectorHistory.length,
    onBackInspector: goBackInspector,
    onCloseInspector: closeCompactInspector,
    onExpandInspector: expandInspectorToWorkspace,
    linkedLettersToShow,
    selectedLetterMetadata,
    showAllLinkedLetters,
    setShowAllLinkedLetters,
    isLetterSectionExpanded,
    toggleLetterSection,
  });

  const inspectorShellComponents = {
    SidebarToggleComponent: SidebarToggle,
    InspectorHeaderComponent: InspectorHeader,
    InspectorBackButtonComponent: InspectorBackButton,
  };

  const inspectorViewComponents = {
    InspectorEmptyState: InspectorEmptyStateView,
    InspectorClusterView: (props) => (
      <InspectorClusterViewView
        {...props}
        InspectorSummaryCardComponent={InspectorSummaryCard}
        InspectorClearSelectionButtonComponent={InspectorClearSelectionButton}
      />
    ),
    InspectorNodeView: (props) => (
      <InspectorNodeViewView
        {...props}
        InspectorSummaryCardComponent={InspectorSummaryCard}
        PersonMetadataCardComponent={PersonMetadataCard}
        MissingPersonMetadataCardComponent={MissingPersonMetadataCard}
        InspectorConnectedCorrespondentsComponent={InspectorConnectedCorrespondents}
        InspectorPersonPlacesComponent={InspectorPersonPlaces}
        LinkedLettersPanelComponent={LinkedLettersPanel}
        InspectorClearSelectionButtonComponent={InspectorClearSelectionButton}
      />
    ),
    InspectorChartMarkView: InspectorChartMarkView,
    InspectorTimelineEventView: (props) => (
      <InspectorTimelineEventViewView
        {...props}
        InspectorSummaryCardComponent={InspectorSummaryCard}
        InspectorClearSelectionButtonComponent={InspectorClearSelectionButton}
      />
    ),
    InspectorEdgeView: (props) => (
      <InspectorEdgeViewView
        {...props}
        InspectorSummaryCardComponent={InspectorSummaryCard}
        LinkedLettersPanelComponent={LinkedLettersPanel}
        InspectorClearSelectionButtonComponent={InspectorClearSelectionButton}
      />
    ),
    InspectorLetterView: (props) => (
      <LinkedLetterDetailPage
        {...props}
        onBack={goBackInspector}
      />
    ),
  };

  // PERIDOT_LOADER_ORCHESTRATION_V3
  // Diagnostics are development-only. Keep the Canvas on the main thread
  // until measured processing stalls justify a more invasive approach.
  const runPeridotTransition = (label, action, options = {}) => {
    if (typeof action !== 'function') return;
    if (typeof window === 'undefined') return action();

    const sequence = ++transitionSequenceRef.current;
    clearPeridotTransitionSchedule();
    const minimumDuration = Number.isFinite(options.minimumDuration)
      ? Math.max(0, options.minimumDuration) : 350;
    const startedAt = window.performance.now();
    const diagnostics = import.meta.env.DEV;
    const timings = { label: label || 'Opening…', sequence, activatedAt: startedAt };
    setTransitionState({ active: true, label: label || 'Opening…' });

    const scheduleFrame = (callback) => {
      const frameId = window.requestAnimationFrame(() => {
        transitionFrameIdsRef.current = transitionFrameIdsRef.current.filter(id => id !== frameId);
        if (transitionSequenceRef.current === sequence) callback();
      });
      transitionFrameIdsRef.current.push(frameId);
    };
    const finishTransition = () => {
      timings.operationDoneAt = window.performance.now();
      scheduleFrame(() => scheduleFrame(() => {
        timings.destinationFramesAt = window.performance.now();
        const remaining = Math.max(0, minimumDuration - (timings.destinationFramesAt - startedAt));
        transitionTimerRef.current = window.setTimeout(() => {
          transitionTimerRef.current = null;
          if (transitionSequenceRef.current !== sequence) return;
          timings.dismissAt = window.performance.now();
          if (diagnostics) {
            const rounded = (value) => Math.round(value * 10) / 10;
            console.info('[Peridot loader timing]', {
              operation: timings.label,
              firstPaintOpportunityMs: rounded((timings.paintOpportunityAt ?? startedAt) - startedAt),
              operationMs: rounded(timings.operationDoneAt - (timings.actionStartAt ?? startedAt)),
              postOperationFramesMs: rounded(timings.destinationFramesAt - timings.operationDoneAt),
              totalOverlayMs: rounded(timings.dismissAt - startedAt),
              status: timings.failed ? 'failed' : 'completed',
            });
          }
          setTransitionState(current => ({ ...current, active: false }));
        }, remaining);
      }));
    };
    // Two animation frames establish a paint opportunity. A separate task
    // boundary allows the browser to paint before synchronous mapping starts.
    scheduleFrame(() => scheduleFrame(() => {
      timings.paintOpportunityAt = window.performance.now();
      transitionTimerRef.current = window.setTimeout(() => {
        transitionTimerRef.current = null;
        if (transitionSequenceRef.current !== sequence) return;
        timings.actionStartAt = window.performance.now();
        try {
          Promise.resolve(action()).then(finishTransition, error => {
            timings.failed = true;
            console.error('Peridot transition operation failed:', error);
            finishTransition();
          });
        } catch (error) {
          timings.failed = true;
          console.error('Peridot transition operation failed:', error);
          finishTransition();
        }
      }, 0);
    }));
  };

  const openDataWorkspace = () => {
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.DATA) {
      setIsSidePanelOpen(false);
      return;
    }
    setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.DATA);
    setIsSidePanelOpen(false);
  };

  function openColumnMappingWorkspace() {
    const openMappingWorkspace = () => {
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.DATA);
      setIsSidePanelOpen(false);
      setIsColumnMappingModalOpen(true);
    };

    if (isColumnMappingModalOpen && workspaceMode === PERIDOT_WORKSPACE_MODES.DATA) {
      setIsSidePanelOpen(false);
      return;
    }

    runPeridotTransition('Opening Data Mapping…', openMappingWorkspace);
  }

  const openVisualizationsWorkspace = () => {
    if (!peridotNormalizedData) {
      if (workspaceMode === PERIDOT_WORKSPACE_MODES.DATA_REQUIRED && datasetRequiredDestination === 'visualize') {
        setIsSidePanelOpen(false);
        return;
      }
      setDatasetRequiredDestination('visualize');
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.DATA_REQUIRED);
      setIsSidePanelOpen(false);
      return;
    }
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.VISUALIZATIONS) {
      setIsSidePanelOpen(false);
      return;
    }

    const openVisualizations = () => {
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.VISUALIZATIONS);
      setIsSidePanelOpen(false);
    };

    if (hasInitializedVisualizations) {
      openVisualizations();
      return;
    }

    runPeridotTransition('Opening Visualize…', openVisualizations);
  };

  const useSampleData = () => {
    setIsSampleChooserOpen(true);
    setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.DATA);
    setIsSidePanelOpen(false);
  };

  const selectGeographicMapVisualization = () => {
    const alreadyActive = workspaceMode === PERIDOT_WORKSPACE_MODES.VISUALIZATIONS
      && visualizationsWorkspacePanel === 'geographic-map'
      && viewMode === 'geographic'
      && personLayoutMode === 'geographic';
    if (alreadyActive) return;
    runPeridotTransition('Loading Map…', () => {
      setVisualizationsWorkspacePanel('geographic-map');
      setViewMode('geographic');
      setPersonLayoutMode('geographic');
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.VISUALIZATIONS);
      setIsSidePanelOpen(false);
    }, { minimumDuration: 650 });
  };

  const selectForceDirectedVisualization = () => {
    const alreadyActive = workspaceMode === PERIDOT_WORKSPACE_MODES.VISUALIZATIONS
      && visualizationsWorkspacePanel === 'force-directed'
      && viewMode === 'person'
      && personLayoutMode === 'force';
    if (alreadyActive) return;
    runPeridotTransition('Loading Network…', () => {
      setVisualizationsWorkspacePanel('force-directed');
      setViewMode('person');
      setPersonLayoutMode('force');
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.VISUALIZATIONS);
      setIsSidePanelOpen(false);
    }, { minimumDuration: 650 });
  };

  const selectTimelineVisualization = () => {
    const alreadyActive = workspaceMode === PERIDOT_WORKSPACE_MODES.VISUALIZATIONS
      && visualizationsWorkspacePanel === 'timeline';
    if (alreadyActive) return;
    runPeridotTransition('Loading Timeline…', () => {
      setVisualizationsWorkspacePanel('timeline');
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.VISUALIZATIONS);
      setIsSidePanelOpen(false);
    }, { minimumDuration: 650 });
  };

  const invalidateChartsIIMarkSelection = useCallback((chartKey) => {
    setSelectedSelection(current => current?.kind === 'chart-mark' && current.chartKey === chartKey ? null : current);
  }, []);

  const handleExitChartsIIViewer = () => {
    if (selectedSelection?.kind !== 'chart-mark') return;
    setSelectedSelection(null);
    setInspectorHistory([]);
    setInspectorPresentationMode(INSPECTOR_PRESENTATION_MODES.CLOSED);
    setShowRightSidebar(false);
  };

  // A chart-mark selection does not outlive its viewing context. Navigating
  // to Data/Explore or another visualization clears it; an explicitly opened
  // Inspector workspace remains available for the researcher's inspection.
  useEffect(() => {
    if (selectedSelection?.kind !== 'chart-mark') return;
    const withinChartViewer = workspaceMode === PERIDOT_WORKSPACE_MODES.VISUALIZATIONS
      && visualizationsWorkspacePanel === 'analytics';
    if (!withinChartViewer && workspaceMode !== PERIDOT_WORKSPACE_MODES.INSPECTOR) {
      handleExitChartsIIViewer();
    }
  }, [workspaceMode, visualizationsWorkspacePanel, selectedSelection?.kind]);

  const handleChartsIIMarkClick = (mark) => {
    if (!mark || mark.kind !== 'chart-mark') return;
    setShowRightSidebar(true);
    setSelectedSelection({ ...mark, id: `chart-mark:${mark.chartKey}:${mark.label}` });
    setShowAllLinkedLetters(false);
  };

  const handleTimelineEventClick = (event) => {
    const row = event?.row || null;
    if (!event || !row) return;
    setShowRightSidebar(true);
    setSelectedSelection({
      kind: 'timeline-event',
      id: `timeline-event:${event.id}`,
      event,
      row,
    });
    setShowAllLinkedLetters(false);
  };

  // Configuration-only updates must never open the Inspector or change its
  // selection/history. Only an actual clicked Timeline mark opens it.
  const handleTimelineEventPresentationChange = (event) => {
    setSelectedSelection((current) => refreshSelectedTimelinePresentation(current, event));
  };

  const openAnalyticsWorkspace = () => {
    const alreadyActive = workspaceMode === PERIDOT_WORKSPACE_MODES.VISUALIZATIONS
      && visualizationsWorkspacePanel === 'analytics';
    if (alreadyActive) return;
    runPeridotTransition('Loading Charts…', () => {
      setVisualizationsWorkspacePanel('analytics');
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.VISUALIZATIONS);
      setIsSidePanelOpen(false);
    }, { minimumDuration: 650 });
  };


  const routeTutorialStepToWorkspace = (step) => {
    if (!step) return;

    if (step.workspace === 'home') {
      openHomeWorkspace();
      return;
    }

    if (step.workspace === 'search') {
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.SEARCH);
      setIsSidePanelOpen(false);
      return;
    }

    openVisualizationsWorkspace();
  };

  const startTutorial = () => {
    tutorialReturnFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    if (!peridotNormalizedData) {
      setPendingTutorialSampleSelection(true);
      setIsSampleChooserOpen(true);
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.DATA);
      setIsSidePanelOpen(false);
      return;
    }
    const startStep = getPeridotTutorialStep(PERIDOT_TUTORIAL_START_INDEX);
    setTutorialStepIndex(PERIDOT_TUTORIAL_START_INDEX);
    setIsTutorialActive(true);
    routeTutorialStepToWorkspace(startStep);
  };

  const closeTutorial = () => {
    setIsTutorialActive(false);
    window.requestAnimationFrame(() => {
      const returnTarget = tutorialReturnFocusRef.current;
      if (returnTarget?.isConnected) returnTarget.focus();
      tutorialReturnFocusRef.current = null;
    });
  };

  const goToPreviousTutorialStep = () => {
    if (tutorialStepIndex <= PERIDOT_TUTORIAL_START_INDEX) {
      closeTutorial();
      openHomeWorkspace();
      return;
    }

    const nextIndex = tutorialStepIndex - 1;
    setTutorialStepIndex(nextIndex);
    routeTutorialStepToWorkspace(getPeridotTutorialStep(nextIndex));
  };

  const goToNextTutorialStep = () => {
    if (tutorialStepIndex >= PERIDOT_TUTORIAL_STEPS.length - 1) {
      closeTutorial();
      return;
    }

    const nextIndex = tutorialStepIndex + 1;
    setTutorialStepIndex(nextIndex);
    routeTutorialStepToWorkspace(getPeridotTutorialStep(nextIndex));
  };

  const activeTutorialStep = getPeridotTutorialStep(tutorialStepIndex);

  const homeWorkspaceProps = {
    // Open the native file chooser on Home and reuse the generalized upload flow.
    onUploadData: handleColumnMappingTableUpload,
    // Home's sample action opens the existing chooser; it does not automatically
    // activate or replace the user's currently selected dataset.
    onUseSampleData: useSampleData,
    onStartTutorial: startTutorial,
  };

  const dataWorkspaceProps = {
    peridotFileLabel,
    peridotValidationSummary,
    columnMappingStaging,
    activeMappedDataSource: activeMappedDataSource?.isSampleData ? null : activeMappedDataSource,
    activeSampleDataSource: activeMappedDataSource?.isSampleData ? activeMappedDataSource : null,
    handleDownloadPeridotTemplate,
    handleColumnMappingTableUpload,
    openColumnMappingModal: openColumnMappingWorkspace,
    openActiveMappedDataEditor,
    clearColumnMappingStaging,
    onUseSampleData: useSampleData,
    sampleChooserOpen: isSampleChooserOpen,
    sampleDatasets: PERIDOT_SAMPLE_DATASETS.map((sample) => ({ ...sample, downloadUrl: getPeridotSampleDatasetUrl(sample) })),
    onCloseSampleChooser: () => { setIsSampleChooserOpen(false); setPendingTutorialSampleSelection(false); },
    onExploreSample: activatePeridotSampleData,
    onEditSampleMapping: editPeridotSampleMapping,
    sampleLoadingId,
  };

  const columnMappingWorkspaceProps = {
    open: isColumnMappingModalOpen,
    staging: columnMappingStaging,
    onClose: discardColumnMappingStaging,
    onSaveMapping: handleSaveColumnMappingState,
    // PERIDOT_LOADER_MAPPING_CONFIRM_V2: preserve the existing mapping handler.
    onConfirmImport: (...args) => runPeridotTransition(
      'Processing mapped data…',
      () => handleConfirmColumnMappingImport(...args),
      { minimumDuration: 350 }
    ),
    onResetSampleMapping: resetPeridotSampleMapping,
  };

  const themeWorkspaceProps = {
    themePresetKey,
    applyThemePreset,
    resetTheme,
    onOpenVisualizations: openVisualizationsWorkspace,
  };

  const analyticsWorkspaceProps = {
    // Charts II recommendations use the Explore-filtered availability scope,
    // independent of the currently visible playback position.
    chartsIIProfileRows: analyticsAvailabilityRows,
    // Charts II consumes the chronology-scoped rows directly. Its field
    // inventory and configurations live in the Charts II Builder.
    chartsIIPreviewRows: analyticsRows,
  };

  const timelineControlsProps = {
    chronologySourceBounds,
    currentRangeLabel,
    timelineMonths,
    rangeStart,
    setRangeStart,
    rangeEnd,
    setRangeEnd,
    calendarWindowStart,
    calendarWindowEnd,
    setCalendarWindow,
    currentPlaybackLabel,
    currentPlaybackSpeedLabel,
    playbackSpeedOptions,
    playbackSpeed,
    setPlaybackSpeed,
    isPlaying,
    setIsPlaying,
    playbackIndex,
    setPlaybackIndex,
    selectedRowsForPlayback,
    timelineMode,
    setTimelineMode,
    availableTemporalRoles,
    enabledTemporalRoles,
    setEnabledTemporalRoles,
    timelinePlaybackMode,
    setTimelinePlaybackMode,
  };

  const visualizationWorkspaceProps = {
    fullscreenControls,
    pageTitle,
    setPageTitle,
    mapStageProps,
    MapStageComponent: MapStage,
    viewMode,
    personLayoutMode,
    visualizationsWorkspacePanel,
    analyticsWorkspaceProps,
    onSelectGeographicMap: selectGeographicMapVisualization,
    onSelectForceDirected: selectForceDirectedVisualization,
    onSelectTimeline: selectTimelineVisualization,
    onInspectChartMark: handleChartsIIMarkClick,
    onChartResultChange: invalidateChartsIIMarkSelection,
    onExitChartViewer: handleExitChartsIIViewer,
    timelineWorkspaceProps: {
      // Key remounts Timeline only for a genuinely different mapped dataset.
      // The session itself persists across visualization and page switches.
      datasetSessionKey: timelineIIDatasetRevision,
      initialChronologySession: restoreTimelineIISession,
      onChronologySessionChange: saveTimelineIISession,
      // Visualize may remain mounted beneath Data/Explore/Inspector.
      isChronologyActive: workspaceMode === PERIDOT_WORKSPACE_MODES.VISUALIZATIONS,
      events: timelineWorkspaceEvents,
      domainEvents: timelineWorkspaceDomainEvents,
      chronologySourceBounds,
      // Structural relationships respect applied Search filters, not the
      // most recently active indexed chronology window.
      relationshipRows: entityRelationshipStructureRows,
      selectedEventId: selectedSelection?.kind === 'timeline-event' ? selectedSelection?.event?.id || '' : '',
      onEventClick: handleTimelineEventClick,
      onEventPresentationChange: handleTimelineEventPresentationChange,
    },
    onOpenAnalytics: openAnalyticsWorkspace,
    onOpenSearch: () => {
      if (workspaceMode === PERIDOT_WORKSPACE_MODES.SEARCH) return;
      runPeridotTransition('Opening Explore…', () => {
        setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.SEARCH);
        setIsSidePanelOpen(false);
      });
    },
    onOpenExplore: () => {
      // Explore is now the product entry point for Advanced Search and dataset capabilities.
      if (workspaceMode === PERIDOT_WORKSPACE_MODES.SEARCH) return;
      runPeridotTransition('Opening Explore…', () => {
        setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.SEARCH);
        setIsSidePanelOpen(false);
      });
    },
    timelineControlsProps,
    exportControls: {
      exportStatus,
      handleExportSvg,
      handleExportPng,
      handleExportEdgesCsv,
      handleExportNodesCsv,
      graph,
      defaultExportTitle: pageTitle,
    },
    visualizationAvailability,
    networkControls: {
      settings: networkSettings,
      draft: networkSettingsDraft,
      spacing: networkSpacing,
      followPlayback: networkFollowPlayback,
      onToggleFollowPlayback: () => setNetworkFollowPlayback(value => !value),
      onPreview: (next) => {
        const normalized = normalizeNetworkSettings(next);
        if (JSON.stringify(normalized.clustering) !== JSON.stringify(networkSettingsDraft.clustering)) {
          if (selectedSelection?.kind === 'cluster') clearSelection();
          setHoveredNodeId('');
          setHoveredEdgeId('');
          setHoverCard(null);
        }
        setNetworkSettingsDraft(normalized);
      },
      onApply: () => setNetworkSettings(networkSettingsDraft),
      onSpacingChange: (next) => {
        const normalized = normalizeNetworkSpacing(next);
        if (normalized === networkSpacing) return;
        setNetworkSpacing(normalized);
        if (selectedSelection?.kind === 'cluster') clearSelection();
        setHoveredNodeId('');
        setHoveredEdgeId('');
        setHoverCard(null);
      },
    },
    geographicAnchorControls: {
      availableRoles: geographicAnchorRoleOptions,
      selectedRoles: geographicAnchorSettings.selectedRoles,
      includeMostFrequent: geographicAnchorSettings.includeMostFrequent,
      defaultSelectedRoles: [],
      defaultIncludeMostFrequent: true,
      lineAnchorRule: geographicRelationshipLineSettings.lineAnchorRule,
      lineFallbackRule: geographicRelationshipLineSettings.fallbackRule,
      defaultLineAnchorRule: 'event-location',
      defaultLineFallbackRule: 'most-frequent',
      cartoStyle: geographicCartoStyle,
      defaultCartoStyle: 'rastertiles/voyager',
      cartoStyles: PERIDOT_CARTO_STYLES,
      showPlaceLabels: geographicNodeLabelSettings.showPlaces,
      showEntityLabels: geographicNodeLabelSettings.showEntities,
      defaultShowPlaceLabels: true,
      defaultShowEntityLabels: false,
      hasEntityGeography: Boolean(availabilityGeographicEntityNetworkSemantics.locations.length || availabilityGeographicEntityNetworkSemantics.relationships.length),
      clustering: mapClustering,
      clusteringDraft: mapClusteringDraft,
      onClusteringPreview: (next) => {
        const normalized = normalizeMapClustering(next);
        if (JSON.stringify(normalized) === JSON.stringify(mapClusteringDraft)) return;
        setMapClusteringDraft(normalized);
        // Cluster identities are centroid-seed based; a reused ID may have new members.
        // Clear obsolete cluster marks instead of highlighting a different evidence set.
        if (selectedSelection?.kind === 'cluster') clearSelection();
        setHoveredNodeId('');
        setHoveredEdgeId('');
        setHoverCard(null);
      },
      onClusteringApply: () => setMapClustering(mapClusteringDraft),
      appearance: mapAppearance,
      appearanceDraft: mapAppearanceDraft,
      onAppearancePreview: (next) => setMapAppearanceDraft(normalizeGraphAppearance(next)),
      onAppearanceApply: () => setMapAppearance(mapAppearanceDraft),
      onApply: applyGeographicMapSettings,
    },
  };

  const searchWorkspaceProps = {
    search,
    setSearch,
    personFilter,
    setPersonFilter,
    placeFilter,
    setPlaceFilter,
    routePlaceFilter,
    setRoutePlaceFilter,
    routePeopleFilter,
    setRoutePeopleFilter,
    capabilityFilters,
    setCapabilityFilters,
    structuredCriteria,
    setStructuredCriteria,
    personSuggestions: searchFilterSuggestions?.people || [],
    placeSuggestions: searchFilterSuggestions?.places || [],
    routePlaceSuggestions: searchFilterSuggestions?.placeRoutes || [],
    routePeopleSuggestions: searchFilterSuggestions?.peopleRoutes || [],
    currentRangeLabel,
    graph,
    rowDiagnostics,
    viewMode,
    timelineMonths,
    rangeStart,
    setRangeStart,
    rangeEnd,
    setRangeEnd,
    setTimelineMode,
    setIsPlaying,
    setPlaybackIndex,
    // Results and Refine use the committed Search + timeline-window scope.
    // They intentionally ignore playback progress. The graph prop remains
    // playback-visible, so map/network animation continues independently.
    searchRows: filteredRowsForActiveFilters,
    browseRows: normalizedRows,
    evidenceBrowseRows: searchRecords,
    onInspectSearchResult: openInspectorSearchResult,
    inspectorExploreDraft,
    onPrepareInvestigateDraft: (criteria) => setInspectorExploreDraft((previous) => ({ id: (previous?.id || 0) + 1, criteria })),
    onOpenVisualizations: openVisualizationsWorkspace,
  };

  const openHomeWorkspace = () => {
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.HOME) {
      setIsSidePanelOpen(false);
      return;
    }
    setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.HOME);
    setIsSidePanelOpen(false);
  };

  const openExploreWorkspaceFromMenu = () => {
    if (!peridotNormalizedData) {
      if (workspaceMode === PERIDOT_WORKSPACE_MODES.DATA_REQUIRED && datasetRequiredDestination === 'explore') {
        setIsSidePanelOpen(false);
        return;
      }
      setDatasetRequiredDestination('explore');
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.DATA_REQUIRED);
      setIsSidePanelOpen(false);
      return;
    }
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.SEARCH) {
      setIsSidePanelOpen(false);
      return;
    }

    const openExplore = () => {
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.SEARCH);
      setIsSidePanelOpen(false);
    };

    if (hasInitializedSearch) {
      openExplore();
      return;
    }

    runPeridotTransition('Opening Explore…', openExplore);
  };

  const openTutorialsWorkspace = () => {
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.TUTORIALS) {
      setIsSidePanelOpen(false);
      return;
    }
    setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.TUTORIALS);
    setIsSidePanelOpen(false);
  };

  const openLearnMoreWorkspaceFromMenu = () => {
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.LEARN_MORE) {
      setIsSidePanelOpen(false);
      return;
    }
    setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.LEARN_MORE);
    setIsSidePanelOpen(false);
  };

  const openThemeWorkspaceFromMenu = () => {
    if (workspaceMode === PERIDOT_WORKSPACE_MODES.THEME) {
      setIsSidePanelOpen(false);
      return;
    }
    setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.THEME);
    setIsSidePanelOpen(false);
  };

  const closeCurrentSidePanel = () => {
    setIsSidePanelOpen(false);
  };

  const inspectorWorkspaceProps = {
    inspectorPanelProps,
    inspectorShellComponents,
    inspectorViewComponents,
    inspectorPresentationMode,
    onCloseInspectorWorkspace: closeInspectorWorkspace,
    inspectorHistory,
    selectedSelection,
    // Resolve display labels against the active graph, not the opaque
    // selection keys. This function never changes stored history or identity.
    getTrailLabel: (entry) => {
      if (entry?.kind === 'node' || entry?.kind === 'cluster') {
        const node = graph?.nodes?.find((candidate) => candidate.id === entry.id)
          || (entry.kind === 'cluster' ? entry.clusterNode : null);
        return getPeridotResearchTrailLabel(node ? { ...entry, ...node, kind: entry.kind } : entry);
      }
      if (entry?.kind === 'registered-connection') return `Connection: ${entry.label || 'Mapped pair'}`;
      if (entry?.kind === 'edge') {
        const edge = graph?.edges?.find((candidate) => candidate.id === entry.id);
        return getPeridotResearchTrailLabel(edge ? { ...entry, ...edge, kind: 'edge' } : entry);
      }
      return getPeridotResearchTrailLabel(entry);
    },
    onJumpToHistory: jumpToInspectorHistory,
  };

  const exploreWorkspaceProps = {
    visualizationAvailability,
    workspaceInspectorPanelProps: inspectorPanelProps,
    inspectorShellComponents,
    inspectorViewComponents,
    onOpenSearch: () => {
      setResolvedWorkspaceMode(PERIDOT_WORKSPACE_MODES.SEARCH);
      setIsSidePanelOpen(false);
    },
    onOpenVisualizations: openVisualizationsWorkspace,
  };

  const tutorialsWorkspaceProps = {
    onStartTutorial: startTutorial,
    // Tutorials currently shows a coming-soon gateway; reuse Data onboarding.
    onOpenData: openDataWorkspace,
  };

  const learnMoreWorkspaceProps = {
    onOpenVisualizations: openVisualizationsWorkspace,
    onStartTutorial: startTutorial,
  };

  const datasetRequiredWorkspaceProps = {
    destination: datasetRequiredDestination,
    onOpenData: openDataWorkspace,
    onUseSampleData: useSampleData,
  };

  const globalNavigationSection = workspaceMode === PERIDOT_WORKSPACE_MODES.DATA
    ? 'data'
    : workspaceMode === PERIDOT_WORKSPACE_MODES.VISUALIZATIONS
      || workspaceMode === PERIDOT_WORKSPACE_MODES.INSPECTOR
      ? 'visualize'
      : workspaceMode === PERIDOT_WORKSPACE_MODES.SEARCH
        || workspaceMode === PERIDOT_WORKSPACE_MODES.EXPLORE
        ? 'explore'
        : workspaceMode === PERIDOT_WORKSPACE_MODES.TUTORIALS
          ? 'tutorials'
          : workspaceMode === PERIDOT_WORKSPACE_MODES.LEARN_MORE
            ? 'about'
            : workspaceMode === PERIDOT_WORKSPACE_MODES.DATA_REQUIRED
              ? datasetRequiredDestination
              : '';

  return (
    <div className={`${museumShellClassName()} peridot-redesign-root`} style={themeStyleVars} data-peridot-menu-redesign="true">
      <style>{`
          .peridot-redesign-root .absolute.top-3.z-50.flex.flex-col.items-center.gap-3.transition-all.duration-150 { display: none !important; }
          .peridot-redesign-root [class*="left-0"][class*="top-0"][class*="h-full"][class*="w-16"],
          .peridot-redesign-root [class*="left-0"][class*="top-0"][class*="min-h"][class*="w-16"],
          .peridot-redesign-root [class*="left-0"][class*="inset-y-0"][class*="w-16"],
          .peridot-redesign-root [class*="bg-[var(--sidebar-bg)]"][class*="w-16"] {
            display: none !important;
            width: 0 !important;
            min-width: 0 !important;
          }
          .peridot-redesign-root aside[class*="w-[420px]"] {
            background: var(--peridot-role-inspector-chrome-bg) !important;
            backdrop-filter: blur(10px) saturate(0.92) !important;
            border-right-color: var(--peridot-role-inspector-card-border) !important;
          }
          .peridot-redesign-root aside[class*="w-[420px]"] > div[class*="overflow-auto"] {
            padding-right: 1.25rem !important;
          }
          .peridot-redesign-root main > .flex.h-full.flex-col > .shrink-0 {
            background: var(--title-bar-bg) !important;
          }
        `}</style>
      <div className="flex h-full min-h-0 flex-col">
        <PeridotGlobalHeader
          activeSection={globalNavigationSection}
          onOpenHome={openHomeWorkspace}
          onOpenData={openDataWorkspace}
          onOpenVisualize={openVisualizationsWorkspace}
          onOpenExplore={openExploreWorkspaceFromMenu}
          onOpenTutorials={openTutorialsWorkspace}
          onOpenAbout={openLearnMoreWorkspaceFromMenu}
        />
        <div ref={fullscreenWorkspaceRef} className="peridot-fullscreen-workspace relative min-h-0 flex-1">
        {/*
          CONTROL PANEL MOUNT POINT
          This is where the entire left control-panel subtree enters the app.
          If the app loads but fails when the cog is clicked, the problem is
          usually somewhere inside the props consumed below this mount point,
          not in the top-level workspace shell itself.
        */}
        <LeftControlPanel
          {...leftControlPanelProps}
          inspectorPanelProps={inspectorPanelProps}
          inspectorShellComponents={inspectorShellComponents}
          inspectorViewComponents={inspectorViewComponents}
        />

        <AppMainWorkspace
          pageTitle={pageTitle}
          setPageTitle={setPageTitle}
          mapStageProps={mapStageProps}
          workspaceMode={workspaceMode}
          keepVisualizationsMounted={hasInitializedVisualizations}
          keepSearchMounted={hasInitializedSearch}
          homeWorkspaceProps={homeWorkspaceProps}
          dataWorkspaceProps={dataWorkspaceProps}
          columnMappingWorkspaceProps={columnMappingWorkspaceProps}
          themeWorkspaceProps={themeWorkspaceProps}
          visualizationWorkspaceProps={visualizationWorkspaceProps}
          exploreWorkspaceProps={exploreWorkspaceProps}
          tutorialsWorkspaceProps={tutorialsWorkspaceProps}
          learnMoreWorkspaceProps={learnMoreWorkspaceProps}
          datasetRequiredWorkspaceProps={datasetRequiredWorkspaceProps}
          searchWorkspaceProps={searchWorkspaceProps}
          inspectorWorkspaceProps={inspectorWorkspaceProps}
        />
        <PeridotTransitionOverlay
          active={transitionState.active}
          label={transitionState.label}
        />
        {isTutorialActive ? (
          <PeridotTutorial
            step={activeTutorialStep}
            canGoBack
            isLastStep={tutorialStepIndex === PERIDOT_TUTORIAL_STEPS.length - 1}
            inspectorSelection={selectedProps}
            inspectorPresentationMode={inspectorPresentationMode}
            workspaceMode={workspaceMode}
            tutorialCapabilities={{
              hasTimelineDates: timelineMonths.length > 0,
              hasSelectableVisualization: Boolean(graph.nodes.length || graph.edges.length),
              hasSearchRows: searchRecords.length > 0,
              hasExportableVisualization: Boolean(
                visualizationAvailability.hasPointMap
                || visualizationAvailability.hasRouteMap
                || visualizationAvailability.hasNetwork
                || visualizationAvailability.hasCharts
              ),
            }}
            onReturnToStepWorkspace={() => routeTutorialStepToWorkspace(activeTutorialStep)}
            onOpenExplore={openExploreWorkspaceFromMenu}
            onCloseInspector={closeInspectorWorkspace}
            onExpandInspector={expandInspectorToWorkspace}
            onRestartTutorial={startTutorial}
            onOpenData={() => {
              closeTutorial();
              openDataWorkspace();
            }}
            onBack={goToPreviousTutorialStep}
            onClose={closeTutorial}
            onContinue={goToNextTutorialStep}
          />
        ) : null}
        </div>
      </div>
    </div>
  );
}


