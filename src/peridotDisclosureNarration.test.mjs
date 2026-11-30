import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildDisclosureNarration, chunkNarration, createDisclosureNarrator } from './peridotDisclosureNarration.mjs';
const transcript = JSON.parse(readFileSync(new URL('./peridotAIDisclosureTranscript.json', import.meta.url), 'utf8'));
test('approved transcript projection retains all text, order, speaker labels, and table cells, excluding note markers', () => {
  const expected = transcript.turns.flatMap(t => [`${t.speaker}.`, ...t.blocks.flatMap(b => b.type === 'table' ? b.rows.flat(2).map(p => p.runs.map(r => r.text ?? '').join('')) : [b.runs.map(r => r.text ?? '').join('')])]).filter(s => s.trim());
  const passages = buildDisclosureNarration(transcript);
  assert.deepEqual(passages.map(p => p.text), expected);
  assert.equal(new Set(passages.map(p => p.id)).size, passages.length);
  for (const p of passages) {
    const chunks = chunkNarration(p.text);
    assert.equal(chunks.join(''), p.text);
    assert.ok(chunks.every(c => c.length <= 220));
  }
});
function fixture() {
  const spoken = [], states = [];
  const local = { lang: 'en-US', localService: true };
  const synthesis = { speak: u => spoken.push(u), cancel() {}, pause() { this.paused = true; }, resume() { this.paused = false; }, getVoices: () => [{lang:'en-US',localService:false,default:true}, local] };
  const engine = createDisclosureNarrator({ synthesis, Utterance: class { constructor(text) { this.text = text; } }, passages: [{text:'first'}, {text:'second'}], onChange: s => states.push(s) });
  return { engine, spoken, states, local };
}
test('sequential playback, local voice preference, completion and replay', () => {
  const {engine,spoken,states,local} = fixture();
  engine.play(); assert.equal(spoken[0].voice,local); spoken[0].onend(); assert.equal(spoken[1].text,'second'); spoken[1].onend(); assert.equal(states.at(-1).status,'complete'); engine.play(); assert.equal(spoken[2].text,'first');
});
test('native pause/resume retains utterance; stop and dispose invalidate callbacks', () => {
  const {engine,spoken,states} = fixture(); engine.play(); engine.pause(); assert.equal(states.at(-1).status,'paused'); engine.play(); assert.equal(spoken.length,1); spoken[0].onend(); assert.equal(spoken[1].text,'second'); engine.stop(); spoken[1].onend(); assert.equal(states.at(-1).status,'idle'); engine.play(); engine.dispose(); spoken[2].onend(); assert.equal(spoken.length,3);
});
test('preference changes retain last reported word boundary and apply rate and volume', () => {
  const {engine,spoken} = fixture(); engine.play(); spoken[0].onboundary({charIndex:2}); engine.configure({rate:2,volume:.35}); assert.equal(spoken[1].text,'rst'); assert.equal(spoken[1].rate,4); assert.equal(spoken[1].volume,.35); spoken[0].onend(); assert.equal(spoken.length,2); engine.pause(); engine.configure({volume:0}); engine.play(); assert.equal(spoken[2].text,'rst'); assert.equal(spoken[2].volume,0);
});
test('preview does not advance article position', () => {
  const {engine,spoken,states} = fixture(); engine.preview(); assert.equal(states.at(-1).previewing,true); spoken[0].onend(); engine.play(); assert.equal(spoken[1].text,'first');
});
test('speech error stays at current chunk and can retry', () => {
  const {engine,spoken,states} = fixture(); engine.play(); spoken[0].onerror({error:'network'}); assert.equal(states.at(-1).status,'error'); engine.play(); assert.equal(spoken[1].text,'first');
});

test('recalibrated rate preserves native limits and normal playback and preview', () => {
  const {engine,spoken} = fixture();
  engine.preview(); assert.equal(spoken.at(-1).rate,2);
  spoken.at(-1).onend(); engine.play(); assert.equal(spoken.at(-1).rate,2);
  engine.configure({rate:4}); assert.equal(spoken.at(-1).rate,8);
  engine.configure({rate:9}); assert.equal(spoken.at(-1).rate,8);
  engine.configure({rate:.125}); assert.equal(spoken.at(-1).rate,.25);
  engine.configure({rate:.1}); assert.equal(spoken.at(-1).rate,.25);
  engine.configure({rate:1}); assert.equal(spoken.at(-1).rate,2);
});

test('seek uses text length, snaps to word boundaries and preserves paused state', () => {
  const {engine,spoken,states} = fixture();
  engine.seek(60); assert.equal(states.at(-1).status,'paused'); assert.equal(spoken.length,0);
  assert.equal(states.at(-1).progress, 500/11);
  engine.play(); assert.equal(spoken.at(-1).text,'second');
  engine.seek(0); assert.equal(spoken.at(-1).text,'first');
  spoken[0].onend(); assert.equal(spoken.length,2);
  engine.seek(100); assert.equal(states.at(-1).status,'complete'); assert.equal(states.at(-1).progress,100);
  engine.play(); assert.equal(spoken.at(-1).text,'first');
});
test('word boundaries update weighted progress and seeking cancels paused speech', () => {
  const {engine,spoken,states} = fixture(); engine.play(); spoken[0].onboundary({charIndex:3});
  assert.equal(states.at(-1).progress,300/11); engine.pause(); engine.seek(60);
  assert.equal(states.at(-1).status,'paused'); spoken[0].onend(); assert.equal(spoken.length,1);
  engine.play(); assert.equal(spoken.at(-1).text,'second'); engine.stop(); assert.equal(states.at(-1).progress,0);
});
test('Mark is preferred, Google US English excluded, and portable alternatives retained', async () => {
  const {narrationVoices} = await import('./peridotDisclosureNarration.mjs');
  const voices = ['Google US English','Microsoft David','Microsoft Mark - English (United States)','Microsoft Zira','Other'].map(name=>({name,lang:'en-US',localService:!name.startsWith('Google')}));
  const choices = narrationVoices({getVoices:()=>voices});
  assert.equal(choices[0],voices[2]); assert.equal(choices.length,3); assert.ok(!choices.includes(voices[0]));
  assert.deepEqual(narrationVoices({getVoices:()=>[voices[1]]}),[voices[1]]);
});

test('passage identity stays stable across chunks and boundary events, changes on seek, and clears at completion', () => {
  const spoken = [], states = [];
  const synthesis = { speak: u => spoken.push(u), cancel() {}, pause() {}, resume() {}, getVoices: () => [] };
  const engine = createDisclosureNarrator({ synthesis, Utterance: class { constructor(text) { this.text = text; } }, passages: [{id:'p1',text:'word '.repeat(100)}, {id:'p2',text:'second'}], onChange: s => states.push(s) });
  engine.play(); assert.equal(states.at(-1).passageId,'p1');
  spoken.at(-1).onboundary({charIndex:5}); assert.equal(states.at(-1).passageId,'p1');
  spoken.at(-1).onend(); assert.equal(states.at(-1).passageId,'p1');
  engine.pause(); engine.seek(99.9); assert.equal(states.at(-1).passageId,'p2');
  engine.play(); spoken.at(-1).onend(); assert.equal(states.at(-1).passageId,null);
});

test('passage-relative offsets survive chunk changes, pause, seek and rate changes', () => {
  const spoken = [], states = [];
  const text = 'word '.repeat(100);
  const engine = createDisclosureNarrator({ synthesis: {speak:u=>spoken.push(u),cancel(){},pause(){},resume(){},getVoices:()=>[]}, Utterance: class {constructor(text){this.text=text;}}, passages:[{id:'p',text}], onChange:s=>states.push(s) });
  engine.play(); spoken[0].onboundary({charIndex:10});
  assert.equal(states.at(-1).passageOffset,10); assert.equal(states.at(-1).boundaryAvailable,true);
  const firstLength=spoken[0].text.length; spoken[0].onend();
  assert.equal(states.at(-1).passageOffset,firstLength);
  spoken[1].onboundary({charIndex:5}); engine.pause();
  assert.equal(states.at(-1).passageOffset,firstLength+5);
  engine.configure({rate:2}); engine.play();
  assert.equal(states.at(-1).passageOffset,firstLength+5);
  engine.seek(70); assert.equal(states.at(-1).passageOffset,350);
  spoken.at(-1).onend(); assert.equal(states.at(-1).boundaryAvailable,false);
});
test('rendered line selection uses source offsets and clamps beyond visible punctuation', async () => {
  const {readingLineAt} = await import('./peridotDisclosureReadingLine.mjs');
  const lines = [{start:0,end:10},{start:10,end:22},{start:23,end:31}];
  assert.equal(readingLineAt(lines,0),lines[0]);
  assert.equal(readingLineAt(lines,10),lines[1]);
  assert.equal(readingLineAt(lines,22),lines[2]);
  assert.equal(readingLineAt(lines,32),lines[2]);
  assert.equal(readingLineAt([],0),null);
});

test('direct passage seeking preserves exact source offsets across chunks and invalidates old playback', () => {
  const spoken=[], states=[];
  const text='word '.repeat(100);
  const engine=createDisclosureNarrator({synthesis:{speak:u=>spoken.push(u),cancel(){},pause(){this.paused=true;},resume(){this.paused=false;},getVoices:()=>[]},Utterance:class{constructor(text){this.text=text;}},passages:[{id:'p',text},{id:'q',text:'last'}],onChange:s=>states.push(s)});
  engine.play(); engine.pause();
  assert.equal(engine.seekPassage('missing',0),false);
  assert.equal(engine.seekPassage('p',500),false);
  assert.equal(engine.seekPassage('p',235),true);
  assert.equal(states.at(-1).passageOffset,235);
  assert.equal(states.at(-1).status,'paused');
  spoken[0].onend(); assert.equal(spoken.length,1);
  engine.play(); assert.equal(spoken.at(-1).text,text.slice(235,440));
  assert.equal(engine.seekPassage('q',0),true); engine.play();
  assert.equal(spoken.at(-1).text,'last');
});

test('distinct voices follow speaker identity across chunks, direct seeking and previews', () => {
  const spoken = [], states = [], mark = {name:'Mark'}, zira = {name:'Zira'};
  const engine = createDisclosureNarrator({synthesis:{speak:u=>spoken.push(u),cancel(){},pause(){},resume(){},getVoices:()=>[]}, Utterance:class {constructor(text){this.text=text;}}, passages:[{id:'p',speaker:'Price',text:'word '.repeat(60)},{id:'g',speaker:'ChatGPT',text:'ChatGPT.'}], onChange:s=>states.push(s)});
  engine.configure({voice:mark,priceVoice:zira,chatGPTVoice:mark});
  engine.preview('Price'); assert.equal(spoken.at(-1).voice,mark); spoken.at(-1).onend();
  engine.configure({distinct:true}); engine.preview('Price'); assert.equal(spoken.at(-1).voice,zira); spoken.at(-1).onend();
  engine.play(); assert.equal(spoken.at(-1).voice,zira);
  spoken.at(-1).onend(); assert.equal(spoken.at(-1).voice,zira);
  spoken.at(-1).onend(); assert.equal(spoken.at(-1).voice,mark);
  engine.seekPassage('p',5); engine.play(); assert.equal(spoken.at(-1).voice,zira);
  engine.configure({distinct:false}); assert.equal(spoken.at(-1).voice,mark); assert.equal(states.at(-1).passageOffset,5);
});

test('optional notes preserve exact dialogue and all six note bodies in reference order', () => {
  const base=buildDisclosureNarration(transcript), expanded=buildDisclosureNarration(transcript,true);
  assert.deepEqual(expanded.filter(p=>!p.optionalNote),base);
  const notes=expanded.filter(p=>p.optionalNote);
  assert.equal(notes.length,18);
  for(let i=1;i<=6;i++) {
    const id=`ai-margin-note-${i}`, body=transcript.notes[i];
    assert.deepEqual(notes.slice((i-1)*3,i*3).map(p=>p.id),[id+'-intro',id,id+'-return']);
    assert.equal(notes[(i-1)*3+1].text,typeof body==='string'?body:body.map(r=>r.text).join(''));
  }
  const index=expanded.findIndex(p=>p.id==='ai-passage-t09-0');
  assert.equal(expanded[index+1].id,'ai-margin-note-1-intro');
  assert.equal(expanded[index+4].id,'ai-margin-note-2-intro');
});
test('note setting preserves dialogue position, uses single voice for notes and skips active notes when disabled', () => {
  const spoken=[],states=[],mark={name:'Mark'},zira={name:'Zira'};
  const engine=createDisclosureNarrator({synthesis:{speak:u=>spoken.push(u),cancel(){},pause(){this.paused=true;},resume(){this.paused=false;},getVoices:()=>[]},Utterance:class{constructor(text){this.text=text;}},passages:[{id:'p',text:'first words',speaker:'Price'},{id:'note',text:'note words',optionalNote:true},{id:'q',text:'last words',speaker:'Price'}],onChange:s=>states.push(s)});
  engine.configure({voice:mark,distinct:true,priceVoice:zira});engine.play();spoken[0].onboundary({charIndex:6});
  engine.setReadNotes(true);assert.equal(spoken.length,1);assert.equal(states.at(-1).passageOffset,6);
  spoken[0].onend();assert.equal(spoken.at(-1).text,'note words');assert.equal(spoken.at(-1).voice,mark);
  const old=spoken.at(-1);engine.pause();engine.setReadNotes(false);assert.equal(states.at(-1).status,'paused');assert.equal(states.at(-1).passageId,'q');old.onend();engine.play();assert.equal(spoken.at(-1).text,'last words');
  engine.setReadNotes(true);assert.equal(states.at(-1).passageId,'q');spoken.at(-1).onend();assert.equal(states.at(-1).progress,100);engine.setReadNotes(false);assert.equal(states.at(-1).progress,100);
});

// Pass 5: simulate queued browser callbacks, including a terminal event
// already in flight when the reader pauses or retires an utterance.
test('pause at chunk completion resumes the next chunk on an unpaused native queue', () => {
  const {engine,spoken,states} = fixture();
  engine.play(); engine.pause(); spoken[0].onend();
  assert.equal(states.at(-1).status,'paused'); assert.equal(spoken.length,1);
  engine.play(); assert.equal(spoken[1].text,'second');
  assert.equal(states.at(-1).status,'playing');
});
test('pause at final completion enters complete and replay begins at the start', () => {
  const {engine,spoken,states} = fixture();
  engine.play(); spoken[0].onend(); engine.pause(); spoken[1].onend();
  assert.equal(states.at(-1).status,'complete'); assert.equal(states.at(-1).progress,100);
  engine.play(); assert.equal(spoken.at(-1).text,'first');
});
test('terminal callbacks are consumed once even if no successor utterance starts', () => {
  const {engine,spoken,states} = fixture();
  engine.play(); engine.pause(); const old=spoken[0]; old.onend();
  const expected=states.at(-1); old.onend(); old.onerror({error:'interrupted'}); old.onboundary({charIndex:3});
  assert.equal(states.at(-1),expected); engine.play(); assert.equal(spoken.at(-1).text,'second');
  const final=spoken.at(-1); final.onend(); const complete=states.at(-1); final.onend(); final.onerror({error:'late'});
  assert.equal(states.at(-1),complete); assert.equal(complete.progress,100);
});
test('late terminal event after speech error cannot skip source text on retry', () => {
  const {engine,spoken,states} = fixture();
  engine.play(); spoken[0].onboundary({charIndex:2}); spoken[0].onerror({error:'network'});
  const failed=states.at(-1); spoken[0].onend(); assert.equal(states.at(-1),failed);
  engine.play(); assert.equal(spoken.at(-1).text,'rst');
});
test('paused native queue is cleared on resume, stop and disposal after a terminal race', () => {
  for (const command of ['play','stop','dispose']) {
    const spoken=[], states=[];
    const synthesis={paused:false, speak(u){assert.equal(this.paused,false);spoken.push(u);},cancel(){},pause(){this.paused=true;},resume(){this.paused=false;},getVoices:()=>[]};
    const engine=createDisclosureNarrator({synthesis,Utterance:class{constructor(text){this.text=text;}},passages:[{id:'a',text:'first'},{id:'b',text:'second'}],onChange:s=>states.push(s)});
    engine.play(); engine.pause(); spoken[0].onend(); engine[command]();
    assert.equal(synthesis.paused,false,command);
    if(command==='play') assert.equal(spoken.at(-1).text,'second');
  }
});
test('preview terminal events cannot alter restored article state', () => {
  const {engine,spoken,states}=fixture(); engine.play(); spoken[0].onboundary({charIndex:2}); engine.pause();
  engine.preview(); const preview=spoken.at(-1); preview.onend(); const restored=states.at(-1);
  preview.onerror({error:'late'}); preview.onend(); assert.equal(states.at(-1),restored);
  assert.equal(restored.status,'paused'); assert.equal(restored.progress,200/11);
  engine.play(); assert.equal(spoken.at(-1).text,'rst');
});
test('configuration after disposal cannot publish or start narration', () => {
  const {engine,spoken,states}=fixture(); engine.play(); engine.pause(); engine.dispose(); const n=states.length;
  engine.configure({rate:2}); engine.play(); engine.pause(); engine.preview(); engine.seek(80); engine.stop(); engine.setReadNotes(true);
  assert.equal(states.length,n); assert.equal(spoken.length,1);
});
test('paused preference changes preserve location and do not speak until explicit play', () => {
  const {engine,spoken,states}=fixture(); engine.play(); spoken[0].onboundary({charIndex:2}); engine.pause();
  const progress=states.at(-1).progress; const other={name:'Other'};
  engine.configure({rate:1.5}); engine.configure({volume:.5}); engine.configure({voice:other});
  assert.equal(spoken.length,1); assert.equal(states.at(-1).progress,progress); assert.equal(states.at(-1).status,'paused');
  engine.play(); assert.equal(spoken[1].text,'rst'); assert.equal(spoken[1].rate,3); assert.equal(spoken[1].volume,.5); assert.equal(spoken[1].voice,other);
});
test('scrub during preview cancels preview and preserves paused transport', () => {
  const {engine,spoken,states}=fixture(); engine.play(); engine.pause(); engine.preview(); const preview=spoken.at(-1);
  engine.seek(75); assert.equal(states.at(-1).status,'paused'); assert.equal(states.at(-1).previewing,false);
  const s=states.at(-1); preview.onend(); assert.equal(states.at(-1),s);
  engine.play(); assert.equal(spoken.at(-1).text,'second');
});
test('rapid transport commands retire previous utterances and keep one current speech', () => {
  const {engine,spoken,states}=fixture(); engine.play(); engine.play(); engine.pause(); engine.pause(); engine.play();
  assert.equal(spoken.length,1); engine.seek(60); const next=spoken.at(-1); engine.stop(); engine.play();
  const before=states.at(-1); next.onend(); next.onerror({error:'late'}); spoken[0].onend();
  assert.equal(states.at(-1),before); assert.equal(spoken.length,3); assert.equal(spoken.at(-1).text,'first');
});


test('separate authorial introduction precedes the unchanged interview in both narration modes', () => {
  const introduction = ['First introduction paragraph.', 'Second introduction paragraph.'];
  for (const includeNotes of [false, true]) {
    const original = buildDisclosureNarration(transcript, includeNotes);
    const result = buildDisclosureNarration({ ...transcript, introduction }, includeNotes);
    assert.deepEqual(result.slice(0, 2), introduction.map((text, index) => ({ text, id: `ai-introduction-${index}`, speaker: 'Price' })));
    assert.deepEqual(result.slice(2), original);
    assert.equal(new Set(result.map(p => p.id)).size, result.length);
  }
});
