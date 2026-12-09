(function (root, factory) {
  const model = factory();
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.WalkthroughModel = model;
})(typeof window === 'object' ? window : globalThis, function () {
  'use strict';

  function normalize(manifest) {
    const scenes = manifest.scenes || [{
      id: 'main', label: manifest.preview.label || 'Design preview',
      canvas: manifest.canvas, preview: manifest.preview,
      baselineState: manifest.baselineState, finalState: manifest.finalState
    }];
    const states = manifest.states.map(state => ({ ...state, scene: state.scene || scenes[0].id }));
    return {
      ...manifest, scenes, states,
      baselineState: manifest.baselineState || scenes[0].baselineState,
      finalState: manifest.finalState || scenes[0].finalState
    };
  }

  function stateFor(manifest, stepId, choice) {
    const step = manifest.steps.find(item => item.id === stepId);
    if (!step) return manifest.baselineState;
    if (step.comparison) return step.comparison[choice === 'before' ? 'before' : 'after'];
    return step.state;
  }

  function pairFor(manifest, stepId) {
    const index = manifest.steps.findIndex(item => item.id === stepId);
    if (index < 0) return { before: manifest.baselineState, after: manifest.baselineState };
    const step = manifest.steps[index];
    if (step.comparison) return step.comparison;
    const state = manifest.states.find(item => item.id === step.state);
    const scene = manifest.scenes?.find(item => item.id === state?.scene);
    const previous = manifest.steps.slice(0, index).reverse().find(item => {
      const prior = manifest.states.find(value => value.id === (item.state || item.comparison.after));
      return prior?.scene === state?.scene;
    });
    return {
      before: step.from || (previous && (previous.state || previous.comparison.after)) || scene?.baselineState || manifest.baselineState,
      after: step.state
    };
  }

  function navigationPlan(rects, viewportHeight, readingTop, trailing = 0) {
    const zone = readingTop ? readingTop + (viewportHeight - readingTop) * 0.15 : viewportHeight * 0.4;
    const startSpace = rects.length ? Math.max(0, zone + 48 - rects[0].top) : 0;
    const stops = [{ id: null, top: 0 }, ...rects.map(rect => {
      const height = rect.bottom - rect.top;
      const inset = Math.max(readingTop + 16, zone - height / 2);
      return { id: rect.id, top: rect.top + startSpace - inset, enter: rect.top + startSpace - zone };
    })];
    const last = rects[rects.length - 1];
    const endSpace = last ? Math.max(0, viewportHeight + stops[stops.length - 1].top - last.bottom - startSpace - trailing) : 0;
    return { stops, startSpace, endSpace };
  }

  function stepAt(stops, top, current) {
    if (!stops.length) return null;
    const distance = stop => Math.abs(stop.top - top);
    const eligible = stops.slice(1).filter(stop => (stop.enter ?? 0) <= top);
    if (top <= 0 || !eligible.length) return null;
    const nearest = eligible.reduce((best, stop) => distance(stop) < distance(best) ? stop : best);
    const previous = stops.find(stop => stop.id === current);
    const margin = previous ? Math.min(16, Math.abs(previous.top - nearest.top) / 8) : 0;
    return previous && (previous.enter ?? 0) <= top + margin && distance(previous) <= distance(nearest) + margin ? previous.id : nearest.id;
  }

  function viewFor(scene, step, mobile, context) {
    const full = { x: 0, y: 0, width: scene.canvas.width, height: scene.canvas.height };
    if (context) return full;
    const at = (value, key) => value?.width ? value : value?.[key];
    const key = mobile ? 'mobile' : 'desktop';
    return at(step?.view, key) || at(scene.view, key)
      || (mobile && (at(step?.view, 'desktop') || at(scene.view, 'desktop'))) || full;
  }

  function fit(width, height, canvas, mobile) {
    const scale = Math.max(0.01, Math.min(
      (width - (mobile ? 32 : 48)) / canvas.width,
      (height - (mobile ? 32 : 80)) / canvas.height,
      canvas.maxScale || 0.96
    ));
    return { scale, width: canvas.width * scale, height: canvas.height * scale };
  }

  function coverage(rect, view) {
    const width = Math.max(0, Math.min(rect.x + rect.width, view.x + view.width) - Math.max(rect.x, view.x));
    const height = Math.max(0, Math.min(rect.y + rect.height, view.y + view.height) - Math.max(rect.y, view.y));
    return rect.width && rect.height ? width * height / (rect.width * rect.height) : 0;
  }

  function readable(probe) {
    const top = probe.readingTop || 0;
    const visible = Math.min(probe.stepBottom, probe.viewportHeight) - Math.max(probe.stepTop, top);
    return probe.stepTop >= top - 2 && probe.stepTop < probe.viewportHeight - 48 && visible >= Math.min(64, probe.stepHeight);
  }

  return { version: '1.5.0', normalize, stateFor, pairFor, navigationPlan, stepAt, viewFor, fit, coverage, readable };
});
