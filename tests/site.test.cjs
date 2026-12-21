const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawn, execFileSync } = require('node:child_process');
const os = require('node:os');
const { once } = require('node:events');
const { JSDOM, VirtualConsole } = require('jsdom');
const root = path.resolve(__dirname, '..');
const pages = { tower: 'index', plan: 'floor-plan', gallery: 'gallery' };
const scripts = { tower: 'viewer', plan: 'floor-plan', gallery: 'gallery' };

function load(page, query = '', { mobile = false, decodeImage, setupWindow } = {}) {
  const errors = [];
  const navigationAttempts = [];
  const console = new VirtualConsole();
  console.on('jsdomError', error => {
    if (error.message.includes('navigation')) navigationAttempts.push(error);
    else errors.push(error);
  });
  const dom = new JSDOM(fs.readFileSync(path.join(root, pages[page] + '.html'), 'utf8'), {
    url: 'https://example.test/' + pages[page] + query,
    runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: console
  });
  const w = dom.window;
  w.performance.getEntriesByType = () => [];
  w.matchMedia = query => ({ matches: query.includes('prefers-reduced-motion') ? true : mobile, addEventListener() {}, removeEventListener() {} });
  w.HTMLElement.prototype.animate = w.SVGElement.prototype.animate = () => ({ finished: Promise.resolve(), cancel() {} });
  w.HTMLElement.prototype.getAnimations = w.SVGElement.prototype.getAnimations = () => [];
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new w.Event('close')); };
  w.HTMLMediaElement.prototype.pause = () => {};
  w.HTMLMediaElement.prototype.play = () => Promise.resolve();
  w.Image.prototype.decode = function () { return decodeImage ? decodeImage(this) : Promise.resolve(); };
  setupWindow?.(w);
  for (const script of ['plan-data', scripts[page], 'site-ui']) {
    vm.runInContext(fs.readFileSync(path.join(root, 'src/js/' + script + '.js'), 'utf8'), dom.getInternalVMContext());
  }
  return { w, dom, errors, navigationAttempts, get: expression => vm.runInContext(expression, dom.getInternalVMContext()) };
}

test('all floors, residence modes, unit links and invalid URLs initialize safely', () => {
  const data = load('plan', '?floor=23');
  const plans = data.get('plans');
  let count = 0;
  const check = (page, query) => {
    const result = load(page, query);
    assert.deepEqual(result.errors, [], page + query);
    for (const element of result.w.document.querySelectorAll('[href],[src]')) {
      const file = element.getAttribute('href') || element.getAttribute('src');
      if (file?.startsWith('assets/')) assert.ok(fs.existsSync(path.join(root, file)), file);
    }
    if (page === 'plan') {
      const labels = [...result.w.document.querySelectorAll('.plan-reveal .plan-unit-label text')].map(node => node.textContent);
      const rows = [...result.w.document.querySelectorAll('.unit-option strong')].map(node => node.textContent);
      assert.deepEqual(labels, rows);
      assert.ok(labels.length > 0);
      assert.ok(labels.every(label => /^Unit \d+(?:\/\d+)*$/.test(label)));
    }
    result.w.close(); count++;
  };
  for (let floor = 9; floor <= 23; floor++) {
    for (const page of Object.keys(pages)) {
      for (const type of ['', 'standard', 'combined', 'duplex']) check(page, `?floor=${floor}&type=${type}`);
    }
    for (const area of plans[floor][2]) {
      for (const page of ['plan', 'gallery']) check(page, `?floor=${floor}&area=${area}`);
    }
  }
  for (const query of ['', '?floor=-1', '?floor=NaN', '?floor=999', '?floor=19&area=__proto__', '?floor=22&type=constructor', '?floor=23&area=%3Cscript%3E']) {
    for (const page of Object.keys(pages)) check(page, query);
  }
  assert.equal(count, 269);
  data.w.close();
});

test('architectural unit numbers, including split west residences, stay visible', () => {
  const expected = {
    9: ['901/02', '903/04'], 10: ['1001/02', '1003/04', '1006', '1007'],
    11: ['1101/02', '1103/04'], 12: ['1201', '1207'],
    13: ['1301/02', '1303/04'], 14: ['1401/02', '1403/04'],
    15: ['1501/02', '1503/04'], 16: ['1601'], 17: ['1701/02', '1703/04'],
    18: ['1801/02'], 19: ['1901/02', '1903/04'], 20: ['2001', '2003/04', '2006/07'],
    21: ['2101/02'], 22: ['2201/02', '2203/04/2303', '2205/06', '2207/08'],
    23: ['2301/02', '2303', '2305', '2307']
  };
  const owners = {
    9: [905, 907, 906], 10: [1005], 11: [1105, 1107, 1106],
    12: [1205, 1206, 1203, 1204], 13: [1305, 1307, 1306],
    14: [1405, 1407, 1406], 15: [1505, 1507, 1506],
    16: [1604, 1606, 1605, 1603], 17: [1705, 1707, 1706],
    18: [1805, 1807, 1806, 1803, 1804], 19: [1905, 1906],
    20: [2005], 21: [2105, 2106, 2103, 2104], 22: [], 23: []
  };
  for (const [floor, numbers] of Object.entries(expected)) {
    const result = load('plan', '?floor=' + floor);
    assert.deepEqual([...result.w.document.querySelectorAll('.plan-reveal .plan-unit-label text')].map(node => node.textContent), numbers.map(number => 'Unit ' + number));
    assert.deepEqual([...result.w.document.querySelectorAll('.plan-owner-label text')].map(node => node.textContent), owners[floor].map(number => number + ' (Owner)'));
    assert.equal(result.w.document.querySelectorAll('.plan-area').length, numbers.length);
    assert.equal(result.w.document.querySelectorAll('.unit-option').length, numbers.length);
    const image = result.w.document.querySelector('#plan-outline');
    const left = Number(image.getAttribute('x'));
    const right = left + Number(image.getAttribute('width'));
    const top = Number(image.getAttribute('y'));
    const bottom = top + Number(image.getAttribute('height'));
    for (const label of result.w.document.querySelectorAll('.plan-unit-label')) {
      const [x, y] = label.getAttribute('transform').match(/[\d.]+/g).map(Number);
      const direction = label.dataset.area;
      if (direction === 'west') assert.ok(x + 180 < left);
      if (direction === 'east') assert.ok(x - 180 > right);
      if (direction === 'north') assert.ok(y + 72 < top);
      if (direction === 'south') assert.ok(y - 72 > bottom);
      assert.ok(label.querySelector('.plan-unit-leader'));
      assert.ok(x - 180 >= 300 && x + 180 <= 3500);
      assert.ok(y - 72 >= 80 && y + 72 <= 2600);
    }
    result.w.close();
  }
  for (const [query, name] of [
    ['?floor=19&area=North', '1901/02'],
    ['?floor=20&area=West', '2006/07'],
    ['?floor=22&type=combined', '2207/08'],
    ['?floor=22&type=duplex', '2203/04/2303'],
    ['?floor=23&type=duplex', '2303']
  ]) {
    const { w } = load('gallery', query);
    assert.equal(w.document.querySelector('#gallery-floor').textContent, 'Unit ' + name);
    w.close();
  }
});

test('fullscreen fallback works on every page and Escape restores controls', () => {
  for (const page of Object.keys(pages)) {
    const { w } = load(page, '?floor=19');
    const button = w.document.querySelector('.site-fullscreen');
    assert.equal(button.getAttribute('aria-pressed'), 'false');
    button.click();
    assert.equal(w.document.documentElement.classList.contains('site-focus-mode'), true);
    assert.equal(button.getAttribute('aria-pressed'), 'true');
    w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' }));
    assert.equal(button.getAttribute('aria-pressed'), 'false');
    button.click(); button.click();
    assert.equal(w.document.documentElement.classList.contains('site-focus-mode'), false);
    w.close();
  }
});

test('standard and WebKit fullscreen APIs synchronize button and browser exit', async () => {
  for (const webkit of [false, true]) {
    const { w } = load('plan', '?floor=19');
    const doc = w.document, root = doc.documentElement;
    const property = webkit ? 'webkitFullscreenElement' : 'fullscreenElement';
    const change = webkit ? 'webkitfullscreenchange' : 'fullscreenchange';
    Object.defineProperty(doc, property, { value: null, writable: true });
    root[webkit ? 'webkitRequestFullscreen' : 'requestFullscreen'] = () => {
      doc[property] = root; doc.dispatchEvent(new w.Event(change));
      return webkit ? undefined : Promise.resolve();
    };
    doc[webkit ? 'webkitExitFullscreen' : 'exitFullscreen'] = () => {
      doc[property] = null; doc.dispatchEvent(new w.Event(change));
      return webkit ? undefined : Promise.resolve();
    };
    const button = doc.querySelector('.site-fullscreen');
    button.click(); await new Promise(setImmediate);
    assert.equal(doc[property], root);
    assert.equal(button.getAttribute('aria-pressed'), 'true');
    button.click(); await new Promise(setImmediate);
    assert.equal(doc[property], null);
    assert.equal(button.getAttribute('aria-pressed'), 'false');
    button.click(); await new Promise(setImmediate);
    // Simulate leaving fullscreen through the browser's Escape/control.
    doc[property] = null; doc.dispatchEvent(new w.Event(change));
    assert.equal(button.getAttribute('aria-pressed'), 'false');
    w.close();
  }
});

test('fullscreen denial keeps the expanded fallback usable', async () => {
  const { w } = load('plan', '?floor=19');
  w.document.documentElement.requestFullscreen = () => Promise.reject(new Error('Unavailable'));
  const button = w.document.querySelector('.site-fullscreen');
  button.click(); await new Promise(setImmediate);
  assert.equal(button.getAttribute('aria-pressed'), 'true');
  button.click(); await new Promise(setImmediate);
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  w.close();
});

test('fullscreen inside the embedded tour does not change the surrounding viewer mode', () => {
  const { w } = load('gallery', '?floor=19&area=East');
  const frame = w.document.querySelector('iframe');
  Object.defineProperty(w.document, 'fullscreenElement', { value: frame, writable: true });
  w.document.dispatchEvent(new w.Event('fullscreenchange'));
  assert.equal(w.document.documentElement.classList.contains('site-focus-mode'), false);
  w.document.fullscreenElement = null;
  w.document.dispatchEvent(new w.Event('fullscreenchange'));
  assert.equal(w.document.querySelector('.site-fullscreen').getAttribute('aria-pressed'), 'false');
  w.close();
});

test('phone crop tracks the front and rear tower with aligned SVG coordinates', async () => {
  const result = load('tower', '?floor=19');
  const visual = result.w.document.querySelector('#visual');
  Object.defineProperty(visual, 'clientWidth', { value: 390, configurable: true });
  Object.defineProperty(visual, 'clientHeight', { value: 650, configurable: true });
  result.get('updateTowerFraming()');
  let view = result.w.document.querySelector('#tower').getAttribute('viewBox').split(' ').map(Number);
  assert.ok(Math.abs(view[0] + view[2] / 2 - 531) < 1);
  assert.ok(view[2] < 600);
  await result.get('switchTowerView()');
  view = result.w.document.querySelector('#tower').getAttribute('viewBox').split(' ').map(Number);
  assert.ok(Math.abs(view[0] + view[2] / 2 - 414) < 1);
  assert.equal(result.w.document.querySelector('#tower-day').getAttribute('href'), 'assets/hero/back/day.webp');
  Object.defineProperty(visual, 'clientWidth', { value: 1600 });
  Object.defineProperty(visual, 'clientHeight', { value: 892.8 });
  result.get('updateTowerFraming()');
  assert.equal(result.w.document.querySelector('#tower').getAttribute('viewBox'), '0 0 1600 892.8');
  result.w.close();
});

test('plan and gallery agree on combined and duplex URL normalization', () => {
  for (const [type, floor, area, number] of [['combined', 22, 'West', 2207], ['duplex', 23, 'East', 2303]]) {
    for (const page of ['plan', 'gallery']) {
      const result = load(page, `?floor=19&type=${type}&area=North&evil=%3Cscript%3E&unit=x`);
      const params = new URL(result.w.location.href).searchParams;
      assert.equal(params.get('floor'), String(floor));
      assert.equal(params.get('area'), area);
      assert.equal(params.has('evil'), false);
      assert.equal(params.has('unit'), false);
      if (page === 'gallery') assert.match(result.w.document.title, new RegExp('Unit ' + number));
      result.w.close();
    }
  }
});

test('measurement preference survives navigation in both directions', () => {
  for (const page of ['plan', 'gallery']) {
    const result = load(page, '?floor=19&area=East');
    const attribute = page === 'plan' ? 'data-unit' : 'data-dimension-unit';
    for (const unit of ['m', 'ft']) {
      result.w.document.querySelector(`[${attribute}="${unit}"]`).click();
      assert.equal(new URL(result.w.location.href).searchParams.get('unit'), unit === 'm' ? 'm' : null);
      if (page === 'gallery') assert.equal(new URL(result.w.document.querySelector('#gallery-back').href).searchParams.get('unit'), unit === 'm' ? 'm' : null);
    }
    result.w.close();
  }
});

test('only the latest annotated unit areas appear in plans, galleries and furnished views', async () => {
  const expected = new Map();
  for (const [numbers, values] of [
    [[1201, 1601, 2001], ['63.57/684', '10.98/118', '4.60/50', '79.15/852']],
    [[903, 1003, 1103, 1303, 1403, 1503, 1703, 1903, 2003], ['196.39/2,114', '18.71/201', '2.77/30', '217.87/2,345']],
    [[901, 1001, 1101, 1301, 1701, 1901, 2101, 2201, 2301], ['123.35/1,328', '15.72/169', '3.18/34', '142.25/1,531']],
    [[1401, 1501, 1801], ['85.81/924', '15.73/169', '2.33/25', '103.87/1,118']],
    [[1207], ['106.25/1,144', '11.11/120', '2.74/29', '120.10/1,293']],
    [[1006, 1007], ['89.94/968', '6.38/69', '2.75/30', '99.07/1,066']],
    [[2006], ['199.86/2,151', '17.67/190', '2.46/26', '219.99/2,368']],
    [[2205, 2305], ['169.38/1,823', '26.14/281', '2.76/30', '198.28/2,134']],
    [[2207, 2307], ['182.93/1,969', '12.93/139', '3.07/33', '198.93/2,141']],
    [[2203, 2303], ['352.14/3,790', '26.77/288', '3.29/35', '382.20/4,114']]
  ]) {
    for (const number of numbers) expected.set(number, values.map(value => value.split('/')));
  }
  const data = load('plan', '?floor=23');
  const plans = data.get('plans'), drawings = data.get('unitDrawings');
  assert.equal(Object.keys(data.get('unitMeasurements')).length, expected.size);
  for (const [floor, plan] of Object.entries(plans)) {
    for (const area of plan[2]) {
      const number = data.get(`getPlanUnitNumber(${floor}, ${JSON.stringify(area)})`);
      const label = data.get(`getPlanUnitLabel(${floor}, ${JSON.stringify(area)})`);
      const values = expected.get(number);
      for (const [unit, index, suffix] of [['ft', 1, ' ft²'], ['m', 0, ' m²']]) {
        const query = `?floor=${floor}&area=${area}&unit=${unit}`;
        const result = load('plan', query);
        const row = [...result.w.document.querySelectorAll('.unit-option')]
          .find(option => option.querySelector('strong').textContent === 'Unit ' + label);
        const formatted = values?.map(value => value[index] + suffix) ?? [];
        assert.equal(row.querySelector('.home-area').textContent, formatted[0] ?? '—', label);
        if (drawings[number]) {
          const gallery = load('gallery', query);
          const panel = gallery.w.document.querySelector('#gallery-dimensions');
          assert.equal(panel.hidden, !values, label);
          assert.deepEqual([...panel.querySelectorAll('dd')].map(node => node.textContent), formatted, label);
          if ([2203, 2303].includes(number)) {
            assert.equal(panel.querySelector('h2').textContent, 'Combined duplex area');
            assert.equal(row.querySelector('.home-area').title, 'Combined duplex carpet area for both levels');
          }
          if ([2207, 2307].includes(number)) {
            assert.match(gallery.w.document.querySelector('#gallery-title').textContent, /^4 BHK West/);
            gallery.w.document.querySelector('[data-step="1"]').click();
            assert.equal(gallery.w.document.querySelector('#gallery-title').textContent, '3 BHK · Reference dimensions');
          }
          gallery.w.close();
        } else {
          result.w.document.querySelector('#explore-floor-render').click();
          await new Promise(setImmediate);
          const dialog = result.w.document.querySelector('#mobile-image-viewer');
          assert.ok(dialog?.open, label);
          assert.equal(Boolean(dialog.querySelector('.residence-measurements')), Boolean(values), label);
          assert.deepEqual([...dialog.querySelectorAll('dd')].map(node => node.textContent), formatted, label);
        }
        result.w.close();
      }
    }
  }
  data.w.close();
});

test('tour is unloaded on close and can be reopened', () => {
  const { w } = load('gallery', '?floor=19&area=East');
  const doc = w.document;
  doc.querySelector('[data-category="interiors"]').click();
  const frame = doc.querySelector('iframe');
  for (let attempt = 0; attempt < 2; attempt++) {
    doc.querySelector('#gallery-immersive').click();
    assert.equal(new URL(frame.src).origin, 'https://tour.panoee.net');
    frame.dispatchEvent(new w.Event('load'));
    assert.equal(doc.querySelector('#gallery-tour-loading').hidden, true);
    doc.querySelector('#gallery-tour-dialog').close();
    assert.equal(frame.hasAttribute('src'), false);
    assert.equal(frame.getAttribute('aria-hidden'), 'true');
    assert.equal(doc.querySelector('#gallery-tour-loading').hidden, false);
  }
  w.close();
});

test('tour delegates only recognized optional permissions and keeps fullscreen', () => {
  for (const supported of [null, ['fullscreen', 'accelerometer', 'gyroscope']]) {
    const { w } = load('gallery', '?floor=23&area=North', { setupWindow(w) {
      if (supported) w.document.featurePolicy = { features: () => supported };
    } });
    const frame = w.document.querySelector('#gallery-tour-frame');
    assert.equal(frame.getAttribute('allow'), 'fullscreen');
    w.document.querySelector('[data-category="interiors"]').click();
    w.document.querySelector('#gallery-immersive').click();
    assert.equal(frame.getAttribute('allow'), supported ? 'fullscreen; accelerometer; gyroscope' : 'fullscreen');
    assert.equal(frame.hasAttribute('allowfullscreen'), true);
    assert.equal(new URL(frame.src).origin, 'https://tour.panoee.net');
    w.close();
  }
});

test('browsers without modern sensor support retain tilt without legacy sensor listeners', () => {
  const events = [];
  const { w, errors } = load('gallery', '?floor=23&area=North', { setupWindow(w) {
    w.DeviceOrientationEvent = function () {};
    w.matchMedia = () => ({ matches: false, addEventListener() {} });
    const add = w.addEventListener.bind(w);
    w.addEventListener = (type, ...args) => { events.push(type); return add(type, ...args); };
    Object.defineProperty(w, 'orientation', { get() { throw new Error('Deprecated orientation read'); } });
  } });
  assert.equal(events.includes('deviceorientation'), false);
  assert.equal(events.includes('orientationchange'), false);
  const hero = w.document.querySelector('#gallery-hero');
  hero.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  assert.equal(hero.style.getPropertyValue('--cutsection-yaw'), '4deg');
  assert.deepEqual(errors, []);
  w.close();
});

test('duplex level switching updates unit labels without reloading', async () => {
  const result = load('plan', '?floor=22&type=duplex');
  result.w.document.querySelector('.unit-option').click();
  await new Promise(setImmediate);
  assert.equal(result.w.document.querySelector('.plan-unit-label text').textContent, 'Unit 2303');
  result.w.document.querySelector('.unit-option').click();
  await new Promise(setImmediate);
  assert.equal(result.w.document.querySelector('.plan-unit-label text').textContent, 'Unit 2203/04/2303');
  result.w.close();
});

test('plans stay covered until both images decode and failed loads can be retried', async () => {
  const pending = new Map();
  const result = load('plan', '?floor=16', { decodeImage(image) {
    return new Promise((resolve, reject) => pending.set(image.getAttribute('src'), { resolve, reject }));
  } });
  const doc = result.w.document, paper = doc.querySelector('.plan-paper');
  const sources = result.get('plans[16].slice(0, 2)').map(file => 'assets/plans/' + file);
  assert.equal(paper.getAttribute('aria-busy'), 'true');
  assert.equal(paper.classList.contains('has-ready-plan'), false);
  pending.get(sources[0]).resolve();
  await new Promise(setImmediate);
  assert.equal(paper.classList.contains('has-ready-plan'), false);
  pending.get(sources[1]).reject(new Error('Offline'));
  await new Promise(setImmediate);
  assert.equal(doc.querySelector('#plan-loading-retry').hidden, false);
  doc.querySelector('#plan-loading-retry').click();
  pending.get(sources[1]).resolve();
  await new Promise(setImmediate);
  assert.equal(paper.classList.contains('has-ready-plan'), true);
  assert.equal(doc.querySelector('#plan-loading').hidden, true);
  assert.equal(paper.getAttribute('aria-busy'), 'false');
  result.w.close();
});

test('intro warms every floor with two background workers and reuses foreground requests', async () => {
  const pending = [];
  const result = load('tower', '', { decodeImage(image) {
    return new Promise(resolve => pending.push({ image, resolve }));
  } });
  assert.equal(result.w.document.querySelector('#mayfair-intro').open, true);
  assert.equal(result.get('planWarmWorkers'), 2);
  const target = 'assets/plans/optimized/23_2D.webp';
  const count = pending.length;
  const first = result.get(`preparePlanImage('${target}')`);
  const second = result.get(`preparePlanImage('${target}')`);
  assert.equal(first, second);
  assert.equal(pending.length, count);
  while (pending.length) {
    pending.splice(0).forEach(({ resolve }) => resolve());
    await new Promise(setImmediate);
  }
  await first;
  assert.equal(result.get('planWarmWorkers'), 0);
  for (const plan of Object.values(result.get('plans'))) {
    for (const file of plan.slice(0, 2)) assert.equal(result.get(`planMediaCache.has(${JSON.stringify('assets/plans/' + file)})`), true);
  }
  result.w.close();
});

test('pending duplex switches retain the old drawing and ignore superseded requests', async () => {
  const pending = new Map();
  const result = load('plan', '?floor=22&type=duplex', { decodeImage(image) {
    return new Promise(resolve => pending.set(image.getAttribute('src'), resolve));
  } });
  const finish = async floor => {
    for (const file of result.get(`plans[${floor}].slice(0, 2)`)) pending.get('assets/plans/' + file)();
    await new Promise(setImmediate);
  };
  await finish(22);
  const transition = result.get('switchDuplexFloor(23)');
  assert.equal(result.w.document.querySelector('#plan-outline').dataset.floor, '22');
  const cancelled = result.get('switchDuplexFloor(22)');
  await cancelled;
  await finish(23);
  await transition;
  assert.equal(result.w.document.querySelector('#plan-outline').dataset.floor, '22');
  await result.get('switchDuplexFloor(23)');
  assert.equal(result.w.document.querySelector('#plan-outline').dataset.floor, '23');
  result.w.close();
});

test('every residence opens directly on mobile and through Explore on desktop', async () => {
  const data = load('plan', '?floor=23');
  const plans = data.get('plans'), drawings = data.get('unitDrawings');
  for (const mobile of [false, true]) {
    for (const selection of ['list', 'drawing']) {
      for (const [floor, plan] of Object.entries(plans)) {
        for (const area of plan[2]) {
          const result = load('plan', `?floor=${floor}`, { mobile });
          const unit = result.get(`getPlanUnitNumber(${floor}, ${JSON.stringify(area)})`);
          const label = result.get(`getPlanUnitLabel(${floor}, ${JSON.stringify(area)})`);
          const button = result.w.document.querySelector('#explore-floor-render');
          assert.equal(button.hidden, true);
          if (selection === 'list') {
            const row = [...result.w.document.querySelectorAll('.unit-option')].find(row => row.querySelector('strong').textContent === `Unit ${label}`);
            row.click();
          } else {
            const hotspot = result.w.document.querySelector(`.plan-area[aria-label^="Unit ${label}"]`);
            hotspot.dispatchEvent(new result.w.MouseEvent('click', { bubbles: true, detail: 1 }));
          }
          assert.equal(button.hidden, mobile, `Unit ${unit}`);
          assert.equal(result.get('selectedArea'), area);
          if (!mobile) button.click();
          await new Promise(setImmediate);
          if (!drawings[unit]) {
            const dialog = result.w.document.querySelector('#mobile-image-viewer');
            assert.equal(dialog.open, true);
            assert.equal(dialog.getAttribute('aria-label'), `Unit ${label} furnished plan`);
            assert.equal(dialog.querySelector('image').getAttribute('href'), 'assets/plans/' + plan[1]);
            assert.equal(dialog.querySelectorAll('button').length, 1);
            dialog.querySelector('button').click();
            assert.equal(dialog.open, false);
            assert.equal(result.w.document.documentElement.classList.contains('mobile-image-open'), false);
          } else {
            assert.equal(result.navigationAttempts.length, 1, `Unit ${unit} opens its gallery`);
          }
          assert.deepEqual(result.errors, []);
          result.w.close();
        }
      }
    }
  }
  data.w.close();
});

test('mobile hover never reveals a residence or changes the drawing DOM', () => {
  for (const floor of [9, 16, 22, 23]) {
    const { w } = load('plan', `?floor=${floor}`, { mobile: true });
    const observer = new w.MutationObserver(() => {});
    observer.observe(w.document.querySelector('.stage'), { attributes: true, childList: true, subtree: true });
    for (const hotspot of w.document.querySelectorAll('.plan-area')) {
      for (const pointerType of ['mouse', 'pen', 'touch']) {
        for (const type of ['pointerenter', 'pointerleave']) {
          const event = new w.Event(type);
          Object.assign(event, { pointerType });
          hotspot.dispatchEvent(event);
        }
      }
    }
    assert.equal(w.document.querySelectorAll('.plan-reveal.is-active').length, 0);
    assert.equal(observer.takeRecords().length, 0);
    observer.disconnect();
    w.close();
  }
  const { w } = load('plan', '?floor=23');
  w.document.querySelector('.plan-area').dispatchEvent(new w.Event('pointerenter'));
  assert.equal(w.document.querySelectorAll('.plan-reveal.is-active').length, 1);
  w.close();
});

test('mobile unit numbers use compact vertical side labels without callout lines', () => {
  for (let floor = 9; floor <= 23; floor++) {
    const { w } = load('plan', '?floor=' + floor, { mobile: true });
    assert.equal(w.document.querySelector('#plan-image').getAttribute('viewBox'), '600 160 2600 2320');
    for (const label of w.document.querySelectorAll('.plan-unit-label')) {
      const side = label.dataset.area;
      assert.equal(label.querySelector('path'), null);
      assert.equal(label.querySelector('rect'), null);
      assert.equal(label.querySelector('text').getAttribute('transform'), ['west', 'east'].includes(side) ? 'rotate(-90)' : null);
      assert.match(label.textContent, label.classList.contains('plan-owner-label') ? /^\d+ \(Owner\)$/ : /^Unit \d+(?:\/\d+)*$/);
    }
    w.close();
  }
});

test('mobile cutsections, dimensions and interior images open a close-only viewer', () => {
  const { w } = load('gallery', '?floor=23&area=North', { mobile: true });
  const doc = w.document;
  const verify = () => {
    const hero = doc.querySelector('#gallery-hero');
    hero.click();
    const dialog = doc.querySelector('#mobile-image-viewer');
    assert.equal(dialog.open, true);
    assert.equal(dialog.querySelector('img').src, hero.src);
    assert.equal(dialog.querySelector('img').alt, hero.alt);
    assert.equal(dialog.querySelectorAll('button').length, 1);
    assert.equal(dialog.querySelector('button').getAttribute('aria-label'), 'Close image');
    assert.equal(doc.documentElement.classList.contains('mobile-image-open'), true);
    dialog.querySelector('button').click();
    assert.equal(doc.documentElement.classList.contains('mobile-image-open'), false);
    assert.equal(dialog.querySelector('.mobile-image-content').children.length, 0);
  };
  verify();
  doc.querySelector('[data-step="1"]').click();
  assert.match(doc.querySelector('#gallery-hero').alt, /Dimensions/);
  verify();
  doc.querySelector('[data-category="interiors"]').click();
  verify();
  doc.querySelectorAll('#gallery-strip button')[2].click();
  assert.equal(doc.querySelector('#mobile-image-viewer').open, true);
  assert.equal(doc.querySelector('#mobile-image-viewer img').alt, 'Primary bedroom');
  w.close();
});

test('mobile swipes switch views without accidentally opening the image', () => {
  const { w } = load('gallery', '?floor=23&area=North', { mobile: true });
  const visual = w.document.querySelector('.gallery-visual');
  const pointer = (name, x, y) => {
    const event = new w.Event(name, { bubbles: true });
    Object.assign(event, { pointerType: 'touch', isPrimary: true, pointerId: 1, clientX: x, clientY: y });
    visual.dispatchEvent(event);
  };
  pointer('pointerdown', 200, 100);
  pointer('pointerup', 70, 105);
  assert.equal(w.document.querySelector('#gallery-count').textContent, '2 / 2');
  w.document.querySelector('#gallery-hero').click();
  assert.equal(w.document.querySelector('#mobile-image-viewer'), null);
  w.close();
});

test('desktop gallery image clicks keep their existing behavior', () => {
  const { w } = load('gallery', '?floor=23&area=North');
  w.document.querySelector('#gallery-hero').click();
  assert.equal(w.document.querySelector('#mobile-image-viewer'), null);
  assert.equal(w.document.querySelector('#gallery-hero').getAttribute('role'), null);
  w.close();
});

test('unchanged tower dimensions do not repaint SVG framing', () => {
  const result = load('tower', '?floor=23', { mobile: true });
  const visual = result.w.document.querySelector('#visual');
  Object.defineProperty(visual, 'clientWidth', { value: 432 });
  Object.defineProperty(visual, 'clientHeight', { value: 720 });
  result.get('updateTowerFraming()');
  const observer = new result.w.MutationObserver(() => {});
  observer.observe(result.w.document.querySelector('#tower'), { attributes: true });
  result.get('updateTowerFraming(); updateTowerFraming();');
  assert.equal(observer.takeRecords().length, 0);
  observer.disconnect(); result.w.close();
});

test('preview serves clean URLs with security headers, blocks private paths and limits traffic', async () => {
  const child = spawn('python', ['-u', '-c', "import sys; sys.path.insert(0,'tools'); from preview import Preview,ThreadingHTTPServer; server=ThreadingHTTPServer(('127.0.0.1',0),Preview); print(server.server_port,flush=True); server.serve_forever()"], { cwd: root });
  try {
    const [chunk] = await once(child.stdout, 'data');
    const base = 'http://127.0.0.1:' + Number(chunk.toString().trim());
    for (const route of ['/', '/floor-plan?floor=10', '/gallery?floor=19&area=East', '/src/js/viewer.js']) {
      const response = await fetch(base + route);
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-security-policy'), /script-src 'self'/);
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(response.headers.get('x-frame-options'), 'DENY');
      assert.equal(response.headers.get('access-control-allow-origin'), null);
      await response.arrayBuffer();
    }
    const planAsset = await fetch(base + '/assets/plans/optimized/23_2D.webp');
    assert.equal(planAsset.status, 200);
    assert.equal(planAsset.headers.get('cache-control'), 'public, max-age=3600');
    await planAsset.arrayBuffer();
    for (const route of ['/.env', '/.git/config', '/tools/preview.py', '/source/hero-reference.tif', '/assets/', '/%2e%2e%5c.env']) {
      const response = await fetch(base + route);
      assert.equal(response.status, 404, route); await response.text();
    }
    const post = await fetch(base + '/', { method: 'POST', body: 'ignored' });
    assert.equal(post.status, 405); await post.text();
    let status;
    for (let index = 0; index < 241; index++) {
      const response = await fetch(base + '/', { method: 'HEAD' });
      status = response.status;
    }
    assert.equal(status, 429);
  } finally {
    child.kill();
  }
});

test('public build excludes secrets and repository files and removes stale output', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'yetbuilt-build-test-'));
  try {
    for (const directory of ['tools', 'src/js', 'assets/test', 'source']) fs.mkdirSync(path.join(fixture, directory), { recursive: true });
    fs.copyFileSync(path.join(root, 'tools/build.mjs'), path.join(fixture, 'tools/build.mjs'));
    for (const filename of ['index.html', 'floor-plan.html', 'gallery.html', 'src/js/viewer.js', 'assets/test/public.png', 'assets/test/.env', 'assets/test/private.key', '.env', 'source/private.txt']) {
      fs.writeFileSync(path.join(fixture, filename), 'test fixture');
    }
    const build = () => execFileSync(process.execPath, ['tools/build.mjs'], { cwd: fixture });
    build();
    for (const filename of ['index.html', 'src/js/viewer.js', 'assets/test/public.png']) assert.ok(fs.existsSync(path.join(fixture, 'dist', filename)));
    for (const filename of ['.env', 'source/private.txt', 'assets/test/.env', 'assets/test/private.key', 'tools/build.mjs']) assert.equal(fs.existsSync(path.join(fixture, 'dist', filename)), false);
    fs.writeFileSync(path.join(fixture, 'dist', 'stale.env'), 'test fixture');
    build();
    assert.equal(fs.existsSync(path.join(fixture, 'dist', 'stale.env')), false);
  } finally {
    // Guard the resolved temporary target before recursive cleanup on Windows.
    assert.equal(path.dirname(path.resolve(fixture)), path.resolve(os.tmpdir()));
    assert.ok(path.basename(fixture).startsWith('yetbuilt-build-test-'));
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});
