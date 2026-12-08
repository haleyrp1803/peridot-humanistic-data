import test from 'node:test';
import assert from 'node:assert/strict';
import { buildForcePersonPositions, compactPeripheralComponents } from './personForceLayoutHelpers.js';

function fixture(hub = 25, pairs = 6) {
  const nodes = Array.from({ length: hub + pairs * 2 }, (_, i) => ({ id: `n${i}`, radius: i === 0 ? 34 : 6 }));
  const links = [];
  for (let i = 1; i < hub; i++) links.push({ source: 'n0', target: `n${i}`, count: i % 8 + 1 });
  for (let i = 1; i < hub - 1; i += 3) links.push({ source: `n${i}`, target: `n${i + 1}`, count: 1 });
  for (let i = hub; i < nodes.length; i += 2) links.push({ source: `n${i}`, target: `n${i + 1}`, count: 1 });
  return { nodes, links, width: 1400, height: 470 };
}
function maxRadius(positions, input) {
  return Math.max(...positions.map(p => Math.hypot(p.x - input.width / 2, p.y - input.height / 2)));
}

test('gentle inward force reduces the extent of networks with disconnected components', () => {
  for (const [hub, pairs] of [[25, 6], [100, 12], [250, 20]]) {
    const input = fixture(hub, pairs);
    const original = buildForcePersonPositions({ ...input, inwardStrength: 0, peripheralDistanceRatio: null });
    const compact = buildForcePersonPositions({ ...input, peripheralDistanceRatio: null });
    assert.ok(maxRadius(compact, input) < maxRadius(original, input));
    assert.ok(maxRadius(compact.slice(0, hub), input) > 0.5 * maxRadius(original.slice(0, hub), input));
  }
});
test('inward force preserves the source nodes and relationships and returns finite coordinates for every node', () => {
  const input = fixture();
  const before = JSON.stringify(input);
  const result = buildForcePersonPositions(input);
  assert.equal(JSON.stringify(input), before);
  assert.deepEqual(result.map(p => p.id), input.nodes.map(p => p.id));
  assert.ok(result.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
});
test('connected-only and singleton layouts remain finite and do not collapse', () => {
  const input = fixture(50, 0);
  const original = buildForcePersonPositions({ ...input, inwardStrength: 0, peripheralDistanceRatio: null });
  const compact = buildForcePersonPositions({ ...input, peripheralDistanceRatio: null });
  assert.ok(maxRadius(compact, input) > 0.5 * maxRadius(original, input));
  const single = buildForcePersonPositions({ nodes: [{ id: 'only', radius: 6 }], links: [], width: 1400, height: 470 });
  assert.deepEqual(single, [{ id: 'only', x: 700, y: 235 }]);
  assert.deepEqual(buildForcePersonPositions({ nodes: [], links: [], width: 1400, height: 470 }), []);
});

function placementFixture() {
  const nodes = [
    {id:'a',x:-100,y:0,radius:2},{id:'b',x:100,y:0,radius:2},
    {id:'c',x:0,y:-100,radius:2},{id:'d',x:0,y:100,radius:2},
    {id:'e',x:300,y:40,radius:2},{id:'f',x:300,y:50,radius:2},
  ];
  const links = [{source:'a',target:'b'},{source:'b',target:'c'},{source:'c',target:'d'},{source:'e',target:'f'}];
  return {nodes,links};
}
test('peripheral centroid reaches 115% when unobstructed, retaining main and internal geometry', () => {
  const {nodes,links}=placementFixture();
  const before=JSON.stringify({nodes,links});
  const result=compactPeripheralComponents(nodes,links);
  assert.equal(JSON.stringify({nodes,links}),before);
  assert.deepEqual(result.slice(0,4),nodes.slice(0,4));
  assert.ok(Math.abs(Math.hypot((result[4].x+result[5].x)/2,(result[4].y+result[5].y)/2)-115)<1e-9);
  assert.ok(Math.abs(result[5].y-result[4].y-10)<1e-9);
  assert.ok(Math.abs(result[5].x-result[4].x)<1e-9);
  assert.deepEqual(compactPeripheralComponents(nodes,links),result);
});
test('placement avoids overlap and leaves suitably close components alone', () => {
  const {nodes,links}=placementFixture();
  nodes[1].radius=25; nodes[4].y=-5; nodes[5].y=5;
  const result=compactPeripheralComponents(nodes,links);
  for(const a of result.slice(0,4)) for(const b of result.slice(4)) {
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=a.radius+b.radius+10-1e-9);
  }
  nodes[4].x=110; nodes[5].x=110;
  assert.deepEqual(compactPeripheralComponents(nodes,links),nodes);
});
test('comparable components and graphs without a dominant connected extent remain unchanged', () => {
  const {nodes,links}=placementFixture();
  assert.deepEqual(compactPeripheralComponents(nodes,[links[0],links[3]]),nodes);
  assert.deepEqual(compactPeripheralComponents(nodes,[]),nodes);
  assert.deepEqual(compactPeripheralComponents([],[]),[]);
});
test('integrated placement preserves settled main positions and translates peripheral pairs rigidly', () => {
  const input=fixture();
  const original=buildForcePersonPositions({...input,peripheralDistanceRatio:null});
  const result=buildForcePersonPositions(input);
  // Separate force runs can differ by tiny numerical jitter in older D3 runtimes.
  assert.ok(result.slice(0,25).every((p,i)=>Math.hypot(p.x-original[i].x,p.y-original[i].y)<1e-5));
  for(let i=25;i<result.length;i+=2){
    assert.ok(Math.abs((result[i+1].x-result[i].x)-(original[i+1].x-original[i].x))<1e-5);
    assert.ok(Math.abs((result[i+1].y-result[i].y)-(original[i+1].y-original[i].y))<1e-5);
  }
  assert.ok(result.slice(25).some((p,i)=>Math.hypot(p.x-original[i+25].x,p.y-original[i+25].y)>1));
});
