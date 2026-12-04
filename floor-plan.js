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
  North: { marker: [1680, 640], carpet: 148.5, balcony: 21.2 },
  East: { marker: [2820, 620], carpet: 186.3, balcony: 26.8 },
  South: { marker: [1890, 1970], carpet: 155.7, balcony: 19.4 },
  West: { marker: [980, 1290], carpet: 172.4, balcony: 23.6 }
};

const params = new URLSearchParams(location.search);
const requestedFloor = Number(params.get('floor'));
const floor = Object.hasOwn(plans, requestedFloor) ? requestedFloor : 23;
const returnParams = new URLSearchParams({ floor });
if (params.get('light') === 'night') returnParams.set('light', 'night');

const svgNamespace = 'http://www.w3.org/2000/svg';
const planTitle = document.querySelector('#plan-title');
const planOutline = document.querySelector('#plan-outline');
const furnishedPlan = document.querySelector('#furnished-plan');
const planReveals = document.querySelector('#plan-reveals');
const areaTitle = document.querySelector('#area-title');
const carpetArea = document.querySelector('#carpet-area');
const balconyArea = document.querySelector('#balcony-area');
const areaList = document.querySelector('#plan-area-list');
const areaRows = new Map();
const unitButtons = document.querySelectorAll('.plan-measurement [data-unit]');
const pinnedAreas = new Set();
let hoveredArea = null;
let focusedArea = null;
let unit = params.get('unit') === 'm' ? 'm' : 'ft';
const backToTower = document.querySelector('#back-to-tower');
backToTower.href = 'index.html?' + returnParams;
document.title = 'Floor ' + floor + ' plan · Mayfair';

const floorSelect = document.querySelector('#plan-floor-select');
for (const level of Object.keys(plans).map(Number).reverse()) {
  if (level === 19 && floor !== 19) continue;
  floorSelect.add(new Option('Floor ' + level, level, false, level === floor));
}
floorSelect.addEventListener('change', () => {
  const next = new URLSearchParams(returnParams);
  next.set('floor', floorSelect.value);
  if (unit === 'm') next.set('unit', unit);
  location.search = next.toString();
});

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

function updateAreaDetails() {
  const area = hoveredArea ?? focusedArea ?? Array.from(pinnedAreas).at(-1);
  const details = areaDetails[area];
  areaTitle.textContent = details ? area + ' area' : 'Area details';
  const bothUnits = value => formatArea(value, unit) + ' · ' + formatArea(value, unit === 'm' ? 'ft' : 'm');
  carpetArea.textContent = details ? bothUnits(details.carpet) : '—';
  balconyArea.textContent = details ? bothUnits(details.balcony) : '—';
  for (const [name, {row, value}] of areaRows) {
    row.classList.toggle('on', name === area);
    row.setAttribute('aria-pressed', String(pinnedAreas.has(name)));
    value.textContent = formatArea(areaDetails[name].carpet, unit);
  }
  for (const button of unitButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.unit === unit));
  }
}

for (const button of unitButtons) {
  button.addEventListener('click', () => {
    unit = button.dataset.unit;
    updateAreaDetails();
  });
}

function renderPlan() {
  const [outline, furnished, areas] = plans[floor];
  planTitle.textContent = 'Floor ' + floor + ' plan';
  planOutline.setAttribute('href', 'assets/' + outline);
  furnishedPlan.setAttribute('href', 'assets/' + furnished);
  planReveals.replaceChildren();

  for (const area of areas) {
    const points = (floor === 20 && floor20Areas[area]) || planAreas[area];
    const group = document.createElementNS(svgNamespace, 'g');
    group.classList.add('plan-reveal');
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
    hotspot.setAttribute('aria-label', area + ' furnished area');
    hotspot.setAttribute('aria-pressed', 'false');
    hotspot.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      hoveredArea = area;
      updateAreaDetails();
    });
    hotspot.addEventListener('pointerleave', () => {
      if (hoveredArea === area) hoveredArea = null;
      updateAreaDetails();
    });
    hotspot.addEventListener('focus', () => {
      if (!hotspot.matches(':focus-visible')) return;
      focusedArea = area;
      updateAreaDetails();
    });
    hotspot.addEventListener('blur', () => {
      if (focusedArea === area) focusedArea = null;
      updateAreaDetails();
    });
    hotspot.addEventListener('click', () => {
      const pinned = group.classList.toggle('is-pinned');
      hotspot.setAttribute('aria-pressed', String(pinned));
      if (pinned) pinnedAreas.add(area);
      else pinnedAreas.delete(area);
      updateAreaDetails();
    });
    hotspot.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      hotspot.dispatchEvent(new MouseEvent('click'));
    });
    group.append(hotspot);
    const [x, y] = areaDetails[area].marker;
    const marker = addSvg(group, 'g', {
      class: 'plan-marker', transform: 'translate(' + x + ' ' + y + ')', 'aria-hidden': 'true'
    });
    addSvg(marker, 'circle', { r: 43 });
    addSvg(marker, 'path', { d: 'M-15 0h30M0-15v30' });
    planReveals.append(group);

    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'unit-option';
    const thumbnail = addSvg(row, 'svg', {
      class: 'plan-row-thumb', viewBox: (x - 125) + ' ' + (y - 120) + ' 250 240',
      'aria-hidden': 'true'
    });
    addSvg(thumbnail, 'image', { href: 'assets/' + furnished, width: 3775, height: 2670 });
    const name = document.createElement('strong');
    name.textContent = area + ' area';
    const value = document.createElement('span');
    value.className = 'home-area';
    row.append(name, value);
    row.addEventListener('click', () => hotspot.dispatchEvent(new MouseEvent('click')));
    areaList.append(row);
    areaRows.set(area, {row, value});
  }
  updateAreaDetails();
}

renderPlan();
