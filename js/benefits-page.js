import { CONFIG } from "./config.js";

const root = document.querySelector("#benefitsContent");
const params = new URLSearchParams(location.search);
const slug = params.get("project") || "";
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
document.querySelector("#year").textContent = new Date().getFullYear();

async function load() {
  if (!slug || !/^[a-z0-9-]+$/i.test(slug)) throw new Error("Tautan benefit tidak valid.");
  const url = `${CONFIG.supabaseUrl}/rest/v1/projects?select=title,title_en,benefits&slug=eq.${encodeURIComponent(slug)}&published=eq.true&limit=1`;
  const response = await fetch(url, { headers: { apikey: CONFIG.supabaseAnonKey } });
  if (!response.ok) throw new Error("Benefit proyek belum dapat dimuat.");
  const [project] = await response.json();
  if (!project) throw new Error("Proyek tidak ditemukan atau belum dipublikasikan.");
  const benefits = Array.isArray(project.benefits) ? project.benefits : [];
  const lang = localStorage.getItem("susa-language") === "en" ? "en" : "id";
  const title = lang === "en" && project.title_en ? project.title_en : project.title;
  document.documentElement.lang = lang;
  document.title = `Benefit ${title} - Susa.Sosa`;
  root.innerHTML = `
    <section class="benefits-hero">
      <span class="benefits-kicker">SUSA.SOSA / PROJECT BENEFITS</span>
      <h1>${esc(title)}</h1>
      <p>${lang === "en" ? "What makes this project a great choice." : "Hal-hal yang membuat proyek ini layak menjadi pilihan."}</p>
    </section>
    ${benefits.length ? `<ul class="benefits-list">${benefits.map((item, index) => {
      const text = lang === "en" ? (item.en || item.id) : (item.id || item.en);
      const isPackageHeading = /^(paket\s+(reguler|pro)|((regular|pro)\s+package))\s*:/i.test(String(text).trim());
      return `<li class="benefit-item${isPackageHeading ? " benefit-item--package-heading" : ""}"><span class="benefit-index">${String(index + 1).padStart(2, "0")}</span><span>${esc(text)}</span><span class="benefit-check" aria-hidden="true">✓</span></li>`;
    }).join("")}</ul>` : `<p class="benefits-empty">${lang === "en" ? "Benefits will be added soon." : "Daftar benefit untuk proyek ini belum ditambahkan."}</p>`}
    <a class="btn btn--accent benefits-cta" href="index.html#proyek/${encodeURIComponent(slug)}">${lang === "en" ? "Back to project" : "Kembali ke proyek"}</a>`;
}
load().catch((error) => { root.innerHTML = `<section class="benefits-hero"><span class="benefits-kicker">SUSA.SOSA</span><h1>Oops!</h1><p>${esc(error.message)}</p><a class="btn btn--ghost" href="index.html">Kembali ke katalog</a></section>`; });
