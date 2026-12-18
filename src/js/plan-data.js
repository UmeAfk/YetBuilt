'use strict';

const mayfairInteriorTour = 'https://tour.panoee.net/699e855037fc1eaf248a58a4/69a13a05b16f6a4a85194f70';
const planUnitLocations = ['West', 'North', 'East', 'South'];
const towerFloorLevels = Array.from({ length: 15 }, (_, index) => 23 - index);
const referencePlanFloor = 19;
const unit2001Measurements = [
  ['199.86', '2,151'], ['17.67', '190'], ['2.46', '26'], ['219.99', '2,368']
];

const unitDrawings = {
  1902: ['19 NC.png', '3.5 BHK'],
  1903: ['19EC.png', '5.5 BHK'],
  2001: ['20WC.png', '4.5 BHK 20th floor transparent', '4.5 BHK'],
  2002: ['20NC.png', '1.5 BHK'],
  2003: ['20EC.png', '5.5 BHK'],
  2102: ['21 NC.png', '3.5 BHK'],
  2201: ['22 WC.png', '3 BHK', 'Combined 3 BHK + 3 BHK'],
  2202: ['22 NC.png', '3.5 BHK'],
  2203: ['22EC.png', '6 BHK Lower Dublex', '6 BHK duplex · lower level'],
  2204: ['22SC.png', '4.5 BHK'],
  // Use existing shared cutsections where Floor 23 has no separate export.
  2301: ['20WC.png', '3 BHK', null, true],
  2302: ['22 NC.png', '3.5 BHK', null, true],
  2303: ['23EC.png', '6 BHK Upper Dublex', '6 BHK duplex · upper level'],
  2304: ['22SC.png', '4.5 BHK', null, true]
};

const duplexMeasurements = [
  ['352.14', '3,790'], ['26.77', '288'], ['3.29', '35'], ['382.20', '4,114']
];
// Midpoints of the 3.5 and 5.5 BHK areas, rounded before summing.
const estimatedFourHalfMeasurements = [
  ['159.87', '1,721'], ['17.22', '185'], ['2.98', '32'], ['180.07', '1,938']
];
const measurements = {
  '1.5 BHK.png': [['63.57', '684'], ['10.98', '118'], ['4.60', '50'], ['79.15', '852']],
  '3 BHK.png': [['85.81', '924'], ['15.73', '169'], ['2.33', '25'], ['103.87', '1,118']],
  '3.5 BHK.png': [['123.35', '1,328'], ['15.72', '169'], ['3.18', '34'], ['142.25', '1,531']],
  '4.5 BHK.png': estimatedFourHalfMeasurements,
  '4.5 BHK 20th floor transparent.png': unit2001Measurements,
  '5.5 BHK.png': [['196.39', '2,114'], ['18.71', '201'], ['2.77', '30'], ['217.87', '2,345']],
  '6 BHK Lower Dublex.png': duplexMeasurements,
  '6 BHK Upper Dublex.png': duplexMeasurements
};
// Each new image pair is cropped from the sheet used to trace the hover regions.
const plans = {
  9: ['optimized/floor-09-outline.webp', 'optimized/floor-09-furnished.webp', ['North', 'East']],
  10: ['optimized/floor-10-outline.webp', 'optimized/floor-10-furnished.webp', ['North', 'East', 'West']],
  11: ['optimized/floor-11-outline.webp', 'optimized/floor-11-furnished.webp', ['North', 'East']],
  12: ['optimized/floor-12-outline.webp', 'optimized/floor-12-furnished.webp', ['North', 'West']],
  13: ['optimized/floor-13-outline.webp', 'optimized/floor-13-furnished.webp', ['North', 'East']],
  14: ['optimized/floor-14-outline.webp', 'optimized/floor-14-furnished.webp', ['North', 'East']],
  19: ['optimized/floor-19-outline.webp', 'optimized/floor-19-furnished.webp', ['North', 'East']],
  21: ['optimized/floor-21-outline.webp', 'optimized/floor-21-furnished.webp', ['North']],
  22: ['optimized/floor-22-outline.webp', 'optimized/floor-22-furnished.webp', ['North', 'East', 'South', 'West']],
  23: ['optimized/floor-23-outline.webp', 'optimized/floor-23-furnished.webp', ['North', 'East', 'South', 'West']]
};

// Original sheet coordinates of each crop, followed by the cropped image size.
const planCrops = {
  9: [975, 464, 3018, 2580],
  10: [975, 464, 3018, 2580],
  11: [975, 464, 3018, 2580],
  12: [975, 464, 3018, 2580],
  13: [975, 464, 3018, 2580],
  14: [975, 464, 3018, 2580],
  19: [975, 464, 3018, 2580],
  21: [983, 465, 3010, 2571],
  22: [979, 456, 3014, 2600],
  23: [975, 462, 3026, 2580]
};

const planThumbnails = {
  9: 'optimized/floor-09-thumb.webp',
  10: 'optimized/floor-10-thumb.webp',
  11: 'optimized/floor-11-thumb.webp',
  12: 'optimized/floor-12-thumb.webp',
  13: 'optimized/floor-13-thumb.webp',
  14: 'optimized/floor-14-thumb.webp',
  19: 'optimized/floor-19-thumb.webp',
  21: 'optimized/floor-21-thumb.webp',
  22: 'optimized/floor-22-thumb.webp',
  23: 'optimized/floor-23-thumb.webp'
};

const planAreaOverrides = {
  12: {
    West: '777,459 1214,459 1214,1028 1313,1028 1313,1225 1214,1225 1214,1313 777,1313'
  }
};

function placePlanImage(image, floor, filename) {
  const [left, top, width, height] = planCrops[floor];
  // Convert the original 4961 × 3508 sheet to the SVG coordinate system.
  image.setAttribute('x', left * 3775 / 4961);
  image.setAttribute('y', top * 2670 / 3508);
  image.setAttribute('width', width * 3775 / 4961);
  image.setAttribute('height', height * 2670 / 3508);
  image.setAttribute('href', 'assets/plans/' + filename);
}
