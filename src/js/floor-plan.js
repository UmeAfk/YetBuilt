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

const params = new URLSearchParams(location.search);
const mobilePlanLayout = matchMedia(mobileLayoutQuery);
normalizePlanRequest(params);
const requestedFloor = Number(params.get('floor'));
let combinedMode = params.get('type') === 'combined';
let floor = combinedMode ? 22 : towerFloorLevels.includes(requestedFloor) ? requestedFloor : 23;
let requestedPlanFloor = floor;
let duplexMode = [22, 23].includes(floor) && params.get('type') === 'duplex';
const returnParams = new URLSearchParams({ floor });
if (['golden', 'night'].includes(params.get('light'))) returnParams.set('light', params.get('light'));
if (params.get('unit') === 'm') returnParams.set('unit', 'm');
if (['combined', 'duplex'].includes(params.get('type'))) returnParams.set('type', params.get('type'));

const svgNamespace = 'http://www.w3.org/2000/svg';
const planImage = document.querySelector('#plan-image');
const planPaper = document.querySelector('.plan-paper');
const planLoading = document.querySelector('#plan-loading');
const planLoadingMessage = document.querySelector('#plan-loading-message');
const planLoadingRetry = document.querySelector('#plan-loading-retry');
let planLoadRequest = 0;
let retryPlanLoad;
let floorAnimation;

async function loadPlanBefore(nextFloor, commit = () => {}, transition = false) {
  const request = ++planLoadRequest;
  floorAnimation?.cancel();
  planPaper.setAttribute('aria-busy', 'true');
  planLoading.hidden = planPaper.classList.contains('has-ready-plan');
  planLoadingMessage.textContent = 'Loading floor plan…';
  planLoadingRetry.hidden = true;
  const loadingDelay = setTimeout(() => {
    if (request === planLoadRequest) planLoading.hidden = false;
  }, 300);
  retryPlanLoad = () => loadPlanBefore(nextFloor, commit, transition);
  try {
    await prepareFloorPlan(nextFloor);
    if (request !== planLoadRequest) return;
    const animate = transition && planPaper.classList.contains('has-ready-plan')
      && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.hidden;
    if (animate) {
      floorAnimation = planImage.animate([{ opacity: 1 }, { opacity: 0 }],
        { duration: 90, easing: 'ease-in', fill: 'forwards' });
      await floorAnimation.finished;
      if (request !== planLoadRequest) return;
    }
    commit();
    planPaper.classList.add('has-ready-plan');
    planLoading.hidden = true;
    floorAnimation?.cancel();
    if (animate) {
      floorAnimation = planImage.animate([{ opacity: 0 }, { opacity: 1 }],
        { duration: 160, easing: 'ease-out' });
    }
  } catch {
    if (request !== planLoadRequest) return;
    requestedPlanFloor = floor;
    floorAnimation?.cancel();
    populateFloorOptions();
    planLoading.hidden = false;
    planLoadingMessage.textContent = 'The floor plan could not load.';
    planLoadingRetry.hidden = false;
  } finally {
    clearTimeout(loadingDelay);
    if (request === planLoadRequest) planPaper.setAttribute('aria-busy', 'false');
  }
}
planLoadingRetry.addEventListener('click', () => retryPlanLoad?.());
const defaultPlanViewBox = planImage.getAttribute('viewBox');
const planTitle = document.querySelector('#plan-title');
const planOutline = document.querySelector('#plan-outline');
const furnishedPlan = document.querySelector('#furnished-plan');
const planReveals = document.querySelector('#plan-reveals');
const areaList = document.querySelector('#plan-area-list');
const areaRows = new Map();
const unitButtons = document.querySelectorAll('.plan-measurement [data-unit]');
const exploreButton = document.querySelector('#explore-floor-render');
const requestedArea = params.get('area');
let selectedArea = plans[floor]?.[2].includes(requestedArea)
  ? requestedArea
  : duplexMode ? 'East' : null;
if (duplexMode) selectedArea = 'East';
if (combinedMode) selectedArea = 'West';
let hoveredArea = null;
let focusedArea = null;
let unit = params.get('unit') === 'm' ? 'm' : 'ft';
const backToTower = document.querySelector('#back-to-tower');
backToTower.href = './?' + returnParams;
document.title = 'Floor ' + floor + ' plan · Mayfair';

const floorSelect = document.querySelector('#plan-floor-select');
const previousFloor = document.querySelector('#previous-floor');
const nextFloor = document.querySelector('#next-floor');
function isFloorAvailable(level, useDuplex = duplexMode) {
  return getHomeTypeFloors(combinedMode ? 'combined' : useDuplex ? 'duplex' : 'standard').includes(level);
}

function updateFloorNavigation(useDuplex = duplexMode) {
  previousFloor.disabled = !isFloorAvailable(requestedPlanFloor - 1, useDuplex);
  nextFloor.disabled = !isFloorAvailable(requestedPlanFloor + 1, useDuplex);
}

function populateFloorOptions() {
  updateFloorNavigation();
  floorSelect.replaceChildren();
  floorSelect.parentElement.classList.toggle('is-duplex', duplexMode);
  floorSelect.parentElement.querySelector('.duplex-floor-label').hidden = !duplexMode;
  floorSelect.setAttribute('aria-label', duplexMode ? 'Choose duplex level, floors 22 and 23' : 'Choose floor');
  floorSelect.disabled = combinedMode;
  const levels = getHomeTypeFloors(combinedMode ? 'combined' : duplexMode ? 'duplex' : 'standard');
  for (const level of levels) {
    const unlocked = isPlanUnlocked(level);
    const option = new Option('Floor ' + level + (unlocked ? '' : ' · Locked'), level, false, level === floor);
    option.disabled = !unlocked;
    floorSelect.add(option);
  }
}
populateFloorOptions();
function navigateToFloor(level, useDuplex = duplexMode) {
  if (!isFloorAvailable(level, useDuplex)) { floorSelect.value = String(floor); return; }
  requestedPlanFloor = level;
  updateFloorNavigation(useDuplex);
  return loadPlanBefore(level, () => {
    floor = level;
    requestedPlanFloor = level;
    duplexMode = useDuplex;
    selectedArea = combinedMode ? 'West' : duplexMode ? 'East' : null;
    hoveredArea = null;
    focusedArea = null;
    returnParams.set('floor', String(floor));
    if (combinedMode) returnParams.set('type', 'combined');
    else if (duplexMode) returnParams.set('type', 'duplex');
    else returnParams.delete('type');
    backToTower.href = './?' + returnParams;
    const next = new URLSearchParams(returnParams);
    if (duplexMode) next.set('area', 'East');
    if (unit === 'm') next.set('unit', unit);
    history.replaceState(null, '', location.pathname + '?' + next);
    document.title = 'Floor ' + floor + ' plan · Mayfair';
    populateFloorOptions();
    renderPlan();
    MayfairCuration.recordVisit();
  }, true);
}
floorSelect.addEventListener('change', () => navigateToFloor(Number(floorSelect.value)));
previousFloor.addEventListener('click', () => navigateToFloor(requestedPlanFloor - 1));
nextFloor.addEventListener('click', () => navigateToFloor(requestedPlanFloor + 1));

if ([22, 23].includes(floor)) {
  prepareFloorPlan(floor === 22 ? 23 : 22, 'low').catch(() => {});
}

function switchDuplexFloor(nextFloor) {
  if (combinedMode || ![22, 23].includes(floor) || ![22, 23].includes(nextFloor)) return;
  return navigateToFloor(nextFloor, true);
}

const panelToggle = document.querySelector('#plan-panel-toggle');
panelToggle.addEventListener('click', () => {
  const collapsed = panelToggle.closest('.plan-console').classList.toggle('is-collapsed');
  panelToggle.setAttribute('aria-expanded', String(!collapsed));
  panelToggle.setAttribute('aria-label', collapsed ? 'Expand plan details' : 'Collapse plan details');
});

function addSvg(parent, tag, attributes = {}) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  parent.append(element);
  return element;
}

function addUnitLabel(parent, area, points, unitLabel, owner = false) {
  const vertices = points.split(' ').map(point => point.split(',').map(Number));
  const xs = vertices.map(point => point[0]);
  const ys = vertices.map(point => point[1]);
  const left = Math.min(...xs), right = Math.max(...xs);
  const top = Math.min(...ys), bottom = Math.max(...ys);
  const direction = getPlanUnitDirection(area);
  // Fixed outer rails keep every badge outside the complete floor outline,
  // including the split west residences and the taller furnished images.
  const mobile = mobilePlanLayout.matches;
  const x = direction === 'North' || direction === 'South' ? (left + right) / 2
    : direction === 'West' ? (mobile ? 680 : 510) : (mobile ? 3100 : 3270);
  const splitPosition = owner && area.endsWith('Upper') ? .25
    : owner && area.endsWith('Lower') ? .75 : .5;
  const y = direction === 'North' ? (mobile ? 295 : 230)
    : direction === 'South' ? (mobile ? 2400 : 2460) : top + (bottom - top) * splitPosition;
  const label = addSvg(parent, 'g', {
    class: 'plan-unit-label', 'data-area': direction.toLowerCase(), transform: `translate(${x} ${y})`
  });
  if (owner) {
    label.classList.add('plan-owner-label');
    label.setAttribute('role', 'img');
    label.setAttribute('aria-label', 'Unit ' + unitLabel + ' (Owner)');
  } else {
    label.setAttribute('aria-hidden', 'true');
  }
  const connector = direction === 'North' ? `M0 72 V${top - y}`
    : direction === 'South' ? `M0 -72 V${bottom - y}`
    : direction === 'West' ? `M180 0 H${left - x}` : `M-180 0 H${right - x}`;
  if (!mobile) {
    addSvg(label, 'path', { d: connector, class: 'plan-unit-leader' });
    addSvg(label, 'rect', { x: -180, y: -72, width: 360, height: 144, rx: 24 });
  }
  const multiline = owner || unitLabel.length > 8;
  const text = addSvg(label, 'text', { x: 0, y: multiline ? '-.55em' : 0, dy: '.35em' });
  if (mobile && ['West', 'East'].includes(direction)) text.setAttribute('transform', 'rotate(-90)');
  addSvg(text, 'tspan').textContent = 'Unit ';
  addSvg(text, 'tspan', !owner && multiline ? { x: 0, dy: '1.1em' } : {}).textContent = unitLabel;
  if (owner) addSvg(text, 'tspan', { x: 0, dy: '1.1em' }).textContent = ' (Owner)';
}

function updateAreaRows() {
  MayfairCuration.setCurrentUnit(selectedArea ? getPlanUnitNumber(floor, selectedArea) : null);
  const area = hoveredArea ?? focusedArea ?? selectedArea;
  exploreButton.hidden = mobilePlanLayout.matches || selectedArea === null;
  for (const [name, {row, value, hotspot, group, totalArea}] of areaRows) {
    const selected = name === selectedArea;
    row.classList.toggle('on', name === area);
    group.classList.toggle('is-active', name === area);
    row.setAttribute('aria-pressed', String(selected));
    hotspot.setAttribute('aria-pressed', String(selected));
    value.textContent = totalArea ? formatAreaMeasurement(totalArea, unit) : '—';
  }
  for (const button of unitButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.unit === unit));
  }
}

async function openSelectedResidence() {
  if (selectedArea === null) return;
  if (!unitDrawings[getPlanUnitNumber(floor, selectedArea)]) {
    const requestedFloor = floor, requestedArea = selectedArea;
    try { await prepareFloorPlan(floor); } catch { loadPlanBefore(floor); return; }
    if (floor !== requestedFloor || selectedArea !== requestedArea) return;
    const points = areaRows.get(selectedArea).points;
    const vertices = points.split(' ').map(point => point.split(',').map(Number));
    const xs = vertices.map(point => point[0]), ys = vertices.map(point => point[1]);
    const left = Math.min(...xs) - 30, top = Math.min(...ys) - 30;
    const svg = document.createElementNS(svgNamespace, 'svg');
    svg.setAttribute('viewBox', `${left} ${top} ${Math.max(...xs) - left + 30} ${Math.max(...ys) - top + 30}`);
    const clipId = 'mobile-residence-clip';
    const clip = addSvg(addSvg(svg, 'defs'), 'clipPath', { id: clipId });
    addSvg(clip, 'polygon', { points });
    const image = addSvg(svg, 'image', { 'clip-path': `url(#${clipId})` });
    placePlanImage(image, floor, plans[floor][1]);
    const unitLabel = getPlanUnitLabel(floor, selectedArea);
    const measurements = unitMeasurements[getPlanUnitNumber(floor, selectedArea)];
    let details;
    if (measurements) {
      details = document.createElement('section');
      details.className = 'residence-measurements';
      const heading = document.createElement('h2');
      heading.textContent = 'Unit ' + unitLabel + ' · Area';
      const list = document.createElement('dl');
      renderAreaMeasurements(list, measurements, unit);
      details.append(heading, list);
    }
    openImageView({ svg, alt: `Unit ${unitLabel} furnished plan`, details });
    return;
  }
  const next = new URLSearchParams(returnParams);
  next.set('area', selectedArea);
  if (unit === 'm') next.set('unit', unit);
  location.href = 'gallery?' + next;
}
exploreButton.addEventListener('click', openSelectedResidence);
mobilePlanLayout.addEventListener('change', () => {
  hoveredArea = null;
  focusedArea = null;
  renderPlan();
});

for (const button of unitButtons) {
  button.addEventListener('click', () => {
    unit = button.dataset.unit;
    const next = new URLSearchParams(location.search);
    if (unit === 'm') {
      next.set('unit', 'm');
      returnParams.set('unit', 'm');
    } else {
      next.delete('unit');
      returnParams.delete('unit');
    }
    backToTower.href = './?' + returnParams;
    history.replaceState(null, '', location.pathname + '?' + next);
    updateAreaRows();
  });
}

function renderPlan() {
  const hasEastDuplex = [22, 23].includes(floor);
  const usesReference = !plans[floor];
  const [outline, furnished, areas] = plans[floor] ?? [plans[referencePlanFloor][0], null, []];
  planImage.setAttribute('viewBox', mobilePlanLayout.matches ? '600 160 2600 2320' : defaultPlanViewBox);
  planTitle.textContent = 'Floor ' + floor + (usesReference ? ' reference plan' : ' plan');
  placePlanImage(planOutline, usesReference ? referencePlanFloor : floor, outline);
  if (furnished) placePlanImage(furnishedPlan, floor, furnished);
  const referenceNote = document.querySelector('#plan-reference-note');
  referenceNote.hidden = !usesReference;
  referenceNote.textContent = usesReference ? 'Floor ' + referencePlanFloor + ' shown as a reference for Floor ' + floor + '.' : '';
  document.querySelector('#plan-unit-heading').hidden = usesReference;
  planReveals.replaceChildren();
  areaList.replaceChildren();
  areaRows.clear();

  const visibleAreas = combinedMode ? ['West'] : duplexMode ? ['East']
    : areas.slice().sort((a, b) => getPlanUnitNumber(floor, a) - getPlanUnitNumber(floor, b));
  for (const area of visibleAreas) {
    const direction = getPlanUnitDirection(area);
    const unitPosition = planUnitLocations.indexOf(direction) + 1;
    const unitNumber = getPlanUnitNumber(floor, area);
    const unitLabel = getPlanUnitLabel(floor, area);
    const unitName = 'Unit ' + unitLabel;
    const isCombinedWest = floor === 22 && area === 'West';
    const isEastDuplex = hasEastDuplex && area === 'East';
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'unit-option';
    row.dataset.area = direction.toLowerCase();
    const name = document.createElement('strong');
    name.textContent = unitLabel;
    if (unitLabel.length > 8) name.className = 'plan-long-unit-name';
    const value = document.createElement('span');
    value.className = 'home-area';
    value.title = isEastDuplex ? 'Combined duplex total area for both levels' : 'Total carpet area';
    const residenceRow = document.createElement('div');
    residenceRow.className = 'unit-collection-row';
    residenceRow.append(row);
    areaList.append(residenceRow);

    const points = planAreaOverrides[floor]?.[area] ?? ((floor === 20 && floor20Areas[area]) || planAreas[area]);
    const group = document.createElementNS(svgNamespace, 'g');
    group.classList.add('plan-reveal');
    group.dataset.unitPosition = String(unitPosition);
    group.dataset.area = direction.toLowerCase();
    if (hasEastDuplex && area === 'East') group.classList.add('is-duplex');
    const clipId = 'plan-area-' + area.toLowerCase();
    const clip = document.createElementNS(svgNamespace, 'clipPath');
    clip.id = clipId;
    addSvg(clip, 'polygon', { points });
    group.append(clip);
    addSvg(group, 'polygon', { class: 'plan-tint', points, 'aria-hidden': 'true' });
    addSvg(group, 'use', {
      href: '#furnished-plan', class: 'plan-furnishing', 'clip-path': 'url(#' + clipId + ')'
    });

    const hotspot = document.createElementNS(svgNamespace, 'polygon');
    hotspot.classList.add('plan-area');
    hotspot.setAttribute('points', points);
    hotspot.setAttribute('role', 'button');
    hotspot.setAttribute('tabindex', '0');
    hotspot.setAttribute('aria-label', isEastDuplex && !mobilePlanLayout.matches
      ? unitName + ' duplex, ' + (floor === 22 ? 'lower' : 'upper') + ' level. Double click to switch levels'
      : isCombinedWest ? unitName + ', combined residence, 4 BHK West' : unitName);
    hotspot.setAttribute('aria-pressed', 'false');
    hotspot.addEventListener('pointerenter', event => {
      if (mobilePlanLayout.matches || event.pointerType === 'touch') return;
      hoveredArea = area;
      updateAreaRows();
    });
    hotspot.addEventListener('pointerleave', () => {
      if (mobilePlanLayout.matches) return;
      if (hoveredArea === area) hoveredArea = null;
      updateAreaRows();
    });
    hotspot.addEventListener('focus', () => {
      if (mobilePlanLayout.matches) return;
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
      MayfairCuration.unitClick(unitNumber);
      // Phones and tablets open on the first tap; desktop keeps selection
      // previews and its separate Explore action, including duplex switching.
      if (mobilePlanLayout.matches) {
        selectedArea = area;
        updateAreaRows();
        openSelectedResidence();
        return;
      }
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
      selectedArea = !combinedMode && selectedArea === area ? null : area;
      updateAreaRows();
    });
    hotspot.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      hotspot.dispatchEvent(new MouseEvent('click'));
    });
    group.append(hotspot);
    addUnitLabel(group, area, points, unitLabel);
    planReveals.append(group);

    if (isEastDuplex) {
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
      if (!mobilePlanLayout.matches && hasEastDuplex && area === 'East' && selectedArea === 'East') {
        MayfairCuration.unitClick(unitNumber);
        switchDuplexFloor(floor === 22 ? 23 : 22);
      } else {
        hotspot.dispatchEvent(new MouseEvent('click'));
      }
    });
    const totalArea = unitMeasurements[unitNumber]?.[3];
    areaRows.set(area, {row, value, hotspot, group, totalArea, points});
  }
  if (!combinedMode && !duplexMode) {
    for (const [area, number] of Object.entries(planOwnerUnits[floor] ?? {})) {
      addUnitLabel(planReveals, area, planAreas[getPlanUnitDirection(area)], String(number), true);
    }
  }
  updateAreaRows();
}

renderPlan();
loadPlanBefore(floor);
warmFloorPlans(floor);
