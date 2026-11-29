import React from 'react';
import { buildDisclosureNarration, createDisclosureNarrator, narrationVoices, DISCLOSURE_RATE } from './peridotDisclosureNarration.mjs';

import "./PeridotDisclosureNarration.css";
import { createReadingMotion, createReadingRhythm } from "./peridotDisclosureReadingMotion.mjs";
import { measureReadingLines, readingLineAt, readingLineRanges } from "./peridotDisclosureReadingLine.mjs";

// Playback stays mounted independently of the reader preferences disclosure.
export default function PeridotDisclosureNarration({ transcript }) {
  const supported = typeof window !== 'undefined' && !!window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function';
  const narrator = React.useRef(null);
  const [openPanel, setOpenPanel] = React.useState(null);
  const panelId = React.useId();
  const player = React.useRef(null);
  const trigger = React.useRef(null);
  // Only one contextual panel is open. Escape returns focus to its trigger.
  React.useEffect(() => {
    if (!openPanel) return;
    const outside = e => { if (!player.current?.contains(e.target)) setOpenPanel(null); };
    const escape = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpenPanel(null); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape, true);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape, true); };
  }, [openPanel]);
  const togglePanel = (name, event) => { trigger.current = event.currentTarget; setOpenPanel(old => old === name ? null : name); };
  const [state, setState] = React.useState({ status: 'idle', index: 0, total: 0, error: '' });
  const [highlight, setHighlight] = React.useState(true);
  const [follow, setFollow] = React.useState(true);
  const [readNotes, setReadNotes] = React.useState(false);
  const [selecting, setSelecting] = React.useState(false);
  const selectButton = React.useRef(null);
  const playButton = React.useRef(null);
  const pauseButton = React.useRef(null);
  const transportFocus = React.useRef(null);
  const [selectionAnnouncement, setSelectionAnnouncement] = React.useState('');
  const resumeSelection = React.useRef(false);
  // Cache rendered line geometry per passage; word events only select a line.
  const passageId = !selecting && !state.previewing && ['playing', 'paused'].includes(state.status) ? state.passageId : null;
  const motion = React.useRef(null);
  const rhythm = React.useRef(null);
  if (!rhythm.current) rhythm.current = createReadingRhythm();
  const forceFollow = React.useRef(false);
  const [seekRevision, setSeekRevision] = React.useState(0);
  const previousGeometry = React.useRef(null);
  const cueUpdates = React.useRef(new Set());
  const [geometry, setGeometry] = React.useState(null);
  React.useLayoutEffect(() => {
    if (!passageId || (!highlight && !follow)) { setGeometry(null); return; }
    const target = document.getElementById(passageId);
    const layout = player.current?.closest('.peridot-ai-layout');
    const owner = layout?.closest('.peridot-about-content');
    if (!target || !layout?.contains(target) || !owner) { setGeometry(null); return; }
    const measure = () => setGeometry({ id: passageId, target, owner, lines: measureReadingLines(target) });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(target); observer.observe(owner);
    document.fonts?.addEventListener?.('loadingdone', measure);
    window.addEventListener('resize', measure);
    return () => { observer.disconnect(); document.fonts?.removeEventListener?.('loadingdone', measure); window.removeEventListener('resize', measure); };
  }, [passageId, highlight, follow]);
  const currentGeometry = geometry?.id === passageId ? geometry : null;
  const line = currentGeometry && state.boundaryAvailable !== false ? readingLineAt(currentGeometry.lines, state.passageOffset ?? 0) : null;
  // Fixed, pointer-transparent cue: no source markup, wrapping or marginalia
  // changes. Reposition on scroll and clip to the reading viewport.
  React.useLayoutEffect(() => {
    if (!highlight || !currentGeometry) return;
    const { target, owner } = currentGeometry;
    if (!line) {
      target.classList.add('peridot-ai-narration-current');
      return () => target.classList.remove('peridot-ai-narration-current');
    }
    const cue = document.createElement('div');
    cue.className = 'peridot-ai-narration-line-cue';
    cue.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cue);
    // Custom Highlight colors the actual glyphs, not a duplicate text layer.
    const registry = window.CSS?.highlights;
    if (registry && typeof window.Highlight === 'function') {
      const ranges = readingLineRanges(target, line);
      registry.set('peridot-narration-text', new window.Highlight(...ranges));
    }
    const update = () => {
      const base = target.getBoundingClientRect(), bounds = owner.getBoundingClientRect();
      const top = base.top + line.top - 2, bottom = base.top + line.bottom + 2;
      const left = base.left + line.left - 3, right = base.left + line.right + 3;
      const clipTop = Math.max(top, bounds.top + owner.clientTop, 0);
      const clipBottom = Math.min(bottom, bounds.top + owner.clientTop + owner.clientHeight, window.innerHeight);
      const clipLeft = Math.max(left, bounds.left + owner.clientLeft, 0);
      const clipRight = Math.min(right, bounds.left + owner.clientLeft + owner.clientWidth, window.innerWidth);
      Object.assign(cue.style, { top: `${clipTop}px`, left: `${clipLeft}px`, width: `${Math.max(0,clipRight-clipLeft)}px`, height: `${Math.max(0,clipBottom-clipTop)}px` });
    };
    update();
    cueUpdates.current.add(update);
    window.addEventListener('scroll', update, true);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frame = requestAnimationFrame(() => cue.classList.add('visible'));
    return () => {
      cancelAnimationFrame(frame);
      registry?.delete('peridot-narration-text');
      cue.classList.remove('visible');
      const remove = () => { cueUpdates.current.delete(update); window.removeEventListener('scroll', update, true); cue.remove(); };
      if (reduced) remove(); else setTimeout(remove, 180);
    };
  }, [highlight, currentGeometry, line]);
  // Controller lifetime follows the scroll owner, not individual line changes.
  // Each line updates its destination without interrupting an in-flight frame.
  const scrollOwner = passageId ? geometry?.owner ?? null : null;
  React.useLayoutEffect(() => {
    if (!follow || !scrollOwner) return;
    const controller = createReadingMotion({
      requestFrame: callback => requestAnimationFrame(callback),
      cancelFrame: id => cancelAnimationFrame(id),
      read: () => scrollOwner.scrollTop,
      write: top => scrollOwner.scrollTo({ top, behavior: 'instant' }),
      onFrame: () => cueUpdates.current.forEach(update => update()),
    });
    motion.current = controller;
    rhythm.current.reset();
    previousGeometry.current = null;
    return () => { controller.stop(); motion.current = null; };
  }, [follow, scrollOwner]);
  React.useLayoutEffect(() => {
    if (!follow || !currentGeometry || !motion.current) return;
    const {target, owner} = currentGeometry;
    const old = previousGeometry.current;
    const reflow = old?.id === currentGeometry.id && old !== currentGeometry;
    previousGeometry.current = currentGeometry;
    const force = forceFollow.current || reflow;
    forceFollow.current = false;
    if (!rhythm.current.advance(currentGeometry.id, line?.start ?? -1, force)) return;
    const bounds = owner.getBoundingClientRect(), rect = target.getBoundingClientRect();
    const readingLine = !line && rect.height > owner.clientHeight * 2 / 3 ? 12 : owner.clientHeight / 3;
    const delta = rect.top + (line?.top ?? 0) - bounds.top - owner.clientTop - readingLine;
    const destination = Math.max(0, Math.min(owner.scrollHeight - owner.clientHeight, owner.scrollTop + delta));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    motion.current.retarget(destination, reduced);
  }, [follow, currentGeometry, line, seekRevision]);
  const [seekDraft, setSeekDraft] = React.useState(null);
  const dragging = React.useRef(false);
  const [voices, setVoices] = React.useState([]);
  const [choice, setChoice] = React.useState('');
  const [distinct, setDistinct] = React.useState(false);
  const [priceChoice, setPriceChoice] = React.useState('');
  const [gptChoice, setGptChoice] = React.useState('');
  const [rate, setRate] = React.useState(DISCLOSURE_RATE.normal);
  const [volume, setVolume] = React.useState(1);
  const previousVolume = React.useRef(1);
  React.useEffect(() => {
    if (!supported) return;
    const synthesis = window.speechSynthesis;
    const engine = createDisclosureNarrator({ synthesis, Utterance: window.SpeechSynthesisUtterance, passages: buildDisclosureNarration(transcript, true), onChange: setState });
    narrator.current = engine;
    const refresh = () => setVoices(narrationVoices(synthesis));
    refresh(); synthesis.addEventListener('voiceschanged', refresh);
    return () => { synthesis.removeEventListener('voiceschanged', refresh); engine.dispose(); narrator.current = null; };
  }, [supported, transcript]);
  React.useEffect(() => { narrator.current?.setReadNotes(readNotes); }, [readNotes, supported, transcript]);
  const key = v => v.voiceURI || v.name || v.lang;
  const selected = voices.find(v => key(v) === choice) || voices[0];
  const gptVoice = voices.find(v => key(v) === gptChoice) || voices[0];
  const priceVoice = voices.find(v => key(v) === priceChoice) || voices.find(v => /Microsoft Zira/i.test(v.name)) || voices.find(v => v !== gptVoice) || voices[0];
  const configure = (nextRate, nextVolume, nextVoice, overrides = {}) => narrator.current?.configure({ rate: nextRate, volume: nextVolume, voice: nextVoice || null, distinct, priceVoice: priceVoice || null, chatGPTVoice: gptVoice || null, ...overrides });
  const voiceOptions = () => <>{!voices.length && <option value="">Browser default</option>}{voices.map(v => <option key={key(v)} value={key(v)}>{v.name || v.lang} ({v.localService ? 'local' : 'online'})</option>)}</>;
  const preview = speaker => { configure(rate, volume, selected); narrator.current?.preview(speaker); };
  const changeRate = value => { setRate(value); configure(value, volume, selected); };
  const changeVolume = value => { setVolume(value); if (value > 0) previousVolume.current = value; configure(rate, value, selected); };
  const playing = state.status === 'playing';
  // A focused transport button becomes disabled on the corresponding transition.
  // Move focus only for an explicit user command, never for background speech events.
  React.useLayoutEffect(() => {
    const pending = transportFocus.current;
    if (!pending || pending.playing !== playing) return;
    transportFocus.current = null;
    if (document.activeElement === pending.source || document.activeElement === document.body) {
      (playing ? pauseButton : playButton).current?.focus({ preventScroll: true });
    }
  }, [playing]);
  const transport = (event, nextPlaying, command) => {
    if (document.activeElement === event.currentTarget) transportFocus.current = { source: event.currentTarget, playing: nextPlaying };
    command();
  };
  const progress = seekDraft ?? state.progress ?? 0;
  const seek = value => { forceFollow.current = true; setSeekRevision(n => n + 1); dragging.current = false; setSeekDraft(null); narrator.current?.seek(value); };
  // Explicit targeting mode owns pointer and keyboard interaction only while active.
  const cancelSelection = React.useCallback(() => {
    setSelecting(false);
    setSelectionAnnouncement('');
    if (resumeSelection.current) narrator.current?.play();
    resumeSelection.current = false;
    selectButton.current?.focus({preventScroll:true});
  }, []);
  const startSelection = () => {
    if (selecting) { cancelSelection(); return; }
    resumeSelection.current = playing;
    if (playing) narrator.current?.pause();
    setOpenPanel(null); setSelectionAnnouncement(''); setSelecting(true);
    selectButton.current?.focus({preventScroll:true});
  };
  React.useEffect(() => {
    if (!selecting) return;
    const column = player.current?.closest('.peridot-ai-layout')?.querySelector('.peridot-ai-reading-column');
    if (!column) return;
    const owner = column.closest('.peridot-about-content');
    const targets = buildDisclosureNarration(transcript, readNotes).map(p => document.getElementById(p.id)).filter(el => el && column.contains(el));
    const valid = new Set(targets);
    const passageText = new Map(buildDisclosureNarration(transcript, readNotes).map(p => [p.id, p.text]));
    let current = null, cachedTarget = null, lines = [];
    const cue = document.createElement('div');
    cue.className = 'peridot-ai-narration-selection-cue';
    cue.setAttribute('aria-hidden','true'); document.body.appendChild(cue);
    column.classList.add('peridot-ai-narration-selecting');
    const measure = target => {
      if (cachedTarget !== target) { cachedTarget = target; lines = measureReadingLines(target); }
      return lines;
    };
    const draw = () => {
      if (!current) { cue.style.display = 'none'; return; }
      const r = current.target.getBoundingClientRect(), l = current.line;
      const bounds = owner?.getBoundingClientRect();
      const top = Math.max(r.top+l.top-2,bounds?.top ?? 0,0);
      const bottom = Math.min(r.top+l.bottom+2,bounds?.bottom ?? window.innerHeight,window.innerHeight);
      Object.assign(cue.style,{display:bottom>top?'block':'none',top:`${top}px`,left:`${r.left+l.left-3}px`,width:`${l.right-l.left+6}px`,height:`${Math.max(0,bottom-top)}px`});
    };
    const point = e => {
      const target = e.target.closest?.('[id]');
      // Nested note markers and links retain their ordinary interactions.
      if (!valid.has(target) || e.target.closest('a,button,.peridot-ai-note-marker')) { current=null; draw(); return; }
      const r=target.getBoundingClientRect(), y=e.clientY-r.top, x=e.clientX-r.left;
      const line=measure(target).find(l=>y>=l.top-2 && y<=l.bottom+2 && x>=l.left-5 && x<=l.right+5);
      current=line?{target,line}:null; draw();
    };
    const choose = () => {
      if (!current || !narrator.current?.seekPassage(current.target.id,current.line.start)) return;
      resumeSelection.current=false; forceFollow.current=true; setSeekRevision(n=>n+1);
      setSelecting(false); setSelectionAnnouncement(''); narrator.current.play(); selectButton.current?.focus({preventScroll:true});
    };
    const click = e => { point(e); if (current) { e.preventDefault(); e.stopPropagation(); choose(); } };
    const leave = () => { current=null; setSelectionAnnouncement(''); draw(); };
    const keydown = e => {
      if (e.key==='Escape') { e.preventDefault(); e.stopPropagation(); cancelSelection(); return; }
      if (e.target !== selectButton.current) return;
      if (e.key==='Enter' && current) { e.preventDefault(); choose(); return; }
      if (!['ArrowDown','ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      const dir=e.key==='ArrowDown'?1:-1;
      let target=current?.target ?? targets.find(t=>t.getBoundingClientRect().bottom>(owner?.getBoundingClientRect().top ?? 0)) ?? targets[0];
      if (!target) return;
      let list=measure(target), i=current?list.indexOf(current.line)+dir:0;
      if (i<0 || i>=list.length) { target=targets[targets.indexOf(target)+dir]; if(!target)return; list=measure(target); i=dir>0?0:list.length-1; }
      if (!list[i]) return;
      current={target,line:list[i]};
      setSelectionAnnouncement((passageText.get(target.id) ?? '').slice(list[i].start, list[i].end).trim());
      const r=target.getBoundingClientRect(), b=owner?.getBoundingClientRect();
      if(owner && b && (r.top+list[i].top<b.top || r.top+list[i].bottom>b.bottom)) owner.scrollTop+=r.top+list[i].top-b.top-owner.clientHeight/3;
      draw();
    };
    const reflow=()=>{cachedTarget=null;current=null;setSelectionAnnouncement('');draw();};
    column.addEventListener('pointermove',point); column.addEventListener('pointerleave',leave); column.addEventListener('click',click,true);
    document.addEventListener('keydown',keydown,true); window.addEventListener('scroll',draw,true); window.addEventListener('resize',reflow);
    return ()=>{column.classList.remove('peridot-ai-narration-selecting');cue.remove();column.removeEventListener('pointermove',point);column.removeEventListener('pointerleave',leave);column.removeEventListener('click',click,true);document.removeEventListener('keydown',keydown,true);window.removeEventListener('scroll',draw,true);window.removeEventListener('resize',reflow);};
  }, [selecting, transcript, cancelSelection, readNotes]);
  // Prefer a below-player offset; flip only if the viewport cannot fit it.
  React.useLayoutEffect(() => {
    if (!openPanel) return;
    const position = () => {
      const box = player.current;
      const panel = document.getElementById(`${panelId}-${openPanel}`);
      if (!box || !panel) return;
      const rect = box.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - 12;
      const above = rect.top - 12;
      panel.dataset.above = String(below < panel.scrollHeight + 8 && above > below);
      const available = panel.dataset.above === 'true' ? above : below;
      panel.style.maxHeight = `${Math.max(0, Math.min(window.innerHeight * .4, available))}px`;
      panel.style.left = `${-Math.min(12, Math.max(0, rect.left - 8))}px`;
    };
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => { window.removeEventListener('resize', position); window.removeEventListener('scroll', position, true); };
  }, [openPanel, panelId, distinct]);
  const message = state.error ? `Narration interrupted: ${state.error}.` : state.previewing ? 'Previewing voice.' : state.status === 'complete' ? 'Article complete.' : state.status === 'paused' ? 'Paused.' : playing ? 'Narrating article.' : '';
  const paused = state.status === 'paused';
  const panelProps = name => ({ disabled: selecting, 'aria-expanded': openPanel === name, 'aria-controls': `${panelId}-${name}`, onClick: event => togglePanel(name, event) });
  return (
    <section ref={player} className="peridot-ai-finding-panel peridot-ai-narration" data-expanded="false" aria-label="Article narration">
      <h2 className="peridot-ai-finding-heading peridot-ai-narration-heading">Listen to this article</h2>
      {supported ? <>
        <div className="peridot-ai-narration-transport">
          <button ref={playButton} className={`peridot-ai-narration-icon${playing ? ' primary' : ''}`} type="button" aria-label="Play or resume" title="Play or resume" disabled={playing || selecting} onClick={event => transport(event, true, () => {configure(rate, volume, selected); narrator.current?.play();})}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor"><path d="M8 4.5 20 12 8 19.5Z"/></svg>
          </button>
          <button ref={pauseButton} className={`peridot-ai-narration-icon${paused ? ' primary' : ''}`} type="button" aria-label="Pause" title="Pause" disabled={!playing || selecting} onClick={event => transport(event, false, () => narrator.current?.pause())}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>
          </button>
          <button className="peridot-ai-narration-icon" type="button" aria-label="Stop" title="Stop" disabled={selecting || (state.status === 'idle' && !state.previewing)} onClick={event => { if (playing) transport(event, false, () => narrator.current?.stop()); else { const focused = document.activeElement === event.currentTarget; narrator.current?.stop(); if (focused) playButton.current?.focus({preventScroll:true}); } }}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="6" y="6" width="12" height="12" rx="1"/></svg></button>
          <button className="peridot-ai-narration-rate" type="button" aria-label={`Reading speed ${rate} times`} title="Change reading speed relative to Peridot’s default narration rate" {...panelProps('speed')}>{rate}× <span aria-hidden="true">▾</span></button>
        </div>
        {/* Pointer movement previews a location; release commits one seek. Keyboard changes commit immediately. */}
        <div className="peridot-ai-narration-progress">
          <input type="range" disabled={selecting} min="0" max="100" step="0.1" value={progress} aria-label="Seek through article" aria-valuetext={`${Math.round(progress)} percent of article text`}
            onPointerDown={e => { dragging.current = true; setSeekDraft(Number(e.currentTarget.value)); e.currentTarget.setPointerCapture?.(e.pointerId); }}
            onChange={e => { const value = Number(e.target.value); if (dragging.current) setSeekDraft(value); else seek(value); }}
            onPointerUp={e => { if (dragging.current) seek(Number(e.currentTarget.value)); }}
            onPointerCancel={() => { dragging.current = false; setSeekDraft(null); }}
            onLostPointerCapture={() => { dragging.current = false; setSeekDraft(null); }}/>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="peridot-ai-narration-tools">
          <button type="button" {...panelProps('voice')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M3 10v4M7 6v12M12 3v18M17 7v10M21 10v4"/></svg><span>Voice</span></button>
          <button type="button" {...panelProps('volume')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/>{volume ? <><path d="M16 8a6 6 0 0 1 0 8"/><path d="M19 5a10 10 0 0 1 0 14"/></> : <path d="m16 9 6 6m0-6-6 6"/>}</svg><span>Volume</span></button>
          <button type="button" {...panelProps('settings')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d="m9 3-1 3-3 1-2 4 2 2v4l4 2 3-1 3 1 4-2v-4l2-2-2-4-3-1-1-3z"/><circle cx="12" cy="12" r="3"/></svg><span>Settings</span></button>
        </div>
        <button ref={selectButton} type="button" className="peridot-ai-narration-select" disabled={state.previewing} aria-pressed={selecting} onClick={startSelection}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m5 3 14 10-7 1-3 7z"/></svg>
          {selecting ? 'Cancel selection' : 'Listen from…'}
        </button>
        {selecting && <p className="peridot-ai-narration-description" role="status">Select a line, or use Up/Down and Enter. Escape cancels.</p>}
        <p className="peridot-ai-narration-sr-only" role="status" aria-atomic="true">{selectionAnnouncement}</p>
        <p className={state.error ? 'peridot-ai-narration-error' : 'peridot-ai-narration-sr-only'} role="status">{message}</p>
        <div id={`${panelId}-speed`} className="peridot-ai-narration-popover" hidden={openPanel !== 'speed'}>
          <label>Reading speed: {rate}×{rate === DISCLOSURE_RATE.normal ? " (Normal)" : ""}
            <input type="range" min={DISCLOSURE_RATE.min} max={DISCLOSURE_RATE.max} step={DISCLOSURE_RATE.step} value={rate} onChange={e => setRate(Number(e.target.value))} onPointerUp={e => changeRate(Number(e.currentTarget.value))} onKeyUp={e => changeRate(Number(e.currentTarget.value))} onBlur={e => changeRate(Number(e.currentTarget.value))}/>
          </label>
          <button className="peridot-ai-narration-secondary" type="button" onClick={() => changeRate(DISCLOSURE_RATE.normal)}>Reset to 1×</button>
        </div>
        <div id={`${panelId}-voice`} className="peridot-ai-narration-popover" hidden={openPanel !== 'voice'}>
          <label>Narration mode
            <select value={distinct ? 'distinct' : 'single'} onChange={e => { const value = e.target.value === 'distinct'; setDistinct(value); configure(rate, volume, selected, {distinct: value}); }}>
              <option value="single">Single voice</option>
              <option value="distinct" disabled={voices.length < 2}>Distinct speaker voices</option>
            </select>
          </label>
          {distinct ? <>
            <label>Price
              <select value={priceVoice ? key(priceVoice) : ''} onChange={e => {setPriceChoice(e.target.value); configure(rate, volume, selected, {priceVoice: voices.find(v => key(v) === e.target.value) || null});}}>{voiceOptions()}</select>
            </label>
            <button className="peridot-ai-narration-secondary" type="button" disabled={playing || state.previewing} onClick={() => preview('Price')}>Preview Price voice</button>
            <label>ChatGPT
              <select value={gptVoice ? key(gptVoice) : ''} onChange={e => {setGptChoice(e.target.value); configure(rate, volume, selected, {chatGPTVoice: voices.find(v => key(v) === e.target.value) || null});}}>{voiceOptions()}</select>
            </label>
            <button className="peridot-ai-narration-secondary" type="button" disabled={playing || state.previewing} onClick={() => preview('ChatGPT')}>Preview ChatGPT voice</button>
          </> : <>
            <label>Voice
              <select value={selected ? key(selected) : ''} onChange={e => {setChoice(e.target.value); configure(rate, volume, voices.find(v => key(v) === e.target.value));}}>{voiceOptions()}</select>
            </label>
            <button className="peridot-ai-narration-secondary" type="button" disabled={playing || state.previewing} onClick={() => preview()}>Preview voice</button>
          </>}
          {voices.length < 2 && <p className="peridot-ai-narration-description">Distinct voices require two available voices.</p>}
          <p className="peridot-ai-narration-description">Device-generated narration of the written dialogue. Your browser may use an online voice service.</p>
        </div>
        <div id={`${panelId}-volume`} className="peridot-ai-narration-popover" hidden={openPanel !== 'volume'}>
          <label>Volume: {Math.round(volume*100)}%
            <input type="range" min="0" max="1" step="0.05" value={volume} onChange={e => setVolume(Number(e.target.value))} onPointerUp={e => changeVolume(Number(e.currentTarget.value))} onKeyUp={e => changeVolume(Number(e.currentTarget.value))} onBlur={e => changeVolume(Number(e.currentTarget.value))}/>
          </label>
          <button className="peridot-ai-narration-secondary" type="button" onClick={() => changeVolume(volume ? 0 : previousVolume.current)}>{volume ? 'Mute' : 'Unmute'}</button>
        </div>
        <div id={`${panelId}-settings`} className="peridot-ai-narration-popover" hidden={openPanel !== 'settings'}>
          <strong>Listening preferences</strong>
          <label className="peridot-ai-narration-check"><input type="checkbox" checked={highlight} onChange={e => setHighlight(e.target.checked)}/> Highlight current reading line</label>
          <label className="peridot-ai-narration-check"><input type="checkbox" checked={follow} onChange={e => setFollow(e.target.checked)}/> Automatically follow narration</label>
          <label className="peridot-ai-narration-check"><input type="checkbox" checked={readNotes} onChange={e => {setReadNotes(e.target.checked); narrator.current?.setReadNotes(e.target.checked);}}/> Read marginal notes</label>
        </div>
      </> : <p className="peridot-ai-narration-error" role="status">Narration is not available in this browser.</p>}
    </section>
  );
}
