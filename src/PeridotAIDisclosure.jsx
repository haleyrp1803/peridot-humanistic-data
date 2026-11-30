/* The approved disclosure transcript is a fixed source record. Keep editorial
 * navigation/presentation separate from its speaker-attributed content. */
import React from 'react';
import './PeridotAIDisclosure.css';
import transcript from './peridotAIDisclosureTranscript.json';
import PeridotDisclosureNarration from './PeridotDisclosureNarration.jsx';
import dividerAsset from '../assets/AI_Disclosure_Divider.png';

// Price's separately authored introduction (2026-11-30), reproduced verbatim.
// This is editorial front matter, not a turn in the November 28 interview.
const DISCLOSURE_INTRODUCTION = [
  "The following interview is a discussion between me (Haley Price) and ChatGPT reflecting on the process of developing Peridot together. I feel strongly that I should be upfront that I used an LLM to make Peridot, and that the lines quickly blurred from “using” the AI to “collaborating with” the AI in a way that is profoundly different from my other scholarly work. Intentionally so.",
  "In the following discussion, I ask us to consider what that collaboration looks like in practice. Where did my work on Peridot end and ChatGPT’s begin, and why has that question become so difficult to answer? How does scholarly ownership of Peridot, and responsibility for it, work if it was only partially human-made? Where do human interlocutors fit into my own experience making the tool? I raise the issue of care work as integral to Peridot; what does that mean for the project, the humans involved in it (or absent from it), and the scholars I hope will benefit from using Peridot in their own work?"
];
const narrationTranscript = { ...transcript, introduction: DISCLOSURE_INTRODUCTION };

const COLORS = {
  text: '#29443a',
  muted: 'rgba(41, 68, 58, 0.78)',
  border: 'rgba(126, 55, 46, 0.24)',
  borderSoft: 'rgba(41, 68, 58, 0.12)',
  gold: 'rgba(169, 125, 58, 0.55)',
  paper: 'rgba(250, 245, 233, 0.42)',
  noteLink: '#7b322f',
  price: '#214c36',
  chatgpt: '#842e32',
};

const styles = {
  page: {
    maxWidth: '76ch',
    marginInline: 'auto',
    paddingBottom: '7rem',
    color: COLORS.text,
  },
  header: {
    marginBottom: '1.6rem',
  },
  transcriptPart: {
    marginTop: '0.6rem',
  },
  article: {
    margin: '1.5rem 0 0',
  },
  speakerLabel: {
    display: 'inline-block',
    margin: '0 0 0.7rem',
    fontSize: '1.24rem',
    fontWeight: 800,
    letterSpacing: '0.045em',
    textTransform: 'uppercase',
    lineHeight: 1.2,
  },
  speakerLabelPrice: {
    color: COLORS.price,
  },
  speakerLabelChatGPT: {
    color: COLORS.chatgpt,
  },
  paragraph: {
    margin: '0 0 0.95rem',
    color: COLORS.text,
    fontSize: '1.03rem',
    lineHeight: 1.78,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  headingParagraph: {
    margin: '0.1rem 0 0.85rem',
    color: COLORS.text,
    fontFamily: "Georgia, 'Palatino Linotype', 'Book Antiqua', Palatino, serif",
    fontSize: '1.34rem',
    lineHeight: 1.2,
    fontWeight: 700,
  },
  tableWrap: {
    overflowX: 'auto',
    margin: '1rem 0 1.25rem',
    border: `1px solid ${COLORS.border}`,
    borderRadius: '0.45rem',
    background: COLORS.paper,
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    minWidth: '28rem',
  },
  th: {
    textAlign: 'left',
    verticalAlign: 'top',
    padding: '0.72rem 0.78rem',
    borderBottom: `1px solid ${COLORS.border}`,
    color: COLORS.text,
    fontSize: '0.93rem',
    lineHeight: 1.45,
    background: 'rgba(123, 50, 47, 0.08)',
  },
  td: {
    verticalAlign: 'top',
    padding: '0.72rem 0.78rem',
    borderBottom: `1px solid ${COLORS.borderSoft}`,
    color: COLORS.text,
    fontSize: '0.95rem',
    lineHeight: 1.58,
  },
  list: {
    paddingLeft: '1.7rem',
    margin: '0 0 1rem',
    color: COLORS.text,
    fontSize: '1.01rem',
    lineHeight: 1.72,
  },
  listItem: {
    marginBottom: '0.52rem',
  },
  dividerWrap: {
    margin: '0.9rem 0 0.2rem',
    paddingTop: '0.15rem',
  },
  divider: {
    display: 'block',
    width: 'min(42%, 12rem)',
    maxWidth: '100%',
    marginInline: 'auto',
    height: 'auto',
    opacity: 0.82,
  },
};

function jumpTo(id, block = 'nearest') {
  const target = document.getElementById(id);
  if (target) {
    for (let ancestor = target.parentElement; ancestor; ancestor = ancestor.parentElement) {
      if (ancestor.tagName === 'DETAILS') ancestor.open = true;
    }
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block });
  }
}

function isHeadingParagraph(block) {
  if (!block || block.type !== 'paragraph' || !Array.isArray(block.runs) || block.runs.length === 0) return false;
  const meaningfulRuns = block.runs.filter(run => typeof run.text === 'string' && run.text.trim().length > 0);
  if (!meaningfulRuns.length) return false;
  const plainText = meaningfulRuns.map(run => run.text).join('').trim();
  if (!plainText || plainText.length > 120) return false;
  return meaningfulRuns.every(run => run.bold === true) && !meaningfulRuns.some(run => run.note);
}

function TextRuns({ runs }) {
  return runs.map((run, i) => {
    if (run.note) {
      return (
        <sup key={i}>
          <span id={`ai-note-ref-${run.note}`} tabIndex={-1}
            aria-label={`Note ${run.note}`} aria-describedby={`ai-margin-note-${run.note}`} className="peridot-ai-note-marker">
            {run.note}
          </span>
        </sup>
      );
    }
    let text = run.text;
    if (run.underline) text = <u>{text}</u>;
    if (run.italic) text = <em>{text}</em>;
    if (run.bold) text = <strong>{text}</strong>;
    return <React.Fragment key={i}>{text}</React.Fragment>;
  });
}

// Editorial emphasis is limited to the author-approved question spans.
// Preserve the source runs, including any original emphasis and note markers.
const TRANSITION_PROMPT_BLOCKS = new Set([
  'ai-passage-t09-0',
  'ai-passage-t16-123',
  'ai-passage-t16-124',
  'ai-passage-t18-79',
  'ai-passage-t18-80',
  'ai-passage-t19-8',
  'ai-passage-t19-9',
]);

const TRANSITION_PROMPT_STARTS = {
  'ai-passage-t11-0': 'Where are you pulling',
  'ai-passage-t13-2': 'Can you elaborate',
  'ai-passage-t15-5': 'can you reflect',
};

function emphasizeTransitionQuestions(runs, passageId) {
  if (TRANSITION_PROMPT_BLOCKS.has(passageId)) {
    return runs.map(run => typeof run.text === 'string'
      ? { ...run, bold: true, italic: true }
      : run);
  }
  const marker = TRANSITION_PROMPT_STARTS[passageId];
  if (!marker) return runs;
  const text = runs.map(run => run.text ?? '').join('');
  const start = text.indexOf(marker);
  if (start < 0 || text.indexOf(marker, start + marker.length) >= 0) return runs;
  let offset = 0;
  return runs.flatMap(run => {
    if (typeof run.text !== 'string') return [run];
    const end = offset + run.text.length;
    const split = Math.max(0, Math.min(run.text.length, start - offset));
    offset = end;
    if (split === run.text.length) return [run];
    const emphasized = { ...run, text: run.text.slice(split), bold: true, italic: true };
    return split ? [{ ...run, text: run.text.slice(0, split) }, emphasized] : [emphasized];
  });
}

// Notes may contain editorial citation runs, independent of the dialogue runs.
function MarginalNoteText({ note }) {
  if (typeof note === 'string') return note;
  return note.map((run, i) => {
    let content = run.text;
    if (run.italic) content = <em>{content}</em>;
    if (run.href) content = <a href={run.href} target="_blank" rel="noopener noreferrer"
      style={{ color: COLORS.noteLink, textDecoration: 'underline', textUnderlineOffset: '.12em' }}>{content}</a>;
    return <React.Fragment key={i}>{content}</React.Fragment>;
  });
}

function ParagraphBlock({ block, passageId }) {
  if (!block.runs.length) return null;
  if (isHeadingParagraph(block)) {
    return (
      <h4 id={passageId} tabIndex={passageId ? -1 : undefined} style={styles.headingParagraph}>
        <TextRuns runs={emphasizeTransitionQuestions(block.runs, passageId)} />
      </h4>
    );
  }
  const paragraph = (
    <p id={passageId} tabIndex={passageId ? -1 : undefined} style={styles.paragraph}>
      <TextRuns runs={emphasizeTransitionQuestions(block.runs, passageId)} />
    </p>
  );
  const noteIds = block.runs.filter(run => run.note).map(run => run.note);
  if (!noteIds.length) return paragraph;
  // Desktop marginal notes follow the rendered superscript but do not determine
  // paragraph height. Compact layouts keep notes in the normal reading flow.
  return (
    <div className="peridot-ai-annotated-paragraph">
      {paragraph}
      {noteIds.map(id => (
        <aside key={id} className="peridot-ai-margin-notes" aria-label={`Marginal note ${id}`} data-note-id={id}>
          <div id={`ai-margin-note-${id}`} className="peridot-ai-margin-note">
            <strong data-narration-ignore>{id}.</strong><span data-narration-ignore> </span><MarginalNoteText note={transcript.notes[id]} />
          </div>
        </aside>
      ))}
    </div>
  );
}

function TranscriptBlocks({ blocks, turnId }) {
  const elements = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const theme = DISCLOSURE_THEMES.find(item => item.turn === turnId && item.block === i && i !== 0);
    if (theme) elements.push(<ThemeHeading key={theme.id} theme={theme} />);
    if (b.type === 'table') {
      elements.push(
        <div key={i} style={styles.tableWrap}>
          <table style={styles.table}>
            <thead>
              <tr>
                {b.rows[0].map((cell, c) => (
                  <th scope="col" key={c} style={styles.th}>
                    {cell.map((p, k) => (
                      <ParagraphBlock key={k} block={p} passageId={`ai-passage-${turnId}-${i}-row-0-${c}-${k}`} />
                    ))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.slice(1).map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} style={styles.td}>
                      {cell.map((p, k) => (
                        <ParagraphBlock key={k} block={p} passageId={`ai-passage-${turnId}-${i}-row-${r + 1}-${c}-${k}`} />
                      ))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    } else if (b.listId) {
      const start = i;
      const items = [b];
      while (i + 1 < blocks.length && blocks[i + 1].listId === b.listId) items.push(blocks[++i]);
      const List = b.ordered ? 'ol' : 'ul';
      elements.push(
        <List key={start} style={styles.list}>
          {items.map((item, k) => (
            <li key={k} id={`ai-passage-${turnId}-${start + k}`} style={styles.listItem}>
              <TextRuns runs={item.runs} />
            </li>
          ))}
        </List>
      );
    } else {
      elements.push(<ParagraphBlock key={i} block={b} passageId={`ai-passage-${turnId}-${i}`} />);
    }
  }
  return elements;
}

function Divider() {
  return (
    <div className="peridot-ai-dialogue-divider" style={styles.dividerWrap} aria-hidden="true">
      <img src={dividerAsset} alt="" style={styles.divider} />
    </div>
  );
}

function ThemeHeading({ theme, marginalOnly = false }) {
  const numeral = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][DISCLOSURE_CONTENTS.findIndex(item => item.id === theme.id)];
  return (
    <div id={marginalOnly ? undefined : theme.id} tabIndex={marginalOnly ? undefined : -1}
      aria-hidden={marginalOnly ? true : undefined} className="peridot-ai-theme-anchor">
      <h3 className="peridot-ai-theme-heading">
        <span className="peridot-ai-theme-number" aria-hidden="true">Section {numeral}</span>
        {theme.label}
      </h3>
    </div>
  );
}

function TranscriptPart() {
  const turns = transcript.turns;
  return (
    <div style={styles.transcriptPart}>
      {turns.map((turn, index) => {
        const isPrice = turn.speaker === 'Price';
        return (
          <React.Fragment key={turn.id}>
            {DISCLOSURE_THEMES.filter(theme => theme.turn === turn.id && theme.block === 0).map(theme => <ThemeHeading key={theme.id} theme={theme} />)}
            <article aria-labelledby={`ai-${turn.id}-speaker`} style={styles.article}>
              <h3
                id={`ai-${turn.id}-speaker`}
                style={{
                  ...styles.speakerLabel,
                  ...(isPrice ? styles.speakerLabelPrice : styles.speakerLabelChatGPT),
                }}
              >
                {turn.speaker}
              </h3>
              <TranscriptBlocks blocks={turn.blocks} turnId={turn.id} />
            </article>
            {index < turns.length - 1 ? <Divider /> : null}
          </React.Fragment>
        );
      })}
    </div>
  );
}


// Both navigation presentations use the same targets; neither changes the
// application route. The thematic contents and curated index build on this rail.
// Editorial finding aids, separate from the immutable transcript. Reading times
// include table text and use an approximate 220 words per minute.
const DISCLOSURE_THEMES = [
  {
    "id": "ai-theme-origins",
    "label": "Origins, purpose, and significance",
    "turn": "t09",
    "block": 0,
    "minutes": 4
  },
  {
    "id": "ai-theme-provenance",
    "label": "Memory and the provenance of ideas",
    "turn": "t11",
    "block": 0,
    "minutes": 9
  },
  {
    "id": "ai-theme-labor",
    "label": "Collaborative labor and authorship",
    "turn": "t13",
    "block": 0,
    "minutes": 14
  },
  {
    "id": "ai-theme-care",
    "label": "Care, ethics, and responsibility",
    "turn": "t15",
    "block": 0,
    "minutes": 20
  },
  {
    "id": "ai-theme-community",
    "label": "The wider human community behind Peridot",
    "turn": "t17",
    "block": 0,
    "minutes": 15
  },
  {
    "id": "ai-theme-human-collaboration",
    "label": "AI and human collaboration",
    "turn": "t19",
    "block": 0,
    "minutes": 4
  },
  {
    "id": "ai-theme-conclusion",
    "label": "Concluding reflections",
    "turn": "t19",
    "block": 8,
    "minutes": 4
  }
];
const DISCLOSURE_CONTENTS = [{ id: 'ai-introduction', label: 'Introduction' }, ...DISCLOSURE_THEMES];

function ContentsLinks({ activeId }) {
  return (
    <ul className="peridot-ai-contents-list peridot-ai-section-list">
      {DISCLOSURE_CONTENTS.map(({ id, label }) => (
        <li key={id}>
          <a href={`#${id}`} aria-current={activeId === id ? 'location' : undefined} onClick={event => {
            event.preventDefault();
            jumpTo(id, 'start');
          }}>{label}</a>
        </li>
      ))}
    </ul>
  );
}

// Track the nearest preceding visible heading in the existing About scroll
// container. Only published headings contribute targets.
function useActiveDisclosureSection() {
  const [activeId, setActiveId] = React.useState(DISCLOSURE_CONTENTS[0].id);
  React.useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const root = document.querySelector('.peridot-ai-reading-column');
      if (!root) return;
      let scrollParent = root.parentElement;
      while (scrollParent && !/(auto|scroll)/.test(getComputedStyle(scrollParent).overflowY)) scrollParent = scrollParent.parentElement;
      const threshold = Math.max(0, scrollParent?.getBoundingClientRect().top ?? 0) + 72;
      const ids = DISCLOSURE_CONTENTS.map(item => item.id);
      let next = ids[0];
      for (const id of ids) {
        const target = document.getElementById(id);
        if (target?.getClientRects().length && target.getBoundingClientRect().top <= threshold) next = id;
      }
      setActiveId(next);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    document.addEventListener('scroll', schedule, true);
    document.addEventListener('toggle', schedule, true);
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      document.removeEventListener('scroll', schedule, true);
      document.removeEventListener('toggle', schedule, true);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    };
  }, []);
  return activeId;
}

// Curated editorial subject index. Passage IDs refer to original turn/block
// coordinates; the approved transcript itself is not modified.
const DISCLOSURE_INDEX = [
  {
    "topic": "Accessibility",
    "passages": [
      {
        "id": "ai-passage-t10-3",
        "label": "Audience and programming barriers"
      },
      {
        "id": "ai-passage-t16-36",
        "label": "Accessibility without intellectual diminishment"
      }
    ]
  },
  {
    "topic": "Authorship and attribution",
    "passages": [
      {
        "id": "ai-passage-t13-1",
        "label": "Price on intellectual contributions"
      },
      {
        "id": "ai-passage-t14-66",
        "label": "Co-authorship and asymmetry"
      },
      {
        "id": "ai-passage-t18-66",
        "label": "Credit beyond the human–AI partnership"
      },
      {
        "id": "ai-passage-t20-0",
        "label": "Contribution versus independent agency"
      }
    ]
  },
  {
    "topic": "Care and scholarly service",
    "passages": [
      {
        "id": "ai-passage-t15-3",
        "label": "Price introduces care work"
      },
      {
        "id": "ai-passage-t16-3",
        "label": "Care and different capacities"
      },
      {
        "id": "ai-passage-t18-42",
        "label": "Reciprocal care"
      },
      {
        "id": "ai-passage-t18-55",
        "label": "Historical scholarship and service"
      }
    ]
  },
  {
    "topic": "Development process and governance",
    "passages": [
      {
        "id": "ai-passage-t14-4",
        "label": "Iterative development"
      },
      {
        "id": "ai-passage-t14-46",
        "label": "Technical freedom and decision authority"
      },
      {
        "id": "ai-passage-t16-85",
        "label": "Maintenance as care"
      }
    ]
  },
  {
    "topic": "Disclosure and accountability",
    "passages": [
      {
        "id": "ai-passage-t16-61",
        "label": "Transparency and documentation"
      }
    ]
  },
  {
    "topic": "Environmental and broader AI ethics",
    "passages": [
      {
        "id": "ai-passage-t16-108",
        "label": "Unresolved broader ethical questions"
      },
      {
        "id": "ai-passage-t19-12",
        "label": "Price on ethical ambiguity and costs"
      }
    ]
  },
  {
    "topic": "Evidence and researcher autonomy",
    "passages": [
      {
        "id": "ai-passage-t10-2",
        "label": "Researcher authority"
      },
      {
        "id": "ai-passage-t16-11",
        "label": "Intellectual autonomy and subject attribution"
      },
      {
        "id": "ai-passage-t18-21",
        "label": "Chart design and researcher choice"
      }
    ]
  },
  {
    "topic": "Human collaboration and mentorship",
    "passages": [
      {
        "id": "ai-passage-t17-6",
        "label": "Colleagues’ research needs"
      },
      {
        "id": "ai-passage-t18-2",
        "label": "Human intellectual labor"
      },
      {
        "id": "ai-passage-t19-2",
        "label": "Friction and alternative development paths"
      },
      {
        "id": "ai-passage-t19-5",
        "label": "Ethical discourse with colleagues"
      }
    ]
  },
  {
    "topic": "Intellectual labor and scholarly writing",
    "passages": [
      {
        "id": "ai-passage-t12-38",
        "label": "Scholarly writing as context"
      },
      {
        "id": "ai-passage-t14-2",
        "label": "Different boundaries for writing and software"
      },
      {
        "id": "ai-passage-t14-20",
        "label": "Implementation and technical discretion"
      },
      {
        "id": "ai-passage-t20-8",
        "label": "Boundaries across scholarly tasks"
      }
    ]
  },
  {
    "topic": "Memory and information provenance",
    "passages": [
      {
        "id": "ai-passage-t12-9",
        "label": "What ChatGPT’s memory means"
      },
      {
        "id": "ai-passage-t12-21",
        "label": "Sources of the original answer"
      },
      {
        "id": "ai-passage-t12-45",
        "label": "Document retrieval claim"
      },
      {
        "id": "ai-passage-t18-32",
        "label": "Corrections to earlier interpretations"
      }
    ]
  },
  {
    "topic": "Pedagogy and new ideas",
    "passages": [
      {
        "id": "ai-passage-t10-16",
        "label": "Pedagogical potential"
      },
      {
        "id": "ai-passage-t12-1",
        "label": "Origins of the pedagogical observation"
      },
      {
        "id": "ai-passage-t13-1",
        "label": "Price on generating new ideas"
      }
    ]
  },
  {
    "topic": "Privacy and AI in research data",
    "passages": [
      {
        "id": "ai-passage-t16-75",
        "label": "Development versus research use"
      },
      {
        "id": "ai-passage-t20-5",
        "label": "AI is not the research interpretation mechanism"
      }
    ]
  },
  {
    "topic": "Research methodology and sample datasets",
    "passages": [
      {
        "id": "ai-passage-t10-4",
        "label": "Origins in dissertation research"
      },
      {
        "id": "ai-passage-t17-2",
        "label": "Three sample datasets and thick mapping"
      },
      {
        "id": "ai-passage-t18-32",
        "label": "Methodological genealogy and corrections"
      }
    ]
  }
];

// A topical jump briefly marks the exact source paragraph, rather than the
// whole turn. Restart the animation even when the same passage is selected.
function highlightIndexPassage(id) {
  jumpTo(id, 'start');
  const target = document.getElementById(id);
  if (!target) return;
  const column = target.closest('.peridot-ai-reading-column');
  if (!column) return;
  column.querySelectorAll('.peridot-ai-passage-highlight').forEach(element => {
    element.classList.remove('peridot-ai-passage-highlight');
  });
  // Flush the removal before reapplying so repeated selections replay it.
  void target.offsetWidth;
  target.classList.add('peridot-ai-passage-highlight');
}

function TopicalIndex() {
  return (
    <section className="peridot-ai-topical-index" aria-label="Topical index">
      <p>Editorial finding aid — select a subject to find related passages.</p>
      {DISCLOSURE_INDEX.map(({ topic, passages }) => (
        <details key={topic}>
          <summary>{topic}</summary>
          <ul className="peridot-ai-contents-list">
            {passages.map(({ id, label }) => (
              <li key={id}><a href={`#${id}`} onClick={event => {
                event.preventDefault();
                highlightIndexPassage(id);
              }}>{label}</a></li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}

function FindingAidPanel({ title, initiallyOpen, children }) {
  const [expanded, setExpanded] = React.useState(initiallyOpen);
  const bodyId = React.useId();
  return (
    <section className="peridot-ai-finding-panel" data-expanded={expanded}>
      <h2 className="peridot-ai-finding-heading">
        <button type="button" aria-expanded={expanded} aria-controls={bodyId}
          onClick={() => setExpanded(value => !value)}>
          {title}<span aria-hidden="true">{expanded ? '▾' : '▸'}</span>
        </button>
      </h2>
      <div id={bodyId} className="peridot-ai-finding-body" hidden={!expanded}>{children}</div>
    </section>
  );
}

function DisclosureNavigation() {
  const activeId = useActiveDisclosureSection();
  return (
    <nav className="peridot-ai-navigation" aria-label="Disclosure finding aids">
      <FindingAidPanel title="Contents" initiallyOpen={true}>
        <ContentsLinks activeId={activeId} />
      </FindingAidPanel>
      <FindingAidPanel title="Topical index" initiallyOpen={false}>
        <TopicalIndex />
      </FindingAidPanel>
      <PeridotDisclosureNarration transcript={narrationTranscript} />
    </nav>
  );
}

// Keep marginalia outside the prose flow. Recompute collision offsets when
// the article or marginalia resize, including font loading and zoom changes.
function useMarginaliaLayout(rootRef) {
  React.useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const items = [...root.querySelectorAll('.peridot-ai-theme-heading, .peridot-ai-margin-notes')];
    const firstHeading = root.querySelector('#ai-theme-origins .peridot-ai-theme-heading');
    const firstSpeaker = root.querySelector('#ai-t09-speaker');
    const tail = root.querySelector('.peridot-ai-margin-tail');
    const notes = items.filter(item => item.classList.contains('peridot-ai-margin-notes')).map(item => ({
      item,
      marker: item.parentElement?.querySelector(`#ai-note-ref-${item.dataset.noteId}`),
      paragraph: item.parentElement?.querySelector('p'),
    }));
    let frame = 0;
    const update = () => {
      frame = 0;
      items.forEach(item => item.style.removeProperty('--ai-margin-shift'));
      firstHeading?.style.removeProperty('top');
      notes.forEach(({ item }) => item.style.removeProperty('top'));
      if (tail) tail.style.height = '0px';
      if (!items.length || getComputedStyle(items[0]).position !== 'absolute') return;
      // Align the interview’s opening marginal rule (Section II) with its
      // speaker label. Section I uses the introduction’s own in-flow anchor.
      if (firstHeading && firstSpeaker) {
        const offset = firstSpeaker.getBoundingClientRect().top - firstHeading.getBoundingClientRect().top;
        firstHeading.style.top = `${offset}px`;
      }
      // Use the rendered superscript, not the beginning of its paragraph.
      // Position before sorting so collision avoidance uses the new anchors.
      for (const { item, marker } of notes) {
        if (!marker || !marker.getClientRects().length) continue;
        const offset = marker.getBoundingClientRect().top - item.getBoundingClientRect().top;
        item.style.top = `${offset}px`;
      }
      const ordered = items.map(item => ({ item, rect: item.getBoundingClientRect() }))
        .sort((a, b) => a.rect.top - b.rect.top);
      let bottom = -Infinity;
      for (const { item, rect } of ordered) {
        const shift = Math.max(0, bottom + 18 - rect.top);
        item.style.setProperty('--ai-margin-shift', `${shift}px`);
        bottom = rect.bottom + shift;
      }
      // Marginalia may extend below the last prose line.
      // Reserve only the necessary trailing space, never a gap in the dialogue.
      if (tail) tail.style.height = `${Math.max(0, Math.ceil(bottom + 18 - tail.getBoundingClientRect().top))}px`;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const observer = new ResizeObserver(schedule);
    observer.observe(root);
    if (firstSpeaker) observer.observe(firstSpeaker);
    items.forEach(item => observer.observe(item));
    notes.forEach(({ paragraph }) => { if (paragraph) observer.observe(paragraph); });
    document.fonts?.addEventListener?.('loadingdone', schedule);
    window.addEventListener('resize', schedule);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', schedule);
      document.fonts?.removeEventListener?.('loadingdone', schedule);
      cancelAnimationFrame(frame);
      if (tail) tail.style.removeProperty('height');
      items.forEach(item => item.style.removeProperty('--ai-margin-shift'));
      firstHeading?.style.removeProperty('top');
      notes.forEach(({ item }) => item.style.removeProperty('top'));
    };
  }, [rootRef]);
}

// One opening cascade across the three columns. Measure after marginalia
// layout, animate visible groups only, and never animate a shared ancestor's
// opacity or transform: doing so would couple the separate reading elements.
function useDisclosureEntrance(rootRef, readingRef) {
  React.useLayoutEffect(() => {
    const root = rootRef.current;
    const reading = readingRef.current;
    if (!root || !reading || typeof root.animate !== 'function') return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (preference.matches) return;
    let owner = root.parentElement;
    while (owner && !/(auto|scroll)/.test(getComputedStyle(owner).overflowY)) owner = owner.parentElement;
    const bounds = owner?.getBoundingClientRect();
    const top = Math.max(0, bounds?.top ?? 0);
    const bottom = Math.min(window.innerHeight, bounds?.bottom ?? window.innerHeight);
    const height = Math.max(1, bottom - top);
    const selectors = [
      '.peridot-ai-navigation > .peridot-ai-finding-panel',
      '.peridot-ai-reading-column > header > h1',
      '.peridot-ai-article-date',
      '.peridot-ai-introduction > h2',
      '.peridot-ai-introduction > p',
      '.peridot-ai-theme-heading',
      '.peridot-ai-direct-dialogue article > h3:not(.peridot-ai-theme-heading)',
      '.peridot-ai-direct-dialogue article > p',
      '.peridot-ai-direct-dialogue article > h4',
      '.peridot-ai-annotated-paragraph > p',
      '.peridot-ai-margin-notes',
      '.peridot-ai-dialogue-divider',
      '.peridot-ai-direct-dialogue article > ul',
      '.peridot-ai-direct-dialogue article > ol',
      '.peridot-ai-direct-dialogue article > div:has(> table)',
      '.peridot-ai-page-jumps',
    ];
    const groups = [...root.querySelectorAll(selectors.join(','))]
      .map(element => ({ element, rect: element.getBoundingClientRect() }))
      .filter(({ rect }) => rect.width > 0 && rect.height > 0 && rect.bottom > top && rect.top < bottom)
      .sort((a, b) => a.rect.top - b.rect.top);
    const animations = [];
    const animate = (element, frames, delay, duration = 1050) => {
      animations.push(element.animate(frames, {
        delay, duration, easing: 'cubic-bezier(.19, 1, .22, 1)', fill: 'backwards',
      }));
    };
    // Reveal the reading paper independently of its contents.
    if (reading.getBoundingClientRect().bottom > top && reading.getBoundingClientRect().top < bottom) {
      animate(reading, [{ backgroundColor: 'transparent' }, { backgroundColor: getComputedStyle(reading).backgroundColor }], 0, 650);
    }
    for (const { element, rect } of groups) {
      const delay = 80 + Math.round(Math.max(0, Math.min(1, (rect.top - top) / height)) * 1550);
      // Gentle lift on independent prose/title/divider groups only. Never
      // translate annotated prose, rail panels or positioned marginalia.
      const lift = element.matches('header > h1, article > h3:not(.peridot-ai-theme-heading), article > p, article > h4, .peridot-ai-dialogue-divider');
      animate(element, lift
        ? [{ opacity: 0, transform: 'translateY(7px)' }, { opacity: 1, transform: 'translateY(0)' }]
        : [{ opacity: 0 }, { opacity: 1 }], delay);
    }
    // Any deliberate interaction ends the decorative entrance before the
    // player, navigation or selection code measures or moves the article.
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'focusin'];
    const finish = () => {
      animations.forEach(animation => animation.cancel());
      events.forEach(type => root.removeEventListener(type, finish, true));
      preference.removeEventListener?.('change', finish);
    };
    events.forEach(type => root.addEventListener(type, finish, true));
    preference.addEventListener?.('change', finish);
    return finish;
  }, [rootRef, readingRef]);
}

export function PeridotAIDisclosure() {
  const readingRef = React.useRef(null);
  const entranceRef = React.useRef(null);
  useMarginaliaLayout(readingRef);
  useDisclosureEntrance(entranceRef, readingRef);
  return (
    <div ref={entranceRef} className="peridot-ai-layout-container">
      <div className="peridot-ai-page-jumps" role="group" aria-label="Disclosure page navigation">
        <button type="button" onClick={() => jumpTo('ai-page-top', 'start')} aria-label="Go to top of disclosure" title="Go to top">↑</button>
        <button type="button" onClick={() => jumpTo('ai-page-bottom', 'end')} aria-label="Go to bottom of disclosure" title="Go to bottom">↓</button>
      </div>
      <div className="peridot-ai-layout">
        <DisclosureNavigation />
        <div ref={readingRef} className="peridot-about-reading-column peridot-ai-reading-column" style={styles.page} onAnimationEnd={event => {
          if (event.animationName === 'peridot-ai-passage-glow' || event.animationName === 'peridot-ai-passage-glow-reduced') {
            event.target.classList.remove('peridot-ai-passage-highlight');
          }
        }}>
      <header id="ai-page-top" tabIndex={-1} className="peridot-about-page-heading" style={styles.header}>
        <h1>How AI was used in Peridot</h1>
        <p className="peridot-ai-article-date">November 28, 2026 · Approximately 70 min read</p>
      </header>

      <div id="ai-introduction" tabIndex={-1} role="region" aria-labelledby="ai-introduction-heading"
        className="peridot-ai-introduction" style={{ margin: '1.5rem 0 2rem', scrollMarginTop: '.75rem' }}>
        {/* The introduction retains its single in-flow heading. The desktop
            marginal label shares the section numbering without a second target. */}
        <ThemeHeading theme={DISCLOSURE_CONTENTS[0]} marginalOnly />
        <h2 id="ai-introduction-heading" style={styles.headingParagraph}>Introduction</h2>
        {DISCLOSURE_INTRODUCTION.map((text, index) => (
          <p key={index} id={`ai-introduction-${index}`} tabIndex={-1} style={styles.paragraph}>{text}</p>
        ))}
      </div>
      <Divider />

      <section aria-label="A reflective dialogue" className="peridot-ai-direct-dialogue">
        <TranscriptPart />
      </section>

      <div className="peridot-ai-margin-tail" aria-hidden="true" />
      <div id="ai-page-bottom" tabIndex={-1} className="peridot-ai-page-end" aria-label="End of disclosure" />
        </div>
      </div>
    </div>
  );
}
