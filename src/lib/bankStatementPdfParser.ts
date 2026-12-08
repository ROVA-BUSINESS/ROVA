import { autoDetectMapping, mapAndValidateRows, parseCSVText } from './statementParser';

export interface ExtractedStatementRow {
  rowIndex: number;
  txDate: string; // YYYY-MM-DD
  description: string;
  reference: string;
  debit: number;
  credit: number;
  direction: 'in' | 'out';
  amount: number;
  runningBalance: number | null;
  counterparty: string;
  rawLine: string;
}

export interface ParsedStatementResult {
  bankName: string;
  accountHolderName: string;
  accountNumber: string;
  statementPeriod: string;
  pageCount: number;
  rows: ExtractedStatementRow[];
  skippedOpeningBalanceCount: number;
}

export class StatementPasswordError extends Error {
  code: 'PASSWORD_REQUIRED' | 'INCORRECT_PASSWORD';
  constructor(code: 'PASSWORD_REQUIRED' | 'INCORRECT_PASSWORD', message: string) {
    super(message);
    this.code = code;
  }
}

const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

const MONTH_MAP: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
};

function parseAnyDateToIso(raw: string, preferMDY = false): string {
  const s = String(raw || '').trim();
  if (!s) return '';

  // YYYY-MM-DD or YYYY/MM/DD
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  }

  // DD-MMM-YYYY or DD MMM YYYY (e.g. 08-Dec-2026)
  const monNamed = s.match(/^(\d{1,2})[-\s]([A-Za-z]{3})[-\s](\d{2,4})/);
  if (monNamed) {
    const m = MONTH_MAP[monNamed[2].toLowerCase()];
    if (m) {
      const y = monNamed[3].length === 2 ? `20${monNamed[3]}` : monNamed[3];
      return `${y}-${m}-${monNamed[1].padStart(2, '0')}`;
    }
  }

  // MM/DD/YYYY or DD/MM/YYYY
  const slash = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (slash) {
    const a = Number(slash[1]);
    const b = Number(slash[2]);
    const y = slash[3].length === 2 ? `20${slash[3]}` : slash[3];
    let month = a;
    let day = b;
    if (a > 12) {
      day = a;
      month = b;
    } else if (b > 12) {
      month = a;
      day = b;
    } else if (!preferMDY) {
      day = a;
      month = b;
    }
    return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  return '';
}

function parseAmountNum(raw: string): number {
  const cleaned = String(raw || '')
    .replace(/[₦,NGN\s]/gi, '')
    .replace(/^\+/, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function extractCounterpartyFromDetail(description: string): string {
  const clean = String(description || '').replace(/\s+/g, ' ').trim();
  if (!clean) return 'Unknown';

  // PalmPay / OPay / Nigerian bank patterns:
  // "Received from BOLAJI OMOTAYO OMONIYI", "Send to POS Transfer- SANI JAMILU", "Send to VOLTZY TRADING LIMITED - Agbado"
  const prefixMatch = clean.match(
    /^(?:received from|send to|transfer from|transfer to|trf from|trf to|nip\s+(?:cr|dr)\s*(?:from|to)?|payment (?:from|to))\s+(?:pos transfer[-\s]+|trf[-\s]+)?(.+)$/i
  );
  if (prefixMatch && prefixMatch[1]) {
    return prefixMatch[1].replace(/[-–—\s]+$/, '').trim();
  }

  // Known recurring service/wallet descriptions keep their clean label
  if (/^buy data bundle/i.test(clean)) return 'Buy Data Bundle';
  if (/^top up airtime/i.test(clean)) return 'Top Up Airtime';
  if (/^card payment[-\s]?pos/i.test(clean)) return 'Card Payment - POS';
  if (/^card payment[-\s]?web/i.test(clean)) return 'Card Payment - WEB';
  if (/^card payment[-\s]?atm/i.test(clean)) return 'Card Payment - ATM';
  if (/^cashbox auto save|^cashbox save/i.test(clean)) return 'CashBox Save (Internal Wallet)';
  if (/^cashbox withdraw/i.test(clean)) return 'CashBox Withdraw (Internal Wallet)';
  if (/^cashbox interest|^trial cash interest|^spend & save interest/i.test(clean)) return 'Savings / Wallet Interest';
  if (/^spend & save deposit/i.test(clean)) return 'Spend & Save Deposit (Internal Wallet)';
  if (/^spend & save withdraw/i.test(clean)) return 'Spend & Save Withdraw (Internal Wallet)';
  if (/^disbursement[-\s]*(installment|cash)?\s*loan/i.test(clean)) return 'Loan Disbursement';
  if (/^(repayment|auto deduct)[-\s]*(installment|cash)?\s*loan/i.test(clean)) return 'Loan Repayment';
  if (/^stamp duty|^electronic money transfer levy|^ussd charge/i.test(clean)) return 'Bank & Statutory Charges';
  if (/^refund\s*-/i.test(clean)) return 'Refund / Reversal';
  if (/^interbank transfer/i.test(clean)) return 'Interbank Transfer';

  // Fallback: first 50 chars cleaned
  return clean.slice(0, 50);
}

function detectBankName(fullHeaderText: string): string {
  const t = fullHeaderText.toLowerCase();
  if (t.includes('palmpay')) return 'PalmPay';
  if (t.includes('opay')) return 'OPay';
  if (t.includes('moniepoint')) return 'Moniepoint';
  if (t.includes('kuda')) return 'Kuda Bank';
  if (t.includes('guaranty trust') || t.includes('gtbank') || t.includes('gtco')) return 'GTBank';
  if (t.includes('access bank')) return 'Access Bank';
  if (t.includes('zenith bank')) return 'Zenith Bank';
  if (t.includes('united bank for africa') || /\buba\b/.test(t)) return 'UBA';
  if (t.includes('first bank')) return 'First Bank';
  if (t.includes('fidelity bank')) return 'Fidelity Bank';
  if (t.includes('sterling bank')) return 'Sterling Bank';
  if (t.includes('fcmb') || t.includes('first city monument')) return 'FCMB';
  if (t.includes('wema bank') || t.includes('alat')) return 'Wema Bank';
  if (t.includes('stanbic')) return 'Stanbic IBTC';
  return 'Bank Statement';
}

function isOpeningOrSummaryLine(text: string): boolean {
  return /\b(opening balance|balance brought forward|b\/f|closing balance|total money in|total money out|brought forward|carried forward)\b/i.test(
    text
  );
}

/**
 * Reconstructs visual text lines from pdfjs text items grouped by Y coordinate.
 */
function groupPdfItemsIntoLines(items: any[]): string[] {
  const positioned = items
    .filter((it) => it && typeof it.str === 'string' && it.str.trim().length > 0 && Array.isArray(it.transform))
    .map((it) => ({
      text: it.str.trim(),
      x: Number(it.transform[4]) || 0,
      y: Number(it.transform[5]) || 0,
    }));

  // Sort top-to-bottom (higher Y first in PDF coordinates), then left-to-right
  positioned.sort((a, b) => {
    if (Math.abs(a.y - b.y) > 4.5) return b.y - a.y;
    return a.x - b.x;
  });

  const lines: { y: number; parts: { x: number; text: string }[] }[] = [];
  for (const item of positioned) {
    const existing = lines.find((l) => Math.abs(l.y - item.y) <= 4.5);
    if (existing) {
      existing.parts.push({ x: item.x, text: item.text });
    } else {
      lines.push({ y: item.y, parts: [{ x: item.x, text: item.text }] });
    }
  }

  return lines.map((l) =>
    l.parts
      .sort((a, b) => a.x - b.x)
      .map((p) => p.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/**
 * Parses a digital PDF bank statement (including password-protected PDFs) using pdfjs-dist.
 * Passwords are used purely in-memory and NEVER persisted.
 */
export async function parsePdfBankStatement(
  file: File,
  password?: string
): Promise<ParsedStatementResult> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('File is too large. Please upload a statement smaller than 20 MB.');
  }

  const pdfjs = await import('pdfjs-dist');
  // Use local bundled worker URL via Vite
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  }

  const arrayBuffer = await file.arrayBuffer();
  let pdfDoc: any;
  try {
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(arrayBuffer),
      password: password || undefined,
    });
    pdfDoc = await loadingTask.promise;
  } catch (err: any) {
    const name = String(err?.name || '');
    const code = Number(err?.code || 0);
    if (name === 'PasswordException' || code === 1 || code === 2) {
      if (code === 2 || password) {
        throw new StatementPasswordError(
          'INCORRECT_PASSWORD',
          'Incorrect PDF password. Please check the password (often your phone number, account number, or DOB) and try again.'
        );
      }
      throw new StatementPasswordError(
        'PASSWORD_REQUIRED',
        'This bank statement PDF is password-protected. Enter the document password to unlock it.'
      );
    }
    throw new Error(err?.message || 'Unable to read PDF file. Make sure it is a valid bank statement PDF.');
  }

  const pageCount = pdfDoc.numPages || 0;
  const allLines: string[] = [];
  let page1Text = '';

  for (let p = 1; p <= pageCount; p++) {
    const page = await pdfDoc.getPage(p);
    const content = await page.getTextContent();
    const lines = groupPdfItemsIntoLines(content.items || []);
    if (p === 1) page1Text = lines.join('\n');
    allLines.push(...lines);
  }

  const bankName = detectBankName(page1Text);
  const preferMDY = bankName === 'PalmPay'; // PalmPay uses MM/DD/YYYY (e.g. 12/08/2026)

  const nameMatch = page1Text.match(/\bName\s+([A-Z][A-Za-z\s.'-]{2,60})/i);
  const accMatch = page1Text.match(/\bAccount\s*(?:Number|No\.?)\s*[:#]?\s*([0-9\s-]{8,16})/i);
  const periodMatch = page1Text.match(
    /\bStatement\s*Period\s*[:]?\s*([0-9A-Za-z/\-]+\s*(?:to|-)\s*[0-9A-Za-z/\-]+)/i
  );

  const accountHolderName = nameMatch ? nameMatch[1].replace(/\bPhone\b.*$/i, '').trim() : '';
  const accountNumber = accMatch ? accMatch[1].replace(/\s+/g, '') : '';
  const statementPeriod = periodMatch ? periodMatch[1].trim() : '';

  // Regex for a line starting with a transaction date
  const DATE_START_RE =
    /^(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?)?|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-\s][A-Za-z]{3}[-\s]\d{2,4})\s+(.+)$/i;

  // Group wrapped continuation lines onto the previous dated transaction line
  const mergedBlocks: { dateRaw: string; rest: string }[] = [];
  let skippedOpeningBalanceCount = 0;

  for (const rawLine of allLines) {
    const line = rawLine.trim();
    if (!line) continue;
    // Skip page headers / footers / legal boilerplate
    if (
      /^(transaction date|date\s+narration|account statement|digital finance|https?:\/\/|support@|page \d+|\d+$|the contents of this statement|please reach us)/i.test(
        line
      )
    ) {
      continue;
    }

    if (isOpeningOrSummaryLine(line)) {
      skippedOpeningBalanceCount++;
      continue;
    }

    const m = line.match(DATE_START_RE);
    if (m) {
      mergedBlocks.push({ dateRaw: m[1], rest: m[2] });
    } else if (mergedBlocks.length > 0 && line.length < 140) {
      // Continuation of wrapped description or wrapped transaction ID on next line
      mergedBlocks[mergedBlocks.length - 1].rest += ` ${line}`;
    }
  }

  const rows: ExtractedStatementRow[] = [];
  let rowIndex = 0;

  for (const block of mergedBlocks) {
    const txDate = parseAnyDateToIso(block.dateRaw, preferMDY);
    if (!txDate) continue;

    const rest = block.rest.replace(/\s+/g, ' ').trim();

    // Case 1: Signed amount format (PalmPay / OPay / Kuda: "+500.00" or "-990.00" followed by Transaction ID)
    const signedMatch = rest.match(/^(.*?)\s+([+-]\s*[\d,]+\.\d{2})(?:\s+([A-Za-z0-9_\-\s]{6,40}))?$/);
    if (signedMatch) {
      const desc = signedMatch[1].trim();
      const rawAmt = signedMatch[2].replace(/\s+/g, '');
      const amount = Math.abs(parseAmountNum(rawAmt));
      if (amount <= 0) continue;
      const isCredit = rawAmt.startsWith('+');
      const ref = (signedMatch[3] || '').replace(/\s+/g, '').trim();

      rows.push({
        rowIndex: rowIndex++,
        txDate,
        description: desc || 'Bank Transaction',
        reference: ref,
        debit: isCredit ? 0 : amount,
        credit: isCredit ? amount : 0,
        direction: isCredit ? 'in' : 'out',
        amount,
        runningBalance: null,
        counterparty: extractCounterpartyFromDetail(desc),
        rawLine: `${block.dateRaw} ${rest}`,
      });
      continue;
    }

    // Case 2: Standard commercial bank row (Description ... Debit/Credit ... Balance)
    const moneyTokens = Array.from(rest.matchAll(/(?:₦\s*)?[\d,]+\.\d{2}/g));
    if (moneyTokens.length > 0) {
      const firstTokenIdx = moneyTokens[0].index ?? rest.length;
      const desc = rest.slice(0, firstTokenIdx).trim() || 'Bank Transaction';
      const nums = moneyTokens.map((m) => parseAmountNum(m[0]));

      let amount = nums[0] || 0;
      let runningBalance: number | null = null;
      if (nums.length >= 2) {
        runningBalance = nums[nums.length - 1];
        // Pick first non-zero transaction amount before balance
        const txNum = nums.slice(0, -1).find((n) => n > 0);
        if (txNum) amount = txNum;
      }
      if (amount <= 0) continue;

      const isCredit = /\b(cr|credit|received from|deposit|inflow|interbank transfer|refund|disbursement|interest)\b/i.test(
        rest
      );

      // Try extracting a reference token from description
      const refMatch = rest.match(/\b([A-Z0-9]{10,28})\b/);
      rows.push({
        rowIndex: rowIndex++,
        txDate,
        description: desc,
        reference: refMatch ? refMatch[1] : '',
        debit: isCredit ? 0 : amount,
        credit: isCredit ? amount : 0,
        direction: isCredit ? 'in' : 'out',
        amount,
        runningBalance,
        counterparty: extractCounterpartyFromDetail(desc),
        rawLine: `${block.dateRaw} ${rest}`,
      });
    }
  }

  return {
    bankName,
    accountHolderName,
    accountNumber,
    statementPeriod,
    pageCount,
    rows,
    skippedOpeningBalanceCount,
  };
}

/**
 * Parses a CSV bank statement (including PalmPay / OPay / commercial bank CSV exports)
 * into the same unified ExtractedStatementRow format.
 */
export async function parseCsvBankStatement(file: File): Promise<ParsedStatementResult> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('File is too large. Please upload a CSV smaller than 20 MB.');
  }

  const text = await file.text();
  const { headers, data } = parseCSVText(text);
  if (headers.length === 0 || data.length === 0) {
    throw new Error('CSV appears to be empty or has no readable rows.');
  }

  const mapping = autoDetectMapping(headers);
  const parsed = mapAndValidateRows(data, mapping, []);

  let skippedOpeningBalanceCount = 0;
  const rows: ExtractedStatementRow[] = [];

  parsed.forEach((r, idx) => {
    if (isOpeningOrSummaryLine(r.description)) {
      skippedOpeningBalanceCount++;
      return;
    }
    const amt = Math.abs(Number(r.amount) || 0);
    if (amt <= 0) return;
    const isCredit = r.type === 'credit';
    rows.push({
      rowIndex: idx,
      txDate: r.date || new Date().toISOString().slice(0, 10),
      description: r.description || 'Bank Statement Transaction',
      reference: r.reference || '',
      debit: isCredit ? 0 : amt,
      credit: isCredit ? amt : 0,
      direction: isCredit ? 'in' : 'out',
      amount: amt,
      runningBalance: null,
      counterparty: r.counterpartyName || extractCounterpartyFromDetail(r.description),
      rawLine: JSON.stringify(data[idx] || {}),
    });
  });

  return {
    bankName: detectBankName(file.name + ' ' + headers.join(' ')),
    accountHolderName: '',
    accountNumber: '',
    statementPeriod: '',
    pageCount: 1,
    rows,
    skippedOpeningBalanceCount,
  };
}
