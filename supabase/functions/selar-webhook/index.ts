import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-selar-signature, selar-signature, x-selar-secret",
};

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

async function computeHmacSha256Hex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function resolvePlan(productId: string, productName: string, amountNaira: number): "basic_monthly" | "business_monthly" {
  const basicProductId = (Deno.env.get("SELAR_BASIC_PRODUCT_ID") ?? "").trim();
  const businessProductId = (Deno.env.get("SELAR_BUSINESS_PRODUCT_ID") ?? "").trim();

  if (businessProductId && productId === businessProductId) return "business_monthly";
  if (basicProductId && productId === basicProductId) return "basic_monthly";

  if (amountNaira >= 15000 || /business/i.test(productName)) {
    return "business_monthly";
  }
  return "basic_monthly";
}

async function activateOrExtendUserSubscription(
  supabaseAdmin: any,
  userId: string,
  plan: "basic_monthly" | "business_monthly",
  amountNaira: number,
  orderRef: string
) {
  const now = new Date();

  // Check existing active subscription for this user to extend by +30 days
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

  if (existingSub) {
    // Update existing active subscription in-place (handles recurring monthly renewals seamlessly)
    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("rova_subscriptions")
      .update({
        plan,
        amount: amountNaira,
        payment_type: "recurring",
        billing_interval: "monthly",
        status: "active",
        payment_reference: `SELAR_${orderRef}`,
        payment_date: now.toISOString(),
        last_payment_date: now.toISOString(),
        access_expires_at: newExpiry.toISOString(),
        next_payment_date: nextPaymentDate,
      })
      .eq("id", existingSub.id)
      .select()
      .single();

    if (updateErr) throw updateErr;

    await supabaseAdmin.from("rova_payment_history").upsert(
      {
        user_id: userId,
        subscription_id: updated.id,
        payment_type: "recurring",
        billing_interval: "monthly",
        plan,
        amount: amountNaira,
        currency: "NGN",
        status: "success",
        payment_reference: `SELAR_${orderRef}`,
      },
      { onConflict: "payment_reference" }
    );

    return updated;
  }

  // Create fresh subscription row
  const { data: inserted, error: insertErr } = await supabaseAdmin
    .from("rova_subscriptions")
    .insert({
      user_id: userId,
      plan,
      amount: amountNaira,
      payment_type: "recurring",
      billing_interval: "monthly",
      status: "active",
      payment_reference: `SELAR_${orderRef}`,
      payment_date: now.toISOString(),
      last_payment_date: now.toISOString(),
      start_date: now.toISOString().split("T")[0],
      access_expires_at: newExpiry.toISOString(),
      next_payment_date: nextPaymentDate,
    })
    .select()
    .single();

  if (insertErr) throw insertErr;

  await supabaseAdmin.from("rova_payment_history").upsert(
    {
      user_id: userId,
      subscription_id: inserted.id,
      payment_type: "recurring",
      billing_interval: "monthly",
      plan,
      amount: amountNaira,
      currency: "NGN",
      status: "success",
      payment_reference: `SELAR_${orderRef}`,
    },
    { onConflict: "payment_reference" }
  );

  return inserted;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const rawBody = await req.text();
    const webhookSecret = (Deno.env.get("SELAR_WEBHOOK_SECRET") ?? "").trim();

    if (webhookSecret) {
      const sigHeader = (
        req.headers.get("x-selar-signature") ||
        req.headers.get("selar-signature") ||
        ""
      ).trim().toLowerCase();
      const staticSecret = (
        req.headers.get("x-selar-secret") ||
        new URL(req.url).searchParams.get("secret") ||
        ""
      ).trim();

      const expectedSig = (await computeHmacSha256Hex(webhookSecret, rawBody)).toLowerCase();
      const validSig = sigHeader && timingSafeEqual(sigHeader, expectedSig);
      const validStatic = staticSecret && timingSafeEqual(staticSecret, webhookSecret);

      if (!validSig && !validStatic) {
        return new Response(JSON.stringify({ error: "Invalid Selar webhook signature" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 401,
        });
      }
    }

    const payload = JSON.parse(rawBody || "{}");
    const data = payload.data && typeof payload.data === "object" ? payload.data : payload;
    const eventName = String(payload.event || data.event || "order.completed").toLowerCase();

    const orderRef = String(
      data.order_id ||
        data.transaction_reference ||
        data.reference ||
        data.id ||
        payload.order_id ||
        ""
    ).trim();

    if (!orderRef) {
      return new Response(JSON.stringify({ error: "Missing Selar order reference" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Handle refund / subscription cancellation events
    if (eventName.includes("refund") || eventName.includes("cancel") || eventName.includes("expired")) {
      const nextStatus = eventName.includes("refund") ? "refunded" : "cancelled";
      await supabaseAdmin
        .from("selar_orders")
        .update({ status: nextStatus })
        .eq("selar_order_ref", orderRef);

      return new Response(JSON.stringify({ success: true, status: nextStatus }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // Idempotency check: skip if this Selar order/renewal was already processed
    const { data: existingOrder } = await supabaseAdmin
      .from("selar_orders")
      .select("id, status, redeemed_by_user_id")
      .eq("selar_order_ref", orderRef)
      .maybeSingle();

    if (existingOrder) {
      return new Response(
        JSON.stringify({ success: true, duplicate: true, orderId: existingOrder.id }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
    }

    const buyerEmail = String(
      data.customer?.email || data.buyer_email || data.email || payload.email || ""
    )
      .trim()
      .toLowerCase();
    const buyerName = String(
      data.customer?.name || data.buyer_name || data.customer_name || data.name || ""
    ).trim() || null;

    if (!buyerEmail) {
      return new Response(JSON.stringify({ error: "Missing buyer email in Selar payload" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const productId = String(
      data.product?.id || data.product_id || data.items?.[0]?.product_id || ""
    ).trim();
    const productName = String(
      data.product?.name || data.product_name || data.items?.[0]?.product_name || ""
    ).trim();
    const amountNaira = Number(data.amount || data.price || data.total || 0) || 0;
    const currency = String(data.currency || "NGN").toUpperCase();
    const plan = resolvePlan(productId, productName, amountNaira);

    // 1. Save Selar order as 'paid'
    const { data: orderRow, error: insertOrderErr } = await supabaseAdmin
      .from("selar_orders")
      .insert({
        selar_order_ref: orderRef,
        selar_product_id: productId || null,
        selar_product_name: productName || null,
        buyer_email: buyerEmail,
        buyer_name: buyerName,
        plan,
        amount_naira: amountNaira || (plan === "business_monthly" ? 15000 : 3000),
        currency,
        is_recurring: true,
        status: "paid",
        raw_payload: payload,
      })
      .select()
      .single();

    if (insertOrderErr) throw insertOrderErr;

    // 2. Check if this buyer already has a linked ROVA user (for automatic recurring renewals!)
    let targetUserId: string | null = null;

    const { data: priorOrder } = await supabaseAdmin
      .from("selar_orders")
      .select("redeemed_by_user_id")
      .ilike("buyer_email", buyerEmail)
      .not("redeemed_by_user_id", "is", null)
      .order("redeemed_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (priorOrder?.redeemed_by_user_id) {
      targetUserId = priorOrder.redeemed_by_user_id;
    } else {
      // Fallback: check if a ROVA auth user already exists with this email
      const { data: userList } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      const matchedUser = (userList?.users || []).find(
        (u: any) => String(u.email || "").toLowerCase() === buyerEmail
      );
      if (matchedUser) targetUserId = matchedUser.id;
    }

    // 3. If user exists, activate/extend +30 days immediately (no activation link visit needed!)
    if (targetUserId) {
      await activateOrExtendUserSubscription(
        supabaseAdmin,
        targetUserId,
        plan,
        orderRow.amount_naira,
        orderRef
      );

      await supabaseAdmin
        .from("selar_orders")
        .update({
          status: "redeemed",
          redeemed_by_user_id: targetUserId,
          redeemed_at: new Date().toISOString(),
        })
        .eq("id", orderRow.id);

      return new Response(
        JSON.stringify({
          success: true,
          autoActivated: true,
          userId: targetUserId,
          plan,
          orderRef,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
    }

    // New user: saved as 'paid' waiting for them to sign up / visit /selar/activate
    return new Response(
      JSON.stringify({
        success: true,
        autoActivated: false,
        pendingSignup: true,
        plan,
        orderRef,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (err: any) {
    console.error("selar-webhook error:", err);
    return new Response(JSON.stringify({ error: err.message || "Webhook processing failed" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
