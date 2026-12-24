import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { accessEmail, accessUrl, linkState, linkWorks, MIN_PASSWORD, newLink, readCode } from "../_shared/accessLink.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const SITE = "https://stanfordberkswell.co.uk";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...corsHeaders } });

interface InviteRequest {
  action: "invite" | "send_link" | "cancel_link" | "check_link" | "open_link" | "list" | "delete" | "update_role" | "update_platform_access";
  email?: string;
  fullName?: string;
  role?: string;
  platforms?: {
    finance: boolean;
    business: boolean;
    investor: boolean;
  };
  userId?: string;
  platform?: string;
  hasAccess?: boolean;
  /** A line of the admin's own for the email. */
  note?: string;
  /** Full reports without paying, for this many months. */
  freeMonths?: number;
  code?: string;
  password?: string;
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body: InviteRequest = await req.json();
    // The person opening a link has no account to sign in with yet. The link itself is the proof.
    if (body.action === "check_link" || body.action === "open_link") {
      return await useLink(createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY), body);
    }

    // Verify admin authentication
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const supabaseClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    
    // Verify caller is admin using the user's JWT
    const userToken = authHeader.replace("Bearer ", "");
    const { data: { user: caller }, error: callerError } = await createClient(
      SUPABASE_URL, 
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: `Bearer ${userToken}` } } }
    ).auth.getUser();

    if (callerError || !caller) {
      return new Response(JSON.stringify({ error: "Invalid authentication" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Check if caller has admin role
    const { data: callerRoles } = await supabaseClient
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.id);

    const isAdmin = callerRoles?.some(r => r.role === "admin") || false;

    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Admin access required" }), {
        status: 403,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    switch (body.action) {
      case "list":
        return await listUsers(supabaseClient);
      case "invite":
        return await inviteUser(supabaseClient, body, caller.id);
      case "send_link":
        return await resendLink(supabaseClient, body, caller.id);
      case "cancel_link":
        return await cancelLink(supabaseClient, body.userId!, caller.id);
      case "delete":
        return await deleteUser(supabaseClient, body.userId!);
      case "update_role":
        return await updateRole(supabaseClient, body.userId!, body.role!);
      case "update_platform_access":
        return await updatePlatformAccess(supabaseClient, body.userId!, body.platform!, body.hasAccess!);
      default:
        return new Response(JSON.stringify({ error: "Invalid action" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
    }
  } catch (error: any) {
    console.error("Admin user management error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});

async function listUsers(supabase: any): Promise<Response> {
  // Fetch all users from auth.users using admin API
  const authUsers = { users: await allUsers(supabase) };

  // Fetch user profiles
  const { data: profiles, error: profilesError } = await supabase
    .from("user_profiles")
    .select("*");

  if (profilesError) {
    console.error("Error fetching profiles:", profilesError);
  }

  // Fetch user roles
  const { data: roles, error: rolesError } = await supabase
    .from("user_roles")
    .select("*");

  if (rolesError) {
    console.error("Error fetching roles:", rolesError);
  }

  // Fetch platform permissions
  const { data: permissions, error: permsError } = await supabase
    .from("platform_permissions")
    .select("*");

  if (permsError) {
    console.error("Error fetching permissions:", permsError);
  }

  // Fetch pending invitations
  const { data: pendingInvites, error: invitesError } = await supabase
    .from("pending_invitations")
    .select("*")
    .is("completed_at", null);

  if (invitesError) {
    console.error("Error fetching pending invitations:", invitesError);
  }

  // Combine data from all sources
  const users = (authUsers?.users || []).map((authUser: any) => {
    const profile = profiles?.find((p: any) => p.user_id === authUser.id);
    const userRoles = roles?.filter((r: any) => r.user_id === authUser.id).map((r: any) => r.role) || [];
    const userPerms = permissions?.find((p: any) => p.user_id === authUser.id);
    const pendingInvite = pendingInvites?.find((i: any) => i.user_id === authUser.id);

    // Determine user status
    let status = "active";
    if (!authUser.email_confirmed_at) {
      status = "pending";
    } else if (userRoles.length === 0) {
      status = "pending";
    }

    return {
      user_id: authUser.id,
      email: authUser.email || profile?.email || pendingInvite?.email || "",
      full_name: profile?.full_name || authUser.user_metadata?.full_name || pendingInvite?.full_name || "",
      created_at: profile?.created_at || authUser.created_at,
      email_confirmed: !!authUser.email_confirmed_at,
      last_sign_in: authUser.last_sign_in_at,
      roles: userRoles,
      status,
      access_link: {
        state: linkState(authUser.app_metadata?.access_link),
        sent_at: authUser.app_metadata?.access_link?.sent_at ?? null,
        expires_at: authUser.app_metadata?.access_link?.expires_at ?? null,
      },
      platforms: {
        finance: userPerms?.can_access_finance_platform || false,
        business: userPerms?.can_access_business_platform || false,
        investor: userPerms?.can_access_investor_platform || false,
      },
      pending_invite: pendingInvite ? {
        invited_role: pendingInvite.invited_role,
        platform_finance: pendingInvite.platform_finance,
        platform_business: pendingInvite.platform_business,
        platform_investor: pendingInvite.platform_investor,
        invited_at: pendingInvite.invited_at,
      } : null,
    };
  });

  return new Response(JSON.stringify({ users }), {
    status: 200,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

/** Every account. The list comes in pages, and one page is not everybody. */
async function allUsers(supabase: any): Promise<any[]> {
  const out: any[] = [];
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    out.push(...data.users);
    if (data.users.length < 1000) break;
  }
  return out;
}

const isAdminUser = async (supabase: any, userId: string) => {
  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").limit(1);
  if (error) throw error;
  return !!data?.length;
};

async function inviteUser(supabase: any, body: InviteRequest, invitedBy: string): Promise<Response> {
  const email = body.email?.trim().toLowerCase(), fullName = body.fullName?.trim();
  if (!email || !fullName) return json({ error: "Email and full name are required" }, 400);
  const role = body.role === "analyst" ? "analyst" : "viewer";

  if ((await allUsers(supabase)).some((u) => u.email?.toLowerCase() === email)) {
    return json({ error: "This person already has an account. Use \"Send a new access link\" next to their name." }, 400);
  }

  // No password is set or emailed: they choose one when they open the link, which also proves the address is theirs.
  const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
    email, email_confirm: false, user_metadata: { full_name: fullName },
  });
  if (createError) throw createError;
  const id = newUser.user.id;

  const steps = await Promise.all([
    supabase.from("user_profiles").upsert({ user_id: id, email, full_name: fullName }, { onConflict: "user_id" }),
    supabase.from("user_roles").insert({ user_id: id, role }),
    supabase.from("platform_permissions").upsert({
      user_id: id, can_access_finance_platform: false, can_access_business_platform: false, can_access_investor_platform: true,
    }, { onConflict: "user_id" }),
    // Recorded as completed because the role and access are already in place above.
    supabase.from("pending_invitations").insert({
      user_id: id, email, full_name: fullName, invited_role: role, platform_finance: false, platform_business: false,
      platform_investor: true, invited_by: invitedBy, completed_at: new Date().toISOString(),
    }),
  ]);
  for (const s of steps) if (s.error) console.error("Invitation step failed:", s.error);

  let freeReports = false;
  const months = Math.min(Math.max(Math.floor(Number(body.freeMonths) || 0), 0), 24);
  if (months) {
    const now = new Date(), end = new Date(now);
    end.setMonth(end.getMonth() + months);
    const { error } = await supabase.from("subscriptions").insert({
      user_id: id, stripe_customer_id: "invited", stripe_subscription_id: `invited_${id}`, stripe_price_id: "invited",
      plan_name: "Invited member", platform: "investor", status: "active",
      current_period_start: now.toISOString(), current_period_end: end.toISOString(), cancel_at_period_end: true,
    });
    if (error) console.error("Free reports not set:", error);
    freeReports = !error;
  }

  const sent = await sendLink(supabase, { id, email, name: fullName, note: body.note, returning: false }, invitedBy);
  return json({ success: true, ...sent, warning: months && !freeReports ? "The account was made, but the free reports could not be switched on." : undefined });
}

async function resendLink(supabase: any, body: InviteRequest, by: string): Promise<Response> {
  const { data } = await supabase.auth.admin.getUserById(body.userId ?? "");
  const user = data?.user;
  if (!user?.email) return json({ error: "That account was not found" }, 404);
  if (await isAdminUser(supabase, user.id)) return json({ error: "Access links are for members. An admin account can't be opened by one." }, 400);
  return json({
    success: true,
    ...await sendLink(supabase, { id: user.id, email: user.email, name: user.user_metadata?.full_name ?? "", note: body.note, returning: !!user.last_sign_in_at }, by),
  });
}

/** Makes a link, replacing any earlier one, and emails it. The admin gets it back too, in case the email can't be sent. */
async function sendLink(supabase: any, to: { id: string; email: string; name: string; note?: string; returning: boolean }, by: string) {
  const { code, stored } = await newLink(to.id);
  const { error } = await supabase.auth.admin.updateUserById(to.id, { app_metadata: { access_link: stored } });
  if (error) throw error;
  const url = accessUrl(SITE, code);

  let emailSent = false, emailError = RESEND_API_KEY ? "" : "Email isn't set up (RESEND_API_KEY is missing).";
  if (RESEND_API_KEY) {
    try {
      const res = await new Resend(RESEND_API_KEY).emails.send({
        from: "Stanford Berkswell <support@flowpulse.co.uk>", to: [to.email],
        ...accessEmail({ name: to.name, url, note: to.note, returning: to.returning }),
      });
      // Resend reports a refusal in the answer; it does not throw.
      if (res.error) emailError = res.error.message;
      else emailSent = true;
    } catch (e) {
      emailError = e instanceof Error ? e.message : String(e);
    }
    if (emailError) console.error("Access link not emailed:", emailError);
  }
  await supabase.from("audit_logs").insert({
    user_id: by, action: "access_link_sent", resource_type: "user", resource_id: to.id, details: { email: to.email, emailSent }, severity: "info",
  });
  return { emailSent, emailError: emailError || undefined, link: url, expires_at: stored.expires_at };
}

async function cancelLink(supabase: any, userId: string, by: string): Promise<Response> {
  const { data } = await supabase.auth.admin.getUserById(userId ?? "");
  if (!data?.user) return json({ error: "That account was not found" }, 404);
  const { error } = await supabase.auth.admin.updateUserById(userId, { app_metadata: { access_link: null } });
  if (error) throw error;
  await supabase.from("audit_logs").insert({ user_id: by, action: "access_link_cancelled", resource_type: "user", resource_id: userId, severity: "info" });
  return json({ success: true });
}

/** check_link says whose link it is without using it up, so an email scanner opening the page does no harm. open_link sets the password and ends the link. */
async function useLink(supabase: any, body: InviteRequest): Promise<Response> {
  const dead = () => json({ ok: false, reason: "This link has been used, cancelled or has run out." });
  const code = readCode(body.code);
  if (!code) return dead();
  const { data } = await supabase.auth.admin.getUserById(code.userId);
  const user = data?.user, stored = user?.app_metadata?.access_link;
  if (!user || !(await linkWorks(stored, code.secret)) || await isAdminUser(supabase, user.id)) return dead();
  if (body.action === "check_link") return json({ ok: true, email: user.email, name: user.user_metadata?.full_name ?? "" });

  if (typeof body.password !== "string" || body.password.length < MIN_PASSWORD) return json({ ok: false, retry: true, reason: `Use at least ${MIN_PASSWORD} characters.` });
  const { error } = await supabase.auth.admin.updateUserById(user.id, {
    password: body.password, email_confirm: true,
    app_metadata: { access_link: { sent_at: stored.sent_at, opened_at: new Date().toISOString() } },
  });
  // The link still works, so a password that was refused can be tried again.
  if (error) return json({ ok: false, retry: true, reason: error.message });
  await supabase.from("audit_logs").insert({ user_id: user.id, action: "access_link_opened", resource_type: "user", resource_id: user.id, severity: "info" });
  return json({ ok: true, email: user.email });
}

async function deleteUser(supabase: any, userId: string): Promise<Response> {
  if (!userId) {
    return new Response(JSON.stringify({ error: "User ID is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  // Delete from all related tables first
  await supabase.from("user_roles").delete().eq("user_id", userId);
  await supabase.from("platform_permissions").delete().eq("user_id", userId);
  await supabase.from("user_tab_permissions").delete().eq("user_id", userId);
  await supabase.from("pending_invitations").delete().eq("user_id", userId);
  await supabase.from("user_profiles").delete().eq("user_id", userId);

  // Delete from auth.users
  const { error: deleteError } = await supabase.auth.admin.deleteUser(userId);

  if (deleteError) {
    console.error("Error deleting user:", deleteError);
    throw deleteError;
  }

  return new Response(JSON.stringify({ success: true, message: "User deleted successfully" }), {
    status: 200,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

async function updateRole(supabase: any, userId: string, role: string): Promise<Response> {
  if (!userId || !role) {
    return new Response(JSON.stringify({ error: "User ID and role are required" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  // Check if role already exists
  const { data: existingRole } = await supabase
    .from("user_roles")
    .select("id")
    .eq("user_id", userId)
    .eq("role", role)
    .single();

  if (existingRole) {
    return new Response(JSON.stringify({ success: true, message: "User already has this role" }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  const { error } = await supabase.from("user_roles").insert({
    user_id: userId,
    role,
  });

  if (error) {
    console.error("Error updating role:", error);
    throw error;
  }

  return new Response(JSON.stringify({ success: true, message: `Role ${role} added` }), {
    status: 200,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

async function updatePlatformAccess(supabase: any, userId: string, platform: string, hasAccess: boolean): Promise<Response> {
  if (!userId || !platform) {
    return new Response(JSON.stringify({ error: "User ID and platform are required" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  // Get current permissions
  const { data: currentPerms } = await supabase
    .from("platform_permissions")
    .select("*")
    .eq("user_id", userId)
    .single();

  const updateData: any = {
    user_id: userId,
    can_access_finance_platform: currentPerms?.can_access_finance_platform || false,
    can_access_business_platform: currentPerms?.can_access_business_platform || false,
    can_access_investor_platform: currentPerms?.can_access_investor_platform || false,
  };

  // Update the specific platform
  switch (platform) {
    case "finance":
      updateData.can_access_finance_platform = hasAccess;
      break;
    case "business":
      updateData.can_access_business_platform = hasAccess;
      break;
    case "investor":
      updateData.can_access_investor_platform = hasAccess;
      break;
  }

  const { error } = await supabase
    .from("platform_permissions")
    .upsert(updateData, { onConflict: "user_id" });

  if (error) {
    console.error("Error updating platform access:", error);
    throw error;
  }

  return new Response(JSON.stringify({ 
    success: true, 
    message: `${platform} access ${hasAccess ? "granted" : "revoked"}` 
  }), {
    status: 200,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}
