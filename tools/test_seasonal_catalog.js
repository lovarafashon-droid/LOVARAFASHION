const assert = require('node:assert/strict');
const rules = require('../public/js/seasonal-catalog.js');

const product = season => ({ category: 'tops', season });

assert.equal(rules.isVisibleInMonth(product('winter-heavy'), 1), true);
assert.equal(rules.isVisibleInMonth(product('summer'), 1), false);
assert.equal(rules.isVisibleInMonth(product('transition'), 2), true);
assert.equal(rules.isVisibleInMonth(product('summer'), 2), false);
assert.equal(rules.isVisibleInMonth(product('summer-light'), 3), true);
assert.equal(rules.isVisibleInMonth(product('winter'), 3), false);
assert.equal(rules.isVisibleInMonth(product('summer'), 4), true);
assert.equal(rules.isVisibleInMonth(product('transition'), 4), false);
assert.equal(rules.isVisibleInMonth(product('transition'), 8), true);
assert.equal(rules.isVisibleInMonth(product('summer'), 8), true);
assert.equal(rules.isVisibleInMonth(product('summer-light'), 9), true);
assert.equal(rules.isVisibleInMonth(product('transition'), 9), true);
assert.equal(rules.isVisibleInMonth(product('winter'), 10), true);
assert.equal(rules.isVisibleInMonth(product('summer'), 10), false);
assert.equal(rules.isVisibleInMonth(product('winter'), 11), true);
assert.equal(rules.isVisibleInMonth(product('winter-heavy'), 11), false);
assert.equal(rules.isVisibleInMonth(product('winter-heavy'), 12), true);

for (const category of ['sets', 'lingerie', 'pajamas', 'hijab']) {
  assert.equal(rules.isRemovedProduct({ category }), true, `${category} should be retired`);
  assert.equal(rules.isVisibleInMonth({ category, season: 'year-round' }, 6), false);
}
assert.equal(rules.isRemovedProduct({ category: 'suits' }), false, 'suits must remain');
assert.equal(rules.isRemovedProduct({ category: 'winter' }), false, 'winter must remain');
assert.equal(rules.inferSeason({ category: 'winter' }), 'winter');
assert.equal(rules.inferSeason({ category: 'suits', subcategory: 'long-sleeve' }), 'transition');
assert.equal(rules.inferSeason({ category: 'accessories' }), 'year-round');
assert.equal(rules.inferSeason({ category: 'dresses', name: 'فستان صيفي خفيف' }), 'summer-light');

console.log('Seasonal catalog tests passed.');
