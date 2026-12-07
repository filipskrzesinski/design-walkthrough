(function () {
  'use strict';
  const data = JSON.parse(document.getElementById('design-state-data').textContent);
  const states = new Map(data.states.map(state => [state.id, state]));
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');

  function apply() {
    const requested = new URLSearchParams(location.hash.slice(1)).get('state');
    const state = states.get(requested) || states.get(data.finalState);
    document.documentElement.dataset.state = state.id;
    document.documentElement.classList.toggle('reduce-motion', reduced.matches);
    Object.entries(data.defaults || {}).forEach(([key, value]) => document.documentElement.style.setProperty(key, String(value)));
    Object.entries(state.values || {}).forEach(([key, value]) => document.documentElement.style.setProperty(key, String(value)));
    document.title = data.label + ' · ' + state.label;
    dispatchEvent(new CustomEvent('walkthrough:state', { detail: state }));
  }

  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', apply, { once: true });
  else apply();
  addEventListener('hashchange', apply);
  reduced.addEventListener('change', apply);
})();
