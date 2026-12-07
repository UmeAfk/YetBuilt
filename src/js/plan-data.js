'use strict';

const mayfairInteriorTour = 'https://tour.panoee.net/699e855037fc1eaf248a58a4/69a13a05b16f6a4a85194f70';
const planUnitLocations = ['West', 'North', 'East', 'South'];
const unit2001Measurements = [
  ['199.86', '2,151'], ['17.67', '190'], ['2.46', '26'], ['219.99', '2,368']
];

// Each new image pair is cropped from the sheet used to trace the hover regions.
const plans = {
  19: ['19 TH NORTH - 2.png', '19 TH NORTH - 2_2D.webp', ['North', 'East']],
  20: ['20 NORTH - 2.png', '20  NORTH - 2_2D.webp', ['North', 'East', 'West']],
  21: ['21 NORTH - 2.png', '21 NORTH - 2_2D.webp', ['North']],
  22: ['22 NORTH - 2.png', '22NORTH - 2_2D.webp', ['North', 'East', 'South', 'West']],
  23: ['23 TH NORTH - 2.png', '23 NORTH - 2_2D.webp', ['North', 'East', 'South', 'West']]
};

// Original sheet coordinates of each crop, followed by the cropped image size.
const planCrops = {
  19: [975, 464, 3018, 2580],
  20: [979, 460, 3018, 2584],
  21: [983, 465, 3010, 2571],
  22: [979, 456, 3014, 2600],
  23: [975, 462, 3026, 2580]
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
