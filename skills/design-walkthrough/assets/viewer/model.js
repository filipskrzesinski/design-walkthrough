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

  function stepAt(rects, line) {
    if (!rects.length || line < rects[0].top) return null;
    const containing = rects.find(rect => rect.top <= line && rect.bottom > line);
    if (containing) return containing.id;
    return rects.reduce((best, rect) =>
      Math.abs((rect.top + rect.bottom) / 2 - line) < Math.abs((best.top + best.bottom) / 2 - line) ? rect : best
    ).id;
  }

  function viewFor(scene, step, mobile, context) {
    const full = { x: 0, y: 0, width: scene.canvas.width, height: scene.canvas.height };
    if (context) return full;
    const view = step?.view || scene.view;
    if (!view) return full;
    return (mobile ? view.mobile || view.desktop : view.desktop) || (view.width ? view : full);
  }

  function fit(width, height, canvas, mobile) {
    const scale = Math.max(0.01, Math.min(
      (width - (mobile ? 32 : 48)) / canvas.width,
      (height - (mobile ? 32 : 80)) / canvas.height,
      canvas.maxScale || 0.96
    ));
    return { scale, width: canvas.width * scale, height: canvas.height * scale };
  }

  function navigationTop(rect, scrollY, viewportHeight, readingTop, maxScroll) {
    const available = viewportHeight - readingTop;
    const inset = rect.height <= available - 32 ? (available - rect.height) / 2 : 16;
    return Math.max(0, Math.min(maxScroll, scrollY + rect.top - readingTop - inset));
  }

  function readable(probe) {
    const top = probe.readingTop || 0;
    const visible = Math.min(probe.stepBottom, probe.viewportHeight) - Math.max(probe.stepTop, top);
    return probe.stepTop >= top - 2 && probe.stepTop < probe.viewportHeight - 48 && visible >= Math.min(64, probe.stepHeight);
  }

  return { version: '1.3.1', normalize, stateFor, pairFor, stepAt, viewFor, fit, navigationTop, readable };
});
