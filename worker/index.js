// Que-Canus Worker: serves the static site and three small API routes.
//   GET  /api/turnstile-config -> { siteKey } (public Turnstile key, from the TURNSTILE_SITE_KEY variable)
//   POST /api/quote            -> validates the freight quote questionnaire, checks spam protection
//                                 and emails a structured summary to the sales team through Resend.
//   POST /api/contact          -> general inquiries (name, email, phone, message), same protection.
//   POST /api/carrier          -> carrier partnership applications, same protection; optional PDF documents
//                                 (validated, never stored on the site) are attached to the team's email.
//
// Configuration lives only on the Worker (Cloudflare dashboard > Workers & Pages > que-canus-inc >
// Settings > Variables and Secrets), never in the browser or this repository:
//   RESEND_API_KEY        secret   Resend API key
//   QUOTE_FROM            text     verified sender, e.g. "Que-Canus Website <quotes@yourdomain.ca>"
//   QUOTE_TO              text     quote recipients, comma separated
//   CONTACT_TO            text     general inquiry recipients, comma separated (defaults to QUOTE_TO)
//   CARRIER_TO            text     carrier application recipients, comma separated (defaults to CONTACT_TO, then QUOTE_TO)
//   TURNSTILE_SITE_KEY    text     public Turnstile key
//   TURNSTILE_SECRET_KEY  secret   Turnstile secret; when set, every submission must pass Turnstile
// No CORS headers are sent on purpose: only pages on this site may call these routes.

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const MAX_BODY_BYTES = 64 * 1024;
// Carrier applications may carry up to three PDFs
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES_BYTES = 12 * 1024 * 1024;
const MAX_CARRIER_BYTES = MAX_FILES_BYTES + 128 * 1024;
const CARRIER_DOCS = { doc_package: 'Carrier package', doc_insurance: 'Certificate of insurance', doc_authority: 'Operating authority and registration' };
const TIMEOUT_MS = 8000;
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const TEST_SECRETS = new Set(['1x0000000000000000000000000000000AA', '2x0000000000000000000000000000000AA', '3x0000000000000000000000000000000AA']);

const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const PHONE = /^[0-9+().\s-]{7,40}$/;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const NEWLINE = /[\r\n\u2028\u2029]/;
// Bidirectional overrides and invisible characters: used to disguise names and subjects in the inbox
const INVISIBLE = /[\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f\ufeff\ufff9-\ufffb]/;
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

const PROVINCES = { AB: 'Alberta', BC: 'British Columbia', MB: 'Manitoba', NB: 'New Brunswick', NL: 'Newfoundland and Labrador', NS: 'Nova Scotia', NT: 'Northwest Territories', NU: 'Nunavut', ON: 'Ontario', PE: 'Prince Edward Island', QC: 'Quebec', SK: 'Saskatchewan', YT: 'Yukon' };
const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
const POSTAL = { CA: /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/, US: /^\d{5}(-\d{4})?$/ };
// Which country each end of the shipment is in, for each route
const ROUTES = { 'ca-ca': ['CA', 'CA'], 'ca-us': ['CA', 'US'], 'us-ca': ['US', 'CA'] };

const L = {
  route: { 'ca-ca': 'Canada to Canada', 'ca-us': 'Canada to USA', 'us-ca': 'USA to Canada' },
  service: { ftl: 'Full Truckload (FTL)', ltl: 'Less-than-Truckload (LTL)', unsure: 'Not sure, help me choose' },
  timing: { '24h': 'Within 24 hours', '48h': 'Within 24 to 48 hours', '3-7d': 'Within 3 to 7 days', week: 'More than a week from now', date: 'Specific pickup date', pricing: 'Just looking for pricing' },
  pref: { email: 'Email', phone: 'Phone', either: 'Either' },
  unit: { in: 'in', ft: 'ft', cm: 'cm', lbs: 'lbs', kg: 'kg' },
};

const SECURITY_HEADERS = {
  'cache-control': 'no-store',
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'x-robots-tag': 'noindex',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
  'cross-origin-resource-policy': 'same-origin',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
};
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', ...SECURITY_HEADERS, ...extra },
});
const clientIp = (request) => request.headers.get('cf-connecting-ip') || 'unknown';
const listOf = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function limited(limiter, key) {
  if (!limiter || typeof limiter.limit !== 'function') return false;
  try { return !(await limiter.limit({ key })).success; } catch { return false; }
}

// Same-site pages only: blocks cross-site posts and casual scripted abuse
function sameOrigin(request) {
  const self = new URL(request.url).origin;
  const origin = request.headers.get('origin');
  if (origin) return origin === self;
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  const referer = request.headers.get('referer');
  if (referer) { try { return new URL(referer).origin === self; } catch { return false; } }
  return false;
}

// Reads a posted form. Text fields appear once each, except the keys in `multi` (checkbox lists,
// collected as arrays); files are accepted only for the keys in `files`.
async function readForm(request, { max = MAX_BODY_BYTES, multi = [], files = [] } = {}) {
  const type = (request.headers.get('content-type') || '').toLowerCase();
  if (!type.startsWith('multipart/form-data') && !type.startsWith('application/x-www-form-urlencoded')) return { error: 'unsupported-type', status: 415 };
  if (Number(request.headers.get('content-length') || '0') > max) return { error: 'too-large', status: 413 };
  const reader = request.body ? request.body.getReader() : null;
  const chunks = []; let size = 0;
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) { await reader.cancel(); return { error: 'too-large', status: 413 }; }
      chunks.push(value);
    }
  }
  try {
    const form = await new Response(new Blob(chunks), { headers: { 'content-type': request.headers.get('content-type') } }).formData();
    // Prototype-free maps: a field named __proto__ or constructor is just a key
    const data = Object.create(null); const uploads = Object.create(null);
    for (const [k, v] of form.entries()) {
      if (typeof v !== 'string') {
        if (!files.includes(k) || k in uploads) return { error: 'bad-request', status: 400 };
        if (v.size) uploads[k] = v;
        continue;
      }
      if (multi.includes(k)) { (data[k] = data[k] || []).push(v); continue; }
      if (k in data) return { error: 'bad-request', status: 400 };
      data[k] = v;
    }
    return { data, uploads };
  } catch { return { error: 'bad-request', status: 400 }; }
}

// Text field: trimmed, length-capped, no control characters; single-line fields reject line breaks
function text(data, key, max, { required = false, multiline = false } = {}) {
  const v = String(data[key] || '').normalize('NFC').trim();
  if (v.length > max || CONTROL.test(v) || INVISIBLE.test(v) || (!multiline && NEWLINE.test(v))) throw new Error(key);
  if (required && !v) throw new Error(key);
  return v;
}
function choice(data, key, allowed) {
  const v = String(data[key] || '');
  if (!has(allowed, v)) throw new Error(key);
  return v;
}
function num(v, max) {
  const n = Number(String(v).replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0 || n > max) throw new Error('number');
  return Math.round(n * 100) / 100;
}

function place(data, prefix, country) {
  const regions = country === 'CA' ? PROVINCES : STATES;
  const city = text(data, `${prefix}_city`, 80, { required: true });
  const region = choice(data, `${prefix}_region`, regions);
  const postal = text(data, `${prefix}_postal`, 12).toUpperCase();
  if (postal && !POSTAL[country].test(postal)) throw new Error(`${prefix}_postal`);
  return { city, region, regionName: regions[region], postal, country: country === 'CA' ? 'Canada' : 'United States' };
}

function validateQuote(data) {
  try {
    const d = {};
    d.route = choice(data, 'route', L.route);
    const [from, to] = ROUTES[d.route];
    d.pickup = place(data, 'pickup', from);
    d.delivery = place(data, 'delivery', to);
    d.service = choice(data, 'service', L.service);

    d.pallets = choice(data, 'pallets', { count: 1, loose: 1, unsure: 1 });
    if (d.pallets === 'count') d.palletCount = Math.round(num(data.pallet_count, 999));

    d.dims = choice(data, 'dims', { known: 1, unsure: 1 });
    if (d.dims === 'known') {
      d.dimUnit = choice(data, 'dim_unit', { in: 1, ft: 1, cm: 1 });
      let rows;
      try { rows = JSON.parse(String(data.dim_rows || '[]')); } catch { throw new Error('dim_rows'); }
      if (!Array.isArray(rows) || rows.length < 1 || rows.length > 10) throw new Error('dim_rows');
      d.dimRows = rows.map((r) => ({ l: num(r.l, 5000), w: num(r.w, 5000), h: num(r.h, 5000), qty: r.qty ? Math.round(num(r.qty, 999)) : null }));
    }

    d.weight = choice(data, 'weight', { known: 1, unsure: 1 });
    if (d.weight === 'known') { d.weightValue = num(data.weight_value, 200000); d.weightUnit = choice(data, 'weight_unit', { lbs: 1, kg: 1 }); }

    d.commodity = text(data, 'commodity', 500, { required: true, multiline: true });

    d.timing = choice(data, 'timing', L.timing);
    if (d.timing === 'date') {
      d.pickupDate = String(data.pickup_date || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.pickupDate) || Number.isNaN(Date.parse(d.pickupDate))) throw new Error('pickup_date');
      if (Date.parse(d.pickupDate) < Date.now() - 2 * 86400000) throw new Error('pickup_date'); // allow time zones
    }

    d.special = choice(data, 'special', { yes: 1, no: 1 });
    if (d.special === 'yes') d.specialNotes = text(data, 'special_notes', 2000, { required: true, multiline: true });

    d.firstName = text(data, 'first_name', 60, { required: true });
    d.lastName = text(data, 'last_name', 60, { required: true });
    d.company = text(data, 'company', 120);
    d.email = text(data, 'email', 254, { required: true });
    if (!EMAIL.test(d.email)) throw new Error('email');
    d.pref = choice(data, 'contact_pref', L.pref);
    d.phone = text(data, 'phone', 40);
    if (d.phone && !PHONE.test(d.phone)) throw new Error('phone');
    if (d.pref !== 'email' && !d.phone) throw new Error('phone');
    return d;
  } catch { return null; }
}

function validateContact(data) {
  try {
    const d = {
      name: text(data, 'name', 120, { required: true }),
      email: text(data, 'email', 254, { required: true }),
      phone: text(data, 'phone', 40),
      message: text(data, 'message', 4000, { required: true, multiline: true }),
    };
    if (!EMAIL.test(d.email) || (d.phone && !PHONE.test(d.phone))) return null;
    return d;
  } catch { return null; }
}

const CARRIER = {
  type: { owner: 'Independent owner-operator', company: 'Trucking company', other: 'Other' },
  territory: { ca: 'Within Canada', us: 'Within the United States', cross: 'Canada and USA cross-border' },
  equipment: { dryvan: 'Dry Van', flatbed: 'Flatbed', rolltite: 'Roll-Tite', racktarp: 'Rack and Tarp', stepdeck: 'Step Deck', lowpro: 'Low Pro', rgn: 'RGN', doubledrop: 'Double Drop', reefer: 'Refrigerated Trailer', other: 'Other' },
  fleet: { '1': '1 truck', '2-5': '2 to 5 trucks', '6-20': '6 to 20 trucks', '21-50': '21 to 50 trucks', '51-100': '51 to 100 trucks', '100+': 'Over 100 trucks' },
  currency: { CAD: 'CAD', USD: 'USD' },
  pkg: { yes: 'Yes', later: 'No, it will be provided later' },
};
const WEBSITE = /^(https?:\/\/)?[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(:\d+)?(\/\S*)?$/;
const REG_NUMBER = /^[A-Za-z0-9 .\/-]{1,40}$/;
function pickList(data, key, allowed) {
  const list = [...new Set([].concat(data[key] || []))];
  if (!list.length || list.length > Object.keys(allowed).length || list.some((v) => !has(allowed, v))) throw new Error(key);
  return list;
}
function reg(data, key, required) {
  const v = text(data, key, 40, { required });
  if (v && !REG_NUMBER.test(v)) throw new Error(key);
  return v;
}

// A PDF: checked by its own first bytes, not just its name or declared type
async function pdfFile(file, label) {
  if (!file) return null;
  if (file.size > MAX_FILE_BYTES) throw new Error('file-size');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const head = String.fromCharCode(...bytes.slice(0, 5));
  if (head !== '%PDF-') throw new Error('file-type');
  const base = String(file.name || label).replace(/\.pdf$/i, '').replace(/[^A-Za-z0-9 ._-]+/g, '').trim().slice(0, 60) || 'document';
  return { label, filename: `${base}.pdf`, bytes };
}

async function validateCarrier(data, uploads = {}) {
  try {
    const country = choice(data, 'country', { CA: 1, US: 1 });
    const regions = country === 'CA' ? PROVINCES : STATES;
    const d = {
      legal_name: text(data, 'legal_name', 160, { required: true }),
      operating_name: text(data, 'operating_name', 160),
      company_website: text(data, 'company_website', 200),
      country,
      street: text(data, 'street', 160, { required: true }),
      city: text(data, 'city', 80, { required: true }),
      region: choice(data, 'region', regions),
      postal: text(data, 'postal', 12, { required: true }).toUpperCase(),
      type: choice(data, 'type', CARRIER.type),
      reg_ca: reg(data, 'reg_ca', country === 'CA'),
      mc: reg(data, 'mc', false),
      usdot: reg(data, 'usdot', country === 'US'),
      territory: pickList(data, 'territory', CARRIER.territory),
      equipment: pickList(data, 'equipment', CARRIER.equipment),
      fleet: choice(data, 'fleet', CARRIER.fleet),
      lanes: text(data, 'lanes', 2000, { required: true, multiline: true }),
      cargo_amount: num(data.cargo_amount, 1e9),
      liability_amount: num(data.liability_amount, 1e10),
      currency: choice(data, 'currency', CARRIER.currency),
      insurer: text(data, 'insurer', 120, { required: true }),
      package: choice(data, 'package', CARRIER.pkg),
      first_name: text(data, 'first_name', 60, { required: true }),
      last_name: text(data, 'last_name', 60, { required: true }),
      position: text(data, 'position', 80, { required: true }),
      email: text(data, 'email', 254, { required: true }),
      phone: text(data, 'phone', 40, { required: true }),
      notes: text(data, 'notes', 3000, { multiline: true }),
    };
    d.type_other = d.type === 'other' ? text(data, 'type_other', 120, { required: true }) : '';
    d.equipment_other = d.equipment.includes('other') ? text(data, 'equipment_other', 120, { required: true }) : '';
    if (data.consent !== 'yes') throw new Error('consent');
    if (d.company_website && !WEBSITE.test(d.company_website)) throw new Error('company_website');
    if (!POSTAL[country].test(d.postal)) throw new Error('postal');
    if (!EMAIL.test(d.email) || !PHONE.test(d.phone)) throw new Error('contact');
    d.files = [];
    if (d.package === 'yes') {
      for (const [key, label] of Object.entries(CARRIER_DOCS)) {
        const f = await pdfFile(uploads[key], label);
        if (f) d.files.push(f);
      }
      if (!d.files.some((f) => f.label === CARRIER_DOCS.doc_package)) throw new Error('doc_package');
      if (d.files.reduce((n, f) => n + f.bytes.byteLength, 0) > MAX_FILES_BYTES) throw new Error('file-size');
    } else if (Object.keys(uploads).length) throw new Error('files');
    return d;
  } catch { return null; }
}

const placeLine = (p) => `${p.city}, ${p.region}${p.postal ? ` ${p.postal}` : ''} (${p.country})`;
const fmt = (n) => Number(n).toLocaleString('en-CA');

// The quote email: a subject the sales team can triage from the inbox, then the answers in order
function quoteEmail(d, lang) {
  const urgent = d.timing === '24h' ? 'URGENT: pickup within 24 h' : d.timing === '48h' ? 'URGENT: pickup within 48 h' : '';
  const who = d.company || `${d.firstName} ${d.lastName}`;
  const lane = `${d.pickup.city}, ${d.pickup.region} → ${d.delivery.city}, ${d.delivery.region}`;
  const service = { ftl: 'FTL', ltl: 'LTL', unsure: 'Service TBD' }[d.service];
  const subject = [urgent, `Quote request: ${lane}`, service, who].filter(Boolean).join(' | ');

  const timing = d.timing === 'date' ? `${L.timing.date}: ${d.pickupDate}` : L.timing[d.timing];
  const pallets = d.pallets === 'count' ? `${fmt(d.palletCount)} pallet${d.palletCount === 1 ? '' : 's'}` : d.pallets === 'loose' ? 'Non-palletized freight' : 'Not sure yet';
  const dims = d.dims === 'known'
    ? d.dimRows.map((r, i) => `${d.dimRows.length > 1 ? `Size ${i + 1}: ` : ''}${fmt(r.l)} × ${fmt(r.w)} × ${fmt(r.h)} ${L.unit[d.dimUnit]} (L × W × H)${r.qty ? `, ${fmt(r.qty)} ${r.qty === 1 ? 'piece' : 'pieces'}` : ''}`)
    : ['Not sure yet'];
  const weight = d.weight === 'known' ? `${fmt(d.weightValue)} ${L.unit[d.weightUnit]}` : 'Not sure yet';

  const sections = [
    ['Shipment', [
      ['Route', L.route[d.route]],
      ['Pickup', placeLine(d.pickup)],
      ['Delivery', placeLine(d.delivery)],
      ['Pickup timing', timing],
      ['Service', L.service[d.service]],
    ]],
    ['Freight', [
      ['Pallets', pallets],
      ['Dimensions', dims.join('\n')],
      ['Total weight', weight],
      ['Commodity', d.commodity],
      ['Special requirements', d.special === 'yes' ? d.specialNotes : 'None'],
    ]],
    ['Customer', [
      ['Name', `${d.firstName} ${d.lastName}`],
      ['Company', d.company || '-'],
      ['Email', d.email],
      ['Phone', d.phone || '-'],
      ['Preferred contact', L.pref[d.pref]],
      ['Site language', lang === 'fr' ? 'French' : 'English'],
    ]],
  ];

  const textBody = [
    urgent ? `*** ${urgent.toUpperCase()} ***\n` : '',
    ...sections.map(([title, rows]) => `${title.toUpperCase()}\n${rows.map(([k, v]) => `${k}: ${String(v).replace(/\n/g, '\n    ')}`).join('\n')}\n`),
    'Reply to this email to answer the customer directly.',
  ].join('\n');

  const html = `<div style="font-family:Arial,Helvetica,sans-serif;color:#1f2328;max-width:640px">
${urgent ? `<p style="margin:0 0 16px;padding:10px 14px;background:#b4332b;color:#fff;font-weight:700;border-radius:4px">${esc(urgent)}</p>` : ''}
<h1 style="font-size:20px;margin:0 0 4px">Freight quote request</h1>
<p style="margin:0 0 20px;color:#4a5058">${esc(lane)} · ${esc(L.service[d.service])}</p>
${sections.map(([title, rows]) => `<h2 style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#0a5cff;margin:24px 0 8px">${esc(title)}</h2>
<table style="border-collapse:collapse;width:100%">${rows.map(([k, v]) => `<tr><td style="padding:8px 12px 8px 0;border-top:1px solid #e3e6ea;color:#4a5058;width:38%;vertical-align:top">${esc(k)}</td><td style="padding:8px 0;border-top:1px solid #e3e6ea;vertical-align:top">${esc(v).replace(/\n/g, '<br>')}</td></tr>`).join('')}</table>`).join('\n')}
<p style="margin:28px 0 0;color:#4a5058;font-size:13px">Reply to this email to answer the customer directly.</p>
</div>`;
  return { subject, text: textBody, html };
}

function contactEmail(d, lang) {
  const title = 'General inquiry';
  const rows = [['Name', d.name], ['Email', d.email], ['Phone', d.phone || '-'], ['Site language', lang === 'fr' ? 'French' : 'English']];
  return {
    subject: `General inquiry | ${d.name}`,
    text: `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nMESSAGE\n${d.message}\n`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;color:#1f2328;max-width:640px"><h1 style="font-size:20px;margin:0 0 16px">${esc(title)}</h1><table style="border-collapse:collapse;width:100%">${rows.map(([k, v]) => `<tr><td style="padding:8px 12px 8px 0;border-top:1px solid #e3e6ea;color:#4a5058;width:38%">${esc(k)}</td><td style="padding:8px 0;border-top:1px solid #e3e6ea">${esc(v)}</td></tr>`).join('')}</table><h2 style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#0a5cff;margin:24px 0 8px">Message</h2><p style="white-space:pre-wrap;margin:0">${esc(d.message)}</p></div>`,
  };
}

// The carrier application email: every answer, grouped, with the PDFs attached
function carrierEmail(d, lang) {
  const money = (n) => `${Number(n).toLocaleString('en-CA')} ${d.currency}`;
  const sections = [
    ['Company', [
      ['Legal company name', d.legal_name], ['Operating name', d.operating_name || '-'], ['Website', d.company_website || '-'],
      ['Address', `${d.street}, ${d.city}, ${d.region} ${d.postal}, ${d.country === 'CA' ? 'Canada' : 'United States'}`],
      ['Carrier type', d.type === 'other' ? `Other: ${d.type_other}` : CARRIER.type[d.type]],
    ]],
    ['Registration', [
      ['Canadian registration (NSC, CVOR or provincial)', d.reg_ca || '-'], ['MC number', d.mc || '-'], ['USDOT number', d.usdot || '-'],
    ]],
    ['Operations', [
      ['Operating territory', d.territory.map((t) => CARRIER.territory[t]).join(', ')],
      ['Equipment', d.equipment.map((e) => (e === 'other' ? `Other: ${d.equipment_other}` : CARRIER.equipment[e])).join(', ')],
      ['Fleet size', CARRIER.fleet[d.fleet]], ['Preferred lanes', d.lanes],
    ]],
    ['Insurance', [
      ['Cargo insurance', money(d.cargo_amount)], ['Commercial liability', money(d.liability_amount)], ['Insurance provider', d.insurer],
    ]],
    ['Documents', [
      ['Carrier package ready', CARRIER.pkg[d.package]],
      ['Attached', d.files.length ? d.files.map((f) => `${f.label}: ${f.filename}`).join('\n') : 'None (request the documents from the carrier)'],
    ]],
    ['Primary contact', [
      ['Name', `${d.first_name} ${d.last_name}`], ['Position', d.position], ['Email', d.email], ['Phone', d.phone],
      ['Consent to be contacted', 'Yes'], ['Site language', lang === 'fr' ? 'French' : 'English'],
    ]],
  ];
  if (d.notes) sections.push(['Additional information', [['Notes', d.notes]]]);
  const textBody = sections.map(([h, rows]) => `${h.toUpperCase()}\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}`).join('\n\n') + '\n';
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;color:#1f2328;max-width:680px"><h1 style="font-size:20px;margin:0 0 4px">New carrier partnership application</h1><p style="margin:0 0 8px;color:#4a5058">${esc(d.legal_name)}</p>${sections.map(([h, rows]) => `<h2 style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#0a5cff;margin:24px 0 8px">${esc(h)}</h2><table style="border-collapse:collapse;width:100%">${rows.map(([k, v]) => `<tr><td style="padding:8px 12px 8px 0;border-top:1px solid #e3e6ea;color:#4a5058;width:38%;vertical-align:top">${esc(k)}</td><td style="padding:8px 0;border-top:1px solid #e3e6ea;white-space:pre-wrap">${esc(v)}</td></tr>`).join('')}</table>`).join('')}</div>`;
  return { subject: `New Carrier Partnership Application | ${d.legal_name}`, text: textBody, html };
}

const toBase64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

async function sendEmail(env, to, replyTo, mail) {
  if (!env.RESEND_API_KEY || !env.QUOTE_FROM || !to.length) return 'not-configured';
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.QUOTE_FROM, to, reply_to: replyTo, ...mail }),
      // (carrier applications pass `attachments`: [{ filename, content (base64) }])
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return res.ok ? 'sent' : 'failed';
  } catch { return 'failed'; }
}

async function verifyTurnstile(request, env, token, action) {
  if (!token || token.length > 2048) return 'missing-token';
  // Cloudflare's always-pass test secrets are for local development only
  if (TEST_SECRETS.has(env.TURNSTILE_SECRET_KEY) && !LOCAL_HOSTS.has(new URL(request.url).hostname)) return 'test-secret-in-production';
  const body = new FormData();
  body.append('secret', env.TURNSTILE_SECRET_KEY);
  body.append('response', token);
  const ip = request.headers.get('cf-connecting-ip');
  if (ip) body.append('remoteip', ip);
  body.append('idempotency_key', crypto.randomUUID());
  let outcome;
  try {
    const res = await fetch(SITEVERIFY, { method: 'POST', body, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error('siteverify');
    outcome = await res.json();
  } catch { return 'verify-unavailable'; }
  if (!outcome || outcome.success !== true) return 'verification-failed';
  if (!TEST_SECRETS.has(env.TURNSTILE_SECRET_KEY)) {
    if (outcome.hostname !== new URL(request.url).hostname) return 'verification-failed';
    if (outcome.action !== action) return 'verification-failed';
  }
  return 'ok';
}

// Duplicate protection: each questionnaire carries a one-time id; a repeat within 15 minutes is
// acknowledged without sending a second email (edge cache, per data centre: good enough for double clicks
// and retried requests).
async function seen(id) {
  if (!/^[A-Za-z0-9-]{8,64}$/.test(id) || typeof caches === 'undefined') return false;
  const key = new Request(`https://dedupe.que-canus.invalid/${id}`);
  try {
    if (await caches.default.match(key)) return true;
    await caches.default.put(key, new Response('1', { headers: { 'cache-control': 'max-age=900' } }));
  } catch { /* cache unavailable: carry on */ }
  return false;
}

async function submit(request, env, kind) {
  if (!sameOrigin(request)) return json({ ok: false, error: 'forbidden' }, 403);
  // One budget per visitor across all three forms (cf-connecting-ip is set by Cloudflare and cannot be
  // supplied by the client; X-Forwarded-For and similar headers are never trusted)
  if (await limited(env.FORM_LIMITER, `form:${clientIp(request)}`)) return json({ ok: false, error: 'rate-limited' }, 429, { 'retry-after': '60' });
  const carrier = kind === 'carrier';
  const { data, uploads, error, status } = await readForm(request, carrier
    ? { max: MAX_CARRIER_BYTES, multi: ['territory', 'equipment'], files: Object.keys(CARRIER_DOCS) }
    : {});
  if (error) return json({ ok: false, error }, status);

  // Honeypot: a field people never see. Bots that fill it get a quiet "ok" and nothing is sent.
  if (String(data.website || '').trim()) return json({ ok: true });

  const clean = kind === 'quote' ? validateQuote(data) : carrier ? await validateCarrier(data, uploads) : validateContact(data);
  if (!clean) return json({ ok: false, error: 'invalid-fields' }, 400);

  if (env.TURNSTILE_SECRET_KEY) {
    const v = await verifyTurnstile(request, env, String(data['cf-turnstile-response'] || ''), kind);
    if (v === 'verify-unavailable') return json({ ok: false, error: v }, 502);
    if (v === 'test-secret-in-production') return json({ ok: false, error: 'not-configured' }, 503);
    if (v !== 'ok') return json({ ok: false, error: 'verification-failed' }, 403);
  }

  if (await seen(String(data.submission_id || ''))) return json({ ok: true, duplicate: true });

  const lang = data.lang === 'fr' ? 'fr' : 'en';
  const mail = kind === 'quote' ? quoteEmail(clean, lang) : carrier ? carrierEmail(clean, lang) : contactEmail(clean, lang);
  if (carrier && clean.files.length) mail.attachments = clean.files.map((f) => ({ filename: f.filename, content: toBase64(f.bytes) }));
  const to = kind === 'quote' ? listOf(env.QUOTE_TO)
    : carrier ? listOf(env.CARRIER_TO || env.CONTACT_TO || env.QUOTE_TO)
    : listOf(env.CONTACT_TO || env.QUOTE_TO);
  const sent = await sendEmail(env, to, clean.email, mail);
  if (sent === 'not-configured') return json({ ok: false, error: 'not-configured' }, 503);
  if (sent !== 'sent') return json({ ok: false, error: 'send-failed' }, 502);
  return json({ ok: true });
}

async function route(request, env) {
  const url = new URL(request.url);
  if (url.pathname === '/api/turnstile-config') {
    if (request.method !== 'GET') return json({ ok: false, error: 'method-not-allowed' }, 405, { allow: 'GET' });
    return json({ siteKey: env.TURNSTILE_SITE_KEY || null });
  }
  const kinds = { '/api/quote': 'quote', '/api/contact': 'contact', '/api/carrier': 'carrier' };
  if (has(kinds, url.pathname)) {
    if (request.method !== 'POST') return json({ ok: false, error: 'method-not-allowed' }, 405, { allow: 'POST' });
    return submit(request, env, kinds[url.pathname]);
  }
  if (url.pathname.startsWith('/api/')) return json({ ok: false, error: 'not-found' }, 404);
  return env.ASSETS.fetch(request);
}

export default {
  async fetch(request, env) {
    try { return await route(request, env); } catch { return json({ ok: false, error: 'server-error' }, 500); }
  },
};

export { validateQuote, quoteEmail, validateContact, contactEmail, validateCarrier, carrierEmail };
