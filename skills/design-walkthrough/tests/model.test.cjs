const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('../assets/viewer/model.js');
const manifest={baselineState:'original',steps:[{id:'add',state:'with-dividers'},{id:'remove',state:'without-dividers'},{id:'summary',comparison:{before:'original',after:'without-dividers'}}]};
test('direct jumps and reversals resolve full states without traversal history',()=>{
  assert.deepEqual(['remove','add','remove',null].map(id=>model.stateFor(manifest,id)),['without-dividers','with-dividers','without-dividers','original']);
});
test('comparison resolves both complete endpoints',()=>{
  assert.equal(model.stateFor(manifest,'summary','before'),'original');
  assert.equal(model.stateFor(manifest,'summary','after'),'without-dividers');
  assert.equal(model.stateFor(manifest,'add','before'),'with-dividers');
});
test('scroll selection has a baseline before the first decision and works backward',()=>{
  const rects=[{id:'a',top:500,bottom:700},{id:'b',top:800,bottom:1000}];
  assert.equal(model.stepAt(rects,400),null);
  assert.equal(model.stepAt(rects,850),'b');
  assert.equal(model.stepAt(rects,550),'a');
  assert.equal(model.stepAt(rects,1200),'b');
});
test('canvas fitting reproduces measured desktop and mobile reference geometry',()=>{
  const canvas={width:700,height:750};
  assert.equal(model.fit(436,1011,canvas,false).width,388);
  assert.equal(model.fit(744,844,canvas,false).height,720);
  assert.ok(Math.abs(model.fit(390,379.796875,canvas,true).height-347.796875)<0.001);
});
test('scene endpoints and local predecessors remain independent',()=>{
  const m=model.normalize({scenes:[{id:'desktop',baselineState:'d0',finalState:'d1'},{id:'web',baselineState:'w0',finalState:'w1'}],states:[{id:'d0',scene:'desktop'},{id:'d1',scene:'desktop'},{id:'w0',scene:'web'},{id:'w1',scene:'web'}],steps:[{id:'desktop-change',state:'d1'},{id:'web-change',state:'w1'}]});
  assert.deepEqual(model.pairFor(m,'web-change'),{before:'w0',after:'w1'});
  assert.deepEqual(model.pairFor(m,'desktop-change'),{before:'d0',after:'d1'});
});
test('mobile detail views can be reset to the complete canvas',()=>{
  const scene={canvas:{width:440,height:956}};
  const step={view:{mobile:{x:8,y:500,width:424,height:240}}};
  assert.equal(model.viewFor(scene,step,true,false).y,500);
  assert.equal(model.viewFor(scene,step,true,true).height,956);
  assert.equal(model.viewFor(scene,step,false,false).height,956);
});
test('readability rejects copy entirely below the viewport',()=>{
  assert.equal(model.readable({stepTop:900,stepBottom:1100,stepHeight:200,readingTop:380,viewportHeight:844}),false);
  assert.equal(model.readable({stepTop:300,stepBottom:500,stepHeight:200,readingTop:380,viewportHeight:844}),false);
  assert.equal(model.readable({stepTop:420,stepBottom:620,stepHeight:200,readingTop:380,viewportHeight:844}),true);
});
test('long copy is aligned by its start rather than hidden behind the preview',()=>{
  assert.equal(model.navigationTop({top:900,height:700},0,844,380,3000),504);
});
