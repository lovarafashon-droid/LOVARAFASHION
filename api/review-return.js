'use strict';

const { admin } = require('./_lib/firestore');
const { clean, buildReturnNotification } = require('./_lib/return-notifications');

async function requireAdmin(req) {
  const header = String(req.headers.authorization || '');
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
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

async function deliverEmail(app, notification, returnId, reviewedBy) {
  const db = app.firestore();
  const resendKey = String(process.env.RESEND_API_KEY || '').trim();
  const from = String(process.env.EMAIL_FROM || 'LOVARA <noreply@lovarafashion.com>').trim();

  if (resendKey) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [notification.to], subject: notification.subject, html: notification.html, text: notification.text })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || 'The email provider rejected the message.');
    return { provider: 'resend', messageId: data.id || '', sentAt: app.firestore.FieldValue.serverTimestamp() };
  }

  // Compatible with Firebase Trigger Email extension: install/configure it to send this queue.
  const mailRef = await db.collection('mail').add({
    to: [notification.to],
    message: { subject: notification.subject, text: notification.text, html: notification.html },
    returnId,
    type: 'return-review',
    reviewedBy,
    createdAt: app.firestore.FieldValue.serverTimestamp()
  });
  return { provider: 'firebase-mail-queue', queueId: mailRef.id, queuedAt: app.firestore.FieldValue.serverTimestamp() };
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { app, user } = await requireAdmin(req);
    const returnId = clean(req.body?.returnId);
    const status = clean(req.body?.status).toLowerCase();
    if (!returnId || !['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid return review request.' });

    const db = app.firestore();
    const returnRef = db.collection('returns').doc(returnId);
    const snapshot = await returnRef.get();
    if (!snapshot.exists) return res.status(404).json({ error: 'Return request not found.' });
    const request = snapshot.data() || {};
    if (!['pending', 'approved', 'rejected'].includes(String(request.status || 'pending'))) {
      return res.status(409).json({ error: 'This return request cannot be reviewed.' });
    }
    if (!request.email) return res.status(422).json({ error: 'The customer email is missing.' });

    const timestamp = app.firestore.FieldValue.serverTimestamp();
    await returnRef.set({
      status,
      reviewedAt: timestamp,
      reviewedBy: user.uid,
      notification: { status: 'pending', requestedStatus: status, updatedAt: timestamp }
    }, { merge: true });

    const notification = buildReturnNotification(request, status);
    let delivery;
    try {
      delivery = await deliverEmail(app, notification, returnId, user.uid);
      await returnRef.set({ notification: { status: 'queued', ...delivery, updatedAt: timestamp } }, { merge: true });
    } catch (emailError) {
      console.error('[LOVARA return email]', emailError);
      await returnRef.set({ notification: { status: 'failed', error: String(emailError.message || 'Email delivery failed').slice(0, 300), updatedAt: timestamp } }, { merge: true });
      return res.status(200).json({ reviewed: true, emailSent: false, warning: 'Status updated, but the email could not be delivered.' });
    }

    return res.status(200).json({ reviewed: true, emailSent: true, delivery: delivery.provider });
  } catch (error) {
    console.error('[LOVARA review return]', error);
    return res.status(error.statusCode || 500).json({ error: error.message || 'Could not review return request.' });
  }
};
