// Narration is a projection of the approved text, never a replacement for it.
// Keep stable source coordinates for later passage navigation and highlighting.
const plain = runs => runs.map(run => run.text ?? '').join('');
export function buildDisclosureNarration(transcript, includeNotes = false) {
  const passages = [];
  const add = (text, id, speaker) => {
    if (text.trim()) passages.push({ text, id, speaker });
  };
  const seenNotes = new Set();
  const addNotes = runs => {
    if (!includeNotes) return;
    for (const {note} of runs) {
      if (!note || seenNotes.has(note) || !transcript.notes?.[note]) continue;
      seenNotes.add(note);
      const body = transcript.notes[note];
      const id = `ai-margin-note-${note}`;
      passages.push({text: `Marginal note ${note}.`, id: `${id}-intro`, optionalNote: true});
      passages.push({text: typeof body === 'string' ? body : plain(body), id, optionalNote: true});
      passages.push({text: 'Returning to dialogue.', id: `${id}-return`, optionalNote: true});
    }
  };
  // Front matter is authored separately from the original interview. Its
  // passages use Price's voice and stable DOM IDs without inserting a turn.
  (transcript.introduction ?? []).forEach((text, index) => {
    add(text, `ai-introduction-${index}`, 'Price');
  });
  for (const turn of transcript.turns) {
    add(`${turn.speaker}.`, `ai-${turn.id}-speaker`, turn.speaker);
    turn.blocks.forEach((block, index) => {
      const id = `ai-passage-${turn.id}-${index}`;
      if (block.type === 'table') {
        block.rows.forEach((row, r) => {
          row.forEach((cell, c) => cell.forEach((p, k) => {
            add(plain(p.runs), `${id}-row-${r}-${c}-${k}`, turn.speaker);
            addNotes(p.runs);
          }));
        });
      } else {
        add(plain(block.runs), id, turn.speaker);
        addNotes(block.runs);
      }
    });
  }
  return passages;
}

// Bound utterance length to reduce long-utterance failures in native engines.
// Prefer punctuation and whitespace; never drop or rewrite source characters.
export function chunkNarration(text, limit = 220) {
  const chunks = [];
  while (text.length > limit) {
    const head = text.slice(0, limit);
    const sentence = [...head.matchAll(/[.!?;:]\s+/g)].pop();
    const space = [...head.matchAll(/\s+/g)].pop();
    const match = sentence && sentence.index >= limit / 3 ? sentence : space;
    const end = match ? match.index + match[0].length : limit;
    chunks.push(text.slice(0, end));
    text = text.slice(end);
  }
  if (text) chunks.push(text);
  return chunks;
}

// Prefer Mark when available; retain portable fallback voices on other devices.
// Exclude the Google US English voice that failed in local browser testing.
export function narrationVoices(synthesis) {
  const voices = synthesis.getVoices().filter(v => /^en(?:-|$)/i.test(v.lang) && !/^Google US English$/i.test(v.name || ''));
  const score = v => (/^Microsoft Mark(?:\b|$)/i.test(v.name || '') ? 100 : 0) + (v.localService ? 8 : 0) + (/natural|neural|enhanced|premium/i.test(v.name) ? 4 : 0) + (v.default ? 2 : 0);
  const seen = new Set();
  return voices.sort((a,b) => score(b)-score(a)).filter(v => {
    const key = v.voiceURI || v.name || v.lang;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  }).slice(0,3);
}

// One owner of the browser's speech queue. Invalidate callbacks before cancel
// so late events cannot restart playback after stopping or leaving the page.
// Reader-facing speeds are relative to Peridot’s default (native rate 2).
// Preserve the previous native range of 0.25–8 for playback and previews.
export const DISCLOSURE_RATE = Object.freeze({ min: .125, max: 4, step: .125, normal: 1 });
const nativeRate = rate => rate * 2;
export function createDisclosureNarrator({ synthesis, Utterance, passages, onChange }) {
  const allChunks = passages.flatMap(p => {
    let passageOffset = 0;
    return chunkNarration(p.text).map(text => {
      const chunk = { ...p, text, passageOffset };
      passageOffset += text.length;
      return chunk;
    });
  });
  let queue, starts, length;
  let readNotes = false;
  function rebuild() {
    queue = allChunks.filter(c => readNotes || !c.optionalNote);
    starts = [0];
    for (const chunk of queue) starts.push(starts.at(-1) + chunk.text.length);
    length = starts.at(-1);
  }
  rebuild();
  let index = 0;
  let status = 'idle';
  let generation = 0;
  let active = null;
  let disposed = false;
  // A native pause can outlive the utterance if its end event was already
  // queued. Track ownership independently of the active utterance reference.
  let ownsPause = false;
  const releasePause = () => {
    if (ownsPause || synthesis.paused) {
      ownsPause = false;
      synthesis.resume();
    }
  };
  let voice = null;
  let priceVoice = null, chatGPTVoice = null, distinct = false;
  const voiceFor = speaker => (distinct ? (speaker === 'Price' ? priceVoice : speaker === 'ChatGPT' ? chatGPTVoice : null) : null) || voice;
  let rate = DISCLOSURE_RATE.normal, volume = 1, offset = 0;
  let boundaryAvailable = null;
  let lastSpokenVoice = null;
  let previewing = false;
  let previewReturn = 'idle';
  const publish = (error = '') => onChange({ status, index, passageId: queue[index]?.id ?? null, passageOffset: queue[index] ? queue[index].passageOffset + offset : null, boundaryAvailable, total: queue.length, progress: length ? 100 * (starts[index] + offset) / length : 0, error, previewing });
  const invalidate = () => {
    generation++;
    active = null;
    synthesis.cancel();
    releasePause();
  };
  function speak() {
    if (disposed || status !== 'playing') return;
    if (index >= queue.length) {
      status = 'complete';
      active = null;
      releasePause();
      publish();
      return;
    }
    releasePause();
    const token = ++generation;
    const current = new Utterance(queue[index].text.slice(offset));
    active = current; // Retain a strong reference until the utterance ends.
    current.lang = 'en-US';
    current.rate = nativeRate(rate); current.volume = volume;
    const startOffset = offset;
    let advanced = false;
    current.onboundary = event => {
      if (active === current && token === generation && Number.isInteger(event.charIndex) && event.charIndex >= 0) {
        if (event.charIndex > 0) { advanced = true; boundaryAvailable = true; }
        offset = Math.max(offset, Math.min(queue[index].text.length - 1, startOffset + event.charIndex));
        publish();
      }
    };
    const chosen = voiceFor(queue[index].speaker);
    if (chosen !== lastSpokenVoice) boundaryAvailable = null;
    lastSpokenVoice = chosen;
    if (chosen) current.voice = chosen;
    current.onend = () => {
      if (disposed || token !== generation || active !== current) return;
      active = null;
      if (!advanced && current.text.length > 40) boundaryAvailable = false;
      index++; offset = 0;
      if (index >= queue.length) {
        status = 'complete';
        releasePause();
        publish();
      } else if (status === 'playing') speak(); else publish();
    };
    current.onerror = event => {
      if (disposed || token !== generation || active !== current) return;
      active = null;
      status = 'error';
      publish(event.error || 'Speech playback failed');
    };
    publish();
    try { synthesis.speak(current); }
    catch (error) {
      if (disposed || token !== generation || active !== current) return;
      active = null;
      status = 'error';
      publish(error.message || 'Speech playback failed');
    }
  }
  return {
    setReadNotes(enabled) {
      if (disposed || readNotes === Boolean(enabled)) return;
      const current = queue[index];
      const previousIndex = allChunks.indexOf(current);
      const keepOffset = offset;
      readNotes = Boolean(enabled);
      rebuild();
      if (status === 'complete') { index = queue.length; offset = 0; publish(); return; }
      if (status === 'idle') { index = 0; offset = 0; publish(); return; }
      const retained = queue.indexOf(current);
      if (retained >= 0) { index = retained; offset = keepOffset; publish(); return; }
      // Disabling notes during one skips its remaining editorial material,
      // retaining the transport state and returning to the next dialogue chunk.
      if (active) invalidate();
      if (previewing) { previewing = false; status = previewReturn; }
      index = queue.findIndex(c => allChunks.indexOf(c) > previousIndex);
      offset = 0;
      if (index < 0) { index = queue.length; status = 'complete'; if (ownsPause) releasePause(); publish(); }
      else if (status === 'playing') speak(); else publish();
    },
    configure({ voice: nextVoice = voice, rate: nextRate = rate, volume: nextVolume = volume, distinct: nextDistinct = distinct, priceVoice: nextPrice = priceVoice, chatGPTVoice: nextGPT = chatGPTVoice } = {}) {
      if (disposed) return;
      const previousVoice = voiceFor(queue[index]?.speaker);
      const previousRate = rate, previousVolume = volume;
      const changed = nextVoice !== voice || nextDistinct !== distinct || nextPrice !== priceVoice || nextGPT !== chatGPTVoice;
      distinct = nextDistinct; priceVoice = nextPrice; chatGPTVoice = nextGPT;
      voice = nextVoice; rate = Math.max(DISCLOSURE_RATE.min, Math.min(DISCLOSURE_RATE.max, nextRate)); volume = Math.max(0, Math.min(1, nextVolume));
      if (previousVoice !== voiceFor(queue[index]?.speaker)) boundaryAvailable = null;
      if (previousVoice === voiceFor(queue[index]?.speaker) && previousRate === rate && previousVolume === volume && !(previewing && changed)) return;
      // Utterance properties are fixed once queued. Restart only the remaining
      // portion of the current chunk when the reader changes a preference.
      if (previewing) { invalidate(); previewing = false; status = previewReturn; }
      if (active) invalidate();
      if (status === 'playing') speak(); else publish();
    },
    seek(percent) {
      if (disposed || !length || !Number.isFinite(percent)) return;
      if (previewing) { status = previewReturn; previewing = false; }
      const wasPlaying = status === 'playing';
      if (active) invalidate();
      const target = Math.floor(length * Math.max(0, Math.min(100, percent)) / 100);
      if (target === length) { index = queue.length; offset = 0; status = 'complete'; if (ownsPause) releasePause(); publish(); return; }
      index = starts.findIndex((start, i) => i < queue.length && starts[i + 1] > target);
      offset = target - starts[index];
      // Snap backwards to a word boundary within the chosen speech chunk.
      const text = queue[index].text;
      while (offset > 0 && !/\s/.test(text[offset - 1])) offset--;
      status = wasPlaying ? 'playing' : 'paused';
      if (wasPlaying) speak(); else publish();
    },
    // Direct source coordinates avoid rounding through the percentage slider.
    seekPassage(id, position) {
      if (disposed || !Number.isInteger(position) || position < 0) return false;
      const next = queue.findIndex(c => c.id === id && position >= c.passageOffset && position < c.passageOffset + c.text.length);
      if (next < 0) return false;
      if (active) invalidate();
      previewing = false;
      index = next; offset = position - queue[index].passageOffset;
      status = 'paused'; publish();
      return true;
    },
    preview(speaker) {
      if (disposed || status === 'playing') return;
      if (!voice) voice = narrationVoices(synthesis)[0] ?? null;
      if (!previewing) previewReturn = status;
      invalidate(); previewing = true;
      const token = ++generation;
      const current = new Utterance('Peridot helps researchers move between individual records and larger patterns without losing sight of the evidence.');
      active = current; current.lang = 'en-US'; current.rate = nativeRate(rate); current.volume = volume;
      const chosen = voiceFor(speaker);
      if (chosen) current.voice = chosen;
      const finish = (error = '') => {
        if (disposed || token !== generation || active !== current) return;
        active = null; previewing = false; status = previewReturn; publish(error);
      };
      current.onend = () => finish();
      current.onerror = e => finish(e.error || 'Preview failed');
      publish();
      try { synthesis.speak(current); } catch (e) { finish(e.message); }
    },
    play() {
      if (disposed || status === 'playing') return;
      if (previewing) { invalidate(); previewing = false; status = previewReturn; }
      if (status === 'complete') { index = 0; offset = 0; }
      if (!voice) voice = narrationVoices(synthesis)[0] ?? null;
      const resume = status === 'paused' && active;
      status = 'playing';
      if (resume) { releasePause(); publish(); } else speak();
    },
    pause() {
      if (disposed || status !== 'playing') return;
      status = 'paused';
      ownsPause = true;
      synthesis.pause();
      publish();
    },
    stop() {
      if (disposed) return;
      if (active) invalidate();
      else if (ownsPause) releasePause();
      status = 'idle'; previewing = false;
      index = 0; offset = 0;
      publish();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (active) invalidate();
      else if (ownsPause) releasePause();
    },
  };
}
