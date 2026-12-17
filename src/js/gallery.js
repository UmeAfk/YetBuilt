'use strict';

const interiors = [
  ['02', 'Living room'],
  ['01', 'Dining and living'],
  ['03', 'Primary bedroom'],
  ['04', 'Bedroom suite'],
  ['05', 'Guest bedroom'],
  ['07', 'Children’s room']
];

const measurementLabels = ['RERA carpet', 'Balcony', 'Dry balcony', 'Total carpet area'];

const params = new URLSearchParams(location.search);
const requestedFloor = Number(params.get('floor'));
const floor = Object.hasOwn(plans, requestedFloor) ? requestedFloor : 23;
const [,, areas] = plans[floor];
const requestedArea = params.get('area');
const isDuplex = params.get('type') === 'duplex' && (floor === 22 || floor === 23);
const area = isDuplex ? 'East' : areas.includes(requestedArea) ? requestedArea : areas[0];
const unitNumber = floor * 100 + planUnitLocations.indexOf(area) + 1;
const isCombinedWest = unitNumber === 2201;
const [cutsectionFile, dimensionName, customLabel, sharedCutsection] = unitDrawings[unitNumber];
const dimensionFile = dimensionName + '.png';
const residenceLabel = customLabel ?? dimensionName;
const collections = {
  cutsection: [
    ['assets/cutsection/' + cutsectionFile, residenceLabel + (sharedCutsection ? ' · Shared cutsection' : ' · Cutsection')],
    ['assets/dimensions/' + dimensionFile, isCombinedWest ? '3 BHK · Dimensions per flat' : residenceLabel + ' · Dimensions']
  ],
  interiors
};
const backParams = new URLSearchParams({ floor, area });
if (['golden', 'night'].includes(params.get('light'))) backParams.set('light', params.get('light'));
if (params.get('unit') === 'm') backParams.set('unit', 'm');
if (['combined', 'duplex'].includes(params.get('type'))) backParams.set('type', params.get('type'));
document.querySelector('#gallery-back').href = 'floor-plan?' + backParams;
const floorLabel = document.querySelector('#gallery-floor');
floorLabel.textContent = 'Floor ' + floor;

const hero = document.querySelector('#gallery-hero');
const galleryVisual = document.querySelector('.gallery-visual');
const title = document.querySelector('#gallery-title');
const count = document.querySelector('#gallery-count');
const strip = document.querySelector('#gallery-strip');
const categoryButtons = document.querySelectorAll('[data-category]');
const panelToggle = document.querySelector('#gallery-panel-toggle');
const immersiveButton = document.querySelector('#gallery-immersive');
const tourDialog = document.querySelector('#gallery-tour-dialog');
const tourFrame = document.querySelector('#gallery-tour-frame');
const tourLoading = document.querySelector('#gallery-tour-loading');
const dimensionPanel = document.querySelector('#gallery-dimensions');
const dimensionScope = document.querySelector('#dimension-scope');
const dimensionValues = document.querySelector('#dimension-values');
const dimensionUnitButtons = dimensionPanel.querySelectorAll('[data-dimension-unit]');
const tiltControls = document.querySelector('#cutsection-tilt');
const tiltButtons = [...tiltControls.querySelectorAll('[data-tilt]')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let category = 'cutsection';
let activeIndex = 0;
let dimensionUnit = params.get('unit') === 'm' ? 'm' : 'ft';
let swipeStart = null;
let tiltAngle = 0;
let tiltPitch = 0;
let tiltFrame;

function setTilt(yaw = tiltAngle, pitch = tiltPitch) {
  hero.style.setProperty('--cutsection-yaw', Math.max(-12, Math.min(12, yaw)) + 'deg');
  hero.style.setProperty('--cutsection-pitch', Math.max(-8, Math.min(8, pitch)) + 'deg');
}

function resetPointerTilt() {
  cancelAnimationFrame(tiltFrame);
  setTilt();
}

tiltButtons.forEach(button => button.addEventListener('click', () => {
  const direction = Number(button.dataset.tilt);
  if (direction === 0) {
    tiltAngle = tiltPitch = 0;
  } else if (button.dataset.tiltAxis === 'pitch') {
    tiltPitch = Math.max(-8, Math.min(8, tiltPitch + direction * 3));
  } else {
    tiltAngle = Math.max(-12, Math.min(12, tiltAngle + direction * 4));
  }
  resetPointerTilt();
  tiltButtons.forEach(control => {
    const step = Number(control.dataset.tilt);
    const vertical = control.dataset.tiltAxis === 'pitch';
    const angle = vertical ? tiltPitch : tiltAngle;
    const limit = vertical ? 8 : 12;
    control.disabled = step < 0 ? angle === -limit : step > 0 ? angle === limit : false;
  });
}));

galleryVisual.addEventListener('pointermove', event => {
  if (tiltControls.hidden || event.pointerType !== 'mouse' || reducedMotion.matches || event.buttons) return;
  const bounds = galleryVisual.getBoundingClientRect();
  const x = (event.clientX - bounds.left - hero.offsetLeft) / hero.offsetWidth;
  const y = (event.clientY - bounds.top - hero.offsetTop) / hero.offsetHeight;
  if (x < 0 || x > 1 || y < 0 || y > 1) return resetPointerTilt();
  cancelAnimationFrame(tiltFrame);
  tiltFrame = requestAnimationFrame(() => setTilt(tiltAngle + (x - .5) * 16, tiltPitch + (.5 - y) * 10));
});
galleryVisual.addEventListener('pointerleave', resetPointerTilt);
reducedMotion.addEventListener('change', resetPointerTilt);

immersiveButton.addEventListener('click', () => {
  tourDialog.showModal();
  if (!tourFrame.hasAttribute('src')) tourFrame.src = mayfairInteriorTour;
});
tourFrame.addEventListener('load', () => {
  if (!tourFrame.hasAttribute('src')) return;
  tourFrame.classList.add('is-active');
  tourFrame.setAttribute('aria-hidden', 'false');
  tourLoading.hidden = true;
});

panelToggle.addEventListener('click', () => {
  const collapsed = panelToggle.closest('.gallery-console').classList.toggle('is-collapsed');
  panelToggle.setAttribute('aria-expanded', String(!collapsed));
  panelToggle.setAttribute('aria-label', collapsed ? 'Expand gallery controls' : 'Collapse gallery controls');
});

function showPhoto(index) {
  activeIndex = index;
  const canTilt = category === 'cutsection' && index === 0;
  tiltControls.hidden = !canTilt;
  hero.classList.toggle('is-tiltable', canTilt);
  tiltAngle = tiltPitch = 0;
  resetPointerTilt();
  tiltButtons.forEach(button => { button.disabled = false; });
  const [id, label] = collections[category][index];
  const next = photoSource(id);
  if (hero.getAttribute('src') !== next) hero.src = next;
  hero.alt = label;
  title.textContent = label;
  count.textContent = (index + 1) + ' / ' + collections[category].length;
  updateMeasurements();
  Array.from(strip.children).forEach((button, position) => {
    button.setAttribute('aria-pressed', String(position === index));
  });
  const thumbnail = strip.children[index];
  if (!thumbnail) return;
  const bounds = strip.getBoundingClientRect();
  const thumbnailBounds = thumbnail.getBoundingClientRect();
  if (thumbnailBounds.left < bounds.left) strip.scrollLeft += thumbnailBounds.left - bounds.left;
  if (thumbnailBounds.right > bounds.right) strip.scrollLeft += thumbnailBounds.right - bounds.right;
}

function photoSource(id, thumbnail = false) {
  if (category === 'cutsection') return id;
  return 'assets/gallery/' + category + '-' + id + (thumbnail ? '-thumb' : '') + '.jpg';
}

function updateMeasurements() {
  const values = category === 'cutsection' ? measurements[dimensionFile] : null;
  dimensionPanel.hidden = !values;
  const scope = values && isCombinedWest ? 'Per 3 BHK flat'
    : values === duplexMeasurements ? 'Combined duplex measurements'
    : values === estimatedFourHalfMeasurements ? 'Estimated areas' : '';
  dimensionScope.textContent = scope;
  dimensionScope.hidden = !scope;
  dimensionValues.replaceChildren();
  if (!values) return;
  dimensionUnitButtons.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.dimensionUnit === dimensionUnit));
  });
  values.forEach(([metres, feet], index) => {
    const label = document.createElement('dt');
    const value = document.createElement('dd');
    label.textContent = measurementLabels[index];
    value.textContent = dimensionUnit === 'm' ? metres + ' m²' : feet + ' ft²';
    dimensionValues.append(label, value);
  });
}

function stepPhoto(step) {
  const length = collections[category].length;
  showPhoto((activeIndex + step + length) % length);
}

function showCollection(nextCategory) {
  category = nextCategory;
  const isCutsection = category === 'cutsection';
  galleryVisual.classList.toggle('is-cutsection', isCutsection);
  immersiveButton.hidden = isCutsection;
  strip.hidden = isCutsection;
  categoryButtons.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.category === category));
  });
  strip.replaceChildren();
  if (!isCutsection) collections[category].forEach(([id, label], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', label);
    const image = new Image();
    image.src = photoSource(id, true);
    image.alt = '';
    button.append(image);
    button.addEventListener('click', () => showPhoto(index));
    strip.append(button);
  });
  showPhoto(0);
}

hero.addEventListener('load', () => {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    hero.getAnimations().forEach(animation => animation.cancel());
    hero.animate([{ opacity: .68 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
  }
});

categoryButtons.forEach(button => {
  button.addEventListener('click', () => showCollection(button.dataset.category));
});
dimensionUnitButtons.forEach(button => {
  button.addEventListener('click', () => {
    dimensionUnit = button.dataset.dimensionUnit;
    updateMeasurements();
  });
});
document.querySelectorAll('.gallery-pagination [data-step]').forEach(button => {
  button.addEventListener('click', () => stepPhoto(Number(button.dataset.step)));
});
galleryVisual.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch' || !event.isPrimary) return;
  swipeStart = {id: event.pointerId, x: event.clientX, y: event.clientY};
});
galleryVisual.addEventListener('pointerup', event => {
  if (swipeStart?.id !== event.pointerId) return;
  const horizontal = event.clientX - swipeStart.x;
  const vertical = event.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.abs(horizontal) < 48 || Math.abs(horizontal) < Math.abs(vertical) * 1.4) return;
  stepPhoto(horizontal < 0 ? 1 : -1);
});
galleryVisual.addEventListener('pointercancel', () => { swipeStart = null; });
strip.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  stepPhoto(event.key === 'ArrowRight' ? 1 : -1);
  strip.children[activeIndex].focus();
});

showCollection(category);
