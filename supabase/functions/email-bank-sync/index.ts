import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { encryptText, decryptText } from "./crypto.ts";
import { parseEmailBody, extractBalanceFromEmail } from "./parser.ts";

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

      // 3. Trigger an immediate initial sync for this account (seed latest balance from recent alerts)
      const syncResult = await syncAccount(supabaseClient, accountId, tokenData.access_token, {
        seedBalanceIfMissing: true,
      });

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
    // DEFAULT ACTION: SYNC ALL ACCOUNTS (or a specific user's accounts)
    // -------------------------------------------------------------
    let settingsQuery = supabaseClient
      .from("bank_email_sync_settings")
      .select("*")
      .not("refresh_token", "is", null);

    if (body.userId) {
      settingsQuery = settingsQuery.eq("user_id", body.userId);
    }

    const { data: syncSettings, error: fetchError } = await settingsQuery;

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
async function syncAccount(
  supabaseClient: any,
  accountId: string,
  accessToken: string,
  options?: { seedBalanceIfMissing?: boolean }
) {
  // 1. Fetch settings and account info
  const { data: setting } = await supabaseClient
    .from("bank_email_sync_settings")
    .select("*, accounts(last_synced_at, balance)")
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

  let latestBalance: number | null = null;
  let transactionsSaved = 0;

  if (listData.messages && listData.messages.length > 0) {
    // Process emails from newest to oldest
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
        if (latestBalance === null) {
          const fallbackBal = extractBalanceFromEmail(textToparse);
          if (fallbackBal !== null) {
            latestBalance = fallbackBal;
          }
        }
      }
    }
  }

  // Fallback: if no post-connection email yielded a balance yet (e.g. user's last
  // bank alert arrived before they linked the bank), seed the initial balance from
  // the most recent bank email in the last 90 days WITHOUT importing old transactions.
  const currentAccountBalance = Number(setting.accounts?.balance ?? 0);
  if (latestBalance === null && (options?.seedBalanceIfMissing || currentAccountBalance === 0)) {
    const seedQuery = encodeURIComponent(`(${fromQuery}) newer_than:90d`);
    const seedListRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${seedQuery}&maxResults=10`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const seedListData = await seedListRes.json();

    if (seedListData.messages && seedListData.messages.length > 0) {
      for (const msg of seedListData.messages) {
        const msgResponse = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=full`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        const msgData = await msgResponse.json();
        const { plainText, htmlText } = extractEmailBody(msgData.payload);
        const subjectHeader = (msgData.payload?.headers || []).find(
          (h: any) => String(h.name || '').toLowerCase() === 'subject'
        )?.value || '';
        const rawBodyText = htmlText ? stripHtml(htmlText) : plainText;
        const textToparse = subjectHeader ? `Subject: ${subjectHeader}\n${rawBodyText}` : rawBodyText;

        const parsed = parseEmailBody(textToparse, setting.bank_name, msg.id, msgData.internalDate);
        if (parsed && parsed.balanceAfter !== null) {
          latestBalance = parsed.balanceAfter;
          break;
        }
        const extractedBal = extractBalanceFromEmail(textToparse);
        if (extractedBal !== null) {
          latestBalance = extractedBal;
          break;
        }
      }
      console.log(`Balance-seed lookup found latestBalance: ${latestBalance}`);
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

  return {
    emailsFound: listData.messages?.length ?? 0,
    transactionsSaved,
    latestBalance,
    gmailQuery: fromQuery,
  };
}

