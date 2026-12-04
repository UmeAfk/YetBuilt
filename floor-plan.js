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
const requestedFloor = Number(params.get('floor'));
const floor = Object.hasOwn(plans, requestedFloor) ? requestedFloor : 23;
const returnParams = new URLSearchParams({ floor });
if (params.get('light') === 'night') returnParams.set('light', 'night');

const svgNamespace = 'http://www.w3.org/2000/svg';
const planTitle = document.querySelector('#plan-title');
const planOutline = document.querySelector('#plan-outline');
const furnishedPlan = document.querySelector('#furnished-plan');
const planReveals = document.querySelector('#plan-reveals');
document.querySelector('#back-to-tower').href = 'index.html?' + returnParams;
document.title = 'Floor ' + floor + ' plan · Mayfair';

function addSvg(parent, tag, attributes) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  parent.append(element);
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
}

renderPlan();
