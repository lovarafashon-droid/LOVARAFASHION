'use strict';

const crypto = require('crypto');
const { admin } = require('./_lib/firestore');
const { sendNewOrderNotification } = require('./_lib/new-order-notification');

function tokenId(token) {
  return `device_${crypto.createHash('sha256').update(token).digest('hex').slice(0, 32)}`;
}
function matchesInternalSecret(provided, expected) {
  if (!provided || !expected) return false;
  const providedBuffer = Buffer.from(String(provided));
  const expectedBuffer = Buffer.from(String(expected));
  return providedBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(providedBuffer, expectedBuffer);
}

async function sendNewOrder(req, res) {
  if (!matchesInternalSecret(req.headers['x-lovara-internal-key'], process.env.XPAY_WEBHOOK_SECRET)) {
    return res.status(401).json({ error: 'Invalid internal notification signature.' });
  }
  const orderNumber = String(req.body?.orderNumber || '').trim();
  if (!/^LOV-[A-Z0-9]{5,40}$/.test(orderNumber)) return res.status(400).json({ error: 'Missing or invalid order number.' });
  try {
    const result = await sendNewOrderNotification(orderNumber);
    if (result.reason === 'order_not_found') return res.status(404).json({ error: 'Order not found.' });
    if (result.reason === 'no_registered_devices') return res.status(200).json(result);
    if (result.reason === 'payment_not_ready') return res.status(409).json({ error: 'Order payment is not ready.' });
    if (result.successCount === 0) return res.status(503).json({ ...result, error: 'No registered device accepted the notification.' });
    return res.status(200).json(result);
  } catch (error) {
    console.error('[new-order notification]', error);
    return res.status(500).json({ error: 'Could not send notification.' });
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const action = String(req.query?.action || req.body?.action || '').trim().toLowerCase();
  if (action === 'new-order') return sendNewOrder(req, res);
  if (!['register', 'unregister'].includes(action)) return res.status(400).json({ error: 'Unsupported notification action.' });

  const authHeader = String(req.headers.authorization || '');
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const token = String(req.body?.token || '').trim();
  if (!idToken || !token) return res.status(401).json({ error: 'Authentication and notification token are required.' });
  try {
    const app = admin();
    const decoded = await app.auth().verifyIdToken(idToken);
    const db = app.firestore();
    const userDoc = await db.collection('users').doc(decoded.uid).get();
    if (!userDoc.exists || userDoc.data()?.role !== 'admin') return res.status(403).json({ error: 'Admin access required.' });
    const tokenRef = db.collection('notificationTokens').doc(tokenId(token));
    if (action === 'register') {
      await tokenRef.set({ token, uid: decoded.uid, active: true, userAgent: String(req.body?.userAgent || '').slice(0, 500), updatedAt: app.firestore.FieldValue.serverTimestamp() }, { merge: true });
      return res.status(200).json({ registered: true });
    }
    await tokenRef.set({ active: false, updatedAt: app.firestore.FieldValue.serverTimestamp() }, { merge: true });
    return res.status(200).json({ disabled: true });
  } catch (error) {
    console.error(`[${action} notification token]`, error);
    return res.status(401).json({ error: action === 'register' ? 'Could not authenticate admin device.' : 'Could not disable this device.' });
  }
};
