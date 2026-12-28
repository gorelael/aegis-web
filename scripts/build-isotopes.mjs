// Builds one page per medical isotope (public/calculators/<isotope>/), the isotope links on the
// calculators page, and public/sitemap.xml. Text and photon data: data/isotopes.json (ICRP Publication 107).
// Half-lives, gamma constants and lead layers: public/calculators/calc.js.
// Run after adding a page or changing any of those:  node scripts/build-isotopes.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
(0, eval)(readFileSync("public/calculators/calc.js", "utf8"));
const C = globalThis.CALC, SITE = "https://aegishealthphysics.com";
const data = JSON.parse(readFileSync("data/isotopes.json", "utf8")), keys = Object.keys(data);
const main = readFileSync("public/calculators/index.html", "utf8");
const header = main.slice(main.indexOf('<header class="site">'), main.indexOf("</header>") + 9).replace(' aria-current="page"', "");
const footer = main.slice(main.indexOf('<footer class="site"'));
const n = (v, d = 3) => { if (v === 0) return "0"; if (Math.abs(v) < 1e-4) { const [m, e] = v.toExponential(d - 1).split("e"); return +m + " × 10<sup>" + +e + "</sup>"; } return (+v.toPrecision(d)).toLocaleString("en-US", { maximumFractionDigits: 10 }); };
const UN = { min: "minutes", h: "hours", d: "days", y: "years", s: "seconds" };
const slug = (k) => k.toLowerCase(), url = (k) => `/calculators/${slug(k)}/`;
const MODE = { "β-": "beta decay", "β+ & EC": "positron emission and electron capture", "EC": "electron capture", "IT": "isomeric transition", "α": "alpha decay" };
const sentence = (k) => { const r = data[k].to.filter((x) => x[1] >= 0.5); return r.length === 1 ? `Decays to ${r[0][0]} by ${MODE[r[0][2]]}` : "Decays to " + r.map((x) => `${x[0]} (${n(x[1])}%, ${MODE[x[2]]})`).join(" and "); };
// Decay table: friendly times out to about seven half-lives
const STEPS = { min: [1, 2, 3, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480, 600, 720], h: [1, 2, 3, 4, 6, 8, 12, 18, 24, 36, 48, 72, 96, 120, 168, 240, 336, 504], d: [1, 2, 3, 5, 7, 10, 14, 21, 30, 45, 60, 90, 120, 180, 270, 365, 540, 730, 1095, 1460], y: [1, 2, 3, 5, 10, 15, 20, 30, 40, 60, 90, 120, 200] };
function rows(k) { const i = C.ISO[k], ok = STEPS[i.u].filter((t) => t >= i.t * 0.02 && t <= i.t * 7); const s = Math.max(1, ok.length / 10), pick = ok.length <= 10 ? ok : [...new Set(Array.from({ length: 10 }, (_, j) => ok[Math.min(ok.length - 1, Math.round(j * (ok.length - 1) / 9))]))]; return pick.map((t) => [t, Math.pow(2, -t / i.t)]); }
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const f = (id, lab, val, unit) => `<div class="f"><label for="${id}">${lab}</label><div class="pair"><input id="${id}" type="number" inputmode="decimal" min="0" step="any" value="${val}">${unit}</div></div>`;
const sel = (id, lab, l, v) => `<select id="${id}" aria-label="${lab}">${l.map((x) => `<option${x === v ? " selected" : ""}>${x}</option>`).join("")}</select>`;

for (const k of keys) {
  const x = data[k], i = C.ISO[k], g = i.g, kids = Object.keys(C.WITH[k] || {}), hl = `${n(i.t, 4)} ${UN[i.u]}`;
  const mass = k.split("-")[1], sym = k.split("-")[0];
  const title = `${x.name} (${k}) Information: Half-life${g ? ", Dose Rate, Shielding" : " and Decay"} | Aegis`;
  const desc = `${x.name} (${k}) half-life is ${hl}. Free decay calculator${g ? ", gamma constant, dose rate and lead half-value layers" : ", decay table and handling notes"}.`;
  const facts = [["Half-life", hl], ["Ten half-lives", (() => { let t = i.t * 10, u = i.u; if (u === "min" && t >= 120) { t /= 60; u = "h"; } if (u === "h" && t >= 72) { t /= 24; u = "d"; } if (u === "d" && t >= 730) { t /= 365.25; u = "y"; } return `${n(t)} ${UN[u]}`; })()], ["Main use", x.use], ["Decay", sentence(k).replace("Decays to", "To")]];
  if (x.photons.length) facts.push(["Main photons", x.photons.slice(0, 4).map(([e, y]) => `${n(e, 4)} keV (${n(y)}%)`).join(", ")]);
  if (g) facts.push(["Gamma constant", `${n(kids.length ? g : C.gamma(k))} R·cm²/mCi·h${kids.length ? ` alone, ${n(C.gamma(k))} with decay products` : ""}`]);
  if (g) facts.push(["Unshielded rate, 1 mCi at 1 m", `${n(C.exposureRate(k, 1, 100))} mR/h${kids.length ? " with decay products" : ""}`]);
  const layers = g ? [["Half-value layer", .5], ["Quarter-value layer", .25], ["Tenth-value layer", .1], ["1% transmission", .01], ["0.1% transmission", .001]].map(([l, T]) => [l, C.thickness(k, "lead", T) * 10]) : [];
  const ld = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Calculators", item: SITE + "/calculators/" }, { "@type": "ListItem", position: 2, name: k, item: SITE + url(k) }] };
  const near = keys.filter((o) => o !== k && data[o].use === x.use).concat(keys.filter((o) => o !== k && data[o].use !== x.use)).slice(0, 6);
  const tU = i.u === "y" ? "years" : UN[i.u], tDef = rows(k)[Math.min(4, rows(k).length - 1)][0];
  const html = `<!doctype html>
<!-- Built by scripts/build-isotopes.mjs. Do not edit by hand. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<link rel="canonical" href="${SITE}${url(k)}">
<link rel="icon" type="image/png" href="/assets/favicon.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/calculators/calc.css">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body data-iso="${k}">
${header}

<section class="hero short">
  <div class="wrap">
    <p class="crumb"><a href="/calculators/">Calculators</a></p>
    <h1>${x.name} (${k}) information</h1>
    <p class="lead">Half-life: ${hl}. ${g ? "Correct for decay, estimate dose rate and find lead thickness." : "Correct for decay and see how fast it goes."}</p>
  </div>
</section>
<main><div class="wrap">
<section class="calc" id="decay">
  <h2>${k} Decay</h2>
  <div class="box"><form id="dForm">${f("dA", "Starting activity", 10, sel("dU", "Activity unit", ["mCi", "µCi", "Ci", "MBq", "GBq"], "mCi"))}${f("dT", "Time elapsed", tDef, sel("dTU", "Time unit", ["minutes", "hours", "days", "years"], tU))}</form><div class="res" id="dOut" role="status"></div></div>
  <p class="note">Physical decay only. Assay every dose in your dose calibrator before you give it. Working from clock times? Use the <a href="/calculators/#decay-correction">decay correction calculator</a>.</p>
</section>
${g ? `<section class="calc" id="dose-rate">
  <h2>${k} Dose Rate and Lead</h2>
  <div class="box"><form id="rForm">${f("rA", "Activity", 10, sel("rU", "Activity unit", ["mCi", "µCi", "Ci", "MBq", "GBq"], "mCi"))}${f("rD", "Distance", 1, sel("rDU", "Distance unit", ["cm", "m", "ft", "in"], "m"))}${f("rX", "Lead thickness (0 for none)", 0, sel("rXU", "Thickness unit", ["mm", "cm", "in"], "mm"))}</form><div class="res" id="rOut" role="status"></div></div>
  <p class="note">Treats the source as a bare point. A vial, syringe or patient absorbs some low-energy photons, so readings are usually lower. Beta dose is not included.${kids.length ? ` Includes ${kids.join(", ")} in equilibrium.` : ""} This is a bench estimate, not a shielding design.</p>
</section>
` : ""}<section class="calc" id="about">
  <h2>About ${k}</h2>
  <div class="about"><p>${x.a}</p><p>${x.b}</p></div>
  <dl class="facts">${facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>
</section>
<section class="calc data" id="tables">
  <h2>${k} Tables</h2>
  <div class="two">
  <div><h3>Activity remaining</h3><table><thead><tr><th scope="col">Time (${UN[i.u]})</th><th scope="col">Percent left</th><th scope="col">From 10 mCi</th></tr></thead><tbody>${rows(k).map(([t, r]) => `<tr><th scope="row">${n(t, 4)}</th><td>${n(r * 100)}%</td><td>${n(r * 10)} mCi</td></tr>`).join("")}</tbody></table></div>
  ${g ? `<div><h3>Lead thickness${kids.length ? ", with decay products" : ""}</h3><table><thead><tr><th scope="col">Layer</th><th scope="col">Lead (mm)</th></tr></thead><tbody>${layers.map(([l, t]) => `<tr><th scope="row">${l}</th><td>${n(t)}</td></tr>`).join("")}</tbody></table><p class="note">Total thickness from bare. Deeper layers can be much thicker than the first when an isotope emits a mix of energies.</p></div>` : ""}
  </div>
  <p class="note">Sources: half-life, photon and decay data from ICRP Publication 107 (2008).${g ? " Gamma constants and lead layers from Smith and Stabin, Health Physics 102(3):271-291, 2012." : ""} See the <a href="/calculators/#references">full reference list</a>. Verify results against your own measurements and procedures.</p>
</section>
<section class="calc" id="more">
  <h2>Other Isotopes</h2>
  <p class="isolinks">${near.map((o) => `<a href="${url(o)}">${o}</a>`).join("")}<a href="/calculators/#isotopes">All isotopes</a></p>
  <div class="cta-band"><p>Studying for the CHP or nuclear medicine boards?</p><a class="btn" href="/education/#chp-prep">Try free practice questions</a></div>
</section>
</div></main>
<script src="/calculators/calc.js"></script>
<script src="/calculators/isotope.js"></script>
${footer}`;
  mkdirSync("public" + url(k), { recursive: true });
  writeFileSync("public" + url(k) + "index.html", html);
}

// Links on the calculators page
const groups = [...new Set(keys.map((k) => data[k].use))];
const block = `<!-- isotopes:start (built by scripts/build-isotopes.mjs) -->
<section class="calc" id="isotopes">
  <h2>Isotope Pages</h2>
  <p class="intro">Half-life, decay table, gamma constant and lead layers for one isotope at a time.</p>
  <details class="drop"><summary>Choose an isotope</summary><p class="isolinks">${[...keys].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map((k) => `<a href="${url(k)}">${data[k].name} (${k})</a>`).join("")}</p></details>
</section>
<!-- isotopes:end -->
`;
let m = main.replace(/<!-- isotopes:start[\s\S]*?<!-- isotopes:end -->\n/, "");
m = m.replace('<section class="calc data" id="sources">', block + '<section class="calc data" id="sources">');
if (!m.includes('<a href="#isotopes">')) m = m.replace('<a href="#units">Units</a>', '<a href="#units">Units</a><a href="#isotopes">Isotope pages</a>');
writeFileSync("public/calculators/index.html", m);

// Sitemap: every public page except admin, study apps and pages marked noindex
const pages = [];
(function walk(d) { for (const e of readdirSync(d)) { const p = d + "/" + e; if (statSync(p).isDirectory()) walk(p); else if (e === "index.html" && !/<meta name="robots" content="noindex/.test(readFileSync(p, "utf8"))) pages.push(p.slice(6, -10)); } })("public");
pages.sort();
writeFileSync("public/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${SITE}${p}</loc></url>`).join("\n")}\n</urlset>\n`);
writeFileSync("public/robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log("Built", keys.length, "isotope pages; sitemap has", pages.length, "pages.");
