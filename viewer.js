'use strict';

// Slab edges measured from Hero.tif in the SVG coordinate space, top to bottom.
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
const bottomFloor = topFloor - slabEdges.length + 2;
const svgNamespace = 'http://www.w3.org/2000/svg';
const map = document.querySelector('#floor-outlines');
const controls = document.querySelector('#floor-keys');
const range = document.querySelector('#floor-range');
const heading = document.querySelector('#floor-heading');
const preview = document.querySelector('#plan-thumbnail');
const previewOutline = document.querySelector('#preview-outline');
const previewButton = document.querySelector('#preview-plan');
const planStatus = document.querySelector('#plan-status');
const planButton = document.querySelector('#open-plan');
const picker = document.querySelector('#floor-picker');
const dialog = document.querySelector('#floor-plan');
const planTitle = document.querySelector('#plan-title');
const planOutline = document.querySelector('#plan-outline');
const furnishedPlan = document.querySelector('#furnished-plan');
const planReveals = document.querySelector('#plan-reveals');
const floors = [];
let selectedFloor = topFloor;
let hoveredFloor = null;

function addSvg(parent, tag, attributes) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  parent.append(element);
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
lightSwitch.addEventListener('click', () => {
  const night = lightSwitch.getAttribute('aria-checked') !== 'true';
  stage.dataset.light = night ? 'night' : 'day';
  lightSwitch.setAttribute('aria-checked', String(night));
});

// The outline and furnished exports share the same full-sheet coordinates.
const plans = {
  19: ['19 TH NORTH - 2.png', '19 TH NORTH - 2_2D.png', ['North', 'East']],
  20: ['20 NORTH - 2.png', '20  NORTH - 2_2D.png', ['North', 'East', 'West']],
  21: ['21 NORTH - 2.png', '21 NORTH - 2_2D.png', ['North']],
  22: ['22 NORTH - 2.png', '22NORTH - 2_2D.png', ['North', 'East', 'South', 'West']],
  23: ['23 TH NORTH - 2.png', '23 NORTH - 2_2D.png', ['North', 'East', 'South', 'West']]
};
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

function update() {
  const activeFloor = hoveredFloor ?? selectedFloor;
  for (const {floor, region, button} of floors) {
    region.classList.toggle('active', floor === activeFloor);
    button.classList.toggle('active', floor === activeFloor);
    button.setAttribute('aria-pressed', String(floor === selectedFloor));
  }
  heading.textContent = activeFloor === null ? 'Choose floor' : 'Floor ' + activeFloor;
  range.value = selectedFloor ?? topFloor;
  range.style.setProperty('--fill', (Number(range.value) - bottomFloor) / (topFloor - bottomFloor) * 100 + '%');
  const plan = plans[activeFloor];
  const source = plan && 'assets/' + plan[0];
  preview.hidden = !source;
  planStatus.hidden = Boolean(source);
  planStatus.textContent = activeFloor === null ? 'Choose a floor to view its plan' : 'Floor plan unavailable';
  previewButton.disabled = planButton.disabled = !plans[selectedFloor];
  if (source && previewOutline.getAttribute('href') !== source) {
    previewOutline.setAttribute('href', source);
  }
}

function selectFloor(floor) {
  hoveredFloor = null;
  selectedFloor = floor;
  update();
}

for (let index = 0; index < slabEdges.length - 1; index++) {
  const floor = topFloor - index;
  const region = document.createElementNS(svgNamespace, 'polygon');
  const points = [...slabEdges[index], ...slabEdges[index + 1].slice().reverse()];
  region.setAttribute('points', points.map(point => point.join(',')).join(' '));
  region.setAttribute('data-scene-region', '');
  region.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return;
    hoveredFloor = floor;
    update();
  });
  region.addEventListener('pointerleave', () => {
    hoveredFloor = null;
    update();
  });
  region.addEventListener('click', () => selectFloor(floor));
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

function openPlan() {
  const plan = plans[selectedFloor];
  if (!plan) return;
  const [outline, furnished, areas] = plan;
  planTitle.textContent = 'Floor ' + selectedFloor + ' plan';
  planOutline.setAttribute('href', 'assets/' + outline);
  furnishedPlan.setAttribute('href', 'assets/' + furnished);
  planReveals.replaceChildren();

  for (const area of areas) {
    const points = (selectedFloor === 20 && floor20Areas[area]) || planAreas[area];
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
    hotspot.addEventListener('click', () => {
      const pinned = group.classList.toggle('is-pinned');
      hotspot.setAttribute('aria-pressed', String(pinned));
    });
    hotspot.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      hotspot.dispatchEvent(new MouseEvent('click'));
    });
    group.append(hotspot);
    planReveals.append(group);
  }
  dialog.showModal();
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
