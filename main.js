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

  /* ---------- Services equipment: two looping carousels on phones ----------
     Each set of four slides right to left every 4 s and loops seamlessly
     through a clone at each end. Swipe works natively (scroll snap). Autoplay
     pauses off-screen, while the tab is hidden, while touched or focused, and
     never runs with reduced motion. Above 520px everything is undone. */
  var equip = document.querySelector("[data-equip]");
  if (equip && window.matchMedia) {
    var phoneMq = window.matchMedia("(max-width: 520px)");
    var EQ = lang === "fr"
      ? { region: "carrousel", label: "Équipement, partie ", of: " de " }
      : { region: "carousel", label: "Equipment, part ", of: " of " };
    var carousels = [];

    var makeCarousel = function (set, n) {
      var slides = Array.prototype.slice.call(set.children);
      var count = slides.length;
      var box = document.createElement("div");
      box.className = "equip__carousel";
      box.setAttribute("role", "region");
      box.setAttribute("aria-roledescription", EQ.region);
      box.setAttribute("aria-label", EQ.label + n);
      set.parentNode.insertBefore(box, set);
      box.appendChild(set);
      var dots = document.createElement("div");
      dots.className = "equip__dots";
      dots.setAttribute("aria-hidden", "true");
      slides.forEach(function (sl, k) {
        dots.appendChild(document.createElement("i"));
        sl.setAttribute("aria-label", (k + 1) + EQ.of + count);
        var im = sl.querySelector("img");
        if (im) im.loading = "eager";
      });
      box.appendChild(dots);
      var cloneOf = function (sl) {
        var c = sl.cloneNode(true);
        c.setAttribute("aria-hidden", "true");
        c.setAttribute("inert", "");
        c.removeAttribute("aria-label");
        c.classList.add("is-in", "equip--clone");
        return c;
      };
      set.insertBefore(cloneOf(slides[count - 1]), slides[0]);
      set.appendChild(cloneOf(slides[0]));
      set.classList.add("is-carousel");
      set.tabIndex = 0;

      var pos = 1, idle = 0, visible = false, touching = false, focused = false;
      var width = function () { return (set.children[1].offsetLeft - set.children[0].offsetLeft) || set.clientWidth || 1; };
      var jump = function (p) {
        set.style.scrollSnapType = "none";
        set.scrollLeft = p * width();
        void set.offsetWidth;
        set.style.scrollSnapType = "";
        pos = p;
      };
      var mark = function () {
        var real = (pos - 1 + count) % count;
        Array.prototype.forEach.call(dots.children, function (d, k) { d.classList.toggle("is-on", k === real); });
      };
      var settle = function () {
        pos = Math.round(set.scrollLeft / width());
        if (pos <= 0) jump(count);
        else if (pos >= count + 1) jump(1);
        mark();
      };
      var onScroll = function () { clearTimeout(idle); idle = setTimeout(settle, 120); };
      /* One shared clock drives both carousels so they slide together; a
         carousel that is touched, focused or off-screen sits that beat out. */
      var lastTouch = 0;
      var tick = function () {
        if (!visible || touching || focused || Date.now() - lastTouch < 2500) return;
        pos += 1;
        mark();
        set.scrollTo({ left: pos * width(), behavior: "smooth" });
      };
      var onDown = function () { touching = true; };
      var onUp = function () { touching = false; lastTouch = Date.now(); };
      var onFocusIn = function () { focused = true; };
      var onFocusOut = function () { focused = false; };
      var onResize = function () { jump(pos); };
      set.addEventListener("scroll", onScroll, { passive: true });
      set.addEventListener("touchstart", onDown, { passive: true });
      set.addEventListener("touchend", onUp, { passive: true });
      set.addEventListener("touchcancel", onUp, { passive: true });
      set.addEventListener("pointerdown", onDown);
      set.addEventListener("pointerup", onUp);
      box.addEventListener("focusin", onFocusIn);
      box.addEventListener("focusout", onFocusOut);
      window.addEventListener("resize", onResize);
      var obs = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
      }, { threshold: 0.35 }) : null;
      if (obs) obs.observe(box); else visible = true;
      jump(1); mark();

      var teardown = function () {
        clearTimeout(idle);
        if (obs) obs.disconnect();
        set.removeEventListener("scroll", onScroll);
        set.removeEventListener("touchstart", onDown);
        set.removeEventListener("touchend", onUp);
        set.removeEventListener("touchcancel", onUp);
        set.removeEventListener("pointerdown", onDown);
        set.removeEventListener("pointerup", onUp);
        window.removeEventListener("resize", onResize);
        set.querySelectorAll(".equip--clone").forEach(function (c) { c.remove(); });
        slides.forEach(function (sl) {
          sl.removeAttribute("aria-label");
        });
        set.classList.remove("is-carousel");
        set.removeAttribute("tabindex");
        set.style.scrollSnapType = "";
        set.scrollLeft = 0;
        box.parentNode.insertBefore(set, box);
        box.remove();
      };
      return { tick: tick, teardown: teardown };
    };

    var clock = 0;
    var syncEquip = function () {
      clearInterval(clock);
      carousels.forEach(function (c) { c.teardown(); });
      carousels = [];
      if (!phoneMq.matches) return;
      equip.querySelectorAll(".equip__set").forEach(function (set, k) {
        carousels.push(makeCarousel(set, k + 1));
      });
      if (!reduceMotion) clock = setInterval(function () {
        if (document.hidden) return;
        carousels.forEach(function (c) { c.tick(); });
      }, 4000);
    };
    syncEquip();
    phoneMq.addEventListener("change", syncEquip);
  }

  /* ---------- Home cinematic band: slow parallax on the photo ----------
     Moves only while the band is on screen, one transform per frame, never
     with reduced motion. The photo is 40% taller than the band, so it can
     travel most of that spare height, and zooms from 1.08 to 1 as the
     band rises through the screen, without ever showing an edge. */
  var band = document.querySelector("[data-band]");
  var bandMedia = band && band.querySelector(".h-band__media");
  if (bandMedia && !reduceMotion && "IntersectionObserver" in window && window.requestAnimationFrame) {
    var bandTick = false, bandOn = false;
    var bandPaint = function () {
      bandTick = false;
      var r = band.getBoundingClientRect();
      var vh = window.innerHeight || 1;
      // -1 when the band enters at the bottom, +1 when it leaves at the top
      var progress = Math.max(-1, Math.min(1, (vh / 2 - (r.top + r.height / 2)) / (vh / 2 + r.height / 2)));
      var zoom = 1.04 - progress * 0.04;
      // travel within the photo's spare height above (moving down) or below
      // (moving up); on phones there is more spare photo above than below
      var above = -bandMedia.offsetTop;
      var below = bandMedia.offsetHeight - r.height - above;
      var room = progress > 0 ? above : below;
      bandMedia.style.transform = "translate3d(0," + (progress * room * 0.8).toFixed(1) + "px,0) scale(" + zoom.toFixed(4) + ")";
    };
    var bandQueue = function () { if (bandOn && !bandTick) { bandTick = true; window.requestAnimationFrame(bandPaint); } };
    new IntersectionObserver(function (entries) {
      bandOn = entries[0].isIntersecting;
      if (bandOn) bandQueue();
    }, { rootMargin: "100px 0px" }).observe(band);
    window.addEventListener("scroll", bandQueue, { passive: true });
    window.addEventListener("resize", bandQueue);
  }

  /* ---------- Home cinematic band: six-photo slideshow ----------
     A slow crossfade every 6.5 s while the band is on screen and the tab is
     visible. Each photo loads just before its turn. The headline moves to the
     open side of each photo (data-side), fading out and back in only when the
     side changes. Reduced motion: the first photo stays, no autoplay. */
  var slides = band ? band.querySelectorAll(".h-band__img") : [];
  if (slides.length > 1 && !reduceMotion && "IntersectionObserver" in window) {
    var slideAt = 0, slideTimer = 0, slideVisible = false;
    var bandText = band.querySelector("[data-band-text]");
    var loadSlide = function (img) {
      if (img && img.getAttribute("data-src")) {
        img.srcset = img.getAttribute("data-srcset");
        img.src = img.getAttribute("data-src");
        img.removeAttribute("data-src");
        img.removeAttribute("data-srcset");
      }
    };
    var showSlide = function (next) {
      var from = slides[slideAt], to = slides[next];
      var go = function () {
        from.classList.remove("is-active");
        from.classList.add("is-leaving");
        to.classList.remove("is-leaving");
        to.classList.add("is-active");
        window.setTimeout(function () { from.classList.remove("is-leaving"); }, 1600);
        var side = to.getAttribute("data-side");
        if (side !== band.getAttribute("data-side")) {
          bandText.classList.add("is-out");
          window.setTimeout(function () {
            band.setAttribute("data-side", side);
            bandText.classList.remove("is-out");
          }, 420);
        }
        slideAt = next;
        loadSlide(slides[(next + 1) % slides.length]);
      };
      // Wait for the photo to be decoded so it never fades in half-drawn
      if (to.complete && to.naturalWidth) go();
      else if (to.decode) to.decode().then(go, go);
      else to.addEventListener("load", go, { once: true });
    };
    var slideStop = function () { window.clearInterval(slideTimer); slideTimer = 0; };
    var slideStart = function () {
      if (slideTimer || !slideVisible || document.hidden) return;
      loadSlide(slides[(slideAt + 1) % slides.length]);
      slideTimer = window.setInterval(function () { showSlide((slideAt + 1) % slides.length); }, 6500);
    };
    new IntersectionObserver(function (entries) {
      slideVisible = entries[0].isIntersecting;
      if (slideVisible) slideStart(); else slideStop();
    }, { rootMargin: "200px 0px" }).observe(band);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) slideStop(); else slideStart();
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
  var hashKey = location.hash.slice(1);
  var target = home && hashKey && Object.prototype.hasOwnProperty.call(legacy[lang], hashKey) && legacy[lang][hashKey];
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
      var pad = 24, capSpace = 120;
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
      var roleBox = viewer.querySelector(".zoom__role");
      roleBox.textContent = "";
      (member.dataset.zoomTitles ? member.dataset.zoomTitles.split("|") : [member.querySelector(".member__role").textContent]).forEach(function (title) {
        var line = document.createElement("span");
        line.className = "zoom__line";
        line.textContent = title;
        roleBox.appendChild(line);
      });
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
