const assert = require('assert');

const routes = [
  'create-checkout',
  'checkout-status',
  'create-partnership-checkout'
];

for (const route of routes) {
  const modulePath = require.resolve(`../api/_lib/xpay/${route}`);
  require.cache[modulePath] = {
    id: modulePath,
    filename: modulePath,
    loaded: true,
    exports: async (req, res) => res.status(200).json({ route, method: req.method })
  };
}

const endpoint = require('../api/xpay/[action]');
function responseRecorder() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

async function call(action, method = 'POST') {
  const res = responseRecorder();
  await endpoint({ method, query: { action } }, res);
  return res;
}

(async () => {
  for (const route of routes) {
    const result = await call(route, route === 'checkout-status' ? 'GET' : 'POST');
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.body.route, route);
    assert.strictEqual(result.body.method, route === 'checkout-status' ? 'GET' : 'POST');
  }

  const unknown = await call('not-a-real-route');
  assert.strictEqual(unknown.statusCode, 404);
  assert.deepStrictEqual(unknown.body, { error: 'XPay endpoint not found.' });
  console.log('XPay router tests passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
