const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const gameCanvas = document.getElementById('game');
const hud = document.getElementById('hud');

let instance = null;
let currentElements = [];
let refreshTimer = null;
let revision = 0;
let loadFailed = false;
let originalOverflow = null;
let originalBodySelection = null;
let initializing = false;

function visibleElements() {
  if (motionPreference.matches || document.visibilityState !== 'visible' || !hud.hidden) return [];
  return [...document.querySelectorAll('body > .panel.sheet:not([hidden]), body > .profile:not([hidden])')];
}

function stop() {
  clearInterval(refreshTimer);
  refreshTimer = null;
  instance?.destroy();
  instance = null;
  restoreOverflow(originalOverflow);
  originalOverflow = null;
  restoreInlineStyles(document.body, originalBodySelection);
  originalBodySelection = null;
  currentElements = [];
}

function captureInlineStyles(element, properties) {
  return Object.fromEntries(properties.map((property) => [
    property,
    {
      value: element.style.getPropertyValue(property),
      priority: element.style.getPropertyPriority(property)
    }
  ]));
}

function restoreInlineStyles(element, styles) {
  if (!styles) return;
  for (const [property, { value, priority }] of Object.entries(styles)) {
    if (value) element.style.setProperty(property, value, priority);
    else element.style.removeProperty(property);
  }
}

function restoreOverflow(styles) {
  if (!styles) return;
  for (const [element, values] of styles) {
    restoreInlineStyles(element, values);
  }
}

function sameElements(first, second) {
  return first.length === second.length && first.every((element, index) => element === second[index]);
}

async function sync() {
  const request = ++revision;
  const elements = visibleElements();

  if (!elements.length) {
    stop();
    return;
  }

  if (instance && sameElements(elements, currentElements)) return;
  stop();
  if (loadFailed || initializing) return;

  const savedOverflow = new Map();
  for (const element of elements) {
    savedOverflow.set(element, captureInlineStyles(element, ['overflow', 'overflow-x', 'overflow-y']));
    const cornerRadius = Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
    element.dataset.config = JSON.stringify({
      blurAmount: 0.18,
      refraction: 0.2,
      chromAberration: 0,
      edgeHighlight: 0.08,
      specular: 0.12,
      cornerRadius,
      zRadius: 8,
      opacity: 0.48,
      saturation: 0,
      tintStrength: 0,
      shadowOpacity: 0.08
    });
  }

  originalOverflow = savedOverflow;
  const savedBodySelection = captureInlineStyles(document.body, ['user-select', '-webkit-user-select']);
  originalBodySelection = savedBodySelection;
  initializing = true;
  try {
    const { LiquidGlass } = await import('./vendor/liquidglass.js');
    if (request !== revision) return;

    const nextInstance = await LiquidGlass.init({
      root: document.body,
      glassElements: elements
    });

    if (request !== revision || !sameElements(visibleElements(), elements)) {
      nextInstance.destroy();
      restoreOverflow(savedOverflow);
      restoreInlineStyles(document.body, savedBodySelection);
      return;
    }

    instance = nextInstance;
    currentElements = elements;
    for (const element of elements) {
      const glassCanvas = [...element.children].find((child) => child.tagName === 'CANVAS');
      glassCanvas?.setAttribute('aria-hidden', 'true');
    }
    restoreOverflow(savedOverflow);
    restoreInlineStyles(document.body, savedBodySelection);
    refreshTimer = setInterval(() => instance?.markChanged(gameCanvas), 250);
  } catch (error) {
    restoreOverflow(savedOverflow);
    restoreInlineStyles(document.body, savedBodySelection);
    if (originalOverflow === savedOverflow) originalOverflow = null;
    if (originalBodySelection === savedBodySelection) originalBodySelection = null;
    loadFailed = true;
    console.warn('Liquid glass unavailable; using the CSS backdrop-filter fallback.', error);
  } finally {
    initializing = false;
    if (request !== revision) sync();
  }
}

const observer = new MutationObserver(sync);
observer.observe(document.body, {
  attributes: true,
  attributeFilter: ['hidden'],
  subtree: true
});

document.addEventListener('visibilitychange', sync);
window.addEventListener('pageshow', sync);
window.addEventListener('pagehide', () => {
  revision++;
  stop();
});
if (motionPreference.addEventListener) motionPreference.addEventListener('change', sync);
else motionPreference.addListener(sync);
sync();
