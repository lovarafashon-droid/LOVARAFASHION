(function (root) {
  'use strict';
  root.LovaraPartnerPlans = Object.freeze({
    free_trial: Object.freeze({ id: 'free_trial', name: 'مجانية', amount: 0, durationDays: 7, durationMonths: 0, productLimit: 10, imageLimit: 3, offerLimit: 0, storeBranding: false, advancedStorefront: false, discounts: false, prioritySupport24h: false, perks: ['حتى 10 منتجات خلال التجربة', 'حتى 3 صور للمنتج'] }),
    plus: Object.freeze({ id: 'plus', name: 'Plus', amount: 105, durationDays: 0, durationMonths: 1, productLimit: null, imageLimit: 5, offerLimit: 3, storeBranding: false, advancedStorefront: false, discounts: true, prioritySupport24h: false, perks: ['منتجات غير محدودة', 'حتى 5 صور للمنتج', 'حتى 3 عروض كمية'] }),
    super_plus: Object.freeze({ id: 'super_plus', name: 'Super Plus', amount: 225, durationDays: 0, durationMonths: 3, productLimit: null, imageLimit: 9, offerLimit: 3, storeBranding: true, advancedStorefront: false, discounts: true, prioritySupport24h: false, perks: ['منتجات غير محدودة', 'حتى 9 صور للمنتج', 'حتى 3 عروض كمية', 'اختيار لون المتجر'] }),
    premium: Object.freeze({ id: 'premium', name: 'Premium', amount: 555, durationDays: 0, durationMonths: 6, productLimit: null, imageLimit: 15, offerLimit: 3, storeBranding: true, advancedStorefront: true, discounts: true, prioritySupport24h: true, perks: ['منتجات غير محدودة', 'حتى 15 صورة للمنتج', 'حتى 3 عروض كمية', 'تحكم كامل في واجهة المتجر'] })
  });
})(typeof window !== 'undefined' ? window : globalThis);
