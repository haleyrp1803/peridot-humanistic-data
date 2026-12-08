import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNetworkViewportTargets, centerNetworkViewport } from './peridotNetworkViewport.mjs';
import { graphAppearanceTuning } from './peridotGraphAppearance.mjs';
import { scaleSettledNetworkGraph } from './peridotNetworkSettings.mjs';
const tuning = graphAppearanceTuning();
const graph = { nodes: [{id:'a',x:100,y:100,radius:34,label:'Hub'}, {id:'b',x:200,y:200,radius:5,label:'Neighbor'}, {id:'c',x:5000,y:-3000,radius:5,label:'Peripheral'}], edges:[{path:'M 100 100 Q 150 250 200 200'}] };
const target = (g=graph, options={}) => buildNetworkViewportTargets({...g,width:1000,height:450,tuning,showLabels:true,...options});
test('fit includes remote disconnected nodes even below the previous zoom floor',()=>{
 const t=target(); assert.ok(t.fit.scale<.6);
 for(const n of graph.nodes){const x=n.x*t.fit.scale+t.fit.tx,y=n.y*t.fit.scale+t.fit.ty;assert.ok(x>50&&x<950&&y>50&&y<400);}
});
test('recenter preserves current scale and centers bounds',()=>{
 const t=target(); const v=centerNetworkViewport(t,1000,450,3.2);assert.equal(v.scale,3.2);assert.equal(t.centerX*v.scale+v.tx,500);assert.ok(Math.abs(t.centerY*v.scale+v.ty-225)<1e-9);
});
test('fit includes curved edges and reflects spacing, without modifying input',()=>{
 const g={nodes:[{x:10,y:10},{x:20,y:20}],edges:[{path:'M 10 10 Q 500 -700 20 20'}]};const t=target(g);assert.equal(t.centerX,255);assert.equal(t.centerY,-340);
 const before=JSON.stringify(graph);const expanded=scaleSettledNetworkGraph(graph,200,1000,450);assert.ok(Math.abs(target(expanded).fit.scale-target().fit.scale/2)<1e-10);assert.equal(JSON.stringify(graph),before);
});
test('empty or invalid graphs are no-ops; singleton and tiny viewport produce finite targets',()=>{
 assert.equal(target({nodes:[],edges:[]}),null);assert.equal(target(graph,{width:0}),null);assert.equal(target({nodes:[{x:NaN,y:1}],edges:[]}),null);assert.equal(centerNetworkViewport(null,100,100,1),null);
 const t=target({nodes:[{x:100,y:100}],edges:[]});assert.equal(t.fit.scale,2.15);assert.ok(target(graph,{width:100,height:60}).fit.scale>0);
});
