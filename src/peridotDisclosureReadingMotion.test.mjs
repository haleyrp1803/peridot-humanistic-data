import test from 'node:test';
import assert from 'node:assert/strict';
import { createReadingMotion, createReadingRhythm } from './peridotDisclosureReadingMotion.mjs';
function fixture() {
  let pos = 0, now = 0, id = 0, updates = 0;
  const queue = new Map();
  const motion = createReadingMotion({requestFrame: fn => {queue.set(++id, fn); return id;}, cancelFrame: key => queue.delete(key), read:()=>pos, write:x=>{pos=x;}, onFrame:()=>updates++});
  return {motion, queue, pos:()=>pos, updates:()=>updates, step(){now+=16; const callbacks=[...queue.values()]; queue.clear(); callbacks.forEach(fn=>fn(now));}};
}
test('ordinary line motion advances across multiple frames and settles exactly',()=>{const f=fixture();f.motion.retarget(32);f.step();assert.ok(f.pos()>0 && f.pos()<10);for(let i=0;i<100;i++)f.step();assert.equal(f.pos(),32);assert.equal(f.queue.size,0);assert.ok(f.updates()>5);});
test('retargeting preserves in-flight animation and allows reversing',()=>{const f=fixture();f.motion.retarget(32);f.step();const first=f.pos();const pending=[...f.queue.keys()];f.motion.retarget(64);assert.deepEqual([...f.queue.keys()],pending);f.step();assert.ok(f.pos()>first && f.pos()<64);f.motion.retarget(0);for(let i=0;i<100;i++)f.step();assert.equal(f.pos(),0);});
test('stop cancels pending movement and immediate mode supports reduced motion',()=>{const f=fixture();f.motion.retarget(100);f.step();f.motion.stop();const pos=f.pos();f.step();assert.equal(f.pos(),pos);f.motion.retarget(200,true);assert.equal(f.pos(),200);assert.equal(f.queue.size,0);});

test('reading rhythm anchors first then fourth line across passages; duplicate word updates do not count',()=>{const r=createReadingRhythm();assert.equal(r.advance('a',0),true);assert.equal(r.advance('a',0),false);assert.equal(r.advance('a',20),false);assert.equal(r.advance('b',0),false);assert.equal(r.advance('b',20),true);assert.equal(r.advance('b',40),false);assert.equal(r.advance('b',40,true),true);assert.equal(r.advance('b',60),false);r.reset();assert.equal(r.advance('c',0),true);});
