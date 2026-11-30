const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const reply = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return reply({ error: "Method not allowed." }, 405);

  try {
    const { code: rawCode } = await request.json();
    const code = String(rawCode ?? "").trim().toUpperCase();
    if (!/^PRO-[A-HJ-NP-Z2-9]{10}$/.test(code)) {
      return reply({ error: "Kode unduh tidak valid." }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) {
      return reply({ error: "Konfigurasi layanan unduh belum lengkap." }, 500);
    }

    const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
    const orderUrl = new URL("/rest/v1/orders", supabaseUrl);
    orderUrl.search = new URLSearchParams({
      select: "project_id,package_tier,status",
      download_code: `eq.${code}`,
      limit: "1",
    }).toString();
    const orderResponse = await fetch(orderUrl, { headers });
    if (!orderResponse.ok) return reply({ error: "Gagal memverifikasi kode unduh." }, 502);
    const orders = await orderResponse.json();
    const order = orders[0];

    if (!order || order.package_tier !== "pro" || !["dibayar", "selesai"].includes(order.status)) {
      return reply({ error: "Kode belum aktif. Pastikan pembayaran paket Pro sudah dikonfirmasi admin." }, 403);
    }

    const fileUrl = new URL("/rest/v1/project_downloads", supabaseUrl);
    fileUrl.search = new URLSearchParams({
      select: "download_url",
      project_id: `eq.${order.project_id}`,
      limit: "1",
    }).toString();
    const fileResponse = await fetch(fileUrl, { headers });
    if (!fileResponse.ok) return reply({ error: "Gagal mengambil file proyek." }, 502);
    const files = await fileResponse.json();
    const downloadUrl = files[0]?.download_url;
    if (!downloadUrl) return reply({ error: "File unduhan belum disiapkan admin." }, 404);

    const parsed = new URL(downloadUrl);
    if (parsed.protocol !== "https:" || !["github.com", "www.github.com", "codeload.github.com"].includes(parsed.hostname.toLowerCase())) {
      return reply({ error: "URL unduhan tidak diizinkan." }, 500);
    }

    return reply({ download_url: downloadUrl });
  } catch {
    return reply({ error: "Permintaan tidak dapat diproses." }, 400);
  }
});
