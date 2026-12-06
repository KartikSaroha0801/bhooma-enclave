/* Bhooma Enclave — interactions & animations (no dependencies) */
(() => {
  "use strict";

  const CFG = window.BHOOMA_CONFIG || {};
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const body = document.body;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ------------------------------------------------------------------
   * Preloader
   * ------------------------------------------------------------------ */
  const started = performance.now();
  const MIN_SHOW = reduceMotion ? 0 : 1300;
  let loaded = false;
  const finishLoading = () => {
    if (loaded) return;
    loaded = true;
    const wait = Math.max(0, MIN_SHOW - (performance.now() - started));
    setTimeout(() => body.classList.remove("is-loading"), wait);
  };
  if (document.readyState === "complete") finishLoading();
  else window.addEventListener("load", finishLoading);
  setTimeout(finishLoading, 4000); // never block the page on a slow asset

  /* ------------------------------------------------------------------
   * Split headline into words for the staggered reveal
   * ------------------------------------------------------------------ */
  $$("[data-split]").forEach((el) => {
    let i = 0;
    const split = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            const w = document.createElement("span");
            w.className = "w";
            const inner = document.createElement("span");
            inner.textContent = part;
            inner.style.setProperty("--i", i++);
            w.appendChild(inner);
            frag.appendChild(w);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1) {
          split(child);
        }
      });
    };
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    split(el);
    $$(".w", el).forEach((w) => w.setAttribute("aria-hidden", "true"));
    requestAnimationFrame(() => el.classList.add("is-ready"));
  });

  /* ------------------------------------------------------------------
   * Count-up numbers
   * ------------------------------------------------------------------ */
  const fmt = new Intl.NumberFormat("en-IN");
  const countUp = (el) => {
    if (el.dataset.counted) return;
    el.dataset.counted = "1";
    const target = parseFloat(el.dataset.count);
    if (reduceMotion || !isFinite(target)) { el.textContent = fmt.format(target); return; }
    const dur = 1600;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt.format(Math.round(target * e));
      if (p < 1) requestAnimationFrame(tick);
    };
    el.textContent = "0";
    requestAnimationFrame(tick);
  };

  /* ------------------------------------------------------------------
   * Scroll reveal
   * ------------------------------------------------------------------ */
  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("is-in");
      $$("[data-count]", en.target).forEach(countUp);
      revealIO.unobserve(en.target);
    });
  }, { threshold: 0.14, rootMargin: "0px 0px -6% 0px" });
  $$("[data-reveal]").forEach((el) => revealIO.observe(el));

  const countIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { countUp(en.target); countIO.unobserve(en.target); }
    });
  }, { threshold: 0.6 });
  $$("[data-count]").forEach((el) => {
    if (!el.closest("[data-reveal]")) countIO.observe(el);
  });

  /* ------------------------------------------------------------------
   * Scroll-driven: nav state, progress bar, parallax, floating buttons
   * ------------------------------------------------------------------ */
  const header = $(".site-header");
  const progress = $(".scroll-progress");
  const parallaxEls = reduceMotion ? [] : $$("[data-parallax]");
  let lastY = window.scrollY;
  let ticking = false;

  // keep the mobile action bar out of the way of the enquiry form & footer links
  let barBlocked = false;
  const blockers = new Set();
  const barIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => (en.isIntersecting ? blockers.add(en.target) : blockers.delete(en.target)));
    barBlocked = blockers.size > 0;
    onScroll();
  }, { threshold: 0.08 });
  ["#enquiry-form", ".footer"].forEach((s) => { const el = $(s); if (el) barIO.observe(el); });

  const onScroll = () => {
    const y = window.scrollY;
    const vh = window.innerHeight;
    const max = document.documentElement.scrollHeight - vh;

    header.classList.toggle("is-scrolled", y > 40);
    const menuOpen = $(".nav__toggle").getAttribute("aria-expanded") === "true";
    if (!menuOpen) header.classList.toggle("nav-hidden", y > vh * 0.9 && y > lastY + 2);
    if (y < lastY - 2) header.classList.remove("nav-hidden");

    progress.style.setProperty("--p", max > 0 ? (y / max).toFixed(4) : 0);
    if (y < vh * 0.5) $$(".nav__links a.is-active").forEach((a) => a.classList.remove("is-active")); // back on the hero
    body.classList.toggle("show-bar", y > vh * 0.55 && !barBlocked);
    body.classList.toggle("show-top", y > vh * 1.4);

    parallaxEls.forEach((el) => {
      const host = el.parentElement;
      const r = host.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      const speed = parseFloat(el.dataset.parallax) || 0;
      const offset = (r.top + r.height / 2 - vh / 2) * -speed;
      el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
    });

    lastY = y;
    ticking = false;
  };
  window.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  onScroll();

  /* active section highlight in the nav */
  const navLinks = $$(".nav__links a");
  const sectionIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      navLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === "#" + en.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  $$("main section[id]").forEach((s) => sectionIO.observe(s));

  /* ------------------------------------------------------------------
   * Mobile menu
   * ------------------------------------------------------------------ */
  const toggle = $(".nav__toggle");
  const menu = $("#mobile-menu");
  const setMenu = (open) => {
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menu.hidden = !open;
    header.classList.remove("nav-hidden");
  };
  toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
  $$("a", menu).forEach((a) => a.addEventListener("click", () => setMenu(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) setMenu(false); });

  /* ------------------------------------------------------------------
   * Liquid glass: pointer-tracked specular highlight
   * ------------------------------------------------------------------ */
  if (finePointer && !reduceMotion) {
    let pending = null;
    let queued = false;
    document.addEventListener("pointermove", (e) => {
      pending = e;
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const ev = pending;
        const g = ev.target.closest && ev.target.closest(".glass");
        if (g) {
          const r = g.getBoundingClientRect();
          g.style.setProperty("--mx", ((ev.clientX - r.left) / r.width * 100).toFixed(1) + "%");
          g.style.setProperty("--my", ((ev.clientY - r.top) / r.height * 100).toFixed(1) + "%");
        }
      });
    }, { passive: true });

    /* 3D tilt on cards */
    $$("[data-tilt]").forEach((el) => {
      el.addEventListener("pointerenter", () => {
        if (!el.classList.contains("is-in")) return;
        el.style.transition = "transform .25s cubic-bezier(.22,1,.36,1)";
        el.style.transitionDelay = "0s";
      });
      el.addEventListener("pointermove", (e) => {
        if (!el.classList.contains("is-in")) return;
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg) translateY(-4px)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transition = "transform .8s cubic-bezier(.22,1,.36,1)";
        el.style.transform = "";
      });
    });

    /* magnetic buttons */
    $$("[data-magnetic]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        el.style.transform = `translate(${(x * 0.18).toFixed(1)}px, ${(y * 0.28).toFixed(1)}px)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  }

  /* ------------------------------------------------------------------
   * Map tabs (lazy-load the Google map only when asked for)
   * ------------------------------------------------------------------ */
  const tabs = $$(".map-tabs [role=tab]");
  const glider = $(".map-tabs__glider");
  const placeGlider = (btn) => {
    if (!glider || !btn) return;
    glider.style.width = btn.offsetWidth + "px";
    glider.style.transform = `translateX(${btn.offsetLeft - 4}px)`;
  };
  tabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabs.forEach((b) => {
        const on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", String(on));
        const pane = document.getElementById(b.getAttribute("aria-controls"));
        pane.hidden = !on;
        pane.classList.toggle("is-active", on);
        if (on) {
          const frame = $("iframe[data-src]", pane);
          if (frame) { frame.src = frame.dataset.src; frame.removeAttribute("data-src"); }
        }
      });
      placeGlider(btn);
    });
  });
  const firstTab = tabs.find((t) => t.classList.contains("is-active"));
  requestAnimationFrame(() => placeGlider(firstTab));
  window.addEventListener("resize", () => placeGlider(tabs.find((t) => t.classList.contains("is-active"))));
  if (document.fonts) document.fonts.ready.then(() => placeGlider(tabs.find((t) => t.classList.contains("is-active"))));

  /* ------------------------------------------------------------------
   * Gallery filter
   * ------------------------------------------------------------------ */
  const filterBtns = $$(".filters button");
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const f = btn.dataset.filter;
      filterBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      $$(".masonry .m-item").forEach((item, i) => {
        const show = f === "all" || item.dataset.cat === f;
        if (show) {
          item.classList.remove("is-hidden");
          if (!reduceMotion) item.animate(
            [{ opacity: 0, transform: "translateY(16px) scale(.97)" }, { opacity: 1, transform: "none" }],
            { duration: 550, delay: i * 30, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" }
          );
        } else {
          item.classList.add("is-hidden");
        }
      });
    });
  });

  /* ------------------------------------------------------------------
   * Lightbox
   * ------------------------------------------------------------------ */
  const lb = $(".lightbox");
  const lbImg = $(".lightbox__stage img", lb);
  const lbCap = $(".lightbox figcaption", lb);
  const lbStage = $(".lightbox__stage", lb);
  let group = [];
  let idx = 0;
  let lastFocus = null;

  const showLb = (i) => {
    idx = (i + group.length) % group.length;
    const item = group[idx];
    lbStage.classList.remove("is-zoomed");
    lbImg.src = item.dataset.lightbox;
    lbImg.alt = (item.querySelector("img") || {}).alt || item.dataset.caption || "";
    lbCap.textContent = item.dataset.caption || "";
    lbCap.hidden = !item.dataset.caption;
    lbImg.style.animation = "none"; void lbImg.offsetWidth; lbImg.style.animation = "";
  };
  const openLb = (trigger) => {
    const inGallery = trigger.closest(".masonry");
    group = inGallery ? $$(".masonry .m-item:not(.is-hidden)") : [trigger];
    lb.classList.toggle("is-single", group.length < 2);
    lastFocus = document.activeElement;
    showLb(group.indexOf(trigger));
    lb.hidden = false;
    body.classList.add("no-scroll");
    $(".lightbox__close", lb).focus();
  };
  const closeLb = () => {
    lb.hidden = true;
    body.classList.remove("no-scroll");
    lbImg.removeAttribute("src");
    if (lastFocus) lastFocus.focus();
  };
  $$("[data-lightbox]").forEach((el) => el.addEventListener("click", () => openLb(el)));
  $(".lightbox__close", lb).addEventListener("click", closeLb);
  $(".lightbox__nav--prev", lb).addEventListener("click", () => showLb(idx - 1));
  $(".lightbox__nav--next", lb).addEventListener("click", () => showLb(idx + 1));
  lb.addEventListener("click", (e) => { if (e.target === lb || e.target === lbStage) closeLb(); });
  lbImg.addEventListener("click", () => lbStage.classList.toggle("is-zoomed"));
  document.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "Escape") closeLb();
    if (e.key === "ArrowLeft" && group.length > 1) showLb(idx - 1);
    if (e.key === "ArrowRight" && group.length > 1) showLb(idx + 1);
  });
  let touchX = null;
  lb.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener("touchend", (e) => {
    if (touchX === null || group.length < 2 || lbStage.classList.contains("is-zoomed")) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) showLb(idx + (dx < 0 ? 1 : -1));
    touchX = null;
  });

  /* ------------------------------------------------------------------
   * "Check availability" links pre-select the plot size
   * ------------------------------------------------------------------ */
  $$("[data-plot]").forEach((a) => a.addEventListener("click", () => {
    const sel = $("#f-plot");
    if (sel) sel.value = a.dataset.plot;
  }));

  /* ------------------------------------------------------------------
   * Lead capture
   * ------------------------------------------------------------------ */
  // remember campaign source (e.g. ?utm_source=facebook) for the whole visit
  try {
    const qs = new URLSearchParams(location.search);
    ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"].forEach((k) => {
      if (qs.get(k)) sessionStorage.setItem(k, qs.get(k));
    });
    if (!sessionStorage.getItem("landing_page")) sessionStorage.setItem("landing_page", location.href);
    if (!sessionStorage.getItem("first_referrer")) sessionStorage.setItem("first_referrer", document.referrer || "direct");
  } catch (_) { /* storage disabled */ }

  const normalisePhone = (v) => {
    let d = String(v || "").replace(/[^\d+]/g, "");
    d = d.replace(/^\+?91(?=\d{10}$)/, "").replace(/^0(?=\d{10}$)/, "");
    return /^[6-9]\d{9}$/.test(d) ? d : null;
  };

  const setError = (input, msg) => {
    const field = input.closest(".field");
    if (!field) return;
    field.classList.toggle("is-invalid", !!msg);
    let err = $(".err", field);
    if (msg) {
      if (!err) { err = document.createElement("span"); err.className = "err"; field.appendChild(err); }
      err.textContent = msg;
      input.setAttribute("aria-invalid", "true");
    } else {
      if (err) err.remove();
      input.removeAttribute("aria-invalid");
    }
  };

  const validate = (form) => {
    let ok = true;
    const name = form.elements.name;
    const phone = form.elements.phone;
    const email = form.elements.email;
    if (!name.value.trim() || name.value.trim().length < 2) { setError(name, "Please enter your name."); ok = false; } else setError(name, "");
    if (!normalisePhone(phone.value)) { setError(phone, "Please enter a valid 10-digit Indian mobile number."); ok = false; } else setError(phone, "");
    if (email && email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) { setError(email, "Please check the email address."); ok = false; } else if (email) setError(email, "");
    const consent = form.elements.consent;
    if (consent && consent.type === "checkbox" && !consent.checked) { ok = false; consent.focus(); }
    if (!ok) { const first = $("[aria-invalid=true]", form); if (first) first.focus(); }
    return ok;
  };

  const collect = (form) => {
    const data = {};
    new FormData(form).forEach((v, k) => { data[k] = String(v).trim(); });
    data.phone = "+91 " + normalisePhone(data.phone);
    data.form_type = form.dataset.formType || "Enquiry";
    data.page = location.href;
    try {
      ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid", "landing_page", "first_referrer"]
        .forEach((k) => { const v = sessionStorage.getItem(k); if (v) data[k] = v; });
    } catch (_) {}
    return data;
  };

  const whatsappFallback = (data) => {
    const lines = [
      `Hello Bhooma Enclave, I'd like ${data.form_type === "Brochure Download" ? "the brochure" : "plot details / a site visit"}.`,
      `Name: ${data.name}`,
      `Mobile: ${data.phone}`,
      data.email && `Email: ${data.email}`,
      data.plot_size && `Plot size: ${data.plot_size}`,
      data.visit_date && `Preferred visit date: ${data.visit_date}`,
      data.message && `Message: ${data.message}`
    ].filter(Boolean);
    window.open(`https://wa.me/${CFG.WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener");
  };

  /** Sends a lead. Resolves true when it has been handed to the backend. */
  const sendLead = async (data) => {
    if (data.website) return true; // honeypot filled → bot; pretend success
    if (!CFG.FORM_ENDPOINT) { whatsappFallback(data); return "whatsapp"; }
    // Apps Script web apps don't return CORS headers on errors, so we use a
    // "simple" no-cors POST. The request is delivered; the response is opaque.
    await fetch(CFG.FORM_ENDPOINT, {
      method: "POST",
      mode: "no-cors",
      body: new URLSearchParams(data)
    });
    return true;
  };

  const tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';

  const wireForm = (form, onSuccess) => {
    if (!form) return;
    const status = $(".form-status", form);
    const btn = $("button[type=submit]", form);
    $$("input, textarea", form).forEach((el) => el.addEventListener("input", () => {
      if (el.closest(".field.is-invalid")) setError(el, "");
    }));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      status.className = "form-status";
      status.textContent = "";
      if (!validate(form)) return;
      const data = collect(form);
      btn.disabled = true;
      btn.classList.add("is-sending");
      try {
        const result = await sendLead(data);
        try { localStorage.setItem("bhooma_lead", JSON.stringify({ name: data.name, phone: data.phone, t: Date.now() })); } catch (_) {}
        onSuccess(form, data, result);
      } catch (err) {
        status.classList.add("is-err");
        status.innerHTML = `Sorry, something went wrong. Please call us on <a href="tel:${CFG.PHONE_TEL}">${CFG.PHONE_DISPLAY}</a>.`;
      } finally {
        btn.disabled = false;
        btn.classList.remove("is-sending");
      }
    });
  };

  // main enquiry form
  wireForm($("#enquiry-form"), (form, data, result) => {
    const first = data.name.split(" ")[0];
    form.innerHTML = `
      <div class="form-success">
        <div class="form-success__tick">${tick}</div>
        <h3>Thank you, ${first.replace(/[<>&"]/g, "")}!</h3>
        <p>${result === "whatsapp"
          ? "We've opened WhatsApp with your details. Just press send and our team will reply shortly."
          : "Your enquiry has reached our team. We'll call you back within one working day."}</p>
        <p>Need us sooner? <a href="tel:${CFG.PHONE_TEL}"><b>${CFG.PHONE_DISPLAY}</b></a></p>
      </div>`;
  });

  /* ------------------------------------------------------------------
   * Brochure modal
   * ------------------------------------------------------------------ */
  const modal = $("#brochure-modal");
  const downloadBrochure = () => {
    const a = document.createElement("a");
    a.href = CFG.BROCHURE_URL;
    a.download = "Bhooma-Enclave-Brochure.pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  const openModal = () => {
    let known = null;
    try { known = JSON.parse(localStorage.getItem("bhooma_lead") || "null"); } catch (_) {}
    if (known) { downloadBrochure(); return; } // already shared details earlier
    lastFocus = document.activeElement;
    modal.hidden = false;
    body.classList.add("no-scroll");
    setTimeout(() => $("#b-name").focus(), 50);
  };
  const closeModal = () => {
    modal.hidden = true;
    body.classList.remove("no-scroll");
    if (lastFocus) lastFocus.focus();
  };
  $$("[data-open-brochure]").forEach((b) => b.addEventListener("click", openModal));
  $$("[data-close]", modal).forEach((b) => b.addEventListener("click", closeModal));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) closeModal(); });
  wireForm($("#brochure-form"), (form) => {
    downloadBrochure();
    const status = $(".form-status", form);
    status.classList.add("is-ok");
    status.textContent = "Thank you! Your download has started.";
    setTimeout(closeModal, 1800);
  });

  /* ------------------------------------------------------------------
   * Photo tunnel — scroll-driven 3D fly-through
   * ------------------------------------------------------------------ */
  (() => {
    const section = $(".tunnel");
    if (!section) return;
    if (reduceMotion) { section.classList.add("is-static"); return; }

    const world = $(".tunnel__world", section);
    const items = $$(".tunnel__item", section);
    const lines = $$(".tunnel__lines li", section);
    const finalItem = items[items.length - 1];
    const PERSPECTIVE = 1000;
    let layout = [];      // { el, z, final }
    let travel = 0;       // total camera distance
    let target = 0;       // scroll progress 0..1 (what the scroll says)
    let current = 0;      // eased progress (what we render)
    let look = { x: 0, y: 0, tx: 0, ty: 0 };
    let running = false;
    let visible = false;

    const build = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const mobile = vw < 700;
      const D = mobile ? 520 : 680;                // depth gap between photos
      const rx = vw * (mobile ? 0.25 : 0.29);       // spiral radius (x)
      const ry = vh * (mobile ? 0.2 : 0.24);        // spiral radius (y)
      const GOLDEN = 2.39996;                       // golden angle → evenly spread spiral
      layout = items.map((el, i) => {
        const final = el === finalItem;
        let x = 0, y = 0, z;
        if (final) {
          z = -(items.length) * D;
          el.style.setProperty("--w", Math.min(vw * (mobile ? 0.9 : 0.74), 1150) + "px");
        } else {
          const a = i * GOLDEN + 0.9;
          x = Math.cos(a) * rx;
          y = Math.sin(a) * ry + (mobile ? vh * 0.06 : 0);
          z = -(i * D) - D * 0.55;
        }
        el.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z}px)`;
        return { el, z, final };
      });
      // stop the camera so the gate sits just in front of us
      travel = Math.abs(layout[layout.length - 1].z) - 170;
    };

    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) * 0.35 + t * 0.65;

    const readScroll = () => {
      const r = section.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      target = span > 0 ? clamp(-r.top / span, 0, 1) : 0;
    };

    const render = () => {
      const travelP = ease(clamp(current / 0.9, 0, 1)); // last 10% of scroll = dwell at the gate
      const cam = travelP * travel;
      world.style.transform =
        `rotateX(${(-look.y * 3).toFixed(2)}deg) rotateY(${(look.x * 4).toFixed(2)}deg) translateZ(${cam.toFixed(1)}px)`;

      layout.forEach(({ el, z, final }) => {
        const zz = z + cam; // position relative to the viewer (0 = screen plane)
        let o;
        if (zz < -3400) o = 0;
        else if (zz < -2300) o = (zz + 3400) / 1100;
        else o = 1;
        if (!final && zz > 180) o *= clamp(1 - (zz - 180) / 420, 0, 1);
        el.style.opacity = o.toFixed(3);
        el.style.visibility = o < 0.01 || zz > PERSPECTIVE - 60 ? "hidden" : "visible";
        el.style.setProperty("--b", (0.45 + 0.55 * clamp((zz + 3000) / 3000, 0, 1)).toFixed(3));
      });

      section.style.setProperty("--tp", current.toFixed(4));
      section.classList.toggle("is-moving", current > 0.015);
      section.classList.toggle("is-arrived", current > 0.86);
      lines.forEach((li) => {
        const on = current >= parseFloat(li.dataset.from) && current < parseFloat(li.dataset.to);
        li.classList.toggle("is-on", on);
      });
    };

    const loop = () => {
      current += (target - current) * 0.09;
      look.x += (look.tx - look.x) * 0.06;
      look.y += (look.ty - look.y) * 0.06;
      render();
      const settled = Math.abs(target - current) < 0.0004 &&
        Math.abs(look.tx - look.x) < 0.001 && Math.abs(look.ty - look.y) < 0.001;
      if (settled || !visible) { running = false; return; }
      requestAnimationFrame(loop);
    };
    const kick = () => {
      if (running || !visible) return;
      running = true;
      requestAnimationFrame(loop);
    };

    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible) { readScroll(); kick(); }
    }, { rootMargin: "200px 0px" }).observe(section);

    window.addEventListener("scroll", () => { if (visible) { readScroll(); kick(); } }, { passive: true });
    window.addEventListener("resize", () => { build(); readScroll(); current = target; render(); });

    if (finePointer) {
      section.addEventListener("pointermove", (e) => {
        look.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        look.ty = (e.clientY / window.innerHeight - 0.5) * 2;
        kick();
      });
      section.addEventListener("pointerleave", () => { look.tx = 0; look.ty = 0; kick(); });
    }

    build();
    readScroll();
    current = target;
    render();
  })();

  /* ------------------------------------------------------------------
   * Misc
   * ------------------------------------------------------------------ */
  $$("[data-year]").forEach((el) => { el.textContent = new Date().getFullYear(); });
  const dateInput = $("#f-date");
  if (dateInput) dateInput.min = new Date().toISOString().split("T")[0];
})();
