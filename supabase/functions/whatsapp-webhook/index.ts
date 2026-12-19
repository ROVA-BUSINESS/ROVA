// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const WHATSAPP_CONVERSATION_TITLE = "WhatsApp AI";
const MAX_HISTORY_MESSAGES = 12;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);

  // ── 1. Webhook Verification (GET request from Meta / WhatsApp) ─────────────
  if (req.method === "GET") {
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    const VERIFY_TOKEN = Deno.env.get("WHATSAPP_VERIFY_TOKEN") || "rova-whatsapp-webhook-2026";

    if (mode === "subscribe" && (token === VERIFY_TOKEN || token === "rova-whatsapp-webhook-2026")) {
      console.log("WhatsApp Webhook verified successfully.");
      return new Response(challenge, { status: 200 });
    }
    return new Response("Forbidden", { status: 403 });
  }

  // ── 2. Webhook Event Handler (POST request) ────────────────────────────────
  try {
    const body = await req.json();
    const entry = body.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;
    const message = value?.messages?.[0];

    if (!message) {
      return new Response(JSON.stringify({ status: "ignored_no_message" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const wamid = message.id;
    const fromNumber = message.from || "";
    const messageType = message.type; // 'text' | 'image' | 'audio' | 'voice' | 'document' | 'interactive'

    console.log(`[WhatsApp Webhook Received] From: ${fromNumber} | Type: ${messageType}`);

    const PHONE_NUMBER_ID = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") || Deno.env.get("PHONE_NUMBER_ID");
    const WHATSAPP_ACCESS_TOKEN = Deno.env.get("WHATSAPP_ACCESS_TOKEN") || Deno.env.get("WHATSAPP_TOKEN");
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey =
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
      Deno.env.get("SERVICE_ROLE_KEY") ||
      Deno.env.get("SUPABASE_ANON_KEY") ||
      "";
    const supabaseClient = createClient(supabaseUrl, serviceRoleKey);

    if (!WHATSAPP_ACCESS_TOKEN) {
      console.warn("⚠️ WHATSAPP_ACCESS_TOKEN secret is not set in Supabase. Messages cannot be sent back to WhatsApp.");
    }

    // Show typing indicator immediately
    await sendTypingIndicator(PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN, wamid);

    // ── Handle WhatsApp Flow Completion (New User Onboarding) ────────────────
    if (messageType === "interactive" && message.interactive?.type === "nfm_reply") {
      const responseJson = JSON.parse(message.interactive.nfm_reply.response_json || "{}");
      console.log("[Rova Flow Completed]", responseJson);

      const {
        full_name,
        email,
        phone_number,
        id_type,
        id_number,
        business_name,
        business_email,
        business_phone,
        registration_type,
        registration_number,
        business_logo_link,
        password,
      } = responseJson;

      const { data: newUser, error: authError } = await supabaseClient.auth.admin.createUser({
        email,
        password,
        phone: phone_number,
        email_confirm: true,
      });

      if (authError) {
        console.error("[Rova Flow] Auth error:", authError.message);
        await sendWhatsAppMessage(
          fromNumber,
          `❌ Registration failed: ${authError.message}. Please try again or visit https://www.rovabusiness.com`,
          WHATSAPP_ACCESS_TOKEN,
          PHONE_NUMBER_ID
        );
        return new Response(JSON.stringify({ status: "flow_auth_error" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      const newUserId = newUser.user.id;
      await supabaseClient.from("business_profiles").insert({
        user_id: newUserId,
        full_name,
        phone_number,
        id_type,
        id_number,
        business_name,
        business_email,
        business_phone,
        registration_type,
        registration_number,
        business_logo_link,
        terms_accepted: true,
        source: "whatsapp_flow",
      });

      await supabaseClient
        .from("profiles")
        .upsert({ id: newUserId, full_name, business_name, phone: business_phone || phone_number || fromNumber });

      await sendWhatsAppMessage(
        fromNumber,
        `🎉 Welcome to Rova, ${full_name}!\n\n` +
          `Your account has been created successfully.\n` +
          `Business: ${business_name}\n\n` +
          `📲 Log in at https://www.rovabusiness.com to access your dashboard.\n\n` +
          `You can also message ROVA AI right here on WhatsApp to record expenses, check profits, ask tax questions, and more!`,
        WHATSAPP_ACCESS_TOKEN,
        PHONE_NUMBER_ID
      );

      return new Response(JSON.stringify({ status: "flow_completed" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // ── Single Identity Lookup (Shared User / Business Account) ──────────────
    const userId = await resolveUserByPhone(supabaseClient, fromNumber);
    if (!userId) {
      console.log(`[WhatsApp Webhook] Unlinked phone number ${fromNumber}. Sending setup prompt.`);
      await sendWhatsAppMessage(
        fromNumber,
        "⚠️ Welcome to ROVA! Your WhatsApp phone number is not linked to a ROVA account yet.\n\n📲 Please log in to https://www.rovabusiness.com, go to Settings → Business Profile, and save your WhatsApp phone number to connect directly to ROVA AI.",
        WHATSAPP_ACCESS_TOKEN,
        PHONE_NUMBER_ID
      );
      return new Response(JSON.stringify({ status: "user_not_found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // ── Plan Gate: WhatsApp AI is only available on the ₦15k Business plan ───
    const planAccess = await checkWhatsAppPlanAccess(supabaseClient, userId);
    if (!planAccess.allowed) {
      console.log(`[WhatsApp Webhook] Blocked user ${userId} on plan "${planAccess.plan}"`);
      await sendWhatsAppMessage(
        fromNumber,
        `🔒 WhatsApp AI is available on the *ROVA Business plan* (₦15,000/month or ₦500/day) and is not included on the ₦3,000 Basic plan.\n\nUpgrade your workspace in Billing to message ROVA AI, send voice notes, and scan receipts directly on WhatsApp:\n🔗 https://www.rovabusiness.com/app/billing`,
        WHATSAPP_ACCESS_TOKEN,
        PHONE_NUMBER_ID
      );
      return new Response(JSON.stringify({ status: "plan_upgrade_required", plan: planAccess.plan }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY");
    const PADDLE_OCR_URL = Deno.env.get("PADDLE_OCR_URL");
    const OCR_SPACE_API_KEY = Deno.env.get("OCR_SPACE_API_KEY") || "helloworld";
    const WHISPER_SERVICE_URL = Deno.env.get("WHISPER_SERVICE_URL");

    let extractedText = "";
    let uploadedDocUrl = "";
    let uploadedDocFileName = "";

    // ── Step A: Multi-Modal Input Extraction ─────────────────────────────────
    if (messageType === "text") {
      extractedText = message.text?.body || "";
    } else if (messageType === "interactive") {
      extractedText =
        message.interactive?.button_reply?.title ||
        message.interactive?.list_reply?.title ||
        "";
    } else if (messageType === "image") {
      const imageId = message.image?.id;
      if (imageId && WHATSAPP_ACCESS_TOKEN) {
        const imgBlob = await downloadWhatsAppMedia(imageId, WHATSAPP_ACCESS_TOKEN);
        if (imgBlob) {
          uploadedDocFileName = "receipt_image.jpg";
          uploadedDocUrl = await uploadInboundMedia(supabaseClient, userId, imgBlob, "image/jpeg", `inbound_${Date.now()}.jpg`);

          if (message.image?.caption) extractedText = message.image.caption;

          if (PADDLE_OCR_URL) {
            try {
              const ocrRes = await fetch(PADDLE_OCR_URL, {
                method: "POST",
                headers: { "Content-Type": "application/octet-stream" },
                body: imgBlob,
              });
              const ocrData = await ocrRes.json();
              extractedText = ocrData.text || ocrData.extracted_text || extractedText;
            } catch (err) {
              console.error("PaddleOCR call failed:", err);
            }
          }

          if (!extractedText) {
            extractedText = await runOcrSpace(imgBlob, "image/jpeg", "JPG", OCR_SPACE_API_KEY);
          }

          if (!extractedText && OPENAI_API_KEY) {
            const base64Img = safeArrayBufferToBase64(imgBlob);
            const visionRes = await fetch("https://api.openai.com/v1/chat/completions", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${OPENAI_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "user",
                    content: [
                      { type: "text", text: "Transcribe all text from this receipt/document image clearly. List items, amounts, merchant name, date, and total." },
                      { type: "image_url", image_url: { url: `data:image/jpeg;base64,${base64Img}` } },
                    ],
                  },
                ],
              }),
            });
            const visionData = await visionRes.json();
            extractedText = visionData.choices?.[0]?.message?.content || extractedText;
          }
        }
      }
    } else if (messageType === "document") {
      const docId = message.document?.id;
      const docFileName = message.document?.filename || "document.pdf";
      const docMimeType = message.document?.mime_type || "application/pdf";
      const docCaption = message.document?.caption || "";

      if (docId && WHATSAPP_ACCESS_TOKEN) {
        const docBuffer = await downloadWhatsAppMedia(docId, WHATSAPP_ACCESS_TOKEN);
        if (docBuffer) {
          const ext = docFileName.includes(".") ? docFileName.split(".").pop() : "pdf";
          const safeName = `inbound_${Date.now()}_${docFileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
          uploadedDocFileName = docFileName;
          uploadedDocUrl = await uploadInboundMedia(supabaseClient, userId, docBuffer, docMimeType, safeName);

          extractedText = await runOcrSpace(docBuffer, docMimeType, (ext || "PDF").toUpperCase(), OCR_SPACE_API_KEY);
          if (docCaption) {
            extractedText = extractedText ? `${extractedText}\n\nNote: ${docCaption}` : docCaption;
          }
        }
      }
    } else if (messageType === "audio" || messageType === "voice") {
      const audioId = message.audio?.id || message.voice?.id;
      if (audioId && WHATSAPP_ACCESS_TOKEN) {
        const audioBuffer = await downloadWhatsAppMedia(audioId, WHATSAPP_ACCESS_TOKEN);
        if (audioBuffer) {
          extractedText = await transcribeAudio(audioBuffer, {
            WHISPER_SERVICE_URL,
            GROQ_API_KEY,
            OPENAI_API_KEY,
            HF_API_TOKEN: Deno.env.get("HF_API_TOKEN"),
          });
        }
      }
    }

    if (!extractedText.trim()) {
      const isVoice = messageType === "audio" || messageType === "voice";
      const helpMsg = isVoice
        ? "🎙️ ROVA received your voice note, but couldn't hear it clearly. Please try again or send a text message (e.g. 'Sold goods for ₦25,000')."
        : "📷 ROVA could not read text from that file clearly. Please try a clearer photo or type the message in text.";

      await sendWhatsAppMessage(fromNumber, helpMsg, WHATSAPP_ACCESS_TOKEN, PHONE_NUMBER_ID);
      return new Response(JSON.stringify({ status: "extraction_empty" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // ── Step B: Load WhatsApp Chat History & Handle Pending Large-Tx Confirm ─
    const convoState = await loadWhatsAppConversation(supabaseClient, userId);
    const trimmedInput = extractedText.trim();

    let agentData: any = null;
    let agentError: any = null;
    let pendingTransactionsToStore: any[] | null = null;

    if (convoState.pendingTransactions?.length && /^(yes|y|confirm|confirmed|ok|okay|proceed|record|record it)$/i.test(trimmedInput)) {
      const res = await supabaseClient.functions.invoke("ai-chat", {
        body: {
          confirmed: true,
          pendingTransactions: convoState.pendingTransactions,
          userId,
          source: "whatsapp",
          context: { userId, source: "whatsapp" },
        },
      });
      agentData = res.data;
      agentError = res.error;
    } else if (convoState.pendingTransactions?.length && /^(no|n|cancel|stop|abort)$/i.test(trimmedInput)) {
      agentData = { reply: "❌ Cancelled. That transaction was not recorded." };
    } else {
      const userPrompt = uploadedDocUrl
        ? `[BUSINESS DOCUMENT UPLOADED]\nFilename: ${uploadedDocFileName}\nDocument URL: ${uploadedDocUrl}\n\nDocument Content:\n${trimmedInput}`
        : trimmedInput;

      console.log(`[WhatsApp Webhook -> ROVA AI] User ${userId}: "${trimmedInput}"`);

      const res = await supabaseClient.functions.invoke("ai-chat", {
        body: {
          messages: [...convoState.historyMessages, { role: "user", content: userPrompt }],
          userId,
          source: "whatsapp",
          context: {
            userId,
            source: "whatsapp",
            documentUrl: uploadedDocUrl,
            documentFileName: uploadedDocFileName,
          },
        },
      });
      agentData = res.data;
      agentError = res.error;

      if (agentData?.requiresConfirmation && Array.isArray(agentData.pendingTransactions)) {
        pendingTransactionsToStore = agentData.pendingTransactions;
      }
    }

    // ── Step C: Format & Send Result Back to WhatsApp ────────────────────────
    let replyText = typeof agentData?.reply === "string" ? agentData.reply.trim() : "";

    if (!replyText && Array.isArray(agentData?.recordedTransactions) && agentData.recordedTransactions.length > 0) {
      const lines = agentData.recordedTransactions.map((tx: any) => {
        const kind = tx.type === "income" ? "Income" : tx.type === "transfer" ? "Transfer" : "Expense";
        const cat = tx.ai_category ? ` (${tx.ai_category})` : "";
        return `• ${kind}: ₦${Math.round(Number(tx.amount) || 0).toLocaleString("en-NG")} — ${tx.description}${cat} [${tx.date}]`;
      });
      replyText = `✅ Recorded in ROVA:\n${lines.join("\n")}`;
    }

    if (agentError || !replyText) {
      console.error("[WhatsApp Webhook] Error from ai-chat:", agentError || agentData);
      replyText = agentError?.message
        ? `⚠️ ROVA AI Error: ${agentError.message}`
        : (agentData?.error || "ROVA AI could not process your request. Please try again.");
    }

    // Persist turn in chat_conversations so follow-ups keep context
    await saveWhatsAppConversation(supabaseClient, convoState, userId, trimmedInput, replyText, pendingTransactionsToStore);

    if (agentData?.documentToSend?.url) {
      await sendWhatsAppDocument(
        fromNumber,
        agentData.documentToSend.url,
        agentData.documentToSend.fileName || "ROVA_Document.pdf",
        agentData.documentToSend.caption || "",
        WHATSAPP_ACCESS_TOKEN,
        PHONE_NUMBER_ID
      );
    }

    const formattedReply = formatForWhatsApp(`${replyText}\n\n📲 Dashboard: https://www.rovabusiness.com`);
    await sendWhatsAppMessage(fromNumber, formattedReply, WHATSAPP_ACCESS_TOKEN, PHONE_NUMBER_ID);

    return new Response(
      JSON.stringify({ success: true, extractedText, reply: replyText }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error: any) {
    console.error("WhatsApp webhook error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});

async function resolveUserByPhone(supabaseClient: any, fromNumber: string): Promise<string | null> {
  const cleanPhone = fromNumber.replace(/\D/g, "");
  if (!cleanPhone) return null;
  const withPlus = `+${cleanPhone}`;
  const localPhone = cleanPhone.startsWith("234") ? `0${cleanPhone.slice(3)}` : cleanPhone;
  const last10 = cleanPhone.slice(-10);

  const candidateIds = new Set<string>();

  const { data: profiles } = await supabaseClient
    .from("profiles")
    .select("id, phone, updated_at")
    .or(`phone.eq.${cleanPhone},phone.eq.${withPlus},phone.eq.${localPhone},phone.ilike.%${last10}%`)
    .limit(10);

  for (const p of profiles || []) {
    if (p?.id) candidateIds.add(p.id);
  }

  const { data: bizRows } = await supabaseClient
    .from("business_profiles")
    .select("user_id, business_phone, phone_number")
    .or(
      `business_phone.eq.${cleanPhone},business_phone.eq.${withPlus},business_phone.eq.${localPhone},` +
      `phone_number.eq.${cleanPhone},phone_number.eq.${withPlus},phone_number.eq.${localPhone},` +
      `business_phone.ilike.%${last10}%,phone_number.ilike.%${last10}%`
    )
    .limit(10);

  for (const b of bizRows || []) {
    if (b?.user_id) candidateIds.add(b.user_id);
  }

  const ids = Array.from(candidateIds);
  if (ids.length === 0) return null;
  if (ids.length === 1) return ids[0];

  // Multiple accounts share this phone number: pick the active account with real data (employees/transactions/subscription)
  const scored = await Promise.all(
    ids.map(async (uid) => {
      const [empRes, txRes, subRes] = await Promise.allSettled([
        supabaseClient.from("employees").select("id", { count: "exact", head: true }).eq("user_id", uid),
        supabaseClient.from("transactions").select("id", { count: "exact", head: true }).eq("user_id", uid),
        supabaseClient.from("rova_subscriptions").select("plan, status").eq("user_id", uid).eq("status", "active").limit(1),
      ]);
      const empCount = empRes.status === "fulfilled" ? Number(empRes.value.count || 0) : 0;
      const txCount = txRes.status === "fulfilled" ? Number(txRes.value.count || 0) : 0;
      const hasSub = subRes.status === "fulfilled" && Array.isArray(subRes.value.data) && subRes.value.data.length > 0 ? 1 : 0;
      return { uid, score: hasSub * 1000 + empCount * 50 + txCount };
    })
  );

  scored.sort((a, b) => b.score - a.score);
  console.log(`[WhatsApp Webhook] Multiple accounts matched phone ${fromNumber}; selected ${scored[0].uid} (score ${scored[0].score})`);
  return scored[0].uid;
}

const BUSINESS_PLANS = new Set(["business_daily", "business_monthly", "enterprise"]);
const DEV_EMAILS = new Set(["kola.victor14@gmail.com", "davidomoniyi33@gmail.com"]);

async function checkWhatsAppPlanAccess(
  supabaseClient: any,
  userId: string
): Promise<{ allowed: boolean; plan: string }> {
  try {
    const { data: sub } = await supabaseClient
      .from("rova_subscriptions")
      .select("plan, status, payment_reference, access_expires_at, next_payment_date")
      .eq("user_id", userId)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const ref = String(sub?.payment_reference || "").trim().toUpperCase();
    if (ref === "DEV_BYPASS_2026" || ref === "ROVA_DEV_FREE" || ref === "DEV_AUTO_BYPASS") {
      return { allowed: true, plan: sub?.plan || "business_monthly" };
    }
    if (ref === "DEV_BYPASS_3K") {
      return { allowed: false, plan: "basic_monthly" };
    }

    // Check whitelisted developer emails only if they don't explicitly hold an active Basic plan
    if (!sub) {
      const { data: userRes } = await supabaseClient.auth.admin.getUserById(userId);
      const email = String(userRes?.user?.email || "").trim().toLowerCase();
      if (DEV_EMAILS.has(email)) {
        return { allowed: true, plan: "business_monthly" };
      }
      return { allowed: false, plan: "none" };
    }

    let isExpired = false;
    if (sub.access_expires_at) {
      isExpired = new Date(sub.access_expires_at).getTime() < Date.now();
    } else if (sub.next_payment_date) {
      const exp = new Date(sub.next_payment_date);
      exp.setHours(23, 59, 59, 999);
      isExpired = exp.getTime() < Date.now();
    }

    const plan = String(sub.plan || "").toLowerCase();
    if (isExpired) {
      return { allowed: false, plan: `${plan || "unknown"}_expired` };
    }
    return { allowed: BUSINESS_PLANS.has(plan), plan: plan || "none" };
  } catch (err) {
    console.error("[WhatsApp Webhook] Plan access check failed:", err);
    return { allowed: false, plan: "error" };
  }
}

async function loadWhatsAppConversation(supabaseClient: any, userId: string) {
  try {
    const { data: row } = await supabaseClient
      .from("chat_conversations")
      .select("id, messages")
      .eq("user_id", userId)
      .eq("title", WHATSAPP_CONVERSATION_TITLE)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const stored = Array.isArray(row?.messages) ? row.messages : [];
    const lastEntry = stored[stored.length - 1];
    const pendingTransactions =
      Array.isArray(lastEntry?.pendingTransactions) ? lastEntry.pendingTransactions : null;

    const historyMessages = stored
      .filter((m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string" && m.content.trim())
      .slice(-MAX_HISTORY_MESSAGES)
      .map((m: any) => ({ role: m.role, content: m.content }));

    return { id: row?.id || null, stored, historyMessages, pendingTransactions };
  } catch (err) {
    console.warn("[WhatsApp Webhook] Could not load chat history:", err);
    return { id: null, stored: [], historyMessages: [], pendingTransactions: null };
  }
}

async function saveWhatsAppConversation(
  supabaseClient: any,
  convoState: any,
  userId: string,
  userText: string,
  assistantReply: string,
  pendingTransactions: any[] | null
) {
  try {
    const now = new Date().toISOString();
    const assistantMsg: Record<string, any> = {
      role: "assistant",
      content: assistantReply,
      timestamp: now,
    };
    if (pendingTransactions?.length) {
      assistantMsg.pendingTransactions = pendingTransactions;
    }

    const updatedMessages = [
      ...convoState.stored.slice(-30),
      { role: "user", content: userText, timestamp: now },
      assistantMsg,
    ];

    if (convoState.id) {
      await supabaseClient
        .from("chat_conversations")
        .update({ messages: updatedMessages, updated_at: now })
        .eq("id", convoState.id);
    } else {
      await supabaseClient.from("chat_conversations").insert({
        user_id: userId,
        title: WHATSAPP_CONVERSATION_TITLE,
        messages: updatedMessages,
        updated_at: now,
      });
    }
  } catch (err) {
    console.warn("[WhatsApp Webhook] Could not save chat history:", err);
  }
}

function safeArrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, chunk as unknown as number[]);
  }
  return btoa(binary);
}

async function downloadWhatsAppMedia(mediaId: string, accessToken: string): Promise<ArrayBuffer | null> {
  try {
    const mediaRes = await fetch(`https://graph.facebook.com/v20.0/${mediaId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const mediaData = await mediaRes.json();
    if (!mediaData.url) return null;

    const fileRes = await fetch(mediaData.url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return fileRes.ok ? await fileRes.arrayBuffer() : null;
  } catch (err) {
    console.error("Failed downloading WhatsApp media:", err);
    return null;
  }
}

async function uploadInboundMedia(
  supabaseClient: any,
  userId: string,
  buffer: ArrayBuffer,
  contentType: string,
  fileName: string
): Promise<string> {
  try {
    const filePath = `${userId}/${fileName}`;
    await supabaseClient.storage.from("receipts").upload(filePath, buffer, { contentType, upsert: true });
    const { data: signedData } = await supabaseClient.storage.from("receipts").createSignedUrl(filePath, 315360000);
    return signedData?.signedUrl || "";
  } catch (err) {
    console.error("Failed uploading media to storage:", err);
    return "";
  }
}

async function runOcrSpace(buffer: ArrayBuffer, mimeType: string, fileType: string, apiKey: string): Promise<string> {
  try {
    const base64Data = safeArrayBufferToBase64(buffer);
    const formData = new URLSearchParams();
    formData.append("apikey", apiKey);
    formData.append("base64Image", `data:${mimeType};base64,${base64Data}`);
    formData.append("language", "eng");
    formData.append("isTable", "true");
    formData.append("scale", "true");
    formData.append("OCREngine", "2");
    if (fileType) formData.append("filetype", fileType);

    const ocrRes = await fetch("https://api.ocr.space/parse/image", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData.toString(),
    });
    const ocrData = await ocrRes.json();
    if (ocrData.ParsedResults?.length) {
      return ocrData.ParsedResults.map((r: any) => r.ParsedText || "").join("\n").trim();
    }
  } catch (err) {
    console.error("OCR.space call failed:", err);
  }
  return "";
}

async function transcribeAudio(
  audioBuffer: ArrayBuffer,
  keys: { WHISPER_SERVICE_URL?: string; GROQ_API_KEY?: string; OPENAI_API_KEY?: string; HF_API_TOKEN?: string }
): Promise<string> {
  if (keys.WHISPER_SERVICE_URL) {
    try {
      const fd = new FormData();
      fd.append("file", new Blob([audioBuffer], { type: "audio/ogg" }), "voice.ogg");
      const r = await fetch(keys.WHISPER_SERVICE_URL, { method: "POST", body: fd });
      const d = await r.json();
      if (d.text || d.transcript) return d.text || d.transcript;
    } catch (err) {
      console.error("WHISPER_SERVICE_URL failed:", err);
    }
  }

  if (keys.GROQ_API_KEY) {
    for (const model of ["whisper-large-v3", "whisper-large-v3-turbo"]) {
      try {
        const fd = new FormData();
        fd.append("file", new Blob([audioBuffer], { type: "audio/ogg" }), "voice.ogg");
        fd.append("model", model);
        fd.append("language", "en");
        const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
          method: "POST",
          headers: { Authorization: `Bearer ${keys.GROQ_API_KEY}` },
          body: fd,
        });
        if (r.ok) {
          const d = await r.json();
          if (d.text) return d.text;
        }
      } catch (err) {
        console.error(`Groq Whisper (${model}) failed:`, err);
      }
    }
  }

  try {
    const headers: Record<string, string> = { "Content-Type": "audio/ogg" };
    if (keys.HF_API_TOKEN) headers["Authorization"] = `Bearer ${keys.HF_API_TOKEN}`;
    const r = await fetch("https://router.huggingface.co/hf-inference/v1/audio/transcriptions", {
      method: "POST",
      headers,
      body: audioBuffer,
    });
    if (r.ok) {
      const d = await r.json();
      if (d.text) return d.text;
    }
  } catch (err) {
    console.error("HuggingFace Whisper failed:", err);
  }

  if (keys.OPENAI_API_KEY) {
    try {
      const fd = new FormData();
      fd.append("file", new Blob([audioBuffer], { type: "audio/ogg" }), "voice.ogg");
      fd.append("model", "whisper-1");
      const r = await fetch("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${keys.OPENAI_API_KEY}` },
        body: fd,
      });
      const d = await r.json();
      if (d.text) return d.text;
    } catch (err) {
      console.error("OpenAI Whisper failed:", err);
    }
  }

  return "";
}

async function sendTypingIndicator(phoneNumberId?: string, accessToken?: string, wamid?: string) {
  if (!phoneNumberId || !accessToken || !wamid) return;
  try {
    await fetch(`https://graph.facebook.com/v20.0/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        status: "read",
        message_id: wamid,
        typing_indicator: { type: "text" },
      }),
    });
  } catch (err) {
    console.error("Failed sending typing indicator:", err);
  }
}

function formatForWhatsApp(text: string): string {
  return (text || "")
    .replace(/\r\n/g, "\n")
    .replace(/^#{1,6}\s+(.+)$/gm, "*$1*")
    .replace(/\*\*(.+?)\*\*/g, "*$1*")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

function splitWhatsAppChunks(text: string, maxLen = 3800): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > maxLen) {
    let idx = remaining.lastIndexOf("\n", maxLen);
    if (idx < maxLen * 0.4) idx = remaining.lastIndexOf(" ", maxLen);
    if (idx <= 0) idx = maxLen;
    chunks.push(remaining.slice(0, idx).trim());
    remaining = remaining.slice(idx).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function sendWhatsAppMessage(to: string, text: string, accessToken?: string, phoneNumberId?: string) {
  const pid = phoneNumberId || Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
  if (!accessToken || !pid) {
    console.warn(`[WhatsApp API Skipped] Missing token or PHONE_NUMBER_ID. Would have sent to ${to}: ${text}`);
    return;
  }

  const recipient = to.replace(/\D/g, "");
  const chunks = splitWhatsAppChunks(text || "");

  for (const chunk of chunks) {
    try {
      const response = await fetch(`https://graph.facebook.com/v20.0/${pid}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: recipient,
          type: "text",
          text: { body: chunk },
        }),
      });

      const resData = await response.json();
      if (!response.ok) {
        console.error(`[WhatsApp API Error ${response.status}]`, JSON.stringify(resData));
      } else {
        console.log(`[WhatsApp Message Sent] To: ${recipient} | Msg ID: ${resData.messages?.[0]?.id}`);
      }
    } catch (err) {
      console.error("Failed to send WhatsApp message:", err);
    }
  }
}

async function sendWhatsAppDocument(
  to: string,
  url: string,
  filename: string,
  caption?: string,
  accessToken?: string,
  phoneNumberId?: string
) {
  const pid = phoneNumberId || Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
  if (!accessToken || !pid) {
    console.warn("[WhatsApp Document Skipped] Missing token or PHONE_NUMBER_ID.");
    return;
  }

  const recipient = to.replace(/\D/g, "");
  const payload = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: recipient,
    type: "document",
    document: {
      link: url,
      filename: filename || "ROVA_Document.pdf",
      caption: formatForWhatsApp(caption || ""),
    },
  };

  try {
    const response = await fetch(`https://graph.facebook.com/v20.0/${pid}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const resData = await response.json();
    if (!response.ok) {
      console.error(`[WhatsApp Document Error ${response.status}]`, JSON.stringify(resData));
    } else {
      console.log(`[WhatsApp Document Sent] To: ${recipient} | File: ${filename}`);
    }
  } catch (err) {
    console.error("sendWhatsAppDocument failed:", err);
  }
}
