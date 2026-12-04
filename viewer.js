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
const map = document.querySelector('#floor-outlines');
const controls = document.querySelector('#floor-keys');
const range = document.querySelector('#floor-range');
const heading = document.querySelector('#floor-heading');
const preview = document.querySelector('#plan-thumbnail');
const previewButton = document.querySelector('#preview-plan');
const planStatus = document.querySelector('#plan-status');
const planButton = document.querySelector('#open-plan');
const picker = document.querySelector('#floor-picker');
const dialog = document.querySelector('#floor-plan');
const planTitle = document.querySelector('#plan-title');
const planImage = document.querySelector('#plan-image');
const floors = [];
let selectedFloor = topFloor;
let hoveredFloor = null;

function planSource(floor) {
  return floor >= 19 && floor <= topFloor ? 'assets/floor-' + floor + '.jpg' : null;
}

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
  const source = planSource(activeFloor);
  preview.hidden = !source;
  planStatus.hidden = Boolean(source);
  planStatus.textContent = activeFloor === null ? 'Choose a floor to view its plan' : 'Floor plan unavailable';
  previewButton.disabled = planButton.disabled = !planSource(selectedFloor);
  if (source && preview.getAttribute('src') !== source) {
    preview.src = source;
  }
}

function selectFloor(floor) {
  hoveredFloor = null;
  selectedFloor = floor;
  update();
}

for (let index = 0; index < slabEdges.length - 1; index++) {
  const floor = topFloor - index;
  const region = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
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
  const source = planSource(selectedFloor);
  if (!source) return;
  planTitle.textContent = 'Floor ' + selectedFloor + ' plan';
  planImage.src = source;
  planImage.alt = 'Furnished layout for floor ' + selectedFloor;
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
