// @ts-nocheck
import { PDFDocument, StandardFonts, rgb } from "https://esm.sh/pdf-lib@1.17.1";

export const CREATE_WHATSAPP_DOCUMENT_TOOL = {
  type: "function",
  function: {
    name: "create_whatsapp_document",
    description:
      "WHATSAPP ONLY: Create a real Invoice or Payment Receipt in the user's RovaFlow account and generate a branded PDF to send directly in WhatsApp. Call this ONLY when the user asks to create, generate, make, or issue an invoice or receipt AND has provided at least the customer name and one item/amount. If customer name or amount is missing, ask a short follow-up question first instead of calling this tool.",
    parameters: {
      type: "object",
      properties: {
        document_type: {
          type: "string",
          enum: ["invoice", "receipt"],
          description: "Whether to create an invoice or a payment receipt.",
        },
        customer_name: {
          type: "string",
          description: "Full name or business name of the customer/client.",
        },
        customer_email: {
          type: "string",
          description: "Optional customer email address.",
        },
        customer_phone: {
          type: "string",
          description: "Optional customer phone number.",
        },
        due_date: {
          type: "string",
          description: "Optional invoice due date in YYYY-MM-DD format (defaults to 7 days from today).",
        },
        receipt_date: {
          type: "string",
          description: "Optional receipt date in YYYY-MM-DD format (defaults to today).",
        },
        payment_method: {
          type: "string",
          description: "Payment method for receipts (e.g. Bank Transfer, Cash, POS, Paystack). Defaults to Bank Transfer.",
        },
        tax_rate: {
          type: "number",
          description: "Optional VAT/tax percentage (e.g. 7.5). Defaults to 0.",
        },
        discount_rate: {
          type: "number",
          description: "Optional discount percentage. Defaults to 0.",
        },
        notes: {
          type: "string",
          description: "Optional notes or payment description.",
        },
        items: {
          type: "array",
          description: "Line items for the invoice or receipt. Each item must have description, quantity (>=1), and unit_price (>0).",
          items: {
            type: "object",
            properties: {
              description: { type: "string" },
              quantity: { type: "number" },
              unit_price: { type: "number" },
            },
            required: ["description", "unit_price"],
          },
        },
      },
      required: ["document_type", "customer_name", "items"],
    },
  },
};

function safePdfText(val: unknown): string {
  return String(val ?? "")
    .replace(/₦/g, "NGN ")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function fmtPdfMoney(amount: number): string {
  const n = Number(amount) || 0;
  return `NGN ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtNgnText(amount: number): string {
  const n = Number(amount) || 0;
  return `₦${Math.round(n).toLocaleString("en-NG")}`;
}

function addDaysIso(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) {
    return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  }
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

async function nextInvoiceNumber(db: any, userId: string): Promise<string> {
  const { data: existingInvs } = await db
    .from("invoices")
    .select("invoice_number")
    .eq("user_id", userId);

  let maxInvNum = 0;
  const used = new Set<string>();
  for (const inv of existingInvs || []) {
    if (!inv?.invoice_number) continue;
    used.add(String(inv.invoice_number).toUpperCase());
    const match = String(inv.invoice_number).match(/^INV-(\d+)$/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > 0 && n < 10000 && n > maxInvNum) maxInvNum = n;
    }
  }
  let nextNum = maxInvNum + 1;
  let candidate = `INV-${String(nextNum).padStart(3, "0")}`;
  while (used.has(candidate.toUpperCase())) {
    nextNum += 1;
    candidate = `INV-${String(nextNum).padStart(3, "0")}`;
  }
  return candidate;
}

async function nextReceiptNumber(db: any, userId: string): Promise<string> {
  const { data: allReceipts } = await db
    .from("receipts")
    .select("receipt_number")
    .eq("user_id", userId);

  let maxNum = 0;
  for (const r of allReceipts || []) {
    if (!r?.receipt_number) continue;
    const match = String(r.receipt_number).match(/(?:REC|RCPT)-(\d+)/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  if (maxNum === 0 && Array.isArray(allReceipts) && allReceipts.length > 0) {
    maxNum = allReceipts.length;
  }
  return `REC-${String(maxNum + 1).padStart(3, "0")}`;
}

async function buildBrandedPdf(params: {
  docType: "invoice" | "receipt";
  docNumber: string;
  issueDate: string;
  dueDate?: string;
  paymentMethod?: string;
  verificationCode?: string;
  businessName: string;
  businessPhone?: string;
  businessEmail?: string;
  businessTin?: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  items: Array<{ description: string; quantity: number; unit_price: number; amount: number }>;
  subtotal: number;
  discountRate: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  notes?: string;
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const primary = rgb(0.427, 0.157, 0.851); // #6d28d9
  const dark = rgb(0.067, 0.094, 0.153);    // #111827
  const muted = rgb(0.42, 0.45, 0.50);      // #6b7280
  const lightBg = rgb(0.965, 0.968, 0.98);
  const border = rgb(0.88, 0.90, 0.93);
  const white = rgb(1, 1, 1);

  // Top Accent Header Bar
  page.drawRectangle({ x: 0, y: height - 108, width, height: 108, color: dark });
  page.drawRectangle({ x: 0, y: height - 112, width, height: 4, color: primary });

  const bizTitle = safePdfText(params.businessName || "ROVA Business").slice(0, 44);
  page.drawText(bizTitle, { x: 42, y: height - 48, size: 20, font: bold, color: white });

  const bizMetaParts = [params.businessPhone, params.businessEmail, params.businessTin ? `TIN: ${params.businessTin}` : ""]
    .map(safePdfText)
    .filter(Boolean);
  if (bizMetaParts.length > 0) {
    page.drawText(bizMetaParts.join("  |  ").slice(0, 82), {
      x: 42,
      y: height - 70,
      size: 9.5,
      font,
      color: rgb(0.82, 0.84, 0.88),
    });
  }

  const docHeading = params.docType === "invoice" ? "INVOICE" : "PAYMENT RECEIPT";
  const headingW = bold.widthOfTextAtSize(docHeading, 18);
  page.drawText(docHeading, { x: width - 42 - headingW, y: height - 48, size: 18, font: bold, color: white });

  const numText = safePdfText(params.docNumber);
  const numW = bold.widthOfTextAtSize(numText, 12);
  page.drawText(numText, { x: width - 42 - numW, y: height - 68, size: 12, font: bold, color: rgb(0.77, 0.71, 0.99) });

  // Metadata + Customer Block
  let y = height - 148;
  page.drawText(params.docType === "invoice" ? "BILL TO" : "RECEIVED FROM", {
    x: 42,
    y,
    size: 9,
    font: bold,
    color: muted,
  });
  page.drawText(safePdfText(params.customerName).slice(0, 48), {
    x: 42,
    y: y - 18,
    size: 13,
    font: bold,
    color: dark,
  });
  const custMeta = [params.customerPhone, params.customerEmail].map(safePdfText).filter(Boolean).join("  |  ");
  if (custMeta) {
    page.drawText(custMeta.slice(0, 56), { x: 42, y: y - 34, size: 9.5, font, color: muted });
  }

  // Right-side Dates / Method
  const rightColX = 370;
  page.drawText(params.docType === "invoice" ? "ISSUE DATE" : "RECEIPT DATE", {
    x: rightColX,
    y,
    size: 8.5,
    font: bold,
    color: muted,
  });
  page.drawText(safePdfText(params.issueDate), { x: rightColX + 95, y, size: 9.5, font: bold, color: dark });

  if (params.docType === "invoice" && params.dueDate) {
    page.drawText("DUE DATE", { x: rightColX, y: y - 18, size: 8.5, font: bold, color: muted });
    page.drawText(safePdfText(params.dueDate), { x: rightColX + 95, y: y - 18, size: 9.5, font: bold, color: dark });
  } else if (params.docType === "receipt" && params.paymentMethod) {
    page.drawText("PAID VIA", { x: rightColX, y: y - 18, size: 8.5, font: bold, color: muted });
    page.drawText(safePdfText(params.paymentMethod).slice(0, 20), { x: rightColX + 95, y: y - 18, size: 9.5, font: bold, color: dark });
  }

  if (params.verificationCode) {
    page.drawText("REF CODE", { x: rightColX, y: y - 36, size: 8.5, font: bold, color: muted });
    page.drawText(safePdfText(params.verificationCode), { x: rightColX + 95, y: y - 36, size: 8.5, font, color: muted });
  }

  // Table Header
  y -= 72;
  page.drawRectangle({ x: 42, y: y - 8, width: width - 84, height: 26, color: lightBg, borderColor: border, borderWidth: 0.75 });
  page.drawText("DESCRIPTION", { x: 52, y: y + 1, size: 9, font: bold, color: dark });
  page.drawText("QTY", { x: 325, y: y + 1, size: 9, font: bold, color: dark });
  page.drawText("UNIT PRICE", { x: 375, y: y + 1, size: 9, font: bold, color: dark });
  page.drawText("AMOUNT", { x: 472, y: y + 1, size: 9, font: bold, color: dark });

  y -= 28;
  for (const item of params.items.slice(0, 18)) {
    const desc = safePdfText(item.description).slice(0, 48);
    page.drawText(desc, { x: 52, y, size: 10, font, color: dark });
    page.drawText(String(item.quantity), { x: 328, y, size: 10, font, color: dark });
    page.drawText(fmtPdfMoney(item.unit_price), { x: 375, y, size: 9.5, font, color: muted });
    page.drawText(fmtPdfMoney(item.amount), { x: 472, y, size: 9.5, font: bold, color: dark });

    page.drawLine({
      start: { x: 42, y: y - 9 },
      end: { x: width - 42, y: y - 9 },
      thickness: 0.5,
      color: border,
    });
    y -= 24;
  }

  // Totals Box
  y -= 12;
  const totLabelX = 365;
  const totValX = 472;
  page.drawText("Subtotal", { x: totLabelX, y, size: 10, font, color: muted });
  page.drawText(fmtPdfMoney(params.subtotal), { x: totValX, y, size: 10, font, color: dark });
  y -= 18;

  if (params.discountAmount > 0) {
    page.drawText(`Discount (${params.discountRate}%)`, { x: totLabelX, y, size: 10, font, color: muted });
    page.drawText(`-${fmtPdfMoney(params.discountAmount)}`, { x: totValX, y, size: 10, font, color: dark });
    y -= 18;
  }
  if (params.taxAmount > 0) {
    page.drawText(`VAT / Tax (${params.taxRate}%)`, { x: totLabelX, y, size: 10, font, color: muted });
    page.drawText(fmtPdfMoney(params.taxAmount), { x: totValX, y, size: 10, font, color: dark });
    y -= 18;
  }

  page.drawRectangle({ x: totLabelX - 10, y: y - 10, width: width - 42 - (totLabelX - 10), height: 28, color: primary });
  page.drawText("TOTAL", { x: totLabelX, y, size: 11, font: bold, color: white });
  page.drawText(fmtPdfMoney(params.total), { x: totValX - 6, y, size: 11, font: bold, color: white });

  // Notes
  if (params.notes) {
    y -= 48;
    page.drawText("NOTES", { x: 42, y, size: 9, font: bold, color: muted });
    page.drawText(safePdfText(params.notes).slice(0, 110), { x: 42, y: y - 16, size: 9.5, font, color: dark });
  }

  // Footer
  page.drawLine({ start: { x: 42, y: 52 }, end: { x: width - 42, y: 52 }, thickness: 0.5, color: border });
  page.drawText("Generated securely via RovaFlow (https://www.rovabusiness.com)", {
    x: 42,
    y: 36,
    size: 8.5,
    font,
    color: muted,
  });

  return await pdfDoc.save();
}

export async function createWhatsAppDocumentAndPdf(
  db: any,
  ownerId: string,
  rawArgs: any,
  today: string
): Promise<{
  reply: string;
  documentToSend?: { url: string; fileName: string; caption: string };
}> {
  const docType: "invoice" | "receipt" = rawArgs?.document_type === "receipt" ? "receipt" : "invoice";
  const customerName = String(rawArgs?.customer_name || "").trim();
  const rawItems = Array.isArray(rawArgs?.items) ? rawArgs.items : [];

  const validItems = rawItems
    .map((it: any) => {
      const qty = Math.max(1, Number(it?.quantity) || 1);
      const unitPrice = Math.max(0, Number(it?.unit_price) || 0);
      const desc = String(it?.description || "").trim() || (docType === "invoice" ? "Service / Item" : "Payment");
      return { description: desc, quantity: qty, unit_price: unitPrice, amount: qty * unitPrice };
    })
    .filter((it: any) => it.unit_price > 0);

  if (!customerName || validItems.length === 0) {
    return {
      reply: `To create that ${docType}, please reply with the customer name and the item/amount (for example: "Create ${docType} for Adewale Stores, 2 bags of rice at ₦75,000 each").`,
    };
  }

  // Fetch business branding
  const [{ data: profile }, { data: biz }] = await Promise.all([
    db.from("profiles").select("business_name, full_name, phone, email, tin").eq("id", ownerId).maybeSingle(),
    db.from("business_profiles").select("business_name, business_phone, business_email, tin").eq("user_id", ownerId).maybeSingle(),
  ]);

  const businessName = biz?.business_name || profile?.business_name || profile?.full_name || "ROVA Business";
  const businessPhone = biz?.business_phone || profile?.phone || "";
  const businessEmail = biz?.business_email || profile?.email || "";
  const businessTin = biz?.tin || profile?.tin || "";

  const discountRate = Math.max(0, Number(rawArgs?.discount_rate) || 0);
  const taxRate = Math.max(0, Number(rawArgs?.tax_rate) || 0);
  const subtotal = validItems.reduce((sum: number, it: any) => sum + it.amount, 0);
  const discountAmount = subtotal * (discountRate / 100);
  const taxAmount = (subtotal - discountAmount) * (taxRate / 100);
  const total = Math.max(0, subtotal - discountAmount + taxAmount);

  const customerEmail = String(rawArgs?.customer_email || "").trim();
  const customerPhone = String(rawArgs?.customer_phone || "").trim();
  const notes = String(rawArgs?.notes || "").trim();

  let docNumber = "";
  let issueDate = today;
  let dueDate: string | undefined;
  let paymentMethod: string | undefined;
  let verificationCode: string | undefined;

  if (docType === "invoice") {
    docNumber = await nextInvoiceNumber(db, ownerId);
    dueDate = String(rawArgs?.due_date || "").trim() || addDaysIso(today, 7);

    const { data: inv, error: invErr } = await db
      .from("invoices")
      .insert({
        user_id: ownerId,
        invoice_number: docNumber,
        client_name: customerName,
        client_email: customerEmail || null,
        issue_date: issueDate,
        due_date: dueDate,
        discount_rate: discountRate,
        discount_amount: discountAmount,
        tax_rate: taxRate,
        tax_amount: taxAmount,
        subtotal,
        total,
        amount_paid: 0,
        allow_partial_payments: false,
        partial_payment_type: "any",
        notes: notes || null,
        status: "sent",
      })
      .select("id")
      .maybeSingle();

    if (invErr || !inv) {
      throw new Error(`Could not save invoice: ${invErr?.message || "Unknown DB error"}`);
    }

    const { error: itemsErr } = await db.from("invoice_items").insert(
      validItems.map((it: any) => ({
        invoice_id: inv.id,
        description: it.description,
        quantity: it.quantity,
        unit_price: it.unit_price,
        amount: it.amount,
      }))
    );
    if (itemsErr) {
      console.warn("[WhatsApp Invoice] invoice_items insert warning:", itemsErr.message);
    }
  } else {
    docNumber = await nextReceiptNumber(db, ownerId);
    issueDate = String(rawArgs?.receipt_date || "").trim() || today;
    paymentMethod = String(rawArgs?.payment_method || "").trim() || "Bank Transfer";
    verificationCode = `ROVA-RCPT-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;

    const { data: rec, error: recErr } = await db
      .from("receipts")
      .insert({
        user_id: ownerId,
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_email: customerEmail,
        receipt_number: docNumber,
        amount: total,
        currency: "NGN",
        payment_method: paymentMethod,
        payment_reference: "",
        description: notes || validItems.map((i: any) => i.description).join(", "),
        receipt_date: issueDate,
        subtotal,
        discount: discountAmount,
        total,
        status: "generated",
        verification_code: verificationCode,
        created_by: "WhatsApp AI",
      })
      .select("id")
      .maybeSingle();

    if (recErr || !rec) {
      throw new Error(`Could not save receipt: ${recErr?.message || "Unknown DB error"}`);
    }

    const { error: recItemsErr } = await db.from("receipt_items").insert(
      validItems.map((it: any) => ({
        receipt_id: rec.id,
        description: it.description,
        quantity: it.quantity,
        unit_price: it.unit_price,
        discount: 0,
        total: it.amount,
      }))
    );
    if (recItemsErr) {
      console.warn("[WhatsApp Receipt] receipt_items insert warning:", recItemsErr.message);
    }
  }

  // Generate PDF & upload to Supabase Storage
  let documentToSend: { url: string; fileName: string; caption: string } | undefined;
  try {
    const pdfBytes = await buildBrandedPdf({
      docType,
      docNumber,
      issueDate,
      dueDate,
      paymentMethod,
      verificationCode,
      businessName,
      businessPhone,
      businessEmail,
      businessTin,
      customerName,
      customerPhone,
      customerEmail,
      items: validItems,
      subtotal,
      discountRate,
      discountAmount,
      taxRate,
      taxAmount,
      total,
      notes,
    });

    const safeCustomer = customerName.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 28) || "Customer";
    const fileName = `${docNumber}_${safeCustomer}.pdf`;
    const filePath = `whatsapp-docs/${ownerId}/${Date.now()}_${fileName}`;

    const { error: uploadErr } = await db.storage
      .from("receipts")
      .upload(filePath, pdfBytes, { contentType: "application/pdf", upsert: true });

    if (!uploadErr) {
      const { data: signed } = await db.storage.from("receipts").createSignedUrl(filePath, 315360000);
      if (signed?.signedUrl) {
        documentToSend = {
          url: signed.signedUrl,
          fileName,
          caption: `${docType === "invoice" ? "Invoice" : "Receipt"} ${docNumber} for ${customerName} — ${fmtNgnText(total)}`,
        };
      }
    } else {
      console.warn("[WhatsApp PDF Upload] warning:", uploadErr.message);
    }
  } catch (pdfErr: any) {
    console.warn("[WhatsApp PDF Gen] warning:", pdfErr?.message || pdfErr);
  }

  const itemsSummary = validItems
    .map((it: any) => `• ${it.description} (${it.quantity} × ${fmtNgnText(it.unit_price)}) = ${fmtNgnText(it.amount)}`)
    .join("\n");

  const label = docType === "invoice" ? "Invoice" : "Receipt";
  const replyLines = [
    `✅ ${label} ${docNumber} created in RovaFlow!`,
    ``,
    `Customer: ${customerName}`,
    itemsSummary,
    `Total: ${fmtNgnText(total)}`,
    docType === "invoice" && dueDate ? `Due Date: ${dueDate}` : `Paid via: ${paymentMethod}`,
    documentToSend ? `\n📎 Your branded PDF is attached above—ready to forward to ${customerName}.` : "",
  ].filter(Boolean);

  return {
    reply: replyLines.join("\n"),
    documentToSend,
  };
}
