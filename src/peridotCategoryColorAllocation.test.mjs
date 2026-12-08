import test from 'node:test';
import assert from 'node:assert/strict';
import {RAINBOW_CATEGORY_COLORS, CATEGORY_COLOR_FAMILIES, AUTOMATIC_CATEGORY_COLORS,
  RESERVED_UNCATEGORIZED_COLOR, categoryColorFamily} from './peridotSharedCategoryColors.js';
import {allocateCategoryColors, categoryColorAssignments} from './peridotCategoryColorAllocation.js';

const ids = n => Array.from({length:n}, (_,i) => `category-${i}`);
const rng = seed => () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 2**32);

test('researcher family metadata partitions all 42 existing swatches exactly once', () => {
  const classified = CATEGORY_COLOR_FAMILIES.flatMap(f => f.colors);
  assert.equal(classified.length,42);
  assert.equal(new Set(classified).size,42);
  assert.deepEqual(new Set(classified),new Set(RAINBOW_CATEGORY_COLORS));
  assert.deepEqual(CATEGORY_COLOR_FAMILIES.map(f=>f.colors.length),[4,6,6,7,5,4,5,4,1]);
  assert.equal(categoryColorFamily('#2c6654'),'greens');
  assert.equal(categoryColorFamily('#c45f32'),'reds-and-oranges');
  assert.equal(categoryColorFamily('#3b3b3b'),'uncategorized');
  assert.equal(categoryColorFamily('#123456'),null);
  assert.equal(AUTOMATIC_CATEGORY_COLORS.length,41);
  assert.ok(!AUTOMATIC_CATEGORY_COLORS.includes(RESERVED_UNCATEGORIZED_COLOR));
});

test('first draw uses the full eligible palette and can select every entry', () => {
  AUTOMATIC_CATEGORY_COLORS.forEach((color,i) => {
    assert.equal(allocateCategoryColors([],['first'],{random:()=> (i+.5)/41})[0].color,color);
  });
});

test('every complete cycle is unique and family alternation holds whenever possible', () => {
  for(let seed=0;seed<100;seed++) {
    const history=allocateCategoryColors([],ids(123),{random:rng(seed)});
    let remaining=new Set(AUTOMATIC_CATEGORY_COLORS);
    let lastFamily=null;
    history.forEach(({color},i) => {
      if(i%41===0) remaining=new Set(AUTOMATIC_CATEGORY_COLORS);
      assert.ok(remaining.has(color));
      if([...remaining].some(c=>categoryColorFamily(c)!==lastFamily)) {
        assert.notEqual(categoryColorFamily(color),lastFamily);
      }
      remaining.delete(color);
      lastFamily=categoryColorFamily(color);
    });
  }
});

test('incremental allocation is stable after reorder, filtering and serialization', () => {
  const first=allocateCategoryColors([],ids(39),{random:rng(4)});
  const snapshot=JSON.stringify(first);
  const restored=JSON.parse(snapshot);
  const unchanged=allocateCategoryColors(restored,['category-12','category-1'],{random:()=>{throw Error('unnecessary draw');}});
  assert.strictEqual(unchanged,restored);
  const next=allocateCategoryColors(restored,ids(84),{random:rng(5)});
  assert.equal(JSON.stringify(first),snapshot);
  assert.equal(JSON.stringify(restored),snapshot);
  assert.deepEqual(next.slice(0,39),first);
  assert.equal(new Set(next.slice(0,41).map(e=>e.color)).size,41);
  assert.equal(new Set(next.slice(41,82).map(e=>e.color)).size,41);
});

test('duplicate identities and object-property-like labels do not consume additional colors', () => {
  const history=allocateCategoryColors([],['__proto__','constructor','__proto__','',null,'toString'],{random:()=>0});
  assert.equal(history.length,3);
  const lookup=categoryColorAssignments(history);
  assert.equal(lookup.get('__proto__'),history[0].color);
  assert.equal(lookup.get('constructor'),history[1].color);
  assert.equal(lookup.get('toString'),history[2].color);
});

test('manual reservations are case insensitive, soft, and do not change prior assignments', () => {
  const first=allocateCategoryColors([],['A'],{random:()=>0});
  const next=allocateCategoryColors(first,['A','B'],{reservedColors:['#c35161'],random:()=>0});
  assert.deepEqual(next[0],first[0]);
  assert.notEqual(next[1].color,'#C35161');
  const all=allocateCategoryColors([],ids(41),{reservedColors:AUTOMATIC_CATEGORY_COLORS,random:()=>0});
  assert.equal(new Set(all.map(e=>e.color)).size,41);
});

test('invalid random output fails explicitly instead of corrupting allocation history', () => {
  for(const value of [-1,1,NaN,Infinity]) {
    assert.throws(()=>allocateCategoryColors([],['A'],{random:()=>value}),RangeError);
  }
});


test('released assignments replenish least-used colors without changing survivors', () => {
  const original=allocateCategoryColors([],ids(82),{random:rng(21)});
  const survivors=original.filter((_,i)=>i%3===0);
  const next=allocateCategoryColors(survivors,ids(82),{random:rng(22)});
  assert.deepEqual(next.slice(0,survivors.length),survivors);
  const usage=new Map(AUTOMATIC_CATEGORY_COLORS.map(c=>[c,0]));
  for(const {color} of survivors) usage.set(color,usage.get(color)+1);
  for(const {color} of next.slice(survivors.length)) {
    assert.equal(usage.get(color),Math.min(...usage.values()));
    usage.set(color,usage.get(color)+1);
  }
  assert.ok([...usage.values()].every(n=>n===2));
});
