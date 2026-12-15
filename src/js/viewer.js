'use strict';

// Slab edges measured from source/hero-reference.tif in the SVG coordinate space, top to bottom.
const slabEdges = [
  [[377,188],[590,166],[685,190]],
  [[377,212],[590,192],[685,215]],
  [[377,236],[590,217],[685,239]],
  [[377,261],[590,242],[685,264]],
  [[377,285],[590,267],[685,288]],
  [[377,309],[590,292],[685,312]],
  [[377,333],[590,317],[685,336]],
  [[377,357],[590,342],[685,360]],
  [[377,381],[590,367],[685,384]],
  [[377,405],[590,392],[685,408]],
  [[377,429],[590,417],[685,432]],
  [[377,453],[590,442],[685,456]],
  [[377,477],[590,467],[685,480]],
  [[377,501],[590,492],[685,504]],
  [[377,525],[590,517],[685,528]],
  [[377,550],[590,546],[685,551]]
];

const topFloor = 23;
const combinedFloor = 22;
const bottomFloor = topFloor - slabEdges.length + 2;
const svgNamespace = 'http://www.w3.org/2000/svg';
const map = document.querySelector('#floor-outlines');
const controls = document.querySelector('#floor-keys');
const range = document.querySelector('#floor-range');
const heading = document.querySelector('#floor-heading');
const previewOutline = document.querySelector('#preview-outline');
const previewButton = document.querySelector('#preview-plan');
const planButton = document.querySelector('#open-plan');
const picker = document.querySelector('#floor-picker');
const floors = [];
const towerParams = new URLSearchParams(location.search);
const requestedFloor = Number(towerParams.get('floor'));
const homeTypes = ['standard', 'combined', 'duplex'];
let homeType = homeTypes.includes(towerParams.get('type')) ? towerParams.get('type') : 'standard';
let selectedFloor = Number.isInteger(requestedFloor) && requestedFloor >= bottomFloor && requestedFloor <= topFloor
  ? requestedFloor
  : topFloor;
if (homeType === 'duplex' && selectedFloor !== 22 && selectedFloor !== 23) selectedFloor = 23;
if (homeType === 'combined') selectedFloor = combinedFloor;
const homeTypeButtons = [...document.querySelectorAll('[data-home-type]')];

function addSvg(parent, tag, attributes) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  parent.append(element);
  return element;
}

const stars = document.querySelector('#night-stars');
// Fixed placement keeps the sky steady when switching views.
for (let index = 0; index < 126; index++) {
  const x = 18 + (index * 193 + index * index * 17) % 1564;
  const y = 14 + (index * 53 + index * index * 7) % 395;
  const bright = index % 13 === 0;
  const opacity = (bright ? .88 : .3 + (index % 7) * .07) * (1 - y / 620);
  if (bright) {
    addSvg(stars, 'path', {
      d: 'M' + (x - 2.6) + ' ' + y + 'h5.2 M' + x + ' ' + (y - 2.6) + 'v5.2',
      stroke: '#c5d9ff', 'stroke-width': .45, opacity: opacity * .58
    });
  }
  addSvg(stars, 'circle', { cx: x, cy: y, r: bright ? 1.35 : .55 + (index % 4) * .16, opacity });
}

// Neighboring façades, measured in the same coordinates as the tower.
const cityFacades = [
  { x: 9, y: 452, columns: 7, rows: 13, dx: 17, dy: 11.5, slope: .035, width: 7 },
  { x: 160, y: 527, columns: 7, rows: 7, dx: 12.8, dy: 8.5, slope: .01, width: 2.8 },
  { x: 313, y: 533, columns: 7, rows: 5, dx: 5.7, dy: 6.2, slope: -.1, width: 1.8 },
  { x: 817, y: 514, columns: 11, rows: 7, dx: 8.3, dy: 7.2, slope: -.06, width: 2.4 },
  { x: 1050, y: 532, columns: 7, rows: 10, dx: 8.7, dy: 7.8, slope: .04, width: 4.2 },
  { x: 1519, y: 496, columns: 10, rows: 12, dx: 8.1, dy: 8.6, slope: -.28, width: 3 }
];
const cityLights = document.querySelector('#city-lights');
cityFacades.forEach(({ x, y, columns, rows, dx, dy, slope, width }, facade) => {
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const variation = (facade * 7 + row * 11 + column * 17 + row * column * 3) % 29;
      if (variation > 9) continue;
      const left = x + column * dx;
      const top = y + row * dy + column * dx * slope;
      const height = width > 4 ? 2.2 : 1.6;
      addSvg(cityLights, 'rect', {
        x: left, y: top, width, height, rx: .35,
        fill: variation % 4 === 0 ? '#b7d7f2' : '#ffd093',
        opacity: .35 + variation * .043
      });
    }
  }
});

// Warm light touches only selected window bays. Both views use the same image and coordinates.
const windowBays = [[388,5], [416,9], [440,4], [472,13], [531,7], [553,5], [569,7], [632,6], [644,6]];
const nightLights = document.querySelector('#night-lights');
for (const [floorIndex, edge] of slabEdges.slice(1).entries()) {
  for (const [bayIndex, [x, width]] of windowBays.entries()) {
    const variation = (floorIndex * 17 + bayIndex * 13 + floorIndex * bayIndex * 3) % 23;
    if (variation > 7) continue;
    const [left, right] = x < edge[1][0] ? edge.slice(0, 2) : edge.slice(1);
    const y = left[1] + (right[1] - left[1]) * (x - left[0]) / (right[0] - left[0]) - 9;
    const glow = document.createElementNS(svgNamespace, 'ellipse');
    glow.setAttribute('cx', x);
    glow.setAttribute('cy', y);
    glow.setAttribute('rx', width + 5);
    glow.setAttribute('ry', 9);
    glow.setAttribute('fill', 'url(#light-glow)');
    const windowLight = document.createElementNS(svgNamespace, 'rect');
    windowLight.setAttribute('x', x - width / 2);
    windowLight.setAttribute('y', y - 2.5);
    windowLight.setAttribute('width', width);
    windowLight.setAttribute('height', 5);
    windowLight.setAttribute('fill', '#ffd398');
    windowLight.setAttribute('opacity', String(.34 + variation * .045));
    nightLights.append(glow, windowLight);
  }
}

const lightSwitch = document.querySelector('#light-switch');
const stage = document.querySelector('.mayfair');
if (towerParams.get('light') === 'night') {
  stage.dataset.light = 'night';
  lightSwitch.setAttribute('aria-checked', 'true');
}
lightSwitch.addEventListener('click', () => {
  const night = lightSwitch.getAttribute('aria-checked') !== 'true';
  stage.dataset.light = night ? 'night' : 'day';
  lightSwitch.setAttribute('aria-checked', String(night));
});

function update() {
  stage.dataset.homeType = homeType;
  const isCombined = homeType === 'combined';
  const standardRegionsEnabled = homeType === 'standard';
  for (const {floor, region, button} of floors) {
    const selected = floor === selectedFloor;
    const highlighted = homeType === 'duplex' ? floor === 22 || floor === 23 : selected;
    region.classList.toggle('active', selected && standardRegionsEnabled);
    region.setAttribute('aria-pressed', String(selected && standardRegionsEnabled));
    region.setAttribute('tabindex', standardRegionsEnabled ? '0' : '-1');
    region.setAttribute('aria-disabled', String(!standardRegionsEnabled));
    button.disabled = isCombined && floor !== combinedFloor;
    button.classList.toggle('active', highlighted);
    button.setAttribute('aria-pressed', String(highlighted));
  }
  duplexRegion.classList.toggle('active', homeType === 'duplex');
  duplexRegion.setAttribute('aria-pressed', String(homeType === 'duplex'));
  duplexRegion.setAttribute('tabindex', homeType === 'duplex' ? '0' : '-1');
  combinedRegion.classList.toggle('active', isCombined);
  combinedRegion.setAttribute('aria-pressed', String(isCombined && selectedFloor === combinedFloor));
  combinedRegion.setAttribute('tabindex', isCombined ? '0' : '-1');
  range.disabled = isCombined;
  heading.textContent = homeType === 'duplex' ? 'Floors 22–23' : selectedFloor === null ? 'Choose floor' : 'Floor ' + selectedFloor;
  homeTypeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.homeType === homeType)));
  range.value = selectedFloor ?? topFloor;
  range.setAttribute('aria-valuetext', homeType === 'duplex' ? 'Duplex floors 22 to 23' : 'Floor ' + range.value);
  range.style.setProperty('--fill', (Number(range.value) - bottomFloor) / (topFloor - bottomFloor) * 100 + '%');
  const usesReference = selectedFloor !== null && !plans[selectedFloor];
  const previewFloor = usesReference ? referencePlanFloor : selectedFloor;
  const plan = plans[previewFloor];
  const canExplore = selectedFloor !== null && towerFloorLevels.includes(selectedFloor);
  previewButton.hidden = !plan;
  previewButton.disabled = planButton.disabled = !canExplore;
  planButton.hidden = !canExplore;
  previewButton.setAttribute('aria-label', usesReference ? 'Open Floor 19 reference layout' : 'Open floor plan');
  planButton.querySelector('span').textContent = usesReference ? 'View reference plan' : 'Explore floor plan';
  if (plan && previewOutline.getAttribute('href') !== 'assets/plans/' + plan[0]) {
    placePlanImage(previewOutline, previewFloor, plan[0]);
  }
}

function selectFloor(floor) {
  if (homeType === 'combined' && floor !== null && floor !== combinedFloor) return;
  if (homeType === 'duplex' && floor !== 22 && floor !== 23) homeType = 'standard';
  selectedFloor = floor;
  update();
}

for (let index = 0; index < slabEdges.length - 1; index++) {
  const floor = topFloor - index;
  const region = document.createElementNS(svgNamespace, 'polygon');
  const points = [...slabEdges[index], ...slabEdges[index + 1].slice().reverse()];
  region.setAttribute('points', points.map(point => point.join(',')).join(' '));
  region.setAttribute('data-scene-region', '');
  if (floor < 19) region.classList.add('lower-floor');
  region.setAttribute('role', 'button');
  region.setAttribute('tabindex', '0');
  region.setAttribute('aria-label', 'Floor ' + floor);
  region.setAttribute('aria-pressed', 'false');
  region.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch' || homeType !== 'standard') return;
    selectFloor(floor);
  });
  region.addEventListener('click', () => {
    if (homeType === 'standard') selectFloor(floor);
  });
  region.addEventListener('keydown', event => {
    if (homeType !== 'standard' || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    selectFloor(floor);
  });
  map.append(region);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'floor-key';
  button.textContent = floor;
  button.setAttribute('aria-label', 'Floor ' + floor);
  button.addEventListener('click', () => {
    selectFloor(floor);
    picker.close();
  });
  controls.append(button);
  floors.push({floor, region, button});
}

// Unit 2201 spans the left bays of the front façade between the Floor 22 slab edges.
const combinedRegion = addSvg(map, 'path', {
  d: 'M377 212 L461 204 L461 229 L377 236 Z',
  class: 'combined-hit', role: 'button', tabindex: '-1',
  'aria-label': 'Unit 2201, combined residence on Floor 22', 'aria-pressed': 'false'
});
combinedRegion.addEventListener('pointerenter', event => {
  if (event.pointerType !== 'touch' && homeType === 'combined') selectFloor(combinedFloor);
});
combinedRegion.addEventListener('click', () => {
  if (homeType === 'combined') selectFloor(combinedFloor);
});
combinedRegion.addEventListener('keydown', event => {
  if (homeType !== 'combined' || (event.key !== 'Enter' && event.key !== ' ')) return;
  event.preventDefault();
  selectFloor(combinedFloor);
});

// The duplex occupies the right wing across the two top floor bands.
const duplexRegion = addSvg(map, 'path', {
  d: 'M520 173 L590 166 Q601 168 609 171 L685 190 L685 239 L609 220 Q600 217 590 217 L520 223 Z',
  class: 'duplex-hit', role: 'button', tabindex: '-1',
  'aria-label': 'Duplex across floors 22 and 23', 'aria-pressed': 'false'
});
duplexRegion.addEventListener('pointerenter', event => {
  if (event.pointerType !== 'touch' && homeType === 'duplex') selectFloor(23);
});
duplexRegion.addEventListener('click', () => {
  homeType = 'duplex';
  selectFloor(23);
});
duplexRegion.addEventListener('keydown', event => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  homeType = 'duplex';
  selectFloor(23);
});

homeTypeButtons.forEach(button => button.addEventListener('click', () => {
  homeType = button.dataset.homeType;
  if (homeType === 'duplex') selectedFloor = 23;
  if (homeType === 'combined') selectedFloor = combinedFloor;
  update();
}));

function openPlan() {
  if (planButton.disabled) return;
  const params = new URLSearchParams({ floor: selectedFloor });
  if (stage.dataset.light === 'night') params.set('light', 'night');
  if (homeType !== 'standard') params.set('type', homeType);
  history.replaceState(null, '', '?' + params);
  if (homeType === 'combined') params.set('area', 'West');
  location.href = 'floor-plan?' + params;
}

range.addEventListener('input', () => selectFloor(Number(range.value)));
previewButton.addEventListener('click', openPlan);
planButton.addEventListener('click', openPlan);
document.querySelector('#choose-floor').addEventListener('click', () => picker.showModal());
document.querySelector('#floor-back').addEventListener('click', () => selectFloor(null));
document.querySelector('#panel-toggle').addEventListener('click', event => {
  const collapsed = document.querySelector('#floor-console').classList.toggle('is-collapsed');
  event.currentTarget.setAttribute('aria-expanded', String(!collapsed));
  event.currentTarget.setAttribute('aria-label', collapsed ? 'Expand floor controls' : 'Collapse floor controls');
});
update();

const intro = document.querySelector('#mayfair-intro');
const introVideo = intro.querySelector('video');
const navigation = performance.getEntriesByType('navigation')[0];
if (navigation?.type === 'reload' || !towerParams.has('floor')) {
  intro.showModal();
  const finishIntro = () => { if (intro.open) intro.close(); };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let introTimeout = setTimeout(finishIntro, reducedMotion ? 2500 : 9000);
  intro.addEventListener('close', () => {
    clearTimeout(introTimeout);
    introVideo.pause();
  }, { once: true });
  if (!reducedMotion) {
    introVideo.addEventListener('ended', finishIntro, { once: true });
    introVideo.play().catch(() => {
      if (!intro.open) return;
      clearTimeout(introTimeout);
      introTimeout = setTimeout(finishIntro, 3000);
    });
  }
}
