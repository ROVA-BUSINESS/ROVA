import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { decryptText, encryptText } from "./crypto.ts";
import { parseSelarEmail } from "./parser.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ADMIN_EMAILS = [
  "kola.victor14@gmail.com",
  "davidomoniyi33@gmail.com",
  "officialrovabusiness@gmail.com",
];

function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

function decodeBase64(data: string): string {
  try {
    const base64 = data.replace(/-/g, "+").replace(/_/g, "/");
    const binStr = atob(base64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  } catch {
    return "";
  }
}

function extractEmailBody(payload: any): { plainText: string; htmlText: string } {
  let plainText = "";
  let htmlText = "";

  function traverse(part: any) {
    if (!part) return;
    if (part.mimeType === "text/plain" && part.body?.data) {
      plainText += decodeBase64(part.body.data) + "\n";
    } else if (part.mimeType === "text/html" && part.body?.data) {
      htmlText += decodeBase64(part.body.data) + "\n";
    }
    if (Array.isArray(part.parts)) {
      for (const p of part.parts) traverse(p);
    }
  }

  traverse(payload);
  return { plainText, htmlText };
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#8358;/gi, "₦")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function fetchWithBackoff(url: string, init: RequestInit, retries = 3): Promise<Response> {
  let delay = 500;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.status !== 429 && res.status < 500) return res;
      if (attempt === retries) return res;
    } catch (err) {
      clearTimeout(timeoutId);
      if (attempt === retries) throw err;
    }
    await new Promise((r) => setTimeout(r, delay));
    delay *= 2;
  }
  throw new Error("Exhausted fetch retries");
}

async function activateOrExtendSubscription(
  supabaseAdmin: any,
  userId: string,
  plan: "basic_monthly" | "business_monthly",
  amountNaira: number,
  orderRef: string
) {
  const now = new Date();
  const paymentRef = `SELAR_${orderRef}`;

  // Idempotency guard: if payment_history already recorded this Selar reference, do not extend twice
  const { data: existingHist } = await supabaseAdmin
    .from("rova_payment_history")
    .select("id, subscription_id")
    .eq("payment_reference", paymentRef)
    .maybeSingle();

  if (existingHist) {
    return { alreadyProcessed: true, subscriptionId: existingHist.subscription_id };
  }

  const { data: existingSubs } = await supabaseAdmin
    .from("rova_subscriptions")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1);

  const existingSub = existingSubs?.[0] ?? null;
  let baseDate = now;
  if (existingSub?.access_expires_at) {
    const exp = new Date(existingSub.access_expires_at);
    if (!isNaN(exp.getTime()) && exp.getTime() > now.getTime()) {
      baseDate = exp;
    }
  }

  const newExpiry = new Date(baseDate.getTime() + 30 * 24 * 60 * 60 * 1000);
  const nextPaymentDate = newExpiry.toISOString().split("T")[0];

  let subscriptionId: string;

  if (existingSub) {
    // Handles renewals & upgrades cleanly on the existing subscription row
    const { data: updated, error: upErr } = await supabaseAdmin
      .from("rova_subscriptions")
      .update({
        plan,
        amount: amountNaira,
        payment_type: "recurring",
        billing_interval: "monthly",
        status: "active",
        payment_reference: paymentRef,
        payment_date: now.toISOString(),
        last_payment_date: now.toISOString(),
        access_expires_at: newExpiry.toISOString(),
        next_payment_date: nextPaymentDate,
      })
      .eq("id", existingSub.id)
      .select("id")
      .single();

    if (upErr) throw upErr;
    subscriptionId = updated.id;
  } else {
    const { data: inserted, error: inErr } = await supabaseAdmin
      .from("rova_subscriptions")
      .insert({
        user_id: userId,
        plan,
        amount: amountNaira,
        payment_type: "recurring",
        billing_interval: "monthly",
        status: "active",
        payment_reference: paymentRef,
        payment_date: now.toISOString(),
        last_payment_date: now.toISOString(),
        start_date: now.toISOString().split("T")[0],
        access_expires_at: newExpiry.toISOString(),
        next_payment_date: nextPaymentDate,
      })
      .select("id")
      .single();

    if (inErr) throw inErr;
    subscriptionId = inserted.id;
  }

  const { error: histErr } = await supabaseAdmin.from("rova_payment_history").insert({
    user_id: userId,
    subscription_id: subscriptionId,
    payment_type: "recurring",
    billing_interval: "monthly",
    plan,
    amount: amountNaira,
    currency: "NGN",
    status: "success",
    payment_reference: paymentRef,
  });

  if (histErr && histErr.code !== "23505") throw histErr;

  return { alreadyProcessed: false, subscriptionId };
}

async function handleRefundOrReversal(
  supabaseAdmin: any,
  orderRef: string,
  status: "refunded" | "reversed"
) {
  const paymentRef = `SELAR_${orderRef}`;
  await supabaseAdmin
    .from("selar_orders")
    .update({
      payment_status: status,
      status: "refunded",
      reconciliation_status: "refunded",
      processed_timestamp: new Date().toISOString(),
    })
    .eq("selar_order_ref", orderRef);

  await supabaseAdmin
    .from("rova_payment_history")
    .update({ status: "refunded" })
    .eq("payment_reference", paymentRef);

  // Only cancel active subscription if this exact order was its latest payment reference
  await supabaseAdmin
    .from("rova_subscriptions")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
    })
    .eq("payment_reference", paymentRef)
    .eq("status", "active");
}

async function findRovaUserIdByEmail(supabaseAdmin: any, email: string): Promise<string | null> {
  if (!email) return null;
  const cleanEmail = email.trim().toLowerCase();

  // Fast path: check previously redeemed Selar order
  const { data: prior } = await supabaseAdmin
    .from("selar_orders")
    .select("redeemed_by_user_id")
    .ilike("buyer_email", cleanEmail)
    .not("redeemed_by_user_id", "is", null)
    .order("redeemed_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (prior?.redeemed_by_user_id) return prior.redeemed_by_user_id;

  // Lookup in auth.users (paginated safely)
  for (let page = 1; page <= 5; page++) {
    const { data: listData } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    const users = listData?.users || [];
    const match = users.find((u: any) => String(u.email || "").toLowerCase() === cleanEmail);
    if (match) return match.id;
    if (users.length < 1000) break;
  }

  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "sync");

    // ---------------------------------------------------------------
    // ADMIN ACTIONS (Strictly require verified Admin JWT)
    // ---------------------------------------------------------------
    if (action === "admin_overview" || action === "admin_reconcile" || action === "exchange_merchant_token") {
      const authHeader = req.headers.get("Authorization") ?? "";
      const token = authHeader.replace(/^Bearer\s+/i, "").trim();
      if (!token) {
        return new Response(JSON.stringify({ error: "Authentication required" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 401,
        });
      }

      const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
      if (authErr || !authData?.user || !isAdminEmail(authData.user.email)) {
        return new Response(JSON.stringify({ error: "Admin access required" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 403,
        });
      }

      if (action === "exchange_merchant_token") {
        const code = String(body.code || "").trim();
        const redirectUri = String(body.redirectUri || "").trim();
        const clientId = Deno.env.get("GMAIL_CLIENT_ID");
        const clientSecret = Deno.env.get("GMAIL_CLIENT_SECRET");
        const ENCRYPTION_SECRET =
          Deno.env.get("ENCRYPTION_KEY") ||
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
          "default_fallback_secret_key_rova_32_chars";

        if (!code || !redirectUri) {
          return new Response(JSON.stringify({ error: "Missing code or redirectUri" }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 400,
          });
        }
        if (!clientId || !clientSecret) {
          throw new Error("Missing GMAIL_CLIENT_ID or GMAIL_CLIENT_SECRET");
        }

        const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: redirectUri,
            grant_type: "authorization_code",
          }),
        });
        const tokenData = await tokenResponse.json();
        if (tokenData.error || !tokenData.refresh_token) {
          throw new Error(tokenData.error_description || "Google did not return a refresh_token. Please try again.");
        }

        const profileRes = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        const profileData = await profileRes.json().catch(() => ({}));
        const gmailEmail = String(profileData?.emailAddress || authData.user.email || "").toLowerCase();
        const encryptedRefresh = await encryptText(tokenData.refresh_token, ENCRYPTION_SECRET);

        const { error: upsertErr } = await supabaseAdmin.from("selar_sync_state").upsert({
          id: "default",
          merchant_gmail_email: gmailEmail,
          merchant_refresh_token: encryptedRefresh,
          last_error_message: null,
        });
        if (upsertErr) throw new Error(`Database error saving token: ${upsertErr.message}`);

        return new Response(JSON.stringify({ success: true, email: gmailEmail }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      if (action === "admin_overview") {
        const [{ data: syncState, error: syncStateErr }, { data: orders, error: ordersErr }] = await Promise.all([
          supabaseAdmin
            .from("selar_sync_state")
            .select("id, is_running, lock_acquired_at, last_sync_started_at, last_success_at, last_error_at, last_error_message, last_emails_scanned, last_orders_saved, merchant_gmail_account_id, merchant_gmail_email, updated_at")
            .eq("id", "default")
            .maybeSingle(),
          supabaseAdmin
            .from("selar_orders")
            .select(
              "id, selar_order_ref, buyer_email, buyer_name, selar_product_name, plan, amount_naira, currency, payment_status, status, reconciliation_status, is_recurring, error_details, transaction_timestamp, processed_timestamp, redeemed_by_user_id, created_at"
            )
            .order("created_at", { ascending: false })
            .limit(100),
        ]);

        if (syncStateErr || ordersErr) {
          return new Response(
            JSON.stringify({
              error: `Database tables not ready: ${syncStateErr?.message || ordersErr?.message}. Please run both Selar SQL migrations in Supabase SQL Editor.`,
            }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
          );
        }

        const list = orders || [];
        const stats = {
          total: list.length,
          successful: list.filter((o: any) => o.payment_status === "successful").length,
          pending: list.filter((o: any) => o.payment_status === "pending").length,
          failed: list.filter((o: any) => o.payment_status === "failed" || o.payment_status === "cancelled").length,
          unmatched: list.filter((o: any) => o.reconciliation_status === "unmatched").length,
          unprocessed: list.filter((o: any) => o.status === "paid" && o.payment_status === "successful").length,
          refunded: list.filter((o: any) => o.payment_status === "refunded" || o.payment_status === "reversed").length,
          activations: list.filter((o: any) => o.status === "redeemed" && !o.is_recurring).length,
          renewals: list.filter((o: any) => o.status === "redeemed" && o.is_recurring).length,
        };

        return new Response(JSON.stringify({ syncState, stats, orders: list }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      if (action === "admin_reconcile") {
        const orderId = String(body.orderId || "").trim();
        const targetEmail = String(body.targetEmail || "").trim().toLowerCase();
        if (!orderId || !targetEmail) {
          return new Response(JSON.stringify({ error: "orderId and targetEmail are required" }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 400,
          });
        }

        const { data: order } = await supabaseAdmin
          .from("selar_orders")
          .select("*")
          .eq("id", orderId)
          .maybeSingle();

        if (!order) {
          return new Response(JSON.stringify({ error: "Order not found" }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 404,
          });
        }
        if (order.payment_status !== "successful" || order.currency !== "NGN") {
          return new Response(
            JSON.stringify({ error: "Cannot reconcile an unverified, non-NGN, or non-successful payment." }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
          );
        }
        const plan =
          Number(order.amount_naira) === 15000
            ? "business_monthly"
            : Number(order.amount_naira) === 3000
              ? "basic_monthly"
              : null;
        if (!plan) {
          return new Response(
            JSON.stringify({ error: "Order amount does not match Basic (₦3,000) or Business (₦15,000)." }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
          );
        }

        const targetUserId = await findRovaUserIdByEmail(supabaseAdmin, targetEmail);
        if (!targetUserId) {
          return new Response(
            JSON.stringify({ error: `No ROVA user found for ${targetEmail}` }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 404 }
          );
        }

        await activateOrExtendSubscription(
          supabaseAdmin,
          targetUserId,
          plan,
          Number(order.amount_naira),
          order.selar_order_ref
        );

        await supabaseAdmin
          .from("selar_orders")
          .update({
            status: "redeemed",
            reconciliation_status: "manual_reconciled",
            redeemed_by_user_id: targetUserId,
            redeemed_at: new Date().toISOString(),
            processed_timestamp: new Date().toISOString(),
            reconciled_by_admin_id: authData.user.id,
            error_details: null,
          })
          .eq("id", order.id);

        return new Response(JSON.stringify({ success: true, plan, userId: targetUserId }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }
    }

    // ---------------------------------------------------------------
    // SYNC ACTION (On-demand from /selar/activate or scheduled cron)
    // ---------------------------------------------------------------
    const { data: syncState } = await supabaseAdmin
      .from("selar_sync_state")
      .select("*")
      .eq("id", "default")
      .maybeSingle();

    const now = Date.now();
    // 1. Cooldown check (4s) to prevent excessive Gmail requests during 3-5s frontend polling
    if (syncState?.last_success_at && now - new Date(syncState.last_success_at).getTime() < 4000) {
      return new Response(
        JSON.stringify({ success: true, throttled: true, lastSuccessAt: syncState.last_success_at }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
    }

    // 2. Overlap lock (90s stale-lock recovery)
    if (
      syncState?.is_running &&
      syncState?.lock_acquired_at &&
      now - new Date(syncState.lock_acquired_at).getTime() < 90000
    ) {
      return new Response(
        JSON.stringify({ success: true, skipped: true, reason: "sync_already_in_progress" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
    }

    await supabaseAdmin
      .from("selar_sync_state")
      .upsert({
        id: "default",
        is_running: true,
        lock_acquired_at: new Date().toISOString(),
        last_sync_started_at: new Date().toISOString(),
      });

    try {
      const ENCRYPTION_SECRET =
        Deno.env.get("ENCRYPTION_KEY") ||
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
        "default_fallback_secret_key_rova_32_chars";
      const clientId = Deno.env.get("GMAIL_CLIENT_ID");
      const clientSecret = Deno.env.get("GMAIL_CLIENT_SECRET");

      if (!clientId || !clientSecret) {
        throw new Error("Missing GMAIL_CLIENT_ID or GMAIL_CLIENT_SECRET");
      }

      // Prefer dedicated Selar merchant Gmail token; fallback to admin bank_email_sync_settings
      let encryptedMerchantToken: string | null = syncState?.merchant_refresh_token || null;

      if (!encryptedMerchantToken) {
        const { data: settingsRows } = await supabaseAdmin
          .from("bank_email_sync_settings")
          .select("*")
          .not("refresh_token", "is", null);

        let merchantSetting: any = null;
        if (syncState?.merchant_gmail_account_id) {
          merchantSetting = (settingsRows || []).find(
            (s: any) => s.account_id === syncState.merchant_gmail_account_id
          );
        }
        if (!merchantSetting) {
          for (const s of settingsRows || []) {
            const { data: uData } = await supabaseAdmin.auth.admin.getUserById(s.user_id);
            if (isAdminEmail(uData?.user?.email)) {
              merchantSetting = s;
              break;
            }
          }
        }
        encryptedMerchantToken = merchantSetting?.refresh_token || null;
      }

      if (!encryptedMerchantToken) {
        throw new Error("No Selar merchant Gmail connected yet. Connect it at /app/admin/selar.");
      }

      const decryptedRefreshToken = await decryptText(encryptedMerchantToken, ENCRYPTION_SECRET);
      const tokenRes = await fetchWithBackoff("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: decryptedRefreshToken,
          grant_type: "refresh_token",
        }),
      });
      const tokenData = await tokenRes.json();
      if (!tokenData?.access_token) {
        throw new Error("Failed to refresh merchant Gmail access token");
      }

      // 14-day lookback window so outages never drop orders
      const lookback = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
      const afterDate = `${lookback.getUTCFullYear()}/${String(lookback.getUTCMonth() + 1).padStart(2, "0")}/${String(lookback.getUTCDate()).padStart(2, "0")}`;
      const gmailQuery = encodeURIComponent(`(from:selar.co OR from:selar.com OR selar) after:${afterDate}`);

      let pageToken: string | undefined = undefined;
      let emailsScanned = 0;
      let ordersSaved = 0;

      for (let page = 0; page < 3; page++) {
        const listUrl =
          `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${gmailQuery}&maxResults=25` +
          (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "");
        const listRes = await fetchWithBackoff(listUrl, {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        const listData = await listRes.json();
        if (listData.error) {
          throw new Error(`Gmail API error: ${listData.error.code || listData.error.message}`);
        }

        const messages = listData.messages || [];
        for (const msg of messages) {
          emailsScanned++;

          // Skip if we already processed this exact Gmail message ID
          const { data: alreadyByMsg } = await supabaseAdmin
            .from("selar_orders")
            .select("id")
            .eq("gmail_message_id", msg.id)
            .maybeSingle();
          if (alreadyByMsg) continue;

          const msgRes = await fetchWithBackoff(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=full`,
            { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
          );
          const msgData = await msgRes.json();
          const { plainText, htmlText } = extractEmailBody(msgData.payload);
          const subject =
            (msgData.payload?.headers || []).find(
              (h: any) => String(h.name || "").toLowerCase() === "subject"
            )?.value || "";

          const bodyText = htmlText ? stripHtml(htmlText) : plainText;
          const parsed = parseSelarEmail(bodyText, subject, msg.id, msgData.internalDate);
          if (!parsed) continue;

          // Handle refunds/reversals against existing orders
          if (parsed.paymentStatus === "refunded" || parsed.paymentStatus === "reversed") {
            await handleRefundOrReversal(supabaseAdmin, parsed.orderRef, parsed.paymentStatus);
            continue;
          }

          // Check idempotency by Selar order reference
          const { data: existingOrder } = await supabaseAdmin
            .from("selar_orders")
            .select("id")
            .eq("selar_order_ref", parsed.orderRef)
            .maybeSingle();
          if (existingOrder) continue;

          const isValidPayment =
            parsed.paymentStatus === "successful" &&
            !parsed.validationError &&
            Boolean(parsed.plan) &&
            Boolean(parsed.buyerEmail);

          let matchedUserId: string | null = null;
          let finalStatus: "paid" | "redeemed" | "cancelled" = "paid";
          let reconciliationStatus = "pending";
          let errorDetails = parsed.validationError;

          if (parsed.paymentStatus === "pending" || parsed.paymentStatus === "failed" || parsed.paymentStatus === "cancelled") {
            finalStatus = "cancelled";
            reconciliationStatus = "ignored";
            errorDetails = `Payment status: ${parsed.paymentStatus}`;
          } else if (!isValidPayment) {
            reconciliationStatus = "unmatched";
          } else {
            matchedUserId = await findRovaUserIdByEmail(supabaseAdmin, parsed.buyerEmail);
            if (matchedUserId && parsed.plan) {
              await activateOrExtendSubscription(
                supabaseAdmin,
                matchedUserId,
                parsed.plan,
                parsed.amountNaira,
                parsed.orderRef
              );
              finalStatus = "redeemed";
              reconciliationStatus = "matched";
            } else {
              // Valid payment, buyer hasn't signed up yet -> wait for /selar/activate or signup
              finalStatus = "paid";
              reconciliationStatus = "unmatched";
              errorDetails = "Awaiting customer signup or email match";
            }
          }

          const { error: insertErr } = await supabaseAdmin.from("selar_orders").insert({
            selar_order_ref: parsed.orderRef,
            selar_product_id: parsed.productId,
            selar_product_name: parsed.productName,
            buyer_email: parsed.buyerEmail || "unknown@unmatched.local",
            buyer_name: parsed.buyerName,
            plan: parsed.plan || "basic_monthly",
            amount_naira: parsed.amountNaira,
            currency: parsed.currency,
            is_recurring: parsed.isRenewal,
            status: finalStatus,
            source: "email",
            payment_status: parsed.paymentStatus,
            reconciliation_status: reconciliationStatus,
            transaction_timestamp: parsed.transactionTimestamp,
            processed_timestamp: finalStatus === "redeemed" ? new Date().toISOString() : null,
            error_details: errorDetails,
            gmail_message_id: msg.id,
            redeemed_by_user_id: matchedUserId,
            redeemed_at: finalStatus === "redeemed" ? new Date().toISOString() : null,
          });

          if (!insertErr || insertErr.code === "23505") {
            ordersSaved++;
          }
        }

        pageToken = listData.nextPageToken;
        if (!pageToken) break;
      }

      await supabaseAdmin
        .from("selar_sync_state")
        .update({
          is_running: false,
          last_success_at: new Date().toISOString(),
          last_error_message: null,
          last_emails_scanned: emailsScanned,
          last_orders_saved: ordersSaved,
        })
        .eq("id", "default");

      return new Response(
        JSON.stringify({ success: true, emailsScanned, ordersSaved }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
    } catch (syncErr: any) {
      await supabaseAdmin
        .from("selar_sync_state")
        .update({
          is_running: false,
          last_error_at: new Date().toISOString(),
          last_error_message: syncErr?.message || "Sync failed",
        })
        .eq("id", "default");
      throw syncErr;
    }
  } catch (err: any) {
    console.error("selar-email-sync error:", err);
    return new Response(JSON.stringify({ success: false, error: err?.message || "Sync error" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});

