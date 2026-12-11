import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const parserPath = path.resolve(__dirname, '../supabase/functions/email-bank-sync/parser.ts');

// Transpile and load the exact live Edge Function parser.ts in Node
const source = fs.readFileSync(parserPath, 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
});

const require = createRequire(import.meta.url);
const mod = { exports: {} };
const fn = new Function('exports', 'require', 'module', outputText);
fn(mod.exports, require, mod);
const { parseEmailBody } = mod.exports;

const TEST_CASES = [
  {
    name: 'PalmPay — Incoming Receive Transfer (with "available balance is now")',
    bank: 'Palmpay',
    msgId: 'palmpay-in-1',
    body: `Subject: Receive Transfer - davidomoniyi33@gmail.com
You have successfully received a transfer of NGN 2,500.00. Your available balance is now: NGN 3,940.48
Transaction Details:
Sender:
Akintunde Ebenezer Omoniyi
OPay | 802****434
Received Amount: NGN 2,500.00
Date/Time: 02:45 PM, 10 Dec, 2026
Credit To: Balance
Transaction ID: 603f929l7c04
Remark: Transfer from Akintunde Ebenezer Omoniyi`,
    expected: {
      type: 'income',
      amount: 2500,
      balanceAfter: 3940.48,
      reference: '603f929l7c04',
      descriptionIncludes: 'Akintunde Ebenezer Omoniyi',
    },
  },
  {
    name: 'PalmPay — Outgoing Transfer Sent',
    bank: 'Palmpay',
    msgId: 'palmpay-out-1',
    body: `Dear ERIMIPO OMONIYI,
Your transfer of NGN 500.00 has been successfully sent, kindly note that the actual crediting time depends on the receiving bank.
Transaction Details:
Transfer Amount:
NGN 500.00
Recipient Name:
OBA LEMUEL OMONIYI
Recipient Account No:
9132957881
Recipient Bank:
Moniepoint
Transaction ID:
033f38brf703
Completion Time:
2026-12-07 11:10:37`,
    expected: {
      type: 'expense',
      amount: 500,
      balanceAfter: null,
      reference: '033f38brf703',
      descriptionIncludes: 'OBA LEMUEL OMONIYI',
    },
  },
  {
    name: 'FCMB — Debit Alert',
    bank: 'FCMB (First City Monument Bank)',
    msgId: 'fcmb-dr-1',
    body: `Subject: FCMB Transaction Alert
Dear Customer,
Your account has been debited.
Amount: 1,000.00 (NGN)
Available Balance: 9,349.81 (NGN)
Narration: POS Purchase Shoprite Ikeja
Reference: FCMB99887766`,
    expected: {
      type: 'expense',
      amount: 1000,
      balanceAfter: 9349.81,
      reference: 'FCMB99887766',
      descriptionIncludes: 'POS Purchase Shoprite Ikeja',
    },
  },
  {
    name: 'FCMB — Credit Alert',
    bank: 'FCMB (First City Monument Bank)',
    msgId: 'fcmb-cr-1',
    body: `Subject: FCMB Transaction Alert
Transaction Type: Credit
Amount: 25,500.00 (NGN)
Available Balance: 34,849.81 (NGN)
Narration: NIP Transfer from Adaobi Stores
Reference: FCMB11223344`,
    expected: {
      type: 'income',
      amount: 25500,
      balanceAfter: 34849.81,
      reference: 'FCMB11223344',
      descriptionIncludes: 'Adaobi Stores',
    },
  },
  {
    name: 'First Bank (FirstAlert) — Credit CR',
    bank: 'First Bank of Nigeria',
    msgId: 'fbn-cr-1',
    body: `FirstAlert Transaction Notification
Amount  30,000.00 CR
Narration: CPWInward: 100004260517135717160126116469 /MAYOKUN V
Cleared Balance  NGN57,744.27 CR`,
    expected: {
      type: 'income',
      amount: 30000,
      balanceAfter: 57744.27,
      reference: '100004260517135717160126116469',
      descriptionIncludes: 'CPWInward',
    },
  },
  {
    name: 'First Bank (FirstAlert) — Debit DR',
    bank: 'First Bank of Nigeria',
    msgId: 'fbn-dr-1',
    body: `FirstAlert Transaction Notification
Amount  4,200.00 DR
Narration: NIPOutward: 100004260517999999999999999999 /BOLAJI
Cleared Balance  NGN53,544.27 CR`,
    expected: {
      type: 'expense',
      amount: 4200,
      balanceAfter: 53544.27,
      descriptionIncludes: 'NIPOutward',
    },
  },
  {
    name: 'GTBank (GeNS) — Credit Notification',
    bank: 'Guaranty Trust Bank (GTB)',
    msgId: 'gtb-cr-1',
    body: `Subject: GeNS Credit Alert
Dear Customer,
Your account has been credited with NGN 15,000.00
Remarks: Invoice 0042 settlement
Available Balance: NGN 120,500.00
Reference: GTB20261210001`,
    expected: {
      type: 'income',
      amount: 15000,
      balanceAfter: 120500,
      reference: 'GTB20261210001',
      descriptionIncludes: 'Invoice 0042 settlement',
    },
  },
  {
    name: 'Access Bank — Debit Alert',
    bank: 'Access Bank',
    msgId: 'access-dr-1',
    body: `Subject: Debit Alert Notification
Amount: NGN 45,000.00
Description: Transfer to Supplier Logistics Ltd
Available Balance: NGN 210,000.00
Reference: ACC77889900`,
    expected: {
      type: 'expense',
      amount: 45000,
      balanceAfter: 210000,
      reference: 'ACC77889900',
      descriptionIncludes: 'Supplier Logistics Ltd',
    },
  },
  {
    name: 'Zenith Bank — Credit Alert',
    bank: 'Zenith Bank',
    msgId: 'zenith-cr-1',
    body: `Subject: Zenith Bank Credit Alert
Amount: NGN 8,500.00
Narration: Payment from Customer Chinedu
Current Balance: NGN 64,200.50
Reference: ZNB44556677`,
    expected: {
      type: 'income',
      amount: 8500,
      balanceAfter: 64200.5,
      reference: 'ZNB44556677',
      descriptionIncludes: 'Chinedu',
    },
  },
  {
    name: 'UBA — Debit Notification',
    bank: 'United Bank for Africa (UBA)',
    msgId: 'uba-dr-1',
    body: `Subject: UBA Debit Notification
Your account has been debited.
Amount: NGN 12,000.00
Narration: Diesel purchase for generator
Available Balance: NGN 85,000.00
Reference: UBA33445566`,
    expected: {
      type: 'expense',
      amount: 12000,
      balanceAfter: 85000,
      reference: 'UBA33445566',
      descriptionIncludes: 'Diesel purchase',
    },
  },
  {
    name: 'Kuda Bank — Incoming Transfer',
    bank: 'Kuda Bank',
    msgId: 'kuda-cr-1',
    body: `Subject: You just received ₦10,000.00
Hi there,
You just received ₦10,000.00 from Tunde Bakare.
Available Balance: ₦35,000.00
Reference: KUDA88776655`,
    expected: {
      type: 'income',
      amount: 10000,
      balanceAfter: 35000,
      reference: 'KUDA88776655',
    },
  },
  {
    name: 'Kuda Bank — Outgoing Transfer',
    bank: 'Kuda Bank',
    msgId: 'kuda-dr-1',
    body: `Subject: You just sent ₦6,500.00
You just sent ₦6,500.00 to Ikeja Electric.
Available Balance: ₦28,500.00
Reference: KUDA88776699`,
    expected: {
      type: 'expense',
      amount: 6500,
      balanceAfter: 28500,
      reference: 'KUDA88776699',
    },
  },
  {
    name: 'OPay — Incoming Credit',
    bank: 'Opay',
    msgId: 'opay-cr-1',
    body: `Subject: Credit Alert
You have received NGN 4,000.00 from Musa Ibrahim.
Available Balance: NGN 18,200.00
Transaction ID: OPY123456789`,
    expected: {
      type: 'income',
      amount: 4000,
      balanceAfter: 18200,
      reference: 'OPY123456789',
    },
  },
  {
    name: 'Moniepoint — Business Credit Alert',
    bank: 'Moniepoint',
    msgId: 'moniepoint-cr-1',
    body: `Subject: Credit Alert
Amount: NGN 50,000.00
Sender Name: Kemi Adeyemi
Narration: Bulk order payment
Available Balance: NGN 150,000.00
Reference: MNP90909090`,
    expected: {
      type: 'income',
      amount: 50000,
      balanceAfter: 150000,
      reference: 'MNP90909090',
      descriptionIncludes: 'Bulk order payment',
    },
  },
  {
    name: 'Sterling / Wema / Fidelity / Stanbic / Polaris / Union / Ecobank — Generic Nigerian Bank Debit',
    bank: 'Wema Bank',
    msgId: 'wema-dr-1',
    body: `Subject: Debit Alert
Transaction Amount: NGN 7,250.00
Description: Internet subscription renewal
Ledger Balance: NGN 41,100.00
Transaction ID: WEM55443322`,
    expected: {
      type: 'expense',
      amount: 7250,
      balanceAfter: 41100,
      reference: 'WEM55443322',
      descriptionIncludes: 'Internet subscription renewal',
    },
  },
  {
    name: 'Negative Test — Non-transaction OTP / Marketing Email must return null',
    bank: 'Palmpay',
    msgId: 'otp-ignore-1',
    body: `Subject: Your PalmPay Verification Code
Dear Customer,
Your one-time verification code is 482910. Do not share this code with anyone.`,
    expectedNull: true,
  },
];

let passed = 0;
let failed = 0;

for (const tc of TEST_CASES) {
  try {
    const result = parseEmailBody(tc.body, tc.bank, tc.msgId, String(Date.now()));
    if (tc.expectedNull) {
      assert.equal(result, null, 'Expected null for non-transaction email');
    } else {
      assert.ok(result, 'Expected parsed object, got null');
      assert.equal(result.type, tc.expected.type, `type mismatch: got ${result.type}`);
      assert.equal(result.amount, tc.expected.amount, `amount mismatch: got ${result.amount}`);
      if ('balanceAfter' in tc.expected) {
        assert.equal(result.balanceAfter, tc.expected.balanceAfter, `balanceAfter mismatch: got ${result.balanceAfter}`);
      }
      if (tc.expected.reference) {
        assert.equal(result.reference, tc.expected.reference, `reference mismatch: got ${result.reference}`);
      }
      if (tc.expected.descriptionIncludes) {
        assert.ok(
          result.description.includes(tc.expected.descriptionIncludes),
          `description "${result.description}" did not include "${tc.expected.descriptionIncludes}"`
        );
      }
    }
    console.log(`PASS: ${tc.name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${tc.name}\n  ${err.message}`);
    failed++;
  }
}

console.log(`\nEmail parser regression results: ${passed} passed, ${failed} failed (out of ${TEST_CASES.length})`);
if (failed > 0) process.exit(1);
