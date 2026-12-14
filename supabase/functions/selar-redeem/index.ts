import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function activateOrExtendUserSubscription(
  supabaseAdmin: any,
  userId: string,
  plan: "basic_monthly" | "business_monthly",
  amountNaira: number,
  orderRef: string
) {
  const now = new Date();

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
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return new Response(JSON.stringify({ success: false, error: "Authentication required" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !authData?.user) {
      return new Response(JSON.stringify({ success: false, error: "Invalid session" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const user = authData.user;
    const userEmail = String(user.email || "").trim().toLowerCase();
    const body = await req.json().catch(() => ({}));
    const orderRef = String(body.orderRef || "").trim();
    const selarEmail = String(body.selarEmail || "").trim().toLowerCase();
    const silentCheck = Boolean(body.silentCheck);

    let pendingOrders: any[] = [];

    if (orderRef) {
      // Explicit claim with Order Reference + matching buyer email (if different from ROVA email)
      const emailToMatch = selarEmail || userEmail;
      const { data: matched, error: qErr } = await supabaseAdmin
        .from("selar_orders")
        .select("*")
        .eq("selar_order_ref", orderRef)
        .ilike("buyer_email", emailToMatch)
        .eq("status", "paid")
        .eq("payment_status", "successful")
        .eq("currency", "NGN");

      if (qErr) throw qErr;
      pendingOrders = matched || [];
    } else if (userEmail) {
      // Automatic claim by logged-in user's verified email
      const { data: matched, error: qErr } = await supabaseAdmin
        .from("selar_orders")
        .select("*")
        .ilike("buyer_email", userEmail)
        .eq("status", "paid")
        .eq("payment_status", "successful")
        .eq("currency", "NGN")
        .order("created_at", { ascending: true });

      if (qErr) throw qErr;
      pendingOrders = matched || [];
    }

    if (!pendingOrders.length) {
      if (silentCheck) {
        return new Response(JSON.stringify({ success: false, found: false }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }
      return new Response(
        JSON.stringify({
          success: false,
          found: false,
          error:
            "No unredeemed Selar payment found yet for this email. If you just paid, wait a few seconds and try again, or enter your Selar purchase email and Order ID.",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 404 }
      );
    }

    let latestSubscription: any = null;
    let latestPlan: string = pendingOrders[0].plan;
    let redeemedCount = 0;

    for (const order of pendingOrders) {
      const amt = Number(order.amount_naira);
      if (amt !== 3000 && amt !== 15000) continue;

      // Atomic guard: only claim if still 'paid' and 'successful'
      const { data: claimed, error: claimErr } = await supabaseAdmin
        .from("selar_orders")
        .update({
          status: "redeemed",
          reconciliation_status: "matched",
          redeemed_by_user_id: user.id,
          redeemed_at: new Date().toISOString(),
          processed_timestamp: new Date().toISOString(),
          error_details: null,
        })
        .eq("id", order.id)
        .eq("status", "paid")
        .eq("payment_status", "successful")
        .select()
        .maybeSingle();

      if (claimErr) throw claimErr;
      if (!claimed) continue;

      latestSubscription = await activateOrExtendUserSubscription(
        supabaseAdmin,
        user.id,
        claimed.plan,
        Number(claimed.amount_naira) || (claimed.plan === "business_monthly" ? 15000 : 3000),
        claimed.selar_order_ref
      );
      latestPlan = claimed.plan;
      redeemedCount++;
    }

    if (redeemedCount === 0) {
      return new Response(
        JSON.stringify({ success: false, error: "Order was already redeemed." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 409 }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        found: true,
        redeemedCount,
        plan: latestPlan,
        subscription: latestSubscription,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (err: any) {
    console.error("selar-redeem error:", err);
    return new Response(JSON.stringify({ success: false, error: err.message || "Redemption failed" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});

