export function probe() {
  const root = document.getElementById('walkthrough');
  const step = document.querySelector('[data-active="true"]');
  const preview = document.querySelector('.preview');
  const rect = step?.getBoundingClientRect();
  return {
    active: root?.dataset.activeStep || null,
    state: root?.dataset.state,
    scene: root?.dataset.scene,
    rendered: root?.dataset.renderedState,
    settled: root?.dataset.previewSettled,
    transitioning: root?.dataset.transitioning,
    navigating: root?.dataset.navigating,
    scrolling: root?.dataset.scrolling,
    scrollTop: scrollY,
    maxScroll: document.documentElement.scrollHeight - innerHeight,
    focusVisible: root?.dataset.focusVisible,
    annotations: document.querySelectorAll('.annotation').length,
    visibleAnnotations: Number(root?.dataset.visibleAnnotations || 0),
    cameraScrollX: document.querySelector('.canvas-shell')?.scrollLeft || 0,
    cameraScrollY: document.querySelector('.canvas-shell')?.scrollTop || 0,
    error: root?.dataset.previewError || null,
    errors: JSON.parse(root?.dataset.previewErrors || '[]'),
    errorHistory: JSON.parse(root?.dataset.previewErrorHistory || '[]'),
    focusCoverage: JSON.parse(root?.dataset.focusCoverage || '[]'),
    view: JSON.parse(root?.dataset.view || 'null'),
    scale: Number(root?.dataset.previewScale || 0),
    overflow: document.documentElement.scrollWidth > innerWidth,
    stepTop: rect?.top, stepBottom: rect?.bottom, stepHeight: rect?.height,
    readingTop: innerWidth < 768 ? preview?.getBoundingClientRect().bottom : 0,
    viewportWidth: innerWidth, viewportHeight: innerHeight
  };
}
