const fs = require('fs');
const vm = require('vm');
const context = { window: {}, console };
vm.runInNewContext(fs.readFileSync('public/js/pricing.js', 'utf8'), context);
const pricing = context.window.LovaraPricing;
function assertEqual(actual, expected, label) {
  if (actual !== expected) throw new Error(`${label}: expected ${expected}, got ${actual}`);
}
let result = pricing.getCartPricing([{ price: 200, quantity: 2 }]);
assertEqual(result.lines[0].unitPrice, 190, 'eligible quantity discount is applied without a client flag');
result = pricing.getCartPricing([{ price: 500, quantity: 1, qty: 2, quantityDiscountEnabled: true }]);
assertEqual(result.lines[0].quantity, 1, 'visible checkout quantity wins over stale qty');
assertEqual(result.lines[0].total, 500, 'one visible piece is charged once even if the client flag is true');
result = pricing.getCartPricing([{ price: 200, quantity: 2, quantityDiscountEnabled: false }]);
assertEqual(result.lines[0].unitPrice, 190, 'a forged false client flag cannot suppress the canonical discount');
result = pricing.getCartPricing([
  { price: 200, quantity: 2, quantityDiscountEnabled: false },
  { price: 150, quantity: 1, quantityDiscountEnabled: true }
]);
assertEqual(result.lines[0].unitPrice, 190, 'quantity pricing is derived independently for each line');
assertEqual(result.lines[1].unitPrice, 150, 'a single item receives no quantity discount');
result = pricing.getCartPricing([{ price: 200, quantity: 3 }, { price: 99, quantity: 3 }]);
assertEqual(result.lines[0].unitPrice, 180, 'three eligible pieces receive the 20 EGP discount');
assertEqual(result.lines[1].unitPrice, 99, 'under-100 item is not eligible');
result = pricing.getCartPricing([{ price: 100, quantity: 3 }]);
assertEqual(result.lines[0].unitPrice, 100, 'exactly-100 item is not eligible');
result = pricing.getCartPricing([{ price: 300, quantity: 3, pricingUnit: 'dozen' }]);
assertEqual(result.lines[0].unitPrice, 300, 'dozen line is not discounted');
result = pricing.getCartPricing([{ price: 200, quantity: 2, storeId: 'shop-a' }]);
assertEqual(result.lines[0].unitPrice, 200, 'partner products do not receive LOVARA quantity discounts');
const future = Date.now() + 60_000;
result = pricing.getCartPricing([{ price: 310, salePrice: 250, saleEndsAt: future, quantity: 1 }]);
assertEqual(result.lines[0].unitPrice, 250, 'active sale price is used for cart and checkout pricing');
result = pricing.getCartPricing([{ price: 250, pricePiece: 310, salePrice: 250, saleEndsAt: future, quantity: 1 }]);
assertEqual(result.lines[0].unitPrice, 250, 'a preview-overridden price still compares the sale against the original pricePiece');
assertEqual(pricing.hasActiveSale({ price: 250, pricePiece: 310, salePrice: 250, saleEndsAt: future }), true, 'sale status is detected when the visible price was replaced by preview');
assertEqual(pricing.hasActiveSale({ price: 250, pricePiece: 0, originalPrice: 310, salePrice: 250, saleEndsAt: future }), true, 'sale detection falls back to another positive original-price field');
result = pricing.getCartPricing([{ storeId: 'shop-a', price: 300, pricePiece: 300, salePrice: 250, saleEndsAt: future, quantity: 2 }]);
assertEqual(result.lines[0].unitPrice, 250, 'partner products show their active catalog sale price');
assertEqual(result.lines[0].discountPerPiece, 0, 'partner sale does not stack a LOVARA quantity discount');
const dozenSale = { price: 9000, priceDozen: 9000, pricePiece: 1200, salePrice: 1100, saleEndsAt: future, pricingUnit: 'dozen' };
result = pricing.getCartPricing([dozenSale]);
assertEqual(result.lines[0].unitPrice, 9000, 'a piece sale does not replace the selected dozen price');
assertEqual(pricing.hasActiveSale(dozenSale), true, 'sale eligibility remains visible to coupon logic for dozen-priced products');
result = pricing.getCartPricing([{ price: 310, salePrice: 250, saleEndsAt: future, quantity: 2 }]);
assertEqual(result.lines[0].unitPrice, 250, 'two active-sale pieces receive only the sale price, not the extra quantity discount');
assertEqual(result.lines[0].total, 500, 'two active-sale pieces are charged at the sale price each');
assertEqual(result.lines[0].discountPerPiece, 0, 'quantity discount is disabled while the sale is active');
result = pricing.getCartPricing([{ price: 310, salePrice: 250, saleEndsAt: future, quantity: 3 }]);
assertEqual(result.lines[0].unitPrice, 250, 'three active-sale pieces do not stack the higher quantity discount');
result = pricing.getCartPricing([{ price: 310, salePrice: 250, saleEndsAt: Date.now() - 1, quantity: 1 }]);
assertEqual(result.lines[0].unitPrice, 310, 'expired sale falls back to the original price');
result = pricing.getCartPricing([{ price: 310, salePrice: 350, saleEndsAt: future, quantity: 1 }]);
assertEqual(result.lines[0].unitPrice, 310, 'an invalid sale price above the regular price is ignored');
console.log('quantity discount tests passed');
