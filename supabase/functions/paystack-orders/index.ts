const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-paystack-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const catalogPages = [
  "index.html",
  "men.html",
  "menaccessories.html",
  "menboxer.html",
  "menhoodi.html",
  "mensingleate.html",
  "mentop.html",
  "mentrouser.html",
  "mentwopisce.html",
  "womantrouser.html",
  "women.html",
  "womenHoodi.html",
  "womenaccessories.html",
  "womensets.html",
  "womensleeveless.html",
  "womentops.html",
];
const usdToNgnRate = 1350;
const deliveryFeeNgn = 0;
const encoder = new TextEncoder();
let cachedCatalog: { origin: string; expiresAt: number; products: StoreProduct[] } | null = null;

type StoreProduct = {
  id: string;
  name: string;
  image: string;
  usdPrice: number;
  priceNgn: number;
  oneSize: boolean;
};

type StoreOrder = {
  id: string;
  paystack_reference: string;
  amount_ngn: number;
  currency: string;
  status: string;
  items: Array<{
    product_id: string;
    name: string;
    image: string;
    size: string;
    quantity: number;
    unit_price_ngn: number;
  }>;
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getProductId(image: string, name: string, usdPrice: number) {
  const imagePath = image.replace(/^(?:\.\/|\/)+/, "").trim();
  const productName = name.replace(/\s+/g, " ").trim();
  return `${imagePath}|${productName}|${usdPrice}`;
}

function decodeHtml(value: string) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (entity, code: string) => {
    if (code[0] === "#") {
      const isHex = code[1]?.toLowerCase() === "x";
      const point = Number.parseInt(code.slice(isHex ? 2 : 1), isHex ? 16 : 10);
      return Number.isFinite(point) ? String.fromCodePoint(point) : entity;
    }
    return ({
      amp: "&",
      lt: "<",
      gt: ">",
      quot: '"',
      apos: "'",
    } as Record<string, string>)[code.toLowerCase()] ?? entity;
  });
}

function extractProducts(markup: string) {
  const products: StoreProduct[] = [];
  const cards = markup.matchAll(/<article\b[^>]*class="[^"]*\bproduct-card\b[^"]*"[^>]*>([\s\S]*?)<\/article>/gi);
  for (const [, card] of cards) {
    const imageMatch = card.match(/<img\b[^>]*class="[^"]*product-front[^"]*"[^>]*src="([^"]+)"/i);
    const nameMatch = card.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i);
    const priceMatch = card.match(/<strong\b[^>]*>\s*\$\s*([\d,]+(?:\.\d{1,2})?)\s*<\/strong>/i);
    if (!imageMatch || !nameMatch || !priceMatch) continue;

    const image = decodeHtml(imageMatch[1]).trim();
    const name = decodeHtml(nameMatch[1].replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim());
    const descriptionMatch = card.match(/<div\b[^>]*class="[^"]*product-info[^"]*"[^>]*>[\s\S]*?<p\b[^>]*>([\s\S]*?)<\/p>/i);
    const description = descriptionMatch
      ? decodeHtml(descriptionMatch[1].replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim())
      : "";
    const usdPrice = Number(priceMatch[1].replace(/,/g, ""));
    if (!image || !name || !Number.isFinite(usdPrice) || usdPrice <= 0) continue;

    products.push({
      id: getProductId(image, name, usdPrice),
      name,
      image,
      usdPrice,
      priceNgn: Math.round(usdPrice * usdToNgnRate),
      oneSize: /\b(cap|bottle|accessor(?:y|ies))\b/i.test(`${name} ${description}`),
    });
  }
  return products;
}

async function loadStoreCatalog(siteUrl: string) {
  const baseUrl = new URL(siteUrl);
  if (baseUrl.protocol !== "https:" || baseUrl.search || baseUrl.hash) {
    throw new Error("SITE_URL must be the HTTPS URL of the deployed storefront.");
  }
  baseUrl.pathname = `${baseUrl.pathname.replace(/\/+$/, "")}/`;
  if (cachedCatalog?.origin === baseUrl.origin && cachedCatalog.expiresAt > Date.now()) {
    return cachedCatalog.products;
  }

  const pages = await Promise.all(catalogPages.map(async (page) => {
    const response = await fetch(new URL(page, baseUrl), { redirect: "error" });
    if (!response.ok) throw new Error(`Could not load storefront catalog page: ${page}`);
    return response.text();
  }));
  const products = pages.flatMap(extractProducts);
  cachedCatalog = { origin: baseUrl.origin, expiresAt: Date.now() + 60_000, products };
  return products;
}

async function supabaseRequest(path: string, init: RequestInit = {}) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) throw new Error("Supabase order storage is not configured.");

  const headers = new Headers(init.headers);
  headers.set("apikey", serviceRoleKey);
  headers.set("Authorization", `Bearer ${serviceRoleKey}`);
  headers.set("Content-Type", "application/json");
  const response = await fetch(new URL(`/rest/v1/${path}`, supabaseUrl), {
    ...init,
    headers,
  });
  const responseText = await response.text();
  if (!response.ok) {
    console.error("Supabase order request failed", response.status);
    throw new Error("Could not save or load your order.");
  }
  return responseText ? JSON.parse(responseText) : null;
}

async function startCheckout(body: Record<string, unknown>) {
  const paystackSecret = Deno.env.get("PAYSTACK_SECRET_KEY");
  const siteUrl = Deno.env.get("SITE_URL");
  if (!paystackSecret || !siteUrl) throw new Error("Paystack checkout is not configured.");

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const address = typeof body.address === "string" ? body.address.trim() : "";
  const city = typeof body.city === "string" ? body.city.trim() : "";
  const state = typeof body.state === "string" ? body.state.trim() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return jsonResponse({ error: "Enter a valid email address." }, 400);
  }
  if (!fullName || fullName.length > 100 || !phone || phone.length > 30 ||
      !address || address.length > 200 || !city || city.length > 100 || !state || state.length > 100) {
    return jsonResponse({ error: "Complete the required delivery details." }, 400);
  }

  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 30) {
    return jsonResponse({ error: "Your bag is empty or contains too many different products." }, 400);
  }
  const requestedItems = new Map<string, { productId: string; size: string; quantity: number }>();
  const productQuantities = new Map<string, number>();
  for (const item of body.items) {
    if (!item || typeof item !== "object" || typeof item.product_id !== "string" ||
        item.product_id.length > 350 ||
        typeof item.size !== "string" || !["XS", "S", "M", "L", "XL", "One Size"].includes(item.size) ||
        !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) {
      return jsonResponse({ error: "Your bag contains an invalid product or quantity." }, 400);
    }
    const key = JSON.stringify([item.product_id, item.size]);
    const existing = requestedItems.get(key);
    requestedItems.set(key, {
      productId: item.product_id,
      size: item.size,
      quantity: (existing?.quantity || 0) + item.quantity,
    });
    productQuantities.set(item.product_id, (productQuantities.get(item.product_id) || 0) + item.quantity);
  }
  if ([...productQuantities.values()].some((quantity) => quantity > 10)) {
    return jsonResponse({ error: "The maximum quantity per product is 10." }, 400);
  }

  let catalog: StoreProduct[];
  try {
    catalog = await loadStoreCatalog(siteUrl);
  } catch (error) {
    console.error("Could not verify the storefront catalog", error);
    return jsonResponse({ error: "We could not verify current product prices. Please try again later." }, 503);
  }
  const productsById = new Map(catalog.map((product) => [product.id, product]));
  const verifiedItems: StoreOrder["items"] = [];
  for (const { productId, size, quantity } of requestedItems.values()) {
    const product = productsById.get(productId);
    if (!product) {
      return jsonResponse({ error: "A product in your bag is no longer available. Remove it and choose a current product." }, 400);
    }
    if ((size === "One Size") !== product.oneSize) {
      return jsonResponse({ error: "One of the selected sizes is no longer available. Update your bag and try again." }, 400);
    }
    verifiedItems.push({
      product_id: product.id,
      name: product.name,
      image: product.image,
      size,
      quantity,
      unit_price_ngn: product.priceNgn,
    });
  }

  const subtotalNgn = verifiedItems.reduce((sum, item) => sum + item.unit_price_ngn * item.quantity, 0);
  const amountNgn = subtotalNgn + deliveryFeeNgn;
  const amountKobo = amountNgn * 100;
  if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0) {
    return jsonResponse({ error: "The order total is invalid. Please contact the store." }, 400);
  }

  const reference = `BIGZ-${crypto.randomUUID().replace(/-/g, "")}`;
  const inserted = await supabaseRequest("store_orders", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      paystack_reference: reference,
      customer_email: email,
      customer_name: fullName,
      phone,
      address,
      city,
      state,
      country: "Nigeria",
      items: verifiedItems,
      subtotal_ngn: subtotalNgn,
      delivery_fee_ngn: deliveryFeeNgn,
      amount_ngn: amountNgn,
      amount_kobo: amountKobo,
      currency: "NGN",
      status: "pending",
    }),
  });
  if (!Array.isArray(inserted) || !inserted[0]?.id) {
    throw new Error("Could not create your order.");
  }

  const callbackUrl = new URL("checkout.html", `${siteUrl.replace(/\/+$/, "")}/`).toString();
  const paymentResponse = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${paystackSecret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      amount: amountKobo,
      currency: "NGN",
      reference,
      callback_url: callbackUrl,
      metadata: { order_reference: reference, customer_name: fullName },
    }),
  });
  const paymentData = await paymentResponse.json();
  if (!paymentResponse.ok || paymentData.status !== true || typeof paymentData.data?.authorization_url !== "string") {
    await supabaseRequest(`store_orders?id=eq.${encodeURIComponent(inserted[0].id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "failed" }),
    });
    console.error("Paystack could not initialize checkout", paymentResponse.status);
    return jsonResponse({ error: "Paystack could not start payment. Please try again." }, 502);
  }
  return jsonResponse({
    authorization_url: paymentData.data.authorization_url,
    reference,
  });
}

async function readOrder(reference: string) {
  const rows = await supabaseRequest(
    `store_orders?select=id,paystack_reference,amount_ngn,amount_kobo,currency,status,items&paystack_reference=eq.${encodeURIComponent(reference)}&limit=1`,
  );
  return Array.isArray(rows) ? rows[0] as StoreOrder & { amount_kobo: number } | undefined : undefined;
}

async function markOrderPaid(order: StoreOrder & { amount_kobo: number }, transactionId: number) {
  if (order.status === "paid") return;
  const rows = await supabaseRequest(`store_orders?id=eq.${encodeURIComponent(order.id)}&status=eq.pending`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      status: "paid",
      paystack_transaction_id: transactionId,
      paid_at: new Date().toISOString(),
    }),
  });
  if (!Array.isArray(rows) || rows.length === 0) {
    const currentOrder = await readOrder(order.paystack_reference);
    if (currentOrder?.status !== "paid") throw new Error("Could not update the order payment status.");
  }
}

async function verifyCheckout(body: Record<string, unknown>) {
  const paystackSecret = Deno.env.get("PAYSTACK_SECRET_KEY");
  const reference = typeof body.reference === "string" ? body.reference.trim() : "";
  if (!paystackSecret) throw new Error("Paystack checkout is not configured.");
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(reference)) {
    return jsonResponse({ error: "Invalid payment reference." }, 400);
  }

  const order = await readOrder(reference);
  if (!order) return jsonResponse({ error: "We could not find this order." }, 404);
  if (order.status === "paid") {
    return jsonResponse({ status: "paid", reference, amount_ngn: order.amount_ngn });
  }

  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${paystackSecret}` },
  });
  const result = await response.json();
  const transaction = result.data;
  if (!response.ok || result.status !== true || transaction?.status !== "success") {
    return jsonResponse({ status: order.status, reference, amount_ngn: order.amount_ngn });
  }
  if (transaction.reference !== reference || transaction.currency !== "NGN" ||
      transaction.amount !== order.amount_kobo || !Number.isSafeInteger(transaction.id)) {
    console.error("Paystack verification did not match the stored order", reference);
    return jsonResponse({ error: "Payment details did not match the order. Contact the store before retrying." }, 409);
  }

  await markOrderPaid(order, transaction.id);
  return jsonResponse({ status: "paid", reference, amount_ngn: order.amount_ngn });
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

async function verifyPaystackSignature(payload: string, signature: string, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)));
  const expected = [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return constantTimeEqual(expected, signature);
}

async function handlePaystackWebhook(request: Request, rawBody: string) {
  const paystackSecret = Deno.env.get("PAYSTACK_SECRET_KEY");
  const signature = request.headers.get("x-paystack-signature") || "";
  if (!paystackSecret || !await verifyPaystackSignature(rawBody, signature, paystackSecret)) {
    return jsonResponse({ error: "Invalid Paystack signature." }, 401);
  }

  const event = JSON.parse(rawBody);
  const transaction = event.data;
  if (event.event !== "charge.success" || typeof transaction?.reference !== "string") {
    return jsonResponse({ received: true });
  }
  const order = await readOrder(transaction.reference);
  if (!order) return jsonResponse({ error: "Order not found." }, 404);
  if (transaction.status !== "success" || transaction.currency !== order.currency ||
      transaction.amount !== order.amount_kobo || !Number.isSafeInteger(transaction.id)) {
    console.error("Paystack webhook did not match the stored order", transaction.reference);
    return jsonResponse({ error: "Payment details did not match the order." }, 409);
  }
  await markOrderPaid(order, transaction.id);
  return jsonResponse({ received: true });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const rawBody = await request.text();
  if (request.headers.has("x-paystack-signature")) {
    try {
      return await handlePaystackWebhook(request, rawBody);
    } catch (error) {
      console.error("Paystack webhook processing failed", error);
      return jsonResponse({ error: "Could not process the payment notification." }, 500);
    }
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "Invalid request body." }, 400);
  }
  try {
    if (body.action === "initialize") return await startCheckout(body);
    if (body.action === "verify") return await verifyCheckout(body);
    return jsonResponse({ error: "Unsupported checkout action." }, 400);
  } catch (error) {
    console.error("Paystack checkout failed", error);
    return jsonResponse({ error: "Checkout could not be completed. Please try again." }, 500);
  }
});
