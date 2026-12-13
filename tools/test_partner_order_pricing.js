const assert = require('assert');
const { assertCheckoutStoreScope, canonicalizeCheckoutOrder, expectedShipping } = require('../api/_lib/partner-orders');

const products = {
  lovaraBra: {
    name: 'LOVARA bra',
    subcategory: 'bras',
    pricePiece: 1200,
    priceDozen: 9000,
    cost: 500
  },
  lovaraDress: {
    name: 'LOVARA dress',
    subcategory: 'dresses',
    price: 800,
    pricePiece: 800,
    cost: 350
  },
  lovaraSaleDress: {
    name: 'LOVARA sale dress',
    subcategory: 'dresses',
    price: 800,
    pricePiece: 800,
    salePrice: 700,
    saleEndsAt: Date.now() + 60_000,
    cost: 350
  },
  lovaraSaleBra: {
    name: 'LOVARA sale bra',
    subcategory: 'bras',
    price: 1200,
    pricePiece: 1200,
    priceDozen: 9000,
    salePrice: 1100,
    saleEndsAt: Date.now() + 60_000,
    cost: 500
  }
};
const shops = {
  shop1: {
    storeName: 'Partner Store',
    active: true,
    expiresAt: new Date(Date.now() + 86400000)
  }
};
const partnerProducts = {
  partnerItem: { name: 'Partner item', price: 300, salePrice: 0 },
  partnerSaleItem: { name: 'Partner sale item', price: 300, salePrice: 250, saleEndsAt: Date.now() + 60_000 }
};
const promos = {
  promo10: { code: 'SAVE10', active: true, discount: 10, commissionPercent: 10, employeeId: 'employee-1' }
};

function mockRef(path) {
  return {
    path,
    async get() {
      const parts = path.split('/');
      let value = null;
      if (parts[0] === 'products') value = products[parts[1]];
      else if (parts[0] === 'shops' && parts.length === 2) value = shops[parts[1]];
      else if (parts[0] === 'shops' && parts[2] === 'products') value = partnerProducts[parts[3]];
      return { exists: Boolean(value), data: () => value };
    },
    collection(name) {
      return { doc: id => mockRef(`${path}/${name}/${id}`) };
    }
  };
}

const db = {
  collection(name) {
    if (name === 'promoCodes') {
      const conditions = [];
      const query = {
        where(field, operator, value) { conditions.push([field, operator, value]); return query; },
        limit() { return query; },
        async get() {
          const matches = Object.entries(promos).filter(([, promo]) => conditions.every(([field, operator, value]) => operator === '==' && promo[field] === value));
          return { empty: matches.length === 0, docs: matches.map(([id, promo]) => ({ id, data: () => promo })) };
        }
      };
      return query;
    }
    return { doc: id => mockRef(`${name}/${id}`) };
  }
};

function checkout(items, subtotal) {
  const shipping = expectedShipping('Cairo', subtotal, 'cod');
  return {
    customer: {
      firstName: 'Test',
      phone: '01000000000',
      address: 'Street 1',
      city: 'Cairo',
      governorate: 'Cairo'
    },
    payment: { method: 'cod' },
    items,
    totals: {
      subtotal: `EGP ${subtotal.toFixed(2)}`,
      shipping: `EGP ${shipping.toFixed(2)}`,
      discount: 'EGP 0.00',
      total: `EGP ${(subtotal + shipping).toFixed(2)}`
    }
  };
}

async function run() {
  assert.strictEqual(expectedShipping('Cairo', 500, 'cod').toFixed(2), '73.54', 'only base shipping is halved while COD and other fees stay full');
  assert.strictEqual(expectedShipping('Cairo', 500, 'visa').toFixed(2), '48.54', 'Visa discount remains at its original value');

  assert.strictEqual(assertCheckoutStoreScope(checkout([
    { productId: 'lovaraDress', price: 800, quantity: 1 }
  ], 800)), '', 'the main checkout remains scoped to LOVARA products');
  assert.strictEqual(assertCheckoutStoreScope({ storeId: 'shop1', items: [{ productId: 'partnerItem', storeId: 'shop1' }] }, 'shop1'), 'shop1', 'a partner checkout is scoped to its requested shop');
  assert.throws(
    () => assertCheckoutStoreScope({ storeId: 'shop1', items: [{ productId: 'partnerItem', storeId: 'shop1' }] }, 'shop2'),
    error => error.statusCode === 403,
    'the route store cannot be changed independently of the submitted cart'
  );
  assert.throws(
    () => assertCheckoutStoreScope({ items: [{ productId: 'partnerItem', storeId: 'shop1' }] }),
    error => error.statusCode === 422,
    'the main checkout cannot accept partner products'
  );
  assert.throws(
    () => assertCheckoutStoreScope({ storeId: 'shop1', items: [{ productId: 'partnerItem', storeId: 'shop1' }, { productId: 'partnerItem', storeId: 'shop2' }] }, 'shop1'),
    error => error.statusCode === 422,
    'a partner checkout cannot mix products from two shops'
  );
  assert.throws(
    () => assertCheckoutStoreScope({ storeId: 'shop1', items: [{ productId: 'lovaraDress' }] }, 'shop1'),
    error => error.statusCode === 422,
    'a partner checkout cannot include LOVARA catalog products'
  );

  // The canonicalizer remains compatible with legacy/internal mixed records;
  // public checkout endpoints enforce the single-store rules above.
  const mixed = await canonicalizeCheckoutOrder(checkout([
    { productId: 'lovaraBra', price: 1200, quantity: 1 },
    { productId: 'partnerItem', storeId: 'shop1', price: 300, quantity: 1 }
  ], 1500), db);
  assert.strictEqual(mixed.items.length, 2, 'mixed carts keep both merchants’ items');
  assert.strictEqual(mixed.profit, 700, 'partner item revenue is excluded from LOVARA profit');

  const dozen = await canonicalizeCheckoutOrder(checkout([
    { productId: 'lovaraBra', price: 9000, quantity: 1, pricingUnit: 'dozen' }
  ], 9000), db);
  assert.strictEqual(dozen.items[0].pricingUnit, 'dozen', 'supported lingerie dozen pricing remains available');

  const quantityDiscount = await canonicalizeCheckoutOrder(checkout([
    { productId: 'lovaraDress', price: 790, quantity: 2, quantityDiscountEnabled: false }
  ], 1580), db);
  assert.strictEqual(quantityDiscount.items[0].price, 790, 'eligible quantity discount is recalculated from canonical price and quantity');
  assert.strictEqual(quantityDiscount.items[0].quantityDiscountEnabled, true, 'discount eligibility is derived by the server, not the submitted false flag');
  const saleQuantityDiscount = await canonicalizeCheckoutOrder(checkout([
    { productId: 'lovaraSaleDress', price: 700, quantity: 2, quantityDiscountEnabled: true }
  ], 1400), db);
  assert.strictEqual(saleQuantityDiscount.items[0].price, 700, 'active sale price is not reduced by a second quantity discount');
  assert.strictEqual(saleQuantityDiscount.items[0].quantityDiscountEnabled, false, 'the server disables quantity discounts for active-sale products');
  const mixedPromoInput = checkout([
    { productId: 'lovaraDress', price: 800, quantity: 1 },
    { productId: 'lovaraSaleDress', price: 700, quantity: 1 }
  ], 1500);
  mixedPromoInput.promoCode = 'SAVE10';
  mixedPromoInput.promoId = 'promo10';
  mixedPromoInput.totals.discount = 'EGP 10.00';
  mixedPromoInput.totals.total = `EGP ${(1500 + expectedShipping('Cairo', 1500, 'cod') - 10).toFixed(2)}`;
  const mixedPromo = await canonicalizeCheckoutOrder(mixedPromoInput, db);
  assert.strictEqual(mixedPromo.items[1].price, 700, 'sale product keeps its sale price in a mixed cart');
  assert.strictEqual(mixedPromo.totals.discount, 'EGP 10.00', 'the coupon discount is limited to the one eligible non-sale unit');
  assert.strictEqual(mixedPromo.employeeDiscount, 10, 'promo unit count excludes sale units');
  assert.strictEqual(mixedPromo.employeeCommission, 80, 'promo commission is calculated only on eligible non-sale sales');
  const saleOnlyPromo = checkout([
    { productId: 'lovaraSaleDress', price: 700, quantity: 1 }
  ], 700);
  saleOnlyPromo.promoCode = 'SAVE10';
  saleOnlyPromo.promoId = 'promo10';
  await assert.rejects(
    () => canonicalizeCheckoutOrder(saleOnlyPromo, db),
    error => error.statusCode === 409,
    'a coupon cannot be applied when every item is already on sale'
  );
  const partnerSalePromo = checkout([
    { productId: 'partnerSaleItem', storeId: 'shop1', price: 250, quantity: 1 }
  ], 250);
  partnerSalePromo.promoCode = 'SAVE10';
  partnerSalePromo.promoId = 'promo10';
  await assert.rejects(
    () => canonicalizeCheckoutOrder(partnerSalePromo, db),
    error => error.statusCode === 409,
    'a partner product sale is excluded from coupon eligibility on the server'
  );
  const saleDozenPromo = checkout([
    { productId: 'lovaraSaleBra', price: 9000, quantity: 1, pricingUnit: 'dozen' }
  ], 9000);
  saleDozenPromo.promoCode = 'SAVE10';
  saleDozenPromo.promoId = 'promo10';
  await assert.rejects(
    () => canonicalizeCheckoutOrder(saleDozenPromo, db),
    error => error.statusCode === 409,
    'a product with an active piece offer is not coupon-eligible even when its dozen price is selected'
  );
  const forgedDiscount = await canonicalizeCheckoutOrder(checkout([
    { productId: 'lovaraDress', price: 800, quantity: 1, quantityDiscountEnabled: true }
  ], 800), db);
  assert.strictEqual(forgedDiscount.items[0].price, 800, 'a client true flag cannot grant a discount to a single item');

  await assert.rejects(
    () => canonicalizeCheckoutOrder(checkout([
      { productId: 'lovaraDress', price: 800, quantity: 1, pricingUnit: 'dozen' }
    ], 800), db),
    error => error.statusCode === 422,
    'unsupported product categories cannot be checked out as dozens'
  );

  await assert.rejects(
    () => canonicalizeCheckoutOrder(checkout([
      { productId: 'lovaraBra', price: 1, quantity: 1 }
    ], 1), db),
    error => error.statusCode === 409,
    'tampered LOVARA prices are rejected'
  );

  await assert.rejects(
    () => canonicalizeCheckoutOrder(checkout([
      { productId: 'partnerItem', storeId: 'shop1', price: 1, quantity: 1 }
    ], 1), db),
    error => error.statusCode === 409,
    'tampered partner prices are rejected'
  );

  console.log('partner order pricing tests passed');
}

run().catch(error => {
  console.error(error);
  process.exit(1);
});
