const handlers = {
  'create-checkout': require('../_lib/xpay/create-checkout'),
  'checkout-status': require('../_lib/xpay/checkout-status'),
  'create-partnership-checkout': require('../_lib/xpay/create-partnership-checkout')
};

module.exports = async (req, res) => {
  const action = String(req.query?.action || '').trim();
  const handler = handlers[action];
  if (!handler) return res.status(404).json({ error: 'XPay endpoint not found.' });
  return handler(req, res);
};
