/**
 * Admin - kelola daftar benefit per proyek.
 * Setiap baris mendukung Bahasa Indonesia dan English.
 */
import { rest, update } from "./db.js";
import { $, esc, toast, loadingHTML, emptyHTML } from "./helpers.js";

let root;
let projects = [];
let selectedId = "";

export async function render(target) {
  root = target;
  root.innerHTML = loadingHTML;
  projects = await rest("projects?select=id,title,title_en,benefits&order=title.asc");
  if (!projects.length) { root.innerHTML = emptyHTML("Belum ada proyek."); return; }
  selectedId = projects.some((p) => p.id === selectedId) ? selectedId : projects[0].id;
  draw();
}

function draw() {
  const project = projects.find((p) => p.id === selectedId);
  const benefits = Array.isArray(project.benefits) ? project.benefits : [];
  root.innerHTML = `
    <div class="toolbar">
      <div><h2>Benefit proyek</h2><p>Atur keunggulan dan fitur yang akan dilihat calon pembeli.</p></div>
    </div>
    <section class="panel benefits-admin">
      <fieldset>
        <legend>Proyek</legend>
        <label class="lbl"><span>Pilih proyek</span>
          <select class="field" id="benefitProject">${projects.map((p) => `<option value="${esc(p.id)}" ${p.id === selectedId ? "selected" : ""}>${esc(p.title)}</option>`).join("")}</select>
        </label>
        <p class="hint">Benefit akan ditampilkan pada halaman publik khusus proyek ini.</p>
      </fieldset>
      <fieldset>
        <legend>Daftar benefit</legend>
        <label class="lbl"><span>Bahasa Indonesia</span>
          <textarea class="field" id="benefitsId" rows="10" placeholder="Satu benefit per baris">${esc(benefits.map((b) => b.id || "").join("\n"))}</textarea>
          <small>Masukkan satu benefit pada setiap baris. Contoh: Desain responsif untuk HP dan desktop.</small>
        </label>
        <label class="lbl"><span>English</span>
          <textarea class="field" id="benefitsEn" rows="10" placeholder="One benefit per line">${esc(benefits.map((b) => b.en || "").join("\n"))}</textarea>
          <small>Baris ke-1 dipasangkan dengan benefit Indonesia baris ke-1, dan seterusnya.</small>
        </label>
      </fieldset>
      <div class="benefits-admin__actions">
        <span class="hint">Urutan baris mengikuti urutan tampil di halaman benefit.</span>
        <button class="btn btn--accent" id="saveBenefits">Simpan benefit</button>
      </div>
    </section>`;
  $("#benefitProject", root).addEventListener("change", (event) => {
    selectedId = event.target.value;
    draw();
  });
  $("#saveBenefits", root).addEventListener("click", async (event) => {
    const button = event.currentTarget;
    const idLines = $("#benefitsId", root).value.split("\n").map((v) => v.trim());
    const enLines = $("#benefitsEn", root).value.split("\n").map((v) => v.trim());
    if (idLines.length > 100 || enLines.length > 100) return toast("Maksimal 100 benefit per proyek.", "error");
    const benefits = idLines.map((id, index) => ({ id, en: enLines[index] || "" }))
      .filter((item) => item.id || item.en);
    if (benefits.some((item) => item.id.length > 300 || item.en.length > 300)) {
      return toast("Setiap benefit maksimal 300 karakter.", "error");
    }
    button.disabled = true;
    try {
      await update("projects", selectedId, { benefits });
      project.benefits = benefits;
      toast("Daftar benefit berhasil disimpan");
    } catch (error) {
      toast(error.message, "error");
    } finally { button.disabled = false; }
  });
}
