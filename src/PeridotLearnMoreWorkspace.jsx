/*
 * About workspace.
 *
 * This public scholarly-project section gives researchers a stable place to
 * evaluate Peridot's purpose, audience, authorship, AI use, open-source record,
 * and feedback path. Global navigation owns movement elsewhere in Peridot;
 * this component owns only the local About hierarchy.
 */

import React, { useEffect, useRef, useState } from 'react';

import priceHeadshot from '../assets/img_2026_price_headshot.jpg';
import priceCvUrl from '../assets/Price_CV.pdf?url';
import { PeridotFeedbackForm } from './PeridotFeedbackForm';
import { PeridotAIDisclosure } from './PeridotAIDisclosure';

import cornerBlockLetterTl from '../assets/corner_block_letter_TL.png';
import cornerAlchemyTr from '../assets/corner_alchemy_TR.png';
import cornerCelestialBl from '../assets/corner_celestial_BL.png';
import cornerPomegranateBr from '../assets/corner_pomegranate_BR.png';
import cornerAlchemyBr from '../assets/corner_alchemy_BR.png';
import cornerAlchemyTl from '../assets/corner_alchemy_TL.png';

const BROWN_PROFILE_URL = 'https://history.brown.edu/people/haley-price';
const JAPANLAB_PROFILE_URL = 'https://www.utjapanlab.com/team';
const PAZZI_CONSPIRACY_URL = 'https://haleyrp1803.itch.io/the-pazzi-conspiracy';

const PERIDOT_REPOSITORY_URL = 'https://github.com/haleyrp1803/peridot-humanistic-data';
const REPOSITORY_README_URL = `${PERIDOT_REPOSITORY_URL}/blob/main/core_documentation/README.md`;
const REPOSITORY_MAINTAINERS_GUIDE_URL = `${PERIDOT_REPOSITORY_URL}/blob/main/core_documentation/MAINTAINERS_GUIDE.md`;
const REPOSITORY_WORKFLOW_CHARTER_URL = `${PERIDOT_REPOSITORY_URL}/blob/main/core_documentation/PROJECT_WORKFLOW_CHARTER.md`;
const REPOSITORY_CHANGELOG_URL = `${PERIDOT_REPOSITORY_URL}/blob/main/core_documentation/CHANGELOG.md`;

// Temporary publication switch: retain the disclosure source and restore
// its About destination by changing this value to true.
const SHOW_AI_DISCLOSURE = false;

const ABOUT_MODES = [
  { id: 'overview', label: 'About Peridot' },
  { id: 'acknowledgments', label: 'Acknowledgments' },
  { id: 'creator', label: 'Creator' },
  ...(SHOW_AI_DISCLOSURE ? [{ id: 'ai', label: 'AI Disclosure' }] : []),
  { id: 'source', label: 'Open Source' },
  { id: 'feedback', label: 'Feedback' },
];


const ABOUT_PAGE_CORNERS = {
  acknowledgments: [
    {
      src: cornerCelestialBl,
      positionClassName: 'peridot-about-page-corner--bottom-left',
      sizeClassName: 'peridot-about-page-corner--ai-bl peridot-about-page-corner--acknowledgments',
    },
  ],
  overview: [
    {
      src: cornerBlockLetterTl,
      positionClassName: 'peridot-about-page-corner--top-left',
      sizeClassName: 'peridot-about-page-corner--overview-tl',
    },
  ],
  creator: [
    {
      src: cornerAlchemyTr,
      positionClassName: 'peridot-about-page-corner--top-right',
      sizeClassName: 'peridot-about-page-corner--creator-tr',
    },
  ],
  ai: [
    {
      src: cornerCelestialBl,
      positionClassName: 'peridot-about-page-corner--bottom-left',
      sizeClassName: 'peridot-about-page-corner--ai-bl',
    },
  ],
  source: [
    {
      src: cornerPomegranateBr,
      positionClassName: 'peridot-about-page-corner--bottom-right',
      sizeClassName: 'peridot-about-page-corner--source-br',
    },
  ],
  feedback: [
    {
      src: cornerAlchemyTl,
      positionClassName: 'peridot-about-page-corner--top-left',
      sizeClassName: 'peridot-about-page-corner--feedback-tl',
    },
    {
      src: cornerAlchemyBr,
      positionClassName: 'peridot-about-page-corner--bottom-right',
      sizeClassName: 'peridot-about-page-corner--feedback-br',
    },
  ],
};

const githubDestinations = [
  {
    title: 'Peridot on GitHub',
    description: 'Public source repository',
    href: PERIDOT_REPOSITORY_URL,
  },
  {
    title: 'Project README',
    description: 'Public orientation, supported research uses, and workflow',
    href: REPOSITORY_README_URL,
  },
  {
    title: 'Maintainer’s Guide',
    description: 'Architecture, module ownership, and regression contracts',
    href: REPOSITORY_MAINTAINERS_GUIDE_URL,
  },
  {
    title: 'Project Workflow Charter',
    description: 'Development principles and source-of-truth protocol',
    href: REPOSITORY_WORKFLOW_CHARTER_URL,
  },
  {
    title: 'Project Changelog',
    description: 'Milestones, decisions, reversals, and project history',
    href: REPOSITORY_CHANGELOG_URL,
  },
];

function AboutOverview() {
  return (
    <div className="peridot-about-reading-column">
      <header className="peridot-about-page-heading">
        <h1>Humanistic data without forcing the evidence to behave like a spreadsheet.</h1>
        <p className="peridot-about-lede">
          Peridot is an open, research-oriented web application for exploring humanistic data through maps, networks, timelines, charts, advanced query tools, exports, and evidence dossiers.
        </p>
      </header>

      <div className="peridot-about-overview-grid">
      <section className="peridot-about-prose-section" aria-labelledby="peridot-about-purpose-heading">
        {/* A tapered, nonvisual float guides the Purpose lines around the
            illuminated torn edge without displacing the entire grid. */}
        <span className="peridot-about-purpose-tear-flow" aria-hidden="true" />
        <h2 id="peridot-about-purpose-heading">Purpose</h2>
        <p>
          Peridot derives only the structures that a researcher&apos;s mapped data can safely support, then provides linked ways to visualize, search, inspect, and export that evidence. Its mature first use case grew from correspondence research, but its public import system now uses one generalized mapping model for ordinary CSV, TSV, XLSX, and XLS data.
        </p>
        <p>
          The project is intended to support exploratory analysis without silently standardizing historical evidence or treating visualization readiness as the sole measure of research value.
        </p>
      </section>

      <section className="peridot-about-prose-section" aria-labelledby="peridot-about-audience-heading">
        <h2 id="peridot-about-audience-heading">Audience</h2>
        <p>
          Peridot is designed for researchers working with humanistic records that may be incomplete, heterogeneous, uncertain, repeated, or only partly mappable. Users describe the meaning of their own fields and retain control over relationship, identity, temporal, place, and evidence semantics during import.
        </p>
      </section>

      </div>
      <section className="peridot-about-principles" aria-labelledby="peridot-about-principles-heading">
        <h2 id="peridot-about-principles-heading">Research principles</h2>
        <div className="peridot-about-principle-grid">
          <article>
            <h3>Researcher-controlled mapping</h3>
            <p>Peridot asks users to describe their data rather than silently inferring an ontology or rewriting source evidence.</p>
          </article>
          <article>
            <h3>Database-first preservation</h3>
            <p>Records can remain useful for search, evidence preservation, inspection, or charts even when they lack coordinates, relationships, or machine-usable dates.</p>
          </article>
          <article>
            <h3>Capability-aware visualization</h3>
            <p>Views should appear when the mapped evidence supports them and explain limitations when it does not, rather than presenting empty or misleading visualizations.</p>
          </article>
        </div>
      </section>

      <section className="peridot-about-prose-section" aria-labelledby="peridot-about-status-heading">
        <h2 id="peridot-about-status-heading">Project status</h2>
        <p>
          Peridot is an active research prototype and an open-source digital scholarship project. Its interfaces, generalized data model, and documentation continue to evolve through direct testing with historical datasets. The public repository and project documentation preserve the development record, including architectural decisions, limitations, reversals, and deferred work.
        </p>
      </section>
    </div>
  );
}

// The Creator biography is intentionally presented in full, including the portrait
// and CV link; it does not share the collapsible AI disclosure behavior.
function AboutCreator() {
  return (
    <div className="peridot-about-reading-column">
      <header className="peridot-about-page-heading">
        <h1>Haley Price</h1>
        <p className="peridot-about-lede">Historian, digital humanist, and creator of Peridot.</p>
      </header>

      <section className="peridot-about-creator" aria-labelledby="peridot-about-creator-bio-heading">
        <div className="peridot-about-creator-copy is-expanded">
          <figure className="peridot-about-creator-portrait">
            <img src={priceHeadshot} alt="Haley Price" />
          </figure>

          {/* Flow text along the diagonal of the upper-right manuscript reveal. */}
          <span className="peridot-about-creator-tear-flow" aria-hidden="true" />
          <h2 id="peridot-about-creator-bio-heading">Creator and maintainer</h2>
          <p>
            Haley Price created Peridot as an open-source, open-access digital scholarship tool with the help of ChatGPT. Aware of the fraught ethics of the current AI landscape, Price advocates for humanists to be well-informed about AI. Rather than avoid it altogether, Price sees the need for scholars to engage with it as responsibly and ethically as possible so that humanists have a voice in shaping AI&apos;s impact on the production and maintenance of humanistic knowledge and in humanities pedagogy.
          </p>

              <p>
                Price is a <a href={BROWN_PROFILE_URL} target="_blank" rel="noreferrer">History PhD Candidate at Brown University</a> and the <a href={JAPANLAB_PROFILE_URL} target="_blank" rel="noreferrer">Digital Humanities Specialist for UT Austin’s JapanLab</a>. Price is interested in the relationship between power, piety, patronage, networks, and gender in early modern Italy. She studied History and Humanities as an undergraduate at the University of Texas at Austin, where she engineered her own interdisciplinary degree plan to create educational history-based video games. This study culminated in <a href={PAZZI_CONSPIRACY_URL} target="_blank" rel="noreferrer"><em>The Pazzi Conspiracy</em></a>, which aims to teach students about patronage and power in fifteenth-century Florence. Her doctoral dissertation visualizes and analyzes Maria Maddalena von Habsburg de’ Medici’s (1589–1631) network, using her epistolary record and family tree to map her kith, kin, and correspondents across early modern Europe through digital visualizations and traditional prose.
              </p>
              <p>
                Price&apos;s research interests include Early Modern European History, Medici Studies, power, piety, patronage, gender, and networks, Digital History and Visualization, Educational Video Games and Interactive Media, History Pedagogy, and AI Ethics in the Humanities.
              </p>


          <div className="peridot-about-inline-actions">
            <a href={priceCvUrl} download className="peridot-button-primary">
              Download Haley Price’s CV
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}


// One ordered source; headings and the naming credit travel with their name.
const ACKNOWLEDGMENT_GROUPS = [
  [
    {
      "tag": "h2",
      "text": "Dissertation Committee"
    },
    {
      "tag": "p",
      "text": "Caroline Castiglione"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Tara Nummedal"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Amy Remensnyder"
    }
  ],
  [
    {
      "tag": "h2",
      "text": "Brown University Libraries"
    },
    {
      "tag": "h3",
      "text": "Center for Digital Scholarship"
    },
    {
      "tag": "p",
      "text": "Cody Carvel"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Ashley Champagne"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Patrick Rashleigh"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Tarika Sankar"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Khanh Vo"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Elizabeth Yalkut"
    }
  ],
  [
    {
      "tag": "h3",
      "text": "Digital Publishing"
    },
    {
      "tag": "p",
      "text": "Cosette Bruhns Alonso"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Allison Levy"
    }
  ],
  [
    {
      "tag": "h3",
      "text": "Other Library Staff"
    },
    {
      "tag": "p",
      "text": "Micah Saxton"
    }
  ],
  [
    {
      "tag": "h2",
      "text": "Friends and Colleagues at Brown"
    },
    {
      "tag": "p",
      "text": "Paul Aste"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Evelyn Gonzales"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Sigi Macias"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Isaac Mensah"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Victor Naranjo"
    },
    {
      "tag": "p",
      "text": "With special thanks to Victor for helping come up with the name Peridot.",
      "note": true
    }
  ],
  [
    {
      "tag": "p",
      "text": "Agata Nipitella"
    }
  ],
  [
    {
      "tag": "p",
      "text": "James Osorio"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Lia Robinson"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Cecilia Seilern und Aspang"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Georga-Kay Whyte"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Camille Wise"
    }
  ],
  [
    {
      "tag": "h2",
      "text": "Other Friends and Family"
    },
    {
      "tag": "p",
      "text": "Tucker Boyden"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Prishmi Nagarajan"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Brett Price"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Stacey Price"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Gnocchi, the cat"
    }
  ],
  [
    {
      "tag": "h2",
      "text": "Beta Testers"
    },
    {
      "tag": "p",
      "text": "Tucker Boyden"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Ashley Champagne"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Evelyn Gonzales"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Isaac Mensah"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Jeremy Mumford"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Victor Naranjo"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Agata Nipitella"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Tara Nummedal"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Lia Robinson"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Khanh Vo"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Georga-Kay Whyte"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Camille Wise"
    }
  ],
  [
    {
      "tag": "p",
      "text": "Elizabeth Yalkut"
    }
  ]
];

// Conservative right-edge envelope of the supplied celestial PNG, sampled
// in 24 horizontal bands (including all nontransparent pixels). The existing
// artwork remains independent of the text, as on About Peridot.
const ACK_SUN_EDGE = [.030,.044,.070,.104,.124,.140,.172,.206,.222,.250,.268,.290,.392,.428,.458,.488,.508,.556,.680,.724,.794,.904,.964,1];

function AcknowledgmentGroup({ group, inset = 0, entranceStart = null }) {
  return <div className="peridot-about-acknowledgments-group" style={inset ? {paddingLeft: inset} : undefined}>{group.map((item, index) => {
    const Tag = item.tag;
    const entranceStyle = entranceStart === null ? undefined : {
      '--ack-line-delay': `${entranceStart + index * 55}ms`,
    };
    return <Tag key={index} style={entranceStyle} className={item.note ? 'peridot-about-acknowledgments-name-note' : undefined}>{item.text}</Tag>;
  })}</div>;
}

// Contiguous partitions preserve the single editorial reading order. Only
// the first column's candidate heights include the local artwork exclusion.
function balanceAcknowledgments(heights, count, firstPrefix) {
  const n = heights.length;
  const sums = [0];
  heights.forEach(h => sums.push(sums[sums.length - 1] + h));
  const costs = Array.from({length: count + 1}, () => Array(n + 1).fill(Infinity));
  const cuts = Array.from({length: count + 1}, () => Array(n + 1).fill(0));
  costs[0][0] = 0;
  for (let c = 1; c <= count; c++) {
    for (let end = c; end <= n; end++) {
      for (let start = c - 1; start < end; start++) {
        const height = c === 1 && firstPrefix ? firstPrefix[end] : sums[end] - sums[start];
        const cost = Math.max(costs[c - 1][start], height);
        if (cost < costs[c][end]) { costs[c][end] = cost; cuts[c][end] = start; }
      }
    }
  }
  const columns = [];
  let end = n;
  for (let c = count; c > 0; c--) {
    const start = cuts[c][end];
    columns.unshift(ACKNOWLEDGMENT_GROUPS.slice(start, end));
    end = start;
  }
  return {columns, height: costs[count][n]};
}

function AboutAcknowledgments() {
  const layoutRef = useRef(null);
  const measureRef = useRef(null);
  const [result, setResult] = useState({columns: [ACKNOWLEDGMENT_GROUPS], insets: []});
  React.useLayoutEffect(() => {
    const layout = layoutRef.current;
    const measure = measureRef.current;
    const content = layout?.closest('.peridot-about-content');
    const stage = content?.closest('.peridot-about-page-stage');
    const corner = stage?.querySelector('.peridot-about-page-corner--acknowledgments');
    const image = corner?.querySelector('img');
    if (!layout || !measure || !content || !corner || !image) return;
    let disposed = false;
    // When the text itself needs scrolling, anchor the sun to the bottom of
    // the reading surface instead of keeping it over moving text. The corner
    // remains out of flow and cannot create a second page of empty parchment.
    const placeCorner = () => {
      if (disposed) return;
      const remaining = Math.max(0, content.scrollHeight - content.clientHeight - content.scrollTop);
      corner.style.transform = `translateY(${remaining}px)`;
    };
    const update = () => {
      if (disposed) return;
      const count = Number(getComputedStyle(layout).getPropertyValue('--ack-column-count')) || 1;
      const width = (layout.clientWidth - 20 * (count - 1)) / count;
      if (width <= 0) return;
      const nodes = Array.from(measure.children);
      measure.style.width = `${width}px`;
      nodes.forEach(node => {node.style.paddingLeft = '';});
      const heights = nodes.map(node => node.getBoundingClientRect().height);
      const baseline = balanceAcknowledgments(heights, count);
      const box = layout.getBoundingClientRect();
      const owner = content.getBoundingClientRect();
      const offset = box.top - owner.top + content.scrollTop;
      // Retain the shared corner size unless it would invade the next
      // column. A single-column layout must always retain usable text width.
      const cornerLeft = corner.getBoundingClientRect().left;
      const minimumText = Math.min(120, width / 2);
      corner.style.maxWidth = `${Math.max(0, box.left + width - cornerLeft - (count === 1 ? minimumText : 0) - 18)}px`;
      const artWidth = corner.getBoundingClientRect().width;
      const artHeight = artWidth * (image.naturalHeight && image.naturalWidth ? image.naturalHeight / image.naturalWidth : 435 / 500);
      const paddingBottom = parseFloat(getComputedStyle(content).paddingBottom) || 0;
      // A longer wrapped layout can only move the bottom-anchored artwork
      // farther down, so the unwrapped baseline is a conservative exclusion.
      const bottom = Math.max(content.clientHeight, offset + baseline.height + paddingBottom);
      const artTop = bottom - artHeight;
      const insets = [];
      const prefix = [0];
      let y = offset;
      nodes.forEach((node, i) => {
        let h = heights[i];
        let inset = 0;
        // Increasing the inset may wrap a heading or name. Re-measure until
        // the entire group clears the diagonal, not only its first line.
        let fits = true;
        for (let k = 0; k <= ACK_SUN_EDGE.length; k++) {
          const end = y + h + 8; // vertical clearance
          const band = Math.min(23, Math.max(0, Math.floor((end - artTop) / Math.max(1, artHeight) * 24)));
          const right = end <= artTop || !artWidth ? cornerLeft : cornerLeft + artWidth * ACK_SUN_EDGE[band] + 18;
          const next = Math.max(inset, Math.ceil(right - box.left), 0);
          if (count > 1 && next > width - minimumText) { fits = false; break; }
          if (next === inset) break;
          inset = next;
          node.style.paddingLeft = `${inset}px`;
          h = node.getBoundingClientRect().height;
        }
        insets.push(inset);
        y += h;
        prefix.push(fits ? prefix[prefix.length - 1] + h : Infinity);
      });
      nodes.forEach(node => {node.style.paddingLeft = '';});
      const next = balanceAcknowledgments(heights, count, prefix).columns;
      setResult(previous => previous.columns.length === next.length && previous.columns.every((col, i) => col.length === next[i].length) && previous.insets.length === insets.length && previous.insets.every((v,i) => v === insets[i]) ? previous : {columns: next, insets});
      placeCorner();
    };
    update();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(layout);
    observer?.observe(measure);
    observer?.observe(content);
    window.addEventListener('resize', update);
    content.addEventListener('scroll', placeCorner, {passive:true});
    image.addEventListener('load', update);
    document.fonts?.ready.then(update);
    return () => { disposed = true; observer?.disconnect(); window.removeEventListener('resize', update); content.removeEventListener('scroll', placeCorner); image.removeEventListener('load', update); corner.style.maxWidth = ''; corner.style.transform = ''; };
  }, []);
  return (
    <div className="peridot-about-reading-column peridot-about-reading-column-wide peridot-about-acknowledgments-page">
      <header className="peridot-about-page-heading">
        <h1>Acknowledgments</h1>
        <p className="peridot-about-lede">While I am the developer and maintainer of Peridot, the tool has been profoundly shaped by mentors, colleagues, friends, family, and beta testers. Special thanks to the following people for their time, expertise, advice, mentorship, encouragement, care, and friendship. I am deeply grateful. - Haley Price</p>
      </header>
      <div className="peridot-about-acknowledgments-layout" ref={layoutRef}>
        <div className="peridot-about-acknowledgments-measure" ref={measureRef} aria-hidden="true">
          {ACKNOWLEDGMENT_GROUPS.map((group, i) => <AcknowledgmentGroup key={i} group={group} />)}
        </div>
        <div className="peridot-about-acknowledgments-flow">
          {result.columns.map((column, i) => <div className="peridot-about-acknowledgments-column" key={i}>
            {column.map((group, groupIndex) => {
              const index = ACKNOWLEDGMENT_GROUPS.indexOf(group);
              const precedingLines = column.slice(0, groupIndex).reduce((sum, previous) => sum + previous.length, 0);
              // Stagger within each column, overlapping the existing column reveal.
              const entranceStart = [470, 650, 820][i] + Math.min(1100, precedingLines * 55);
              return <AcknowledgmentGroup key={index} group={group} inset={i === 0 ? result.insets[index] : 0} entranceStart={entranceStart} />;
            })}
          </div>)}
        </div>
      </div>
    </div>
  );
}

function AboutOpenSource() {
  return (
    <div className="peridot-about-reading-column peridot-about-reading-column-wide">
      <header className="peridot-about-page-heading">
        <h1>Source, documentation, and development record</h1>
        <p className="peridot-about-lede">
          Peridot&apos;s public repository preserves the application source alongside the documentation used to record architecture, maintenance rules, development principles, and project history.
        </p>
      </header>

      <nav className="peridot-about-source-list" aria-label="Project repository and documentation links">
        {githubDestinations.map((destination) => (
          <a
            key={destination.title}
            href={destination.href}
            target="_blank"
            rel="noreferrer"
            className="peridot-about-source-link"
          >
            <span>
              <strong>{destination.title}</strong>
              <small>{destination.description}</small>
            </span>
            <span aria-hidden="true">↗</span>
          </a>
        ))}
      </nav>
    </div>
  );
}

function AboutFeedback() {
  return (
    <div className="peridot-about-reading-column">
      <header className="peridot-about-page-heading">
        <p className="peridot-section-label">Feedback</p>
        <h1>Questions, bugs, and suggestions</h1>
        <p className="peridot-about-lede">
          Use this form to report a problem, ask a question, or suggest a change. Feedback is sent directly to Peridot&apos;s creator and maintainer.
        </p>
      </header>
      <PeridotFeedbackForm mode="inline" />
    </div>
  );
}


// Only top-corner pages receive a shaped prose guide. Bottom-corner pages use
// normal structured layouts; floats must not shift entire card/form grids.
// The visible corner artwork is anchored to the full-width stage. Creator's
// biography uses a shorter local shaped float rather than a full-size global
// image guide, so text can reclaim width as the upper-right tear recedes.
function AboutCornerWrapGuides() {
  return null;
}

function AboutPageCorners({ mode }) {
  const corners = ABOUT_PAGE_CORNERS[mode] ?? [];
  if (!corners.length) return null;

  return (
    <div className="peridot-about-page-corners" aria-hidden="true">
      {corners.map((corner) => (
        <div
          key={`${mode}-${corner.positionClassName}-${corner.sizeClassName}`}
          className={`peridot-about-page-corner ${corner.positionClassName} ${corner.sizeClassName}`}
        >
          <img src={corner.src} alt="" />
        </div>
      ))}
    </div>
  );
}

export function PeridotLearnMoreWorkspace() {
  const [selectedMode, setActiveMode] = useState('overview');
  const activeMode = !SHOW_AI_DISCLOSURE && selectedMode === 'ai' ? 'overview' : selectedMode;
  const contentRef = useRef(null);

  // Each About destination is a distinct reading page; do not inherit the prior
  // section's internal scroll position when switching local navigation tabs.
  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0;
  }, [activeMode]);

  return (
    <section className={`peridot-about-workspace${activeMode === 'feedback' ? ' is-feedback-editorial' : ''}`}>
      <nav className="peridot-about-local-nav" aria-label="About Peridot sections">
        {ABOUT_MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            className={`peridot-about-local-nav-item${activeMode === mode.id ? ' is-active' : ''}`}
            onClick={() => setActiveMode(mode.id)}
            aria-current={activeMode === mode.id ? 'page' : undefined}
          >
            {mode.label}
          </button>
        ))}
      </nav>

      {/* The illustrated corners belong to the full-width page beneath the
          About navigation, not to the narrower, centered reading column. */}
      <div className="peridot-about-page-stage">
        <AboutPageCorners mode={activeMode} />
        <main className={`peridot-about-content peridot-about-content--${activeMode}`} ref={contentRef}>
          <div className="peridot-about-content-body">
            <AboutCornerWrapGuides mode={activeMode} />
            {activeMode === 'overview' ? <AboutOverview /> : null}
            {activeMode === 'acknowledgments' ? <AboutAcknowledgments /> : null}
            {activeMode === 'creator' ? <AboutCreator /> : null}
            {SHOW_AI_DISCLOSURE && activeMode === 'ai' ? <PeridotAIDisclosure /> : null}
            {activeMode === 'source' ? <AboutOpenSource /> : null}
            {activeMode === 'feedback' ? <AboutFeedback /> : null}
          </div>
        </main>
      </div>
    </section>
  );
}
