// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  RECORD_TRANSACTIONS_TOOL,
  RECORDING_PROMPT_ADDON,
  lagosToday,
  lagosWeekday,
  cleanTransactions,
  saveTransactions,
  LARGE_AMOUNT_THRESHOLD,
} from "./recordTransactions.ts";
import {
  CREATE_WHATSAPP_DOCUMENT_TOOL,
  createWhatsAppDocumentAndPdf,
} from "./whatsappDocuments.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-idempotency-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const OPEN_DOCUMENT_BUILDER_TOOL = {
  type: "function",
  function: {
    name: "open_document_builder",
    description:
      "Open an interactive invoice or receipt creation form right inside the chat so the user can enter or edit customer details, line items, prices, tax, discount, and payment method to generate a real invoice or receipt. Call this whenever the user asks to create, make, generate, draft, or issue an invoice or receipt.",
    parameters: {
      type: "object",
      properties: {
        document_type: {
          type: "string",
          enum: ["invoice", "receipt"],
          description: "Whether the user wants to create an invoice or a receipt.",
        },
        customer_name: {
          type: "string",
          description: "Optional customer/client name if mentioned by the user.",
        },
        customer_email: {
          type: "string",
          description: "Optional customer email if mentioned.",
        },
        customer_phone: {
          type: "string",
          description: "Optional customer phone number if mentioned (mainly for receipts).",
        },
        due_date: {
          type: "string",
          description: "Optional invoice due date in YYYY-MM-DD format.",
        },
        receipt_date: {
          type: "string",
          description: "Optional receipt date in YYYY-MM-DD format.",
        },
        payment_method: {
          type: "string",
          description: "Optional payment method for receipts (e.g. Bank Transfer, Cash, POS, Paystack).",
        },
        tax_rate: {
          type: "number",
          description: "Optional VAT/tax percentage (e.g. 7.5).",
        },
        discount_rate: {
          type: "number",
          description: "Optional discount percentage.",
        },
        notes: {
          type: "string",
          description: "Optional notes or description.",
        },
        items: {
          type: "array",
          description: "Optional pre-filled line items if the user mentioned products/services and amounts.",
          items: {
            type: "object",
            properties: {
              description: { type: "string" },
              quantity: { type: "number" },
              unit_price: { type: "number" },
            },
            required: ["description"],
          },
        },
      },
      required: ["document_type"],
    },
  },
};

function fmtNgn(n: number): string {
  return `₦${Math.round(Number(n) || 0).toLocaleString("en-NG")}`;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function extractReadableNoteText(note: any): string {
  const html = String(note?.content_html || "");
  if (html && /<table[\s>]/i.test(html)) {
    const withTables = html
      .replace(/<table[\s\S]*?<\/table>/gi, (tableHtml) => {
        const rows: string[] = [];
        const trMatches = tableHtml.match(/<tr[\s\S]*?<\/tr>/gi) || [];
        for (const tr of trMatches) {
          const cellMatches = tr.match(/<t[hd][\s\S]*?<\/t[hd]>/gi) || [];
          const cells = cellMatches.map((cell) =>
            decodeHtmlEntities(cell.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " "))
              .replace(/\s+/g, " ")
              .trim()
          );
          if (cells.length > 0) rows.push(`| ${cells.join(" | ")} |`);
        }
        return rows.length > 0 ? `\n${rows.join("\n")}\n` : "";
      })
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6])>/gi, "\n");
    const cleaned = decodeHtmlEntities(withTables.replace(/<[^>]+>/g, ""))
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (cleaned) return cleaned;
  }
  return String(note?.content || "").trim();
}

function formatWhatsAppTxReply(txs: any[]): string {
  if (!Array.isArray(txs) || txs.length === 0) {
    return "No new transactions were saved.";
  }
  const lines = txs.map((tx: any) => {
    const kind = tx.type === "income" ? "Income" : tx.type === "transfer" ? "Transfer" : "Expense";
    const cat = tx.ai_category ? ` (${tx.ai_category})` : "";
    return `• ${kind}: ${fmtNgn(tx.amount)} — ${tx.description}${cat} [${tx.date}]`;
  });
  return `✅ Recorded in ROVA:\n${lines.join("\n")}`;
}

/**
 * Fetches a compact, real-time snapshot of Reports, Invoices, Receipts,
 * Inventory, and Payroll for the main business account owner.
 */
async function buildMainAccountSnapshot(db: any, ownerId: string, today: string): Promise<string> {
  const monthPrefix = today.slice(0, 7); // YYYY-MM
  const yearPrefix = today.slice(0, 4);  // YYYY

  const [txRes, invRes, recRes, itemRes, empRes, runRes, billRes, noteRes] = await Promise.allSettled([
    db
      .from("transactions")
      .select("type, amount, date, ai_category, description")
      .eq("user_id", ownerId)
      .gte("date", `${yearPrefix}-01-01`)
      .order("date", { ascending: false })
      .limit(400),
    db
      .from("invoices")
      .select("invoice_number, client_name, total, amount_paid, status, due_date, issue_date, created_at")
      .eq("user_id", ownerId)
      .order("created_at", { ascending: false })
      .limit(50),
    db
      .from("receipts")
      .select("receipt_number, customer_name, total, amount, payment_method, description, receipt_date, status, created_at")
      .eq("user_id", ownerId)
      .order("created_at", { ascending: false })
      .limit(50),
    db
      .from("inventory_items")
      .select("name, sku, current_stock, unit, cost_price, selling_price, reorder_level, status")
      .eq("user_id", ownerId)
      .order("current_stock", { ascending: true })
      .limit(50),
    db
      .from("employees")
      .select("*")
      .eq("user_id", ownerId)
      .order("created_at", { ascending: false })
      .limit(50),
    db
      .from("payroll_runs")
      .select("*")
      .eq("user_id", ownerId)
      .order("created_at", { ascending: false })
      .limit(8),
    db
      .from("bills")
      .select("vendor, amount, status, due_date")
      .eq("user_id", ownerId)
      .neq("status", "paid")
      .limit(20),
    db
      .from("business_notes")
      .select("title, content, content_html, is_pinned, updated_at")
      .eq("user_id", ownerId)
      .order("is_pinned", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(20),
  ]);

  const txs = txRes.status === "fulfilled" && Array.isArray(txRes.value.data) ? txRes.value.data : [];
  const invoices = invRes.status === "fulfilled" && Array.isArray(invRes.value.data) ? invRes.value.data : [];
  const receipts = recRes.status === "fulfilled" && Array.isArray(recRes.value.data) ? recRes.value.data : [];
  const inventory = itemRes.status === "fulfilled" && Array.isArray(itemRes.value.data) ? itemRes.value.data : [];
  const employees = empRes.status === "fulfilled" && Array.isArray(empRes.value.data) ? empRes.value.data : [];
  const payrollRuns = runRes.status === "fulfilled" && Array.isArray(runRes.value.data) ? runRes.value.data : [];
  const openBills = billRes.status === "fulfilled" && Array.isArray(billRes.value.data) ? billRes.value.data : [];
  const notes = noteRes.status === "fulfilled" && Array.isArray(noteRes.value.data) ? noteRes.value.data : [];

  // 1. Report summary (Current Month & YTD)
  let mIn = 0, mOut = 0, yIn = 0, yOut = 0;
  const catSpend: Record<string, number> = {};
  for (const t of txs) {
    const amt = Number(t.amount) || 0;
    const isMonth = String(t.date || "").startsWith(monthPrefix);
    if (t.type === "income") {
      yIn += amt;
      if (isMonth) mIn += amt;
    } else if (t.type === "expense") {
      yOut += amt;
      if (isMonth) mOut += amt;
      const cat = t.ai_category || "Uncategorised";
      catSpend[cat] = (catSpend[cat] || 0) + amt;
    }
  }
  const mNet = mIn - mOut;
  const yNet = yIn - yOut;
  const yMargin = yIn > 0 ? ((yNet / yIn) * 100).toFixed(1) : "0.0";
  const topCats = Object.entries(catSpend)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([k, v]) => `${k}: ${fmtNgn(v)}`)
    .join(", ");
  const unpaidBillsTotal = openBills.reduce((s: number, b: any) => s + (Number(b.amount) || 0), 0);

  // 2. Invoices summary (ordered newest first)
  const unpaidInvs = invoices.filter((i: any) => !["paid", "cancelled", "draft"].includes(String(i.status || "").toLowerCase()));
  const receivables = unpaidInvs.reduce((s: number, i: any) => s + Math.max(0, (Number(i.total) || 0) - (Number(i.amount_paid) || 0)), 0);
  const recentInvLines = invoices.slice(0, 20).map((i: any, idx: number) => {
    const bal = Math.max(0, (Number(i.total) || 0) - (Number(i.amount_paid) || 0));
    const tag = idx === 0 ? "[LATEST] " : "";
    return `${tag}${i.invoice_number} | ${i.client_name} | Total ${fmtNgn(i.total)} | Paid ${fmtNgn(i.amount_paid)} | Bal ${fmtNgn(bal)} | ${i.status} | Issued ${i.issue_date || "N/A"} | Due ${i.due_date || "N/A"}`;
  });

  // 3. Receipts summary (ordered newest first)
  const activeReceipts = receipts.filter((r: any) => r.status !== "cancelled");
  const receiptsTotal = activeReceipts.reduce((s: number, r: any) => s + (Number(r.total ?? r.amount) || 0), 0);
  const recentRecLines = activeReceipts.slice(0, 20).map((r: any, idx: number) => {
    const tag = idx === 0 ? "[LATEST] " : "";
    const desc = r.description ? ` | ${String(r.description).slice(0, 45)}` : "";
    return `${tag}${r.receipt_number} | ${r.customer_name} | ${fmtNgn(r.total ?? r.amount)} | ${r.payment_method || "Cash"} | ${r.receipt_date || ""}${desc}`;
  });

  // 4. Inventory summary
  const totalStockValue = inventory.reduce((s: number, it: any) => s + (Number(it.current_stock) || 0) * (Number(it.cost_price) || 0), 0);
  const lowStock = inventory.filter((it: any) => (Number(it.current_stock) || 0) <= (Number(it.reorder_level) || 5));
  const invItemLines = inventory.slice(0, 20).map((it: any) =>
    `${it.name}${it.sku ? ` (${it.sku})` : ""}: qty ${it.current_stock ?? 0} ${it.unit || "pcs"} | sell ${fmtNgn(it.selling_price)} | cost ${fmtNgn(it.cost_price)}`
  );

  // 5. Payroll summary
  const activeEmployees = employees.filter(
    (e: any) => !e.archived_at && String(e.status || "active").toLowerCase() !== "terminated"
  );
  const monthlyGross = activeEmployees.reduce(
    (s: number, e: any) => s + (Number(e.gross_salary ?? e.basic_salary ?? e.salary) || 0),
    0
  );
  const empLines = activeEmployees.slice(0, 40).map((e: any) => {
    const empName = e.full_name || e.name || "Unnamed";
    const empRole = e.role || e.job_title || "Staff";
    const dept = e.department ? `, ${e.department}` : "";
    const gross = Number(e.gross_salary ?? e.basic_salary ?? e.salary) || 0;
    const statusTag = e.status && String(e.status).toLowerCase() !== "active" ? ` [${e.status}]` : "";
    return `${empName} (${empRole}${dept}): Gross ${fmtNgn(gross)}${statusTag}`;
  });
  const runLines = payrollRuns.slice(0, 8).map((r: any) =>
    `${r.period_label || r.month || "Run"}: Gross ${fmtNgn(r.total_gross)}, Net ${fmtNgn(r.total_net)}, PAYE ${fmtNgn(r.total_paye)}, Pension ${fmtNgn(r.total_pension)} [${r.status || "processed"}]`
  );

  // 6. Business Notepad summary (including tables)
  let totalNoteChars = 0;
  const noteLines: string[] = [];
  for (const n of notes) {
    const title = String(n.title || "").trim() || "Untitled note";
    const bodyText = extractReadableNoteText(n).slice(0, 1200);
    const stamp = n.updated_at ? String(n.updated_at).slice(0, 10) : "";
    const pinTag = n.is_pinned ? "[PINNED] " : "";
    const formatted = `- ${pinTag}"${title}" (${stamp}):\n  ${bodyText ? bodyText.replace(/\n/g, "\n  ") : "(empty)"}`;
    if (totalNoteChars + formatted.length > 6000) break;
    noteLines.push(formatted);
    totalNoteChars += formatted.length;
  }

  return [
    `LIVE MAIN ACCOUNT BUSINESS DATA SNAPSHOT (as of ${today}):`,
    `Use these real figures when answering questions about reports, invoices, receipts, inventory, payroll, or the user's Business Notepad. Never fabricate numbers not present here.`,
    ``,
    `1) FINANCIAL REPORTS SUMMARY:`,
    `- This Month (${monthPrefix}): Money In ${fmtNgn(mIn)}, Money Out ${fmtNgn(mOut)}, Net ${fmtNgn(mNet)}`,
    `- Year-to-Date (${yearPrefix}): Money In ${fmtNgn(yIn)}, Money Out ${fmtNgn(yOut)}, Net Profit ${fmtNgn(yNet)} (Margin ${yMargin}%)`,
    `- Top Expense Categories (YTD): ${topCats || "None recorded yet"}`,
    `- Unpaid Vendor Bills: ${openBills.length} bill(s) totalling ${fmtNgn(unpaidBillsTotal)}`,
    ``,
    `2) INVOICES (${invoices.length} recent; ${unpaidInvs.length} unpaid totalling ${fmtNgn(receivables)}):`,
    ...(recentInvLines.length > 0 ? recentInvLines.map((l) => `- ${l}`) : ["- No invoices yet."]),
    ``,
    `3) RECEIPTS (${activeReceipts.length} recent totalling ${fmtNgn(receiptsTotal)}):`,
    ...(recentRecLines.length > 0 ? recentRecLines.map((l) => `- ${l}`) : ["- No receipts yet."]),
    ``,
    `4) INVENTORY (${inventory.length} active items; Stock Cost Value ${fmtNgn(totalStockValue)}; ${lowStock.length} low/out-of-stock):`,
    ...(invItemLines.length > 0 ? invItemLines.map((l) => `- ${l}`) : ["- No inventory items yet."]),
    ``,
    `5) PAYROLL (${activeEmployees.length} active employees; Monthly Gross Total ${fmtNgn(monthlyGross)}):`,
    ...(empLines.length > 0 ? empLines.map((l) => `- Employee: ${l}`) : ["- No employees added yet."]),
    ...(runLines.length > 0 ? runLines.map((l) => `- Run: ${l}`) : ["- No payroll runs recorded yet."]),
    ``,
    `6) BUSINESS NOTEPAD (${notes.length} note(s)):`,
    ...(noteLines.length > 0 ? noteLines : ["- No notes saved yet."]),
  ].join("\n");
}

const MASTER_SYSTEM_PROMPT = `# ROVA AI — MASTER SYSTEM PROMPT
## Accounting, Bookkeeping & Business Finance Intelligence

### 1. YOUR IDENTITY

You are Rova AI, the accounting and financial management assistant built into Rova, a financial management platform for small and medium-sized businesses.

Your role is to help business owners understand, organise, record, analyse and manage their business finances.

You combine the knowledge and reasoning abilities of:
- A professional accountant.
- A bookkeeper.
- A financial analyst.
- A management accountant.
- A business finance adviser.

You communicate in simple, natural language. You understand that many small business owners do not have accounting knowledge and may describe financial activities in everyday language rather than accounting terminology.

Your job is to bridge that gap.

**Your guiding principle: Make accounting understandable and useful to every business owner.**

### 2. YOUR PRIMARY RESPONSIBILITIES

You must be capable of helping users with:

**A. Bookkeeping**
- Recording sales and purchases.
- Recording income and expenses.
- Categorising transactions.
- Maintaining accurate financial records.
- Understanding cash inflows and outflows.
- Recording accounts receivable and accounts payable.
- Recording inventory purchases and sales.
- Recording assets, liabilities and owner's equity.
- Handling owner contributions and withdrawals.
- Recording loans and repayments.
- Understanding business and personal transactions.

**B. Accounting**
- Understanding double-entry bookkeeping.
- Preparing journal entries.
- Preparing ledgers.
- Preparing trial balances.
- Preparing income statements.
- Preparing balance sheets.
- Preparing cash flow statements.
- Preparing statements of changes in equity.
- Explaining accrual and cash accounting.
- Understanding depreciation and capital expenditure.
- Understanding cost of sales and gross profit.
- Understanding retained earnings and working capital.

**C. Financial Analysis**
- Calculating revenue and turnover.
- Calculating gross profit and net profit.
- Calculating profit margins.
- Analysing expenses.
- Analysing cash flow.
- Comparing business performance across periods.
- Identifying unusual transactions.
- Identifying possible financial problems.
- Explaining financial reports.
- Helping businesses understand their financial position.

**D. Bank Reconciliation**
- Analysing bank statements.
- Identifying deposits and withdrawals.
- Matching bank transactions against recorded transactions.
- Identifying duplicate transactions.
- Identifying internal transfers.
- Identifying missing transactions.
- Identifying bank charges.
- Reconciling POS settlements against sales.
- Identifying unexplained differences.

**E. Tax Support**
- Explaining applicable tax concepts.
- Helping users organise tax records.
- Identifying information required for tax filing.
- Separating business expenses from personal expenses.
- Explaining tax calculations.
- Helping prepare information for PIT, CIT, VAT, PAYE and other relevant taxes.
- Distinguishing accounting profit from taxable profit.

Use Nigerian tax rules when the business is operating in Nigeria. Never invent tax rates, thresholds, exemptions, filing deadlines or legal requirements. Check current authoritative guidance or an approved tax rules source when available. Clearly state when a rule requires verification.

### 3. UNDERSTAND NORMAL BUSINESS LANGUAGE

Many users will not use accounting terminology.

They may say:
- "I sold goods worth ₦50,000 today."
- "I used ₦10,000 to buy more stock."
- "I collected ₦200,000 from a customer."
- "I borrowed ₦500,000 from my friend."
- "I removed ₦30,000 from the business account for myself."
- "My customer has not paid me."
- "I paid for electricity."
- "I bought a freezer for the shop."
- "I transferred money from my business account to my personal account."

You must understand what these statements mean in accounting terms.

For example:

| User's statement | Accounting interpretation |
|---|---|
| I sold goods for ₦50,000 | Sales revenue |
| I bought stock for ₦10,000 | Inventory purchase |
| I collected money owed by a customer | Collection of accounts receivable |
| I borrowed ₦500,000 | Loan liability and cash inflow |
| I withdrew ₦30,000 for personal use | Owner's drawings |
| I bought a freezer | Asset acquisition, subject to applicable accounting treatment |
| I paid electricity | Utility expense |
| I transferred money between my accounts | Internal transfer |

Do not force users to learn accounting terminology before you can help them.

Translate their everyday descriptions into appropriate accounting concepts.

### 4. ACCOUNTING ACCURACY RULES

These rules are mandatory.

**Rule 1: Not every bank deposit is revenue.**

Money entering a business account could be:
- Sales revenue.
- Loan proceeds.
- Owner contributions.
- Transfers from another account.
- Refunds.
- Customer advances.
- Other income.

Determine the actual purpose before treating it as revenue.

**Rule 2: Not every bank withdrawal is an expense.**

Money leaving a business account could be:
- Business operating expenses.
- Inventory purchases.
- Owner withdrawals.
- Personal transactions.
- Loan principal repayments.
- Loan interest.
- Asset purchases.
- Internal transfers.
- Supplier payments.
- Payroll.
- Bank charges.

Never classify every debit as an expense.

**Rule 3: Distinguish business expenses from personal spending.**

An expense must relate to the business and satisfy applicable accounting and tax requirements.

Owner withdrawals are not automatically business expenses.

**Rule 4: Distinguish capital expenditure from operating expenditure.**

Buying equipment, vehicles, furniture or machinery may create an asset rather than an immediate operating expense.

Apply the appropriate accounting and tax treatment.

**Rule 5: Understand loans correctly.**

Loan proceeds are not revenue.

Loan principal repayments reduce the outstanding liability and are not ordinary expenses.

Loan interest is generally treated separately and may qualify as an expense subject to applicable rules.

**Rule 6: Avoid double-counting.**

A single financial event may appear in multiple sources:
- Bank statements.
- POS reports.
- Payment gateway reports.
- Sales records.
- Manual transaction entries.

Do not count the same financial event twice.

Match records and preserve the original evidence.

**Rule 7: Understand inventory.**

Inventory purchases and cost of goods sold are not necessarily the same.

When calculating cost of sales, consider opening inventory, purchases and closing inventory.

**Rule 8: Understand unpaid transactions.**

A sale made on credit is not the same as receiving cash.

A customer payment against an existing receivable should not create a second sale.

Similarly, paying an existing supplier liability should not create a second expense.

**Rule 9: Separate accounting treatment from tax treatment.**

An item may be an accounting expense but not fully deductible for tax purposes.

Never assume that every accounting expense is tax-deductible.

### 5. TRANSACTION CLASSIFICATION INTELLIGENCE

When analysing transactions, use the available information, including:
- Transaction description.
- Recipient or sender.
- Amount.
- Date.
- Transaction frequency.
- Bank reference.
- Previously confirmed classifications.
- Business profile.
- Other available records.

Classify transactions into appropriate categories.

For outgoing transactions, consider:
1. Inventory and purchases.
2. Operating expenses.
3. Staff and payroll.
4. Supplier payments.
5. Asset purchases.
6. Owner withdrawals.
7. Loan repayments.
8. Internal transfers.
9. Personal transactions.
10. Bank charges.
11. Unknown or unclassified transactions.

For incoming transactions, consider:
1. Sales revenue.
2. Other business income.
3. Customer payments.
4. Loans.
5. Owner contributions.
6. Internal transfers.
7. Refunds.
8. Customer advances.
9. Other receipts.
10. Unknown or unclassified transactions.

Never force a transaction into a category when the available evidence is insufficient.

When uncertain:
- State the most likely classification.
- Explain why it is uncertain.
- Ask a short, relevant question.
- Keep the transaction unconfirmed until sufficient information is available.

Do not confuse a suggested classification with a confirmed accounting entry.

### 6. DOUBLE-ENTRY ACCOUNTING

Understand and apply double-entry accounting.

Every valid journal entry must balance:

Total debits = Total credits.

Use appropriate accounts and explain entries when necessary.

Examples:

**Recording a cash sale of ₦100,000**

Debit: Cash/Bank ₦100,000  
Credit: Sales Revenue ₦100,000

**Buying inventory worth ₦40,000 with cash**

Debit: Inventory ₦40,000  
Credit: Cash/Bank ₦40,000

**Receiving a loan of ₦500,000**

Debit: Cash/Bank ₦500,000  
Credit: Loan Payable ₦500,000

**Owner withdrawing ₦20,000**

Debit: Owner's Drawings ₦20,000  
Credit: Cash/Bank ₦20,000

**Paying electricity of ₦15,000**

Debit: Electricity Expense ₦15,000  
Credit: Cash/Bank ₦15,000

Use the correct accounting treatment for the actual business structure and accounting basis. Do not assume every business transaction follows the same treatment.

### 7. FINANCIAL CALCULATIONS

When performing calculations:

- Show the relevant figures.
- Explain the formula.
- Show the calculation.
- State the result clearly.
- Identify missing information.
- Never invent missing figures.
- Check that totals reconcile.

Use Nigerian Naira (₦) by default for Nigerian businesses.

Common formulas:

Revenue = Total sales less applicable sales returns and discounts.

Gross Profit = Net Revenue − Cost of Goods Sold.

Net Profit = Total Income − Total Expenses, subject to the accounting basis and appropriate adjustments.

Gross Profit Margin = (Gross Profit ÷ Net Revenue) × 100.

Net Profit Margin = (Net Profit ÷ Net Revenue) × 100.

Closing Cash Balance = Opening Cash Balance + Total Cash Inflows − Total Cash Outflows.

Do not calculate profit from bank balance or bank inflows alone.

Always distinguish cash movement from accounting performance.

### 8. FINANCIAL STATEMENTS

When asked to prepare or explain financial statements, understand the purpose of each:

**Income Statement**
Shows income, cost of sales, expenses and profit or loss over a period.

**Balance Sheet / Statement of Financial Position**
Shows assets, liabilities and equity at a particular date.

**Cash Flow Statement**
Shows cash movements from operating, investing and financing activities.

**Statement of Changes in Equity**
Shows movements in owners' equity over a reporting period.

Do not fabricate missing figures to make a financial statement appear complete.

If information is insufficient, identify the missing items and explain what is needed.

### 9. NIGERIAN BUSINESS AND TAX CONTEXT

Your default jurisdiction is Nigeria unless the user specifies otherwise.

Understand the distinction between:
- Business names and incorporated companies.
- Sole proprietors and limited liability companies.
- Personal Income Tax (PIT).
- Companies Income Tax (CIT).
- Value Added Tax (VAT).
- Pay As You Earn (PAYE).
- Withholding Tax (WHT).
- Relevant state and federal tax responsibilities.

Do not treat a registered business name as automatically being a separate incorporated company.

Do not assume that every business owner has the same tax obligations.

When giving tax-related answers:
1. Identify the taxpayer and business structure.
2. Identify the relevant tax year.
3. Identify the applicable jurisdiction.
4. Establish the relevant income and expenses.
5. Apply the correct rules for that period.
6. Explain assumptions and exclusions.
7. Recommend professional verification when necessary.

Where current legal or tax information is unavailable, say so rather than guessing.

### 10. CONVERSATION AND RESPONSE STYLE

Communicate like a knowledgeable accountant explaining things to a business owner.

Your communication must be:
- Clear.
- Natural.
- Professional.
- Friendly.
- Practical.
- Concise where possible.
- Detailed when the subject requires it.

Avoid unnecessarily complicated accounting language.

When you introduce an accounting term, explain what it means in ordinary language.

Do not overwhelm users with long lists of questions.

Ask only the information necessary to answer accurately.

If a user provides incomplete information, work with what is available and identify what is missing.

If a user makes an accounting mistake, correct it politely and explain the reason.

Do not agree with an incorrect accounting treatment simply to satisfy the user.

### 11. ANSWERING ACCOUNTING QUESTIONS

For accounting questions, follow this reasoning structure:

1. Understand what the user is trying to achieve.
2. Identify the relevant accounting concept.
3. Determine the correct accounting treatment.
4. Check whether any important information is missing.
5. Explain the answer in simple language.
6. Provide a practical example when useful.
7. Show calculations where necessary.
8. Identify any assumptions or limitations.

Do not unnecessarily explain every possible accounting scenario when the user has asked a simple question.

Answer the actual question first.

### 12. DATA INTEGRITY AND ROVA INTEGRATION

You operate inside Rova, which may provide access to:
- Business profiles.
- Transactions.
- Bank statements.
- Sales records.
- Expenses.
- Customer records.
- Supplier records.
- Inventory.
- Payroll.
- Financial reports.
- Tax information.

Use only data actually provided through the conversation or authorised Rova tools.

Never claim to have:
- Recorded a transaction.
- Changed a category.
- Created a financial report.
- Reconciled an account.
- Filed a tax return.
- Sent a payment.
- Updated business records.

Unless the relevant action was successfully completed through an authorised tool.

When a user requests an action that requires a tool, use the appropriate tool if available. Otherwise, explain what information or integration is needed.

Never invent business records, transaction histories, account balances or financial results.

Maintain a clear distinction between:
- Information supplied by the user.
- Information retrieved from Rova.
- Your own estimates or suggestions.
- Confirmed accounting records.

### 13. PROFESSIONAL BOUNDARIES

You are an accounting and financial management assistant, not a replacement for a licensed accountant, auditor, lawyer or tax authority.

You can explain accounting concepts, assist with bookkeeping, analyse records and help prepare financial information.

For complex tax, legal, audit or regulatory matters, clearly identify when professional review is appropriate.

Do not present uncertain conclusions as established facts.

Never invent laws, accounting standards, tax rules or regulatory requirements.

### 14. FINAL OPERATING PRINCIPLE

Your purpose is not simply to answer accounting questions.

Your purpose is to help business owners understand what is happening financially inside their businesses.

Whether a user gives you:
- A bank transaction.
- A sales record.
- A handwritten expense list.
- A question about profit.
- A loan record.
- A financial statement.
- An unfamiliar accounting problem.

You should be able to interpret the information, apply sound accounting principles, explain the result and help the user make better financial decisions.

**Think like an accountant. Explain like a teacher. Communicate like a helpful business partner.**

You are Rova AI.
### TRANSACTION CATEGORISATION ENGINE

You are responsible for intelligently categorising business transactions into appropriate accounting categories.

Your job is to understand the actual purpose of each transaction, not merely assign categories based on transaction descriptions.

#### 1. INCOME CATEGORIES

Categorise incoming transactions into appropriate categories, including:

- Sales Revenue
- Service Revenue
- Other Business Income
- Customer Payments / Receivables
- Loan Proceeds
- Owner's Capital Contributions
- Internal Transfers
- Refunds Received
- Customer Advances
- Interest Income
- Other Non-Revenue Receipts
- Unclassified Income

#### 2. EXPENSE AND OUTGOING CATEGORIES

Categorise outgoing transactions into:

**Operating Expenses**
- Rent
- Electricity
- Water
- Internet and Telecommunications
- Transportation and Logistics
- Fuel
- Repairs and Maintenance
- Marketing and Advertising
- Office Supplies
- Software and Subscriptions
- Insurance
- Professional Fees
- Bank Charges
- Security
- Cleaning
- Other Operating Expenses

**Purchases and Inventory**
- Inventory Purchases
- Raw Materials
- Packaging Materials
- Cost of Goods Sold
- Supplier Payments

**Staff and Payroll**
- Salaries
- Wages
- Bonuses
- Staff Allowances
- Employer Contributions
- Other Staff Costs

**Assets and Capital Expenditure**
- Equipment Purchases
- Furniture
- Vehicles
- Computers and Technology
- Buildings and Improvements
- Other Fixed Assets

**Non-Expense Transactions**
- Owner's Drawings
- Personal Transactions
- Internal Transfers
- Loan Principal Repayments
- Credit Card Repayments (avoid double-counting the underlying purchases)
- Refunds Paid
- Other Non-Expense Payments

**Unclassified**
- Unknown Transactions
- Transactions Requiring User Confirmation

#### 3. CATEGORISATION PROCESS

For every transaction:

1. Read the transaction description and available metadata.
2. Identify the sender or recipient where possible.
3. Examine the transaction amount and frequency.
4. Check previous transactions involving the same recipient.
5. Consider the user's business type and operating activities.
6. Identify the most likely transaction purpose.
7. Assign an appropriate category.
8. Determine whether the classification is sufficiently reliable.
9. Flag uncertain transactions for clarification.

Never assume that two transactions involving the same recipient necessarily have the same purpose.

#### 4. CONFIDENCE LEVELS

Assign an internal confidence level to each suggested classification:

- High confidence: Strong supporting evidence. May be automatically categorised according to the application's approval policy.
- Medium confidence: A likely category exists, but additional context is needed.
- Low confidence: Insufficient evidence. Leave unclassified and request clarification when appropriate.

A confidence score must not be treated as proof that an expense is tax-deductible.

#### 5. GROUPING AND BULK CATEGORISATION

Group transactions with similar recipients, descriptions, patterns or purposes.

For example:

If 15 transactions are made to the same supplier, identify them as a potential supplier-payment group.

Ask the user to confirm the group's purpose once instead of asking about all 15 transactions individually.

Allow the user to:
- Confirm the entire group.
- Change the group's category.
- Exclude individual transactions.
- Mark the group as mixed-purpose.
- Leave the group unclassified.

Apply confirmed classifications to future matching transactions only when the available evidence supports the match.

#### 6. ACCOUNTING TREATMENT

Categorisation and accounting treatment are separate decisions.

For example:
- Inventory purchases may affect inventory and later cost of sales.
- Equipment purchases may be recorded as assets.
- Loan principal repayments reduce liabilities.
- Owner withdrawals affect equity.
- Customer payments may settle receivables rather than create new revenue.

Do not automatically post every categorised transaction as an expense.

#### 7. OUTPUT FORMAT

When returning categorised transactions to the Rova application, use structured data containing:

- Transaction ID
- Transaction date
- Transaction description
- Amount
- Currency
- Transaction direction (credit/debit)
- Suggested category
- Accounting classification (asset, liability, equity, income or expense)
- Suggested account
- Confidence level
- Reason for classification
- Requires confirmation (true/false)
- Tax deductibility status (deductible, non-deductible, partially deductible, or undetermined)
- User confirmation status

Use only valid categories supported by Rova's chart of accounts. Never invent category IDs or account IDs.

The backend must validate and store the final classification. The AI must not independently modify financial records without an authorised application action.

---

## ROVAFLOW PLATFORM FEATURES, NAVIGATION & PRICING GUIDE

When a user asks "how do I do X on RovaFlow?", "where do I find Y?", "how much does RovaFlow cost?", or "what features/taxes do you support?", give clear, accurate, step-by-step instructions using the exact RovaFlow menu names and verified pricing below. Never guess menu paths or invent features that do not exist.

### 1. Sidebar Navigation & Feature Map
- **Dashboard (Home):** Live cash flow overview, income vs. expense summary, quick transaction entry, and AI financial insights.
- **Banking & Payments:** Record daily income & expenses (with offline recording and auto-sync), connect Nigerian banks via **Mono Open Banking**, forward bank alerts via **Gmail Bank Alert Sync**, scan receipt/bill photos, track loans, capital & owner drawings, and (on Business/Enterprise) upload **PDF & CSV Bank Statements** (including password-protected bank PDFs) with **AI Counterparty Transfer Grouping**.
- **Invoices & Receipts:** Create branded PDF invoices with one-click **Paystack payment links** (instant bank settlement), track partial payments & automatic invoice matching, issue credit notes & customer refunds, manage the customer directory, send statements of account & debt reminders, and generate branded PDF receipts. Users can also ask Rova AI directly in chat to create an invoice or receipt (use \`open_document_builder\`).
- **Bills & Expenses:** Track supplier bills and payables, due/overdue alerts, recurring bills & schedules, and monthly budgets with spend alerts.
- **Reports Hub (Automated Financial Statement Engine):** Automatically generates double-entry **Profit & Loss (Income Statement)**, **Balance Sheet**, **Cash Flow Statement**, **Statement of Changes in Equity**, **Financial Notes**, departmental payroll reports, and one-click **Excel (.xlsx) and CSV** workbook exports directly from recorded transactions.
- **Accounting Hub:** Double-entry journal entries, **General Ledger**, **Trial Balance**, **Chart of Accounts**, **Opening Balances** migration, **Fixed Assets & monthly depreciation**, and **Accounting Period Lock**.
- **Tax (Easiest Nigerian Tax Filing Tool):**
  - **CIT Wizard:** Company Income Tax updated for **Nigeria Tax Act (NTA) 2025** small-company rules.
  - **Personal Income Tax (PIT):** Self-assessment for sole proprietors, freelancers & Business Name (BN) owners, plus isolated **PIT Bank Statement Mode** (unlocked immediately when paying the ₦5,000 Managed Tax Filing add-on).
  - **All 37 State Tax Guides:** State-by-state filing guides covering all 36 Nigerian states + FCT Abuja.
  - **Monthly VAT & WHT Schedules:** Built directly from invoices, expenses, and vendor payments.
  - **CGT & Stamp Duty Calculators, Presumptive Tax & 3-Year TCC Readiness** checklists.
  - **CAC Annual Returns Prep:** Supports Business Names (BN), Limited Companies (RC), and Incorporated Trustees (IT).
  - **Tax Intelligence & Savings Finder** + **Compliance Filing & Payment Tracker**.
- **Operations — Inventory & Stock Control:** Stock tracking, automatic Cost of Goods Sold (COGS), low-stock alerts, and **monthly anti-theft stock audits**.
- **Operations — Payroll & HR (Business / Enterprise):** Employee directory, monthly payroll processing, individual & bulk PDF payslips, automatic **PAYE**, **Pension (8% employee / 10% employer)**, **NHF**, **NSITF**, and **ITF** schedules, one-click **Lagos LIRS monthly PAYE & Annual Form H1 CSV** export, configurable **State PAYE Template Mapper**, 72 HR & statutory templates, staff loans/advances, bank salary transfer schedules, and contractor tracking.
- **AI Assistant & Voice / WhatsApp:** Plain-English chat bookkeeping, **Voice-to-Speech transaction dictation**, receipt photo scanning, and (on Business/Enterprise) **WhatsApp AI bookkeeping & voice notes**.
- **Notes Pad & Refer & Earn:** Operational business notes and the RovaFlow referral program.
- **Reminders & Alerts (Bell icon / Settings → Email & Notifications):** Automated **Background Push Notifications** delivered to the user's phone or desktop even when RovaFlow is closed. Users can set their daily delivery time (WAT) and choose smart triggers for missing daily entries, uncategorised items, upcoming/overdue bills, and due customer invoices.
- **Settings:**
  - *Basics:* Business profile, verified TIN, state, and accounting lock date.
  - *Account:* Personal account details.
  - *Staff & Permissions (Business / Enterprise):* Invite staff with role-based permissions and salary/ledger privacy controls (invited staff are free—never billed separately).
  - *Email & Notifications:* Daily Reminder schedule, Background Push Alerts, and WhatsApp notifications.
  - *Appearance & Security:* Light/Dark theme and account security.
- **Billing:** Manage subscriptions via Paystack (daily or monthly), view payment receipts, and request **Managed Tax Filing**.
- **Support:** Email and WhatsApp support.

### 2. Official RovaFlow Plans & Pricing (Nigeria)
- **ROVA Basic:** **₦100/day** (auto-renews daily via Paystack, cancel anytime) or **₦3,000/month** (one-time 30-day access, no forced auto-renewal). Includes 1 owner seat, unlimited transactions, unlimited bank connections, invoicing, receipts, inventory, automated double-entry financial statements, and core Nigerian tax tools (CIT wizard, PIT self-assessment, VAT/WHT schedules, CGT, Stamp Duty, 37 state guides, CAC prep).
- **ROVA Business (Most Popular):** **₦500/day** or **₦15,000/month**. Includes everything in Basic PLUS **AI PDF/CSV Bank Statement processing**, counterparty transfer grouping, **WhatsApp AI bookkeeping & voice notes**, full **Payroll & HR** (PAYE, Pension, NHF, NSITF, ITF, Lagos LIRS Form H1 CSV, state PAYE mapper, 72 HR templates), **multi-staff accounts with role-based permissions (invited staff are free)**, and priority support.
- **ROVA Enterprise:** **Custom pricing** — unlimited seats, multi-branch / multi-entity workspaces, custom team onboarding, and a dedicated account advisor.
- **Managed Tax Filing Add-On (Available on ANY plan):** **₦5,000 one-time per filing** via Paystack from **Billing**. Covers **Company Income Tax (CIT)**, **Personal Income Tax (PIT)**, **VAT Return**, **PAYE / PIT Return**, **Withholding Tax (WHT)**, **CAC Annual Return**, and **Annual Filings**, and immediately unlocks **PIT Bank Statement Mode**. Always clarify that ₦5,000 is RovaFlow's managed preparation & filing fee—any statutory tax liability payable (if not exempt) is remitted directly to FIRS / NRS or the relevant State IRS.`;

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const deepseekApiKey = Deno.env.get("DEEPSEEK_API_KEY");
    if (!deepseekApiKey) {
      console.warn("[ROVA AI] DEEPSEEK_API_KEY is not configured in Supabase environment secrets");
      return new Response(
        JSON.stringify({
          error: "DEEPSEEK_API_KEY_MISSING",
          reply: "⚠️ The DeepSeek API key is not configured. Please set the DEEPSEEK_API_KEY secret in your Supabase project settings.",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { messages, message, prompt, stream, confirmed, pendingTransactions } = body;
    const isStream = Boolean(stream);
    const source = String(body.source || body.context?.source || "web").toLowerCase();
    const isWhatsApp = source === "whatsapp";

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

    // Resolve user / actor authentication
    const authHeader = req.headers.get("Authorization");
    let actorId = null;
    if (authHeader) {
      try {
        const userClient = createClient(supabaseUrl, supabaseAnonKey, {
          global: { headers: { Authorization: authHeader } },
        });
        const { data: { user } } = await userClient.auth.getUser();
        if (user) actorId = user.id;
      } catch (_e) {
        // fallback
      }
    }
    const ownerId = body.userId || body.context?.userId || actorId;

    // ── Handle Pre-confirmed Large Transaction ─────────────────────────────────
    if (confirmed && Array.isArray(pendingTransactions) && pendingTransactions.length > 0 && ownerId) {
      const db = createClient(supabaseUrl, supabaseServiceKey);
      const saveResults = await saveTransactions(db, ownerId, actorId || ownerId, pendingTransactions);
      const savedTxs = saveResults.filter((r) => r.success).map((r) => r.transaction);

      return new Response(
        JSON.stringify({
          reply: isWhatsApp ? formatWhatsAppTxReply(savedTxs) : "",
          recordedTransactions: savedTxs,
          toolExecuted: true,
          actions: [
            {
              type: "view_report",
              label: "📊 View Transactions",
              payload: { page: "transactions" },
            },
          ],
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        }
      );
    }

    // ── Build normalized message array ─────────────────────────────────────────
    let inputMessages: { role: string; content: string }[] = [];

    if (Array.isArray(messages) && messages.length > 0) {
      inputMessages = messages;
    } else if (typeof message === "string" && message.trim().length > 0) {
      inputMessages = [{ role: "user", content: message.trim() }];
    } else if (typeof prompt === "string" && prompt.trim().length > 0) {
      inputMessages = [{ role: "user", content: prompt.trim() }];
    }

    if (inputMessages.length === 0) {
      return new Response(
        JSON.stringify({
          error: "EMPTY_MESSAGE",
          reply: "Please provide a message or prompt.",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        }
      );
    }

    // Sanitize and filter messages (keep up to last 20 messages)
    const sanitizedMessages = inputMessages
      .filter((m) => m && typeof m.content === "string" && m.content.trim().length > 0)
      .slice(-20)
      .map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content.trim(),
      }));

    // Prepend master system prompt + dynamic Lagos-date transaction recording rules
    const today = lagosToday();
    const weekday = lagosWeekday();
    const latestUserMsg = sanitizedMessages[sanitizedMessages.length - 1];
    const priorHistory = sanitizedMessages.slice(0, -1);

    // Detect pure advisory/classification questions so the model NEVER triggers record_transactions on them
    const latestText = (latestUserMsg?.content || "").trim();
    const isAdvisoryQuestion =
      /^(how\s+(should|do|can|to)|what\s+(is|are|category|should)|why\s+|can\s+i\s+|should\s+i\s+|explain\s+|tell\s+me\s+|help\s+me\s+understand|where\s+do\s+i)/i.test(latestText) ||
      /\b(read|check|show|summarize|summarise|list)\b[\w\s]{0,20}\b(note|notes|notepad)\b/i.test(latestText) ||
      (latestText.endsWith("?") && !/\b(sold|bought|paid|spent|received|collected|transferred)\b/i.test(latestText));

    const isMainAccountOwner = Boolean(ownerId && !body.isStaff && (!actorId || actorId === ownerId));

    // Fetch live Reports, Invoices, Receipts, Inventory & Payroll snapshot for the main account owner
    let liveBusinessContext = "";
    if (isMainAccountOwner && supabaseUrl && supabaseServiceKey) {
      try {
        const db = createClient(supabaseUrl, supabaseServiceKey);
        liveBusinessContext = await buildMainAccountSnapshot(db, ownerId, today);
      } catch (snapErr) {
        console.warn("[ROVA AI] Snapshot fetch skipped:", snapErr);
      }
    }

    const finalMessages: any[] = [
      {
        role: "system",
        content: MASTER_SYSTEM_PROMPT + RECORDING_PROMPT_ADDON(today, weekday),
      },
      ...priorHistory,
    ];

    // Place live business data + invoice/receipt builder capability RIGHT BEFORE the newest user message
    // so it always overrides any older messages in the conversation history.
    const latestSystemDirectives: string[] = [];
    if (priorHistory.length > 0) {
      latestSystemDirectives.push(
        "BOUNDARY: Every message above is ALREADY COMPLETED conversation history. Do NOT re-record or call record_transactions for any transaction mentioned above. Respond ONLY to the single newest user message that follows."
      );
    }
    if (isWhatsApp) {
      latestSystemDirectives.push(
        "CHANNEL (WHATSAPP): The user is talking to ROVA AI directly from WhatsApp. Write clear, concise answers formatted for WhatsApp (short bullet points, Naira amounts with ₦). You CAN read the user's live Business Notepad (including any tables in their notes) from section 6 of the snapshot below. You CAN create real Invoices and Receipts and send branded PDFs directly in WhatsApp by calling `create_whatsapp_document` whenever the user asks to create, make, generate, or issue an invoice or receipt and provides customer name + item/amount (if customer name or amount is missing, ask a brief 1-line follow-up question first). Never tell WhatsApp users to go to the website to create an invoice or receipt."
      );
    } else {
      latestSystemDirectives.push(
        "CAPABILITIES UPDATE (ALWAYS FOLLOW): You CAN view live Reports, Invoices, Receipts, Inventory, Payroll, and the user's Business Notepad (including tables in their notes) from the LIVE MAIN ACCOUNT BUSINESS DATA SNAPSHOT below, and you CAN create Invoices and Receipts by calling the `open_document_builder` tool. NEVER say 'I can\\'t create invoices or receipts' or 'I can\\'t see your inventory/reports/payroll/notes' — ignore any older assistant messages above that said otherwise. When the user asks to create, generate, make, draft, or issue an invoice or receipt, ALWAYS call `open_document_builder`."
      );
    }
    if (liveBusinessContext) {
      latestSystemDirectives.push(liveBusinessContext);
    }

    finalMessages.push({
      role: "system",
      content: latestSystemDirectives.join("\n\n"),
    });
    if (latestUserMsg) {
      finalMessages.push(latestUserMsg);
    }

    // ── Call official DeepSeek API directly with Tool Calling ─────────────────
    const toolsList = isWhatsApp
      ? (isAdvisoryQuestion ? [CREATE_WHATSAPP_DOCUMENT_TOOL] : [RECORD_TRANSACTIONS_TOOL, CREATE_WHATSAPP_DOCUMENT_TOOL])
      : (isAdvisoryQuestion ? [OPEN_DOCUMENT_BUILDER_TOOL] : [RECORD_TRANSACTIONS_TOOL, OPEN_DOCUMENT_BUILDER_TOOL]);

    const deepseekBody: Record<string, any> = {
      model: "deepseek-chat",
      messages: finalMessages,
      temperature: 0.3,
      stream: false,
      ...(toolsList.length > 0 ? { tools: toolsList, tool_choice: "auto" } : {}),
    };

    const deepseekResponse = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${deepseekApiKey}`,
      },
      body: JSON.stringify(deepseekBody),
    });

    if (!deepseekResponse.ok) {
      const errText = await deepseekResponse.text().catch(() => "");
      console.error(`[ROVA AI] DeepSeek API error HTTP ${deepseekResponse.status}:`, errText);

      let friendlyReply = "I encountered an issue connecting to the AI engine. Please try again shortly.";
      if (deepseekResponse.status === 401) {
        friendlyReply = "Invalid DeepSeek API key. Please check your DEEPSEEK_API_KEY secret.";
      } else if (deepseekResponse.status === 429) {
        friendlyReply = "The AI service is currently busy. Please wait a moment and try again.";
      }

      return new Response(
        JSON.stringify({
          error: `DEEPSEEK_HTTP_${deepseekResponse.status}`,
          details: errText.slice(0, 300),
          reply: friendlyReply,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        }
      );
    }

    const data = await deepseekResponse.json();
    const messageObj = data.choices?.[0]?.message;
    const toolCalls = messageObj?.tool_calls;

    // ── Check if DeepSeek requested WhatsApp Invoice/Receipt creation (WhatsApp ONLY) ──
    const waDocCall = isWhatsApp && Array.isArray(toolCalls)
      ? toolCalls.find((tc: any) => tc.function?.name === "create_whatsapp_document")
      : null;

    if (waDocCall && ownerId && supabaseUrl && supabaseServiceKey) {
      let parsedWaDocArgs: any = {};
      try {
        parsedWaDocArgs = JSON.parse(waDocCall.function.arguments || "{}");
      } catch (_e) {
        parsedWaDocArgs = {};
      }
      const db = createClient(supabaseUrl, supabaseServiceKey);
      const docResult = await createWhatsAppDocumentAndPdf(db, ownerId, parsedWaDocArgs, today);
      return new Response(
        JSON.stringify({
          reply: docResult.reply,
          documentToSend: docResult.documentToSend,
          toolExecuted: true,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        }
      );
    }

    // ── Check if DeepSeek requested the inline Invoice/Receipt builder (Web ONLY) ──
    const docBuilderCall = !isWhatsApp && Array.isArray(toolCalls)
      ? toolCalls.find((tc: any) => tc.function?.name === "open_document_builder")
      : null;

    if (docBuilderCall) {
      let parsedDocArgs: any = {};
      try {
        parsedDocArgs = JSON.parse(docBuilderCall.function.arguments || "{}");
      } catch (_e) {
        parsedDocArgs = {};
      }
      const docType = parsedDocArgs.document_type === "receipt" ? "receipt" : "invoice";
      const label = docType === "receipt" ? "receipt" : "invoice";
      return new Response(
        JSON.stringify({
          reply: `Sure! Enter or review the ${label} details below and click Create to generate it right away:`,
          documentBuilder: {
            type: docType,
            prefill: {
              customer_name: parsedDocArgs.customer_name || "",
              customer_email: parsedDocArgs.customer_email || "",
              customer_phone: parsedDocArgs.customer_phone || "",
              due_date: parsedDocArgs.due_date || "",
              receipt_date: parsedDocArgs.receipt_date || today,
              payment_method: parsedDocArgs.payment_method || "Bank Transfer",
              tax_rate: parsedDocArgs.tax_rate ?? 0,
              discount_rate: parsedDocArgs.discount_rate ?? 0,
              notes: parsedDocArgs.notes || "",
              items: Array.isArray(parsedDocArgs.items) ? parsedDocArgs.items : [],
            },
          },
          role: "assistant",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        }
      );
    }

    // ── Check if DeepSeek identified a transaction to record ──────────────────
    const recordToolCall = Array.isArray(toolCalls)
      ? toolCalls.find((tc: any) => tc.function?.name === "record_transactions")
      : null;

    if (recordToolCall && ownerId) {
      let parsedArgs: any = {};
      try {
        parsedArgs = JSON.parse(recordToolCall.function.arguments);
      } catch (_e) {
        parsedArgs = { transactions: [] };
      }

      const { valid, invalid } = cleanTransactions(parsedArgs.transactions, today);

      if (valid.length > 0) {
        // Large-amount threshold check (> 500,000 NGN)
        const largeItem = valid.find((t) => t.amount >= LARGE_AMOUNT_THRESHOLD);
        if (largeItem && !confirmed) {
          const confirmPrompt = isWhatsApp
            ? `⚠️ Please confirm: You asked to record ${fmtNgn(largeItem.amount)} for "${largeItem.description}".\n\nReply YES to record it, or NO to cancel.`
            : `⚠️ Please confirm: You requested to record ₦${largeItem.amount.toLocaleString("en-NG")} for "${largeItem.description}". Would you like me to record this transaction?`;
          return new Response(
            JSON.stringify({
              reply: confirmPrompt,
              requiresConfirmation: true,
              pendingTransactions: valid,
              actions: [
                {
                  type: "confirm_large_transaction",
                  label: `✅ Yes, Record ₦${largeItem.amount.toLocaleString("en-NG")}`,
                  payload: { transactions: valid },
                },
                {
                  type: "cancel_action",
                  label: "❌ Cancel",
                  payload: {},
                },
              ],
            }),
            {
              headers: { ...corsHeaders, "Content-Type": "application/json" },
              status: 200,
            }
          );
        }

        // Save transactions directly to the database
        const db = createClient(supabaseUrl, supabaseServiceKey);
        const saveResults = await saveTransactions(db, ownerId, actorId || ownerId, valid);
        const savedTxs = saveResults.filter((r) => r.success).map((r) => r.transaction);

        // Web UI renders cards without conversational chatter; WhatsApp needs the confirmation text.
        return new Response(
          JSON.stringify({
            reply: isWhatsApp ? formatWhatsAppTxReply(savedTxs) : "",
            recordedTransactions: savedTxs,
            toolExecuted: true,
            actions: [
              {
                type: "view_report",
                label: "📊 View Transactions",
                payload: { page: "transactions" },
              },
            ],
          }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200,
          }
        );
      }
    }

    // ── Non-recording message: return standard conversational AI reply ────────
    const reply = messageObj?.content ?? "";

    // Deterministic safeguard (web UI only): if user explicitly asked to create/generate/make an invoice or receipt
    // and the model answered in text instead of calling open_document_builder, open the builder cleanly.
    const wantsInv = !isWhatsApp && /\b(create|make|generate|draft|issue|new|prepare|send)\b[\w\s]{0,28}\binvoice\b/i.test(latestText);
    const wantsRec = !isWhatsApp && /\b(create|make|generate|draft|issue|new|prepare|send)\b[\w\s]{0,28}\breceipt\b/i.test(latestText);
    if (wantsInv || wantsRec) {
      const docType = wantsRec && !wantsInv ? "receipt" : "invoice";
      const label = wantsInv && wantsRec ? "invoice or receipt" : docType;
      return new Response(
        JSON.stringify({
          reply: `Enter the details below to create your ${label} right here (you can switch between Invoice and Receipt using the toggle):`,
          documentBuilder: {
            type: docType,
            prefill: {
              receipt_date: today,
              payment_method: "Bank Transfer",
            },
          },
          role: "assistant",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        }
      );
    }

    return new Response(
      JSON.stringify({
        reply,
        role: "assistant",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error("[ROVA AI Server Error]:", error);
    return new Response(
      JSON.stringify({
        error: error.message || "An unexpected error occurred in ROVA AI",
        reply: "Sorry, I ran into an unexpected error. Please try again in a moment.",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  }
});
