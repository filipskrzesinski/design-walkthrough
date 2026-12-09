(function () {
  'use strict';
  let stateId = null, requestId = null, revision = 0, initialized = false, lastMeasurement = '';
  const channel = 'design-walkthrough-v1';
  const measure = () => {
    const anchors = {};
    document.querySelectorAll('[data-focus]').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width && r.height) anchors[el.dataset.focus] = { x:r.x, y:r.y, width:r.width, height:r.height };
    });
    const message = { channel, type:'anchors', stateId, requestId, anchors };
    const serialized = JSON.stringify(message);
    if (serialized !== lastMeasurement) {
      lastMeasurement = serialized;
      parent.postMessage(message, '*');
    }
  };
  const moving = () => document.getAnimations().filter(animation =>
    ['running', 'pending'].includes(animation.playState) && Number.isFinite(animation.effect?.getComputedTiming().endTime)
  );
  addEventListener('message', event => {
    if (event.source !== parent || event.data?.channel !== channel || event.data.type !== 'state') return;
    const { state, motion, reducedMotion } = event.data;
    requestId = event.data.requestId;
    const currentRevision = ++revision;
    const animate = initialized && motion && !reducedMotion;
    initialized = true;
    stateId = state.id;
    document.documentElement.classList.toggle('reduce-motion', !!reducedMotion);
    document.documentElement.classList.toggle('no-transition', !animate);
    if (animate) document.documentElement.getBoundingClientRect();
    document.documentElement.dataset.state = state.id;
    Object.entries(event.data.defaults || {}).forEach(([key,value]) => document.documentElement.style.setProperty(key,String(value)));
    Object.entries(state.values || {}).forEach(([key,value]) => document.documentElement.style.setProperty(key,String(value)));
    dispatchEvent(new CustomEvent('walkthrough:state', { detail:{ ...state, motion:!!animate, reducedMotion:!!reducedMotion } }));
    if (!animate) {
      document.documentElement.getBoundingClientRect();
      moving().forEach(animation => animation.cancel());
    }
    const follow = () => {
      if (currentRevision !== revision) return;
      measure();
      if (moving().length) requestAnimationFrame(follow);
      else parent.postMessage({ channel, type:'settled', stateId, requestId }, '*');
    };
    requestAnimationFrame(follow);
  });
  new ResizeObserver(measure).observe(document.documentElement);
  addEventListener('transitionend', measure);
  addEventListener('walkthrough:measure', measure);
  addEventListener('keydown',event=>{if(event.key==='Escape')parent.postMessage({channel,type:'escape',stateId,requestId},'*');});
  parent.postMessage({ channel, type:'ready' }, '*');
})();
