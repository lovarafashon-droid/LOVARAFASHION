'use strict';

const crypto = require('crypto');

const PIXEL_ID = String(process.env.META_PIXEL_ID || '1609463440574340').trim();
const ACCESS_TOKEN = String(process.env.META_ACCESS_TOKEN || '').trim();
const API_VERSION = String(process.env.META_GRAPH_API_VERSION || 'v24.0').trim();

function normalize(value) {
  return String(value == null ? '' : value).trim().toLowerCase();
}

function hash(value) {
  const normalized = normalize(value);
  return normalized ? crypto.createHash('sha256').update(normalized).digest('hex') : undefined;
}

function normalizePhone(value) {
  return String(value == null ? '' : value).replace(/[^0-9+]/g, '').replace(/^00/, '+').trim();
}

function amount(order) {
  const raw = order?.totals?.total || 0;
  const parsed = Number(String(raw).replace(/[^0-9.]/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
}

function eventUserData(req, customer = {}) {
  const cookie = String(req.headers.cookie || '');
  const fbp = cookie.match(/(?:^|;\s*)_fbp=([^;]+)/)?.[1];
  const fbc = cookie.match(/(?:^|;\s*)_fbc=([^;]+)/)?.[1];
  const userData = {
    em: hash(customer.email),
    ph: hash(normalizePhone(customer.phone)),
    fn: hash(customer.firstName),
    ln: hash(customer.lastName),
    ct: hash(customer.city),
    st: hash(customer.governorate),
    country: hash('eg'),
    client_ip_address: req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress,
    client_user_agent: String(req.headers['user-agent'] || '').slice(0, 1000)
  };
  if (fbp) userData.fbp = fbp;
  if (fbc) userData.fbc = fbc;
  return Object.fromEntries(Object.entries(userData).filter(([, value]) => value));
}

async function sendMetaPurchaseEvent({ req, order, eventId }) {
  if (!ACCESS_TOKEN || !PIXEL_ID) {
    return { sent: false, skipped: true, reason: 'Meta CAPI environment variables are not configured.' };
  }

  const url = `https://graph.facebook.com/${API_VERSION}/${encodeURIComponent(PIXEL_ID)}/events`;
  const body = {
    data: [{
      event_name: 'Purchase',
      event_time: Math.floor(Date.now() / 1000),
      event_id: String(eventId),
      action_source: 'website',
      event_source_url: String(process.env.PUBLIC_SITE_URL || ''),
      user_data: eventUserData(req, order.customer || {}),
      custom_data: {
        currency: 'EGP',
        value: amount(order),
        order_id: String(order.orderNumber || eventId),
        content_type: 'product',
        contents: (order.items || []).map(item => ({
          id: String(item.productId || item.id || item.name || 'product'),
          quantity: Number(item.quantity || 1),
          item_price: Number(item.price || 0)
        }))
      }
    }]
  };

  const response = await fetch(`${url}?access_token=${encodeURIComponent(ACCESS_TOKEN)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.error) {
    const error = new Error(result.error?.message || `Meta CAPI request failed with status ${response.status}.`);
    error.meta = result;
    throw error;
  }
  return { sent: true, eventsReceived: result.events_received || 0, fbtraceId: result.fbtrace_id || '' };
}

module.exports = { sendMetaPurchaseEvent };
