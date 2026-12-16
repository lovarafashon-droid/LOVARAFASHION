const assert = require('node:assert/strict');
const rules = require('../public/js/seasonal-catalog.js');

const product = season => ({ category: 'tops', season });

for (let month = 1; month <= 12; month += 1) {
  for (const season of ['summer', 'summer-light', 'transition', 'winter', 'winter-heavy', 'year-round']) {
    const item = product(season);
    assert.equal(rules.isVisibleOnStorefront(item), true, `${season} products should remain visible on the storefront`);
    assert.equal(rules.isVisibleInMonth(item, month), true, `${season} products should be visible in month ${month}`);
  }
}

const bestsellingPants = { category: 'pants', name: 'شروال LOVARA وايد ليج', badge: 'Bestseller' };
assert.equal(rules.inferSeason(bestsellingPants), 'summer');
assert.equal(rules.isVisibleOnStorefront(bestsellingPants), true, 'the top-selling pants must remain visible outside summer');

for (const category of ['sets', 'lingerie', 'pajamas', 'hijab']) {
  assert.equal(rules.isRemovedProduct({ category }), true, `${category} should be retired`);
  assert.equal(rules.isVisibleOnStorefront({ category, season: 'year-round' }), false);
  assert.equal(rules.isVisibleInMonth({ category, season: 'year-round' }, 6), false);
}
assert.equal(rules.isRemovedProduct({ category: 'suits' }), false, 'suits must remain');
assert.equal(rules.isRemovedProduct({ category: 'winter' }), false, 'winter must remain');
assert.equal(rules.inferSeason({ category: 'winter' }), 'winter');
assert.equal(rules.inferSeason({ category: 'suits', subcategory: 'long-sleeve' }), 'transition');
assert.equal(rules.inferSeason({ category: 'accessories' }), 'year-round');
assert.equal(rules.inferSeason({ category: 'dresses', name: 'فستان صيفي خفيف' }), 'summer-light');

console.log('Storefront visibility tests passed.');
