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

// Rear render slab endpoints in the 1920 × 1072 source image. Each façade
// has its own slope; convert to the same SVG space used by the hero images.
const rearSlabEdges = Array.from({ length: slabEdges.length }, (_, index) => {
  const progress = index / (slabEdges.length - 1);
  return [[294, 172, 615], [544, 139, 615], [700, 188, 616]].map(([x, top, bottom]) =>
    [x * 1600 / 1920, (top + (bottom - top) * progress) * 892.8 / 1072]);
});

function floorBandPoints(edges, index) {
  return [...edges[index], ...edges[index + 1].slice().reverse()]
    .map(point => point.join(',')).join(' ');
}

function rearWingPath(firstEdge, lastEdge, start, end) {
  const pointAt = (edge, position) => {
    const side = position <= 1 ? 0 : 1;
    const fraction = position - side;
    return edge[side].map((value, axis) => value + (edge[side + 1][axis] - value) * fraction);
  };
  const outline = [pointAt(firstEdge, start)];
  if (start < 1 && end > 1) outline.push(firstEdge[1]);
  outline.push(pointAt(firstEdge, end), pointAt(lastEdge, end));
  if (start < 1 && end > 1) outline.push(lastEdge[1]);
  outline.push(pointAt(lastEdge, start));
  return 'M' + outline.map(point => point.join(' ')).join(' L') + ' Z';
}

const topFloor = 23;
const combinedFloor = 22;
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
if (!isHomeTypeUnlocked(homeType)) homeType = 'standard';
let selectedFloor = isPlanUnlocked(requestedFloor)
  ? requestedFloor
  : defaultPlanFloor;
if (homeType === 'duplex') selectedFloor = 22;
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

const stage = document.querySelector('.mayfair');
const lightRange = document.querySelector('#tower-light-range');
const dayFrame = document.querySelector('#tower-day');
const goldenFrame = document.querySelector('#tower-golden');
const blueFrame = document.querySelector('#tower-blue');
const initialLight = towerParams.get('light');
lightRange.value = initialLight === 'night' ? 2 : initialLight === 'golden' ? 1 : 0;

function updateLight() {
  const value = Number(lightRange.value);
  goldenFrame.style.opacity = Math.min(value, 1);
  blueFrame.style.opacity = Math.max(0, value - 1);
  const phase = Math.round(value);
  stage.dataset.light = ['day', 'golden', 'night'][phase];
  lightRange.setAttribute('aria-valuetext', ['Day', 'Golden hour', 'Blue hour'][phase]);
}
lightRange.addEventListener('input', updateLight);
updateLight();

const scene = document.querySelector('.scene-map');
const visual = document.querySelector('#visual');
const rotateButton = document.querySelector('#tower-rotate');
const viewStatus = document.querySelector('#tower-view-status');
let facing = 'front';
let rotating = false;

function updateTowerFraming() {
  if (!visual.clientWidth || !visual.clientHeight) return;
  const width = Math.min(1600, 892.8 * visual.clientWidth / visual.clientHeight);
  // Keep the tower centered on phones, then ease toward the full landscape
  // composition as the viewport grows. Artwork and floor hits share this crop.
  const progress = Math.max(0, Math.min(1, (visual.clientWidth - 600) / 600));
  const towerCenter = facing === 'back' ? 414 : 531;
  const center = towerCenter + (800 - towerCenter) * progress;
  const left = Math.max(0, Math.min(1600 - width, center - width / 2));
  const tower = document.querySelector('#tower');
  const framing = `${left} 0 ${width} 892.8`;
  if (tower.getAttribute('viewBox') !== framing) tower.setAttribute('viewBox', framing);
}
if ('ResizeObserver' in window) new ResizeObserver(updateTowerFraming).observe(visual);
else window.addEventListener('resize', updateTowerFraming);
updateTowerFraming();

async function switchTowerView() {
  if (rotating) return;
  rotating = true;
  rotateButton.setAttribute('aria-busy', 'true');
  const nextFacing = facing === 'front' ? 'back' : 'front';
  const sources = ['day', 'golden', 'night'].map(phase => 'assets/hero/' + nextFacing + '/' + phase + '.webp');
  const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animations = [];
  let loadingTimeout;

  try {
    await Promise.race([Promise.all(sources.map(source => {
      const image = new Image();
      image.src = source;
      return image.decode();
    })), new Promise((_, reject) => {
      loadingTimeout = setTimeout(() => reject(new Error('View loading timed out')), 15000);
    })]);
    // Fade out before exchanging angles: overlapping renders produces a double tower.
    stage.dataset.switching = 'true';
    if (animate) {
      const outgoing = scene.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 160, easing: 'ease-in', fill: 'forwards'
      });
      animations.push(outgoing);
      await outgoing.finished;
    }
    [dayFrame, goldenFrame, blueFrame].forEach((frame, index) => frame.setAttribute('href', sources[index]));
    facing = nextFacing;
    updateTowerFraming();
    stage.dataset.facing = facing;
    updateTowerBoundaries();
    rotateButton.setAttribute('aria-pressed', String(facing === 'back'));
    rotateButton.setAttribute('aria-label', facing === 'back' ? 'Front view' : 'Rear view');
    rotateButton.title = facing === 'back' ? 'Show front view' : 'Show rear view';
    viewStatus.textContent = (facing === 'back' ? 'Rear' : 'Front') + ' view. Select a highlighted floor to explore its plan.';
    if (animate) {
      // Give the decoded SVG images a paint before revealing them; no stretching or skew.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const incoming = scene.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 260, easing: 'ease-out', fill: 'both'
      });
      animations.push(incoming);
      await incoming.finished;
    }
  } catch {
    viewStatus.textContent = 'Could not switch tower views. Try again.';
  } finally {
    clearTimeout(loadingTimeout);
    animations.forEach(animation => animation.cancel());
    delete stage.dataset.switching;
    rotating = false;
    rotateButton.removeAttribute('aria-busy');
  }
}
rotateButton.addEventListener('click', switchTowerView);

// Horizontal swipes change the view; vertical gestures still scroll the mobile page.
let swipeStart;
let suppressClickUntil = 0;
visual.addEventListener('pointerdown', event => {
  swipeStart = event.isPrimary && event.pointerType === 'touch' && !event.target.closest('button')
    ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
});
visual.addEventListener('pointercancel', () => { swipeStart = null; });
visual.addEventListener('pointerup', event => {
  if (!swipeStart || event.pointerId !== swipeStart.id) return;
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  suppressClickUntil = performance.now() + 400;
  switchTowerView();
});
visual.addEventListener('click', event => {
  if (performance.now() >= suppressClickUntil || event.target.closest('button')) return;
  event.preventDefault();
  event.stopPropagation();
}, true);

function update() {
  stage.dataset.homeType = homeType;
  const isCombined = homeType === 'combined';
  const availableFloors = getHomeTypeFloors(homeType);
  const standardRegionsEnabled = homeType === 'standard';
  for (const {floor, region, button} of floors) {
    const selected = floor === selectedFloor;
    const highlighted = homeType === 'duplex' ? floor === 22 || floor === 23 : selected;
    region.classList.toggle('active', selected && standardRegionsEnabled);
    region.setAttribute('aria-pressed', String(selected && standardRegionsEnabled));
    const enabled = standardRegionsEnabled && isPlanUnlocked(floor);
    region.setAttribute('tabindex', enabled ? '0' : '-1');
    region.setAttribute('aria-disabled', String(!enabled));
    button.disabled = !availableFloors.includes(floor);
    button.classList.toggle('active', highlighted);
    button.setAttribute('aria-pressed', String(highlighted));
  }
  duplexRegion.classList.toggle('active', homeType === 'duplex');
  duplexRegion.setAttribute('aria-pressed', String(homeType === 'duplex'));
  duplexRegion.setAttribute('tabindex', homeType === 'duplex' ? '0' : '-1');
  duplexRegion.setAttribute('aria-disabled', String(!isHomeTypeUnlocked('duplex')));
  combinedRegion.classList.toggle('active', isCombined);
  combinedRegion.setAttribute('aria-pressed', String(isCombined && selectedFloor === combinedFloor));
  combinedRegion.setAttribute('tabindex', isCombined ? '0' : '-1');
  combinedRegion.setAttribute('aria-disabled', String(!isHomeTypeUnlocked('combined')));
  range.min = Math.min(...availableFloors);
  range.max = Math.max(...availableFloors);
  range.previousElementSibling.textContent = range.min.padStart(2, '0');
  range.nextElementSibling.textContent = range.max.padStart(2, '0');
  range.disabled = availableFloors.length === 1;
  range.title = unlockedPlanFloors.length === 1 ? 'Only Floor ' + defaultPlanFloor + ' is unlocked' : '';
  heading.textContent = homeType === 'duplex' ? 'Floors 22–23' : selectedFloor === null ? 'Choose floor' : 'Floor ' + selectedFloor;
  homeTypeButtons.forEach(button => {
    button.disabled = !isHomeTypeUnlocked(button.dataset.homeType);
    button.title = button.disabled ? 'These floor plans are locked' : '';
    button.setAttribute('aria-pressed', String(button.dataset.homeType === homeType));
  });
  range.value = selectedFloor ?? defaultPlanFloor;
  range.setAttribute('aria-valuetext', homeType === 'duplex' ? 'Duplex floors 22 to 23' : 'Floor ' + range.value);
  range.style.setProperty('--fill', (Number(range.value) - Number(range.min))
    / (Number(range.max) - Number(range.min) || 1) * 100 + '%');
  const usesReference = selectedFloor !== null && !plans[selectedFloor];
  const previewFloor = usesReference ? referencePlanFloor : selectedFloor;
  const plan = plans[previewFloor];
  const canExplore = isPlanUnlocked(selectedFloor);
  previewButton.hidden = !plan;
  previewButton.disabled = planButton.disabled = !canExplore;
  planButton.hidden = !canExplore;
  previewButton.setAttribute('aria-label', usesReference ? 'Open Floor 19 reference layout' : 'Open floor plan');
  planButton.querySelector('span').textContent = usesReference ? 'View reference plan' : 'Explore floor plan';
  const thumbnail = plan && (planThumbnails[previewFloor] ?? plan[0]);
  if (plan && previewOutline.getAttribute('href') !== planImageSource(thumbnail)) {
    preparePlanImage(planImageSource(thumbnail)).then(() => {
      if (selectedFloor === previewFloor) placePlanImage(previewOutline, previewFloor, thumbnail);
    }).catch(() => {});
  }
  if (canExplore) prepareFloorPlan(selectedFloor).catch(() => {});
}

function selectFloor(floor) {
  if (floor !== null && !isPlanUnlocked(floor)) return;
  if (floor !== null && !getHomeTypeFloors(homeType).includes(floor)) return;
  selectedFloor = floor;
  update();
}

for (let index = 0; index < slabEdges.length - 1; index++) {
  const floor = topFloor - index;
  const region = document.createElementNS(svgNamespace, 'polygon');
  region.setAttribute('points', floorBandPoints(slabEdges, index));
  region.setAttribute('data-scene-region', '');
  region.setAttribute('role', 'button');
  region.setAttribute('tabindex', '0');
  region.setAttribute('aria-label', 'Floor ' + floor);
  region.setAttribute('aria-pressed', 'false');
  region.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch' || homeType !== 'standard' || !isPlanUnlocked(floor)) return;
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
  if (!isPlanUnlocked(floor)) {
    const label = document.createElement('small');
    label.textContent = 'Locked';
    button.append(label);
    button.title = 'Floor ' + floor + ' plan is locked';
  }
  button.setAttribute('aria-label', 'Floor ' + floor);
  button.addEventListener('click', () => {
    selectFloor(floor);
    picker.close();
  });
  controls.append(button);
  floors.push({floor, region, button});
}
controls.replaceChildren(...floors.slice().sort((a, b) => a.floor - b.floor).map(({button}) => button));

// Unit 2207 spans the left bays of the front façade between the Floor 22 slab edges.
const combinedRegion = addSvg(map, 'path', {
  d: 'M377 212 L461 204 L461 229 L377 236 Z',
  class: 'combined-hit', role: 'button', tabindex: '-1',
  'aria-label': 'Unit ' + getPlanUnitLabel(22, 'West') + ', combined residence on Floor 22', 'aria-pressed': 'false'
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
  'aria-label': 'Unit ' + getPlanUnitLabel(22, 'East') + ', duplex across floors 22 and 23', 'aria-pressed': 'false'
});

const frontCombinedPath = combinedRegion.getAttribute('d');
const frontDuplexPath = duplexRegion.getAttribute('d');
function updateTowerBoundaries() {
  const edges = facing === 'back' ? rearSlabEdges : slabEdges;
  floors.forEach(({ region }, index) => region.setAttribute('points', floorBandPoints(edges, index)));
  combinedRegion.setAttribute('d', facing === 'back'
    ? rearWingPath(edges[1], edges[2], 0, .4) : frontCombinedPath);
  duplexRegion.setAttribute('d', facing === 'back'
    ? rearWingPath(edges[0], edges[2], .67, 2) : frontDuplexPath);
}
duplexRegion.addEventListener('pointerenter', event => {
  if (event.pointerType !== 'touch' && homeType === 'duplex') selectFloor(22);
});
duplexRegion.addEventListener('click', () => {
  if (!isHomeTypeUnlocked('duplex')) return;
  homeType = 'duplex';
  selectFloor(22);
});
duplexRegion.addEventListener('keydown', event => {
  if (!isHomeTypeUnlocked('duplex')) return;
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  homeType = 'duplex';
  selectFloor(22);
});

homeTypeButtons.forEach(button => button.addEventListener('click', () => {
  homeType = button.dataset.homeType;
  if (homeType === 'duplex') selectedFloor = 22;
  if (homeType === 'combined') selectedFloor = combinedFloor;
  update();
}));

let planNavigationRequest = 0;
async function openPlan() {
  if (planButton.disabled) return;
  if (!await MayfairCuration.requireProfile()) return;
  const request = ++planNavigationRequest;
  const targetFloor = homeType === 'duplex' ? 22 : selectedFloor, targetType = homeType;
  planButton.setAttribute('aria-busy', 'true');
  planButton.querySelector('span').textContent = 'Loading floor plan…';
  try {
    await prepareFloorPlan(targetFloor);
    if (request !== planNavigationRequest || homeType !== targetType
      || (homeType !== 'duplex' && selectedFloor !== targetFloor)) return;
    const params = new URLSearchParams({ floor: targetFloor });
    if (towerParams.get('unit') === 'm') params.set('unit', 'm');
    if (stage.dataset.light !== 'day') params.set('light', stage.dataset.light);
    if (homeType !== 'standard') params.set('type', homeType);
    history.replaceState(null, '', '?' + params);
    if (homeType === 'combined') params.set('area', 'West');
    location.href = 'floor-plan?' + params;
  } catch {
    viewStatus.textContent = 'The floor plan could not load. Please try again.';
  } finally {
    if (request === planNavigationRequest) {
      planButton.removeAttribute('aria-busy');
      update();
    }
  }
}

range.addEventListener('input', () => selectFloor(Number(range.value)));
previewButton.addEventListener('click', openPlan);
planButton.addEventListener('click', openPlan);
document.querySelector('#choose-floor').addEventListener('click', () => picker.showModal());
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
  warmFloorPlans(selectedFloor);
  const finishIntro = () => { if (intro.open) intro.close(); };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let introTimeout = setTimeout(finishIntro, reducedMotion ? 1800 : 7000);
  intro.addEventListener('close', () => {
    clearTimeout(introTimeout);
    introVideo.pause();
  }, { once: true });
  if (!reducedMotion) {
    introVideo.defaultPlaybackRate = 1.3;
    introVideo.playbackRate = 1.3;
    introVideo.addEventListener('ended', finishIntro, { once: true });
    introVideo.play().catch(() => {
      if (!intro.open) return;
      clearTimeout(introTimeout);
      introTimeout = setTimeout(finishIntro, 1800);
    });
  }
}
