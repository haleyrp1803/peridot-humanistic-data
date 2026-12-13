# Peridot

<p align="center">
  <img src="../assets/Peridot%20Logo%20Gilded.png" alt="Historical gilded Peridot logo" width="360" />
</p>
## Executive Summary

Peridot is an open research tool for exploring historical and other humanities data. You can upload a spreadsheet or choose a sample, tell Peridot what its columns mean, and examine the resulting evidence through maps, networks, timelines, charts, search, and detailed records. You do not need to know how to code to begin. Peridot does not silently standardize your source material or pretend that every dataset can support every visualization.

This README is written primarily for **researchers and first-time visitors**. It explains what Peridot can do, how to begin, what information to prepare, and where to find more specialized documentation. Developers can also find local setup instructions below. You can read only the sections you need; the dated screenshots and development notes are kept separately for reference.

## How to Use This README

**New to Peridot?** Start with [what Peridot is](#1-welcome-to-peridot) and [what you can do with it](#2-what-you-can-do-and-what-data-you-can-use), then follow [Getting Started](#3-getting-started). You can explore a sample before preparing any of your own data.

**Already working with a dataset?** Go to [Preparing and Mapping Data](#5-preparing-and-mapping-data) for formats, joins, historical dates, multi-valued fields, and other mapping decisions.

**Looking for a particular feature?** Use [Using Peridot](#4-using-peridot) or the [Glossary](#9-glossary-of-terms). Specialized terms are explained when first relevant; the glossary is there when you need a quick reminder.

**Developing the application?** See [Installing and Running Locally](#6-installing-and-running-locally), then the [Maintainer's Guide](MAINTAINERS_GUIDE.md) for architecture, tests, and technical constraints. The [Changelog](CHANGELOG.md) preserves how Peridot developed; it is not necessary reading for ordinary use.

The dated notes and screenshots are retained because Peridot is an evolving research project. **Historical examples are evidence of earlier designs, not instructions for using the current interface.**

## Quick Navigation

- [How to use this README](#how-to-use-this-readme)
- [Welcome to Peridot](#1-welcome-to-peridot)
- [What you can do and what data you can use](#2-what-you-can-do-and-what-data-you-can-use)
- [Getting started](#3-getting-started)
  - [Start with Home and Data](#start-with-home-and-data)
- [Using Peridot](#4-using-peridot)
  - [Visualize](#visualize) · [Explore and inspect](#explore-and-inspect) · [Export](#export) · [About and tutorials](#about-tutorials-and-feedback)
- [Preparing and mapping data](#5-preparing-and-mapping-data)
  - [Mapping workspace](#walk-through-the-data-mapping-workspace) · [Simple template](#simple-correspondence-oriented-template) · [Generalized mapping](#understanding-generalized-mapping)
  - [Historical dates](#time-and-partial-historical-dates) · [Workbooks](#workbook--excel-import) · [Multiple values](#multiple-values-and-delimiters) · [Mapping checklist](#mapping-checklist)
- [Installing and running locally](#6-installing-and-running-locally)
  - [Prerequisites](#prerequisites) · [Install dependencies](#install-dependencies) · [Development server](#start-the-development-server-windows-command-shown) · [Build](#build-for-production)
- [Interface examples and historical gallery](#7-interface-examples-and-historical-gallery)
- [Known limitations](#8-known-limitations)
- [Glossary of terms](#9-glossary-of-terms)
  - [A–D](#glossary-a-d) · [E–H](#glossary-e-h) · [I–M](#glossary-i-m) · [N–R](#glossary-n-r) · [S–Z](#glossary-s-z)
- [Documentation, attribution, and licensing](#10-documentation-attribution-and-licensing)

## Document Role and Boundaries

This is Peridot's public-facing orientation and usage guide. It documents the researcher workflow, accepted input formats, basic local installation, limitations, screenshots, and attribution. It does not replace the [Maintainer's Guide](MAINTAINERS_GUIDE.md) (technical contracts), [Project Workflow Charter](PROJECT_WORKFLOW_CHARTER.md) (development process), or [Changelog](CHANGELOG.md) (project history).

**Last documented Git baseline:** `60327cc` (Git committer date December 13, 2026; last application-source revision `0064c2f`, December 8), confirmed by the researcher’s dated Git log, clean working-tree status and local `main` synchronized with `origin/main`. A documentation commit necessarily follows the baseline it can name, so the embedded reference is historical rather than a live HEAD indicator. See the [Changelog checkpoint](CHANGELOG.md#1-current-synchronized-checkpoint).

## 1. Welcome to Peridot

Peridot helps researchers move between individual records and larger patterns without losing sight of the evidence behind what they see. A spreadsheet can become a map of recorded places, a network of explicitly mapped relationships, a chronology of events, or a chart of selected values. Search and the Inspector let you return from a visual pattern to the records supporting it.

Peridot began in correspondence research, but its mapping system now supports many kinds of humanities data. Not every source needs dates, coordinates, or relationships: records without those fields may still be useful for other kinds of exploration.

Peridot is the current app identity for the **Correspondence Visualizer** repository. It derives only the structures that mapped data can safely support, then gives researchers an interactive workspace for visualizing, searching, inspecting, and exporting that evidence.

The active interface is workspace-first rather than rail-first. A persistent global header remains available across public pages: the Peridot wordmark returns to Home; **Data**, **Visualize**, and **Explore** occupy the primary work area; **Tutorials** and **About** provide project/help destinations. Moving between pages preserves the active dataset and accepted workspace state rather than treating navigation as a reload. The Inspector remains dual-mode: compact side-panel summaries for visual clicks and a full dossier workspace for deeper evidence navigation. Within Visualize, the sole Timeline tab provides the dedicated event chronology alongside Map, Network, and Charts; all four use the same shared chronological range/playback dock.

<details>
<summary><strong>Read the original detailed project overview</strong></summary>

Peridot is an open, research-oriented web application for exploring humanistic data through maps, networks, a dedicated interactive Timeline visualization, charts, advanced search, exports, and evidence dossiers. Its mature first use case is correspondence data based on the creator's dissertation research, but the public import system uses one generalized mapping model for ordinary CSV, TSV, XLSX, XLSM, and XLS data rather than asking users to choose a correspondence-versus-genealogy ontology. Underneath those workflows, Peridot uses a canonical normalized research model with researcher-controlled Relations, Identity, Time, Places, Evidence, cardinality, and subject-attribution semantics. Mapped data can be reopened and edited after import, and first-class correspondence, family-tree, and cardinals samples are ordinary downloadable source files processed through the same generalized mapping path. The current interface uses a persistent site-wide editorial header—Peridot wordmark/Home, Data, Visualize, Explore, Tutorials, and About—while workspace-local navigation handles visualization, query, mapping, and About subsections without unloading the active dataset. The sole active Timeline tab uses the former Timeline II implementation; Map, Network, Timeline and Charts share one date-faithful chronology dock, with independently persistent windows, a 10%-padded source domain, and clearly marked dataset endpoints.

</details>

### Where to go in the application

| Destination | What it is for |
|---|---|
| **Home** | Learn what Peridot offers; select **Get Started** to go to Data. |
| **Data** | Choose a sample, download a template, upload data, and edit the mapping. |
| **Visualize** | Investigate mapped data with Map, Network, Timeline, and Charts. |
| **Explore** | Browse, search, refine results, and inspect records. |
| **Tutorials** | A separate destination currently marked **Coming Soon**. |
| **About** | Read about the research project, its development, and its contributors; send feedback. |
| **Support** (utility, not a workspace) | Optionally support continued development through GitHub Sponsors or Ko-fi; all research functions remain free. |

**A useful distinction:** The global header changes where you work; the active dataset remains available as you navigate. Visualization and inspection depend on which fields were actually mapped.

### About the collaboration and its documentation

Peridot was created by Haley Price in direct and continuous collaboration with ChatGPT. There is a robust AI disclosure and discussion of AI ethics (and ethical concerns) in the tool's **About → AI Disclosure** section where credit is documented. Please go there for more details. For the purposes of README, it bears mentioning that the reason the documentation is so meticulous (and so robotic) is because Price made ChatGPT record every single decision, commit, redirection, success, and failure throughout Peridot's development so that the full record of labor would be documented and disclosed. This paragraph was written by Price (hi!) but the remainder of the documentation was written by ChatGPT under exacting human direction and quality assurance supervision.

**Editorial status note (December 1, 2026):** The AI Disclosure referenced in the authored paragraph above was temporarily withdrawn from public navigation at `b50b716`. Its article, introduction and narration remain preserved in source; future revision or restoration is researcher-directed.

## 2. What You Can Do and What Data You Can Use

Peridot is designed for researchers working with humanistic records that may be incomplete, heterogeneous, or only partly mappable. It is intended to help users explore patterns without silently standardizing their data or treating visualization readiness as the sole measure of research value.

### At a glance: what information makes each view useful?

| What you want to investigate | Relevant Peridot view | Useful source information |
|---|---|---|
| Recorded locations and possible routes | **Map** | Mapped places or coordinates; routes/edges require suitable source-backed relationships |
| Relationships among people or other subjects | **Network** | Mapped entities and explicitly declared relationships |
| When events occurred or how periods overlap | **Timeline** | Mapped dates or periods |
| Counts, values, comparisons, and distributions | **Charts** | Appropriate categorical, numerical, or temporal fields |
| Individual records and their supporting evidence | **Explore and Inspector** | Source records and whatever evidence fields the dataset contains |

You do **not** need every kind of field to use Peridot. A dataset can support some destinations and not others.

### Supported research uses

- Place and route mapping when geographic fields are available.
- Entity/person network and force-directed exploration when source-target relationships are mapped.
- Dedicated Timeline exploration of mapped temporal assertions in horizontal or vertical orientation, with zoom/pan, adaptive date axes, source-backed colors and symbols, and researcher-starred Grouped category swimlanes.
- Chart-based analysis of dates, categories, numeric measures, relationships, and selected evidence fields through the Charts II Catalogue and Builder, with 15 chart families, chart-local filters, appearance controls, and PNG export.
- Advanced Search across loaded data, with explicit draft-and-apply filtering.
- Evidence inspection through people/entities, places, clusters, routes, and connected records.
- Presentation-ready SVG, PNG, and CSV export.

### Supported data forms

- Peridot’s simple template CSV.
- Arbitrary CSV and TSV tables mapped through explicit generalized roles.
- XLSX, XLSM, and XLS workbooks, including multi-sheet joins configured by unique ID.
- Correspondence and other directed-record structures.
- Person-centered genealogy/family-tree structures with stable IDs, parents, partners, life events, places, and attributes.
- Point/site datasets with one or more mapped locations.
- Relationship datasets with two or more participants.
- Chart-first, temporal, categorical, numeric, and generic evidence records that may not support mapping or networks.
- Bundled correspondence, family-tree, and cardinals sample files that use the same generalized mapping path as researcher uploads.

Peridot follows a **database-first** model: a record or normalized research item may remain useful for search, inspection, evidence preservation, or charts even if it lacks coordinates, a parseable date, or relationship fields. The canonical model preserves entities, places, records, events, relationships, participations, evidence sources, assertions, and their provenance without requiring every dataset to impersonate correspondence.

## 3. Getting Started

**You can start without preparing a file.** On Home, select **Get Started** to open Data. Choose an example dataset, download the template, or upload your own file. Peridot begins with no dataset loaded, so you always know which source you have chosen.

### Your first three steps

1. **Open Data.** Select **Get Started** on Home, or choose **Data** in the header.
2. **Choose your source.** Use a sample, download a template, or upload a CSV/TSV/Excel file.
3. **Review and explore.** Confirm what the fields mean, then open the views supported by the dataset.

You can return to Data later to change the active mapping. Sample files are editable for exploration, and their shipped mappings can be restored.

### Start with Home and Data

Peridot opens with **no active dataset**. Nothing is silently preloaded underneath the interface. The persistent header is still available in this no-data state; destinations that require data must route the researcher toward choosing/uploading data rather than inventing hidden sample state.

Home is a Cartographic Editorial composition. The large Peridot wordmark and humanities-data introduction sit on paper at left; a historical Florence panorama occupies the right side, separated by a textured torn-paper edge. A single prominent Home **Get Started** action opens the Data onboarding workspace; the researcher then chooses a sample, template, or upload explicitly. A **New to Peridot?** explainer sits inside the lower informational banner. **Data** remains the full entry point for templates, samples, uploads, and editing an existing mapping. The full-width three-column parchment banner introduces **Manage data**, **Visualize**, and **Explore evidence**; two layered corner collages frame this information rather than creating another set of interactive navigation buttons.

The sample chooser currently offers three ordinary project files:

- **Correspondence Network** — an XLSX correspondence workbook with Source/Target identities, places, dates, and related workbook data.
- **Family Tree** — a CSV person-centered genealogy example with stable relationship IDs, life events, and places.
- **Cardinals Active from 1600–1640** — an XLSX example that demonstrates a different research structure and supplies useful future QA cases for repeated/multi-valued historical information.

Each sample can be explored, downloaded as its actual source file, and opened in the same generalized mapping workspace used for researcher data. The **Sample Datasets** tab displays three historical-image cards, with correspondence-letter, Medici-family-tree, and cardinal-portrait artwork, and provides **Use Sample**, **Edit mapping**, **Download source**, and **Details** actions. The older compact, expandable row chooser remains a historical presentation. Sample selection is repeatable: choosing one sample does not lock the Data workspace, and a later sample cleanly replaces the active sample. Sample mappings are editable so users can test why one column was assigned to a particular role. The original sample mapping is preserved and can be restored at any time.

**Historical Home note:** the former small disabled Tutorial button is not part of the accepted Cartographic Editorial Home composition. Tutorials remains a separate persistent header destination, with substantive tutorial work still deferred. The earlier floating tutorial invitation remains retired.

## 4. Using Peridot

Once data is active, the global navigation lets you move among Data, Visualize, Explore, Tutorials, and About without unloading the dataset. What appears in each visualization depends on the information you mapped.
### Choose a destination

| Destination | Use it to… | A detail worth knowing |
|---|---|---|
| **Geographic Map** | Locate mapped places and relevant connections | Basemap choices and visible overlays are controlled in Map settings. |
| **Network** | Examine mapped relationships between subjects | Connections must come from actual mapped relationships. |
| **Timeline** | Compare events and periods over time | Categories, symbols, and Grouped lanes do not alter source dates. |
| **Charts** | Compare distributions, measures, and categories | Chart-local filters apply to the selected chart only. |
| **Explore / Inspector** | Trace patterns back to records | The Inspector provides underlying details and linked evidence. |

The detailed guidance below describes the active controls and their interpretation. These views are not automatically interchangeable: each depends on the fields in your dataset.


### Visualize

**Visualize** provides capability-aware access to four destinations: one unified **Geographic Map**, a separate **Force-Directed Network**, a dedicated **Timeline** visualization workspace, and **Charts**. The former Charts I / Charts II parallel tabs were consolidated at `8baa733`; **Charts** now opens the Charts II Catalogue and Builder. The legacy Charts I interface has been retired. The former place-versus-person geographic split has been retired: the Geographic Map uses one generalized geographic assertion model and lets the researcher choose whether visible map nodes are labeled as Places, People / entities, or both. Unsupported views should explain why they are not available for the active dataset rather than presenting an empty surface.

The Geographic Map uses a tiled Web Mercator basemap from CARTO. **Voyager** is the default; researchers can select **Positron** or **Dark Matter** in compact **Map settings**, alongside visible node identities, researcher-selected geographic anchor roles, relationship-line location rules, and fallback behavior. Semantic anchor and relationship settings retain draft, **Apply** and **Reset** behavior. Appearance and clustering controls provide live previews. Geographic edges render only when both exact endpoint node instances are visible under the applied settings. The settings panel is viewport-contained and its sections start collapsed. Adjust node/cluster sizes and opacity, edge width/opacity and label size; clustering can be disabled or adjusted (default aggregation distance 9). These controls do not change mapped evidence.

**Network controls:** Adjust node labels, clustering and appearance independently of Map. Spacing changes the distance between settled graph elements (1–200%, default 100%), without changing zoom or relationships; quick compress/expand and spacing reset are available. Recenter or fit the graph, including disconnected nodes. **Follow playback** pans or zooms out as needed and yields to manual navigation. Algorithmic placement is not evidence of historical proximity or importance.

The dedicated Timeline workspace projects canonical mapped temporal assertions into event cards without replacing the existing playback control. Its default orientation is horizontal, earliest to latest from left to right; researchers can switch to a vertical orientation, earliest to latest from bottom to top. Timeline navigation supports scrollbars, click-and-drag panning, smooth mouse-wheel zoom, and +/- controls. The temporal axis changes granularity with zoom and suppresses colliding labels rather than keeping one fixed year scale.

The active Timeline has **Timeline** and **Categories** tabs. In Categories, researchers select source columns drawn from their uploaded dataset's mapped Evidence, people/participants, places, relationships and eligible original fields; choose all or individual values; and assign editable category names, colors and optional symbols. The primary category-source labels reflect the original uploaded column headers rather than internal mapping identifiers. For generalized sources, association can be applied to the record, the mapped subject, or the specific temporal assertion where supported. Peridot uses existing mapping provenance and does not invent links across unrelated rows. Categories are visual annotations of historical events, not a rewrite of the original data or an automatic Search filter. Events can have several category memberships; point symbols and striped period bars remain legible in **Colors only**, **Colors and symbols**, or **Expanded labels** modes. The category selection and appearance settings are retained within the active dataset session but are not saved between browser sessions.

Uncategorized events are visible by default; use the visibility checkbox to hide events with no assigned category. Events with secondary, non-starred categories remain categorized. This changes presentation, not records or Explore filters.

**Grouped Timeline and category customization (2026-11-11):** Use the Timeline view's **Chronological / Grouped** choice to compare events by chronology alone or place each event in one category swimlane without changing its date. In the Categories tab, five columns—**Source columns**, **Values to track**, **Priority**, **Color**, and **Icons**—form a horizontally scrollable workspace. Drag the ordinary horizontal scrollbar beneath the columns to reach Color and Icons at narrow window widths; each column scrolls vertically as needed. **Star** a category (filled star) to make it eligible for a swimlane; an outline star means the category remains a secondary color/symbol encoding. Multiple starred matches resolve to one lane per event, and events with no eligible starred category remain in a **No priority category** lane. Swimlanes persist even when the visible interval contains no matching events, but then become narrow. Their muted category-colored backgrounds and adaptive heights help preserve the prominence of event marks as the viewing window changes. **Colors and symbols** is the default for new category configurations; **Colors only** and **Expanded labels** remain available. These choices support alternative scholarly comparisons (for example, Pope who created a cardinal versus conclave attendance) without inventing event associations or changing the original mapped evidence. For the assignment and performance contracts, see the Maintainer's Guide.

Event-to-event relationship connections remain deferred. Peridot does not infer event relationships merely from shared participants, categories, or chronological proximity; future connections require researcher-defensible explicit evidence. The historical original Timeline relationship layout must not be mistaken for a completed feature in the active Timeline.

**Charts — current researcher workflow (Charts II, foundation accepted through `e96c375`, appearance updated at `a282729`):** Choose a chart in the recommendations-first **Catalogue**, where **Likely fit** and **May not work well** are advisory assessments rather than restrictions. All 15 chart families are selectable: Bar / Column, Grouped Bar, Stacked Bar (including 100% mode), Line / Multi-Line, Area, Stacked Area, Pie / Donut, Sunburst, Histogram, Heatmap, Scatter / Bubble, Box Plot, Dot Plot, Slope Chart, and Treemap. The **Builder** provides Data & Interpretation, chart-local Filters, and Appearance; it supports categorical and numerical fields (including multiple numerical source columns without requiring spreadsheet reshaping), chart-specific chronological handling, hierarchical drill-down in Treemap, and user-controlled category colors. Geographic coordinate fields may be chosen deliberately as numerical variables, but their existence alone does not promote numerical charts in Catalogue recommendations. All three Builder configuration sections start collapsed.

Chart-local Filters refine only the selected chart, not the original dataset, Explore results, or other visualizations. The chart's Appearance controls reuse Timeline's color library, permit category/series overrides, chart-specific mark styling and adaptive labels, and include a resizable configuration panel. The chronology dock remains visible and its effect depends on the chart: it filters contributing dated records where applicable or navigates the visible Date x-axis; charts without meaningful chronological controls may show an inactive dock. During chronology-handle dragging, expensive chart updates wait for release. The **Export PNG** action belongs to the Charts Builder itself and offers optional publication title, axis labels, footnotes, and Peridot provenance; it captures the chosen visual configuration without including Builder controls. Automatic Timeline and Charts colors now share a randomized allocation pool that avoids immediate same-family assignments where possible; manual overrides remain authoritative. Reactivating Timeline categories can reroll automatic colors. Heatmaps default to a charcoal intensity scale.

The existing bottom Timeline/playback control remains shared across Visualizations. It derives available **Time types** from mapped dates/periods and can play them in two analytical modes: **Cumulative Events**, which keeps records visible after their date or period begins/occurs, and **Co-current Events**, which shows only records whose date or period is active at the current playback moment. Playback highlighting is generalized: active records highlight the rendered generalized relationships and endpoint nodes they actually support rather than reconstructing a legacy Source→Target pair. Multipart records can therefore highlight several explicit relationships without inventing links among all co-occurring participants. Empty co-current moments are valid empty visualization states rather than capability failures.

The playback range control includes a draggable playhead/scrubber in addition to its left/right range clamps. Dragging the playhead updates a local preview continuously and commits the canonical playback position on release, avoiding expensive full-state churn on every pointer movement. Map/Network export remains in the shared header; Charts uses its own PNG export and Timeline has no dedicated image-export engine. Geographic map PNG/SVG exports include the basemap, research overlays, and legible **Peridot / OpenStreetMap contributors / CARTO** attribution even when optional title and metadata annotations are omitted.

**Fullscreen:** Use the fullscreen button beside Export to enter the browser’s native fullscreen mode; exit using the button or Escape. Switch visualization modes without leaving fullscreen; navigating outside Visualize requests exit. Settings, chronology, Inspector and applicable export controls remain available. Map resizing retains geographic center and effective magnification where constraints allow; Network retains its settled layout. Fullscreen is independent of export availability and browser support.

<details>
<summary><strong>Detailed chronology, geographic performance, and playback notes</strong></summary>

**Geographic navigation and performance (2026-10-31):** The CARTO map supports continuous east–west panning across the date line, bounded north–south movement, and geographic zoom through level 20. Tile buffering and retained imagery reduce white flashes, while clipped/culling relationship lines improve responsiveness during movement. These features were user-tested with the 500 Letters sample and an additional dataset containing approximately 3,000 nodes; performance for all larger datasets is not guaranteed.

**Timeline and shared chronology (updated through 2026-11-09):** The former Timeline II, now the sole active Timeline visualization, presents historical dates and periods as calendar-positioned marks and duration bands in horizontal or vertical orientation, with independent zoom-window navigation and category markings. Both use the same approved Peridot chronology ruler, range clamps, play/pause/step, speed, Cumulative/Concurrent selection, and explanatory tooltip presentation also used across Map, Network, and Charts. The visual controls and navigable domain use consistent calendar-day positioning; retained indexed playback state is internal compatibility machinery, not a separate historical ruler. The vertical Timeline now uses the full plotting height, with its compact controls retained in the left rail. Map chronology scrubbing and first-load sizing were also improved. The researcher verified the shared calendar ruler, canonical filtering, source-derived 10% padding and gold-diamond Data extent indicators. Chronology windows remain independent across visualization tabs. Focused Node tests exist, but a complete automated/browser regression suite is not claimed.

**Understanding the chronological range (2026-11-09):** Peridot determines the earliest and latest positionable dates from the complete mapped dataset, including period endpoints, and allows an additional 10% of that recorded span before and after the data. The shared ruler labels the actual **Data extent** using gold diamond endpoints and a dashed guide; the teal selection is the independently adjustable viewing window. Moving the window into an empty historical interval does not create data or bring nearby records into scope. Each visualization remembers its window independently; Reset returns to the full padded range.

</details>

### Explore and inspect

**Explore** is organized around three persistent local destinations: **Browse**, **Advanced Query**, and **Refine**. Advanced Query contains query construction and the current result set; Refine contains applied-result facets, Inspector handoff, and dataset capability review. Search retains the explicit draft/apply model: entering text or selecting a suggestion changes draft criteria until **Apply Filters** is pressed.

Search now works directly with generalized mapped Places and canonical subject-aware Evidence. Results use neutral **Date / People or entities / Places** presentation rather than treating every record as a Source→Target route. Structured Required / Any-of / Excluded criteria can also carry an optional plain-language count condition attached to that specific criterion—for example, **This place has at least 20 connected places** or **People in these records have at least 40 connected entities**. The older global minimum correspondence/connection-weight control has been retired.

The compact Inspector opens for supported visualization marks across Map, Network, Timeline and Charts, with selection-specific explanations. **Expand**, linked data, and record navigation open the shared full **Evidence Workspace** without intentionally resetting the underlying visualization or Explore state. Supported Map and Network connections now have typed linked dossiers; occasional edge hit-target and keyboard interactions remain candidates for further regression testing, rather than an entirely unimplemented edge-inspection feature.

#### Inspecting visual evidence (accepted compact Inspector, November 2026)

Select an event or period on Timeline; a supported node or cluster on Map/Network; or a mark in the Charts Builder to open the compact Inspector. It is organized into **What am I seeing?**, **What data is being visualized?**, and **Where can I go next?** The first explains the particular visual mark, the second distinguishes the evidence supporting it from broader record context, and the third provides relevant research navigation. The Inspector is resizable and its expanded explanations remain open when the pointer leaves the panel. Editing Timeline categories does not itself open a new Inspector selection.

In Charts, selecting a bar, slice, point, bin, cell, segment, or other supported mark explains its plotted value and underlying contributing records, which may differ from its observation count or calculated result. Record links prefer researcher-mapped Unique IDs, falling back to Peridot IDs; record-ID search and **Show 50 more** give access beyond the first 25 entries without an arbitrary terminal cutoff. The Inspector closes when leaving the chart Builder. Treemap preserves click-to-drill-down; use **Shift+click** to inspect an expandable tile (terminal tiles can be inspected directly). Missing numerical observations are not reported as zero. The compact Inspector is not a substitute for a full source dossier, which remains available for deeper inspection.

**Current verification boundary:** The accepted expanded Evidence Workspace has undergone a source-level cross-visualization check and user screenshot review, not a comprehensive keyboard, production-build or deployed-site inspection. The planned context-sensitive shortcut to visualization settings and the broader Explore content redesign are not yet implemented.

#### Expanded Evidence Workspace — inspect, follow, and retrace evidence (accepted November 27, 2026)

The **Inspector** tab of the expanded Evidence Workspace is organized like a folder of related sheets, with a research trail across the top. From Map or Network, researchers can open people, places, connections and source records; Chart marks retain their calculation and the records that contributed to it; Timeline events and periods retain their dates, precision and other temporal context. Selecting a related person, place, connection or record opens its own dossier. The research trail lets you return to earlier selections; simply changing sheets does not create another stop in the trail.

- **Overview** describes the selected object. People and places also offer specialized **Connected people**, **Connected places** and **Relationships** sheets. A person's or place's broader evidence may differ from the contributing records of the chart or Timeline mark that led to it.
- **Contributing records** presents the selected object's source rows in a searchable, sortable ledger, with links to individual record information. The values of a chart calculation are not always the same as the number of records contributing to that value.
- **Investigate further** lets you compose a dataset-backed search for linked people, places, endpoints or years. Moving to **Explore** retains the draft; it does **not** change the active filters until you select **Apply Filters** there.

A map connection does not mean every pair of places occurring in one record is a mapped route; connection dossiers follow actual mapped pairs. Source and target storage roles likewise do not automatically establish historical agency. Peridot preserves those evidential distinctions rather than inventing connections. The compact Inspector continues to provide a quick look before deeper navigation. For current technical contracts, see the [Maintainer's Guide](MAINTAINERS_GUIDE.md#contract-inspector).

### Export

The Visualizations header provides SVG and PNG export for map/network views and CSV export for nodes and edges/routes. **Charts** has its own **Export PNG** action in the Builder, with optional figure annotations and chart-scope provenance. Export descriptions should make clear whether they represent loaded, filtered, visible, selected, or charted data.

### About, tutorials, and feedback

**Voluntary support:** Peridot remains free and open source. The Support button in the persistent header opens a small panel with two optional external contribution routes: [GitHub Sponsors](https://github.com/sponsors/haleyrp1803) and [Ko-fi](https://ko-fi.com/peridot_humanistic_data). Each opens its hosted page in a new tab. Contributions do not change access to features or confer preferential treatment. Peridot does not process payments or send research data to the funding services. The links are enabled in the committed source as of November 25, 2026; deployment verification is separate.

**About** is a first-class scholarly project section with local pages for **About Peridot**, **Acknowledgments**, **Creator**, **Open Source**, and **Feedback**. The public Feedback page supports questions, bug reports, issue reports, feature suggestions, and other feedback, with optional context and email fields; submission continues through the project’s Formspree integration. The feedback component retains its modal-capable implementation path for compatibility, but the normal public destination is the inline About subpage. AI Disclosure is currently withdrawn from public navigation.

**Historical AI Disclosure interface (withdrawn December 1; retained in source):** The published article was *How AI was used in Peridot*, a reflective dialogue between Haley Price and ChatGPT dated November 28, 2026 (approximately 70 minutes). The article addresses how the project developed, intellectual contributions, care, ethics, and human collaborators. Its Contents and expandable Topical index allow readers to navigate by section or subject; marginal notes provide editorial context, citations and acknowledgments. The original assistant responses remain unchanged and Price reviewed and approved light edits to her own responses. AI was involved in developing Peridot; it is not the mechanism that interprets users' research data. The disclosure includes optional synthetic read-aloud assistance. The reader could use **Listen to this article** beneath the topical index to play, pause, stop, seek, adjust speed, voice and volume, or use **Listen from…** to choose a starting point in the text. Settings let you disable automatic scrolling or line highlighting and choose whether to hear marginal notes; distinct speaker voices are optional where available. Voice availability varies by browser/device; online voices may use remote speech services. This is a reading aid, not a recording of an oral interview or a replacement for a screen reader. A personally authored introduction was subsequently added and numbered, with narration integration, before public withdrawal.

**Acknowledgments:** The second About tab recognizes the dissertation committee, Brown University Libraries, friends and colleagues, family and beta testers in a responsive newspaper-style composition. The creator’s signed statement and naming credit accompany the names.

The researcher accepted these local interfaces and reported the final Node suite and production build passed. Comprehensive screen-reader accessibility and deployed-site verification have not been established.

**Tutorials:** The Tutorials destination now states that tutorials are coming soon; it does not present an operational guided-tutorial launch button. The previous experimental tutorial implementation is retained in source, not a currently offered user walkthrough. Haley will record and edit future tutorial videos; integration will occur only upon her explicit request.

## 5. Preparing and Mapping Data

The [Getting Started](#3-getting-started) section explains how to choose a source. This section explains how Peridot interprets that source and what decisions belong to the researcher.

### Mapping at a glance

Mapping is the process of telling Peridot what your columns mean. You make three related decisions:

1. **Identify the information.** Which fields contain people, relationships, dates, places, or additional evidence?
2. **Identify the subject.** Does a value describe the record, a named participant, or more than one subject?
3. **Specify the interpretation.** Where necessary, configure identity rules, date precision, multiple values, or connections between workbook sheets.

| Mapping area | Main question |
|---|---|
| **Relations** | Who or what is connected, and in what roles? |
| **Identity** | How should repeated mentions of the same subject be recognized? |
| **Time** | What dates or periods are recorded, and whom do they describe? |
| **Places** | What locations are recorded, and whom or what do they describe? |
| **Evidence** | What additional source fields should remain available for interpretation and inspection? |
| **Review & Upload** | Does the resulting interpretation accurately reflect the source? |

**Researcher authority:** Peridot offers mapping suggestions but does not silently standardize source values or invent missing relationships.

### Walk through the Data mapping workspace

The **Data** page presents four tabs: **Get Started**, **Sample Datasets**, **Templates**, and **Upload Data**. Get Started offers three standalone entry cards; Templates contains the existing correspondence-oriented CSV starter; Sample Datasets supplies source files and mapping examples; Upload Data opens the file chooser. A persistent bottom panel always identifies **No Dataset Loaded** or **Your Active Dataset**, with an oxblood **Edit Mapping** action when data is active. The unified uploader accepts CSV, TSV, XLSX, XLSM, and XLS files. Once a file or editable mapping is opened, mapping occupies the Data page itself beneath the persistent global header rather than appearing in a modal overlay.

The public mapper is now one generalized workflow rather than a Correspondence / Directed Record versus Genealogy / Person-Centered profile choice. Users describe what their data means through directly navigable mapping sections:

1. **Preview** — review the source table as uploaded.
2. **Sheets** — for workbooks, choose the primary record sheet and configure any related-sheet joins.
3. **Relations** — identify repeatable Part A/B/C/... relationship participants and optional relationship-level information; configure stronger recurring-entity Identity only when needed.
4. **Time** — add and name one or more Date or Period/range assertions and choose whether each describes the record, one or more participants, or both.
5. **Places** — add and name one or more place assertions, optionally with coordinates, participant/record attribution, and place Identity when needed.
6. **Evidence** — include, ignore, and label additional source fields; declare cardinality and subject attribution where appropriate.
7. **Review and Upload** — inspect the accepted interpretation and capability/warning summary before accepting a new upload or applying mapping changes.

The pill-and-icon section rail is navigation among relevant mapping categories, not a requirement to map every category or a locked wizard: users can revisit available mapping sections directly. **Cancel** is visually separated from the grouped **Back / Next** progression controls, and opening the mapping workspace uses the established heavier transition so the full-page surface does not flash into place.

<details>
<summary><strong>Detailed mapping behavior, refinements, and implementation history</strong></summary>

**Mapping interface milestone (2026-10-26; subsequently refined):** Relations, Time, and Places have received a substantial Cartographic Editorial readability pass. Their shared design uses compact stage headings, prominent primary questions, indented subordinate questions, content-sized selection cards, `(i)` explanatory popovers, and a contextual column for examples, current interpretation, and Additional Context / Good to know. This is a presentation improvement, not a change to mapping rules or a completed redesign of Preview, Sheets, Evidence, Review, or recurring-entity Identity. The categories in the mapping bar are options determined by the source data rather than compulsory steps.


**Mapping usability refinement (committed at `973d40d`):** When a researcher revisits a mapped dataset or inspects an editable sample mapping, existing Relations, Time, and Places assignments appear immediately; no extra Add click is required to reveal saved assignments. **Add a Location** exposes one new place mapping at a time. The subject chooser explicitly supports selecting the record and/or several mapped participants, and selected checkboxes remain visually active rather than greyed out. The Review & Upload crash caused by an undefined capability-audit result has been repaired.

**Fresh-upload correction (`8dd208a`):** Automatic source-field suggestions no longer expand Relations, Time, or Places on a new upload. Those sections remain behind their **Add** controls until the researcher activates them. Existing/uploaded and sample mappings continue to show accepted assignments immediately when revisited; the same behavior applies after editing and reopening mappings.

**Progressive mapping disclosure (committed at `c0e1fb3`):** Relations, Time, and Places begin with an explicit **Add a Relationship**, **Add a Date or Time Period**, or **Add a Location** control. Recognized source-column suggestions can populate the form after the researcher chooses Add; merely recognizing potential fields does not require exposing a full configuration form immediately. The relationship editor still supports one relationship group with Part A/B/C/etc. participants, **not** multiple independently configured relationship groups per source row. Existing user-confirmed mapping state must not be lost when navigating between mapping sections.

Identity is researcher-owned and authoritative at runtime, but it is no longer a separate required mapping page. Simple datasets default to the same column used for the displayed name or label. When stronger recognition is needed, relationship/place Identity controls can use a stable source ID or a structured alternate recipe such as `(Name A + Title A) OR (Name B + Title B)`. This lets one historical person remain one entity across roles while still allowing same-named people to remain distinct when their mapped identities differ. Canonical display labels are resolved separately from identity, so known IDs display human-readable names while genuinely unresolved source references remain visible as IDs.

Participant attribution is also authoritative and can now be multiple. Time, Place, and included Evidence mappings may describe the record, one or more mapped participants, or both. Downstream Peridot keeps the resulting semantic assertions atomic rather than treating every participant in a row as the subject. The same source column can therefore support different researcher-named meanings—for example `place of birth` for a child and `place of childbirth` for the mother—without conflating the two assertions.

Time remains humanities-aware and repeatable. A Date may use one source column or separate year/month/day columns. A Period may use one range column or separate beginning/end representations; each endpoint can itself use one combined field or separate year/month/day fields. Source columns may be reused across multiple temporal assertions, and researcher-note columns remain preserved separately from Peridot’s machine-derived temporal structure.

Workbooks use explicit user-configured unique-ID joins rather than row order. Unsafe duplicate join IDs are blocked or surfaced rather than silently multiplying records.

After import, researcher data can be reopened through **Edit mapped data**. Applying changes recompiles the active dataset from the preserved original source using the revised generalized mapping.

Sample mappings use the same editor. When a user edits one, Peridot shows:

> You’re editing Peridot’s interpretation of this sample data. Your changes will affect the active sample, but the original sample mapping is preserved and can be restored at any time.

**Reset to sample mapping** restores the shipped interpretation. Editing a sample does not modify the underlying downloadable source file or the canonical mapping bundled with Peridot.

Peridot does not silently standardize names, places, dates, relationships, titles, controlled vocabularies, or other source values. Suggestions can help users map recognizable structures, but accepted scholarly semantics remain explicit and user-owned.

For suitable mapped fields, researchers can declare whether one cell contains one value or several values and provide the delimiter. Peridot does not guess punctuation. Common quoted delimiter entries such as `"/"`, `'/'`, `" "`, and `' '` are normalized to the intended separator. Multi-valued place cells cannot also use one row-level coordinate pair; coordinates remain available for single-valued place mappings so several distinct places are never silently assigned the same coordinates.

**File format and error handling:** `.xlsm` (macro-enabled workbook) is accepted for worksheet-data parsing; Peridot does not execute VBA macros. Unrecognized extensions, unreadable/corrupt or password-protected workbooks, and sources with no usable table should produce explanatory feedback rather than being presented as successfully staged data.

**Workbook review responsiveness (2026-10-31):** For larger multi-sheet uploads, Peridot can prepare a provisional Review & Upload result in a background Web Worker as mapping choices settle. The researcher may continue to edit or correct fields; obsolete calculations must not supersede updated mappings. A processing message may appear while validation runs. This optimization currently prepares full-workbook review early rather than independently caching the Time, Places, Relations, and Evidence stages; final upload may still require processing.

**Loading and first visualization display (2026-11-03):** Peridot now uses a forest-green peridot-and-compass loading animation during substantial data processing and visualization transitions. The initial still is matched to the first animation frame for a smoother handoff; a browser-supported rendering worker helps the animation continue during lengthy main-thread work, with a fallback and reduced-motion treatment. The initial Geographic Map viewport also now registers when its stage first mounts, avoiding the previously observed blank-first-load state for a large workbook. Local production preview startup was user-tested and appeared nearly instantaneous; this is not a promise of identical loading times across devices or deployed connections. For implementation and regression details, see the Maintainer's Guide.

</details>

Peridot accepts ordinary CSV, TSV, XLSX, XLSM, and XLS files through one generalized mapping workflow. It also provides a simple downloadable template and three downloadable sample datasets. The active public workflow no longer asks the user to choose Correspondence versus Genealogy before mapping.

The Data workspace provides:

- **Get Started**
- **Sample Datasets**
- **Templates**
- **Upload Data**
- active-source identification after a dataset has been selected
- **Edit mapped data** for researcher uploads
- **Edit sample mapping** for an active sample

No sample is loaded by default. First launch is a genuine no-data state until the user explicitly chooses or uploads a dataset.

### Simple correspondence-oriented template

The simple template remains useful for researchers whose data already resembles a directed correspondence record. Its public columns are:

```text
Archive
Collection
Page(s)
Date
Source_Name
Source_Title
Source_Location
Source_Latitude
Source_Longitude
Target_Name
Target_Title
Target_Location
Target_Latitude
Target_Longitude
Relationship
Topic
Language
Transcription
Notes
Link(s)
```

Using this template is optional. Arbitrary tables and workbooks can instead be mapped directly.

### Understanding generalized mapping

Peridot treats the uploaded table as source evidence and asks the researcher to describe its structure. Depending on the file, mappings may include:

- one or more relationship participants, with integrated recurring-entity Identity controls when needed;
- record identity and recurring entity identity, including stable IDs and alternate compound recognition recipes;
- one or more dates and periods, each attributed to the record and/or selected participants;
- one or more places, including participant/record meanings, optional Identity, and coordinates for single-valued place cells;
- additional Evidence fields with optional cardinality and record/participant attribution;
- workbook sheet relationships joined by explicit unique IDs.

The same source field may participate in more than one mapping when that accurately represents the source. For example, one location column in a person-centered family table can be a child’s birthplace and, in the mother’s dossier, the place where she gave birth. Those are separate mapped assertions even when the literal place value is identical.

Identity rules are separate from display labels. A repeated entity can be recognized by one stable ID or by several equivalent identity components. This is particularly useful when one person appears in different roles: `Source + Source Title` and `Target + Target Title` may both map to the same conceptual Name + Title identity. Conversely, same-name people remain distinct when their stronger mapped identity differs.

Peridot uses a permissive **database-first** model. Useful records are not rejected merely because they lack coordinates, a parseable date, or a relationship. Mapping and validation determine which tools the available structure can safely support.

Peridot does **not** clean or standardize person names, place names, dates, topics, relationships, languages, titles, or other user-entered values. Charts, filters, labels, and entity grouping use the uploaded/mapped values and declared identity rules. Researchers who want standardized vocabularies should prepare them intentionally rather than relying on silent application cleanup.

### Important mapping principles

- **Original values are retained.** Peridot does not silently clean names, places, dates, or source terminology.
- **The record is not always the subject.** A date or place can describe one or several mapped participants instead.
- **Identification and labeling are different tasks.** A stable identifier can recognize a recurring person even when the displayed name varies.
- **Incomplete evidence remains useful.** Missing geographic or chronological data does not invalidate a record for all uses.
- **You can revise a mapping.** Existing research uploads and sample interpretations can be reopened; original shipped sample mappings remain restorable.

### Time and partial historical dates

Temporal parsing is conservative and humanities-aware. Peridot preserves original temporal text while deriving machine-usable structure for ordinary dates, ISO 8601 timestamps such as `1397-02-21T00:00:00Z`, year/month/day precision, approximate forms, mixed-precision ranges, open-ended periods, and partial dates such as `1607/00/02`, where zero represents an unknown component rather than a literal zero. ISO timestamps are interpreted from their lexical calendar date for historical chronology rather than timezone-shifting the source into a different day. Structurally inconsistent ranges are preserved and flagged rather than silently reversed. Competing date possibilities remain preserved for review rather than being collapsed into false certainty.

Mapped Time is repeatable. Users can name each Date or Period/range in ordinary language; use one source field or separate year/month/day fields; reuse fields across assertions; and preserve related researcher-note columns without treating those notes as visualization rules.

### CARTO basemap and geographic export attribution

The Geographic Map offers CARTO Voyager, Positron, and Dark Matter through Map settings and retains source-backed research overlays. Geographic PNG and SVG exports embed the displayed map imagery and include readable Peridot, © OpenStreetMap contributors, and © CARTO attribution. If the required tiles cannot be embedded, Peridot should report the export problem rather than silently omit the geography. The CARTO credential is supplied through a local environment variable (`VITE_CARTO_BASEMAP_KEY`); do not publish `.env.local` or share an old SVG containing keyed external tile URLs. Deployment and external provider availability are separate from local map/export verification.

**Spreadsheet dependency maintenance (2026-10-31):** Peridot now uses SheetJS (`xlsx`) 0.20.3 from the version-pinned publisher distribution, replacing the older npm 0.18.5 release. Browser-compatibility data (`caniuse-lite`) was also refreshed. Import behavior was user-regression-tested; the dependency upgrades do not change the researcher's mapping responsibilities. Both dependencies are reviewed every six months; the Maintainer's Guide maintains the exact version/update/review register.

**Live CARTO deployment (verified 2026-11-01):** The published map now receives its CARTO API key during the GitHub Actions/Vite production build (`54dfa2c`), correcting the former `API KEY REQUIRED` basemap images. This value is configured as a GitHub Actions repository secret, but is ultimately browser-visible because Vite embeds `VITE_` environment variables in client assets. Project maintainers should apply CARTO-side restrictions/monitoring where available; researchers do not need to configure a key to use the deployed site.

### Workbook rules at a glance

| Question | Peridot's approach |
|---|---|
| **Which sheet contains records?** | You select a primary sheet. |
| **Can supporting sheets contribute fields?** | Yes, with explicit user-configured joins. |
| **How are sheets matched?** | By the chosen unique-ID columns—not row position. |
| **Must join-column names match?** | No. You specify the fields on each side. |
| **What if a join is ambiguous?** | Unsafe duplicate identifiers are blocked or surfaced. |
| **Are Excel macros run?** | No; supported worksheet data is read without executing VBA macros. |

For a sheet with records and a second sheet with place details, choose the record sheet as **primary** and join the supporting place information by a reliable identifier.

### Workbook / Excel import

For `.xlsx`, `.xlsm`, and `.xls` files, Peridot supports workbook-aware mapping:

- review workbook sheets;
- choose a primary record sheet;
- choose a primary unique-ID column;
- add related-sheet joins;
- choose the primary and joined ID field for each join;
- map Relations, Identity, Time, Places, and Evidence from sheet-qualified fields;
- review the final interpretation before import.

Header names for joined IDs do not have to match. The user-selected join is authoritative. Row order is not used as the primary join strategy. Duplicate IDs that would make the join unsafe are blocked or surfaced rather than silently creating repeated assembled records.

**Primary versus supporting workbook sheets:** The selected primary sheet determines which source rows become records. A supporting geographic sheet can contain placeholder-bearing rows that count as records if it is chosen as primary. Researchers should choose the sheet representing their intended record unit and use explicit joins for supporting attributes. Peridot does not silently discard placeholders or decide what counts as substantive historical evidence.

**Import performance (2026-11-01):** A capability-calculation optimization committed at `481acd9` reduced canonical construction time in the tested large-workbook cases. The measured before/after cases were not strictly identical, so the timings are not a performance guarantee. Import semantics, review validation, and subject attribution were preserved in the reported browser tests.

### First-class sample datasets

Peridot currently ships:

```text
correspondence_network_sample.xlsx
family_tree_sample.csv
cardinals_1600_1640_sample.xlsx
```

These are ordinary project files, not hidden application fixtures. Users can download them, inspect their mappings, change the active interpretation, and reuse the downloaded files as starting points for their own work.

The canonical sample mapping remains preserved even while the active sample is edited. **Reset to sample mapping** returns the editor to the shipped interpretation.

### Multiple values and delimiters

Peridot supports researcher-declared multiple values on suitable mapped fields. Cardinality is configured per mapped item rather than once for the entire file: choose one value versus several values, then supply the delimiter when needed. Peridot preserves the original source cell and does not infer delimiters automatically. Structured component dates and separate period endpoints remain structured units rather than parallel arrays, and multi-valued place cells cannot reuse one row-level coordinate pair.

### Multiple values: a quick example

If one cell records several languages, mapping it as a **multi-valued field** requires you to specify the separator. Peridot does not guess how punctuation should be interpreted. For geographic values, one pair of row-level coordinates must not be reused for multiple distinct places.

### Mapping checklist

1. Open Peridot; no dataset is active yet.
2. Choose a sample, download the template, or upload your own CSV/TSV/XLSX/XLSM/XLS file.
3. Review **Preview** and workbook **Sheets** if applicable.
4. Move among **Relations**, **Time**, **Places**, and **Evidence** as needed; configure stronger participant Identity only where the default displayed-name rule is insufficient.
5. Use **Review and Upload** to inspect the full interpretation and warnings.
6. Confirm the upload (or apply changes when editing an existing mapping).
7. Reopen **Edit mapped data** later if the interpretation needs revision.
8. Move among **Visualize**, **Explore**, Inspector, and Export as the data supports them; the active dataset remains loaded while navigating.

### Advanced Search workflow

Advanced Search defines the active filtered dataset:

```text
loaded data
→ applied/filtered data
→ visualization / inspection / analytics / export
```

Under that model:

- **Data** defines what is loaded.
- **Advanced Search** defines the applied/filtered research scope; Browse intentionally indexes the full loaded dataset.
- **Visualizations** defines how that scope is displayed.
- **Timeline** controls chronological range and playback visibility within Visualizations.
- **Inspector** is selection-driven, but entity/place dossiers use the stable applied/filtered linked-record scope rather than shrinking as playback advances.
- **Analytics** uses the Search/Timeline/playback scope for dated records while keeping genuinely undated records available by default; its local **Exclude undated records?** control can remove them explicitly.
- **Export** identifies the relevant visible or charted output and records committed structured/capability Search filters in provenance where applicable.

These scope distinctions were audited and synchronized through `656010d`; do not treat applied/filtered, playback-visible, selected, charted, and exported data as interchangeable.

## 6. Installing and Running Locally

These instructions are intended for readers who want to run the source code themselves. You do not need to install Node.js to use the publicly deployed application. For changes to the codebase, follow the [Project Workflow Charter’s documentation reading procedures](PROJECT_WORKFLOW_CHARTER.md#documentation-reading-procedures) and consult the relevant [Maintainer's Guide](MAINTAINERS_GUIDE.md) contracts before editing.

### Local setup at a glance

| Task | Command or guidance |
|---|---|
| Use Peridot as a researcher | Open the publicly deployed application; local installation is not necessary. |
| Install source dependencies | `npm install` |
| Start the development server | `npm.cmd run dev` on Windows; `npm run dev` on macOS/Linux |
| Produce a build | `npm run build` |
| Preview that build | `npm run preview` |

For a code contribution, complete the applicable fresh-conversation and overarching development-task reviews in the Charter, including relevant technical contracts and full exact affected source review before code edits. The commands below remain available individually for copying.

### Prerequisites

You should have a recent version of:

- **Node.js**
- **npm**

### Install dependencies

```bash
npm install
```

### Start the development server (Windows command shown)

```bash
npm.cmd run dev
```

### Build for production

```bash
npm run build
```

### Preview the production build

```bash
npm run preview
```

### Repository location

```text
https://github.com/haleyrp1803/peridot-humanistic-data
```

---

### Technology overview

Peridot currently uses React 18, Vite, Tailwind CSS, D3 (`d3-geo` and `d3-force`), `topojson-client`, `world-atlas`, and SheetJS / `xlsx`. Active `main` uses an SVG-based map stage. MapLibre is not an active dependency of `main`; its later migrated-overlay work is archived rather than part of the current application direction.

On macOS/Linux, the usual equivalent of `npm.cmd run dev` is `npm run dev`. Prerequisite versions have not been independently verified against the current repository package files in this documentation pass; consult the project package configuration when preparing an exact development environment.

## 7. Interface Examples and Historical Gallery

The current dated examples below show the November 25, 2026 interface. The first six were captured before Support activation, so their headers do not include the Support button; the final image shows the accepted live-link design in local development. They are evidence of local presentation, not a deployed-site test. Earlier screenshots remain in the expandable historical gallery. Use the written workflows above for current navigation.


### Interface examples — 2026-11-25

![Peridot home workspace, November 25, 2026](../planning_documents/images/2026-11-25-home-workspace.png)

*Home — Cartographic Editorial landing page and persistent navigation. Pre-activation capture.*

![Peridot map compact inspector, November 25, 2026](../planning_documents/images/2026-11-25-map-compact-inspector.png)

*Map — selected geographic entity and source-backed compact Inspector evidence. CARTO / OpenStreetMap attribution remains visible. Pre-activation capture.*

![Peridot network compact inspector, November 25, 2026](../planning_documents/images/2026-11-25-network-compact-inspector.png)

*Network — selected entity, relationship occurrences, distinct supporting records and compact Inspector. Pre-activation capture.*

![Peridot timeline grouped, November 25, 2026](../planning_documents/images/2026-11-25-timeline-grouped.png)

*Timeline — grouped category lanes, symbols, hover detail and chronology dock. Pre-activation capture.*

![Peridot charts multi line, November 25, 2026](../planning_documents/images/2026-11-25-charts-multi-line.png)

*Charts — Line / Multi-Line Builder, category comparison and selected chronological window. Pre-activation capture.*

![Peridot charts pie donut, November 25, 2026](../planning_documents/images/2026-11-25-charts-pie-donut.png)

*Charts — Pie / Donut Builder and shared color-library customization. Pre-activation capture.*

![Peridot Support popover, November 25, 2026](../planning_documents/images/2026-11-25-voluntary-support.png)

*Support — final accepted local design, with both funding options active and Ko-fi in its hover state. Browser chrome, taskbar and lower browser link-status area were cropped for publication.*

<details>
<summary><strong>Open dated interface examples and the 2026-06-21 screenshot gallery</strong></summary>

**Historical Charts note (2026-11-22, before the November 25 screenshot additions):** The Charts I screenshots dated 2026-06-21 below are retained as **historical interface examples**, not as instructions or images of the present Charts II Catalogue, Builder, local filters, Appearance controls, and customizable export workflow. At the time of this note, new screenshots of the current Charts interface had not yet been added; the November 25 examples above now show Charts II. Map/Network screenshots retain their individually stated historical dates.

### Cartographic Editorial Home — current design (established 2026-10-26, refined through 2026-10-28)

The Cartographic Editorial Home originated at `4e6fb11` and was subsequently refined through `c71e265`. The Rosselli-attributed *Pianta della Catena* Florence panorama, paper-textured left reading surface, torn-paper boundary, serif display typography, and one forest-green primary **Get Started** action occupy the upper composition and leads to the Data onboarding tabs. A full-width parchment-textured lower banner introduces **Manage data**, **Visualize**, and **Explore evidence** as three *informational*, non-clickable columns. The banner also carries a compact **New to Peridot?** explanation toward its right side. Two layered decorative corner collages frame this content at lower-left and upper-right. The numbered step labels and Home compass-rose ornament were retired. Their art-directed crop and the content's optical centering are preserved independently. The homepage fills the space beneath the persistent global header, avoiding a bottom gap without a second hard-coded header subtraction. The stronger H2f diagonal was a rejected historical experiment, not the active mask.

**Publication and attribution:** the homepage refinements and new corner assets have been committed and pushed to `main`. This confirms Git publication, **not** unrestricted licensing of every stock-derived or third-party source asset. Existing historical-map credits and stock-provenance notes remain important; redistribution terms should be checked separately. The earlier documentation's `fd02d84` local-only/pending-push note is historical. The screenshot gallery below still primarily contains dated June 2026 interface states, not evidence of the current rendering.


### Interface snapshot — 2026-06-21 (pre-persistent-header)

The screenshots in this section document Peridot as it appeared on **2026-06-21**. They remain useful records of the underlying Data, visualization, Search, Inspector, project-information, and feedback workflows, but their **navigation and framing are now historical**: the current application uses the persistent global header and the normalized Visualize, Explore, Data-mapping, and About shells described above. Treat these June images as a dated interface snapshot rather than literal current-navigation instructions; the November 25 examples above supplement them.

#### Start and navigate

![Peridot Home workspace, 2026-06-21](../planning_documents/images/2026-06-21-home-workspace.png)

*Home / welcome workspace, 2026-06-21: a concise entry point with sample-data and upload calls to action.*

![Peridot hamburger navigation menu, 2026-06-21](../planning_documents/images/2026-06-21-hamburger-navigation-menu.png)

*Public workspace navigation, 2026-06-21: the hamburger menu provides access to Data, Visualizations, Explore, and Learn More.*

#### Load and map data

![Peridot Data workspace, 2026-06-21](../planning_documents/images/2026-06-21-data-workspace.png)

*Data workspace, 2026-06-21: the unified entry point for templates, sample data, and table or workbook upload.*

![Peridot workbook mapping preview, 2026-06-21](../planning_documents/images/2026-06-21-workbook-mapping-preview.png)

*Workbook role-mapping preview, 2026-06-21: users review a selected sheet before assigning time, place, relationship, evidence, and other data roles.*

#### Visualize and export

![Peridot Place Map workspace, 2026-06-21](../planning_documents/images/2026-06-21-place-map-visualization.png)

*Place Map workspace, 2026-06-21: geographic nodes, clustered places, routes, map controls, and the integrated timeline scrubber.*

![Peridot Analytics bar chart workspace, 2026-06-21](../planning_documents/images/2026-06-21-analytics-bar-chart.png)

*Chart Visualizations workspace, 2026-06-21: a left-side chart builder pairs with a large chart canvas and ranked-value summary.*

![Peridot chart export menu, 2026-06-21](../planning_documents/images/2026-06-21-analytics-export-menu.png)

*Chart export control, 2026-06-21: Chart PNG export is available through the shared Visualizations header rather than a separate Export workspace.*

![Example exported Peridot bar chart, 2026-06-21](../planning_documents/images/2026-06-21-analytics-bar-chart-export.png)

*Example chart PNG output, 2026-06-21: a researcher-facing bar chart with title, selected date range, labeled values, and ranked-value summary.*

<details>
<summary><strong>Additional Analytics examples — 2026-06-21</strong></summary>

![Peridot stacked bar chart, 2026-06-21](../planning_documents/images/2026-06-21-analytics-stacked-bar-chart.png)

*Stacked bar chart example: annual correspondence volume segmented by selected categories.*

![Peridot pie chart, 2026-06-21](../planning_documents/images/2026-06-21-analytics-pie-chart.png)

*Pie chart example: selected categories compared with the wider dataset total.*

![Peridot line chart, 2026-06-21](../planning_documents/images/2026-06-21-analytics-line-chart.png)

*Line chart example: a selected person’s annual correspondence trend over a defined historical period.*

</details>

#### Explore data

![Peridot Advanced Search Refine Inspect tab, 2026-06-21](../planning_documents/images/2026-06-21-search-refine-inspect.png)

*Advanced Search Refine / Inspect tab, 2026-06-21: applied-result facets make people, places, routes, years, and capabilities available for further scoped refinement.*

![Peridot Advanced Search structured criteria, 2026-06-21](../planning_documents/images/2026-06-21-search-structured-criteria.png)

*Advanced Search structured criteria, 2026-06-21: up to five conditions can be combined through explicit AND, OR, and EXCLUDING connectors.*

![Peridot Advanced Search suggestions, 2026-06-21](../planning_documents/images/2026-06-21-search-suggestions.png)

*Advanced Search predictive suggestions, 2026-06-21: person/entity fields provide a constrained, scrollable suggestion list rather than a long static dropdown.*

#### Inspect evidence

![Peridot compact cluster Inspector over Place Map, 2026-06-21](../planning_documents/images/2026-06-21-inspector-map-cluster.png)

*Compact Inspector over Place Map, 2026-06-21: a selected geographic cluster summarizes represented people and exposes cluster members in context.*

![Peridot compact person Inspector over Force Directed Network, 2026-06-21](../planning_documents/images/2026-06-21-inspector-network-node.png)

*Compact Inspector over Force-Directed Network, 2026-06-21: a selected person/entity retains network context while exposing connected-record and dossier actions.*

#### Learn and contribute

![Peridot Learn More information hub, 2026-06-21](../planning_documents/images/2026-06-21-learn-more-information-hub.png)

*Learn More information hub, 2026-06-21: creator context, open-source documentation links, AI-method disclosures, and future tutorial space.*

![Peridot in app feedback form, 2026-06-21](../planning_documents/images/2026-06-21-feedback-form.png)

*Persistent in-app feedback form, 2026-06-21: users can submit questions, bug reports, issues, and feature suggestions directly to the project creator.*

### Historical brand and design-reference assets

![Peridot gilded logo](../assets/Peridot%20Logo%20Gilded.png)

*Historical gilded logo retained for design history; no longer the current Home or global-header logo.*

![Peridot transparent logo](../assets/Peridot%20Logo%20Transparent.png)

*Transparent Peridot logo asset retained for adaptable placements.*

<details>
<summary><strong>Earlier Home layout design references — June 2026</strong></summary>

![Homepage layout mockup](../planning_documents/Homepage%20Layout%20Mockup.png)

*Earlier Home layout concept used during the fixed-ratio title-card design process; archived with design references in `planning_documents/`.*

![Homepage layout mockup annotated](../planning_documents/Homepage%20Layout%20Mockup%20Annotated.png)

*Annotated earlier Home layout concept documenting design decisions during development.*

*Historical Adobe Stock filigree was once used as Home framing ornament. All five tracked Adobe filigree PNGs were intentionally removed and their retirement committed on 2026-10-26; their images are no longer embedded here, and they are not active project assets.*

</details>


---

</details>

<details>
<summary><strong>Open earlier interface designs and archived screenshots</strong></summary>

The screenshots below document earlier Peridot interface states. They are retained as development records, including the earlier rail/side-panel-first workflow. They are **not** instructions for the active workspace-first navigation model.

<details>
<summary><strong>Open earlier interface records</strong></summary>

#### Earlier geographic view overview

![Earlier geographic view overview](../planning_documents/images/geographic-view-overview.png)

*Earlier geographic-view interface, retained as a pre-workspace-first development record.*

#### Earlier person view overview

![Earlier person view overview](../planning_documents/images/person-view-overview.png)

*Earlier person-view interface, retained to document the project’s prior person-network presentation.*

#### Earlier timeline and playback controls

![Earlier timeline and playback controls](../planning_documents/images/timeline-playback.png)

*Earlier standalone timeline/playback presentation, retained from before the current integrated Visualizations scrubber.*

#### Earlier Inspector detail view

![Earlier Inspector detail view](../planning_documents/images/person-network-inspector.png)

*Earlier Inspector presentation, retained from before the current compact-side-panel/full-dossier dual-mode model.*

#### Earlier geographic Inspector example

![Earlier geographic Inspector example](../planning_documents/images/geographic-inspector.png)

*Earlier geographic Inspector state, retained as a record of pre-dossier map interaction design.*

#### Earlier control panel overview

![Earlier control panel overview](../planning_documents/images/control-panel-overview.png)

*Earlier persistent control-panel layout, retained from before the current workspace-first navigation and chart-builder model.*

#### Earlier additional control-panel state

![Earlier additional control-panel state](../planning_documents/images/control-panel-secondary.png)

*Earlier control-panel variation, retained to document incremental interface development.*

#### Earlier modern-theme examples

![Earlier modern theme example 1](../planning_documents/images/modern-theme-1.png)

*Earlier Modern theme example, retained as a color-system development record rather than a current public-interface example.*

![Earlier modern theme example 2](../planning_documents/images/modern-theme-2.png)

*Earlier Modern theme example, retained as a companion color-system development record.*

</details>

</details>

<details>
<summary><strong>Open dated editorial design and animation notes</strong></summary>

### Present-day Data entry and asset organization (2026-10-30)

The current Data entry screen uses four tabs—**Get Started / Sample Datasets / Templates / Upload Data**—and retains a bottom active-dataset panel on each tab. After a sample or upload becomes active, researchers may return to Data and select **Edit Mapping** without restarting the session. Sample dataset illustrations remain the correspondence letter, Medici genealogy chart, and Cardinal Carlo portrait. The one-screen desktop layout uses gentle, ordered entrance animations when entering Data or switching tabs. These changes were committed in `ee4c3ff` and refined in `761d72d`; image paths were repaired in `c71e265` after the asset renaming in `52cf1f8`.

The repository contains a larger catalog of cartographic, parchment, manuscript, botanical, alchemical, and gemstone ornaments. These are optional visual resources, not active decorations on every page. The experimental later 44-label/frame collection was not accepted into the committed assets. Current image paths follow descriptive role-based filenames with directional corner suffixes and numbers, where needed, at the end of the filename. Asset provenance and redistribution review remain separate from Git synchronization.

### Historical About manuscript pages and laptop Data presentation (2026-10-30; AI Disclosure superseded November 29)

The five **About** pages now resemble individual leaves of an illustrated manuscript. Decorative torn-paper corners reveal manuscript, alchemical, botanical, and celestial motifs; they are attached to the page edges rather than floating inside content blocks. The surrounding writing and appropriate form fields follow the irregular art with comfortable separation, and dividing rules avoid the illustrated areas. **About Peridot** uses an illuminated initial at upper left; **Creator** has upper-right alchemical imagery and a red four-corner frame surrounding the profile photograph; **AI Disclosure** uses a lower-left celestial corner; **Open Source** uses a lower-right botanical/pomegranate corner; **Feedback** uses alchemical corners at upper left and lower right. These illustrations are visual framing, not interactive features.

The **Feedback** page retains its two-column reporting form and emphasizes a large, left-aligned **Send feedback** button. The message and contextual fields remain usable at narrower laptop widths and clear the decorative lower-right corner. Data's Sample Datasets layout has also been compressed vertically for laptop screens while preserving legible text and the persistent active-dataset/no-data status panel near the bottom, with a small bottom margin. This treatment was accepted and committed as `5e785ed`; the preceding documentation checkpoint is `7df38d0`.

### Historical About manuscript entrance animations (accepted 2026-11-05; AI Disclosure subsequently redesigned)

All five About pages now reveal their titles and reading content in gentle, overlapping stages that match Peridot's editorial animation language. Page-specific illuminated-manuscript corners arrive last, and Feedback's two corners appear together after the form's sections have entered in readable groups. The parchment and About navigation remain steady; the animation is decorative, does not interrupt navigation or form submission, and respects reduced-motion preferences. The user accepted the final sequence, committed as `71833b3`.

### Illustrated no-dataset and Tutorials gateways (2026-10-31)

Until a researcher selects a sample or uploads data, **Visualize** and **Explore** display **No Dataset Active** in a parchment-backed editorial layout. Both explain that a dataset is required and provide one prominent **Go to Data** button rather than duplicating upload/sample actions on those pages. A full-width illustrated tear visually separates that guidance from the unavailable research workspace: illuminated botanical imagery for Visualize, celestial imagery for Explore.

**Tutorials** uses the same visual presentation, with the heading **Tutorials Coming Soon**, a short explanation, a **Go to Data** action, and an alchemical/mineral tear. This is an informational placeholder, not a launched guided tutorial. All three pages use restrained staged entrance animations, including replay on relevant navigation, with a reduced-motion alternative. They share `base_parchment_2` as a visual background and retain their distinct illustrations. Loaded-data Visualize and Explore workflows remain separate and available when supported by mapped data.

The illustrations are imported as build-managed assets from Peridot's existing `assets/` directory so their paths remain valid on GitHub Pages; copying files into a second public asset catalog is not part of the accepted approach. The corrective code was pushed through `fc42306`, but a successful push does not by itself verify the published site's final image rendering. Asset provenance/distribution obligations remain applicable.

</details>

## 8. Known Limitations

A dataset can be useful in Peridot even when it cannot support every view. Maps need suitable place information; networks need mapped relationships; timelines need usable time assertions; chart options depend on the available fields. The interface should explain unsupported views rather than inventing missing evidence.

Two especially relevant current restrictions are that the public Tutorials page is a **Coming Soon** destination and that a mapping currently supports one relationship group with multiple participants, not several independent groups per source record. Search's **Any record text** condition does not yet cover every generalized mapped semantic value.

### Current limitations at a glance

| Limitation or prerequisite | What it means for researchers |
|---|---|
| **Tutorials** | The public Tutorials destination currently says **Coming Soon**. |
| **Independent relationship groups** | One mapped relationship group can contain several participants, but multiple independent groups per source record are not yet supported. |
| **Generalized text search** | **Any record text** does not necessarily index every generalized semantic value; more specific search criteria may be necessary. |
| **Map / Network / Timeline availability** | These depend on mapped places, relationships, and time assertions respectively. |
| **Event-to-event Timeline connections** | They are deferred; Peridot does not manufacture links from shared categories or proximity. |

For engineering implications and tests, see the [Maintainer's Guide](MAINTAINERS_GUIDE.md).

The longer technical notes below document additional known constraints and completed-versus-deferred distinctions. They are preserved for transparency but are not a prerequisite for using Peridot.

<details>
<summary><strong>Read detailed limitations, implementation status, and deferred work</strong></summary>

Peridot is an active research prototype. It can preserve and expose useful incomplete records, but not every dataset supports every visualization. Network views require usable mapped entity relationships; map views require usable location information; Timeline and chart behavior depend on available temporal and analytic fields.

Generalized Relations, Identity, Time, Places, Evidence, Inspector participant attribution, and the principal Search place/Evidence/Results paths are now authoritative across the current import/runtime path. Compatibility projections still exist for older consumers and should be retired only after a repository-wide audit proves that their behavior has been replaced without loss.

The principal generalized Network semantic migration is now complete through playback highlighting. Geographic relationship scope, generalized anchor semantics, the unified Geographic Map, transactional Map settings, generalized hover/provenance, generalized playback highlighting, and the accepted viewport/Force-playback performance optimizations are active on `main`. Remaining Network work is narrower: consumer/vocabulary cleanup, geometry/presentation correctness such as arrowhead termination and continued Force-Directed framing QA,  and continued Geographic Inspector/cluster presentation QA. Live appearance, clustering, Network spacing, fit and following are implemented; advanced force parameters and methodological guidance remain deferred.

Playback **animation** experiments conducted after generalized highlighting were rolled back before `ddc0aca`. The active checkpoint contains generalized static highlighting only. Do not treat the discarded animation/tweening prototypes as current behavior. Performance work after that rollback now keeps pointer panning and wheel zoom transient during interaction, commits durable viewport state at bounded points, and preloads the stable full-scope Force graph so playback does not rerun force simulation on every tick. These changes improve interaction/playback smoothness without changing generalized relationship semantics.

The sample-selection redesign, repeatable sample switching, Timeline playhead/scrubber restoration, dedicated Timeline workspace foundation, adaptive axis, zoom/pan navigation, generalized researcher-selected categories, starred Grouped swimlanes, the five-column horizontally scrollable Categories workspace, and curated color/symbol markings are now implemented. The global navigation redesign is also in place: persistent header navigation, flattened Visualize framing, the three-mode Explore shell, full-page Data mapping, and the normalized About hierarchy are current. The Timeline relationship-line treatment is still visibly unfinished. The first compact shared Relations/Time/Places mapping-interface redesign is implemented, while the remaining mapping pages and the Explore content overhaul remain deferred, along with Tutorials, future targeted Home content/interaction work, and later cross-site animation and visual refinement. Playback-speed calibration and any future playback presentation/animation should begin from the current stable architecture rather than the discarded tween prototypes.

One bounded Search limitation remains: **Any record text** does not yet guarantee indexing of every generalized mapped semantic value. Explicit fielded criteria such as Place and canonical Evidence search already use the generalized structures.

**Charts II is implemented, not deferred.** The active Charts Builder offers structured field and aggregation controls, 15 chart families, chart-local filters, shared-chronology integration, appearance customization, and customizable PNG export. Future improvements to label collision avoidance, accessibility, unusually large or sparse datasets, and other chart-specific controls remain possible; these do not constitute an unimplemented Chart Builder. The earlier Phase 3 plan is a historical planning reference, preserved in the Changelog and planning documents.

The existing guided-tutorial implementation remains in source, but the public Tutorials destination now accurately displays a Coming Soon message. The Home directs the reader to Data onboarding for upload and explicit sample selection; no guided walkthrough is offered to users at this checkpoint. The retained guided-overlay implementation is historical/compatibility material, not an active redesign priority. Haley owns future video production; assistant integration is separately authorized.

MapLibre work is archived and should not be treated as part of current `main`. For active technical caveats, regression expectations, and compatibility paths, see the Maintainer’s Guide.

**Multiple independent relationships remain a limitation:** a single mapping may contain Part A/B/C/etc. participants, but adding several distinct relationship groups per record is deferred. This would require coordinated mapping-schema and runtime/Network changes, not simply duplicating the form.

</details>

## 9. Glossary of Terms

This reference explains terminology used in Peridot and common concepts that help make sense of its workflows. **You do not need to memorize these terms before starting.** Follow the instructions normally and return here whenever a word is unfamiliar. Definitions describe what terms mean for a researcher using Peridot; technical implementation details belong in the [Maintainer's Guide](MAINTAINERS_GUIDE.md).

**Jump to:** [A–D](#glossary-a-d) · [E–H](#glossary-e-h) · [I–M](#glossary-i-m) · [N–R](#glossary-n-r) · [S–Z](#glossary-s-z)

<a id="glossary-a-d"></a>

### A–D

**Aggregation.** Combining individual values into a summary, such as a count or total used by a chart. The available calculation depends on the selected fields and chart.

**Applied filters.** Search conditions that have been confirmed with **Apply Filters**. Changing draft search criteria alone does not change the applied research scope.

**Assertion.** A particular statement represented in mapped research data, such as an event’s date or a person’s place of birth. Its subject and source matter.

**Attribute.** A characteristic recorded about a person, place, record, or other research subject, such as a title or language.

**Axis.** A reference line on a chart or timeline that marks values, dates, or categories.

**Basemap.** The geographic background beneath research data on a map. Peridot offers CARTO Voyager, Positron, and Dark Matter.

**Browser session.** The period of work in a browser during which Peridot can retain active dataset and visualization settings. Some configurations are not saved across sessions.

**Canonical data model.** Peridot’s internal organization of records, people or other entities, places, events, relationships, and evidence. Researchers normally interact with it through mapping and inspection rather than editing it directly.

**Cardinality.** Whether a mapped field represents one value or several. When a cell contains multiple values, the researcher chooses an appropriate separator.

**Category.** A researcher-chosen grouping or visual label, for example an event classification represented by a color or symbol in Timeline.

**Chart family.** A general kind of chart—for example a histogram, scatter plot, or treemap—suited to particular research questions and data types.

**Chart-local filter.** A condition that changes only the selected chart, leaving the source dataset and other views unchanged.

**Chronology.** The date-based arrangement of events and periods. Peridot’s shared chronology controls define a viewing range and, where relevant, playback.

**Column / field.** A named type of information in a table, such as a sender, date, or location; each row may contain a value for that field.

**Coordinates.** Numerical values identifying a geographic position, commonly latitude and longitude.

**CSV / TSV.** Plain-text table formats whose columns are separated by commas (CSV) or tabs (TSV).

**Data mapping.** Telling Peridot what uploaded columns mean—for example, which column identifies a person, a date, or a location.

**Data normalization.** Organizing mapped records into consistent internal structures while retaining the research source values. In Peridot this does not mean automatically standardizing historical names or terminology.

**Data transformation.** A step that changes how source information is represented for analysis or display. In Peridot the mapping and original source remain important for interpreting that representation.

**Data visualization.** A graphical way to explore information, such as a map, network, timeline, or chart.

**Dataset.** The collection of source records that a researcher has chosen or uploaded and mapped for use in Peridot.

**Date range.** A beginning and ending interval used to describe a period or select part of a chronology; partial endpoints may be meaningful.

**Delimiter.** A character or sequence separating several values inside one cell, declared by the researcher when mapping that field.

**Digital humanities.** Research that uses digital methods to investigate questions in history, literature, culture, and other humanities fields.

**Directed relationship.** A connection with meaningful roles or direction, such as one person sending a letter to another.

<a id="glossary-e-h"></a>

### E–H

**Edge.** A line in a network representing a mapped relationship between connected nodes. It should not be taken as evidence of an unrecorded relationship.

**Entity.** A person or other identifiable subject represented in the research data.

**Evidence.** Source material or mapped information supporting a statement, relationship, or recorded observation. Peridot preserves the distinction between supplied values and inferred presentation.

**Export.** A saved representation of a visualization or selected data, such as PNG, SVG, or CSV. The relevant research scope should be made clear.

**Facet.** A category of search results—such as people, places, or dates—that can help refine or inspect a result set.

**Filter.** A condition for including or excluding data from a particular view or research scope. Chart-local filters do not change the whole dataset.

**Geocoding.** Finding or assigning geographic coordinates for a place name. Researchers should check whether an identification is supported by their source.

**Grouped swimlane.** A row or lane in Grouped Timeline that places each event under one eligible priority category while retaining its original date.

**Humanities data.** Records, descriptions, and evidence used to investigate people, events, places, texts, culture, and historical change.

<a id="glossary-i-m"></a>

### I–M

**Identity.** The researcher-defined criteria Peridot uses to recognize repeated mentions of the same person, place, or other subject; this can differ from its displayed label.

**Inspector.** Peridot’s interface for examining the underlying records and linked evidence behind a selected visual item.

**Interactive visualization.** A visual representation that a researcher can explore through actions such as selecting, filtering, panning, or zooming.

**Join.** A workbook mapping that connects rows in different sheets using chosen identifiers, rather than assuming that corresponding rows share a position.

**Join key.** A field whose identifier is used to match rows between workbook sheets; Peridot asks the researcher to select the relevant fields.

**Latitude / longitude.** Coordinate values that specify north–south and east–west position on Earth.

**Metadata.** Information describing a record or source, such as its archive, collection, date, or provenance.

<a id="glossary-n-r"></a>

### N–R

**Network.** A visualization of connected subjects and their mapped relationships.

**Node.** A point representing an entity, place, or another item in a visualization; in a network, edges can connect nodes.

**Participant.** A person or other subject assigned a role in a mapped relationship; one record may involve several participants.

**Period.** An interval with a beginning, an end, or both; Peridot preserves partial or uncertain historical date information where supported.

**Playback.** Moving a chronology through time to change which dated records are active or highlighted in a view.

**Primary sheet.** The worksheet selected to supply the main set of records when mapping a multi-sheet Excel workbook.

**Priority category.** A category starred in Timeline Categories to make it eligible for a Grouped swimlane; other categories can still appear as secondary encodings.

**Provenance.** Information about where a recorded value or visualization input came from, including its source and mapping.

**Record.** One unit of source information in a dataset, often represented by a row in a spreadsheet.

**Relational data.** Information that describes connections between people, places, events, or other subjects, often through identifiers or mapped relationships.

**Relationship.** A source-backed association that the researcher maps between two or more participants; it is not inferred merely because items share a record.

**Research scope.** The subset of data being considered at a particular step, such as the loaded dataset, applied Search results, or one chart’s filtered records.

**Researcher-controlled interpretation.** A mapping or display choice made explicitly by the researcher rather than inferred silently by the application.

**Row.** A horizontal entry in a spreadsheet or table, typically supplying one record or an item connected to a record.

<a id="glossary-s-z"></a>

### S–Z

**Source / target.** Roles describing the direction of a mapped relationship, such as the sender and recipient of a letter.

**Source data.** The original information supplied through a sample or upload, distinguished from Peridot’s mapped representation and visual presentation.

**Source-backed.** Supported by the user-provided source or the researcher’s explicit mapping, rather than invented from coincidental proximity or similar labels.

**Structured data.** Information arranged in identifiable fields and records, such as the columns and rows of a spreadsheet.

**Subject attribution.** The mapping choice that specifies whether a date, place, or other evidence describes the whole record, one or more participants, or both.

**Temporal precision.** How specifically a historical date is known or represented—for example, year-only, month-and-year, or an exact day.

**Timeline.** A visualization placing recorded historical events and periods at their supported dates; Peridot also offers categories and Grouped view.

**Tooltip.** A small explanation or preview that appears when interacting with a mark or control.

**Uncertainty.** A limit or ambiguity in what the evidence establishes, such as an approximate date or unresolved identity. Peridot should not silently turn such uncertainty into certainty.

**Unique identifier (ID).** A stable value used to distinguish one record or subject from others; such identifiers also support safe joins between worksheets.

**Value.** The information in a particular field for a record, such as a name, place, number, or date.

**Visualization mark.** A visible object representing data, such as a point, line, bar, or period band.

**Workbook.** An Excel-style file containing one or more worksheets; Peridot can map data from selected sheets and join related ones.

**Workbook / XLSX / XLSM / XLS.** Excel-style files that may contain several sheets. Peridot reads supported worksheet data and does not execute workbook macros.

## 10. Documentation, Attribution, and Licensing

### Further documentation and source repository

- [Maintainer’s Guide](MAINTAINERS_GUIDE.md) — current architecture, module ownership, contracts, fragile zones, and regression matrices.
- [Project Workflow Charter](PROJECT_WORKFLOW_CHARTER.md) — mandatory source-of-truth, bounded-pass, delivery, recovery, and commit process. The [three-trigger reading framework](PROJECT_WORKFLOW_CHARTER.md#documentation-reading-procedures) distinguishes fresh-conversation orientation, preparation for an overarching development task, and documentation maintenance.
- [Changelog](CHANGELOG.md) — current checkpoint, milestone history, deferred work, and complete commit chronology.
- [Core Documentation Governance Protocol](PERIDOT_CORE_DOCUMENTATION_GOVERNANCE_PROTOCOL.md) — rules for preserving and maintaining the core documents, including the [targeted review and exact-source preservation procedure](PERIDOT_CORE_DOCUMENTATION_GOVERNANCE_PROTOCOL.md#22-targeted-documentation-review-and-exact-source-preservation) for contributors. Routine documentation updates require full reading of the protocol and affected sections, systematic discovery of related references, and verification that unrelated content is preserved.
- [Core Documentation Restructuring Plan](../planning_documents/PERIDOT_CORE_DOCUMENTATION_RESTRUCTURING_PLAN.md) — implemented historical planning record documenting the original section-mapping and restructuring decisions. Retained for provenance; not a current maintenance instruction.
- [Repository](https://github.com/haleyrp1803/peridot-humanistic-data) — current public source repository.

### Author, license, and asset credits

### Tabler Timeline icon attribution

The Timeline Categories symbol picker uses a curated collection of 100 symbols from **Tabler Icons v3.50.0**, through the locally bundled `@tabler/icons-react` package. Tabler Icons are MIT-licensed; see the [Tabler Icons license and copyright notice](../public/TABLER_ICONS_LICENSE.md). The [curated symbol inventory](../assets/TIMELINE_CATEGORY_ICON_INVENTORY.csv) documents the chosen icons and themes. These two supporting resources are intentionally stored **outside** `core_documentation/`, which is reserved for Peridot's recurring core-documentation review set.

### Current Cartographic Editorial imagery and distribution status

The Home includes image assets derived from historical-map sources credited in `src/assets/editorial/ASSET_CREDITS.md`, including the Wikimedia Commons pages for the Rosselli-attributed *Pianta della Catena* and Grazioso Benincasa's 1466 portolan chart. Licensed Adobe Stock paper/paper-edge assets and derivatives have separate provenance notes in `src/assets/editorial/STOCK_ASSET_NOTES.md`. The project is **not asserting that the stock assets may be freely redistributed as repository source files**. The Home and related assets have now been pushed to the public GitHub repository, but that push alone does not resolve source-asset licensing or redistribution permission. The applicable Adobe Stock terms and any required attribution/distribution conditions should be verified independently.




### Author / Maintainer

Repository owner: **Haley Price**

### License

Add the project’s chosen license here if and when one is finalized.

<details>
<summary><strong>Original README document-role and checkpoint wording (historical snapshot)</strong></summary>

This document owns public orientation, user-facing workflows, installation, data-input guidance, screenshots, concise limitations, and attribution. It does not own exhaustive module descriptions, detailed regression matrices, workflow governance, or complete historical chronology.

Current synchronized checkpoint:

```text
e96c375 — Implement Charts appearance customization and adaptive presentation
Branch: main
Status: local and origin/main aligned after the latest sync ritual (user-confirmed 2026-11-22); working tree clean
```

For detailed milestone interpretation and full commit history, see [CHANGELOG.md](CHANGELOG.md).

</details>

<details>
<summary><strong>Original README orientation sentence (preserved)</strong></summary>

This README is the public orientation and workflow guide. It explains what Peridot is, what kinds of work and data it supports, how to run it locally, and how to use the active interface. For current architecture, module ownership, regression contracts, and project-maintenance guidance, use the [Maintainer’s Guide](MAINTAINERS_GUIDE.md), [Project Workflow Charter](PROJECT_WORKFLOW_CHARTER.md), and [Changelog](CHANGELOG.md).

</details>
