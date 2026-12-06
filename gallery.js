'use strict';

const collections = {
  interiors: [
    ['02', 'Living room'],
    ['01', 'Dining and living'],
    ['03', 'Primary bedroom'],
    ['04', 'Bedroom suite'],
    ['05', 'Guest bedroom'],
    ['07', 'Children’s room']
  ],
  amenities: [
    ['07', 'Swimming pool'],
    ['08', 'Children’s play area'],
    ['11', 'Garden lounge'],
    ['12', 'Yoga deck'],
    ['13', 'Games terrace'],
    ['14', 'Viewing terrace'],
    ['15', 'Playground']
  ]
};

const params = new URLSearchParams(location.search);
const requestedFloor = Number(params.get('floor'));
const floor = Object.hasOwn(plans, requestedFloor) ? requestedFloor : 23;
const [,, areas] = plans[floor];
const requestedArea = params.get('area');
const backParams = new URLSearchParams({ floor });
if (areas.includes(requestedArea)) backParams.set('area', requestedArea);
if (params.get('light') === 'night') backParams.set('light', 'night');
if (params.get('unit') === 'm') backParams.set('unit', 'm');
if (['combined', 'duplex'].includes(params.get('type'))) backParams.set('type', params.get('type'));
document.querySelector('#gallery-back').href = 'floor-plan.html?' + backParams;
document.querySelector('#gallery-floor').textContent = 'Floor ' + floor;

const hero = document.querySelector('#gallery-hero');
const galleryVisual = document.querySelector('.gallery-visual');
const title = document.querySelector('#gallery-title');
const count = document.querySelector('#gallery-count');
const strip = document.querySelector('#gallery-strip');
const categoryButtons = document.querySelectorAll('[data-category]');
const panelToggle = document.querySelector('#gallery-panel-toggle');
let category = 'interiors';
let activeIndex = 0;
let swipeStart = null;

panelToggle.addEventListener('click', () => {
  const collapsed = panelToggle.closest('.gallery-console').classList.toggle('is-collapsed');
  panelToggle.setAttribute('aria-expanded', String(!collapsed));
  panelToggle.setAttribute('aria-label', collapsed ? 'Expand gallery controls' : 'Collapse gallery controls');
});

function showPhoto(index) {
  activeIndex = index;
  const [id, label] = collections[category][index];
  const next = 'assets/gallery/' + category + '-' + id + '.jpg';
  if (hero.getAttribute('src') !== next) hero.src = next;
  hero.alt = label;
  title.textContent = label;
  count.textContent = (index + 1) + ' / ' + collections[category].length;
  Array.from(strip.children).forEach((button, position) => {
    button.setAttribute('aria-pressed', String(position === index));
  });
  const bounds = strip.getBoundingClientRect();
  const thumbnailBounds = strip.children[index].getBoundingClientRect();
  if (thumbnailBounds.left < bounds.left) strip.scrollLeft += thumbnailBounds.left - bounds.left;
  if (thumbnailBounds.right > bounds.right) strip.scrollLeft += thumbnailBounds.right - bounds.right;
}

function stepPhoto(step) {
  const length = collections[category].length;
  showPhoto((activeIndex + step + length) % length);
}

function showCollection(nextCategory) {
  category = nextCategory;
  categoryButtons.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.category === category));
  });
  strip.replaceChildren();
  collections[category].forEach(([id, label], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', label);
    const image = new Image();
    image.src = 'assets/gallery/' + category + '-' + id + '-thumb.jpg';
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
