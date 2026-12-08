import test from 'node:test';
import assert from 'node:assert/strict';
import {getChartsIIAppearanceLabels,getChartsIIAppearanceEntries,chartsIIStableColor,chartsIIHierarchyIdentity,allocateChartsIIColors,chartsIIColorScope,reconcileChartsIIColorSession} from './chartsIIAppearance.js';
import {RAINBOW_CATEGORY_COLORS,AUTOMATIC_CATEGORY_COLORS,categoryColorFamily,RESERVED_UNCATEGORIZED_COLOR} from './peridotSharedCategoryColors.js';

test('shared Timeline color inventory is complete and unique',()=>{
 assert.equal(RAINBOW_CATEGORY_COLORS.length,42);
 assert.equal(new Set(RAINBOW_CATEGORY_COLORS).size,RAINBOW_CATEGORY_COLORS.length);
});
test('series identities remain distinct when result order changes',()=>{
 const palette=['#111111','#222222','#333333'];
 const defaults={'Siena':'#111111','Florence':'#222222'};
 const overrides={'Siena':'#d47c40'};
 assert.equal(chartsIIStableColor('Siena',1,defaults,overrides,palette),'#d47c40');
 assert.equal(chartsIIStableColor('Florence',0,defaults,overrides,palette),'#222222');
 assert.equal(chartsIIStableColor('Siena',0,defaults,{},palette),'#111111');
});
test('selectable labels are based on individual chart series and values',()=>{
 assert.deepEqual(getChartsIIAppearanceLabels({chartType:'bar',data:[{label:'Siena'},{label:'Florence'},{label:'Siena'}]}),['Siena','Florence']);
 assert.deepEqual(getChartsIIAppearanceLabels({chartType:'multiLine',series:[{label:'Bank of England'},{label:'East India Company'}]}),['Bank of England','East India Company']);
 assert.deepEqual(getChartsIIAppearanceLabels({chartType:'treemap',parents:[{label:'Cosimo',children:[{label:'Siena'}]},{label:'Orso',children:[{label:'Florence'}]}]}),[chartsIIHierarchyIdentity([],{label:'Cosimo'}),chartsIIHierarchyIdentity([{label:'Cosimo'}],{label:'Siena'}),chartsIIHierarchyIdentity([],{label:'Orso'}),chartsIIHierarchyIdentity([{label:'Orso'}],{label:'Florence'})]);
});
test('missing and invalid overrides cannot change chart colors',()=>{
 assert.equal(chartsIIStableColor('A',0,{}, {'A':'red'}, ['#123456']),'#123456');
 assert.equal(chartsIIStableColor('A',0,{}, {'A':'#A63D2B'}, ['#123456']),'#A63D2B');
});

test('every chart automatic cycle uses all 41 eligible colors, avoiding adjacent families where possible',()=>{
 const labels=Array.from({length:123},(_,i)=>`Category ${i}`);
 const assigned=allocateChartsIIColors([],labels,{}, {random:()=>0.42});
 for(let start=0;start<labels.length;start+=41){
   assert.deepEqual(new Set(assigned.slice(start,start+41).map(x=>x.color)),new Set(AUTOMATIC_CATEGORY_COLORS));
 }
 let pool=[...AUTOMATIC_CATEGORY_COLORS];
 assigned.forEach((entry,i)=>{
   if(!pool.length)pool=[...AUTOMATIC_CATEGORY_COLORS];
   if(i && pool.some(color=>categoryColorFamily(color)!==categoryColorFamily(assigned[i-1].color)))
     assert.notEqual(categoryColorFamily(entry.color),categoryColorFamily(assigned[i-1].color));
   pool=pool.filter(c=>c!==entry.color);
 });
});
test('filtering and ranking preserve all previously registered assignments and allocate new colors without premature reuse',()=>{
 const first=allocateChartsIIColors([],['A','B','C'],{}, {random:()=>0});
 assert.equal(allocateChartsIIColors(first,['C','A'],{}, {random:()=>{throw Error('unexpected draw');}}),first);
 const next=allocateChartsIIColors(first,['D','A'],{}, {random:()=>0});
 assert.deepEqual(next.slice(0,3),first);
 assert.equal(new Set(next.map(entry=>entry.color)).size,4);
 const defaults=Object.fromEntries(next.map(({identity,color})=>[identity,color]));
 assert.equal(chartsIIStableColor('A',3,defaults,{A:'#3B3B3B'}),'#3B3B3B');
 assert.equal(chartsIIStableColor('A',3,defaults,{}),first[0].color);
});
test('hierarchical identities distinguish duplicate child names, and display readable paths',()=>{
 const A={label:'A',children:[{label:'Rome'}]};
 const B={label:'B',children:[{label:'Rome'}]};
 const entries=getChartsIIAppearanceEntries({chartType:'sunburst',parents:[A,B]});
 assert.equal(new Set(entries.map(x=>x.identity)).size,4);
 assert.deepEqual(entries.map(x=>x.label),['A','A → Rome','B','B → Rome']);
 const defaults=Object.fromEntries(allocateChartsIIColors([],entries.map(x=>x.identity),{},{random:()=>0}).map(x=>[x.identity,x.color]));
 const childA=chartsIIHierarchyIdentity([A],A.children[0]);
 const childB=chartsIIHierarchyIdentity([B],B.children[0]);
 assert.notEqual(defaults[childA],defaults[childB]);
 assert.equal(chartsIIStableColor(childA,19,defaults,{[childA]:'#123456'}),'#123456');
 assert.equal(chartsIIStableColor(childB,19,defaults,{[childA]:'#123456'}),defaults[childB]);
});
test('Treemap Other has a stable identity and members retain their identity when consolidated or drilled into',()=>{
 const member={label:'Rome',children:[{label:'Letter'}]};
 const other={label:'Other (2 parents)',other:true,members:[member]};
 const another={...other,label:'Other (1 parent)'};
 assert.equal(chartsIIHierarchyIdentity([],other),chartsIIHierarchyIdentity([],another));
 assert.equal(chartsIIHierarchyIdentity([other],member),chartsIIHierarchyIdentity([],member));
 assert.notEqual(chartsIIHierarchyIdentity([],other),chartsIIHierarchyIdentity([],{label:other.label}));
 const entries=getChartsIIAppearanceEntries({chartType:'treemap',parents:[other,{label:'Florence',children:[{label:'Letter'}]}]});
 assert.deepEqual(entries.map(x=>x.label),[other.label,'Florence','Florence → Letter','Rome','Rome → Letter']);
 assert.ok(entries.some(x=>x.identity===chartsIIHierarchyIdentity([other,member],member.children[0])));
});
test('color scopes distinguish source fields and chart modes, but ignore values, measures and chronology filters',()=>{
 const chart={chartType:'bar',provenance:{groupField:'sourcePerson',measureField:'recordCount',scopedRecordCount:40}};
 const scope=chartsIIColorScope('bar',chart,'bar');
 assert.equal(scope,chartsIIColorScope('bar',{...chart,provenance:{...chart.provenance,measureField:'price',scopedRecordCount:5}},'bar'));
 assert.notEqual(scope,chartsIIColorScope('bar',{...chart,provenance:{groupField:'targetPerson'}},'bar'));
 const line={chartType:'multiLine',provenance:{seriesField:'price, weight'}};
 assert.equal(chartsIIColorScope('line',line,'line-wide'),chartsIIColorScope('line',{...line,provenance:{seriesField:'weight, price, height'}},'line-wide'));
 assert.notEqual(chartsIIColorScope('line',line,'line-wide'),chartsIIColorScope('line',line,'line-multi'));
});
test('session retains both default history and manual overrides within a dataset and clears on dataset change',()=>{
 const first=reconcileChartsIIColorSession(null,1);
 const key=chartsIIColorScope('bar',{chartType:'bar',provenance:{groupField:'language'}},'bar');
 first.historyByChart[key]=allocateChartsIIColors([],['Latin','Italian'],{},{random:()=>0});
 first.overridesByChart[key]={Latin:'#A63D2B'};
 assert.equal(reconcileChartsIIColorSession(first,1),first);
 const second=reconcileChartsIIColorSession(first,2);
 assert.deepEqual(Object.keys(second.historyByChart),[]);
 assert.deepEqual(second.overridesByChart,{});
 assert.equal(first.historyByChart[key].length,2);
});
test('arbitrary source labels are not mistaken for inherited object properties',()=>{
 const labels=['__proto__','constructor','toString','0',' x ','x'];
 assert.deepEqual(getChartsIIAppearanceLabels({chartType:'bar',data:labels.map(label=>({label}))}),labels);
 const defaults=Object.fromEntries(allocateChartsIIColors([],labels,{}, {random:()=>0}).map(x=>[x.identity,x.color]));
 for(const label of labels) assert.equal(chartsIIStableColor(label,0,defaults,{}),defaults[label]);
 assert.equal(chartsIIStableColor('constructor',0,{},{}),AUTOMATIC_CATEGORY_COLORS[0]);
});


// Exercise the actual Builder allocation block, including the non-heatmap path.
test('Builder uses fixed charcoal for heatmap intensity and preserves override and reset', async()=>{
 const {readFile}=await import('node:fs/promises');
 const source=await readFile(new URL('./PeridotChartsIIFoundation.jsx',import.meta.url),'utf8');
 const block=source.slice(source.indexOf('  let registry = {};'),source.indexOf('  const chartStyle='));
 const run=new Function('chart','chartResult','appearanceLabels','colorScope','chartColorOverrides','colorHistoryByChart','allocateChartsIIColors','RESERVED_UNCATEGORIZED_COLOR',block+'\nreturn registry;');
 const result={chart:{chartType:'heatmap'}}, labels=getChartsIIAppearanceLabels(result.chart), scope=chartsIIColorScope('heatmap',result.chart);
 assert.deepEqual(labels,['Heatmap intensity']);
 const history={[scope]:[{identity:labels[0],color:'#96A65D'}]};
 const invoke=(overrides={})=>run({key:'heatmap'},result,labels,scope,overrides,history,()=>{throw Error('heatmap must not draw');},RESERVED_UNCATEGORIZED_COLOR);
 const defaults=invoke();
 assert.equal(defaults[labels[0]],'#3B3B3B');
 assert.deepEqual(invoke(),defaults);
 assert.equal(chartsIIStableColor(labels[0],0,defaults,{[labels[0]]:'#A63D2B'}),'#A63D2B');
 assert.equal(chartsIIStableColor(labels[0],0,defaults,{}),'#3B3B3B');
 const bar={chart:{chartType:'bar',data:[{label:'A'},{label:'B'}]}};
 const barLabels=getChartsIIAppearanceLabels(bar.chart);
 const barDefaults=run({key:'bar'},bar,barLabels,'bar-test',{},history,(...args)=>allocateChartsIIColors(...args,{random:()=>0}),RESERVED_UNCATEGORIZED_COLOR);
 assert.ok(Object.values(barDefaults).every(color=>AUTOMATIC_CATEGORY_COLORS.includes(color)));
 assert.equal(new Set(Object.values(barDefaults)).size,2);
});
