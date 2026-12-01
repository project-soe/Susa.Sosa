/**
 * Menambahkan tombol Lihat Benefit pada setiap dialog proyek.
 * Mengamati render dialog yang dikelola app.js tanpa mengubah live preview.
 */
const body = document.querySelector("#dlgBody");
if (body) {
  const addButton = () => {
    const title = body.querySelector("#dlgTitle");
    if (!title) return;
    const project = window.__susaCurrentProject;
    // Data project disediakan melalui event custom dari app.js bila tersedia;
    // fallback menggunakan slug yang sedang aktif pada URL hash.
    const slug = location.hash.startsWith("#proyek/") ? location.hash.slice(8) : "";
    const benefits = project?.benefits;
    if (!slug || !Array.isArray(benefits) || !benefits.some((b) => b?.id || b?.en)) return;
    if (body.querySelector("[data-view-benefits]")) return;
    const link = document.createElement("a");
    link.className = "btn btn--ghost";
    link.href = `benefits.html?project=${encodeURIComponent(slug)}`;
    link.target = "_blank";
    link.rel = "noopener";
    link.dataset.viewBenefits = "";
    link.textContent = document.documentElement.lang === "en" ? "View Benefits" : "Lihat Benefit";
    const actions = body.querySelector("[data-order]")?.parentElement;
    if (actions) actions.insertBefore(link, actions.querySelector("[data-close]") || null);
  };
  const observer = new MutationObserver(addButton);
  observer.observe(body, { childList: true, subtree: true });
  window.addEventListener("hashchange", addButton);
  // app.js exposes the currently rendered project via this event.
  window.addEventListener("susa:project-rendered", (event) => {
    window.__susaCurrentProject = event.detail?.project || null;
    addButton();
  });
}
