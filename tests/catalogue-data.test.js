import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptPlanner } from '../src/catalogue-data.js';

function record(changes = {}) {
  return {
    id: 42, catalogue_key: 'weeks', name: 'Techo Weeks', brand: 'Hobonichi',
    size: 'Weeks', width_mm: '94.00', height_mm: '188.00', thickness_mm: null,
    edition_year: 2027, has_quotes: null, sections: [],
    product_url: 'https://www.1101.com/', recommendation: {},
    ...changes,
  };
}

test('keeps the numeric API ID separate from the illustration key', () => {
  const planner = adaptPlanner(record());
  assert.equal(planner.apiId, 42);
  assert.equal(planner.id, 'weeks');
  assert.equal(planner.width, 94);
  assert.equal(planner.thicknessMm, null);
});

test('maps verified grid axes and derives planning capabilities from section types', () => {
  const planner = adaptPlanner(record({ sections: [{
    key: 'weekly_schedule', name: 'Weekly', preview_kind: 'weekly',
    grid_mm_x: '3.700', grid_mm_y: '3.900',
  }] }));
  assert.equal(planner.weekly, true);
  assert.equal(planner.daily, false);
  assert.deepEqual(planner.sections[0].gridMm, { x: 3.7, y: 3.9 });
});

test('does not turn a monthly tracker into a monthly calendar drawing', () => {
  const planner = adaptPlanner(record({ sections: [{
    key: 'monthly_tracker', name: 'Tracker', preview_kind: null,
  }] }));
  assert.equal(planner.sections[0].id, 'monthly_tracker');
  assert.equal(planner.sections[0].previewKind, null);
  assert.equal(planner.sections[0].gridMm, null);
});

test('rejects unsafe manufacturer URLs', () => {
  const planner = adaptPlanner(record({
    product_url: 'javascript:alert(1)', specification_url: 'data:text/html,bad',
  }));
  assert.equal(planner.url, '');
  assert.equal(planner.specUrl, '');
});

test('rejects invalid physical dimensions', () => {
  for (const width of [0, -1, null, 'not a number']) {
    assert.throws(() => adaptPlanner(record({ width_mm: width })), /invalid dimensions/);
  }
});

test('supports records without a known illustration key', () => {
  assert.equal(adaptPlanner(record({ catalogue_key: null })).id, 'planner-42');
  assert.equal(adaptPlanner(record({ catalogue_key: 'bad"key' })).id, 'planner-42');
});

test('preserves unknown quote status and separately supplied editorial classifications', () => {
  const planner = adaptPlanner(record({
    recommendation: { notes_amount: 'some', structure: 'minimal' },
  }));
  assert.equal(planner.quotes, null);
  assert.equal(planner.notes, 'some');
  assert.equal(planner.structure, 'minimal');
});
