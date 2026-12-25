'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { randomFillSync } = require('node:crypto');

const read = file => fs.readFileSync(file, 'utf8');
const plans = vm.runInNewContext(read('src/js/plan-data.js') + ';({plans,unitDrawings,planUnitNumbers})');
const dimensions = vm.runInNewContext(read('src/js/dimension-data.js') + ';dimensionRoomData');

test('every selectable unit has its exact-case media and dimension metadata', () => {
  const available = new Set(read('api/curation.js').match(/const availableUnits = new Set\(\[([\s\S]*?)\]\)/)[1].split(',').map(Number));
  for (const [floor, [, , areas]] of Object.entries(plans.plans)) {
    for (const area of areas) {
      const unit = plans.planUnitNumbers[floor]?.[area]?.[0];
      assert.ok(plans.unitDrawings[unit], `Missing drawing for ${floor} ${area}`);
      assert.ok(available.has(unit), `Unit ${unit} cannot be favourited`);
    }
  }
  for (const [unit, drawing] of Object.entries(plans.unitDrawings)) {
    for (const [folder, files] of [['cutsection', drawing.cutsections], ['dimensions', drawing.dimensions]]) {
      const names = new Set(fs.readdirSync('assets/' + folder));
      for (const file of files) {
        assert.ok(names.has(file), `Missing ${folder}/${file} for ${unit}`);
        if (folder === 'dimensions') assert.ok(dimensions[file], `Missing metadata for ${file}`);
      }
    }
  }
  const topFiles = new Set(fs.readdirSync('assets/top'));
  for (const [file, data] of Object.entries(dimensions)) {
    assert.ok(topFiles.has(data.top), `Missing top image for ${file}`);
    for (const room of data.rooms) {
      assert.ok(room.label && room.dimensions, `Missing room text in ${file}`);
      assert.ok(room.x >= 0 && room.x <= 1 && room.y >= 0 && room.y <= 1, `Invalid room position in ${file}`);
    }
  }
});

test('IDs work when randomUUID is unavailable on a local HTTP preview', () => {
  const context = { module: { exports: {} }, crypto: { getRandomValues: bytes => randomFillSync(bytes) } };
  vm.runInNewContext(read('src/js/contact-validation.js'), context);
  const id = context.module.exports.randomId();
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
