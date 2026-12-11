#!/usr/bin/env node
// Renders the "Meet the Team" section from content/team.json into the About pages.
// Edit content/team.json, then run:  node tools/build-team.mjs
// Cloudflare runs this on every deploy too (wrangler.jsonc → build.command),
// so a JSON edit made on GitHub still reaches the live site.
// The section lives between <!-- team:start --> and <!-- team:end --> in
// about/index.html and fr/a-propos/index.html; everything else is left alone.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(readFileSync(join(root, "content/team.json"), "utf8"));
// Shared cinematic hero art (also used on How we work and Contact by build-site.mjs)
const heroBg = readFileSync(join(root, "src/partials/hero-bg.html"), "utf8");

const pages = [
  { lang: "en", file: "about/index.html", assets: "/assets/" },
  { lang: "fr", file: "fr/a-propos/index.html", assets: "/assets/" },
];

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Keep the company name on one line (narrow cards would otherwise break it at the hyphen).
const keepName = (html) => html.replace(/Que-Canus/g, '<span class="nowrap">Que-Canus</span>');

const initials = (name) =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

function pick(field, lang, who) {
  const v = field && field[lang];
  if (!v) throw new Error(`team.json: missing "${lang}" text for ${who}`);
  return v;
}

// Year the person joined (shown as "With Que-Canus since 1986"), so the page never goes stale.
function since(m, who) {
  if (!Number.isInteger(m.since) || m.since < 1900 || m.since > 2100) {
    throw new Error(`team.json: ${who} needs "since" as a four-digit year`);
  }
  return String(m.since);
}

function render(lang, assets) {
  const cards = data.members.map((m, i) => {
    const who = m.name || `member #${i + 1}`;
    if (!m.name) throw new Error(`team.json: ${who} has no name`);
    let photo;
    if (m.photo) {
      if (!existsSync(join(root, "assets/team", m.photo))) {
        throw new Error(`team.json: photo assets/team/${m.photo} for ${who} does not exist`);
      }
      // Empty alt: the name is the heading right below the photo.
      // The photo is a button: main.js opens it large in a blurred-background viewer.
      const zoomLabel = { en: "Enlarge photo of", fr: "Agrandir la photo de" }[lang];
      photo = `<div class="member__photo"><button class="member__zoom" type="button" aria-haspopup="dialog" aria-label="${zoomLabel} ${esc(m.name)}"><img src="${assets}team/${esc(m.photo)}" alt="" width="640" height="768" loading="lazy" decoding="async"></button></div>`;
    } else {
      photo = `<div class="member__photo member__photo--initials" aria-hidden="true"><span>${esc(initials(m.name))}</span></div>`;
    }
    // Titles for the enlarged photo, one per line (main.js reads data-zoom-titles); defaults to the role
    const zoomTitles = m.zoomTitles ? ` data-zoom-titles="${esc(pick(m.zoomTitles, lang, who).join("|"))}"` : "";
    return `          <li class="member"${zoomTitles} data-reveal style="--i:${i}">
            ${photo}
            <h2 class="member__name">${esc(m.name)}</h2>
            <p class="member__role">${esc(pick(m.role, lang, who))}</p>
            <p class="member__tenure">${keepName(esc(pick(data.tenureLabel, lang, "tenureLabel").replace("{year}", since(m, who))))}</p>
            <p class="member__desc">${keepName(esc(pick(m.description, lang, who)))}</p>
          </li>`;
  });

  return `<!-- team:start (generated from content/team.json by tools/build-team.mjs — edit the JSON, not this block) -->
    <section class="team" id="team" aria-labelledby="team-title">
      <div class="team-hero">
${heroBg}        <div class="wrap team-hero__inner">
          <div class="section-head">
            <h1 class="display h2" id="team-title">${esc(pick(data.heading, lang, "heading"))}</h1>
            <p class="lede">${esc(pick(data.intro, lang, "intro"))}</p>
          </div>
        </div>
      </div>
      <div class="wrap team__people">
        <ul class="team-grid" role="list">
${cards.join("\n")}
        </ul>
      </div>
    </section>
    <!-- team:end -->`;
}

const re = /<!-- team:start[\s\S]*?<!-- team:end -->/;
for (const { lang, file, assets } of pages) {
  const path = join(root, file);
  const html = readFileSync(path, "utf8");
  if (!re.test(html)) throw new Error(`${file}: no <!-- team:start --> … <!-- team:end --> markers`);
  const next = html.replace(re, render(lang, assets));
  if (next !== html) writeFileSync(path, next);
  console.log(`${file}: ${data.members.length} team members${next === html ? " (unchanged)" : ""}`);
}
