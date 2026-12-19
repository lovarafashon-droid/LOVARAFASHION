const assert = require('assert');
const fs = require('fs');

const page = fs.readFileSync(require.resolve('../public/partnership.html'), 'utf8');
const plans = fs.readFileSync(require.resolve('../public/js/partner-plans.js'), 'utf8');
const script = fs.readFileSync(require.resolve('../public/js/partnership.js'), 'utf8');

assert(!page.includes('data-plan="free_trial"'), 'the partnership page has no free trial plan');
assert(!page.includes('activateFreeTrial'), 'the partnership page has no free trial action');
assert(!plans.includes('free_trial'), 'browser plan catalog has no free trial');
assert(!script.includes('trial-status'), 'the browser no longer checks trial eligibility');
assert(!script.includes('free-trial'), 'the browser no longer submits a free trial');

console.log('partner trial removal tests passed');
