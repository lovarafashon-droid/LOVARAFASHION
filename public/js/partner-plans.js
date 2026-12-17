(function (root) {
  'use strict';
  root.LovaraPartnerPlans = Object.freeze({
    free_trial: Object.freeze({ id: 'free_trial', name: 'مجانية', amount: 0, durationDays: 7, durationMonths: 0, productLimit: 20, imageLimit: 3, offerLimit: 0, storeBranding: false, advancedStorefront: false, discounts: false, prioritySupport24h: false, perks: ['20 منتجًا خلال التجربة', 'حتى 3 صور للمنتج'] }),
    plus: Object.freeze({ id: 'plus', name: 'Plus', amount: 105, durationDays: 0, durationMonths: 1, productLimit: 20, imageLimit: 5, offerLimit: 3, storeBranding: false, advancedStorefront: false, discounts: true, prioritySupport24h: false, perks: ['حتى 20 منتجًا', 'حتى 5 صور للمنتج', 'حتى 3 عروض كمية'] }),
    super_plus: Object.freeze({ id: 'super_plus', name: 'Super Plus', amount: 225, durationDays: 0, durationMonths: 3, productLimit: 75, imageLimit: 9, offerLimit: 3, storeBranding: true, advancedStorefront: false, discounts: true, prioritySupport24h: false, perks: ['حتى 75 منتجًا', 'حتى 9 صور للمنتج', 'حتى 3 عروض كمية', 'اختيار لون المتجر'] }),
    premium: Object.freeze({ id: 'premium', name: 'Premium', amount: 555, durationDays: 0, durationMonths: 6, productLimit: 150, imageLimit: 15, offerLimit: 3, storeBranding: true, advancedStorefront: true, discounts: true, prioritySupport24h: true, perks: ['حتى 150 منتجًا', 'حتى 15 صورة للمنتج', 'حتى 3 عروض كمية', 'تحكم كامل في واجهة المتجر'] })
  });
})(typeof window !== 'undefined' ? window : globalThis);
