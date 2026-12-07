'use strict';

const planAreas = {
  North: '1214,402 1402,402 1402,506 1505,506 1505,402 1867,402 1867,428 2069,428 2069,521 2145,521 2145,462 2365,462 2365,747 2269,747 2269,879 2067,879 2067,999 1443,999 1443,841 1214,841',
  East: '2565,458 2967,458 2967,912 3013,912 3013,2175 2563,2175 2563,1606 2350,1606 2350,1410 2520,1410 2520,1225 2350,1225 2350,1025 2565,1025',
  South: '1214,1780 1728,1780 1728,1588 2156,1588 2156,1780 2563,1780 2563,2216 2356,2216 2356,2294 1524,2294 1524,2216 1214,2216',
  West: '777,459 1214,459 1214,1028 1313,1028 1313,1225 1214,1225 1214,1410 1313,1410 1313,1606 1214,1606 1214,2175 777,2175'
};
const floor20Areas = {
  North: '1420,512 1505,512 1505,402 1867,402 1867,428 2069,428 2069,521 2145,521 2145,462 2365,462 2365,747 2269,747 2269,879 2067,879 2067,999 1443,999 1443,841 1420,841',
  West: '777,459 1214,459 1214,402 1403,402 1403,512 1420,512 1420,795 1214,795 1214,1028 1313,1028 1313,1225 1214,1225 1214,1410 1313,1410 1313,1606 1214,1606 1214,2175 777,2175'
};
// Sample areas are stored in square metres and converted for display.
const areaDetails = {
  North: { carpet: 148.5 },
  East: { carpet: 186.3 },
  South: { carpet: 155.7 },
  West: { carpet: 172.4 }
};
const unitLocations = {
  West: [980, 1290],
  North: [1680, 640],
  East: [2820, 620],
  South: [1890, 1970]
};

const params = new URLSearchParams(location.search);
const requestedFloor = Number(params.get('floor'));
let floor = Object.hasOwn(plans, requestedFloor) ? requestedFloor : 23;
const hasEastDuplex = floor === 22 || floor === 23;
let duplexMode = hasEastDuplex && params.get('type') === 'duplex';
const returnParams = new URLSearchParams({ floor });
if (params.get('light') === 'night') returnParams.set('light', 'night');
if (['combined', 'duplex'].includes(params.get('type'))) returnParams.set('type', params.get('type'));

const svgNamespace = 'http://www.w3.org/2000/svg';
const planTitle = document.querySelector('#plan-title');
const planOutline = document.querySelector('#plan-outline');
const furnishedPlan = document.querySelector('#furnished-plan');
const planReveals = document.querySelector('#plan-reveals');
const areaList = document.querySelector('#plan-area-list');
const areaRows = new Map();
const unitButtons = document.querySelectorAll('.plan-measurement [data-unit]');
const exploreButton = document.querySelector('#explore-floor-render');
const requestedArea = params.get('area');
let selectedArea = plans[floor][2].includes(requestedArea)
  ? requestedArea
  : duplexMode ? 'East' : null;
if (duplexMode) selectedArea = 'East';
let hoveredArea = null;
let focusedArea = null;
let unit = params.get('unit') === 'm' ? 'm' : 'ft';
const backToTower = document.querySelector('#back-to-tower');
backToTower.href = './?' + returnParams;
document.title = 'Floor ' + floor + ' plan · Mayfair';

const floorSelect = document.querySelector('#plan-floor-select');
function populateFloorOptions() {
  floorSelect.replaceChildren();
  floorSelect.parentElement.classList.toggle('is-duplex', duplexMode);
  floorSelect.parentElement.querySelector('.duplex-floor-label').hidden = !duplexMode;
  floorSelect.setAttribute('aria-label', duplexMode ? 'Choose duplex level, floors 22 and 23' : 'Choose floor');
  const levels = duplexMode ? [23, 22] : Object.keys(plans).map(Number).reverse();
  for (const level of levels) {
    floorSelect.add(new Option('Floor ' + level, level, false, level === floor));
  }
}
populateFloorOptions();
floorSelect.addEventListener('change', () => {
  const nextFloor = Number(floorSelect.value);
  if (hasEastDuplex && [22, 23].includes(nextFloor)) {
    switchDuplexFloor(nextFloor);
    return;
  }
  const next = new URLSearchParams(returnParams);
  next.set('floor', floorSelect.value);
  if (unit === 'm') next.set('unit', unit);
  location.search = next.toString();
});

if (hasEastDuplex) {
  for (const nextFloor of [22, 23]) {
    if (nextFloor === floor) continue;
    for (const filename of plans[nextFloor].slice(0, 2)) {
      const image = new Image();
      image.src = 'assets/plans/' + filename;
    }
  }
}

function switchDuplexFloor(nextFloor) {
  if (!hasEastDuplex || nextFloor === floor) return;
  floor = nextFloor;
  duplexMode = true;
  selectedArea = 'East';
  hoveredArea = null;
  focusedArea = null;
  populateFloorOptions();
  returnParams.set('floor', String(floor));
  returnParams.set('type', 'duplex');
  backToTower.href = './?' + returnParams;
  const next = new URLSearchParams(returnParams);
  next.set('area', 'East');
  if (unit === 'm') next.set('unit', unit);
  history.replaceState(null, '', location.pathname + '?' + next);
  document.title = 'Floor ' + floor + ' plan · Mayfair';
  renderPlan();
  const visual = document.querySelector('#plan-image');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    visual.getAnimations().forEach(animation => animation.cancel());
    visual.animate([{ opacity: .72 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
  }
}

const panelToggle = document.querySelector('#plan-panel-toggle');
panelToggle.addEventListener('click', () => {
  const collapsed = panelToggle.closest('.plan-console').classList.toggle('is-collapsed');
  panelToggle.setAttribute('aria-expanded', String(!collapsed));
  panelToggle.setAttribute('aria-label', collapsed ? 'Expand plan details' : 'Collapse plan details');
});

function addSvg(parent, tag, attributes) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  parent.append(element);
  return element;
}

function formatArea(squareMetres, displayUnit) {
  if (displayUnit === 'm') return squareMetres.toFixed(1) + ' m²';
  return Math.round(squareMetres * 10.7639104167).toLocaleString('en-US') + ' ft²';
}

function updateAreaRows() {
  const area = hoveredArea ?? focusedArea ?? selectedArea;
  exploreButton.hidden = selectedArea === null;
  for (const [name, {row, value, hotspot, group}] of areaRows) {
    const selected = name === selectedArea;
    row.classList.toggle('on', name === area);
    group.classList.toggle('is-active', name === area);
    row.setAttribute('aria-pressed', String(selected));
    hotspot.setAttribute('aria-pressed', String(selected));
    value.textContent = formatArea(areaDetails[name].carpet, unit);
  }
  for (const button of unitButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.unit === unit));
  }
}

exploreButton.addEventListener('click', () => {
  if (selectedArea === null) return;
  const next = new URLSearchParams(returnParams);
  next.set('area', selectedArea);
  if (unit === 'm') next.set('unit', unit);
  location.href = 'gallery?' + next;
});

const tours = {
  interior: 'https://tour.panoee.net/699e855037fc1eaf248a58a4/69a13a05b16f6a4a85194f70',
  exterior: 'https://tour.panoee.net/6a0d8aa91700bd36075d6598/scene-103_1-1'
};
const immersiveDialog = document.querySelector('#immersive-dialog');
const immersiveLoading = document.querySelector('#immersive-loading');
const tourButtons = document.querySelectorAll('[data-tour]');
const tourFrames = Object.fromEntries([...document.querySelectorAll('[data-frame]')].map(frame => [frame.dataset.frame, frame]));
const loadedTours = new Set();
let activeTour = null;
let requestedTour = null;

function preloadTour(kind) {
  const frame = tourFrames[kind];
  if (!frame.hasAttribute('src')) frame.src = tours[kind];
}

function activateTour(kind) {
  activeTour = kind;
  for (const [name, frame] of Object.entries(tourFrames)) {
    const active = name === kind;
    frame.classList.toggle('is-active', active);
    frame.setAttribute('aria-hidden', String(!active));
  }
  immersiveLoading.hidden = true;
}

function showTour(kind) {
  requestedTour = kind;
  tourButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.tour === kind)));
  preloadTour(kind);
  if (loadedTours.has(kind)) {
    activateTour(kind);
  } else {
    immersiveLoading.textContent = 'Loading ' + kind + ' view…';
    immersiveLoading.classList.toggle('over-view', activeTour !== null);
    immersiveLoading.hidden = false;
  }
}

document.querySelector('#immersive-view').addEventListener('click', () => {
  immersiveDialog.showModal();
  showTour(activeTour ?? 'interior');
});
tourButtons.forEach(button => button.addEventListener('click', () => {
  if (button.getAttribute('aria-pressed') !== 'true') showTour(button.dataset.tour);
}));
document.querySelector('#immersive-close').addEventListener('click', () => immersiveDialog.close());
for (const [kind, frame] of Object.entries(tourFrames)) {
  frame.addEventListener('load', () => {
    loadedTours.add(kind);
    if (immersiveDialog.open && requestedTour === kind) activateTour(kind);
    if (kind === 'interior') preloadTour('exterior');
  });
}
immersiveDialog.addEventListener('close', () => {
  requestedTour = null;
  immersiveLoading.hidden = true;
});

const warmTours = () => preloadTour('interior');
if (document.readyState === 'complete') {
  if ('requestIdleCallback' in window) requestIdleCallback(warmTours, { timeout: 1500 });
  else setTimeout(warmTours, 500);
} else {
  window.addEventListener('load', () => {
    if ('requestIdleCallback' in window) requestIdleCallback(warmTours, { timeout: 1500 });
    else setTimeout(warmTours, 500);
  }, { once: true });
}

for (const button of unitButtons) {
  button.addEventListener('click', () => {
    unit = button.dataset.unit;
    updateAreaRows();
  });
}

function renderPlan() {
  const [outline, furnished, areas] = plans[floor];
  planTitle.textContent = 'Floor ' + floor + ' plan';
  placePlanImage(planOutline, floor, outline);
  placePlanImage(furnishedPlan, floor, furnished);
  planReveals.replaceChildren();
  areaList.replaceChildren();
  areaRows.clear();

  const locations = Object.keys(unitLocations);
  const visibleAreas = duplexMode ? ['East'] : locations;
  const unitNumber = area => floor * 100 + locations.indexOf(area) + 1;
  for (const area of visibleAreas) {
    const unitName = 'Unit ' + unitNumber(area);
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'unit-option';
    const name = document.createElement('strong');
    name.textContent = unitName;
    const value = document.createElement('span');
    value.className = 'home-area';
    areaList.append(row);

    if (!areas.includes(area)) {
      row.disabled = true;
      row.setAttribute('aria-label', unitName + ', furnished view unavailable');
      value.textContent = '—';
      row.append(name, value);
      continue;
    }

    const points = (floor === 20 && floor20Areas[area]) || planAreas[area];
    const group = document.createElementNS(svgNamespace, 'g');
    group.classList.add('plan-reveal');
    if (hasEastDuplex && area === 'East') group.classList.add('is-duplex');
    const clipId = 'plan-area-' + area.toLowerCase();
    const clip = document.createElementNS(svgNamespace, 'clipPath');
    clip.id = clipId;
    addSvg(clip, 'polygon', { points });
    group.append(clip);
    addSvg(group, 'use', {
      href: '#furnished-plan', class: 'plan-furnishing', 'clip-path': 'url(#' + clipId + ')'
    });

    const hotspot = document.createElementNS(svgNamespace, 'polygon');
    hotspot.classList.add('plan-area');
    hotspot.setAttribute('points', points);
    hotspot.setAttribute('role', 'button');
    hotspot.setAttribute('tabindex', '0');
    hotspot.setAttribute('aria-label', hasEastDuplex && area === 'East'
      ? unitName + ' duplex, ' + (floor === 22 ? 'lower' : 'upper') + ' level. Double click to switch levels'
      : unitName);
    hotspot.setAttribute('aria-pressed', 'false');
    hotspot.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      hoveredArea = area;
      updateAreaRows();
    });
    hotspot.addEventListener('pointerleave', () => {
      if (hoveredArea === area) hoveredArea = null;
      updateAreaRows();
    });
    hotspot.addEventListener('focus', () => {
      if (!hotspot.matches(':focus-visible')) return;
      focusedArea = area;
      updateAreaRows();
    });
    hotspot.addEventListener('blur', () => {
      if (focusedArea === area) focusedArea = null;
      updateAreaRows();
    });
    let pointerType = 'mouse';
    let lastTouch = 0;
    hotspot.addEventListener('pointerdown', event => { pointerType = event.pointerType; });
    hotspot.addEventListener('click', event => {
      if (hasEastDuplex && area === 'East') {
        const now = performance.now();
        const switchLevel = event.detail >= 2 || event.detail === 0 && selectedArea === 'East'
          || pointerType === 'touch' && selectedArea === 'East' && now - lastTouch < 450;
        if (pointerType === 'touch') lastTouch = now;
        if (switchLevel) {
          switchDuplexFloor(floor === 22 ? 23 : 22);
          return;
        }
        selectedArea = 'East';
        updateAreaRows();
        return;
      }
      selectedArea = selectedArea === area ? null : area;
      updateAreaRows();
    });
    hotspot.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      hotspot.dispatchEvent(new MouseEvent('click'));
    });
    group.append(hotspot);
    planReveals.append(group);

    if (hasEastDuplex && area === 'East') {
      const label = document.createElement('span');
      label.className = 'area-label-group';
      const level = document.createElement('small');
      level.textContent = floor === 22 ? 'Lower level' : 'Upper level';
      label.append(name, level);
      row.append(label, value);
    } else {
      row.append(name, value);
    }
    row.addEventListener('click', () => {
      if (hasEastDuplex && area === 'East' && selectedArea === 'East') {
        switchDuplexFloor(floor === 22 ? 23 : 22);
      } else {
        hotspot.dispatchEvent(new MouseEvent('click'));
      }
    });
    areaRows.set(area, {row, value, hotspot, group});
  }
  for (const area of visibleAreas) {
    const [x, y] = unitLocations[area];
    const label = addSvg(planReveals, 'text', {x, y, class: 'plan-unit-number', 'aria-hidden': 'true'});
    label.textContent = unitNumber(area);
  }
  updateAreaRows();
}

renderPlan();
