import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const parserPath = path.resolve(__dirname, '../supabase/functions/selar-email-sync/parser.ts');

const source = fs.readFileSync(parserPath, 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
});

const require = createRequire(import.meta.url);
const mod = { exports: {} };
new Function('exports', 'require', 'module', outputText)(mod.exports, require, mod);
const { parseSelarEmail } = mod.exports;

const CASES = [
  {
    name: 'Basic ₦3,000 purchase',
    subject: 'You made a sale on Selar! - ROVA Basic Monthly',
    body: `Order ID: SLR10001
Product: ROVA Basic Monthly
Customer Name: Adaeze Okafor
Customer Email: adaeze@example.com
Amount Paid: NGN 3,000.00`,
    check: (r) => {
      assert.equal(r.paymentStatus, 'successful');
      assert.equal(r.amountNaira, 3000);
      assert.equal(r.currency, 'NGN');
      assert.equal(r.plan, 'basic_monthly');
      assert.equal(r.buyerEmail, 'adaeze@example.com');
      assert.equal(r.orderRef, 'SLR10001');
      assert.equal(r.validationError, null);
    },
  },
  {
    name: 'Business ₦15,000 purchase',
    subject: 'New Sale on Selar - ROVA Business Monthly',
    body: `Order #SLR10002
Product: ROVA Business Monthly
Buyer Email: chidi@company.ng
Total Paid: ₦15,000.00`,
    check: (r) => {
      assert.equal(r.paymentStatus, 'successful');
      assert.equal(r.amountNaira, 15000);
      assert.equal(r.plan, 'business_monthly');
      assert.equal(r.buyerEmail, 'chidi@company.ng');
      assert.equal(r.validationError, null);
    },
  },
  {
    name: 'Recurring subscription renewal',
    subject: 'Selar Subscription Renewal Successful',
    body: `Order ID: SLR10003
Product: ROVA Business Monthly
Customer Email: chidi@company.ng
Amount Paid: NGN 15,000.00`,
    check: (r) => {
      assert.equal(r.isRenewal, true);
      assert.equal(r.plan, 'business_monthly');
      assert.equal(r.paymentStatus, 'successful');
    },
  },
  {
    name: 'Pending payment',
    subject: 'Selar Order Pending',
    body: `Order ID: SLR10004
Customer Email: pending@example.com
Amount: NGN 3,000.00
Status: Pending`,
    check: (r) => assert.equal(r.paymentStatus, 'pending'),
  },
  {
    name: 'Failed payment',
    subject: 'Selar Payment Failed',
    body: `Order ID: SLR10005
Customer Email: fail@example.com
Amount: NGN 3,000.00`,
    check: (r) => assert.equal(r.paymentStatus, 'failed'),
  },
  {
    name: 'Refund notification',
    subject: 'Selar Order Refunded',
    body: `Order ID: SLR10001
Customer Email: adaeze@example.com
Amount: NGN 3,000.00`,
    check: (r) => assert.equal(r.paymentStatus, 'refunded'),
  },
  {
    name: 'Wrong amount rejected',
    subject: 'You made a sale on Selar',
    body: `Order ID: SLR10006
Customer Email: underpaid@example.com
Amount Paid: NGN 1,500.00`,
    check: (r) => {
      assert.equal(r.plan, null);
      assert.ok(r.validationError.includes('does not match'));
    },
  },
  {
    name: 'Wrong currency (USD) rejected',
    subject: 'You made a sale on Selar',
    body: `Order ID: SLR10007
Customer Email: usd@example.com
Amount Paid: USD 3,000.00`,
    check: (r) => {
      assert.equal(r.currency, 'USD');
      assert.equal(r.plan, null);
      assert.ok(r.validationError.includes('Invalid currency'));
    },
  },
  {
    name: 'Real Selar Email Format — New Sale (with Receipt URL & Customer Information Billable block)',
    subject: 'New Sale: ROVA Basic Monthly',
    body: `Hi Rova flow,
You made a sale 🚀
Payment Date (GMT+1)
December 15th, 2026
Reference Receipt URL
SWVDLUT7TZUUCOSF https://selar.com/receipt/SWVDLUT7TZUUCOSF?receipt=123
Purchase Summary
1x ROVA Basic Monthly ₦3,000
Subtotal ₦3,000
Total ₦3,000
Customer Information
Billable
Rova flow
buyer@rovabusiness.com
+2348000000001`,
    check: (r) => {
      assert.equal(r.orderRef, 'SWVDLUT7TZUUCOSF');
      assert.equal(r.buyerEmail, 'buyer@rovabusiness.com');
      assert.equal(r.buyerName, 'Rova flow');
      assert.equal(r.productName, 'ROVA Basic Monthly');
      assert.equal(r.amountNaira, 3000);
      assert.equal(r.plan, 'basic_monthly');
      assert.equal(r.validationError, null);
    },
  },
  {
    name: 'Non-Selar email ignored',
    subject: 'Your weekly newsletter',
    body: `Here is your weekly digest for NGN 3,000.00`,
    check: (r) => assert.equal(r, null),
  },
];

let passed = 0;
for (const c of CASES) {
  const res = parseSelarEmail(c.body, c.subject, 'msg-1', String(Date.now()));
  c.check(res);
  console.log(`PASS: ${c.name}`);
  passed++;
}
console.log(`\nSelar parser tests: ${passed}/${CASES.length} passed.`);

