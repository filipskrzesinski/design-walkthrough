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
test('every decision and Overview are reachable at short, tall, and narrow viewport sizes',()=>{
  for(const [height,readingTop] of [[900,0],[1100,0],[844,380]]) for(const count of [1,2,8]) for(const intro of [72,700]){
    let top=readingTop+intro;
    const rects=Array.from({length:count},(_,index)=>{
      const rect={id:String(index),top,bottom:top+(index===2?700:184)};
      top=rect.bottom+8;return rect;
    });
    const plan=model.navigationPlan(rects,height,readingTop,48);
    const maxScroll=Math.max(0,rects.at(-1).bottom+plan.startSpace+48+plan.endSpace-height);
    for(const stop of plan.stops){
      assert.ok(stop.top<=maxScroll+0.01,JSON.stringify({height,readingTop,count,intro,stop,maxScroll}));
      assert.equal(model.stepAt(plan.stops,stop.top),stop.id);
    }
    assert.equal(model.stepAt(plan.stops,0),null);
    assert.equal(model.stepAt(plan.stops,maxScroll),rects.at(-1).id);
  }
});
test('small reversals near a boundary retain the active decision',()=>{
  const stops=[{id:null,top:0},{id:'a',top:200},{id:'b',top:400}];
  assert.equal(model.stepAt(stops,305,'a'),'a');
  assert.equal(model.stepAt(stops,320,'a'),'b');
  assert.equal(model.stepAt(stops,295,'b'),'b');
  assert.equal(model.stepAt(stops,280,'b'),'a');
  assert.equal(model.stepAt(stops,0,'b'),null);
  assert.equal(model.stepAt([{id:null,top:0},{id:'small',top:20}],20,null),'small');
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
  assert.equal(model.navigationPlan([{id:'long',top:900,bottom:1600}],844,380,24).stops[1].top,504);
});
test('short decisions land in the reading zone and activate only after their title reaches it',()=>{
  const plan=model.navigationPlan([{id:'a',top:500,bottom:700},{id:'b',top:720,bottom:920}],900,0,24);
  assert.equal(500-plan.stops[1].top+100,360);
  assert.equal(model.stepAt(plan.stops,139),null);
  assert.equal(model.stepAt(plan.stops,240),'a');
  assert.equal(model.stepAt(plan.stops,355,'a'),'a');
  assert.equal(model.stepAt(plan.stops,390,'a'),'b');
});
test('leading space keeps Overview distinct even when the entire story is short',()=>{
  const plan=model.navigationPlan([{id:'a',top:72,bottom:256}],1100,0,24);
  assert.ok(plan.startSpace>0);
  assert.ok(plan.stops[1].enter>=48);
  assert.equal(model.stepAt(plan.stops,0,'a'),null);
  assert.equal(model.stepAt(plan.stops,plan.stops[1].top,'a'),'a');
});
test('view overrides inherit the other breakpoint and retain explicit full view',()=>{
  const desktop={x:20,y:30,width:500,height:400};
  const mobile={x:10,y:80,width:300,height:200};
  const scene={canvas:{width:800,height:600},view:{desktop,mobile}};
  assert.deepEqual(model.viewFor(scene,{view:{mobile:{...mobile,y:100}}},false,false),desktop);
  assert.deepEqual(model.viewFor(scene,{view:{desktop:{...desktop,x:40}}},true,false),mobile);
  assert.deepEqual(model.viewFor(scene,{view:{x:0,y:0,width:100,height:100}},true,false),{x:0,y:0,width:100,height:100});
  assert.deepEqual(model.viewFor(scene,{},true,true),{x:0,y:0,width:800,height:600});
});
test('context-only steps do not invent a comparison after a variant',()=>{
  const m=model.normalize({scenes:[{id:'main',baselineState:'a',finalState:'b'}],states:[{id:'a'},{id:'b'},{id:'variant'}],steps:[{id:'variant',comparison:{before:'b',after:'variant'}},{id:'reason',state:'b',from:'b'}]});
  assert.deepEqual(model.pairFor(m,'reason'),{before:'b',after:'b'});
});
test('focus coverage distinguishes complete, clipped, and off-camera targets',()=>{
  const view={x:100,y:100,width:100,height:100};
  assert.equal(model.coverage({x:110,y:110,width:40,height:40},view),1);
  assert.equal(model.coverage({x:50,y:100,width:100,height:100},view),0.5);
  assert.equal(model.coverage({x:0,y:0,width:40,height:40},view),0);
});
