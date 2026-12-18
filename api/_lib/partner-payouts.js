'use strict';

const { amount } = require('./partner-orders');

function payoutDocId(orderNumber, storeId) {
  return `${String(orderNumber || '').trim()}__${String(storeId || '').trim()}`;
}

function minor(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed * 100)) : 0;
}

function buildPartnerPayoutRecords({ order, partnerOrders, transactionId, providerReference, eventKey, timestamp }) {
  if (String(order?.payment?.method || '').toLowerCase() !== 'visa'
    || order?.payment?.paid !== true
    || String(order?.payment?.status || '').toLowerCase() !== 'paid') return [];

  return partnerOrders.map(record => {
    const totals = record.data?.totals || {};
    const storeSubtotalMinor = minor(amount(totals.subtotal));
    const allocatedShippingMinor = minor(amount(totals.shipping));
    const allocatedDiscountMinor = minor(amount(totals.discount));
    const payableAmountMinor = Math.max(0, storeSubtotalMinor + allocatedShippingMinor - allocatedDiscountMinor);
    const payoutId = payoutDocId(record.orderNumber, record.storeId);
    return {
      payoutId,
      storeId: record.storeId,
      storeName: String(record.data?.storeName || 'متجر شريك'),
      orderNumber: record.orderNumber,
      parentOrderId: String(record.data?.parentOrderId || ''),
      storeSubtotalMinor,
      allocatedShippingMinor,
      allocatedDiscountMinor,
      commissionMinor: 0,
      payableAmountMinor,
      currency: 'EGP',
      paymentStatus: 'paid',
      payoutStatus: 'pending_payout',
      transferredAmountMinor: 0,
      remainingAmountMinor: payableAmountMinor,
      xpayTransactionId: String(transactionId || ''),
      xpayProviderReference: String(providerReference || ''),
      xpayWebhookEventKey: String(eventKey || ''),
      verifiedBy: 'xpay_webhook',
      verifiedAt: timestamp,
      createdAt: timestamp,
      updatedAt: timestamp
    };
  });
}

async function writePartnerPayoutsInTransaction({ transaction, db, order, partnerOrders, transactionId, providerReference, eventKey, timestamp }) {
  const records = buildPartnerPayoutRecords({ order, partnerOrders, transactionId, providerReference, eventKey, timestamp });
  if (!records.length) return { created: 0, records: [] };

  const payoutRefs = records.map(record => db.collection('partnerPayouts').doc(record.payoutId));
  const shopRefs = records.map(record => db.collection('shops').doc(record.storeId));
  const snapshots = await Promise.all([...payoutRefs, ...shopRefs].map(ref => transaction.get(ref)));
  const payoutSnapshots = snapshots.slice(0, records.length);
  const shopSnapshots = snapshots.slice(records.length);
  let created = 0;

  records.forEach((record, index) => {
    const shopSnapshot = shopSnapshots[index];
    if (!shopSnapshot.exists) throw Object.assign(new Error('Partner store does not exist.'), { statusCode: 409 });
    const shop = shopSnapshot.data() || {};
    if (String(shop.ownerUid || '').trim() === '') throw Object.assign(new Error('Partner store owner is not verified.'), { statusCode: 409 });

    const existing = payoutSnapshots[index];
    if (existing.exists) {
      const previous = existing.data() || {};
      if (previous.orderNumber !== record.orderNumber || previous.storeId !== record.storeId
        || previous.currency !== 'EGP' || Number(previous.payableAmountMinor) !== record.payableAmountMinor) {
        throw Object.assign(new Error('Conflicting partner payout ledger entry.'), { statusCode: 409 });
      }
      return;
    }

    transaction.create(payoutRefs[index], {
      ...record,
      ownerUid: String(shop.ownerUid),
      ownerEmail: String(shop.ownerEmail || ''),
      storeName: String(shop.storeName || record.storeName),
      sourceOrderPayment: 'xpay_paid_webhook'
    });
    created += 1;
  });

  return { created, records };
}

module.exports = { payoutDocId, buildPartnerPayoutRecords, writePartnerPayoutsInTransaction };
