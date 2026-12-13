(function (global) {
  'use strict';

  const PRICE_THRESHOLD = 100;
  const TWO_ITEM_DISCOUNT = 10;
  const THREE_PLUS_DISCOUNT = 20;

  function quantityOf(item) {
    return Math.max(1, Number(item?.quantity ?? item?.qty) || 1);
  }

  function regularUnitPrice(item) {
    for (const value of [item?.pricePiece, item?.originalPrice, item?.price]) {
      const price = Number(value);
      if (Number.isFinite(price) && price > 0) return price;
    }
    return 0;
  }

  function activeSalePrice(item) {
    const regularPrice = regularUnitPrice(item);
    const salePrice = Number(item?.salePrice) || 0;
    const rawEnd = item?.saleEndsAt;
    const saleEndsAt = rawEnd?.toMillis ? rawEnd.toMillis()
      : rawEnd?.toDate ? rawEnd.toDate().getTime()
        : rawEnd instanceof Date ? rawEnd.getTime()
          : typeof rawEnd === 'string' ? (Date.parse(rawEnd) || Number(rawEnd) || 0)
            : Number(rawEnd) || 0;
    return salePrice > 0 && salePrice < regularPrice && saleEndsAt > Date.now()
      ? salePrice
      : 0;
  }

  function baseUnitPrice(item) {
    const pricingUnit = item?.pricingUnit || 'piece';
    if (pricingUnit === 'dozen') {
      return Number(item?.priceDozen ?? item?.price) || Number(item?.price) || regularUnitPrice(item);
    }
    const regularPrice = regularUnitPrice(item);
    return activeSalePrice(item) || regularPrice;
  }

  function discountPerPiece(totalQuantity) {
    const quantity = Math.max(0, Number(totalQuantity) || 0);
    if (quantity >= 3) return THREE_PLUS_DISCOUNT;
    if (quantity === 2) return TWO_ITEM_DISCOUNT;
    return 0;
  }

  function isEligible(item) {
    // Quantity discounts do not stack with an active sale or apply to a dozen-priced line.
    const unit = item?.pricingUnit || 'piece';
    return !item?.storeId && unit !== 'dozen' && !activeSalePrice(item)
      && baseUnitPrice(item) > PRICE_THRESHOLD;
  }

  function getCartPricing(items) {
    const cart = Array.isArray(items) ? items : [];
    const totalQuantity = cart.reduce((sum, item) => sum + quantityOf(item), 0);
    const lines = cart.map(item => {
      const quantity = quantityOf(item);
      const basePrice = baseUnitPrice(item);
      // Eligibility and quantity are visible to the customer and reproduced on the
      // server from the canonical catalog price; do not trust the browser flag.
      const discountPerItem = isEligible(item) ? discountPerPiece(quantity) : 0;
      const unitPrice = Math.max(0, basePrice - discountPerItem);
      return {
        item,
        quantity,
        basePrice,
        discountPerPiece: discountPerItem,
        unitPrice,
        total: unitPrice * quantity,
        totalDiscount: discountPerItem * quantity
      };
    });
    return {
      totalQuantity,
      discountPerPiece: lines.reduce((max, line) => Math.max(max, line.discountPerPiece), 0),
      lines,
      subtotal: lines.reduce((sum, line) => sum + line.total, 0),
      totalDiscount: lines.reduce((sum, line) => sum + line.totalDiscount, 0)
    };
  }

  function getItemPricing(item, items) {
    const pricing = getCartPricing(items || [item]);
    return pricing.lines.find(line => line.item === item) || pricing.lines[0];
  }

  global.LovaraPricing = {
    PRICE_THRESHOLD,
    quantityOf,
    hasActiveSale: item => activeSalePrice(item) > 0,
    baseUnitPrice,
    discountPerPiece,
    isEligible,
    getCartPricing,
    getItemPricing
  };
})(window);
