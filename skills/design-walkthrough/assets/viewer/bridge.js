(function () {
  'use strict';
  let stateId = null, requestId = null, revision = 0, initialized = false;
  const animations = new Set();
  const channel = 'design-walkthrough-v1';
  const measure = () => {
    const anchors = {};
    document.querySelectorAll('[data-focus]').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width && r.height) anchors[el.dataset.focus] = { x:r.x, y:r.y, width:r.width, height:r.height };
    });
    parent.postMessage({ channel, type:'anchors', stateId, requestId, anchors }, '*');
  };
  addEventListener('message', event => {
    if (event.source !== parent || event.data?.channel !== channel || event.data.type !== 'state') return;
    const state = event.data.state;
    requestId = event.data.requestId;
    const currentRevision = ++revision;
    const elements = [...document.querySelectorAll('[data-animate]')];
    const before = new Map(elements.map(el => [el,el.getBoundingClientRect()]));
    animations.forEach(animation => animation.cancel());
    animations.clear();
    stateId = state.id;
    document.documentElement.dataset.state = state.id;
    document.documentElement.classList.toggle('reduce-motion', !!event.data.reducedMotion);
    Object.entries(event.data.defaults || {}).forEach(([key,value]) => document.documentElement.style.setProperty(key,String(value)));
    Object.entries(state.values || {}).forEach(([key,value]) => document.documentElement.style.setProperty(key,String(value)));
    dispatchEvent(new CustomEvent('walkthrough:state', { detail:state }));
    const animate = initialized && !event.data.reducedMotion;
    initialized = true;
    requestAnimationFrame(() => {
      if(currentRevision !== revision) return;
      if(animate) elements.forEach(el => {
        const a=before.get(el), b=el.getBoundingClientRect();
        if(!a.width||!a.height||!b.width||!b.height) return;
        const dx=a.x-b.x, dy=a.y-b.y, sx=a.width/b.width, sy=a.height/b.height;
        if(Math.abs(dx)+Math.abs(dy)+Math.abs(sx-1)+Math.abs(sy-1)<0.01) return;
        el.style.transformOrigin='0 0';
        const animation=el.animate([{transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`},{transform:'none'}],{duration:340,easing:'cubic-bezier(.22,1,.36,1)'});
        animations.add(animation);
        animation.onfinish=()=>animations.delete(animation);
      });
      const follow=()=>{if(currentRevision!==revision)return;measure();if(animations.size)requestAnimationFrame(follow);else parent.postMessage({channel,type:'settled',stateId,requestId},'*');};
      requestAnimationFrame(follow);
    });
  });
  new ResizeObserver(measure).observe(document.documentElement);
  addEventListener('transitionend', measure);
  addEventListener('walkthrough:measure', measure);
  addEventListener('keydown',event=>{if(event.key==='Escape')parent.postMessage({channel,type:'escape',stateId,requestId},'*');});
  parent.postMessage({ channel, type:'ready' }, '*');
})();
