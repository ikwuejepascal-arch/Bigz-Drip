const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-drop-alert-secret",
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[character] ?? character));
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const webhookSecret = Deno.env.get("DROP_ALERT_WEBHOOK_SECRET");
  if (!webhookSecret || request.headers.get("x-drop-alert-secret") !== webhookSecret) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const resendKey = Deno.env.get("RESEND_API_KEY");
  const fromEmail = Deno.env.get("DROP_ALERT_FROM_EMAIL");
  const siteUrl = Deno.env.get("SITE_URL");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!resendKey || !fromEmail || !siteUrl || !supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Email delivery is not configured" }, 500);
  }

  let event: { record?: Record<string, unknown> };
  try {
    event = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid webhook payload" }, 400);
  }

  const record = event.record;
  const dropType = record?.drop_type;
  if (!record || (dropType !== "clothing" && dropType !== "post") || typeof record.created_by !== "string") {
    return jsonResponse({ error: "Unsupported drop event" }, 400);
  }

  const publisherUrl = new URL("/rest/v1/drop_publishers", supabaseUrl);
  publisherUrl.searchParams.set("select", "user_id");
  publisherUrl.searchParams.set("user_id", `eq.${record.created_by}`);
  const publisherResponse = await fetch(publisherUrl, {
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
  });
  if (!publisherResponse.ok) {
    console.error("Could not verify drop publisher", await publisherResponse.text());
    return jsonResponse({ error: "Could not verify publisher" }, 502);
  }
  const publishers = await publisherResponse.json() as Array<{ user_id: string }>;
  if (!publishers.some((publisher) => publisher.user_id === record.created_by)) {
    return jsonResponse({ error: "Drop publisher is not approved" }, 403);
  }

  const title = String(record.title ?? "A new BigZ drop");
  const body = String(record.body ?? "");
  const preferenceColumn = dropType === "clothing" ? "clothing_drops" : "post_drops";
  const subscribersUrl = new URL("/rest/v1/drop_subscriptions", supabaseUrl);
  subscribersUrl.searchParams.set("select", "email");
  subscribersUrl.searchParams.set(preferenceColumn, "eq.true");

  const subscriberResponse = await fetch(subscribersUrl, {
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
  });
  if (!subscriberResponse.ok) {
    console.error("Could not load drop subscribers", await subscriberResponse.text());
    return jsonResponse({ error: "Could not load subscribers" }, 502);
  }

  const subscribers = await subscriberResponse.json() as Array<{ email: string }>;
  const dropPath = dropType === "clothing" ? "index.html#shop" : "blog.html#drop-board";
  const dropUrl = new URL(dropPath, siteUrl).toString();
  const safeTitle = escapeHtml(title);
  const safeBody = escapeHtml(body).replace(/\r?\n/g, "<br>");
  const kindLabel = dropType === "clothing" ? "clothing drop" : "new post";
  let sent = 0;

  for (let offset = 0; offset < subscribers.length; offset += 20) {
    const batch = subscribers.slice(offset, offset + 20);
    const results = await Promise.all(batch.map(async ({ email }) => {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [email],
          subject: `BigZ ${kindLabel}: ${title}`,
          html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#111211"><p style="font-size:12px;color:#174d3c;text-transform:uppercase">BIGZ / ${dropType === "clothing" ? "CLOTHING DROP" : "POST DROP"}</p><h1>${safeTitle}</h1><p>${safeBody}</p><p><a href="${escapeHtml(dropUrl)}" style="display:inline-block;padding:12px 18px;background:#174d3c;color:#e2e1e1;text-decoration:none">See the drop</a></p><p style="font-size:12px;color:#69675e">Manage or turn off these emails from your <a href="${escapeHtml(new URL("signin.html", siteUrl).toString())}">drop alert settings</a>.</p></div>`,
        }),
      });
      if (!response.ok) {
        console.error("Could not send drop alert", await response.text());
        return false;
      }
      return true;
    }));
    sent += results.filter(Boolean).length;
  }

  return jsonResponse({ sent, failed: subscribers.length - sent });
});
