/* Que-Canus Inc. — progressive enhancement only. The page is complete without it. */
(function () {
  "use strict";

  var doc = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var lang = doc.lang && doc.lang.slice(0, 2) === "fr" ? "fr" : "en";

  /* ---------- Hero speed streaks (seeded, so every visit looks the same) ---------- */
  var streaks = document.querySelector(".logo-streaks");
  if (streaks && !reduceMotion) {
    var seed = 7;
    var rnd = function () { return (seed = (seed * 16807) % 2147483647) / 2147483647; };
    var frag = document.createDocumentFragment();
    // Geometry mirrors the design file, in logo units (2172 wide). Field: x 0–1440, y 150–410.
    var FH = 260;
    for (var k = 0; k < 24; k++) {
      var y = 185 + rnd() * 210, len = 80 + rnd() * 240, d = 0.9 + rnd() * 1.4,
          b = 1.0 + rnd() * 1.2, op = 0.12 + rnd() * 0.4, sw = 1.5 + rnd() * 2.5;
      var i = document.createElement("i");
      i.style.top = ((y - 150) / FH * 100).toFixed(2) + "%";
      i.style.width = (len / 2172 * 100).toFixed(3) + "cqw";
      i.style.height = "max(1px, " + (sw / 2172 * 100).toFixed(3) + "cqw)";
      // anchored at the cab end of the field; spawn just ahead of the cab (x≈1500)
      // and sweep all the way off the left edge of the screen
      i.style.setProperty("--from", ((60 + len) / 2172 * 100).toFixed(3) + "cqw");
      i.style.setProperty("--to", "calc(-1 * var(--field-w) - 2cqw)");
      i.style.setProperty("--d", d.toFixed(2) + "s");
      i.style.setProperty("--b", b.toFixed(2) + "s");
      i.style.setProperty("--o", op.toFixed(2));
      if (k % 4 === 0) i.style.setProperty("--streak", "#8fb3d9");
      frag.appendChild(i);
    }
    streaks.appendChild(frag);
  }

  /* ---------- Pause idle hero loops when off-screen ---------- */
  var hero = document.querySelector(".hero");
  if (hero && "IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      hero.setAttribute("data-paused", entries[0].isIntersecting ? "false" : "true");
    }).observe(hero);
  }

  /* ---------- Header state ---------- */
  var header = document.querySelector(".site-header");
  var onScroll = function () {
    header.setAttribute("data-scrolled", window.scrollY > 8 ? "true" : "false");
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  var toggle = document.querySelector(".menu-toggle");
  var nav = document.getElementById("site-nav");
  var setMenu = function (open) {
    toggle.setAttribute("aria-expanded", String(open));
    nav.setAttribute("data-open", String(open));
    toggle.setAttribute("aria-label", open
      ? (lang === "fr" ? "Fermer le menu" : "Close menu")
      : (lang === "fr" ? "Ouvrir le menu" : "Open menu"));
  };
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      setMenu(toggle.getAttribute("aria-expanded") !== "true");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setMenu(false);
        toggle.focus();
      }
    });
    window.matchMedia("(min-width: 56.3125em)").addEventListener("change", function (m) {
      if (m.matches) setMenu(false);
    });
  }

  /* ---------- Scroll reveals ---------- */
  var revealables = document.querySelectorAll("[data-reveal], .steps, .plate");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.12 });
    revealables.forEach(function (el) { io.observe(el); });
  } else {
    revealables.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* ---------- Home stats: count up once when they scroll into view ----------
     The final figures are in the HTML (search engines, no-JS, reduced motion). */
  var counters = document.querySelectorAll("[data-count]");
  if (counters.length && !reduceMotion && "IntersectionObserver" in window && window.requestAnimationFrame) {
    var fmt = function (n) { return n.toLocaleString(lang === "fr" ? "fr-CA" : "en-CA").replace(/\u202f|\u00a0/g, " "); };
    var paint = function (el, n) { el.textContent = fmt(n) + (el.getAttribute("data-suffix") || ""); };
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        cio.unobserve(entry.target);
        var el = entry.target, end = +el.getAttribute("data-count"), t0 = null, dur = 1400,
            wait = 120 + (parseFloat(getComputedStyle(el.closest("[style]") || el).getPropertyValue("--i")) || 0) * 70;
        (function step(t) {
          if (t0 === null) t0 = t + wait;
          var p = Math.max(0, Math.min((t - t0) / dur, 1));
          paint(el, Math.round(end * (1 - Math.pow(1 - p, 4))));
          if (p < 1) requestAnimationFrame(step);
        })(performance.now());
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight) return; // already on screen: leave the final value
      paint(el, 0);
      cio.observe(el);
    });
  }

  /* ---------- Old one-page links (e.g. /#services) → the page that now holds that section ---------- */
  var legacy = {
    en: { services: "/services/", process: "/how-we-work/", approach: "/how-we-work/#approach", company: "/about/", team: "/about/#team", quote: "/quote/", contact: "/contact/" },
    fr: { services: "/fr/services/", process: "/fr/notre-facon-de-faire/", approach: "/fr/notre-facon-de-faire/#approach", company: "/fr/a-propos/", team: "/fr/a-propos/#team", quote: "/fr/soumission/", contact: "/fr/contact/" }
  };
  var home = location.pathname === "/" || location.pathname === "/index.html" || /^\/fr\/(index\.html)?$/.test(location.pathname);
  var target = home && location.hash && legacy[lang][location.hash.slice(1)];
  if (target) location.replace(target);

  /* ---------- Services map: run the route pulse only while the map is on screen ---------- */
  var mapFx = document.querySelector(".map__fx");
  if (mapFx && mapFx.pauseAnimations) {
    mapFx.pauseAnimations();
    if (!reduceMotion && "IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) mapFx.unpauseAnimations(); else mapFx.pauseAnimations();
      }, { threshold: 0.25 }).observe(mapFx);
    }
  }

  /* ---------- Team photo viewer: the photo grows out of its card to the centre,
     the page blurs behind it; X, a click anywhere or Escape sends it back ---------- */
  var zoomButtons = document.querySelectorAll(".member__zoom");
  if (zoomButtons.length) {
    var t = lang === "fr" ? { close: "Fermer" } : { close: "Close" };
    var viewer = document.createElement("div");
    viewer.className = "zoom";
    viewer.hidden = true;
    viewer.setAttribute("role", "dialog");
    viewer.setAttribute("aria-modal", "true");
    viewer.innerHTML =
      '<div class="zoom__backdrop"></div>' +
      '<img class="zoom__img" alt="">' +
      '<div class="zoom__caption"><p class="zoom__name"></p><p class="zoom__role"></p></div>' +
      '<button class="zoom__close" type="button" aria-label="' + t.close + '">' +
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>';
    document.body.appendChild(viewer);
    var zImg = viewer.querySelector(".zoom__img");
    var zCap = viewer.querySelector(".zoom__caption");
    var zClose = viewer.querySelector(".zoom__close");
    var current = null; // { button, img }
    var DURATION = reduceMotion ? 0 : 480;

    var targetRect = function () {
      var pad = 24, capSpace = 96;
      var maxW = Math.min(window.innerWidth - pad * 2, 520);
      var maxH = window.innerHeight - pad * 2 - capSpace;
      var w = maxW, h = w * 6 / 5;               // photos are 5:6 (w:h)
      if (h > maxH) { h = maxH; w = h * 5 / 6; }
      return { left: (window.innerWidth - w) / 2, top: Math.max(pad, (window.innerHeight - h - capSpace) / 2), width: w, height: h };
    };
    // transform that maps the big (target) box onto the small card box
    var fromCard = function (card, big) {
      return "translate(" + (card.left - big.left) + "px," + (card.top - big.top) + "px) scale(" + (card.width / big.width) + "," + (card.height / big.height) + ")";
    };

    var open = function (button) {
      if (current) return;
      var img = button.querySelector("img");
      var member = button.closest(".member");
      var card = img.getBoundingClientRect();
      var big = targetRect();
      current = { button: button, img: img };
      zImg.src = img.currentSrc || img.src;
      zImg.style.left = big.left + "px"; zImg.style.top = big.top + "px";
      zImg.style.width = big.width + "px"; zImg.style.height = big.height + "px";
      zImg.style.transition = "none";
      zImg.style.transform = reduceMotion ? "none" : fromCard(card, big);
      zCap.style.top = (big.top + big.height + 18) + "px";
      viewer.querySelector(".zoom__name").textContent = member.querySelector(".member__name").textContent;
      viewer.querySelector(".zoom__role").textContent = member.querySelector(".member__role").textContent;
      viewer.setAttribute("aria-label", member.querySelector(".member__name").textContent);
      viewer.hidden = false;
      doc.classList.add("zoom-lock");
      img.style.visibility = "hidden";             // the card photo "becomes" the big one
      void zImg.offsetWidth;                        // commit the start position
      zImg.style.transition = "";
      zImg.style.transform = "none";
      viewer.classList.add("is-open");
      zClose.focus({ preventScroll: true });
    };

    var close = function () {
      if (!current) return;
      var c = current; current = null;
      var big = zImg.getBoundingClientRect();
      var card = c.img.getBoundingClientRect();
      viewer.classList.remove("is-open");
      zImg.style.transform = reduceMotion ? "none" : fromCard(card, big);
      var done = function () {
        viewer.hidden = true;
        c.img.style.visibility = "";
        zImg.style.transform = ""; zImg.removeAttribute("src");
        doc.classList.remove("zoom-lock");
      };
      setTimeout(done, DURATION);
      c.button.focus({ preventScroll: true });
    };

    zoomButtons.forEach(function (b) { b.addEventListener("click", function () { open(b); }); });
    viewer.addEventListener("click", close);       // X, the photo, or anywhere on screen
    document.addEventListener("keydown", function (e) {
      if (!current) return;
      if (e.key === "Escape") { e.preventDefault(); close(); }
      if (e.key === "Tab") { e.preventDefault(); zClose.focus(); } // keep focus inside the viewer
    });
    window.addEventListener("resize", function () { if (current) close(); });
  }

  /* ---------- Contact form (general inquiries; quotes use the questionnaire on /quote/) ---------- */
  var cform = document.getElementById("contact-form");
  var csent = document.getElementById("contact-sent");
  if (cform && csent) {
    var cmsg = {
      en: { required: "Required.", email: "Enter a valid email address.", phone: "Enter a valid phone number.", sending: "Sending…",
            errors: { "not-configured": "Online messages aren’t switched on yet. Please try again later.", "rate-limited": "Too many attempts. Please wait a minute, then try again.", "verification-failed": "We couldn’t verify the message. Please try again.", generic: "Something went wrong and your message wasn’t sent. Please try again." } },
      fr: { required: "Champ obligatoire.", email: "Entrez une adresse courriel valide.", phone: "Entrez un numéro de téléphone valide.", sending: "Envoi…",
            errors: { "not-configured": "Les messages en ligne ne sont pas encore activés. Veuillez réessayer plus tard.", "rate-limited": "Trop de tentatives. Veuillez patienter une minute, puis réessayer.", "verification-failed": "Nous n’avons pas pu vérifier le message. Veuillez réessayer.", generic: "Un problème est survenu et votre message n’a pas été envoyé. Veuillez réessayer." } }
    }[lang];
    var cAlert = cform.querySelector("[data-contact-alert]");
    var cBtn = cform.querySelector("[data-contact-submit]");
    var cLabel = cform.querySelector("[data-contact-label]");
    var cLabelText = cLabel.textContent;
    var cBusy = false;
    var cId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    var tsId = null;

    var cValidate = function (field) {
      var err = document.getElementById(field.id + "-error");
      var v = field.value.trim();
      var problem = "";
      if (field.required && !v) problem = cmsg.required;
      else if (field.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) problem = cmsg.email;
      else if (field.type === "tel" && v && v.replace(/\D/g, "").length < 7) problem = cmsg.phone;
      field.setAttribute("aria-invalid", problem ? "true" : "false");
      if (err) err.textContent = problem;
      return !problem;
    };
    cform.addEventListener("blur", function (e) { if (e.target.matches(".input") && e.target.value) cValidate(e.target); }, true);
    cform.addEventListener("input", function (e) { if (e.target.getAttribute("aria-invalid") === "true") cValidate(e.target); });

    // Turnstile, only when the site has a key configured
    var tsReady = fetch("/api/turnstile-config", { credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (cfg) {
        if (!cfg || !cfg.siteKey) return null;
        return new Promise(function (resolve) {
          window.qcContactTurnstile = function () {
            tsId = window.turnstile.render(cform.querySelector("[data-contact-turnstile]"), { sitekey: cfg.siteKey, action: "contact", appearance: "interaction-only", language: lang });
            resolve(tsId);
          };
          var s = document.createElement("script");
          s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=qcContactTurnstile";
          s.async = true;
          s.onerror = function () { resolve(null); };
          document.head.appendChild(s);
        });
      })
      .catch(function () { return null; });

    var setBusy = function (on) {
      cBusy = on;
      cBtn.disabled = on;
      cBtn.setAttribute("aria-busy", on ? "true" : "false");
      cLabel.textContent = on ? cmsg.sending : cLabelText;
    };
    var showErr = function (m) { cAlert.textContent = m; cAlert.hidden = !m; };

    cform.addEventListener("submit", function (e) {
      e.preventDefault();
      if (cBusy) return;
      var firstBad = null;
      cform.querySelectorAll(".input").forEach(function (f) { if (!cValidate(f) && !firstBad) firstBad = f; });
      if (firstBad) { firstBad.focus(); return; }
      showErr("");
      setBusy(true);
      tsReady.then(function () {
        var body = new URLSearchParams(new FormData(cform));
        body.append("lang", lang);
        body.append("submission_id", cId);
        if (tsId !== null && window.turnstile) body.set("cf-turnstile-response", window.turnstile.getResponse(tsId) || "");
        return fetch(cform.action, { method: "POST", body: body, credentials: "same-origin" });
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (b) { return { ok: res.ok && b.ok, body: b }; });
      }).then(function (r) {
        if (r.ok) {
          cform.hidden = true;
          csent.hidden = false;
          requestAnimationFrame(function () { csent.classList.add("is-in"); });
          csent.querySelector("h2").focus({ preventScroll: true });
          return;
        }
        showErr(cmsg.errors[r.body && r.body.error] || cmsg.errors.generic);
        setBusy(false);
        if (tsId !== null && window.turnstile) window.turnstile.reset(tsId);
      }).catch(function () { showErr(cmsg.errors.generic); setBusy(false); });
    });
  }

  // Old "#quote" links to the contact page now open the questionnaire
  if (/\/contact\/$/.test(location.pathname) && location.hash === "#quote") {
    location.replace(lang === "fr" ? "/fr/soumission/" : "/quote/");
  }

  /* ---------- Cookie consent (Québec Law 25: opt-in, refusing as easy as accepting) ----------
     Stores { analytics: true|false, at: ISO date } under "qc-consent-v1".
     Anything that sets non-essential cookies (analytics, pixels) must check
     window.qcConsent.analytics === true, or wait for the "qc:consent" event. */
  var consent = document.getElementById("consent");
  if (consent) {
    var KEY = "qc-consent-v1";
    var opener = null;
    var read = function () {
      try { return JSON.parse(window.localStorage.getItem(KEY)); } catch (e) { return null; }
    };
    var stored = read();
    window.qcConsent = stored || { analytics: false, at: null };

    var showConsent = function (fromButton) {
      opener = fromButton || null;
      consent.hidden = false;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { consent.classList.add("is-in"); });
      });
      if (fromButton) consent.querySelector("[data-consent]").focus({ preventScroll: true });
    };
    var hideConsent = function () {
      consent.classList.remove("is-in");
      var done = function () { consent.hidden = true; consent.removeEventListener("transitionend", done); };
      consent.addEventListener("transitionend", done);
      setTimeout(done, 400);
      if (opener) { opener.focus({ preventScroll: true }); opener = null; }
    };

    consent.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-consent]");
      if (!btn) return;
      var value = { analytics: btn.getAttribute("data-consent") === "accept", at: new Date().toISOString() };
      try { window.localStorage.setItem(KEY, JSON.stringify(value)); } catch (err) { /* private mode: choice lasts this visit */ }
      window.qcConsent = value;
      document.dispatchEvent(new CustomEvent("qc:consent", { detail: value }));
      hideConsent();
    });

    document.querySelectorAll("[data-consent-open]").forEach(function (b) {
      b.addEventListener("click", function () { showConsent(b); });
    });

    if (!stored) setTimeout(function () { showConsent(null); }, reduceMotion ? 0 : 1600);
  }
})();
