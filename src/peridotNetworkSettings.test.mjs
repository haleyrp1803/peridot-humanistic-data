import test from 'node:test';
import assert from 'node:assert/strict';
import { NETWORK_SETTINGS_DEFAULTS, NETWORK_SPACING_VALUES, normalizeNetworkSettings, normalizeNetworkSpacing, stepNetworkSpacing, scaleSettledNetworkGraph } from './peridotNetworkSettings.mjs';
import { GRAPH_APPEARANCE_DEFAULTS } from './peridotGraphAppearance.mjs';
import { MAP_CLUSTERING_DEFAULTS } from './peridotMapClustering.mjs';
import { buildClusteredNodes, parseQuadraticPath } from './mapLayoutHelpers.js';
const nodes = [{ id:'a', x:40, y:50, radius:5, degree:1 }, { id:'b', x:60, y:50, radius:8, degree:1 }];
const rows = [{id:'record'}];
const graph = {nodes, edges:[{id:'e', sourceNodeId:'a',targetNodeId:'b', path:'M 40 50 Q 50 55 60 50', width:2, count:1, rows}]};
test('Network uses approved defaults with independent normalized values',()=>{
 assert.deepEqual(normalizeNetworkSettings(),NETWORK_SETTINGS_DEFAULTS);
 const changed=normalizeNetworkSettings({showLabels:false,appearance:{nodeSize:100},clustering:{enabled:false,distance:80}});
 assert.equal(changed.showLabels,false); assert.equal(changed.appearance.nodeSize,100);
 assert.deepEqual(changed.clustering,{enabled:false,distance:80});
 assert.equal(GRAPH_APPEARANCE_DEFAULTS.nodeSize,230); assert.equal(MAP_CLUSTERING_DEFAULTS.distance,9);
});
test('spacing normalizes to the permitted sequence, with fine increments below 10 percent',()=>{
 for(const [input,expected] of [[undefined,100],[NaN,100],[0,1],[3,5],[7,5],[8,10],[15,20],[104,100],[106,110],[200,200],[500,200]]) assert.equal(normalizeNetworkSpacing(input),expected);
});
test('spacing buttons traverse every permitted value in both directions and stop at the limits',()=>{
 const expected=[1,5,10,20,30,40,50,60,70,80,90,100,110,120,130,140,150,160,170,180,190,200];
 assert.deepEqual(NETWORK_SPACING_VALUES,expected);
 for(let i=0;i<expected.length;i++) {
   assert.equal(stepNetworkSpacing(expected[i],-1),expected[Math.max(0,i-1)]);
   assert.equal(stepNetworkSpacing(expected[i],1),expected[Math.min(expected.length-1,i+1)]);
 }
});
test('extreme spacing values preserve mark sizes and transform geometry',()=>{
 for(const spacing of [1,5,10,200]) {
   const scaled=scaleSettledNetworkGraph(graph,spacing,100,100);
   assert.ok(Math.abs(scaled.nodes[1].x-(50+10*spacing/100))<1e-9);
   assert.equal(scaled.nodes[0].radius,5);
   assert.equal(scaled.edges[0].width,2);
   assert.equal(scaled.edges[0].rows,rows);
 }
});
test('spacing transforms settled nodes and quadratic edges consistently without modifying visual size or provenance',()=>{
 const expanded=scaleSettledNetworkGraph(graph,180,100,100);
 assert.equal(expanded.nodes[0].x,32); assert.equal(expanded.nodes[1].x,68);
 assert.equal(expanded.nodes[0].radius,5); assert.equal(expanded.edges[0].width,2); assert.equal(expanded.edges[0].rows,rows);
 assert.deepEqual(parseQuadraticPath(expanded.edges[0].path),{ax:32,ay:50,cx:50,cy:59,bx:68,by:50});
 assert.equal(graph.nodes[0].x,40); assert.equal(graph.edges[0].path,'M 40 50 Q 50 55 60 50');
 assert.equal(scaleSettledNetworkGraph(graph,100,100,100),graph);
});
test('compression changes aggregation without changing node IDs or evidence',()=>{
 const compressed=scaleSettledNetworkGraph(graph,40,100,100);
 assert.deepEqual(compressed.nodes.map(n=>n.id),['a','b']);
 assert.equal(buildClusteredNodes(graph.nodes,9,'entity','entities').length,2);
 assert.equal(buildClusteredNodes(compressed.nodes,9,'entity','entities').length,1);
 assert.equal(buildClusteredNodes(compressed.nodes,9,'entity','entities',false).length,2);
});
