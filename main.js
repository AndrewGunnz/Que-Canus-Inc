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
    window.matchMedia("(min-width: 901px)").addEventListener("change", function (m) {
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

  /* ---------- Old one-page links (e.g. /#services) → the page that now holds that section ---------- */
  var legacy = {
    en: { services: "/services/", process: "/how-we-work/", approach: "/how-we-work/#approach", company: "/about/", team: "/about/#team", quote: "/contact/#quote", contact: "/contact/" },
    fr: { services: "/fr/services/", process: "/fr/notre-facon-de-faire/", approach: "/fr/notre-facon-de-faire/#approach", company: "/fr/a-propos/", team: "/fr/a-propos/#team", quote: "/fr/contact/#quote", contact: "/fr/contact/" }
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

  /* ---------- Quote form ---------- */
  var form = document.getElementById("quote-form");
  var sent = document.getElementById("quote-sent");
  if (form && sent) {
    var msg = {
      en: { required: "Required.", contact: "Enter an email or a phone number." },
      fr: { required: "Champ obligatoire.", contact: "Entrez un courriel ou un numéro de téléphone." }
    }[lang];

    var looksLikeContact = function (v) {
      return /\S+@\S+\.\S+/.test(v) || v.replace(/\D/g, "").length >= 10;
    };

    var validate = function (field) {
      var err = document.getElementById(field.id + "-error");
      var v = field.value.trim();
      var problem = "";
      if (field.required && !v) problem = msg.required;
      else if (field.name === "contact" && v && !looksLikeContact(v)) problem = msg.contact;
      field.setAttribute("aria-invalid", problem ? "true" : "false");
      if (err) err.textContent = problem;
      return !problem;
    };

    form.addEventListener("blur", function (e) {
      if (e.target.matches(".input[required], [name=contact]") && e.target.value) validate(e.target);
    }, true);
    form.addEventListener("input", function (e) {
      if (e.target.getAttribute("aria-invalid") === "true") validate(e.target);
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var fields = form.querySelectorAll(".input[required], [name=contact]");
      var firstBad = null;
      fields.forEach(function (f) { if (!validate(f) && !firstBad) firstBad = f; });
      if (firstBad) { firstBad.focus(); return; }

      // TODO: connect to the real endpoint (Formspree, Netlify Forms, or an email relay).
      // Set form.action and remove preventDefault-based handling, or POST with fetch here.
      form.hidden = true;
      sent.hidden = false;
      requestAnimationFrame(function () { sent.classList.add("is-in"); });
      sent.querySelector("h3").focus({ preventScroll: true });
    });

    document.getElementById("quote-reset").addEventListener("click", function () {
      form.reset();
      form.querySelectorAll("[aria-invalid]").forEach(function (f) { f.setAttribute("aria-invalid", "false"); });
      sent.classList.remove("is-in");
      sent.hidden = true;
      form.hidden = false;
      form.querySelector(".input").focus();
    });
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
