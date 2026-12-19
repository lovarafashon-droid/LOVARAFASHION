'use strict';

const PARTNER_PLANS = Object.freeze({
  plus: Object.freeze({
    id: 'plus', name: 'Plus', label: 'Plus', amountMinor: 5000, amount: 50,
    durationDays: 0, durationMonths: 1, productLimit: null, imageLimit: 5, offerLimit: 3,
    storeBranding: false, advancedStorefront: false, discounts: true, prioritySupport24h: false
  }),
  super_plus: Object.freeze({
    id: 'super_plus', name: 'Super Plus', label: 'Super Plus', amountMinor: 15000, amount: 150,
    durationDays: 0, durationMonths: 3, productLimit: null, imageLimit: 9, offerLimit: 3,
    storeBranding: true, advancedStorefront: false, discounts: true, prioritySupport24h: false
  }),
  premium: Object.freeze({
    id: 'premium', name: 'Premium', label: 'Premium', amountMinor: 27500, amount: 275,
    durationDays: 0, durationMonths: 6, productLimit: null, imageLimit: 15, offerLimit: 3,
    storeBranding: true, advancedStorefront: true, discounts: true, prioritySupport24h: true
  })
});

function getPartnerPlan(planId) {
  return PARTNER_PLANS[String(planId || '')] || null;
}

module.exports = { PARTNER_PLANS, getPartnerPlan };
