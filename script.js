'use strict';

const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

/* ---------- Header, progress, active section ---------- */

const header = document.querySelector('.site-header');
const progressBar = document.querySelector('.scroll-progress span');
const sections = [...document.querySelectorAll('main > section[id]')];
const navLinks = [...document.querySelectorAll('.nav-link, .nav-cta')];
const heroStage = document.querySelector('#hero-stage');
const heroScene = document.querySelector('.hero-stage .scene-media');
let scrollQueued = false;

function updateActiveSection() {
  const marker = window.innerHeight * 0.35;
  let active = '';

  for (const section of sections) {
    const rect = section.getBoundingClientRect();
    if (rect.top <= marker && rect.bottom > marker) {
      active = section.id;
      break;
    }
  }

  navLinks.forEach((link) => {
    if (link.getAttribute('href') === `#${active}`) {
      link.setAttribute('aria-current', 'location');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

function updateParallax() {
  if (!heroScene || !heroStage || reduceMotion.matches) return;
  const rect = heroStage.getBoundingClientRect();
  if (rect.bottom < 0 || rect.top > window.innerHeight) return;
  const progress = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
  const offset = (progress - 0.5) * 28;
  heroScene.style.setProperty('--parallax', `${offset.toFixed(2)}px`);
}

function updateScroll() {
  scrollQueued = false;
  const y = window.scrollY;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const progress = max > 0 ? Math.min(y / max, 1) : 0;

  header.classList.toggle('is-scrolled', y > 20);
  progressBar.style.transform = `scaleX(${progress})`;
  updateActiveSection();
  updateParallax();
}

function requestScroll() {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(updateScroll);
}

window.addEventListener('scroll', requestScroll, { passive: true });
window.addEventListener('resize', requestScroll);

/* ---------- Navigation drawer ---------- */

const navigation = document.querySelector('#primary-nav');
const navigationHome = navigation.parentElement;
const drawer = document.querySelector('#nav-drawer');
const menuToggle = document.querySelector('.menu-toggle');
const menuClose = document.querySelector('.menu-close');
const mobileNav = window.matchMedia('(max-width: 980px)');

function openMenu() {
  if (!mobileNav.matches || drawer.open) return;
  drawer.showModal();
  root.classList.add('menu-open');
  menuToggle.setAttribute('aria-expanded', 'true');
  menuToggle.setAttribute('aria-label', 'Close menu');
}

function closeMenu() {
  if (drawer.open) drawer.close();
  root.classList.remove('menu-open');
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', 'Open menu');
}

menuToggle.addEventListener('click', openMenu);
menuClose.addEventListener('click', closeMenu);

navigation.addEventListener('click', (event) => {
  if (event.target.closest('a')) closeMenu();
});

drawer.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeMenu();
});

drawer.addEventListener('click', (event) => {
  if (event.target !== drawer) return;
  const bounds = drawer.getBoundingClientRect();
  if (
    event.clientX < bounds.left ||
    event.clientX > bounds.right ||
    event.clientY < bounds.top ||
    event.clientY > bounds.bottom
  ) {
    closeMenu();
  }
});

function syncNavigation() {
  const focusWasInNav = navigation.contains(document.activeElement);
  const focusWasOnControl =
    document.activeElement === menuToggle || drawer.contains(document.activeElement);

  closeMenu();

  if (mobileNav.matches) {
    drawer.append(navigation);
    if (focusWasInNav) menuToggle.focus();
  } else {
    navigationHome.append(navigation);
    if (focusWasOnControl) navigation.querySelector('a').focus();
  }
}

mobileNav.addEventListener('change', syncNavigation);
syncNavigation();

/* ---------- Scroll reveal ---------- */

const revealItems = [...document.querySelectorAll('[data-reveal]')];

if (!('IntersectionObserver' in window) || reduceMotion.matches) {
  revealItems.forEach((item) => item.classList.add('is-revealed'));
} else {
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );

  revealItems.forEach((item) => revealObserver.observe(item));
}

/* Deep links should land with their content already visible. */

const initialTarget = document.getElementById(window.location.hash.slice(1));

if (initialTarget) {
  const targetItems = initialTarget.matches('[data-reveal]')
    ? [initialTarget]
    : [...initialTarget.querySelectorAll('[data-reveal]')];
  targetItems.forEach((item) => item.classList.add('is-revealed'));
}

function releaseJumpStart() {
  root.classList.remove('jump-start');
}

if (root.classList.contains('jump-start')) {
  if (document.readyState === 'complete') {
    requestAnimationFrame(releaseJumpStart);
  } else {
    const fontsReady = Promise.resolve(document.fonts?.ready).catch(() => {});
    const pageReady = new Promise((resolve) => {
      window.addEventListener('load', resolve, { once: true });
    });

    Promise.all([pageReady, fontsReady]).then(() => {
      requestAnimationFrame(() => requestAnimationFrame(releaseJumpStart));
    });
  }
}

/* ---------- Pointer light and hero tilt ---------- */

let pointerFrame = null;
let pointerTarget = null;
let pointerX = 0;
let pointerY = 0;

function paintPointer() {
  pointerFrame = null;
  if (!pointerTarget) return;
  const rect = pointerTarget.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  pointerTarget.style.setProperty('--mx', `${((pointerX - rect.left) / rect.width) * 100}%`);
  pointerTarget.style.setProperty('--my', `${((pointerY - rect.top) / rect.height) * 100}%`);
}

if (finePointer.matches) {
  document.addEventListener(
    'pointermove',
    (event) => {
      if (!(event.target instanceof Element)) return;
      const glass = event.target.closest('.glass');
      if (!glass) return;
      pointerTarget = glass;
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (!pointerFrame) pointerFrame = requestAnimationFrame(paintPointer);
    },
    { passive: true },
  );

  if (heroStage) {
    heroStage.addEventListener(
      'pointermove',
      (event) => {
        if (reduceMotion.matches) return;
        const rect = heroStage.getBoundingClientRect();
        const tx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
        const ty = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
        heroStage.style.setProperty('--tx', tx.toFixed(3));
        heroStage.style.setProperty('--ty', ty.toFixed(3));
      },
      { passive: true },
    );

    heroStage.addEventListener('pointerleave', () => {
      heroStage.style.setProperty('--tx', 0);
      heroStage.style.setProperty('--ty', 0);
    });
  }
}

/* ---------- Example tabs ---------- */

const examples = {
  travel: {
    scene: 'Dusk ridge',
    cardTitle: 'Plan a scenic route',
    cardDescription: 'Trail conditions and route details over a mountain view.',
    meta: 'North ridge route',
    title: 'Keep the destination visible',
    description:
      'Use a translucent panel for brief details like trail status and route actions. The terrain stays present without competing with the text.',
    material: 'Translucent fill · 20px blur',
    purpose: 'Overlay route status without hiding the view',
  },
  weather: {
    scene: 'Cool front',
    cardTitle: '18°\nMostly clear',
    cardDescription: 'Local temperature and conditions at a glance.',
    meta: 'High 21° / Low 12°',
    title: 'Check the forecast',
    description:
      'A light blue surface keeps the forecast readable without hiding the sky behind it.',
    material: 'Cool tint · 16px blur',
    purpose: 'Keep weather details readable',
  },
  focus: {
    scene: 'Quiet hours',
    cardTitle: '25:00\nFocus session',
    cardDescription: 'Only the timer and one clear action.',
    meta: 'Deep work',
    title: 'Focus on one task',
    description:
      'A centered panel keeps attention on the active session while the dimmed backdrop stays quiet behind it.',
    material: 'Centered panel · 24px blur',
    purpose: 'Keep the timer clear of background detail',
  },
};

const tabList = document.querySelector('.tabs');
const tabs = [...document.querySelectorAll('.tab')];
const examplePanel = document.querySelector('#example-panel');
const exampleStage = document.querySelector('#example-stage');
const sceneLabel = document.querySelector('#scene-label');
const cardTitle = document.querySelector('#example-card-title');
const cardDescription = document.querySelector('#example-card-description');
const cardMeta = document.querySelector('#example-card-meta');
const studyTitle = document.querySelector('#study-title');
const studyDescription = document.querySelector('#study-description');
const studyMaterial = document.querySelector('#study-material');
const studyPurpose = document.querySelector('#study-purpose');

function setLines(element, value) {
  element.replaceChildren();
  value.split('\n').forEach((line, index) => {
    if (index) element.append(document.createElement('br'));
    element.append(document.createTextNode(line));
  });
}

function selectExample(key, animate = true) {
  const data = examples[key];
  if (!data) return;

  tabs.forEach((tab) => {
    const selected = tab.dataset.example === key;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected) examplePanel.setAttribute('aria-labelledby', tab.id);
  });

  exampleStage.dataset.example = key;
  sceneLabel.textContent = data.scene;
  setLines(cardTitle, data.cardTitle);
  cardDescription.textContent = data.cardDescription;
  cardMeta.textContent = data.meta;
  studyTitle.textContent = data.title;
  studyDescription.textContent = data.description;
  studyMaterial.textContent = data.material;
  studyPurpose.textContent = data.purpose;

  if (animate && !reduceMotion.matches && examplePanel.animate) {
    examplePanel.animate(
      [
        { opacity: 0.35, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
  }
}

tabList.addEventListener('click', (event) => {
  const tab = event.target.closest('.tab');
  if (tab) selectExample(tab.dataset.example);
});

tabList.addEventListener('keydown', (event) => {
  const current = tabs.indexOf(document.activeElement);
  if (current === -1) return;

  let next = null;
  if (event.key === 'ArrowRight') next = (current + 1) % tabs.length;
  if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length;
  if (event.key === 'Home') next = 0;
  if (event.key === 'End') next = tabs.length - 1;
  if (next === null) return;

  event.preventDefault();
  tabs[next].focus();
  selectExample(tabs[next].dataset.example);
});

/* ---------- Playground ---------- */

const form = document.querySelector('#glass-controls');
const blurInput = document.querySelector('#blur');
const opacityInput = document.querySelector('#opacity');
const liveGlass = document.querySelector('#live-glass');
const playgroundStage = document.querySelector('#playground-stage');
const previewCaption = document.querySelector('#preview-caption');
const cssOutput = document.querySelector('#css-output');
const copyButton = document.querySelector('#copy-css');
const copyLabel = copyButton.querySelector('.copy-label');
const copyStatus = document.querySelector('#copy-status');
const blurValue = document.querySelector('#blur-value');
const opacityValue = document.querySelector('#opacity-value');
const presets = [...document.querySelectorAll('.preset')];

const tints = {
  blue: { rgb: '15 32 57', solid: '#0f2039', label: 'blue' },
  orange: { rgb: '65 35 24', solid: '#412318', label: 'orange' },
  neutral: { rgb: '42 47 56', solid: '#2a2f38', label: 'neutral' },
};

const presetValues = {
  clear: { blur: 6, opacity: 28, tint: 'neutral' },
  frosted: { blur: 24, opacity: 48, tint: 'blue' },
  dense: { blur: 38, opacity: 72, tint: 'orange' },
};

function setRangeFill(input) {
  const min = Number(input.min);
  const max = Number(input.max);
  const percent = ((input.valueAsNumber - min) / (max - min)) * 100;
  input.style.setProperty('--fill', `${percent}%`);
}

function buildRecipe(blur, opacity, color) {
  return `.glass {
  background: ${color.solid};
  color: #f5f7ff;
  border: 1px solid rgb(205 225 255 / 18%);
  border-radius: 20px;
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 16%),
    0 30px 60px -28px rgb(0 0 0 / 70%);
}

@supports (backdrop-filter: blur(1px)) or
  (-webkit-backdrop-filter: blur(1px)) {
  .glass {
    background: rgb(${color.rgb} / ${opacity}%);
    -webkit-backdrop-filter: blur(${blur}px) saturate(150%);
    backdrop-filter: blur(${blur}px) saturate(150%);
  }
}

@media (prefers-reduced-transparency: reduce),
  (prefers-contrast: more) {
  .glass {
    background: ${color.solid};
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}

@media (forced-colors: active) {
  .glass {
    background: Canvas;
    color: CanvasText;
    border-color: CanvasText;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}`;
}

function updateGlass() {
  const blur = blurInput.valueAsNumber;
  const opacity = opacityInput.valueAsNumber;
  const tint = form.querySelector('input[name="tint"]:checked').value;
  const color = tints[tint];

  liveGlass.style.setProperty('--preview-blur', `${blur}px`);
  liveGlass.style.setProperty('--preview-opacity', `${opacity}%`);
  liveGlass.style.setProperty('--preview-rgb', color.rgb);
  liveGlass.style.setProperty('--preview-solid', color.solid);
  playgroundStage.dataset.tint = tint;

  blurValue.value = `${blur}px`;
  opacityValue.value = `${opacity}%`;
  blurInput.setAttribute('aria-valuetext', `${blur} pixels`);
  opacityInput.setAttribute('aria-valuetext', `${opacity} percent`);
  previewCaption.textContent = `${blur}px blur · ${opacity}% fill · ${color.label} tint`;

  setRangeFill(blurInput);
  setRangeFill(opacityInput);

  const matchedPreset = Object.entries(presetValues).find(
    ([, values]) =>
      values.blur === blur && values.opacity === opacity && values.tint === tint,
  );

  presets.forEach((preset) => {
    preset.setAttribute(
      'aria-pressed',
      String(Boolean(matchedPreset) && preset.dataset.preset === matchedPreset[0]),
    );
  });

  cssOutput.textContent = buildRecipe(blur, opacity, color);

  if (copyStatus.textContent !== 'Adjust the controls to update the recipe.') {
    copyStatus.textContent = 'Adjust the controls to update the recipe.';
  }
}

form.addEventListener('input', (event) => {
  if (event.target.matches('input')) updateGlass();
});

form.addEventListener('submit', (event) => event.preventDefault());

form.addEventListener('reset', () => {
  requestAnimationFrame(() => {
    updateGlass();
    copyStatus.textContent = 'Settings reset.';
  });
});

presets.forEach((preset) => {
  preset.addEventListener('click', () => {
    const values = presetValues[preset.dataset.preset];
    if (!values) return;
    blurInput.value = String(values.blur);
    opacityInput.value = String(values.opacity);
    form.querySelector(`input[name="tint"][value="${values.tint}"]`).checked = true;
    updateGlass();
    copyStatus.textContent = `${preset.textContent.trim()} preset applied.`;
  });
});

let copyTimer = 0;

copyButton.addEventListener('click', async () => {
  const recipe = cssOutput.textContent;

  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(recipe);

    copyButton.classList.add('is-copied');
    copyLabel.textContent = 'Copied to clipboard';
    copyStatus.textContent = 'Recipe copied. Paste it into your stylesheet.';

    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      copyButton.classList.remove('is-copied');
      copyLabel.textContent = 'Copy the CSS';
    }, 2600);
  } catch {
    const details = document.querySelector('.code-details');
    details.open = true;
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(cssOutput);
    selection.removeAllRanges();
    selection.addRange(range);
    copyStatus.textContent = 'Clipboard unavailable. The CSS is selected below.';
  }
});

/* ---------- Footer year ---------- */

const year = document.querySelector('#year');
if (year) year.textContent = String(new Date().getFullYear());

/* ---------- Start ---------- */

updateGlass();
updateScroll();
