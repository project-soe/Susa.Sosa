/**
 * Admin - Pesanan: pantau dan ubah status.
 */
import { rest, update } from "./db.js";
import { esc, rupiah, toast, loadingHTML, emptyHTML } from "./helpers.js";

const STATUS = [
  ["menunggu", "Menunggu"],
  ["dibayar", "Dibayar"],
  ["selesai", "Selesai"],
  ["dibatalkan", "Dibatalkan"],
  ["kedaluwarsa", "Kedaluwarsa"],
];

const formatDate = (iso) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

export async function render(root) {
  root.innerHTML = loadingHTML;
  const orders = await rest("orders?select=*,projects(title,download_enabled)&order=created_at.desc&limit=100");

  root.innerHTML = `
    <div class="toolbar"><div><h2>Pesanan</h2><p>Cek mutasi rekening, lalu ubah status menjadi Dibayar atau Selesai.</p></div></div>
    ${orders.length ? `<ul class="list">${orders.map(rowHTML).join("")}</ul>` : emptyHTML("Belum ada pesanan.")}`;

  root.onclick = async (event) => {
    const generate = event.target.closest("[data-generate-code]");
    if (generate) {
      const item = generate.closest("[data-id]");
      const order = orders.find((entry) => entry.id === item?.dataset.id);
      if (!order || order.package_tier !== "pro" || !["dibayar", "selesai"].includes(order.status)) {
        toast("Kode hanya dapat dibuat untuk pesanan Pro yang sudah dibayar.", "error");
        return;
      }
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const bytes = new Uint8Array(10);
      crypto.getRandomValues(bytes);
      const code = "PRO-" + [...bytes].map((n) => alphabet[n % alphabet.length]).join("");
      generate.disabled = true;
      try {
        await update("orders", order.id, { download_code: code });
        toast("Kode unduh berhasil dibuat");
        render(root);
      } catch (error) { generate.disabled = false; toast(error.message, "error"); }
      return;
    }
    const copy = event.target.closest("[data-copy-code]");
    if (copy) {
      try { await navigator.clipboard.writeText(copy.dataset.copyCode); toast("Kode disalin"); }
      catch { toast("Tidak dapat menyalin kode", "error"); }
    }
  };

  root.onchange = async (event) => {
    const select = event.target.closest("select[data-status]");
    if (!select) return;
    select.dataset.state = select.value;
    try {
      await update("orders", select.closest("[data-id]").dataset.id, { status: select.value });
      toast("Status diperbarui");
      render(root);
    } catch (error) { toast(error.message, "error"); render(root); }
  };
}

const rowHTML = (o) => `
  <li class="item" data-id="${esc(o.id)}">
    <div class="item__main">
      <strong>${esc(o.code)}</strong>
      <small>${esc(o.projects?.title ?? "Proyek dihapus")} &middot; ${rupiah(o.amount)}</small>
      <small>${esc(o.buyer_name || "Tanpa nama")} &middot; ${esc(o.method)} &middot; ${esc(formatDate(o.created_at))}</small>
      <small>Paket ${esc((o.package_tier || "regular").toUpperCase())}</small>
      ${o.package_tier === "pro" && o.projects?.download_enabled && ["dibayar", "selesai"].includes(o.status) ? (o.download_code ? `<small>Kode unduh: <strong>${esc(o.download_code)}</strong> <button class="btn btn--ghost btn--xs" type="button" data-copy-code="${esc(o.download_code)}">Salin</button></small>` : `<button class="btn btn--ghost btn--sm" type="button" data-generate-code>Buat kode unduh</button>`) : ""}
    </div>
    <div class="item__controls">
      <label class="sr-only" for="st-${esc(o.id)}">Status</label>
      <select class="field status" id="st-${esc(o.id)}" data-status data-state="${esc(o.status)}">
        ${STATUS.map(([v, l]) => `<option value="${v}" ${v === o.status ? "selected" : ""}>${l}</option>`).join("")}
      </select>
    </div>
  </li>`;
