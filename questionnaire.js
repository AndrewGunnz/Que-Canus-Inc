/* Que-Canus questionnaires: the freight quote (/quote/) and the contact form (/contact/).
   One question at a time, auto-advance on simple choices, answers kept for the session,
   review + edit, Turnstile when configured, one submission per questionnaire.
   The form's data-kind ("quote" or "contact") picks the endpoint, summary and payload. */
(function () {
  "use strict";
  var form = document.getElementById("qf");
  if (!form) return;

  var doc = document.documentElement;
  var lang = doc.lang && doc.lang.slice(0, 2) === "fr" ? "fr" : "en";
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var kind = form.dataset.kind === "contact" ? "contact" : "quote";
  var STORE = "qc-" + kind + "-v1";

  var T = {
    en: {
      progress: "Question {n} of {t}", review: "Review", sent: "Request sent", sentContact: "Message sent", reviewLiveContact: "Review your message", reviewLive: "Review your request",
      required: "Please answer this question to continue.", field: "This field is required.",
      email: "Enter a valid email address.", phone: "Enter a phone number we can call.",
      postal: { CA: "Use a postal code like A1A 1A1.", US: "Use a ZIP code like 12345." },
      number: "Enter a number greater than zero.", dims: "Enter length, width and height, or choose “Not sure yet”.",
      weight: "Enter the weight, or choose “Not sure yet”.", date: "Choose a date from today onward.",
      choose: "Choose…", canada: "Canada", usa: "United States",
      next: "Continue", backToReview: "Back to review", sending: "Sending…", edit: "Edit",
      notSure: "Not sure yet", none: "None", notGiven: "Not provided", piece: "piece", pieces: "pieces", pallet: "pallet", pallets: "pallets", size: "Size",
      errors: {
        "not-configured": "Online quote requests aren’t switched on yet. Please contact our team from the contact page.",
        "not-configured-contact": "Online messages aren’t switched on yet. Please try again later.",
        "rate-limited": "Too many attempts. Please wait a minute, then try again.",
        "verification-failed": "We couldn’t verify the request. Please try again.",
        generic: "Something went wrong and your request wasn’t sent. Your answers are saved, so you can try again."
      }
    },
    fr: {
      progress: "Question {n} sur {t}", review: "Vérification", sent: "Demande envoyée", sentContact: "Message envoyé", reviewLiveContact: "Vérifiez votre message", reviewLive: "Vérifiez votre demande",
      required: "Veuillez répondre à cette question pour continuer.", field: "Ce champ est obligatoire.",
      email: "Entrez une adresse courriel valide.", phone: "Entrez un numéro de téléphone où vous joindre.",
      postal: { CA: "Utilisez un code postal comme A1A 1A1.", US: "Utilisez un code ZIP comme 12345." },
      number: "Entrez un nombre plus grand que zéro.", dims: "Entrez la longueur, la largeur et la hauteur, ou choisissez « Je ne sais pas encore ».",
      weight: "Entrez le poids, ou choisissez « Je ne sais pas encore ».", date: "Choisissez une date à partir d’aujourd’hui.",
      choose: "Choisir…", canada: "Canada", usa: "États-Unis",
      next: "Continuer", backToReview: "Retour à la vérification", sending: "Envoi…", edit: "Modifier",
      notSure: "Je ne sais pas encore", none: "Aucune", notGiven: "Non fourni", piece: "pièce", pieces: "pièces", pallet: "palette", pallets: "palettes", size: "Format",
      errors: {
        "not-configured": "Les demandes de soumission en ligne ne sont pas encore activées. Veuillez joindre notre équipe à partir de la page contact.",
        "not-configured-contact": "Les messages en ligne ne sont pas encore activés. Veuillez réessayer plus tard.",
        "rate-limited": "Trop de tentatives. Veuillez patienter une minute, puis réessayer.",
        "verification-failed": "Nous n’avons pas pu vérifier la demande. Veuillez réessayer.",
        generic: "Un problème est survenu et votre demande n’a pas été envoyée. Vos réponses sont conservées : vous pouvez réessayer."
      }
    }
  }[lang];

  var REGIONS = {
    CA: [["AB", "Alberta"], ["BC", "British Columbia", "Colombie-Britannique"], ["MB", "Manitoba"], ["NB", "New Brunswick", "Nouveau-Brunswick"], ["NL", "Newfoundland and Labrador", "Terre-Neuve-et-Labrador"], ["NS", "Nova Scotia", "Nouvelle-Écosse"], ["NT", "Northwest Territories", "Territoires du Nord-Ouest"], ["NU", "Nunavut"], ["ON", "Ontario"], ["PE", "Prince Edward Island", "Île-du-Prince-Édouard"], ["QC", "Quebec", "Québec"], ["SK", "Saskatchewan"], ["YT", "Yukon"]],
    US: [["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California", "Californie"], ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "District of Columbia", "District de Columbia"], ["FL", "Florida", "Floride"], ["GA", "Georgia", "Géorgie"], ["HI", "Hawaii", "Hawaï"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana", "Louisiane"], ["ME", "Maine"], ["MD", "Maryland"], ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"], ["NM", "New Mexico", "Nouveau-Mexique"], ["NY", "New York"], ["NC", "North Carolina", "Caroline du Nord"], ["ND", "North Dakota", "Dakota du Nord"], ["OH", "Ohio"], ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania", "Pennsylvanie"], ["RI", "Rhode Island"], ["SC", "South Carolina", "Caroline du Sud"], ["SD", "South Dakota", "Dakota du Sud"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"], ["VA", "Virginia", "Virginie"], ["WA", "Washington"], ["WV", "West Virginia", "Virginie-Occidentale"], ["WI", "Wisconsin"], ["WY", "Wyoming"]]
  };
  var POSTAL = { CA: /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/, US: /^\d{5}(-\d{4})?$/ };
  var POSTAL_HINT = { CA: "A1A 1A1", US: "12345" };
  var ROUTES = { "ca-ca": ["CA", "CA"], "ca-us": ["CA", "US"], "us-ca": ["US", "CA"] };
  var EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;

  var $ = function (sel, root) { return (root || form).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || form).querySelectorAll(sel)); };

  var steps = $$(".qf-step");
  var QUESTIONS = steps.length - 1; // the last step is the review
  var current = 0;
  var returnToReview = false;
  var busy = false;     // a transition is running
  var sending = false;  // a submission is in flight
  var advanceTimer = 0;
  var dimsBox = $("[data-qf-dims]");
  var dimTpl = document.getElementById("qf-dim-row");
  var count = document.querySelector("[data-qf-count]");
  var pct = document.querySelector("[data-qf-pct]");
  var fill = document.querySelector("[data-qf-fill]");
  var track = document.querySelector(".qf__track");
  var live = document.querySelector("[data-qf-live]");
  var prevBtn = $("[data-qf-prev]");
  var nextBtn = $("[data-qf-next]");
  var nextLabel = $("[data-qf-next-label]");
  var nav = $("[data-qf-nav]");
  var done = document.querySelector("[data-qf-done]");
  var alertBox = $("[data-qf-alert]");
  var submitBtn = $("[data-qf-submit]");
  var submitLabel = $("[data-qf-submit-label]");

  var val = function (name) {
    var el = form.elements[name];
    if (!el) return "";
    if (el instanceof RadioNodeList || (el.length && !el.tagName)) return el.value || "";
    return (el.value || "").trim();
  };
  var countries = function () { return ROUTES[val("route")] || ["CA", "CA"]; };
  var uid = function () {
    return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : "q" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  };

  /* ---------- Places: the country follows the chosen route ---------- */
  function fillRegions(select, country) {
    var keep = select.value;
    select.innerHTML = "";
    var first = document.createElement("option");
    first.value = ""; first.textContent = T.choose;
    select.appendChild(first);
    REGIONS[country].forEach(function (r) {
      var o = document.createElement("option");
      o.value = r[0];
      o.textContent = (lang === "fr" && r[2]) ? r[2] : r[1];
      select.appendChild(o);
    });
    select.value = REGIONS[country].some(function (r) { return r[0] === keep; }) ? keep : "";
  }
  function applyCountries() {
    var c = countries();
    $$("[data-place]").forEach(function (step, i) {
      var country = c[i];
      if (step.dataset.country === country) return;
      step.dataset.country = country;
      $("[data-qf-country]", step).textContent = country === "CA" ? T.canada : T.usa;
      $$("[data-label-ca]", step).forEach(function (el) { el.textContent = country === "CA" ? el.dataset.labelCa : el.dataset.labelUs; });
      fillRegions($("select", step), country);
      var postal = $("[name$=_postal]", step);
      postal.placeholder = POSTAL_HINT[country];
      postal.inputMode = country === "US" ? "numeric" : "text";
    });
  }

  /* ---------- Dimensions: one row per pallet size ---------- */
  function addDimRow(data, focus) {
    var row = dimTpl.content.firstElementChild.cloneNode(true);
    dimsBox.appendChild(row);
    if (data) $$("[data-dim]", row).forEach(function (input) { input.value = data[input.dataset.dim] || ""; });
    numberRows();
    if (focus) $("[data-dim=l]", row).focus();
    return row;
  }
  function numberRows() {
    var rows = $$(".qf-dim", dimsBox);
    rows.forEach(function (row, i) {
      $("[data-n]", row).textContent = i + 1;
      row.querySelector("[data-qf-remove]").hidden = rows.length === 1;
      $$("[data-dim]", row).forEach(function (input) {
        var label = input.parentNode.querySelector("span").textContent;
        input.setAttribute("aria-label", label + " (" + T.size + " " + (i + 1) + ")");
      });
    });
  }
  function dimRows() {
    if (!dimsBox) return [];
    return $$(".qf-dim", dimsBox).map(function (row) {
      var o = {};
      $$("[data-dim]", row).forEach(function (input) { o[input.dataset.dim] = input.value.trim(); });
      return o;
    });
  }

  /* ---------- Reveal the follow-up field of a choice ---------- */
  function syncReveals(step) {
    $$("input[type=radio][name]", step).forEach(function (r) {
      if (!r.dataset.show) return;
      var box = document.getElementById(r.dataset.show);
      var group = $$("input[name='" + r.name + "']", step);
      var on = group.some(function (g) { return g.checked && g.dataset.show === r.dataset.show; });
      box.hidden = !on;
    });
  }

  /* ---------- Validation ---------- */
  function setErr(key, msg, step) {
    var el = $("[data-err='" + key + "']", step);
    if (el) el.textContent = msg || "";
    var input = form.elements[key];
    if (input && input.tagName) input.setAttribute("aria-invalid", msg ? "true" : "false");
    if (input && input.tagName && el) {
      if (!el.id) el.id = "qf-err-" + key;
      input.setAttribute("aria-describedby", el.id);
    }
    return !msg;
  }
  function clearErrs(step) {
    $$(".qf-err", step).forEach(function (e) { e.textContent = ""; });
    $$("[aria-invalid=true]", step).forEach(function (e) { e.setAttribute("aria-invalid", "false"); });
  }
  function positive(v) { var n = Number(String(v).replace(",", ".")); return v !== "" && isFinite(n) && n > 0; }
  function today() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }

  // Returns the first invalid control (or null). Messages are written next to each field.
  function validate(step) {
    clearErrs(step);
    var bad = null;
    var fail = function (key, msg, focusEl) { setErr(key, msg, step); if (!bad) bad = focusEl || form.elements[key]; };
    var radios = $$("input[type=radio][required]", step);
    radios.forEach(function (r) { if (!val(r.name)) fail(r.name, T.required, $("input[name='" + r.name + "']:not(.qf-ghost)", step)); });

    if (step.dataset.place) {
      var p = step.dataset.place, country = step.dataset.country;
      if (!val(p + "_city")) fail(p + "_city", T.field);
      if (!val(p + "_region")) fail(p + "_region", T.field);
      var postal = val(p + "_postal");
      if (postal && !POSTAL[country].test(postal)) fail(p + "_postal", T.postal[country]);
    }
    if (form.elements.pallet_count && step.contains(form.elements.pallet_count) && val("pallets") === "count" && !positive(val("pallet_count"))) fail("pallet_count", T.number);
    if (step.contains(dimsBox) && val("dims") !== "unsure") {
      var rows = dimRows();
      var okRows = rows.every(function (r) { return positive(r.l) && positive(r.w) && positive(r.h) && (r.qty === "" || positive(r.qty)); });
      if (!okRows) {
        var firstEmpty = $$("[data-dim]", dimsBox).filter(function (i) { return i.dataset.dim !== "qty" ? !positive(i.value) : (i.value !== "" && !positive(i.value)); })[0];
        fail("dims", T.dims, firstEmpty);
        $$("[data-dim]", dimsBox).forEach(function (i) { i.setAttribute("aria-invalid", i === firstEmpty ? "true" : "false"); });
      } else form.elements.dims[0].checked = true;
    }
    if (step.contains(form.elements.weight_value) && val("weight") !== "unsure") {
      if (!positive(val("weight_value"))) fail("weight", T.weight, form.elements.weight_value);
      else form.elements.weight[0].checked = true;
    }
    if (step.contains(form.elements.commodity) && !val("commodity")) fail("commodity", T.field);
    if (step.contains(form.elements.pickup_date) && val("timing") === "date") {
      var d = val("pickup_date");
      if (!d || d < today()) fail("pickup_date", T.date);
    }
    if (step.contains(form.elements.special_notes) && val("special") === "yes" && !val("special_notes")) fail("special_notes", T.field);
    if (step.contains(form.elements.email)) {
      if (!val("first_name")) fail("first_name", T.field);
      if (!val("last_name")) fail("last_name", T.field);
      if (!EMAIL.test(val("email"))) fail("email", val("email") ? T.email : T.field);
    }
    if (step.contains(form.elements.phone) && val("contact_pref") && val("contact_pref") !== "email") {
      if (val("phone").replace(/\D/g, "").length < 7) fail("phone", T.phone);
    }
    if (kind === "contact") {
      $$("input[name], textarea[name]", step).forEach(function (el) {
        var v = el.value.trim();
        if (el.required && !v) fail(el.name, T.field);
        else if (el.type === "email" && v && !EMAIL.test(v)) fail(el.name, T.email);
        else if (el.type === "tel" && v && v.replace(/\D/g, "").length < 7) fail(el.name, T.phone);
      });
    }
    return bad;
  }

  /* ---------- Progress ---------- */
  function paintProgress() {
    var isReview = current === QUESTIONS;
    var percent = Math.round((isReview ? 1 : current / QUESTIONS) * 100);
    var label = isReview ? T.review : T.progress.replace("{n}", current + 1).replace("{t}", QUESTIONS);
    count.textContent = label;
    pct.textContent = percent + (lang === "fr" ? " %" : "%");
    fill.style.transform = "scaleX(" + Math.max(percent, 2) / 100 + ")";
    track.setAttribute("aria-valuenow", percent);
    track.setAttribute("aria-valuetext", label + ", " + percent + "%");
    live.textContent = isReview ? (kind === "contact" ? T.reviewLiveContact : T.reviewLive) : label;
    prevBtn.hidden = current === 0;
    nextBtn.hidden = isReview;
    nav.classList.toggle("is-review", isReview);
    nextLabel.textContent = returnToReview && !isReview ? T.backToReview : T.next;
  }

  /* ---------- Moving between questions ---------- */
  function focusStep(step) {
    if (step.hasAttribute("data-review")) { $(".qf-step__q", step).focus({ preventScroll: true }); return; }
    // Keyboard and mouse users land in the first field; on touch screens the question is focused instead,
    // so the on-screen keyboard doesn't jump up uninvited.
    var target = finePointer ? ($("input:checked:not(.qf-ghost)", step) || $("input:not(.qf-ghost):not([type=hidden]), select, textarea", step)) : null;
    (target || $(".qf-step__q", step)).focus({ preventScroll: true });
  }
  // Bring the question to the top of the screen, just below the header and the progress bar
  var bar = document.querySelector(".qf__top");
  function keepInView(el) {
    var top = (el || form).getBoundingClientRect().top;
    var header = parseFloat(getComputedStyle(doc).getPropertyValue("--header-h")) || 72;
    var offset = header + (bar ? bar.offsetHeight : 0) + 28;
    if (top < offset || top > window.innerHeight * 0.45) {
      window.scrollTo({ top: Math.max(0, window.scrollY + top - offset), behavior: reduceMotion ? "auto" : "smooth" });
    }
  }
  function show(index, dir) {
    if (index === current && steps[index].classList.contains("is-active")) return;
    var from = steps[current], to = steps[index];
    var prevIndex = current;
    current = index;
    if (to.hasAttribute("data-review")) { buildSummary(); returnToReview = false; prepareTurnstile(); }
    if (to.dataset.place) applyCountries();
    syncReveals(to);
    paintProgress();
    save();

    var enter = function () {
      from.classList.remove("is-active");
      from.hidden = true;
      to.hidden = false;
      to.classList.add("is-active");
      keepInView(to);
      focusStep(to);
      if (!reduceMotion && to.animate) {
        to.animate(
          [{ opacity: 0, transform: "translateY(" + (dir < 0 ? -18 : 18) + "px)" }, { opacity: 1, transform: "none" }],
          { duration: 320, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
        );
      } else if (to.animate) {
        to.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "ease" });
      }
      busy = false;
    };
    if (prevIndex === index || !from.animate) { enter(); return; }
    busy = true;
    var out = from.animate(
      reduceMotion ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(" + (dir < 0 ? 12 : -12) + "px)" }],
      { duration: reduceMotion ? 120 : 160, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "forwards" }
    );
    out.onfinish = function () { out.cancel(); enter(); };
  }
  function next() {
    clearTimeout(advanceTimer);
    if (busy || current === QUESTIONS) return;
    var bad = validate(steps[current]);
    if (bad) { bad.focus(); return; }
    show(returnToReview ? QUESTIONS : current + 1, 1);
  }
  function prev() {
    clearTimeout(advanceTimer);
    if (busy || current === 0) return;
    show(current - 1, -1);
  }

  /* ---------- Review ---------- */
  function placeText(p) {
    var region = form.elements[p + "_region"];
    var opt = region.options[region.selectedIndex];
    return [val(p + "_city"), opt && opt.value ? opt.textContent : "", val(p + "_postal").toUpperCase()].filter(Boolean).join(", ");
  }
  function choiceText(name) {
    var r = $("input[name='" + name + "']:checked:not(.qf-ghost)");
    if (!r) return "";
    var label = r.parentNode.querySelector(".qf-opt__label") || r.parentNode.querySelector("span");
    return label.textContent;
  }
  var num = function (v) { return Number(String(v).replace(",", ".")).toLocaleString(lang === "fr" ? "fr-CA" : "en-CA"); };
  function answerFor(i) {
    if (kind === "contact") {
      var vals = $$("input[name], textarea[name]", steps[i]).map(function (el) { return el.value.trim(); }).filter(Boolean);
      return vals.length ? vals.join("\n") : T.notGiven;
    }
    switch (i) {
      case 0: return choiceText("route");
      case 1: return placeText("pickup");
      case 2: return placeText("delivery");
      case 3: return choiceText("service");
      case 4: return val("pallets") === "count" ? num(val("pallet_count")) + " " + (Number(val("pallet_count")) === 1 ? T.pallet : T.pallets) : choiceText("pallets");
      case 5:
        if (val("dims") === "unsure") return T.notSure;
        var unit = choiceText("dim_unit").toLowerCase();
        var rows = dimRows();
        return rows.map(function (r, n) {
          return (rows.length > 1 ? T.size + " " + (n + 1) + " : ".replace(" :", lang === "fr" ? " :" : ":") : "") +
            num(r.l) + " × " + num(r.w) + " × " + num(r.h) + " " + unit + (r.qty ? " · " + num(r.qty) + " " + (Number(r.qty) === 1 ? T.piece : T.pieces) : "");
        }).join("\n");
      case 6: return val("weight") === "unsure" ? T.notSure : num(val("weight_value")) + " " + choiceText("weight_unit");
      case 7: return val("commodity");
      case 8:
        if (val("timing") !== "date") return choiceText("timing");
        var d = new Date(val("pickup_date") + "T12:00:00");
        return d.toLocaleDateString(lang === "fr" ? "fr-CA" : "en-CA", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
      case 9: return val("special") === "yes" ? val("special_notes") : T.none;
      case 10: return [val("first_name") + " " + val("last_name"), val("company"), val("email")].filter(Boolean).join("\n");
      case 11: return choiceText("contact_pref") + (val("contact_pref") !== "email" && val("phone") ? "\n" + val("phone") : "");
    }
    return "";
  }
  function buildSummary() {
    var dl = $("[data-qf-summary]");
    dl.innerHTML = "";
    for (var i = 0; i < QUESTIONS; i++) {
      var row = document.createElement("div");
      row.className = "qf-sum__row";
      var dt = document.createElement("dt");
      dt.textContent = steps[i].dataset.summary;
      var dd = document.createElement("dd");
      dd.textContent = answerFor(i);
      var b = document.createElement("button");
      b.type = "button";
      b.className = "qf-sum__edit";
      b.textContent = T.edit;
      b.setAttribute("aria-label", T.edit + " : ".replace(" :", lang === "fr" ? " :" : ":") + steps[i].dataset.summary);
      b.dataset.goto = i;
      row.appendChild(dt); row.appendChild(dd); row.appendChild(b);
      dl.appendChild(row);
    }
  }

  /* ---------- Turnstile (only when the site has a key configured) ---------- */
  var ts = { id: null, ready: null };
  function prepareTurnstile() {
    if (ts.ready) return ts.ready;
    ts.ready = fetch("/api/turnstile-config", { credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (cfg) {
        if (!cfg || !cfg.siteKey) return null;
        return new Promise(function (resolve) {
          window.qcTurnstileReady = function () {
            ts.id = window.turnstile.render($("[data-qf-turnstile]"), {
              sitekey: cfg.siteKey, action: kind, appearance: "interaction-only", theme: "dark",
              language: lang === "fr" ? "fr" : "en"
            });
            resolve(ts.id);
          };
          var s = document.createElement("script");
          s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=qcTurnstileReady";
          s.async = true; s.defer = true;
          s.onerror = function () { resolve(null); };
          document.head.appendChild(s);
        });
      })
      .catch(function () { return null; });
    return ts.ready;
  }
  function turnstileToken() {
    if (ts.id === null || !window.turnstile) return Promise.resolve("");
    var token = window.turnstile.getResponse(ts.id);
    if (token) return Promise.resolve(token);
    // Wait (briefly) for an in-progress challenge to finish
    return new Promise(function (resolve) {
      var tries = 0;
      var t = setInterval(function () {
        var v = window.turnstile.getResponse(ts.id);
        if (v || ++tries > 40) { clearInterval(t); resolve(v || ""); }
      }, 250);
    });
  }

  /* ---------- Submit ---------- */
  function payload(token) {
    var p = new URLSearchParams();
    if (kind === "contact") {
      $$("[data-qf-stage] input[name], [data-qf-stage] textarea[name]").forEach(function (el) { if (el.value.trim()) p.append(el.name, el.value.trim()); });
      p.append("website", form.elements.website.value);
      p.append("lang", lang);
      p.append("submission_id", state.id);
      if (token) p.append("cf-turnstile-response", token);
      return p;
    }
    var add = function (k, v) { if (v !== undefined && v !== null && v !== "") p.append(k, v); };
    ["route", "pickup_city", "pickup_region", "pickup_postal", "delivery_city", "delivery_region", "delivery_postal",
      "service", "pallets", "dims", "weight", "commodity", "timing", "special", "first_name", "last_name", "company", "email", "contact_pref"
    ].forEach(function (k) { add(k, val(k)); });
    if (val("pallets") === "count") add("pallet_count", val("pallet_count"));
    if (val("dims") !== "unsure") {
      add("dim_unit", val("dim_unit"));
      add("dim_rows", JSON.stringify(dimRows().map(function (r) { return { l: r.l, w: r.w, h: r.h, qty: r.qty || null }; })));
    }
    if (val("weight") !== "unsure") { add("weight_value", val("weight_value")); add("weight_unit", val("weight_unit")); }
    if (val("timing") === "date") add("pickup_date", val("pickup_date"));
    if (val("special") === "yes") add("special_notes", val("special_notes"));
    if (val("contact_pref") !== "email") add("phone", val("phone"));
    p.append("website", form.elements.website.value);
    p.append("lang", lang);
    p.append("submission_id", state.id);
    if (token) p.append("cf-turnstile-response", token);
    return p;
  }
  function showAlert(msg) {
    alertBox.textContent = msg;
    alertBox.hidden = !msg;
  }
  function setSending(on) {
    sending = on;
    submitBtn.disabled = on;
    submitBtn.setAttribute("aria-busy", on ? "true" : "false");
    submitLabel.textContent = on ? T.sending : submitLabel.dataset.label;
  }
  function finish() {
    try { sessionStorage.removeItem(STORE); } catch (e) { /* storage unavailable */ }
    form.hidden = true;
    done.hidden = false;
    document.querySelector(".qf").classList.add("is-done");
    count.textContent = (kind === "contact" ? T.sentContact : T.sent); pct.textContent = lang === "fr" ? "100 %" : "100%";
    requestAnimationFrame(function () { done.classList.add("is-in"); });
    done.querySelector("h2").focus({ preventScroll: true });
    keepInView(done);
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (sending || current !== QUESTIONS) return;
    // Re-check every question; jump to the first one that needs attention
    for (var i = 0; i < QUESTIONS; i++) {
      var bad = validate(steps[i]);
      if (bad) { returnToReview = true; show(i, -1); return; }
    }
    showAlert("");
    setSending(true);
    prepareTurnstile()
      .then(turnstileToken)
      .then(function (token) {
        return fetch(form.action, { method: "POST", body: payload(token), credentials: "same-origin" });
      })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) { return { ok: res.ok && body.ok, body: body }; });
      })
      .then(function (r) {
        if (r.ok) { state.sent = true; finish(); return; }
        var code = r.body && r.body.error;
        showAlert(T.errors[code === "not-configured" && kind === "contact" ? "not-configured-contact" : code] || T.errors.generic);
        setSending(false);
        if (ts.id !== null && window.turnstile) window.turnstile.reset(ts.id);
      })
      .catch(function () { showAlert(T.errors.generic); setSending(false); });
  });

  /* ---------- Session storage: answers survive a refresh or a detour ---------- */
  var state = { id: uid(), sent: false };
  function save() {
    try {
      var data = { id: state.id, step: current, fields: {}, dims: dimRows() };
      $$("input[name], select[name], textarea[name]").forEach(function (el) {
        if (el.name === "website") return;
        if (el.type === "radio") { if (el.checked) data.fields[el.name] = el.value; }
        else data.fields[el.name] = el.value;
      });
      sessionStorage.setItem(STORE, JSON.stringify(data));
    } catch (e) { /* storage unavailable: the questionnaire still works */ }
  }
  function restore() {
    var data = null;
    try { data = JSON.parse(sessionStorage.getItem(STORE) || "null"); } catch (e) { data = null; }
    if (!data || !data.fields) return 0;
    state.id = data.id || state.id;
    if (data.fields.route) { var r = $("input[name=route][value='" + data.fields.route + "']"); if (r) r.checked = true; }
    applyCountries();
    Object.keys(data.fields).forEach(function (name) {
      var v = data.fields[name];
      $$("[name='" + name + "']").forEach(function (el) {
        if (el.type === "radio") el.checked = el.value === v;
        else el.value = v;
      });
    });
    if (data.dims && data.dims.length) { dimsBox.innerHTML = ""; data.dims.forEach(function (d) { addDimRow(d); }); }
    steps.forEach(syncReveals);
    var step = Math.min(Math.max(Number(data.step) || 0, 0), QUESTIONS);
    // Never resume past a question that isn't answered yet
    for (var i = 0; i < step; i++) { if (validate(steps[i])) { clearErrs(steps[i]); return i; } clearErrs(steps[i]); }
    return step;
  }

  /* ---------- Events ---------- */
  form.addEventListener("change", function (e) {
    var t = e.target;
    var step = steps[current];
    if (t.type === "radio") {
      syncReveals(step);
      setErr(t.name, "", step);
      if (t.name === "route") applyCountries();
      if (t.dataset.show) {
        var box = document.getElementById(t.dataset.show);
        var field = box && box.querySelector("input, textarea");
        if (field) setTimeout(function () { field.focus(); if (field.type === "date" && field.showPicker && finePointer) { try { field.showPicker(); } catch (err) { /* not allowed */ } } }, 60);
      }
      // Simple choices move on by themselves, after a beat so the selection is seen
      if (t.hasAttribute("data-advance") && t.checked) {
        clearTimeout(advanceTimer);
        advanceTimer = setTimeout(next, reduceMotion ? 120 : 340);
      }
    }
    save();
  });
  form.addEventListener("input", function (e) {
    var t = e.target;
    if (t.dataset.dim !== undefined) { form.elements.dims[0].checked = true; setErr("dims", "", steps[current]); t.setAttribute("aria-invalid", "false"); }
    if (t.name === "weight_value") { form.elements.weight[0].checked = true; setErr("weight", "", steps[current]); }
    if (t.getAttribute("aria-invalid") === "true" && t.name) setErr(t.name, "", steps[current]);
    if (t.name === "pallet_count" && dimsBox && dimsBox.children.length === 1) {
      var qty = $("[data-dim=qty]", dimsBox);
      if (!qty.dataset.touched) qty.value = t.value;
    }
    if (t.dataset.dim === "qty") t.dataset.touched = "1";
    save();
  });
  nextBtn.addEventListener("click", next);
  prevBtn.addEventListener("click", prev);
  if (dimsBox) $("[data-qf-add]").addEventListener("click", function () { if (dimsBox.children.length < 10) addDimRow(null, true); save(); });
  if (dimsBox) dimsBox.addEventListener("click", function (e) {
    var b = e.target.closest("[data-qf-remove]");
    if (!b) return;
    var row = b.closest(".qf-dim");
    var focusTo = row.previousElementSibling || row.nextElementSibling;
    row.remove();
    numberRows();
    if (focusTo) $("[data-dim=l]", focusTo).focus();
    save();
  });
  $("[data-qf-summary]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-goto]");
    if (!b) return;
    returnToReview = true;
    show(Number(b.dataset.goto), -1);
  });

  // Keyboard: Enter continues (Ctrl/Cmd+Enter inside a text box), letters pick the matching answer
  document.addEventListener("keydown", function (e) {
    if (e.isComposing || sending || form.hidden || e.defaultPrevented) return;
    var t = e.target;
    // Outside the questionnaire, leave links, buttons, fields, the menu and the cookie dialog alone
    if (!form.contains(t) && (t.closest("a, button, input, select, textarea, [role=dialog], dialog") || t !== document.body && t !== doc && !t.closest(".qf"))) return;
    var typing = t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && !/radio|checkbox|button|submit/.test(t.type)) || t.tagName === "SELECT";
    if (e.key === "Enter" && !e.shiftKey && !e.altKey) {
      if (t.tagName === "BUTTON" || t.tagName === "A") return;
      if (t.tagName === "TEXTAREA" && !(e.ctrlKey || e.metaKey)) return;
      if (current === QUESTIONS) return; // the submit button submits
      e.preventDefault();
      if (t.type === "radio" && !t.checked) { t.checked = true; t.dispatchEvent(new Event("change", { bubbles: true })); return; }
      next();
      return;
    }
    if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && /^[a-f]$/i.test(e.key)) {
      var opts = $$(".qf-opt input", steps[current]);
      var hit = opts.filter(function (o) { var k = o.parentNode.querySelector(".qf-opt__key"); return k && k.textContent.toLowerCase() === e.key.toLowerCase(); })[0];
      if (hit) { e.preventDefault(); hit.checked = true; hit.focus(); hit.dispatchEvent(new Event("change", { bubbles: true })); }
    }
  });

  /* ---------- Start ---------- */
  submitLabel.dataset.label = submitLabel.textContent;
  if (form.elements.pickup_date) form.elements.pickup_date.min = today();
  if (dimsBox) addDimRow();
  applyCountries();
  steps.forEach(function (s) { s.hidden = true; });
  var start = restore();
  current = start;
  steps[start].hidden = false;
  steps[start].classList.add("is-active");
  if (steps[start].hasAttribute("data-review")) { buildSummary(); prepareTurnstile(); }
  syncReveals(steps[start]);
  form.hidden = false;
  document.querySelector(".qf").classList.add("is-ready");
  paintProgress();
  if (start > 0) focusStep(steps[start]);
})();
