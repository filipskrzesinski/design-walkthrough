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
      this.transition = null;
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
          if (event.data.type === 'settled' && this.transition) {
            const request = this.request;
            this.transition.finished.then(() => {
              if (request === this.request) this.onUpdate(event.data);
            }).catch(() => {});
          } else this.onUpdate(event.data);
        }
      });
      mount.append(this.frame);
      this.frame.srcdoc = scene.preview.document;
    }

    render(state, motion) {
      const changed = this.pending && this.pending.state.id !== state.id;
      this.pending = { state, motion };
      this.request += 1;
      this.transition?.cancel();
      this.transition = motion && changed ? this.frame.animate([{ opacity: 0.45 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }) : null;
      if (this.ready) this.send();
      return this.request;
    }

    send() {
      this.frame.contentWindow.postMessage({
        channel, type: 'state', requestId: this.request,
        state: this.pending.state, defaults: this.scene.preview.defaults || {},
        reducedMotion: !this.pending.motion
      }, '*');
    }
  };
})();
