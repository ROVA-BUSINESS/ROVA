import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { encryptText, decryptText } from "./crypto.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const ENCRYPTION_SECRET = Deno.env.get("ENCRYPTION_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "default_fallback_secret_key_rova_32_chars";

    const body = await req.json().catch(() => ({}));

    // -------------------------------------------------------------
    // ACTION: EXCHANGE TOKEN (Called from GmailCallbackPage)
    // -------------------------------------------------------------
    if (body.action === 'exchange_token') {
      const { code, accountId, redirectUri } = body;

      const clientId = Deno.env.get("GMAIL_CLIENT_ID");
      const clientSecret = Deno.env.get("GMAIL_CLIENT_SECRET");

      if (!clientId || !clientSecret) {
        throw new Error("Missing GMAIL_CLIENT_ID or GMAIL_CLIENT_SECRET in edge function environment");
      }

      // 1. Exchange the code for a refresh token
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code"
        })
      });

      const tokenData = await tokenResponse.json();

      if (tokenData.error) {
        throw new Error(tokenData.error_description || "Failed to exchange token with Google");
      }

      // 2. Save the refresh token (only save if we actually got a refresh_token;
      //    Google only returns it on the first authorization or when prompt=consent).
      //    Never fall back to access_token — it's short-lived and will cause
      //    invalid_grant errors on the next cron sync.
      if (!tokenData.refresh_token) {
        throw new Error(
          "Google did not return a refresh_token. " +
          "Please revoke ROVA's Gmail access at myaccount.google.com/permissions and reconnect."
        );
      }

      const encryptedToken = await encryptText(tokenData.refresh_token, ENCRYPTION_SECRET);
      const { error: updateError } = await supabaseClient
        .from("bank_email_sync_settings")
        .update({ refresh_token: encryptedToken, updated_at: new Date().toISOString() })
        .eq("account_id", accountId);

      if (updateError) throw updateError;

      // Mark the account as active immediately
      await supabaseClient
        .from("accounts")
        .update({ sync_status: "active", last_synced_at: new Date().toISOString() })
        .eq("id", accountId);

      // 3. Trigger an immediate initial sync for this account
      const syncResult = await syncAccount(supabaseClient, accountId, tokenData.access_token);

      return new Response(JSON.stringify({ success: true, syncResult }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // -------------------------------------------------------------
    // ACTION: DEBUG EMAIL (Returns raw email body for inspection)
    // No accessToken needed — uses stored refresh token automatically
    // -------------------------------------------------------------
    if (body.action === 'debug_email') {
      const { accountId } = body;

      const { data: setting } = await supabaseClient
        .from("bank_email_sync_settings")
        .select("*")
        .eq("account_id", accountId)
        .single();

      if (!setting) throw new Error("Settings not found for account: " + accountId);
      if (!setting.refresh_token) throw new Error("No refresh token stored — please re-link Gmail");
      const decryptedToken = await decryptText(setting.refresh_token, ENCRYPTION_SECRET);

      // Get a fresh access token using the stored refresh token
      const clientId = Deno.env.get("GMAIL_CLIENT_ID");
      const clientSecret = Deno.env.get("GMAIL_CLIENT_SECRET");
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId!,
          client_secret: clientSecret!,
          refresh_token: decryptedToken,
          grant_type: "refresh_token"
        })
      });
      const tokenData = await tokenResponse.json();
      if (tokenData.error) throw new Error(`Token refresh failed: ${tokenData.error_description || tokenData.error}`);

      const accessToken = tokenData.access_token;
      // Apply the same connected_at cutoff in debug mode too
      const connectedAt = new Date(setting.created_at);
      const afterDate = `${connectedAt.getUTCFullYear()}/${String(connectedAt.getUTCMonth() + 1).padStart(2, '0')}/${String(connectedAt.getUTCDate()).padStart(2, '0')}`;
      const senders = setting.bank_sender_address.split(/,| OR /i).map((s: string) => s.trim()).filter(Boolean);
      // If entry is a full email address use as-is; if it's domain-only prefix with @ for Gmail search
      const fromQuery = senders.map((s: string) => s.includes('@') ? `from:${s}` : `from:@${s}`).join(' OR ');
      const query = encodeURIComponent(`(${fromQuery}) after:${afterDate}`);
      const listResponse = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${query}&maxResults=3`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const listData = await listResponse.json();

      if (listData.error) {
        return new Response(JSON.stringify({ error: `Gmail API: ${listData.error.message}`, senderQueried: setting.bank_sender_address }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (!listData.messages || listData.messages.length === 0) {
        return new Response(JSON.stringify({ error: "No emails found from this sender", senderQueried: setting.bank_sender_address }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const msgResponse = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${listData.messages[0].id}?format=full`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const msgData = await msgResponse.json();
      const { plainText, htmlText } = extractEmailBody(msgData.payload);
      const cleanedText = htmlText ? stripHtml(htmlText) : plainText;

      return new Response(JSON.stringify({
        senderQueried: setting.bank_sender_address,
        emailCount: listData.messages.length,
        subject: msgData.payload.headers?.find((h: any) => h.name === 'Subject')?.value,
        rawPlainText: plainText.substring(0, 3000),
        rawHtmlStripped: cleanedText.substring(0, 3000),
        parseResult: parseEmailBody(cleanedText, setting.bank_name, listData.messages[0].id, msgData.internalDate),
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // -------------------------------------------------------------
    // DEFAULT ACTION: SYNC ALL ACCOUNTS
    // -------------------------------------------------------------
    const { data: syncSettings, error: fetchError } = await supabaseClient
      .from("bank_email_sync_settings")
      .select("*")
      .not("refresh_token", "is", null);

    if (fetchError) throw fetchError;

    const results = [];
    const clientId = Deno.env.get("GMAIL_CLIENT_ID");
    const clientSecret = Deno.env.get("GMAIL_CLIENT_SECRET");

    if (!clientId || !clientSecret) {
      throw new Error("Missing GMAIL_CLIENT_ID or GMAIL_CLIENT_SECRET in edge function environment");
    }

    for (const setting of syncSettings || []) {
      try {
        const decryptedToken = await decryptText(setting.refresh_token, ENCRYPTION_SECRET);
        // Exchange refresh token for fresh access token
        const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            refresh_token: decryptedToken,
            grant_type: "refresh_token"
          })
        });
        const tokenData = await tokenResponse.json();

        if (tokenData.error) {
          throw new Error(`Token refresh failed: ${tokenData.error_description || tokenData.error}`);
        }

        const syncResult = await syncAccount(supabaseClient, setting.account_id, tokenData.access_token);
        results.push({ accountId: setting.account_id, status: "success", ...syncResult });
      } catch (err: any) {
        console.error(`Sync failed for account ${setting.account_id}:`, err);
        results.push({ accountId: setting.account_id, status: "failed", error: err.message });
      }
    }

    return new Response(JSON.stringify({ results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});

// ------------------------------------------------------------------
// Recursively extract plain text and HTML from a MIME payload
// ------------------------------------------------------------------
function extractEmailBody(payload: any): { plainText: string; htmlText: string } {
  let plainText = "";
  let htmlText = "";

  function decodeBase64(data: string): string {
    try {
      const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
      const binString = atob(base64);
      return new TextDecoder().decode(Uint8Array.from(binString, (m) => m.codePointAt(0)!));
    } catch {
      return "";
    }
  }

  function traverse(part: any) {
    if (!part) return;

    if (part.mimeType === "text/plain" && part.body?.data) {
      plainText += decodeBase64(part.body.data);
    } else if (part.mimeType === "text/html" && part.body?.data) {
      htmlText += decodeBase64(part.body.data);
    } else if (part.body?.data && !part.mimeType?.startsWith("multipart")) {
      // Fallback for unknown single-part
      plainText += decodeBase64(part.body.data);
    }

    if (part.parts && Array.isArray(part.parts)) {
      for (const subPart of part.parts) {
        traverse(subPart);
      }
    }
  }

  traverse(payload);
  return { plainText, htmlText };
}

// ------------------------------------------------------------------
// Strip HTML tags and decode HTML entities for plain text parsing
// ------------------------------------------------------------------
function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(td|th|tr|div|p|li|h[1-6])[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#8358;/gi, '₦')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ------------------------------------------------------------------
// Sync a single account: fetch emails → parse → update DB
// ------------------------------------------------------------------
async function syncAccount(supabaseClient: any, accountId: string, accessToken: string) {
  // 1. Fetch settings and account info
  const { data: setting } = await supabaseClient
    .from("bank_email_sync_settings")
    .select("*, accounts(last_synced_at)")
    .eq("account_id", accountId)
    .single();

  if (!setting) throw new Error("Settings not found");

  // 2. Build Gmail query — only fetch emails AFTER the bank was connected.
  //    We use `created_at` (set at the moment the user linked the bank) as the
  //    hard cutoff so historic emails are NEVER imported.
  const connectedAt = new Date(setting.created_at);
  // Gmail `after:` operator accepts YYYY/MM/DD (UTC date is fine as a floor)
  const afterDate = `${connectedAt.getUTCFullYear()}/${String(connectedAt.getUTCMonth() + 1).padStart(2, '0')}/${String(connectedAt.getUTCDate()).padStart(2, '0')}`;

  const rawSenders = setting.bank_sender_address.split(/,| OR /i).map((s: string) => s.trim()).filter(Boolean);
  const bankLower = String(setting.bank_name || '').toLowerCase();
  if (bankLower.includes('palmpay')) {
    if (!rawSenders.some((s: string) => s.toLowerCase() === 'palmpay.com')) rawSenders.push('palmpay.com');
    if (!rawSenders.some((s: string) => s.toLowerCase() === 'palmpay-inc.com')) rawSenders.push('palmpay-inc.com');
  }
  const senders = Array.from(new Set(rawSenders));
  // If entry is a full email address use as-is; if it's domain-only prefix with @; for PalmPay also include `from:palmpay` to catch subdomains like @notice.palmpay.com
  const senderClauses = senders.map((s: string) => s.includes('@') ? `from:${s}` : `from:@${s}`);
  if (bankLower.includes('palmpay')) {
    senderClauses.push('from:palmpay');
  }
  const fromQuery = Array.from(new Set(senderClauses)).join(' OR ');
  // Enforce the connection-date cutoff on every sync — initial AND recurring cron
  const query = encodeURIComponent(`(${fromQuery}) after:${afterDate}`);
  const listResponse = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${query}&maxResults=25`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  const listData = await listResponse.json();

  // Surface any Gmail API errors (e.g. expired token, bad scope)
  if (listData.error) {
    throw new Error(`Gmail API error: ${listData.error.code} ${listData.error.message}`);
  }

  console.log(`Gmail query: ${fromQuery} → found ${listData.messages?.length ?? 0} messages`);

  if (!listData.messages || listData.messages.length === 0) {
    return { emailsFound: 0, transactionsSaved: 0, gmailQuery: fromQuery };
  }

  let latestBalance: number | null = null;
  let transactionsSaved = 0;

  // Process emails from newest to oldest — stop after first successful parse
  for (const msg of listData.messages) {
    const msgResponse = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=full`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const msgData = await msgResponse.json();

    const { plainText, htmlText } = extractEmailBody(msgData.payload);
    const subjectHeader = (msgData.payload?.headers || []).find(
      (h: any) => String(h.name || '').toLowerCase() === 'subject'
    )?.value || '';

    // Prefer HTML stripped version since most bank emails are HTML
    const rawBodyText = htmlText ? stripHtml(htmlText) : plainText;
    const textToparse = subjectHeader ? `Subject: ${subjectHeader}\n${rawBodyText}` : rawBodyText;

    console.log(`Parsing email ${msg.id}, subject: "${subjectHeader}", text length: ${textToparse.length}`);

    const parsed = parseEmailBody(textToparse, setting.bank_name, msg.id, msgData.internalDate);

    if (parsed) {
      console.log(`Parsed successfully:`, JSON.stringify(parsed));

      // Track the most recent balance
      if (latestBalance === null && parsed.balanceAfter !== null) {
        latestBalance = parsed.balanceAfter;
      }

      // 3. Deduplicate by reference — always try to insert, skip if already exists.
      //    We no longer filter by linkDate here because:
      //    (a) the initial sync already ran at link time via exchange_token,
      //    (b) cron re-syncs need to catch any emails that failed to parse the first time,
      //    (c) the duplicate reference check below is the correct guard.
      const { data: existingTx } = await supabaseClient
        .from("transactions")
        .select("id")
        .eq("account_id", setting.account_id)
        .eq("reference", parsed.reference)
        .maybeSingle();

      if (existingTx) {
        console.log(`Transaction ${parsed.reference} already exists, skipping.`);
        transactionsSaved++; // Count as successfully processed
        continue;
      }

      const { data: txData, error: txError } = await supabaseClient
        .from("transactions")
        .insert({
          user_id: setting.user_id,
          account_id: setting.account_id,
          amount: parsed.amount,
          type: parsed.type,
          description: parsed.description,
          date: parsed.date,
          created_at: parsed.date,
          reference: parsed.reference,
          source: 'email',
          is_verified: true
        })
        .select()
        .single();

      if (!txError || txError.code === '23505') {
        transactionsSaved++;

        // ── Call ai-classify to classify and detect intents ──────────────
        if (txData?.id) {
          try {
            await fetch(
              `${Deno.env.get("SUPABASE_URL")}/functions/v1/ai-classify`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "Authorization": `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
                },
                body: JSON.stringify({
                  transaction: {
                    id: txData.id,
                    description: parsed.description,
                    amount: parsed.amount,
                    type: parsed.type,
                    date: parsed.date,
                  },
                  userId: setting.user_id,
                  mode: "full",
                }),
              }
            );
          } catch (classifyErr) {
            console.error("ai-classify call failed (non-fatal):", classifyErr);
          }
        }
      }
    } else {
      console.log(`Could not parse email ${msg.id}`);
    }
  }

  // 4. Update account balance with the most recent balance we found
  if (latestBalance !== null) {
    await supabaseClient
      .from("accounts")
      .update({
        balance: latestBalance,
        last_synced_at: new Date().toISOString(),
        sync_status: 'active'
      })
      .eq("id", setting.account_id);
  } else {
    // Still update last_synced_at even if no balance was parsed
    await supabaseClient
      .from("accounts")
      .update({ last_synced_at: new Date().toISOString() })
      .eq("id", setting.account_id);
  }

  return { emailsFound: listData.messages.length, transactionsSaved, latestBalance };
}

// ------------------------------------------------------------------
// Parse email text for Nigerian bank transaction data
// ------------------------------------------------------------------
function parseEmailBody(body: string, bank: string, msgId: string, internalDate?: string) {
  // Normalize: remove excess whitespace but keep newlines
  const text = body.replace(/[ \t]+/g, ' ').trim();

  // ---- AMOUNT ----
  // First Bank format: "Amount  30,000.00 CR" (CR = credit, DR = debit as suffix)
  // FCMB format:       "Amount: 1,000.00 (NGN)"
  // GTBank/Zenith:     "NGN 5,000.00"
  const amountPatterns = [
    // First Bank: "Amount  30,000.00 CR" or "Amount 30,000.00 DR"
    /(?:amount|transaction amount|transfer amount|received amount|credited amount|txn amount)[:\s\r\n]*([,\d]+(?:\.\d{1,2})?)\s*(CR|DR)\b/i,
    // Standard & PalmPay: "Transfer Amount:\n NGN 20.00" or "Amount: NGN 1,000.00"
    /(?:amount|transaction amount|transfer amount|received amount|credited amount|txn amount)[:\s\r\n]*(?:NGN|₦|ngn)?\s*([\d,]+(?:\.\d{1,2})?)(?:\s*\(NGN\)|\s*NGN)?/i,
    // Prefix NGN/₦ e.g. "₦5,000.00" or "NGN 20.00"
    /(?:NGN|₦)\s*([\d,]+(?:\.\d{1,2})?)/i,
    // Suffix NGN/₦ e.g. "5,000.00 NGN"
    /([\d,]+(?:\.\d{2}))\s*(?:NGN|₦|\(NGN\))/i,
  ];

  // ---- BALANCE ----
  // First Bank: "Cleared Balance  NGN57,744.27 CR"
  // FCMB:       "Available Balance: 9,349.81 (NGN)"
  const availableBalancePatterns = [
    /(?:available balance|available bal)(?:\s+is(?:\s+now)?)?[:\s\r\n]*(?:NGN|₦|ngn)?\s*([\d,]+(?:\.\d{1,2})?)(?:\s*\(NGN\)|\s*NGN|\s*CR|\s*DR)?/i,
  ];

  const otherBalancePatterns = [
    // First Bank: "Cleared Balance  NGN57,744.27 CR"
    /(?:cleared balance|ledger balance)(?:\s+is(?:\s+now)?)?[:\s\r\n]*(?:NGN|₦|ngn)?\s*([\d,]+(?:\.\d{1,2})?)(?:\s*CR|\s*DR)?/i,
    /(?:new balance|current balance|account balance|palmpay balance|wallet balance|balance after|bal)(?:\s+is(?:\s+now)?)?[:\s\r\n]*(?:NGN|₦|ngn)?\s*([\d,]+(?:\.\d{1,2})?)(?:\s*\(NGN\)|\s*NGN)?/i,
    /(?:NGN|₦)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:available|balance)/i,
  ];

  // ---- TYPE ----
  // Check explicit credit/debit indicators first, AND prioritize PalmPay/fintech
  // outgoing ("Your transfer... sent", "Recipient Name:") and incoming ("You have successfully received", "Sender:") before generic fallbacks.
  const typePatterns = [
    // 1. Explicit PalmPay / fintech outgoing transfer -> Debit (expense)
    /your transfer of\s+(?:NGN|₦)?[\d,.]+\s+has been (?:successfully\s+)?(sent)/i,
    /recipient\s*(?:name|account|bank)\s*:/i,
    // 2. Explicit PalmPay / fintech incoming transfer -> Credit (income)
    /\byou(?:'ve|\s+have|\s+just)?(?:\s+successfully)?\s+(received)\b/i,
    /\b(transfer received|receive transfer|money received|incoming transfer|deposit successful|payment received|inward transfer)\b/i,
    /(?:sender|payer)(?:\s*(?:name|account|bank))?\s*:/i,
    // 3. First Bank CR/DR suffix on the amount line
    /(?:amount|transaction amount|transfer amount|txn amount)[:\s\r\n]*[\d,]+(?:\.\d{1,2})?\s*(CR|DR)\b/i,
    // 4. Labeled credit/debit field
    /(?:transaction type|txn type|credit\/debit)[: \t]*(credit|debit)\b/i,
    /\b(credited|debited)\b/i,
    /\b(credit|debit)\s+(?:alert|notification|transaction)\b/i,
    /your\s+(?:[a-z]+\s+)?account\s+(?:has been\s+)?(credited|debited)\b/i,
    // 5. Standalone CR/DR near balance line (fallback)
    /\bNGN[\d,]+(?:\.\d{1,2})?\s*(CR|DR)\b/i,
  ];

  // ---- REFERENCE ----
  // First Bank narration: "CPWInward: 100004260517135717160126116469 /MAYOKUN V"
  // PalmPay: "Transaction ID:\n 033f06pg1300" / "Session ID: 100033..."
  const refPatterns = [
    /(?:tran id|transaction id|trans id)[:\s\r\n]*([A-Z0-9\/\-]{5,36})/i,
    /(?:reference|ref no|ref|receipt no|trace id|session id)[:\s#\r\n]*([A-Z0-9\/\-]{5,36})/i,
    // First Bank / inward transfer narration: long digit string
    /(?:CPWInward|NIPInward|NIPOutward|Transfer)[:\s]*(\d{10,30})/i,
  ];

  // ---- DESCRIPTION / NARRATION ----
  // Use [ \t]* on same-line labels so "Transaction Details:\nTransfer Amount:" does NOT swallow "Transfer Amount:"!
  const descPatterns = [
    // Same-line: "Narration: ..." or "Description: ..."
    /(?:narration|description)[ \t]*:?[ \t]*([\w][^\n\r]{3,120})/i,
    // Next-line: label on one line, value on the next
    /(?:narration|description)[ \t]*:?[ \t]*\r?\n[ \t]*([^\n\r]{3,120})/i,
    // Wider fallback: remark / remarks / info (same-line only)
    /(?:remarks?|info)[ \t]*:?[ \t]*([\w][^\n\r]{3,120})/i,
    // Generic transfer fallback
    /(?:payment for|transfer to|transfer from)[ \t]*:?[ \t]*([^\n\r]{3,60})/i,
  ];


  // ---- DATE ----
  const datePatterns = [
    /(?:date[\/\s]?time|date|time|transaction date)[:\s]*([^\n\r]{5,30})/i,
    // e.g. "15-Jan-2025 10:30 AM" — fixed: was \\w{3} (literal backslash-w) instead of \w{3}
    /(\d{1,2}[\/\-]\w{3}[\/\-]\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)?)/i,
    /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)?)/i,
    /(\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2})?)/i,
  ];

  // Find first match across multiple patterns
  function findMatch(patterns: RegExp[]): RegExpMatchArray | null {
    for (const p of patterns) {
      const m = text.match(p);
      if (m) return m;
    }
    return null;
  }

  const amountMatch = findMatch(amountPatterns);
  let balanceMatch = findMatch(availableBalancePatterns);
  if (!balanceMatch) {
    balanceMatch = findMatch(otherBalancePatterns);
  }
  const typeMatch = findMatch(typePatterns);
  const refMatch = findMatch(refPatterns);
  const descMatch = findMatch(descPatterns);

  // Amount is required; type is required
  if (!amountMatch) {
    console.log("Parse failed: no amount found");
    return null;
  }
  if (!typeMatch) {
    console.log("Parse failed: no transaction type found");
    return null;
  }

  // Parse amount — group 1 is always the numeric string
  const amountStr = amountMatch[1].replace(/,/g, '');
  const amount = parseFloat(amountStr);
  if (isNaN(amount) || amount <= 0) return null;

  // Parse balance
  let balanceAfter: number | null = null;
  if (balanceMatch) {
    const parsedBal = parseFloat(balanceMatch[1].replace(/,/g, ''));
    if (!isNaN(parsedBal)) balanceAfter = parsedBal;
  }

  // Parse transaction type
  // Matched pattern may capture credit/cr vs debit/dr/sent/transferred/recipient vs received/incoming/sender
  const matchedFull = (typeMatch[0] || '').toLowerCase();
  const typeRaw = (typeMatch[1] || matchedFull).toLowerCase();
  const isCredit =
    typeRaw === 'cr' ||
    typeRaw.includes('credit') ||
    typeRaw.includes('receive') ||
    typeRaw.includes('incoming') ||
    typeRaw.includes('deposit') ||
    typeRaw.includes('inward') ||
    matchedFull.startsWith('sender') ||
    matchedFull.startsWith('payer');
  const txType = isCredit ? 'income' : 'expense';

  // Parse date using the exact time Gmail received the email (most reliable)
  const txDate = internalDate ? new Date(parseInt(internalDate)).toISOString() : new Date().toISOString();

  // Build description: check counterparty fields (PalmPay Recipient/Sender) if Narration/Description absent or label-like
  let description = descMatch ? descMatch[1].trim() : null;
  if (!description || description.length < 3 || /^(?:transfer amount|received amount|amount|details)\s*:?$/i.test(description)) {
    const counterpartyMatch = text.match(
      /(?:recipient name|beneficiary name|sender name|payer name|from name|sender)[:\s\r\n]+([^\n\r]{2,80})/i
    );
    const counterpartyBankMatch = text.match(
      /(?:recipient bank|beneficiary bank|sender bank|originating bank)[:\s\r\n]+([^\n\r]{2,60})/i
    );
    if (counterpartyMatch) {
      const cp = counterpartyMatch[1].trim();
      const cpBank = counterpartyBankMatch ? counterpartyBankMatch[1].trim() : '';
      description = `${isCredit ? 'Transfer from' : 'Transfer to'} ${cp}${cpBank ? ` (${cpBank})` : ''}`;
    } else if (/^(?:transfer amount|received amount|amount|details)\s*:?$/i.test(description || '')) {
      description = null;
    }
  }

  // Last-resort fallback if nothing was captured
  if (!description || description.length < 3) {
    description = `${isCredit ? 'Credit' : 'Debit'} via ${bank}`;
  }

  return {
    amount,
    balanceAfter,
    type: txType,
    reference: refMatch ? refMatch[1].trim() : `EMAIL-${msgId}`,
    description: description,
    date: txDate
  };
}

