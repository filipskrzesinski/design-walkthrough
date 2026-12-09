const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

function preview() {
  const frames = [], messages = [], events = [], classes = new Set(), listeners = new Map(), animations = [];
  const parent = { postMessage: message => messages.push(message) };
  const html = {
    dataset: {},
    style: { setProperty() {} },
    classList: { toggle(name, enabled) { enabled ? classes.add(name) : classes.delete(name); } },
    getBoundingClientRect() { return { width: 400, height: 300 }; }
  };
  vm.runInNewContext(readFileSync(require.resolve('../assets/viewer/bridge.js'), 'utf8'), {
    parent,
    document: { documentElement: html, querySelectorAll: () => [], getAnimations: () => animations },
    addEventListener: (name, callback) => listeners.set(name, callback),
    dispatchEvent: event => events.push(event),
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
    ResizeObserver: class { observe() {} },
    requestAnimationFrame: callback => frames.push(callback)
  });
  return {
    messages, events, classes, animations,
    state(id, requestId, motion = true, reducedMotion = false) {
      listeners.get('message')({ source: parent, data: { channel: 'design-walkthrough-v1', type: 'state', state: { id }, requestId, motion, reducedMotion } });
    },
    frame() { frames.splice(0).forEach(callback => callback()); }
  };
}

function animation(endTime) {
  return { playState: 'running', effect: { getComputedTiming: () => ({ endTime }) }, cancel() { this.playState = 'idle'; } };
}

test('endpoint inspection suppresses motion without changing the system preference', () => {
  const p = preview();
  p.state('after', 1); p.frame();
  const moving = animation(300); p.animations.push(moving);
  p.state('before', 2, false, false); p.frame();
  assert.equal(p.classes.has('no-transition'), true);
  assert.equal(p.classes.has('reduce-motion'), false);
  assert.equal(p.events.at(-1).detail.motion, false);
  assert.equal(moving.playState, 'idle');
  assert.equal(p.messages.at(-1).stateId, 'before');
  p.state('after', 3, true, true); p.frame();
  assert.equal(p.classes.has('reduce-motion'), true);
  assert.equal(p.events.at(-1).detail.motion, false);
});

test('a new target invalidates old readiness work while leaving authored motion free to retarget', () => {
  const p = preview();
  p.state('start', 1); p.frame();
  const moving = animation(300); p.animations.push(moving);
  p.state('forward', 2); p.frame();
  assert.equal(moving.playState, 'running');
  assert.equal(p.messages.some(m => m.type === 'settled' && m.requestId === 2), false);
  p.state('reverse', 3);
  moving.playState = 'finished';
  p.frame();
  assert.equal(p.messages.some(m => m.type === 'settled' && m.requestId === 2), false);
  assert.equal(p.messages.at(-1).type, 'settled');
  assert.equal(p.messages.at(-1).requestId, 3);
});

test('decorative infinite motion does not prevent a design from becoming ready', () => {
  const p = preview();
  p.state('start', 1); p.frame();
  p.animations.push(animation(Infinity));
  p.state('after', 2); p.frame();
  assert.equal(p.messages.at(-1).type, 'settled');
  assert.equal(p.messages.at(-1).stateId, 'after');
});
