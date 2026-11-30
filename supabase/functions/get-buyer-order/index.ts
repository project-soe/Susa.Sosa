const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const reply = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return reply({ error: "Method not allowed." }, 405);

  try {
    const body = await request.json();
    const orderCode = String(body.order_code ?? "").trim().toUpperCase();
    const accessToken = String(body.access_token ?? "");
    if (!/^SS-[A-Z0-9]{6}$/.test(orderCode) || !/^[A-Za-z0-9_-]{40,100}$/.test(accessToken)) {
      return reply({ error: "Akses pesanan tidak valid." }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) return reply({ error: "Konfigurasi layanan belum lengkap." }, 500);

    const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
    const url = new URL("/rest/v1/orders", supabaseUrl);
    url.search = new URLSearchParams({
      select: "code,status,package_tier,download_code,project_id,buyer_access_hash,projects(title,download_enabled)",
      code: `eq.${orderCode}`,
      limit: "1",
    }).toString();
    const response = await fetch(url, { headers });
    if (!response.ok) return reply({ error: "Gagal memeriksa pesanan." }, 502);
    const rows = await response.json();
    const order = rows[0];
    const suppliedHash = await sha256(accessToken);

    if (!order || !order.buyer_access_hash || suppliedHash !== order.buyer_access_hash) {
      return reply({ error: "Pesanan tidak ditemukan atau akses tidak cocok." }, 404);
    }

    const paid = ["dibayar", "selesai"].includes(order.status);
    const canDownload = order.package_tier === "pro" && order.projects?.download_enabled === true && paid && Boolean(order.download_code);
    return reply({
      order_code: order.code,
      status: order.status,
      package_tier: order.package_tier,
      project_title: order.projects?.title ?? "Proyek",
      download_ready: canDownload,
      download_code: canDownload ? order.download_code : null,
    });
  } catch {
    return reply({ error: "Permintaan tidak dapat diproses." }, 400);
  }
});