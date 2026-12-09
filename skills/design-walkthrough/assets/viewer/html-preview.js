(function () {
  'use strict';
  const channel = 'design-walkthrough-v1';

  window.WalkthroughHTML = class {
    constructor(scene, mount, onUpdate) {
      this.scene = scene;
      this.onUpdate = onUpdate;
      this.ready = false;
      this.request = 0;
      this.pending = null;
      this.frame = document.createElement('iframe');
      this.frame.className = 'canvas-frame';
      this.frame.title = scene.preview.label || scene.label;
      this.frame.setAttribute('sandbox', 'allow-scripts');
      this.frame.width = scene.canvas.width;
      this.frame.height = scene.canvas.height;
      this.frame.addEventListener('error', () => onUpdate({ type: 'error', message: 'The preview could not be opened.' }));
      addEventListener('message', event => {
        if (event.source !== this.frame.contentWindow || event.data?.channel !== channel) return;
        if (event.data.type === 'ready') {
          this.ready = true;
          if (this.pending) this.send();
        } else if (event.data.requestId === this.request) {
          this.onUpdate(event.data);
        }
      });
      mount.append(this.frame);
      this.frame.srcdoc = scene.preview.document;
    }

    render(state, motion, reducedMotion) {
      this.pending = { state, motion, reducedMotion };
      this.request += 1;
      if (this.ready) this.send();
      return this.request;
    }

    send() {
      this.frame.contentWindow.postMessage({
        channel, type: 'state', requestId: this.request,
        state: this.pending.state, defaults: this.scene.preview.defaults || {},
        motion: this.pending.motion,
        reducedMotion: this.pending.reducedMotion
      }, '*');
    }
  };
})();
