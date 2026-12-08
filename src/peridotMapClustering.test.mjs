import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_CLUSTERING_DEFAULTS, normalizeMapClustering, mapClusteringTuning } from './peridotMapClustering.mjs';
import { buildClusteredNodes } from './mapLayoutHelpers.js';
const nodes = [{id:'a',label:'A',x:0,y:0,degree:2,radius:5},{id:'b',label:'B',x:0,y:0,degree:3,radius:8},{id:'c',label:'C',x:25,y:0,degree:4,radius:9},{id:'d',label:'D',x:90,y:0,degree:1,radius:5}];
const cluster = (distance, enabled=true, zoom=1) => buildClusteredNodes(nodes, distance/zoom, 'place', 'places', enabled);
test('default and range validation',()=>{
  assert.deepEqual(normalizeMapClustering(), MAP_CLUSTERING_DEFAULTS);
  assert.deepEqual(MAP_CLUSTERING_DEFAULTS, {enabled:true,distance:9});
  assert.deepEqual(normalizeMapClustering({enabled:false,distance:1000}),{enabled:false,distance:100});
  assert.deepEqual(normalizeMapClustering({enabled:'false',distance:NaN}), MAP_CLUSTERING_DEFAULTS);
  assert.equal(normalizeMapClustering({distance:0}).distance,1);
  assert.deepEqual(mapClusteringTuning(), {clusteringEnabled:true,clusterThreshold:9});
});
test('distance and zoom determine membership while preserving evidence and coordinates',()=>{
  assert.equal(cluster(42).length,2); assert.equal(cluster(10).length,3); assert.equal(cluster(42,true,2).length,3);
  const result=cluster(42); assert.deepEqual(result[0].members,nodes.slice(0,3)); assert.equal(result[0].degree,9);
  assert.equal(result[0].x,25/3); assert.equal(nodes[2].x,25);
  assert.deepEqual(result,buildClusteredNodes(nodes,42,'place','places'));
});
test('disable retains every individual point including coincident locations',()=>{
  const result=cluster(42,false); assert.equal(result.length,nodes.length);
  result.forEach((n,i)=>assert.deepEqual(n,{...nodes[i],clusterSize:1,isCluster:false,memberLabels:[nodes[i].label]}));
  assert.deepEqual(cluster(42),cluster(42,true));
});
