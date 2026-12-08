import test from 'node:test';
import assert from 'node:assert/strict';
import { NETWORK_LAYOUT_SIZE, resizeCenteredView, clampInspectorWidth } from './peridotViewportResize.mjs';
import { scaleSettledNetworkGraph } from './peridotNetworkSettings.mjs';
import { buildNetworkViewportTargets, buildNetworkFollowView } from './peridotNetworkViewport.mjs';
import { GRAPH_APPEARANCE_DEFAULTS, graphAppearanceTuning } from './peridotGraphAppearance.mjs';
import { readFileSync } from 'node:fs';
const normal = {width: 900, height: 450};
const full = {width: 1600, height: 900};
// Test the projection contract independently of d3-geo. Coordinates are
// normalized projected-world units; uniform scaling represents Mercator.
function projection(size, scale) {
  const p = ([x,y]) => [size.width/2+x*scale,size.height/2+y*scale];
  p.invert = ([x,y]) => [(x-size.width/2)/scale,(y-size.height/2)/scale];
  p.scale = () => scale;
  return p;
}
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-9, `${a} != ${b}`);
const screenCenter = (v,size) => [(size.width/2-v.tx)/v.scale,(size.height/2-v.ty)/v.scale];
const original = {scale: 4,tx: -1500,ty: -700};
test('fixed-coordinate Network camera preserves center and scale on resize and return', () => {
  const next = resizeCenteredView(original,normal,full);
  assert.equal(next.scale,original.scale);
  assert.deepEqual(screenCenter(next,full),screenCenter(original,normal));
  assert.deepEqual(resizeCenteredView(next,full,normal),original);
});
test('geographic camera preserves projected magnification and center', () => {
  const a=projection(normal,100), b=projection(full,250);
  const next=resizeCenteredView(original,normal,full,a,b);
  near(next.scale*b.scale(),original.scale*a.scale());
  const oldCenter=a.invert(screenCenter(original,normal)), newCenter=b.invert(screenCenter(next,full));
  oldCenter.forEach((x,i)=>near(x,newCenter[i]));
  const restored=resizeCenteredView(next,full,normal,b,a);
  Object.keys(original).forEach(k=>near(restored[k],original[k]));
});
test('geographic magnification respects limits without losing center', () => {
  const a=projection(normal,100), b=projection(full,250);
  const next=resizeCenteredView(original,normal,full,a,b, s=>Math.max(2,s));
  assert.equal(next.scale,2);
  a.invert(screenCenter(original,normal)).forEach((x,i)=>near(x,b.invert(screenCenter(next,full))[i]));
});
test('unmeasured or unchanged dimensions do not move the camera', () => {
  assert.equal(resizeCenteredView(original,normal,normal),original);
  assert.equal(resizeCenteredView(original,{width:0,height:0},full),original);
});
test('fixed layout spacing is independent of viewport size and preserves geometry', () => {
  const {width,height}=NETWORK_LAYOUT_SIZE;
  const graph={nodes:[{id:'a',x:width/2-20,y:height/2,radius:5},{id:'b',x:width/2+20,y:height/2,radius:5}],edges:[{path:`M ${width/2-20} ${height/2} Q ${width/2} ${height/2+10} ${width/2+20} ${height/2}`}]};
  const spaced=scaleSettledNetworkGraph(graph,200,width,height);
  assert.equal(spaced.nodes[1].x-spaced.nodes[0].x,80);
  const before=JSON.stringify(spaced);
  const next=resizeCenteredView(original,normal,full);
  for (const n of spaced.nodes) near(n.x*original.scale+original.tx-normal.width/2,n.x*next.scale+next.tx-full.width/2);
  assert.equal(JSON.stringify(spaced),before);
});
test('following can refit the current population when the viewport shrinks', () => {
  const nodes=[{x:-200,y:0,radius:5},{x:200,y:0,radius:5}];
  const tuning=graphAppearanceTuning(GRAPH_APPEARANCE_DEFAULTS);
  const target=buildNetworkViewportTargets({nodes,edges:[],width:normal.width,height:normal.height,tuning,showLabels:false});
  const resized=resizeCenteredView({scale:3,tx:full.width/2,ty:full.height/2},full,normal);
  const fitted=buildNetworkFollowView(target,resized,normal.width,normal.height);
  assert.ok(fitted.scale<resized.scale);
  assert.equal(buildNetworkFollowView(target,fitted,normal.width,normal.height),null);
});
test('App force simulation and spacing use fixed layout dimensions, not viewport measurement', () => {
  const source=readFileSync(new URL('./App.jsx',import.meta.url),'utf8');
  const settled=source.slice(source.indexOf('const stableForcePersonGraph = useMemo'),source.indexOf('const playbackForcePersonGraph = useMemo'));
  assert.match(settled,/NETWORK_LAYOUT_SIZE\.width/);
  assert.match(settled,/NETWORK_LAYOUT_SIZE\.height/);
  assert.doesNotMatch(settled,/mapViewportSize/);
  assert.match(source,/scaleSettledNetworkGraph\(playbackForcePersonGraph, networkSpacing, NETWORK_LAYOUT_SIZE\.width, NETWORK_LAYOUT_SIZE\.height\)/);
});

test('Inspector display clamping does not overwrite the preferred width', () => {
  const preferred = 650;
  assert.equal(clampInspectorWidth(preferred, 1000),480);
  assert.equal(clampInspectorWidth(preferred, 1600),650);
  assert.equal(clampInspectorWidth(preferred, 800),340);
  const source=readFileSync(new URL('./LeftControlPanel.jsx',import.meta.url),'utf8');
  assert.match(source,/const panelWidth = clampCompactInspectorWidth\(preferredWidth, availableWidth\)/);
  const resize=source.slice(source.indexOf('const onWindowResize ='),source.indexOf("window.addEventListener('blur'"));
  assert.doesNotMatch(resize,/setPreferredWidth|sessionStorage/);
});
