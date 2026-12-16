// Shared showcase behaviour: lightbox, before/after slider, nav scroll-spy.
(() => {
  // Theme toggle: dark by default, choice remembered per browser
  const root = document.documentElement;
  const toggle = document.querySelector("[data-theme-toggle]");
  const label = () => { if (toggle) toggle.textContent = root.dataset.theme === "light" ? "Dark" : "Light"; };
  label();
  toggle?.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    try { localStorage.setItem("showcase-theme", root.dataset.theme); } catch (e) {}
    label();
  });

  // Lightbox: any element with data-zoom="<full-res url>"
  const lb = document.createElement("div");
  lb.className = "lb";
  lb.innerHTML = '<img alt=""><div class="lb__cap"></div>';
  document.body.appendChild(lb);
  const lbImg = lb.querySelector("img");
  const lbCap = lb.querySelector(".lb__cap");
  const zoomables = [...document.querySelectorAll("[data-zoom]")];
  let current = -1;

  const show = (i) => {
    current = (i + zoomables.length) % zoomables.length;
    const el = zoomables[current];
    lbImg.src = el.dataset.zoom || el.src;
    const cap = el.closest("figure")?.querySelector("figcaption");
    lbCap.textContent = cap ? cap.textContent : el.alt || "";
    lb.classList.add("is-open");
  };
  const hide = () => { lb.classList.remove("is-open"); lbImg.src = ""; };

  zoomables.forEach((el, i) => el.addEventListener("click", () => show(i)));
  lb.addEventListener("click", hide);
  document.addEventListener("keydown", (e) => {
    if (!lb.classList.contains("is-open")) return;
    if (e.key === "Escape") hide();
    if (e.key === "ArrowRight") show(current + 1);
    if (e.key === "ArrowLeft") show(current - 1);
  });

  // Before/after slider: .compare with pointer drag
  document.querySelectorAll(".compare").forEach((c) => {
    const set = (x) => {
      const r = c.getBoundingClientRect();
      const pct = Math.min(100, Math.max(0, ((x - r.left) / r.width) * 100));
      c.style.setProperty("--pos", pct + "%");
    };
    let dragging = false;
    c.addEventListener("pointerdown", (e) => { dragging = true; c.setPointerCapture(e.pointerId); set(e.clientX); });
    c.addEventListener("pointermove", (e) => { if (dragging) set(e.clientX); });
    c.addEventListener("pointerup", () => { dragging = false; });
    c.addEventListener("pointercancel", () => { dragging = false; });
  });

  // Scroll-spy for the top nav
  const links = [...document.querySelectorAll(".bar__nav a[href^='#']")];
  const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      links.forEach((a) => a.classList.remove("is-active"));
      byId.get(en.target.id)?.classList.add("is-active");
    });
  }, { rootMargin: "-30% 0px -60% 0px" });
  byId.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
})();
