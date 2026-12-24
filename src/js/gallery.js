'use strict';

(() => {

const interiors = [
  ['02', 'Living room'],
  ['01', 'Dining and living'],
  ['03', 'Primary bedroom'],
  ['04', 'Bedroom suite'],
  ['05', 'Guest bedroom'],
  ['07', 'Children’s room']
];

const params = new URLSearchParams(location.search);
normalizePlanRequest(params);
const requestedFloor = Number(params.get('floor'));
const floor = Object.hasOwn(plans, requestedFloor) ? requestedFloor : 23;
const [,, areas] = plans[floor];
const requestedArea = params.get('area');
const isDuplex = params.get('type') === 'duplex' && (floor === 22 || floor === 23);
const area = isDuplex ? 'East' : areas.includes(requestedArea) ? requestedArea : areas[0];
const unitNumber = getPlanUnitNumber(floor, area);
if (!unitDrawings[unitNumber]) {
  const planParams = new URLSearchParams(params);
  planParams.set('floor', floor);
  planParams.set('area', area);
  location.replace('floor-plan?' + planParams);
  return;
}
const drawing = unitDrawings[unitNumber];
const mediaViews = [];
for (let index = 0; index < Math.max(drawing.cutsections.length, drawing.dimensions.length); index++) {
  const variant = index ? ' · Variant ' + index : '';
  for (const [folder, files, label] of [
    ['cutsection', drawing.cutsections, 'Cutsection'],
    ['dimensions', drawing.dimensions, 'Dimensions']
  ]) {
    const file = files[index];
    if (!file) continue;
    mediaViews.push(['assets/' + folder + '/' + file, drawing.label + ' · ' + label + variant]);
  }
}
const collections = {
  cutsection: mediaViews,
  interiors
};
if (!drawing.cutsections.length) {
  document.querySelector('[data-category="cutsection"]').textContent = 'Dimensions';
}
const backParams = new URLSearchParams({ floor, area });
if (['golden', 'night'].includes(params.get('light'))) backParams.set('light', params.get('light'));
if (params.get('unit') === 'm') backParams.set('unit', 'm');
if (['combined', 'duplex'].includes(params.get('type'))) backParams.set('type', params.get('type'));
document.querySelector('#gallery-back').href = 'floor-plan?' + backParams;
const floorLabel = document.querySelector('#gallery-floor');
floorLabel.textContent = 'Unit ' + getPlanUnitLabel(floor, area);
document.title = 'Unit ' + unitNumber + ' · Cutsections and interiors · Mayfair';

const hero = document.querySelector('#gallery-hero');
const galleryVisual = document.querySelector('.gallery-visual');
const imageError = document.querySelector('#gallery-image-error');
const imageRetry = document.querySelector('#gallery-image-retry');
const northIndicator = document.querySelector('#gallery-north');
const northBearings = { up: [0, 32, 11], right: [90, 57, 36], left: [-90, 7, 36] };
const northBearing = northBearings[drawing.north];
if (northBearing) {
  const [angle, x, y] = northBearing;
  northIndicator.dataset.direction = drawing.north;
  northIndicator.setAttribute('aria-label', `Unit ${getPlanUnitLabel(floor, area)}: north faces ${drawing.north}`);
  northIndicator.querySelector('.north-needle').setAttribute('transform', `rotate(${angle} 32 32)`);
  northIndicator.querySelector('.north-label').setAttribute('x', x);
  northIndicator.querySelector('.north-label').setAttribute('y', y);
}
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
if ([2203, 2303].includes(unitNumber)) {
  dimensionPanel.querySelector('h2').textContent = 'Combined duplex area';
  dimensionPanel.setAttribute('aria-label', 'Combined duplex area measurements');
}
const dimensionValues = document.querySelector('#dimension-values');
const dimensionUnitButtons = dimensionPanel.querySelectorAll('[data-dimension-unit]');
const motionHint = document.querySelector('#cutsection-motion-hint');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mobileGalleryLayout = matchMedia(mobileLayoutQuery);
let suppressImageClickUntil = 0;
let category = 'cutsection';
let activeIndex = 0;
let dimensionUnit = params.get('unit') === 'm' ? 'm' : 'ft';
let swipeStart = null;
let tiltFrame;
let orientationOrigin = null;
let orientationListening = false;
let motionPermissionRequested = false;
let motionPermission = typeof window.DeviceOrientationEvent?.requestPermission === 'function' ? 'prompt' : 'granted';
// Firefox exposes the legacy event even where orientation sensors are
// deprecated. Touch dragging and keyboard tilt remain available there.
const supportsDeviceTilt = 'RelativeOrientationSensor' in window
  || typeof window.DeviceOrientationEvent?.requestPermission === 'function';

function canTilt() {
  return category === 'cutsection' && collections.cutsection[activeIndex][0].startsWith('assets/cutsection/')
    && !mobileGalleryLayout.matches && !hero.hidden;
}

function showsDimensionNorth() {
  return Boolean(northBearing && category === 'cutsection'
    && collections.cutsection[activeIndex][0].startsWith('assets/dimensions/'));
}

function setTilt(yaw = 0, pitch = 0) {
  hero.style.setProperty('--cutsection-yaw', Math.max(-12, Math.min(12, yaw)) + 'deg');
  hero.style.setProperty('--cutsection-pitch', Math.max(-8, Math.min(8, pitch)) + 'deg');
}

function resetTilt() {
  cancelAnimationFrame(tiltFrame);
  orientationOrigin = null;
  setTilt();
}

function queueTilt(yaw, pitch) {
  cancelAnimationFrame(tiltFrame);
  tiltFrame = requestAnimationFrame(() => {
    if (canTilt() && !document.hidden) setTilt(yaw, pitch);
  });
}

function handleOrientation(event) {
  if (!canTilt() || reducedMotion.matches || document.hidden || swipeStart?.tilting) return;
  if (!Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
  if (!orientationOrigin) orientationOrigin = { beta: event.beta, gamma: event.gamma };
  const beta = (event.beta - orientationOrigin.beta + 540) % 360 - 180;
  const gamma = (event.gamma - orientationOrigin.gamma + 540) % 360 - 180;
  const angle = (screen.orientation?.angle ?? 0) * Math.PI / 180;
  // Rotate sensor axes into screen space, including landscape tablets.
  queueTilt((gamma * Math.cos(angle) + beta * Math.sin(angle)) * .55,
    -(beta * Math.cos(angle) - gamma * Math.sin(angle)) * .4);
}

function syncOrientation() {
  const enabled = supportsDeviceTilt && canTilt() && !reducedMotion.matches && !document.hidden
    && window.isSecureContext && 'DeviceOrientationEvent' in window && motionPermission === 'granted';
  if (enabled && !orientationListening) window.addEventListener('deviceorientation', handleOrientation, { passive: true });
  if (!enabled && orientationListening) window.removeEventListener('deviceorientation', handleOrientation);
  orientationListening = Boolean(enabled);
  resetTilt();
}

async function enableDeviceTilt() {
  if (!canTilt() || reducedMotion.matches || !window.isSecureContext || motionPermissionRequested) return;
  if (typeof window.DeviceOrientationEvent?.requestPermission !== 'function') return;
  motionPermissionRequested = true;
  try {
    motionPermission = await window.DeviceOrientationEvent.requestPermission();
  } catch {
    motionPermission = 'denied';
  }
  syncOrientation();
}

function openCurrentImage() {
  if (performance.now() < suppressImageClickUntil || hero.hidden || !hero.complete || !hero.naturalWidth) return;
  if (MayfairDimensions.openFullscreen(northIndicator)) return;
  const overlay = northIndicator.hasAttribute('hidden') ? null : northIndicator.cloneNode(true);
  overlay?.removeAttribute('id');
  openMobileImageView({ src: hero.src, alt: hero.alt, overlay });
}
galleryVisual.addEventListener('click', event => {
  if (event.target.closest('button')) return;
  if (mobileGalleryLayout.matches) openCurrentImage();
  else enableDeviceTilt();
});

galleryVisual.addEventListener('pointermove', event => {
  if (!canTilt()) return;
  if (event.pointerType === 'touch' && swipeStart?.id === event.pointerId && swipeStart.tilting) {
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    // Horizontal dragging adjusts both axes; vertical gestures still scroll the page.
    if (Math.abs(dx) > 8) queueTilt(dx / Math.max(1, hero.offsetWidth) * 36, -dy / Math.max(1, hero.offsetHeight) * 24);
    return;
  }
});
galleryVisual.addEventListener('pointerleave', resetTilt);
reducedMotion.addEventListener('change', syncOrientation);
document.addEventListener('visibilitychange', syncOrientation);
if (screen.orientation?.addEventListener) screen.orientation.addEventListener('change', resetTilt);
else window.addEventListener('resize', resetTilt);
window.addEventListener('pagehide', () => {
  window.removeEventListener('deviceorientation', handleOrientation);
  orientationListening = false;
  resetTilt();
});
window.addEventListener('pageshow', syncOrientation);
hero.addEventListener('keydown', event => {
  if (mobileGalleryLayout.matches && ['Enter', ' '].includes(event.key)) {
    event.preventDefault();
    openCurrentImage();
    return;
  }
  if (!canTilt()) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    enableDeviceTilt();
    return;
  }
  if (event.key === 'Escape') return resetTilt();
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
  event.preventDefault();
  const yaw = parseFloat(hero.style.getPropertyValue('--cutsection-yaw')) || 0;
  const pitch = parseFloat(hero.style.getPropertyValue('--cutsection-pitch')) || 0;
  setTilt(yaw + (event.key === 'ArrowLeft' ? -4 : event.key === 'ArrowRight' ? 4 : 0),
    pitch + (event.key === 'ArrowUp' ? 3 : event.key === 'ArrowDown' ? -3 : 0));
});

immersiveButton.addEventListener('click', () => {
  // Only name optional permissions that the browser recognizes. Unknown
  // directives generate warnings in Firefox even before the tour is opened.
  const permissions = ['fullscreen'];
  const policy = document.permissionsPolicy ?? document.featurePolicy;
  try {
    const supported = policy?.features?.() ?? [];
    for (const feature of ['accelerometer', 'gyroscope', 'magnetometer', 'xr-spatial-tracking']) {
      if (supported.includes(feature)) permissions.push(feature);
    }
  } catch { /* Fullscreen and pointer navigation still work without sensors. */ }
  tourFrame.setAttribute('allow', permissions.join('; '));
  tourDialog.showModal();
  if (!tourFrame.hasAttribute('src')) tourFrame.src = mayfairInteriorTour;
});
tourDialog.addEventListener('close', () => {
  tourFrame.removeAttribute('src');
  tourFrame.classList.remove('is-active');
  tourFrame.setAttribute('aria-hidden', 'true');
  tourLoading.hidden = false;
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
  hero.hidden = false;
  imageError.hidden = true;
  northIndicator.toggleAttribute('hidden', !showsDimensionNorth());
  hero.classList.toggle('is-tiltable', canTilt());
  motionHint.hidden = !canTilt();
  hero.tabIndex = canTilt() || mobileGalleryLayout.matches ? 0 : -1;
  if (canTilt()) hero.setAttribute('aria-describedby', 'cutsection-motion-hint');
  else hero.removeAttribute('aria-describedby');
  swipeStart = null;
  syncOrientation();
  const [id, label] = collections[category][index];
  const next = photoSource(id);
  if (hero.getAttribute('src') !== next || (hero.complete && !hero.naturalWidth)) hero.src = next;
  MayfairDimensions.update(category === 'cutsection' ? id : '');
  hero.alt = label;
  if (mobileGalleryLayout.matches) {
    hero.setAttribute('role', 'button');
    hero.setAttribute('aria-label', `Enlarge ${label}`);
    hero.setAttribute('aria-haspopup', 'dialog');
  } else {
    hero.removeAttribute('role');
    hero.removeAttribute('aria-label');
    hero.removeAttribute('aria-haspopup');
  }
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
  if (category === 'cutsection') return MayfairDimensions.sourceFor(id);
  return 'assets/gallery/' + category + '-' + id + (thumbnail ? '-thumb' : '') + '.jpg';
}

function updateMeasurements() {
  const values = category === 'cutsection' ? unitMeasurements[unitNumber] : null;
  dimensionPanel.hidden = !values;
  renderAreaMeasurements(dimensionValues, values, dimensionUnit);
  if (!values) return;
  dimensionUnitButtons.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.dimensionUnit === dimensionUnit));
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
    button.addEventListener('click', () => {
      showPhoto(index);
      if (mobileGalleryLayout.matches) openCurrentImage();
    });
    strip.append(button);
  });
  showPhoto(0);
}

hero.addEventListener('load', () => {
  hero.hidden = false;
  imageError.hidden = true;
  northIndicator.toggleAttribute('hidden', !showsDimensionNorth());
  syncOrientation();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    hero.getAnimations().forEach(animation => animation.cancel());
    hero.animate([{ opacity: .68 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
  }
});

hero.addEventListener('error', () => {
  hero.hidden = true;
  imageError.hidden = false;
  northIndicator.setAttribute('hidden', '');
  syncOrientation();
});

imageRetry.addEventListener('click', () => {
  hero.hidden = false;
  imageError.hidden = true;
  hero.src = photoSource(collections[category][activeIndex][0]);
});

categoryButtons.forEach(button => {
  button.addEventListener('click', () => showCollection(button.dataset.category));
});
dimensionUnitButtons.forEach(button => {
  button.addEventListener('click', () => {
    dimensionUnit = button.dataset.dimensionUnit;
    if (dimensionUnit === 'm') backParams.set('unit', 'm');
    else backParams.delete('unit');
    document.querySelector('#gallery-back').href = 'floor-plan?' + backParams;
    history.replaceState(null, '', location.pathname + '?' + backParams);
    updateMeasurements();
  });
});
document.querySelectorAll('.gallery-pagination [data-step]').forEach(button => {
  button.addEventListener('click', () => stepPhoto(Number(button.dataset.step)));
});
galleryVisual.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch' || !event.isPrimary) return;
  swipeStart = {id: event.pointerId, x: event.clientX, y: event.clientY, tilting: canTilt() && !reducedMotion.matches};
});
galleryVisual.addEventListener('pointerup', event => {
  if (swipeStart?.id !== event.pointerId) return;
  if (swipeStart.tilting) {
    swipeStart = null;
    resetTilt();
    return;
  }
  const horizontal = event.clientX - swipeStart.x;
  const vertical = event.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.max(Math.abs(horizontal), Math.abs(vertical)) > 12) suppressImageClickUntil = performance.now() + 500;
  if (Math.abs(horizontal) < 48 || Math.abs(horizontal) < Math.abs(vertical) * 1.4) return;
  stepPhoto(horizontal < 0 ? 1 : -1);
});
galleryVisual.addEventListener('pointercancel', () => {
  suppressImageClickUntil = performance.now() + 500;
  swipeStart = null; resetTilt();
});
strip.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  stepPhoto(event.key === 'ArrowRight' ? 1 : -1);
  strip.children[activeIndex].focus();
});

showCollection(category);
mobileGalleryLayout.addEventListener('change', () => {
  document.querySelector('#mobile-image-viewer[open]')?.close();
  showPhoto(activeIndex);
});

})();
