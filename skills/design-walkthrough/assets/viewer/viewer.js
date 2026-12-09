(function () {
  'use strict';
  const model = window.WalkthroughModel;
  const config = model.normalize(JSON.parse(document.getElementById('walkthrough-data').textContent));
  document.documentElement.dataset.theme = config.chrome?.theme || 'system';
  const root = document.getElementById('walkthrough');
  const mobile = matchMedia('(max-width:767px)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const states = new Map(config.states.map(state => [state.id, state]));
  const scenes = new Map(config.scenes.map(scene => [scene.id, scene]));
  const steps = new Map(config.steps.map(step => [step.id, step]));
  const stepNodes = new Map(), layers = new Map(), marks = new Map();
  let active, resolved = config.baselineState, currentScene = states.get(resolved).scene;
  let anchors = {}, scale = 1, view = null, focusVisible = true, context = false, expanded = false;
  let positions = [], scrollFrame = null, fitScheduled = false, resizing = false, selectionHeld = false, navigation = null;
  let replayRevision = 0, replayTimer = null, replaying = false, renderRevision = 0, renderDone = null;
  let sceneTransition = null, sceneAnimations = [];
  let previewErrors = [];
  const errorHistory = new Map();
  let savedFocus = null, savedOverflow = '';

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function blocks(items, parent) {
    (items || []).forEach(item => {
      if (typeof item === 'string') parent.append(el('p', '', item));
      else {
        const list = el(item.ordered ? 'ol' : 'ul');
        item.items.forEach(text => list.append(el('li', '', text)));
        parent.append(list);
      }
    });
  }
  function icon(name) {
    const paths = {
      previous: '<path d="m14 6-6 6 6 6"/>',
      next: '<path d="m10 6 6 6-6 6"/>',
      replay: '<path d="M4 10a8 8 0 1 1 1 8M4 4v6h6"/>',
      focus: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><rect x="8" y="8" width="8" height="8" rx="2"/>',
      context: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 8h8v8H8z"/>',
      expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
      close: '<path d="m6 6 12 12M6 18 18 6"/>',
      open: '<path d="M14 3h7v7m0-7L10 14"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>'
    };
    const holder = el('span');
    holder.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths[name] + '</svg>';
    return holder.firstChild;
  }
  function tool(label, name, handler) {
    const button = el('button', 'preview-button');
    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.title = label;
    if (name) button.append(icon(name));
    button.addEventListener('click', handler);
    return button;
  }
  function evidence(notes, parent, label = 'Decision evidence') {
    if (!notes?.length) return;
    const details = el('details', 'evidence');
    details.append(el('summary', '', label));
    notes.forEach(note => {
      const line = el('p', '', note.note || note.title || '');
      if (note.author) line.append(' (' + note.author + ')');
      if (note.href) {
        const link = el('a', '', 'Source');
        link.href = note.href;
        line.append(' ', link);
      }
      details.append(line);
    });
    details.addEventListener('click', event => event.stopPropagation());
    parent.append(details);
  }

  document.title = config.title + ' · Design walkthrough';
  root.className = 'layout';
  root.dataset.viewerVersion = model.version;
  const story = el('main', 'story');
  story.id = 'story';
  const inner = el('div', 'story-inner');
  story.append(inner);
  const intro = el('header', 'intro');
  if (config.back) {
    const back = el('a', 'back', config.back.label);
    back.href = config.back.href;
    intro.append(back);
  }
  intro.append(el('h1', 'walkthrough-title', config.title));
  const copy = el('div', 'intro-copy');
  blocks(config.intro, copy);
  intro.append(copy);
  if (config.provenance) {
    const notes = [...(config.provenance.notes || []).map(note => ({ note })), ...(config.provenance.sources || [])];
    if (config.provenance.revisions) notes.unshift({ note: 'Versions: ' + Object.entries(config.provenance.revisions).map(([key,value]) => key + ' ' + value).join('; ') });
    evidence(notes, intro, 'About this comparison');
  }
  inner.append(intro);
  const startSpace = el('div', 'story-start');
  startSpace.setAttribute('aria-hidden', 'true');
  inner.append(startSpace);
  let chapter, chapterName;
  config.steps.forEach(step => {
    if (chapterName !== step.section) {
      chapterName = step.section;
      chapter = el('section', 'chapter');
      chapter.append(el('h2', 'chapter-heading', chapterName));
      inner.append(chapter);
    }
    const article = el('article', 'step');
    article.id = step.id;
    article.dataset.step = step.id;
    article.dataset.active = 'false';
    const title = el('button', 'step-title' + (step.title ? '' : ' sr-only'), step.title || step.section);
    title.type = 'button';
    title.setAttribute('aria-controls', 'preview');
    title.addEventListener('click', event => { event.stopPropagation(); navigate(step.id); });
    article.append(title);
    const body = el('div', 'step-content');
    blocks(step.body, body);
    article.append(body);
    const notes = [...(step.evidence || [])];
    (step.sources || []).forEach(id => {
      const source = config.provenance?.sources?.find(item => item.id === id);
      if (source) notes.push({ note: source.title || source.id, author: source.author, href: source.href });
    });
    if (step.claims) Object.entries(step.claims).forEach(([name, claim]) => {
      notes.push({ note: name + ': ' + claim.status + (claim.author ? ', recorded by ' + claim.author : '') + (claim.source ? ' (' + claim.source + ')' : '') });
    });
    evidence(notes, article);
    article.addEventListener('click', event => {
      if (!getSelection()?.toString() && !event.target.closest('a,button,details')) navigate(step.id, false);
    });
    chapter.append(article);
    stepNodes.set(step.id, article);
  });
  const endSpace = el('div', 'story-end');
  endSpace.setAttribute('aria-hidden', 'true');
  inner.append(endSpace);
  root.append(story);

  const preview = el('aside', 'preview');
  preview.id = 'preview';
  preview.setAttribute('aria-label', 'Design preview');
  const surface = el('div', 'surface');
  const stageBody = el('div', 'stage-body');
  const shell = el('div', 'canvas-shell');
  const overlay = el('div', 'overlays');
  overlay.setAttribute('aria-hidden', 'true');
  shell.append(overlay);
  stageBody.append(shell);
  surface.append(stageBody);
  preview.append(surface);
  root.append(preview);
  const toolbar = el('div', 'preview-toolbar');
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', 'Review this step');
  const caption = el('span', 'preview-caption');
  const comparison = el('div', 'comparison');
  comparison.setAttribute('role', 'group');
  comparison.setAttribute('aria-label', 'Design comparison');
  const sideButtons = {};
  ['before', 'after'].forEach(side => {
    const button = el('button', '', side === 'before' ? 'Before' : 'After');
    button.type = 'button';
    button.dataset.side = side;
    button.addEventListener('click', () => choose(side));
    sideButtons[side] = button;
    comparison.append(button);
  });
  const previousButton = tool('Previous decision', 'previous', () => move(-1));
  const nextButton = tool('Next decision', 'next', () => move(1));
  const replayButton = tool('Replay change', 'replay', replay);
  const focusButton = tool('Show focus overlays', 'focus', () => setFocus(!focusVisible));
  const contextButton = tool('Show full view', 'context', () => { context = !context; preview.classList.toggle('no-motion', reduced.matches); fit(true); updateTools(); });
  const expandButton = tool('Expand preview', 'expand', () => expand(!expanded));
  const openLink = el('a', 'preview-link');
  openLink.setAttribute('aria-label', 'Open full design in browser');
  openLink.title = 'Open full design in browser';
  openLink.target = '_blank';
  openLink.rel = 'noopener noreferrer';
  openLink.append(icon('open'));
  openLink.hidden = true;
  toolbar.append(previousButton, nextButton, comparison, replayButton, focusButton, contextButton, expandButton, openLink);
  surface.append(caption, toolbar);
  const status = el('p', 'sr-only');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  preview.append(status);
  const errorNode = el('p', 'preview-error');
  errorNode.hidden = true;
  preview.append(errorNode);

  function issue(message, code = 'preview') {
    return { code, step: active || null, scene: currentScene, state: resolved, side: root.dataset.comparison, message };
  }
  function setErrors(errors) {
    previewErrors = errors;
    const serialized = JSON.stringify(errors);
    if (root.dataset.previewErrors === serialized) return;
    for (const entry of errors) {
      const key = JSON.stringify(entry);
      if (!errorHistory.has(key)) { errorHistory.set(key, entry); console.error(entry.message); }
    }
    root.dataset.previewErrors = serialized;
    root.dataset.previewErrorHistory = JSON.stringify([...errorHistory.values()]);
    if (errors.length) root.dataset.previewError = errors.map(entry => entry.message).join('; ');
    else delete root.dataset.previewError;
    errorNode.hidden = !errors.length;
    errorNode.textContent = errors.map(entry => (entry.side === 'before' ? 'Before: ' : 'After: ') + entry.message).join('; ');
  }
  function error(message) {
    cancelReplay();
    setErrors([...previewErrors.filter(entry => entry.message !== message), issue(message)]);
  }
  function validateFocus(focus) {
    if (root.dataset.previewSettled !== 'true' || scenes.get(currentScene).preview.type !== 'html') return;
    const missing = (focus || []).filter(mark => mark.target && !anchors[mark.target]);
    setErrors([...previewErrors.filter(entry => entry.code !== 'focus'), ...missing.map(mark => issue('Missing preview target: ' + mark.target, 'focus'))]);
  }
  function settled() {
    presentScene();
    const revision = renderRevision;
    const finish = () => {
      if (revision !== renderRevision) return;
      root.dataset.previewSettled = 'true';
      draw();
      const callback = renderDone;
      renderDone = null;
      if (callback) callback();
    };
    const animations = [...sceneAnimations, ...layers.get(currentScene).node.getAnimations(), ...overlay.getAnimations()];
    if (animations.length) Promise.all(animations.map(animation => animation.finished.catch(() => {}))).then(finish);
    else finish();
  }
  function presentScene() {
    if (!sceneTransition) return;
    const { from, to, revision } = sceneTransition;
    sceneTransition = null;
    to.node.hidden = false;
    to.node.style.opacity = '1';
    to.node.style.zIndex = '1';
    from.node.style.zIndex = '0';
    sceneAnimations = [
      from.node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out' }),
      to.node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' })
    ];
    sceneAnimations[1].finished.then(() => {
      if (revision === renderRevision) from.node.hidden = true;
    }).catch(() => {});
  }
  function layerFor(scene) {
    if (layers.has(scene.id)) return layers.get(scene.id);
    const node = el('div', 'scene-layer');
    node.dataset.scene = scene.id;
    node.style.width = scene.canvas.width + 'px';
    node.style.height = scene.canvas.height + 'px';
    shell.insertBefore(node, overlay);
    const layer = { node, images: new Map(), imageAnimations: [], currentImage: null, adapter: null };
    layers.set(scene.id, layer);
    if (scene.preview.type === 'html') {
      layer.adapter = new window.WalkthroughHTML(scene, node, message => {
        if (currentScene !== scene.id) return;
        if (message.type === 'error') { error(message.message); return; }
        if (message.stateId !== resolved) return;
        if (message.type === 'anchors') {
          presentScene();
          anchors = message.anchors;
          root.dataset.renderedState = resolved;
          draw();
        }
        if (message.type === 'settled') settled();
        if (message.type === 'escape' && expanded) expand(false);
      });
    }
    return layer;
  }
  function showImage(layer, state, motion, revision) {
    layer.imageAnimations.forEach(animation => animation.cancel());
    layer.imageAnimations = [];
    let image = layer.images.get(state.id);
    if (!image) {
      image = el(state.kind === 'video' ? 'video' : 'img', 'image-state');
      image.src = state.src;
      image.style.width = scenes.get(state.scene).canvas.width + 'px';
      image.style.height = scenes.get(state.scene).canvas.height + 'px';
      if (state.kind === 'video') { image.controls = true; image.playsInline = true; image.preload = 'metadata'; }
      else image.alt = state.label;
      layer.images.set(state.id, image);
      layer.node.append(image);
    }
    const ready = image.tagName === 'IMG' ? image.decode() : Promise.resolve();
    ready.then(() => {
      if (revision !== renderRevision) return;
      const previous = layer.currentImage;
      layer.images.forEach(item => { item.hidden = item !== image && item !== previous; if (item !== image && item.tagName === 'VIDEO') item.pause(); });
      image.hidden = false;
      presentScene();
      root.dataset.renderedState = state.id;
      layer.currentImage = image;
      const finish = () => {
        if (revision !== renderRevision) return;
        layer.images.forEach(item => item.hidden = item !== image);
        settled();
      };
      if (motion && previous && previous !== image) {
        layer.imageAnimations.push(previous.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: 'ease-out' }));
        const incoming = image.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
        layer.imageAnimations.push(incoming);
        incoming.onfinish = finish;
      } else finish();
    }).catch(cause => { if (revision === renderRevision) error('A preview asset could not be decoded: ' + cause.message); });
  }
  function setState(id, motion, callback) {
    const state = states.get(id);
    const scene = scenes.get(state.scene);
    const previousScene = currentScene;
    const previousLayer = layers.get(previousScene);
    motion = motion && !reduced.matches;
    sceneAnimations.forEach(animation => animation.cancel());
    sceneAnimations = [];
    sceneTransition = null;
    resolved = id;
    currentScene = scene.id;
    anchors = state.anchors || (previousScene === scene.id ? anchors : {});
    renderDone = callback || null;
    const revision = ++renderRevision;
    root.dataset.state = id;
    root.dataset.scene = scene.id;
    root.dataset.previewSettled = 'false';
    delete root.dataset.renderedState;
    setErrors([]);
    const layer = layerFor(scene);
    if (motion && previousLayer && previousScene !== scene.id) sceneTransition = { from: previousLayer, to: layer, revision };
    layers.forEach((value, key) => {
      value.node.hidden = key !== scene.id && (!sceneTransition || value !== previousLayer);
      value.node.style.opacity = sceneTransition && key === scene.id ? '0' : '1';
      if (key !== scene.id) value.images.forEach(image => { if (image.tagName === 'VIDEO') image.pause(); });
    });
    preview.classList.toggle('no-motion', !motion);
    status.textContent = state.label;
    updateTools();
    fit(motion);
    if (layer.adapter) layer.adapter.render(state, motion, reduced.matches);
    else showImage(layer, state, motion, revision);
  }
  function pair() { return model.pairFor(config, active); }
  function cancelReplay() {
    replayRevision += 1;
    clearTimeout(replayTimer);
    replayTimer = null;
    replaying = false;
    root.dataset.transitioning = 'false';
    renderDone = null;
  }
  function replay() {
    cancelReplay();
    const revision = replayRevision;
    const endpoints = pair();
    if (endpoints.before === endpoints.after || reduced.matches) return;
    replaying = true;
    root.dataset.transitioning = 'true';
    root.dataset.comparison = 'before';
    updateTools();
    setState(endpoints.before, false, () => {
      if (revision !== replayRevision) return;
      replayTimer = setTimeout(() => {
        if (revision !== replayRevision) return;
        root.dataset.comparison = 'after';
        updateTools();
        setState(endpoints.after, true, () => {
          if (revision !== replayRevision) return;
          replaying = false;
          root.dataset.transitioning = 'false';
          updateTools();
        });
      }, 180);
    });
  }
  function enter(id, motion = true) {
    if (active === id) return;
    cancelReplay();
    active = id;
    focusVisible = true;
    context = false;
    root.dataset.activeStep = id || '';
    root.dataset.focusVisible = 'true';
    intro.dataset.active = String(id === null);
    stepNodes.forEach((node, key) => {
      node.dataset.active = String(key === id);
      const title = node.querySelector('.step-title');
      if (key === id) title.setAttribute('aria-current', 'step');
      else title.removeAttribute('aria-current');
    });
    history.replaceState(null, '', id ? '#' + encodeURIComponent(id) : location.pathname + location.search);
    root.dataset.comparison = 'after';
    setState(pair().after, motion);
  }
  function choose(side) {
    if (!active) return;
    cancelReplay();
    root.dataset.comparison = side;
    setState(pair()[side], false);
    updateTools();
  }
  function setFocus(value) {
    focusVisible = value;
    root.dataset.focusVisible = String(value);
    draw();
    updateTools();
  }
  function updateTools() {
    const endpoints = pair();
    const step = steps.get(active);
    const hasDelta = !!active && endpoints.before !== endpoints.after;
    sideButtons.before.disabled = !hasDelta;
    sideButtons.after.disabled = !hasDelta;
    Object.entries(sideButtons).forEach(([side, button]) => button.setAttribute('aria-pressed', String(side === (root.dataset.comparison || 'after'))));
    replayButton.disabled = !hasDelta || reduced.matches;
    replayButton.setAttribute('aria-busy', String(replaying));
    focusButton.disabled = !(step?.focus?.length || step?.beforeFocus?.length);
    focusButton.setAttribute('aria-pressed', String(focusVisible));
    focusButton.title = focusVisible ? 'Hide focus (H)' : 'Show focus (H)';
    contextButton.disabled = !(step?.view || scenes.get(currentScene)?.view);
    contextButton.setAttribute('aria-pressed', String(context));
    const index = config.steps.findIndex(item => item.id === active);
    previousButton.disabled = !positions.length || index < 0;
    nextButton.disabled = !positions.length || index === config.steps.length - 1;
    previousButton.title = index === 0 ? 'Back to overview' : 'Previous decision';
    caption.textContent = scenes.get(currentScene).label + (index >= 0 ? ' · ' + (index + 1) + ' / ' + config.steps.length : ' · Overview');
    const preview = scenes.get(currentScene).preview;
    openLink.hidden = !preview.openHref;
    if (!openLink.hidden) openLink.href = preview.openHref + (preview.openStateLinks ? '#state=' + encodeURIComponent(resolved) : '');
  }
  function draw() {
    overlay.hidden = !focusVisible || !!sceneTransition;
    const step = steps.get(active);
    const focus = root.dataset.comparison === 'before' ? step?.beforeFocus || step?.focus : step?.focus;
    const retained = new Set();
    const coverage = [];
    let visible = 0;
    (focus || []).forEach((mark, index) => {
      const rect = mark.target ? anchors[mark.target] : mark.rect;
      if (!rect || !view) { coverage.push({ target: mark.target || 'coordinates', visible: 0, missing: true }); return; }
      let { x, y, width, height } = rect;
      if (mark.kind === 'vline') { x += mark.edge === 'right' ? width : 0; width = 0; }
      if (mark.kind === 'hline') { y += mark.edge === 'bottom' ? height : 0; height = 0; }
      const key = index === 0 ? 'primary' : (mark.target || 'rect') + ':' + index;
      retained.add(key);
      let node = marks.get(key);
      if (!node) {
        node = el('div', 'annotation' + (mark.kind === 'vline' || mark.kind === 'hline' ? ' line' : '') + (mark.outline ? ' outline' : ''));
        marks.set(key, node);
        overlay.append(node);
      }
      node.dataset.target = mark.target || 'coordinates';
      node.classList.toggle('line', mark.kind === 'vline' || mark.kind === 'hline');
      const visibleFraction = Math.round(model.coverage({ x, y, width: width || 4 / scale, height: height || 4 / scale }, view) * 10000) / 10000;
      coverage.push({ target: node.dataset.target, visible: visibleFraction, rect: { x, y, width, height } });
      node.classList.toggle('outline', mark.outline === true || (mark.outline !== false && width * height > view.width * view.height * 0.18));
      Object.assign(node.style, {
        left: x + 'px', top: y + 'px',
        width: mark.kind === 'vline' ? 4 / scale + 'px' : width + 'px',
        height: mark.kind === 'hline' ? 4 / scale + 'px' : height + 'px',
        borderRadius: (mark.radius ?? 12) + 'px'
      });
      if (x + Math.max(width, 4) > view.x && y + Math.max(height, 4) > view.y && x < view.x + view.width && y < view.y + view.height) visible += 1;
    });
    for (const [key, node] of marks) if (!retained.has(key)) { node.remove(); marks.delete(key); }
    root.dataset.visibleAnnotations = String(focusVisible ? visible : 0);
    root.dataset.focusCoverage = JSON.stringify(coverage);
    validateFocus(focus);
  }
  function fit(motion = false) {
    fitScheduled = false;
    const inset = (toolbar.offsetHeight ? Math.ceil(surface.clientHeight - toolbar.offsetTop + 8) : 0) + 'px';
    if (preview.style.getPropertyValue('--review-inset') !== inset) preview.style.setProperty('--review-inset', inset);
    const scene = scenes.get(currentScene);
    view = model.viewFor(scene, steps.get(active), mobile.matches, context);
    const cropped = view.width !== scene.canvas.width || view.height !== scene.canvas.height;
    const size = model.fit(stageBody.clientWidth, stageBody.clientHeight, {
      ...view, maxScale: scene.canvas.maxScale || (cropped ? 1.5 : 0.96)
    }, mobile.matches && !expanded);
    scale = size.scale;
    const compact = mobile.matches && !expanded;
    const width = Math.max(1, stageBody.clientWidth - (compact ? 32 : 48));
    const height = Math.max(1, stageBody.clientHeight - (compact ? 32 : 80));
    shell.style.width = width + 'px';
    shell.style.height = height + 'px';
    const transform = `translate(${(width - size.width) / 2 - view.x * scale}px,${(height - size.height) / 2 - view.y * scale}px) scale(${scale})`;
    const clipPath = `inset(${view.y}px ${scene.canvas.width - view.x - view.width}px ${scene.canvas.height - view.y - view.height}px ${view.x}px)`;
    layers.forEach((layer, id) => {
      layer.node.classList.toggle('camera-motion', motion && !reduced.matches);
      if (id === currentScene) Object.assign(layer.node.style, { transform, clipPath, background: scene.canvas.background || 'transparent' });
    });
    overlay.classList.toggle('camera-motion', motion && !reduced.matches);
    Object.assign(overlay.style, { transform, clipPath, width: scene.canvas.width + 'px', height: scene.canvas.height + 'px' });
    overlay.style.setProperty('--mark-stroke', 2 / scale + 'px');
    root.dataset.previewScale = String(scale);
    root.dataset.view = JSON.stringify(view);
    draw();
  }
  function refreshPositions() {
    if (expanded) return;
    const rects = [...stepNodes].map(([id, node]) => {
      const rect = node.getBoundingClientRect();
      const leading = startSpace.getBoundingClientRect().height;
      return { id, top: rect.top + scrollY - leading, bottom: rect.bottom + scrollY - leading };
    });
    const last = rects[rects.length - 1];
    const trailing = endSpace.getBoundingClientRect().top + scrollY - last.bottom - startSpace.getBoundingClientRect().height + Number.parseFloat(getComputedStyle(story).paddingBottom);
    const plan = model.navigationPlan(rects, innerHeight, readingTop(), trailing);
    positions = plan.stops;
    const leading = Math.ceil(plan.startSpace) + 'px';
    if (startSpace.style.height !== leading) startSpace.style.height = leading;
    const height = Math.ceil(plan.endSpace) + 'px';
    if (endSpace.style.height !== height) endSpace.style.height = height;
  }
  function readingTop() { return mobile.matches ? preview.getBoundingClientRect().bottom : 0; }
  function holdSelection() {
    selectionHeld = true;
    cancelAnimationFrame(scrollFrame);
    scrollFrame = null;
    root.dataset.scrolling = 'false';
  }
  function navigate(id, instant = false) {
    const stop = positions.find(item => item.id === id);
    if (!stop) return;
    holdSelection();
    const target = stop.top;
    const job = { start: scrollY, target, time: performance.now(), duration: instant || reduced.matches ? 0 : Math.min(420, Math.max(180, Math.abs(target - scrollY) * 0.15)) };
    navigation = job;
    root.dataset.navigating = 'true';
    enter(id, !instant);
    function advance(time) {
      if (navigation !== job) return;
      const progress = job.duration ? Math.min(1, (time - job.time) / job.duration) : 1;
      scrollTo({ top: job.start + (job.target - job.start) * (1 - Math.pow(1 - progress, 3)), behavior: 'instant' });
      if (progress < 1) requestAnimationFrame(advance);
      else { navigation = null; root.dataset.navigating = 'false'; }
    }
    requestAnimationFrame(advance);
  }
  function move(direction) {
    const index = config.steps.findIndex(step => step.id === active);
    const next = Math.max(-1, Math.min(config.steps.length - 1, index + direction));
    navigate(next < 0 ? null : config.steps[next].id);
  }
  function interrupt() {
    selectionHeld = false;
    navigation = null;
    root.dataset.navigating = 'false';
    onScroll();
  }
  function onScroll() {
    if (navigation || expanded || resizing || selectionHeld) return;
    if (scrollFrame !== null) return;
    root.dataset.scrolling = 'true';
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = null;
      root.dataset.scrolling = 'false';
      if (!navigation && !expanded && !selectionHeld) enter(model.stepAt(positions, scrollY, active));
    });
  }
  function expand(value) {
    expanded = value;
    preview.classList.toggle('expanded', value);
    expandButton.replaceChildren(icon(value ? 'close' : 'expand'));
    expandButton.setAttribute('aria-label', value ? 'Close expanded preview' : 'Expand preview');
    if (value) {
      savedFocus = document.activeElement;
      savedOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      preview.setAttribute('role', 'dialog');
      preview.setAttribute('aria-modal', 'true');
      expandButton.focus({ preventScroll: true });
    } else {
      document.body.style.overflow = savedOverflow;
      preview.removeAttribute('role');
      preview.removeAttribute('aria-modal');
      savedFocus?.focus({ preventScroll: true });
      refreshPositions();
    }
    fit();
  }

  addEventListener('scroll', onScroll, { passive: true });
  // Review controls hold the current decision until the reader scrolls again.
  function retainDecision() {
    holdSelection();
    const selected = active;
    requestAnimationFrame(() => {
      if (active !== selected || navigation) return;
      const node = stepNodes.get(active);
      if (node && !expanded) {
        const rect = node.getBoundingClientRect();
        if (!model.readable({ stepTop: rect.top, stepBottom: rect.bottom, stepHeight: rect.height, readingTop: readingTop(), viewportHeight: innerHeight })) navigate(active, true);
      }
    });
  }
  preview.addEventListener('pointerdown', retainDecision);
  preview.addEventListener('focusin', retainDecision);
  addEventListener('wheel', interrupt, { passive: true });
  addEventListener('touchstart', interrupt, { passive: true });
  addEventListener('pointerdown', event => { if (event.target === document.documentElement) interrupt(); }, { passive: true });
  addEventListener('keydown', event => {
    if (event.key === 'Escape' && expanded) expand(false);
    const scrollKey = ['PageDown', 'PageUp', 'Home', 'End', 'ArrowUp', 'ArrowDown'].includes(event.key) || (event.key === ' ' && !event.target.closest('button,a'));
    if (scrollKey && !event.target.closest('input,textarea,select,[contenteditable]')) interrupt();
    if (event.key.toLowerCase() === 'h' && !event.metaKey && !event.ctrlKey && !event.target.closest('input,textarea,[contenteditable]')) {
      if (!focusButton.disabled) { event.preventDefault(); setFocus(!focusVisible); }
    }
    if (['j', 'k'].includes(event.key.toLowerCase()) && !event.metaKey && !event.ctrlKey && !event.altKey && !event.target.closest('input,textarea,select,[contenteditable]')) {
      event.preventDefault();
      move(event.key.toLowerCase() === 'j' ? 1 : -1);
    }
    if (expanded && event.key === 'Tab') {
      const controls = [...preview.querySelectorAll('button:not(:disabled),a[href],iframe,video')].filter(node => node.getBoundingClientRect().width);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  addEventListener('hashchange', () => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id || steps.has(id)) navigate(id || null, true);
  });
  function onResize() {
    if (resizing) return;
    resizing = true;
    holdSelection();
    const selected = active;
    requestAnimationFrame(() => {
      refreshPositions();
      fit();
      if (selected !== undefined && !expanded) navigate(selected, true);
      resizing = false;
    });
  }
  addEventListener('resize', onResize);
  mobile.addEventListener('change', onResize);
  reduced.addEventListener('change', () => {
    cancelReplay();
    setState(pair()[root.dataset.comparison || 'after'], false);
    updateTools();
  });
  const fitObserver = new ResizeObserver(() => { if (!fitScheduled) { fitScheduled = true; requestAnimationFrame(() => fit()); } });
  fitObserver.observe(stageBody);
  fitObserver.observe(toolbar);
  new ResizeObserver(() => requestAnimationFrame(refreshPositions)).observe(story);
  document.addEventListener('toggle', refreshPositions, true);
  root.dataset.navigating = 'false';
  root.dataset.scrolling = 'false';
  root.dataset.transitioning = 'false';
  root.dataset.focusVisible = 'true';
  root.dataset.comparison = 'after';
  setState(config.baselineState, false);
  updateTools();
  const initial = decodeURIComponent(location.hash.slice(1));
  document.fonts.ready.then(() => {
    refreshPositions();
    if (steps.has(initial)) navigate(initial, true);
    else if (active !== undefined) navigate(active, true);
    else enter(model.stepAt(positions, scrollY));
  });
})();
