import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SERVICE_ROLE_KEY')

    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Missing environment variables: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseKey)

    // Verify requester
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      throw new Error('Missing Authorization header')
    }

    const token = authHeader.replace('Bearer ', '')
    const { data: { user: requester }, error: userError } = await supabaseAdmin.auth.getUser(token)
    
    if (userError || !requester) {
      throw new Error('Unauthorized')
    }

    // Since we only want admins to invite staff, we check if requester is staff
    const { data: requesterTeamMember } = await supabaseAdmin
      .from('team_members')
      .select('role')
      .eq('invite_email', requester.email)
      .maybeSingle()

    if (requesterTeamMember?.role === 'staff') {
      throw new Error('Staff members cannot invite new staff')
    }

    // Helper to query database rate limits as fallback
    async function checkDbRateLimit(uId: string, endpoint: string, maxHits: number, windowSecs: number): Promise<boolean> {
      const { data, error } = await supabaseAdmin.rpc("check_rate_limit", {
        p_user_id: uId,
        p_endpoint: endpoint,
        p_max_hits: maxHits,
        p_window_seconds: windowSecs,
      });
      if (error) {
        console.warn(`Database rate limiter fallback error for ${endpoint}:`, error.message);
        return false; // Fail open
      }
      return !!data;
    }

    // Rate Limiting Check: Try Upstash Redis first, fallback to Database
    let limitExceeded = false;
    const redisUrl = Deno.env.get("UPSTASH_REDIS_REST_URL");
    const redisToken = Deno.env.get("UPSTASH_REDIS_REST_TOKEN");

    if (redisUrl && redisToken) {
      try {
        const windowStart = Math.floor(Date.now() / 60000); // 1-minute window
        const key = `rate:invite-staff:${requester.id}:${windowStart}`;

        const redisRes = await fetch(`${redisUrl}/incr/${key}`, {
          headers: { Authorization: `Bearer ${redisToken}` },
        });

        if (redisRes.ok) {
          const { result: hits } = await redisRes.json();
          if (hits === 1) {
            await fetch(`${redisUrl}/expire/${key}/60`, {
              headers: { Authorization: `Bearer ${redisToken}` },
            });
          }
          limitExceeded = hits > 10;
        } else {
          throw new Error(`Redis HTTP error: ${redisRes.status}`);
        }
      } catch (redisErr: any) {
        console.warn("Redis rate limiter failed in invite-staff, falling back to Database:", redisErr.message);
        limitExceeded = await checkDbRateLimit(requester.id, "invite-staff", 10, 60);
      }
    } else {
      limitExceeded = await checkDbRateLimit(requester.id, "invite-staff", 10, 60);
    }

    if (limitExceeded) {
      return new Response(
        JSON.stringify({ error: "Rate limit exceeded. You can only invite up to 10 staff members per minute." }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const { email, fullName, role, redirectTo } = await req.json()

    if (!email || !fullName) {
      throw new Error('Email and full name are required')
    }

    const cleanEmail = String(email).trim().toLowerCase()
    const cleanName = String(fullName).trim()

    if (requester.email && cleanEmail === requester.email.trim().toLowerCase()) {
      throw new Error('You cannot invite your own admin email as a staff member. Please use a separate email address for your staff.')
    }

    const memberRole = role === 'admin' ? 'admin' : (role || 'staff')
    const redirectUrl = redirectTo || `${req.headers.get('origin') || 'https://rovabusiness.com'}/accept-invite`

    let inviteUser: any = null
    let inviteLink: string | null = null
    let emailSent = false

    // 1. Try sending the direct email invite via Supabase Auth
    const { data: inviteData, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(cleanEmail, {
      data: { full_name: cleanName },
      redirectTo: redirectUrl
    })

    if (!inviteError && inviteData?.user) {
      inviteUser = inviteData.user
      emailSent = true
    }

    // 2. Generate direct action link so owner can copy or WhatsApp it if email is delayed/spammed
    try {
      const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
        type: 'invite',
        email: cleanEmail,
        options: {
          redirectTo: redirectUrl,
          data: { full_name: cleanName }
        }
      })
      if (!linkErr && linkData?.properties?.action_link) {
        if (!inviteUser) inviteUser = linkData.user
        inviteLink = linkData.properties.action_link
      }
    } catch (_linkErr) {
      // Non-fatal if generateLink throws but inviteUserByEmail succeeded
    }

    // 3. Fallback if user is already registered in auth.users
    if (!inviteUser) {
      try {
        const { data: userData } = await supabaseAdmin.auth.admin.listUsers()
        const existing = userData?.users?.find((u: any) => u.email?.toLowerCase() === cleanEmail)
        if (existing) {
          inviteUser = existing
          // Generate a magiclink so they can access their account
          const { data: magicData } = await supabaseAdmin.auth.admin.generateLink({
            type: 'magiclink',
            email: cleanEmail,
            options: { redirectTo: redirectUrl }
          })
          inviteLink = magicData?.properties?.action_link || null
        } else {
          throw new Error(inviteError?.message || 'Failed to send invite email')
        }
      } catch (findErr: any) {
        throw new Error(inviteError?.message || findErr.message || 'Failed to send invite email')
      }
    }

    const newUserId = inviteUser?.id || null
    const nowIso = new Date().toISOString()

    // Record staff profile info immediately so their name is saved and ready
    if (newUserId) {
      await supabaseAdmin.from('profiles').upsert({
        id: newUserId,
        full_name: cleanName,
        mode: 'business',
        business_profile_completed: true,
        updated_at: nowIso,
      }, { onConflict: 'id' }).then(() => {}, () => {})
    }

    // Check if team member already exists for this owner
    const { data: existingMember } = await supabaseAdmin
      .from('team_members')
      .select('id, status, permissions')
      .eq('owner_id', requester.id)
      .ilike('invite_email', cleanEmail)
      .maybeSingle()

    const staffPermissions = {
      ...(existingMember?.permissions || {}),
      transactions: true,
      invoices: true,
      inventory: true,
      full_name: cleanName,
    }

    if (existingMember) {
      await supabaseAdmin.from('team_members').update({
        member_id: newUserId || undefined,
        role: memberRole,
        status: 'active',
        joined_at: nowIso,
        invited_at: nowIso,
        permissions: staffPermissions,
      }).eq('id', existingMember.id)
    } else {
      const { error: teamError } = await supabaseAdmin.from('team_members').insert({
        owner_id: requester.id,
        member_id: newUserId,
        invite_email: cleanEmail,
        role: memberRole,
        status: 'active',
        joined_at: nowIso,
        invited_at: nowIso,
        permissions: staffPermissions,
      })

      if (teamError) {
        throw teamError
      }
    }

    // Log activity
    await supabaseAdmin.from('activity_logs').insert({
      user_id: requester.id,
      owner_id: requester.id,
      action: 'created',
      entity_type: 'staff_account',
      entity_label: `${cleanName} (${cleanEmail})`,
      metadata: { full_name: cleanName, email: cleanEmail, role: memberRole, status: 'active', email_sent: emailSent },
    })

    return new Response(JSON.stringify({
      success: true,
      user: inviteUser,
      emailSent,
      inviteLink
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})
