// Page-specific behaviour: zoomable before/after sliders.
// Takes over the .compare slider from theme.js: each .compare is replaced by a clone (which
// carries no listeners), so only this code drives the divider. Both image layers get the same
// transform, and the divider clip stays in frame space, so they stay aligned at every zoom.
(() => {
  const MAX = 8;
  const STEP = 1.6;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ICON_EXPAND = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M10 2h4v4M6 14H2v-4M14 2 9 7M2 14l5-5"/></svg>';
  const ICON_CLOSE = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 3l10 10M13 3 3 13"/></svg>';

  document.querySelectorAll(".compare").forEach((orig) => {
    const c = orig.cloneNode(true);
    orig.replaceWith(c);
    const media = c.parentElement;
    const imgs = [...c.querySelectorAll("img")];
    const first = imgs[0];
    c.style.setProperty("--ar", first.getAttribute("width") / first.getAttribute("height"));

    const ctl = document.createElement("div");
    ctl.className = "zc";
    ctl.setAttribute("role", "group");
    ctl.setAttribute("aria-label", "Zoom controls");
    ctl.innerHTML =
      '<button type="button" data-z="out" aria-label="Zoom out" title="Zoom out">−</button>' +
      '<button type="button" data-z="reset" class="zc__lvl" aria-label="Reset zoom" title="Reset zoom">1x</button>' +
      '<button type="button" data-z="in" aria-label="Zoom in" title="Zoom in">+</button>' +
      '<button type="button" data-z="expand" aria-label="Open large view" title="Open large view">' + ICON_EXPAND + "</button>";
    c.appendChild(ctl);
    const btn = (k) => ctl.querySelector(`[data-z="${k}"]`);
    const bOut = btn("out"), bLvl = btn("reset"), bIn = btn("in"), bExp = btn("expand");

    let s = 1, tx = 0, ty = 0, pos = 50, lw = 0, lh = 0;
    let expanded = false, hiRes = false, prevFocus = null;
    const ph = document.createElement("div");

    // Swap both layers to the full-resolution originals together, once, on first zoom or expand.
    const loadFull = () => {
      if (hiRes) return;
      hiRes = true;
      Promise.all(imgs.map((i) => {
        const im = new Image();
        im.src = i.dataset.full;
        return im.decode().then(() => im.src);
      })).then((srcs) => imgs.forEach((i, k) => { i.src = srcs[k]; }))
        .catch(() => { hiRes = false; });
    };

    const apply = () => {
      const w = c.clientWidth, h = c.clientHeight;
      if (lw && w !== lw) { tx *= w / lw; ty *= h / lh; }
      lw = w; lh = h;
      s = clamp(s, 1, MAX);
      tx = clamp(tx, w - w * s, 0);
      ty = clamp(ty, h - h * s, 0);
      const t = s > 1 ? `translate(${tx}px, ${ty}px) scale(${s})` : "";
      imgs.forEach((i) => { i.style.transform = t; });
      const zoomed = s > 1.001;
      c.classList.toggle("is-zoomed", zoomed);
      bLvl.textContent = (zoomed ? s.toFixed(1) : "1") + "x";
      bOut.disabled = !zoomed;
      bLvl.disabled = !zoomed;
      bIn.disabled = s >= MAX - 0.001;
    };

    // Zoom to scale ns keeping the frame point (px, py) fixed.
    const zoomAt = (ns, px, py) => {
      ns = clamp(ns, 1, MAX);
      if (ns > 1) loadFull();
      tx = px - (px - tx) * (ns / s);
      ty = py - (py - ty) * (ns / s);
      s = ns;
      if (s <= 1.001) { s = 1; tx = 0; ty = 0; }
      apply();
    };
    const zoomCenter = (f) => zoomAt(s * f, c.clientWidth / 2, c.clientHeight / 2);

    const setPos = (x) => {
      const r = c.getBoundingClientRect();
      pos = clamp(((x - r.left) / r.width) * 100, 0, 100);
      c.style.setProperty("--pos", pos + "%");
    };

    // Pointer input: wipe (divider), pan (when zoomed, away from the divider), pinch (two touches).
    const pts = new Map();
    let mode = null, last = null, posAtDown = 50;
    const pair = () => {
      const [a, b] = [...pts.values()];
      return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    c.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".zc")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (e.isPrimary) { pts.clear(); mode = null; } // a new gesture: drop any stale pointers
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        if (mode === "wipe") c.style.setProperty("--pos", (pos = posAtDown) + "%"); // first finger was a pinch, not a wipe
        mode = "pinch"; last = pair(); c.classList.remove("is-panning"); return;
      }
      if (pts.size > 2) return;
      const r = c.getBoundingClientRect();
      const barX = r.left + (r.width * pos) / 100;
      const near = Math.abs(e.clientX - barX) <= (e.pointerType === "touch" ? 28 : 20);
      if (s > 1 && !near) {
        mode = "pan";
        last = { x: e.clientX, y: e.clientY };
        c.classList.add("is-panning");
      } else {
        mode = "wipe";
        posAtDown = pos;
        setPos(e.clientX);
      }
    });
    c.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (mode === "wipe") setPos(e.clientX);
      else if (mode === "pan") {
        tx += e.clientX - last.x;
        ty += e.clientY - last.y;
        last = { x: e.clientX, y: e.clientY };
        apply();
      } else if (mode === "pinch" && pts.size === 2) {
        const p = pair();
        const r = c.getBoundingClientRect();
        tx += p.x - last.x;
        ty += p.y - last.y;
        zoomAt(s * (p.d / (last.d || p.d)), p.x - r.left, p.y - r.top);
        last = p;
      }
    });
    const end = (e) => {
      if (!pts.delete(e.pointerId)) return;
      if (pts.size === 1 && mode === "pinch" && s > 1) {
        const [p] = pts.values();
        mode = "pan";
        last = { x: p.x, y: p.y };
      } else if (pts.size === 0) {
        mode = null;
        c.classList.remove("is-panning");
      }
    };
    c.addEventListener("pointerup", end);
    c.addEventListener("pointercancel", end);
    c.addEventListener("lostpointercapture", end);

    // Wheel zooms only while zoomed, in the large view, or for trackpad pinch (ctrl+wheel),
    // so ordinary page scrolling over the slider is not captured.
    c.addEventListener("wheel", (e) => {
      if (!(s > 1 || expanded || e.ctrlKey)) return;
      e.preventDefault();
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      const r = c.getBoundingClientRect();
      zoomAt(s * Math.exp(-dy * 0.002), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });

    // Large view: the .media block itself becomes a fixed overlay; a placeholder holds its place.
    const open = () => {
      expanded = true;
      prevFocus = document.activeElement;
      ph.className = "zc-ph";
      ph.style.height = media.offsetHeight + "px";
      media.before(ph);
      media.classList.add("is-expanded");
      media.setAttribute("role", "dialog");
      media.setAttribute("aria-modal", "true");
      media.setAttribute("aria-label", "Image comparison, large view");
      document.documentElement.classList.add("zc-lock");
      bExp.innerHTML = ICON_CLOSE;
      bExp.setAttribute("aria-label", "Close large view");
      bExp.title = "Close large view (Esc)";
      loadFull();
      bExp.focus();
    };
    const close = () => {
      expanded = false;
      media.classList.remove("is-expanded");
      ["role", "aria-modal", "aria-label"].forEach((a) => media.removeAttribute(a));
      ph.remove();
      document.documentElement.classList.remove("zc-lock");
      bExp.innerHTML = ICON_EXPAND;
      bExp.setAttribute("aria-label", "Open large view");
      bExp.title = "Open large view";
      (prevFocus && prevFocus.isConnected ? prevFocus : bExp).focus();
    };

    ctl.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const k = b.dataset.z;
      if (k === "in") zoomCenter(STEP);
      else if (k === "out") zoomCenter(1 / STEP);
      else if (k === "reset") zoomAt(1, 0, 0);
      else if (k === "expand") (expanded ? close : open)();
    });
    media.addEventListener("click", (e) => { if (expanded && e.target === media) close(); });
    document.addEventListener("keydown", (e) => {
      if (!expanded) return;
      if (e.key === "Escape") { e.preventDefault(); close(); }
      if (e.key === "Tab") { // keep focus inside the large view
        const f = [...ctl.querySelectorAll("button:not(:disabled)")];
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
      }
    });

    new ResizeObserver(apply).observe(c);
    apply();
  });
})();
