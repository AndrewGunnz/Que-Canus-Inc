#!/usr/bin/env node
// Builds every page of the site, in English and French, from src/.
//
//   src/layout.html        shared <head>, header, footer, cookie pop-up
//   src/pages/<key>.html   the content of each page (English)
//   src/partials/cta.html  "Request a quote" band added to content pages
//   src/partials/hero-bg.html  cinematic hero art ({{HERO_BG}}), shared with build-team.mjs
//   src/partials/quote-steps.html  the 12 quote questions ({{QUOTE_STEPS}}), on /quote/ and inside /contact/
//   src/partials/carrier-steps.html  the 12 carrier application questions ({{CARRIER_STEPS}}), inside /contact/
//   content/translations.json  ordered [English, French] phrase pairs
//
// Run from anywhere:  node tools/build-site.mjs && node tools/build-team.mjs
// (Cloudflare runs both on every deploy.) Never edit the generated
// index.html files by hand: edit src/ and rebuild.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

// Page list: English and French URL, title and meta description.
const PAGES = [
  {
    key: "home", en: "/", fr: "/fr/", cta: false, preload: true,
    title: { en: "Freight Broker Canada & USA | Que-Canus Inc.", fr: "Courtier en transport Canada et États-Unis | Que-Canus inc." },
    description: {
      en: "Family-owned Canadian freight brokerage since 1986. Reliable Canada and USA cross-border freight, FTL, LTL, flatbed and specialized transportation solutions.",
      fr: "Courtier en transport canadien et familial depuis 1986. Transport transfrontalier fiable entre le Canada et les États-Unis, charges complètes (FTL) et partielles (LTL), plateformes et transport spécialisé.",
    },
  },
  {
    key: "services", en: "/services/", fr: "/fr/services/", cta: false,
    preloadImage: { href: "/assets/services/hero-truck-1600.webp", srcset: "/assets/services/hero-truck-900.webp 900w, /assets/services/hero-truck-1600.webp 1600w" },
    title: { en: "Freight Brokerage Services · LTL, FTL & Equipment · Que-Canus Inc.", fr: "Services de courtage en transport · LTL, FTL et équipement · Que-Canus inc." },
    description: {
      en: "Freight brokerage across Canada and the United States: LTL and full truckload shipping, domestic and cross-border, with dry vans, flatbeds, step decks, RGNs and more.",
      fr: "Courtage en transport au Canada et aux États-Unis : charges partielles (LTL) et complètes (FTL), fret intérieur et transfrontalier, remorques fermées, plateformes, surbaissées, RGN et plus.",
    },
  },
  {
    key: "work", en: "/how-we-work/", fr: "/fr/notre-facon-de-faire/", cta: true,
    title: { en: "How we work · Que-Canus Inc.", fr: "Notre façon de faire · Que-Canus inc." },
    description: {
      en: "From first call to proof of delivery: four steps, one team. Carriers: partner with a freight brokerage that values your business.",
      fr: "Du premier appel à la preuve de livraison : quatre étapes, une seule équipe. Transporteurs : associez-vous à un courtier en transport qui valorise votre entreprise.",
    },
  },
  {
    key: "about", en: "/about/", fr: "/fr/a-propos/", cta: false,
    title: { en: "Meet the team · Que-Canus Inc.", fr: "Notre équipe · Que-Canus inc." },
    description: {
      en: "Owner-led since 1986. Meet the people behind Que-Canus who price, coordinate, and support your shipments.",
      fr: "Dirigée par son propriétaire depuis 1986. Voici les gens derrière Que-Canus qui établissent vos prix, coordonnent vos transports et appuient vos expéditions.",
    },
  },
  {
    key: "quote", en: "/quote/", fr: "/fr/soumission/", cta: false, script: "/questionnaire.js",
    title: { en: "Request a Freight Quote · Que-Canus Inc.", fr: "Demander une soumission de transport · Que-Canus inc." },
    description: {
      en: "Request a freight quote in a few quick questions: route, pickup and delivery, service, freight details and timing. Canada and USA, FTL and LTL.",
      fr: "Demandez une soumission de transport en quelques questions rapides : trajet, cueillette et livraison, service, marchandise et délais. Canada et États-Unis, FTL et LTL.",
    },
  },
  {
    key: "contact", en: "/contact/", fr: "/fr/contact/", cta: false, script: "/questionnaire.js",
    title: { en: "Contact · Que-Canus Inc.", fr: "Contact · Que-Canus inc." },
    description: {
      en: "Questions for the Que-Canus team? Send us a message in four quick steps. For pricing, request a freight quote.",
      fr: "Des questions pour l’équipe Que-Canus? Écrivez-nous en quatre étapes rapides. Pour un prix, demandez une soumission de transport.",
    },
  },
];

// Public address of the site: used for canonical URLs, hreflang and structured data.
// Change this one line when the site moves to its own domain.
const SITE = "https://quecanus.com";

const layout = read("src/layout.html");
const cta = read("src/partials/cta.html");
const heroBg = read("src/partials/hero-bg.html"); // cinematic page-hero art, shared with build-team.mjs
const quoteSteps = read("src/partials/quote-steps.html").replace(/\n$/, "");
const carrierSteps = read("src/partials/carrier-steps.html").replace(/\n$/, "");
const pairs = JSON.parse(read("content/translations.json")).pairs;
const urlMap = Object.fromEntries(PAGES.map((p) => [p.en, p.fr]));
const TEAM = /<!-- team:start[\s\S]*?<!-- team:end -->/;

const escAttr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const outFile = (url) => (url === "/" ? "index.html" : `${url.slice(1)}index.html`);

// Point internal links at the French pages. Tags that link to the English
// version on purpose (hreflang="en-CA") are left alone.
function mapLinks(html) {
  return html.replace(/<(a|link)\b[^>]*>/g, (tag) => {
    if (/hreflang="en-CA"/.test(tag)) return tag;
    return tag.replace(/href="(\/[^"#]*)(#[^"]*)?"/, (m, path, hash = "") =>
      urlMap[path] ? `href="${urlMap[path]}${hash}"` : m);
  });
}

const usedPairs = new Set();
function translate(html) {
  pairs.forEach(([en, fr], i) => {
    if (html.includes(en)) { usedPairs.add(i); html = html.split(en).join(fr); }
  });
  return mapLinks(html);
}

const suspects = new Set();
for (const p of PAGES) {
  for (const lang of ["en", "fr"]) {
    const switchTo = lang === "en"
      ? { url: p.fr, code: "fr-CA", short: "FR", long: "Français", label: "Version française" }
      : { url: p.en, code: "en-CA", short: "EN", long: "English", label: "English version" };
    let html = layout
      .replace("{{CONTENT}}", (read(`src/pages/${p.key}.html`) + (p.cta ? cta : "")).replace("{{HERO_BG}}", heroBg).replace("{{QUOTE_STEPS}}", () => quoteSteps).replace("{{CARRIER_STEPS}}", () => carrierSteps))
      .replace("{{TITLE}}", escAttr(p.title[lang]))
      .replace("{{DESCRIPTION}}", escAttr(p.description[lang]))
      .replace("{{URL_EN}}", SITE + p.en)
      .replace("{{URL_FR}}", SITE + p.fr)
      .replace("{{URL_DEFAULT}}", SITE + p.en)
      .replace("{{CANONICAL}}", SITE + p[lang])
      .replace("{{OG_URL}}", SITE + p[lang])
      .split("{{SITE}}").join(SITE)
      // Header logo wind streaks on every page except Home (Home has the big hero version)
      .replace("{{BRAND_WIND}}", p.key === "home" ? "" : '<span class="brand__wind" aria-hidden="true">' + "<i></i>".repeat(7) + "</span>")
      .replace("{{PRELOAD}}",
        (p.preload ? '  <link rel="preload" href="/assets/logo-base.webp" as="image" type="image/webp">\n' : "") +
        (p.preloadImage ? `  <link rel="preload" as="image" type="image/webp" href="${p.preloadImage.href}" imagesrcset="${p.preloadImage.srcset}" imagesizes="100vw">\n` : ""))
      .replace("{{LANG_SWITCH}}", `<a class="lang lang--menu" href="${switchTo.url}" hreflang="${switchTo.code}" lang="${switchTo.code}" aria-label="${switchTo.label}">${switchTo.short}</a>`)
      // Phones: the same switch, always visible in the header next to the menu button
      .replace("{{LANG_SWITCH_HEADER}}", `<a class="lang lang--header" href="${switchTo.url}" hreflang="${switchTo.code}" lang="${switchTo.code}" aria-label="${switchTo.label}">${switchTo.short}</a>`)
      .replace("{{LANG_FOOTER}}", `<a href="${switchTo.url}" hreflang="${switchTo.code}" lang="${switchTo.code}">${switchTo.long}</a>`)
      .replace("{{PAGE_SCRIPT}}", p.script ? `\n  <script src="${p.script}" defer></script>` : "")
      .replace(/\{\{CUR_(\w+)\}\}/g, (m, key) => (key === p.key ? ' aria-current="page"' : ""));
    if (/\{\{[A-Z_]+\}\}/.test(html)) throw new Error(`${p.key}/${lang}: unfilled placeholder ${html.match(/\{\{[A-Z_]+\}\}/)[0]}`);
    if (lang === "fr") html = translate(html);

    const file = join(root, outFile(p[lang]));
    // Keep the team block that build-team.mjs generated last time.
    if (TEAM.test(html) && existsSync(file)) {
      const prev = readFileSync(file, "utf8").match(TEAM);
      if (prev) html = html.replace(TEAM, prev[0]);
    }
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, html);

    if (lang === "fr") {
      const text = html.replace(TEAM, "").replace(/<script[\s\S]*?<\/script>/g, "");
      for (const m of text.matchAll(/>([^<>]{4,})</g)) {
        if (/\b(the|and|your|with|our|we|Request|How we work|About)\b/.test(m[1]) && !/Skip the Que/.test(m[1])) suspects.add(m[1].trim());
      }
    }
  }
  console.log(`built ${outFile(p.en)} + ${outFile(p.fr)}`);
}

// sitemap.xml and robots.txt, generated from PAGES so they never drift from the site.
// Each English/French pair lists the other as its alternate (Google's hreflang format).
const alt = (p) => [
  `    <xhtml:link rel="alternate" hreflang="en-CA" href="${SITE}${p.en}"/>`,
  `    <xhtml:link rel="alternate" hreflang="fr-CA" href="${SITE}${p.fr}"/>`,
  `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${p.en}"/>`,
].join("\n");
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${PAGES.flatMap((p) => [p.en, p.fr].map((url) => `  <url>\n    <loc>${SITE}${url}</loc>\n${alt(p)}\n  </url>`)).join("\n")}
</urlset>
`;
writeFileSync(join(root, "sitemap.xml"), sitemap);
writeFileSync(join(root, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`built sitemap.xml (${PAGES.length * 2} pages) + robots.txt`);

const unused = pairs.filter((_, i) => !usedPairs.has(i)).map(([en]) => en.slice(0, 60));
if (unused.length) console.log("translation pairs not used on any page:", unused);
if (suspects.size) console.log("possible untranslated English on French pages:", [...suspects]);
