'use strict';

const mayfairInteriorTour = 'https://tour.panoee.net/699e855037fc1eaf248a58a4/69a13a05b16f6a4a85194f70';
const unlockedPlanFloors = Array.from({ length: 15 }, (_, index) => 23 - index);
const defaultPlanFloor = unlockedPlanFloors[0];
const mobileLayoutQuery = '(max-width: 760px), (max-aspect-ratio: 6/5), (max-height: 500px) and (max-width: 1000px)';

function isPlanUnlocked(floor) {
  return unlockedPlanFloors.includes(floor);
}

function getHomeTypeFloors(type) {
  const levels = type === 'combined' ? [22] : type === 'duplex' ? [22, 23] : unlockedPlanFloors;
  return levels.filter(isPlanUnlocked);
}

function isHomeTypeUnlocked(type) {
  if (type === 'combined') return isPlanUnlocked(22);
  if (type === 'duplex') return isPlanUnlocked(22) && isPlanUnlocked(23);
  return true;
}

function normalizePlanRequest(params) {
  const original = params.toString();
  const values = new URLSearchParams();
  const requested = Number(params.get('floor'));
  let floor = isPlanUnlocked(requested) ? requested : defaultPlanFloor;
  const type = params.get('type');
  if (type === 'combined' && isHomeTypeUnlocked(type)) floor = 22;
  if (type === 'duplex' && isHomeTypeUnlocked(type) && ![22, 23].includes(requested)) floor = 22;
  values.set('floor', floor);
  if (['combined', 'duplex'].includes(type) && isHomeTypeUnlocked(type)) values.set('type', type);
  const area = type === 'combined' ? 'West' : type === 'duplex' ? 'East' : params.get('area');
  if (plans[floor][2].includes(area)) values.set('area', area);
  if (['golden', 'night'].includes(params.get('light'))) values.set('light', params.get('light'));
  if (params.get('unit') === 'm') values.set('unit', 'm');
  for (const key of [...params.keys()]) params.delete(key);
  for (const [key, value] of values) params.set(key, value);
  if (original !== params.toString()) history.replaceState(null, '', location.pathname + '?' + params);
}

const planUnitLocations = ['West', 'North', 'East', 'South'];
// Unit IDs come from the architectural schedules, independently of direction.
const planUnitNumbers = {
  9: { North: [901, 902], East: [903, 904] },
  10: { North: [1001, 1002], East: [1003, 1004], WestUpper: [1007], WestLower: [1006] },
  11: { North: [1101, 1102], East: [1103, 1104] },
  12: { North: [1201], West: [1207] },
  13: { North: [1301, 1302], East: [1303, 1304] },
  14: { North: [1401, 1402], East: [1403, 1404] },
  15: { North: [1501, 1502], East: [1503, 1504] },
  16: { North: [1601] },
  17: { North: [1701, 1702], East: [1703, 1704] },
  18: { North: [1801, 1802] },
  19: { North: [1901, 1902], East: [1903, 1904] },
  20: { North: [2001], East: [2003, 2004], West: [2006, 2007] },
  21: { North: [2101, 2102] },
  22: { North: [2201, 2202], East: [2203, 2204, 2303], South: [2205, 2206], West: [2207, 2208] },
  23: { North: [2301, 2302], East: [2303], South: [2305], West: [2307] }
};

// Owner residences are labeled on the drawing without interactive hotspots.
const planOwnerUnits = {
  9: { South: 905, WestUpper: 907, WestLower: 906 },
  10: { South: 1005 },
  11: { South: 1105, WestUpper: 1107, WestLower: 1106 },
  12: { South: 1205, WestLower: 1206, EastUpper: 1203, EastLower: 1204 },
  13: { South: 1305, WestUpper: 1307, WestLower: 1306 },
  14: { South: 1405, WestUpper: 1407, WestLower: 1406 },
  15: { South: 1505, WestUpper: 1507, WestLower: 1506 },
  16: { South: 1604, WestUpper: 1606, WestLower: 1605, East: 1603 },
  17: { South: 1705, WestUpper: 1707, WestLower: 1706 },
  18: { South: 1805, WestUpper: 1807, WestLower: 1806, EastUpper: 1803, EastLower: 1804 },
  19: { South: 1905, West: 1906 },
  20: { South: 2005 },
  21: { South: 2105, West: 2106, EastUpper: 2103, EastLower: 2104 },
  22: {},
  23: {}
};

function getPlanUnitNumber(floor, area) {
  return planUnitNumbers[floor]?.[area]?.[0] ?? null;
}

function getPlanUnitLabel(floor, area) {
  const numbers = planUnitNumbers[floor]?.[area];
  return numbers?.map((number, index) => index && Math.floor(number / 100) === floor
    ? String(number).slice(-2) : String(number)).join('/') ?? '';
}

function getPlanUnitDirection(area) {
  if (area.startsWith('West')) return 'West';
  if (area.startsWith('East')) return 'East';
  return area;
}

const towerFloorLevels = Array.from({ length: 15 }, (_, index) => 23 - index);
const referencePlanFloor = 19;

// Replacement media grouped by the unit schedule supplied with the exports.
const unitDrawings = Object.fromEntries([
  [[1201, 1601, 2001], {
    label: '1.5 BHK',
    north: 'up',
    cutsections: ['1.5 BHK.png', '1.5 BHK Var-1.png', '1.5 BHK Var-2.png'],
    dimensions: ['1.5 BHK.png', '1.5 BHK Var-1.png', '1.5 BHK Var-2.png']
  }],
  [[1401, 1501], {
    label: '3 BHK',
    north: 'up',
    cutsections: ['3 BHK 1401-02, 150-02.png'],
    dimensions: ['3 BHK 1401-02, 1501-02.png']
  }],
  [[1801], {
    label: '3 BHK',
    north: 'up',
    cutsections: ['3 BHK 1401-02, 150-02.png', '3 BHK 1801-02.png'],
    dimensions: ['3 BHK 1401-02, 1501-02.png', '3 BHK 1801-02.png']
  }],
  [[1006, 1007], {
    label: '3 BHK',
    north: 'right',
    cutsections: ['3 BHK West Floor 1006-07.png'],
    dimensions: ['3 BHK West Floor 1006-07.png']
  }],
  [[1207], {
    label: '3 BHK refuge',
    north: 'right',
    cutsections: ['3.5 BHK West Refuge.png', '3.5 BHK West Refuge Var-1.png', '3.5 BHK West Refuge Var-2.png'],
    dimensions: ['3.5 BHK West Refuge.png', '3.5 BHK West Refuge Var-1.png', '3.5 BHK West Refuge Var-2.png']
  }],
  [[901, 1001, 1101, 1301, 1701, 1901, 2101, 2201, 2301], {
    label: '3.5 BHK North',
    north: 'left',
    cutsections: ['3.5 BHK North.png'],
    dimensions: ['3.5 BHK North.png']
  }],
  [[2207, 2307], {
    label: '4 BHK West',
    north: 'right',
    cutsections: [],
    dimensions: ['4 BHK West.png']
  }],
  [[2006], {
    label: '4.5 BHK refuge',
    north: 'right',
    cutsections: ['4.5 BHK Refuge 2006-07.png'],
    dimensions: ['4.5 BHK Refuge 2006-07.png']
  }],
  [[2205, 2305], {
    label: '4.5 BHK South',
    north: 'up',
    cutsections: ['4.5 BHK South.png'],
    dimensions: ['4.5 BHK South.png']
  }],
  [[903, 1003, 1103, 1303, 1403, 1503, 1703, 1903, 2003], {
    label: '5.5 BHK East',
    north: 'left',
    cutsections: ['5.5 BHK East.png'],
    dimensions: ['5.5 BHK East.png']
  }],
  [[2203], {
    label: 'Duplex East · lower level',
    north: 'left',
    cutsections: ['East Duplex Lower.png'],
    dimensions: ['East Duplex Lower.png']
  }],
  [[2303], {
    label: 'Duplex East · upper level',
    north: 'left',
    cutsections: ['East Duplex Upper.png'],
    dimensions: ['East Duplex Upper.png']
  }]
].flatMap(([numbers, drawing]) => numbers.map(number => [number, drawing])));

// Latest annotated area schedules, keyed by the primary residence number.
// Each row contains the supplied square metres and square feet in the order
// carpet area, balcony, dry balcony and total carpet area.
const unitMeasurements = Object.fromEntries([
  // 1.5 BHK on floors 12, 16 and 20
  [[1201, 1601, 2001],
    [['63.57', '684'], ['10.98', '118'], ['4.60', '50'], ['79.15', '852']]],
  // 5.5 BHK East
  [[903, 1003, 1103, 1303, 1403, 1503, 1703, 1903, 2003],
    [['196.39', '2,114'], ['18.71', '201'], ['2.77', '30'], ['217.87', '2,345']]],
  // 3.5 BHK North
  [[901, 1001, 1101, 1301, 1701, 1901, 2101, 2201, 2301],
    [['123.35', '1,328'], ['15.72', '169'], ['3.18', '34'], ['142.25', '1,531']]],
  // 3 BHK on floors 14, 15 and 18
  [[1401, 1501, 1801],
    [['85.81', '924'], ['15.73', '169'], ['2.33', '25'], ['103.87', '1,118']]],
  // 3 BHK refuge
  [[1207],
    [['106.25', '1,144'], ['11.11', '120'], ['2.74', '29'], ['120.10', '1,293']]],
  // 3 BHK on floor 10
  [[1006, 1007],
    [['89.94', '968'], ['6.38', '69'], ['2.75', '30'], ['99.07', '1,066']]],
  // 4.5 BHK refuge on floor 20
  [[2006],
    [['199.86', '2,151'], ['17.67', '190'], ['2.46', '26'], ['219.99', '2,368']]],
  // 4.5 BHK South
  [[2205, 2305],
    [['169.38', '1,823'], ['26.14', '281'], ['2.76', '30'], ['198.28', '2,134']]],
  // 4 BHK West
  [[2207, 2307],
    [['182.93', '1,969'], ['12.93', '139'], ['3.07', '33'], ['198.93', '2,141']]],
  // Duplex East (2203/2204/2303), one residence across both levels
  [[2203, 2303],
    [['352.14', '3,790'], ['26.77', '288'], ['3.29', '35'], ['382.20', '4,114']]]
].flatMap(([numbers, values]) => numbers.map(number => [number, values])));

const measurementLabels = ['Carpet area', 'Balcony', 'Dry balcony', 'Total carpet area'];

function formatAreaMeasurement([metres, feet], unit) {
  return unit === 'm' ? metres + ' m²' : feet + ' ft²';
}

function renderAreaMeasurements(list, values, unit) {
  list.replaceChildren();
  values?.forEach((measurement, index) => {
    const label = document.createElement('dt');
    const value = document.createElement('dd');
    label.textContent = measurementLabels[index];
    value.textContent = formatAreaMeasurement(measurement, unit);
    list.append(label, value);
  });
}
// Optimized copies of the supplied {floor}_Floorplan.png and {floor}_2D.png pairs.
const plans = {
  9: ['optimized/9_Floorplan.webp', 'optimized/9_2D.webp', ['North', 'East']],
  10: ['optimized/10_Floorplan.webp', 'optimized/10_2D.webp', ['North', 'East', 'WestUpper', 'WestLower']],
  11: ['optimized/11_Floorplan.webp', 'optimized/11_2D.webp', ['North', 'East']],
  12: ['optimized/12_Floorplan.webp', 'optimized/12_2D.webp', ['North', 'West']],
  13: ['optimized/13_Floorplan.webp', 'optimized/13_2D.webp', ['North', 'East']],
  14: ['optimized/14_Floorplan.webp', 'optimized/14_2D.webp', ['North', 'East']],
  15: ['optimized/15_Floorplan.webp', 'optimized/15_2D.webp', ['North', 'East']],
  16: ['optimized/16_Floorplan.webp', 'optimized/16_2D.webp', ['North']],
  17: ['optimized/17_Floorplan.webp', 'optimized/17_2D.webp', ['North', 'East']],
  18: ['optimized/18_Floorplan.webp', 'optimized/18_2D.webp', ['North']],
  19: ['optimized/19_Floorplan.webp', 'optimized/19_2D.webp', ['North', 'East']],
  20: ['optimized/20_Floorplan.webp', 'optimized/20_2D.webp', ['North', 'East', 'West']],
  21: ['optimized/21_Floorplan.webp', 'optimized/21_2D.webp', ['North']],
  22: ['optimized/22_Floorplan.webp', 'optimized/22_2D.webp', ['North', 'East', 'South', 'West']],
  23: ['optimized/23_Floorplan.webp', 'optimized/23_2D.webp', ['North', 'East', 'South', 'West']]
};

// Original sheet coordinates of each crop, followed by the cropped image size.
const planCrops = {
  9: [975, 464, 3018, 2580],
  10: [975, 464, 3018, 2580],
  11: [975, 464, 3018, 2580],
  12: [975, 464, 3018, 2580],
  13: [975, 464, 3018, 2580],
  14: [975, 464, 3018, 2580],
  15: [975, 464, 3018, 2580],
  16: [975, 464, 3018, 2580],
  17: [975, 464, 3018, 2580],
  18: [975, 464, 3018, 2580],
  19: [975, 464, 3018, 2580],
  20: [979, 460, 3018, 2584],
  21: [983, 465, 3010, 2571],
  22: [979, 456, 3014, 2600],
  23: [975, 462, 3026, 2580]
};

const planThumbnails = {
  9: 'optimized/9_Thumbnail.webp',
  10: 'optimized/10_Thumbnail.webp',
  11: 'optimized/11_Thumbnail.webp',
  12: 'optimized/12_Thumbnail.webp',
  13: 'optimized/13_Thumbnail.webp',
  14: 'optimized/14_Thumbnail.webp',
  15: 'optimized/15_Thumbnail.webp',
  16: 'optimized/16_Thumbnail.webp',
  17: 'optimized/17_Thumbnail.webp',
  18: 'optimized/18_Thumbnail.webp',
  19: 'optimized/19_Thumbnail.webp',
  20: 'optimized/20_Thumbnail.webp',
  21: 'optimized/21_Thumbnail.webp',
  22: 'optimized/22_Thumbnail.webp',
  23: 'optimized/23_Thumbnail.webp'
};

// Joined north residences end at the bathroom walls above the adjacent void.
const joinedNorthOutline = '1214,402 1402,402 1402,506 1505,506 1505,402 1867,402 1867,428 2069,428 2069,521 2145,521 2145,462 2365,462 2365,747 2269,747 2269,841 1998,841 1998,999 1443,999 1443,841 1214,841';

const planAreaOverrides = {
  10: {
    North: joinedNorthOutline,
    WestUpper: '777,459 1214,459 1214,1028 1313,1028 1313,1225 1214,1225 1214,1313 777,1313',
    WestLower: '777,1313 1214,1313 1214,1410 1313,1410 1313,1606 1214,1606 1214,2175 777,2175'
  },
  11: { North: joinedNorthOutline },
  12: {
    North: '1420,512 1505,512 1505,402 1867,402 1867,428 2069,428 2069,521 2145,521 2145,462 2365,462 2365,747 2269,747 2269,879 2067,879 2067,999 1443,999 1443,841 1420,841',
    West: '777,459 1214,459 1214,402 1403,402 1403,512 1420,512 1420,841 1214,841 1214,1028 1313,1028 1313,1225 1214,1225 1214,1313 777,1313'
  },
  13: { North: joinedNorthOutline },
  16: {
    North: '1420,512 1505,512 1505,402 1867,402 1867,428 2069,428 2069,521 2145,521 2145,462 2365,462 2365,747 2269,747 2269,879 2067,879 2067,999 1443,999 1443,841 1420,841'
  },
  17: { North: joinedNorthOutline },
  18: { North: joinedNorthOutline },
  19: { North: joinedNorthOutline },
  21: { North: joinedNorthOutline },
  22: { North: joinedNorthOutline },
  23: { North: joinedNorthOutline }
};

// Entrance marker bounds measured in each cropped outline's original pixels.
// Recolor the original alpha inside these bounds, preserving the exact shapes.
const planEntranceBounds = {
  9: [[1047, 765, 23, 59], [640, 1170, 14, 42], [2295, 1272, 24, 58], [640, 1322, 14, 41], [1353, 1852, 59, 22]],
  10: [[1047, 765, 23, 59], [640, 1170, 14, 42], [2295, 1272, 24, 58], [640, 1322, 14, 41], [1353, 1852, 59, 22]],
  11: [[1047, 765, 23, 59], [640, 1170, 14, 42], [2295, 1272, 24, 58], [640, 1322, 14, 41], [1353, 1852, 59, 22]],
  12: [[1046, 767, 23, 59], [2316, 1160, 22, 58], [640, 1167, 13, 40], [2316, 1318, 22, 58], [640, 1323, 13, 41], [1352, 1853, 58, 21]],
  13: [[1047, 765, 23, 59], [640, 1170, 14, 42], [2295, 1272, 24, 58], [640, 1322, 14, 41], [1353, 1852, 59, 22]],
  14: [[1095, 766, 21, 57], [639, 1172, 13, 37], [2296, 1272, 21, 58], [639, 1323, 13, 38], [1280, 1760, 21, 58]],
  15: [[1095, 766, 21, 57], [639, 1172, 13, 37], [2296, 1272, 21, 58], [639, 1323, 13, 38], [1280, 1760, 21, 58]],
  16: [[1046, 767, 23, 59], [2316, 1160, 22, 58], [640, 1167, 13, 40], [2316, 1318, 22, 58], [640, 1323, 13, 41], [1352, 1853, 58, 21]],
  17: [[1047, 765, 23, 59], [640, 1170, 14, 42], [2295, 1272, 24, 58], [640, 1322, 14, 41], [1353, 1852, 59, 22]],
  18: [[1097, 771, 21, 58], [2325, 1162, 21, 58], [640, 1175, 13, 39], [2326, 1320, 21, 57], [640, 1326, 13, 39], [1284, 1761, 21, 58]],
  19: [[1048, 767, 21, 57], [2297, 1273, 21, 57], [1273, 1759, 21, 57], [624, 1288, 13, 41]],
  20: [[1043, 770, 21, 57], [619, 1211, 13, 38], [2292, 1277, 21, 57], [1268, 1763, 21, 57]],
  21: [[1039, 766, 21, 57], [2309, 1158, 21, 58], [615, 1288, 13, 39], [2309, 1317, 21, 57], [1264, 1757, 21, 57]],
  22: [[1041, 775, 22, 58], [618, 1297, 13, 39], [1266, 1766, 21, 57]],
  23: [[1046, 769, 21, 58], [621, 1290, 14, 39], [1270, 1759, 22, 57]]
};

function placePlanEntrances(image, floor) {
  if (!['plan-outline', 'preview-outline'].includes(image.id)) return;
  const svg = image.ownerSVGElement;
  svg.querySelector('.plan-entrances')?.remove();
  const bounds = planEntranceBounds[floor];
  if (!bounds) return;
  const add = (parent, tag, attributes = {}) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    parent.append(element);
    return element;
  };
  const group = add(svg, 'g', { class: 'plan-entrances', 'aria-hidden': 'true' });
  const defs = add(group, 'defs');
  const filterId = image.id + '-entrance-color';
  const clipId = image.id + '-entrance-bounds';
  const filter = add(defs, 'filter', { id: filterId, 'color-interpolation-filters': 'sRGB' });
  add(filter, 'feFlood');
  add(filter, 'feComposite', { in2: 'SourceAlpha', operator: 'in' });
  const clip = add(defs, 'clipPath', { id: clipId, clipPathUnits: 'userSpaceOnUse' });
  const [,, pixelWidth, pixelHeight] = planCrops[floor];
  const scaleX = Number(image.getAttribute('width')) / pixelWidth;
  const scaleY = Number(image.getAttribute('height')) / pixelHeight;
  for (const [x, y, width, height] of bounds) {
    add(clip, 'rect', {
      x: Number(image.getAttribute('x')) + x * scaleX,
      y: Number(image.getAttribute('y')) + y * scaleY,
      width: width * scaleX, height: height * scaleY
    });
  }
  add(group, 'use', { href: '#' + image.id, filter: 'url(#' + filterId + ')', 'clip-path': 'url(#' + clipId + ')' });
}

function placePlanImage(image, floor, filename) {
  const [left, top, width, height] = planCrops[floor];
  image.dataset.floor = String(floor);
  // Convert the original 4961 × 3508 sheet to the SVG coordinate system.
  image.setAttribute('x', left * 3775 / 4961);
  image.setAttribute('y', top * 2670 / 3508);
  image.setAttribute('width', width * 3775 / 4961);
  image.setAttribute('height', height * 2670 / 3508);
  image.setAttribute('href', 'assets/plans/' + filename);
  placePlanEntrances(image, floor);
}

// Keep the browser's image cache warm without retaining every decoded floor
// in JavaScript memory. Foreground requests reuse and promote pending work.
const planMediaCache = new Map();
function preparePlanImage(source, priority = 'high') {
  const cached = planMediaCache.get(source);
  if (cached) {
    if (cached.image && priority === 'high') cached.image.fetchPriority = 'high';
    return cached.promise;
  }
  const image = new Image();
  image.decoding = 'async';
  image.fetchPriority = priority;
  const entry = { image, promise: null };
  entry.promise = new Promise((resolve, reject) => {
    let settled = false;
    const timeout = setTimeout(() => finish(new Error('Plan image loading timed out')), 20000);
    const finish = error => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      image.onload = image.onerror = null;
      entry.image = null;
      if (error) {
        planMediaCache.delete(source);
        reject(error);
      } else resolve();
    };
    image.onerror = () => finish(new Error('Plan image could not load'));
    if (typeof image.decode !== 'function') image.onload = () => finish();
    image.src = source;
    if (typeof image.decode === 'function') image.decode().then(() => finish(), finish);
  });
  planMediaCache.set(source, entry);
  return entry.promise;
}

function prepareFloorPlan(level, priority = 'high') {
  if (!isPlanUnlocked(level)) return Promise.reject(new Error('Unknown floor'));
  return Promise.all(plans[level].slice(0, 2).map(file => preparePlanImage('assets/plans/' + file, priority)));
}

let planWarmQueue = [];
let planWarmWorkers = 0;
const queuedPlanMedia = new Set();
function warmFloorPlans(firstFloor = defaultPlanFloor) {
  // Start the selected floor first, followed by nearby floors. Two background
  // downloads leave capacity for the intro, tower and a user's next action.
  const levels = [...unlockedPlanFloors].sort((a, b) => Math.abs(a - firstFloor) - Math.abs(b - firstFloor));
  const sources = levels.flatMap(level => [...plans[level].slice(0, 2), planThumbnails[level]])
    .map(file => 'assets/plans/' + file);
  for (const source of sources) {
    if (!queuedPlanMedia.has(source)) {
      queuedPlanMedia.add(source);
      planWarmQueue.push(source);
    }
  }
  function drain() {
    while (planWarmWorkers < 2 && planWarmQueue.length && document?.body?.isConnected) {
      const source = planWarmQueue.shift();
      planWarmWorkers++;
      preparePlanImage(source, 'low').catch(() => {}).finally(() => {
        planWarmWorkers--;
        drain();
      });
    }
  }
  drain();
}
