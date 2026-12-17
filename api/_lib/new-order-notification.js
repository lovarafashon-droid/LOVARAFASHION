'use strict';

const crypto = require('crypto');
const { admin, findOrderByNumber } = require('./firestore');

function clean(value, fallback = '') {
  return String(value == null ? fallback : value).replace(/[<>]/g, '').trim();
}

function amountText(order) {
  const raw = order?.totals?.total || '';
  const amount = Number(String(raw).replace(/[^0-9.]/g, ''));
  return Number.isFinite(amount) ? `EGP ${amount.toFixed(2)}` : clean(raw, 'غير محدد');
}

async function sendNewOrderNotification(orderNumber) {
  const found = await findOrderByNumber(orderNumber);
  if (!found) return { sent: false, reason: 'order_not_found' };
  const order = found.data || {};
  const paymentMethod = String(order.payment?.method || '').toLowerCase();
  const isPaid = order.payment?.status === 'paid' && order.payment?.paid === true;
  const isCod = paymentMethod === 'cod' && order.payment?.status === 'cash_on_delivery';
  if (!isPaid && !isCod) return { sent: false, reason: 'payment_not_ready' };

  const db = admin().firestore();
  const orderRef = found.ref;
  if (order.notifications?.newOrder?.sentAt) return { sent: false, duplicate: true };

  const tokenSnapshot = await db.collection('notificationTokens').where('active', '==', true).limit(500).get();
  const tokenDocs = tokenSnapshot.docs.filter(doc => doc.data()?.token);
  const tokens = tokenDocs.map(doc => doc.data().token);
  if (!tokens.length) {
    await orderRef.set({ notifications: { ...(order.notifications || {}), newOrder: { sentAt: null, reason: 'no_registered_devices' } } }, { merge: true });
    return { sent: false, reason: 'no_registered_devices' };
  }

  const customer = order.customer || {};
  const customerName = clean(`${customer.firstName || ''} ${customer.lastName || ''}`, 'عميل جديد');
  const siteUrl = String(process.env.PUBLIC_SITE_URL || '').replace(/\/$/, '');
  const message = {
    tokens,
    notification: { title: 'طلب جديد - LOVARA', body: `${customerName} • ${amountText(order)}` },
    data: { orderNumber: String(orderNumber), title: 'طلب جديد - LOVARA', body: `${customerName} • ${amountText(order)}`, url: '/orders.html' },
    webpush: {
      ...(siteUrl ? { fcmOptions: { link: `${siteUrl}/orders.html` } } : {}),
      notification: { icon: '/LOVARA.jpeg', badge: '/LOVARA.jpeg', tag: String(orderNumber), requireInteraction: true }
    }
  };

  let result = null;
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      result = await admin().messaging().sendEachForMulticast(message);
      if (result.successCount > 0) break;
    } catch (error) { lastError = error; }
    if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
  }
  if (!result) throw lastError || new Error('Firebase did not return a notification result.');

  const invalidCodes = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token']);
  const cleanup = [];
  result.responses.forEach((response, index) => {
    if (!response.success && invalidCodes.has(response.error?.code)) cleanup.push(tokenDocs[index].ref);
  });
  await Promise.all(cleanup.map(ref => ref.delete()));

  const notificationState = {
    sentAt: result.successCount > 0 ? admin().firestore.FieldValue.serverTimestamp() : null,
    lastAttemptAt: admin().firestore.FieldValue.serverTimestamp(),
    successCount: result.successCount,
    failureCount: result.failureCount
  };
  await orderRef.set({ notifications: { ...(order.notifications || {}), newOrder: notificationState } }, { merge: true });
  return { sent: result.successCount > 0, successCount: result.successCount, failureCount: result.failureCount };
}

module.exports = { sendNewOrderNotification };
