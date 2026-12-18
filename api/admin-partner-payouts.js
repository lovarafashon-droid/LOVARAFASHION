'use strict';

const { admin } = require('./_lib/firestore');

async function requireAdmin(req) {
  const header = String(req.headers.authorization || '');
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw Object.assign(new Error('Authentication required.'), { statusCode: 401 });
  const app = admin();
  const user = await app.auth().verifyIdToken(token);
  const userDoc = await app.firestore().collection('users').doc(user.uid).get();
  const emailAdmin = String(user.email || '').trim().toLowerCase() === 'admin@lovara.com';
  if (!emailAdmin && (!userDoc.exists || userDoc.data()?.role !== 'admin')) {
    throw Object.assign(new Error('Admin access required.'), { statusCode: 403 });
  }
  return { app, user };
}

function clean(value, max = 300) {
  return String(value ?? '').trim().slice(0, max);
}

function publicPayout(doc) {
  const data = doc.data() || {};
  return { id: doc.id, ...data };
}

module.exports = async (req, res) => {
  try {
    const { app, user } = await requireAdmin(req);
    const db = app.firestore();
    if (req.method === 'GET') {
      const snapshot = await db.collection('partnerPayouts').get();
      const payouts = snapshot.docs.map(publicPayout).sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() || 0;
        const bTime = b.createdAt?.toMillis?.() || 0;
        return bTime - aTime;
      });
      const totals = payouts.reduce((result, payout) => {
        result.payableAmountMinor += Math.max(0, Number(payout.payableAmountMinor) || 0);
        result.transferredAmountMinor += Math.max(0, Number(payout.transferredAmountMinor) || 0);
        return result;
      }, { payableAmountMinor: 0, transferredAmountMinor: 0 });
      return res.status(200).json({ payouts, totals: { ...totals, remainingAmountMinor: Math.max(0, totals.payableAmountMinor - totals.transferredAmountMinor) } });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });

    const payoutId = clean(req.body?.payoutId, 180);
    const action = clean(req.body?.action, 30).toLowerCase();
    if (!payoutId || !['settle', 'hold', 'refund'].includes(action)) return res.status(400).json({ error: 'Invalid payout action.' });
    const payoutRef = db.collection('partnerPayouts').doc(payoutId);
    const timestamp = app.firestore.FieldValue.serverTimestamp();
    let result;

    await db.runTransaction(async transaction => {
      const snapshot = await transaction.get(payoutRef);
      if (!snapshot.exists) throw Object.assign(new Error('Payout record not found.'), { statusCode: 404 });
      const payout = snapshot.data() || {};
      if (payout.currency !== 'EGP' || payout.paymentStatus !== 'paid' || payout.verifiedBy !== 'xpay_webhook') {
        throw Object.assign(new Error('This record is not a verified XPay payout.'), { statusCode: 409 });
      }
      if (action === 'settle') {
        const amountMinor = Number(req.body?.amountMinor);
        const remaining = Math.max(0, Number(payout.payableAmountMinor || 0) - Number(payout.transferredAmountMinor || 0));
        if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0 || amountMinor > remaining) {
          throw Object.assign(new Error('Transfer amount must be a positive amount no greater than the remaining balance.'), { statusCode: 422 });
        }
        const method = clean(req.body?.method, 80);
        const reference = clean(req.body?.reference, 160);
        const notes = clean(req.body?.notes, 500);
        if (!method || !reference) throw Object.assign(new Error('Transfer method and transaction reference are required.'), { statusCode: 422 });
        const transferred = Number(payout.transferredAmountMinor || 0) + amountMinor;
        const nextStatus = transferred >= Number(payout.payableAmountMinor || 0) ? 'paid_out' : 'pending_payout';
        const auditRef = payoutRef.collection('transfers').doc();
        transaction.create(auditRef, {
          amountMinor,
          currency: 'EGP',
          method,
          reference,
          notes,
          recordedBy: user.uid,
          recordedAt: timestamp
        });
        transaction.update(payoutRef, {
          transferredAmountMinor: transferred,
          remainingAmountMinor: Math.max(0, Number(payout.payableAmountMinor || 0) - transferred),
          payoutStatus: nextStatus,
          lastTransfer: { amountMinor, currency: 'EGP', method, reference, notes, recordedBy: user.uid, recordedAt: timestamp },
          updatedAt: timestamp
        });
        result = { payoutStatus: nextStatus, transferredAmountMinor: transferred };
      } else {
        if (['paid_out', 'refunded'].includes(String(payout.payoutStatus || ''))) {
          throw Object.assign(new Error('This payout can no longer be held or changed.'), { statusCode: 409 });
        }
        const reason = clean(req.body?.reason, 500);
        if (!reason) throw Object.assign(new Error('A reason is required.'), { statusCode: 422 });
        const nextStatus = action === 'hold' ? 'held' : 'refunded';
        const auditRef = payoutRef.collection('statusHistory').doc();
        transaction.create(auditRef, { status: nextStatus, reason, recordedBy: user.uid, recordedAt: timestamp });
        transaction.update(payoutRef, { payoutStatus: nextStatus, statusReason: reason, updatedAt: timestamp });
        result = { payoutStatus: nextStatus };
      }
    });
    return res.status(200).json({ updated: true, payoutId, ...result });
  } catch (error) {
    console.error('[LOVARA admin partner payouts]', error);
    return res.status(error.statusCode || 500).json({ error: error.message || 'Could not update partner payout.' });
  }
};
