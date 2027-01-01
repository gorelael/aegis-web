// Order confirmation emails, sent through Resend (https://resend.com) after a paid checkout.
// Needs RESEND_API_KEY in Netlify. EMAIL_FROM is optional (defaults to orders@mail.aegishealthphysics.com, the domain verified in Resend).
// Never throws: a failed email is logged and must not make Stripe retry the webhook.
import { COURSES } from "./_courses.mjs";

const SITE = () => process.env.SITE_URL || process.env.URL || "https://aegishealthphysics.com";
const FROM = () => process.env.EMAIL_FROM || "Aegis Health Physics <orders@mail.aegishealthphysics.com>";
const REPLY = "info@aegishealthphysics.com";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (cents) => "$" + (Number(cents || 0) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (d) => new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "America/New_York" });

// order: { to, kind: "course"|"seats"|"license"|"download"|"bundle"|"chp"|"qbank", courseId, amount, quantity, sessionId, codes, facility, until }
export function buildOrderEmail(o) {
  const c = COURSES[o.courseId] || {};
  const name = o.kind === "chp" ? "ABHP CHP Part I Exam Prep (12 months)" : (c.name || "Your purchase") + (o.kind === "license" ? " (facility license)" : "");
  const url = SITE() + (o.kind === "chp" ? "/app/" : c.path || "/");
  const ref = String(o.sessionId || "").slice(-10).toUpperCase();
  const rows = [
    ["Item", name + (o.kind === "seats" ? ` × ${o.quantity} seats` : "")],
    ["Amount paid", money(o.amount)],
    ["Date", day(Date.now())],
    ["Order reference", ref],
  ];
  if (o.facility) rows.splice(1, 0, ["Facility", o.facility]);
  if (o.until) rows.push([o.kind === "license" ? "License valid through" : "Access through", day(o.until)]);

  let what = "", whatText = "";
  if (o.kind === "course") {
    what = `<p>You're enrolled. Sign in with this email address to start:</p>${button(url, "Start the course")}`;
    whatText = `You're enrolled. Sign in with this email address to start: ${url}`;
  } else if (o.kind === "download") {
    what = `<p>Your files are ready. Sign in with this email address to download them:</p>${button(url, "Download your files")}`;
    whatText = `Your files are ready. Sign in with this email address to download them: ${url}`;
  } else if (o.kind === "bundle") {
    const staffUrl = SITE() + COURSES[c.staffCourse].path;
    const list = (o.codes || []).map((x) => `<li style="font-family:Consolas,monospace;font-size:16px;margin:4px 0">${esc(x)}</li>`).join("");
    what = `<p>Your RSO course and your templates are ready. Sign in with this email address to open them:</p>${button(url, "Open your purchase")}
      <p><b>Ancillary staff codes.</b> Give one code to each staff member. Each code unlocks the ancillary staff course for one person.</p><ol>${list}</ol>
      <p><b>How each person redeems a code:</b> go to <a href="${staffUrl}">${esc(staffUrl)}</a>, create an account with their own email address, and enter the code on that page.</p>`;
    whatText = `Your RSO course and your templates are ready. Sign in with this email address to open them: ${url}\n\nAncillary staff codes (one per person):\n${(o.codes || []).join("\n")}\n\nHow each person redeems a code: go to ${staffUrl}, create an account with their own email address, and enter the code.`;
  } else if (o.kind === "chp" || o.kind === "qbank") {
    what = `<p>Your access is active. Sign in with this email address to start studying:</p>${button(url, "Open the question bank")}`;
    whatText = `Your access is active. Sign in with this email address to start studying: ${url}`;
  } else if (o.kind === "seats") {
    const list = (o.codes || []).map((x) => `<li style="font-family:Consolas,monospace;font-size:16px;margin:4px 0">${esc(x)}</li>`).join("");
    what = `<p><b>Your seat codes.</b> Give one code to each person. Each code unlocks the course for one person.</p><ol>${list}</ol>
      <p><b>How each person redeems a code:</b> go to <a href="${url}">${esc(url)}</a>, create an account with their own email address, and enter the code on that page.</p>
      <p>You can see these codes and which ones have been used at any time: <a href="${url}?seats=1">${esc(url)}?seats=1</a></p>`;
    whatText = `Your seat codes (one per person):\n${(o.codes || []).join("\n")}\n\nHow each person redeems a code: go to ${url}, create an account with their own email address, and enter the code.\nSee your codes any time: ${url}?seats=1`;
  } else if (o.kind === "license") {
    what = `<p><b>Your facility code</b></p><p style="font-family:Consolas,monospace;font-size:22px;font-weight:700;letter-spacing:1px;margin:6px 0 14px">${esc((o.codes || [])[0])}</p>
      <p>Share this one code with everyone at ${esc(o.facility || "your facility")} who needs the training. Any number of staff can use it until the license ends.</p>
      <p><b>How staff redeem it:</b> go to <a href="${url}">${esc(url)}</a>, create an account with their own email address, and enter the code in "Have a seat or facility code?".</p>
      <p>Your roster shows who has started and finished, with certificate numbers for your training records: <a href="${url}?seats=1">${esc(url)}?seats=1</a></p>`;
    whatText = `Your facility code: ${(o.codes || [])[0]}\n\nShare it with everyone at ${o.facility || "your facility"} who needs the training. How staff redeem it: go to ${url}, create an account with their own email address, and enter the code.\nYour roster: ${url}?seats=1`;
  }

  const table = rows.map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#5C6B7A;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0;color:#0B2A4A;font-weight:600">${esc(v)}</td></tr>`).join("");
  const html = `<!doctype html><html><body style="margin:0;background:#F3F6F9;font-family:Arial,Helvetica,sans-serif;color:#263746">
  <div style="max-width:600px;margin:0 auto;padding:24px">
    <div style="background:#0B2A4A;color:#fff;padding:18px 24px;border-radius:10px 10px 0 0;border-bottom:4px solid #E5AC00"><b style="font-size:18px">Aegis Health Physics</b></div>
    <div style="background:#fff;padding:24px;border-radius:0 0 10px 10px;font-size:16px;line-height:1.5">
      <h1 style="font-size:22px;color:#0B2A4A;margin:0 0 12px">Thank you for your order</h1>
      <table style="border-collapse:collapse;margin:0 0 18px;font-size:15px">${table}</table>
      ${what}
      <p style="font-size:14px;color:#5C6B7A;margin-top:24px">Questions? Reply to this email or write to ${REPLY}. Refunds follow the policy at <a href="${SITE()}/education/#refunds">${SITE()}/education/#refunds</a>.</p>
    </div>
    <p style="font-size:12px;color:#5C6B7A;text-align:center;margin-top:12px">Aegis Health Physics · Knoxville, Tennessee · ${REPLY}</p>
  </div></body></html>`;
  const text = `Thank you for your order\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${whatText}\n\nQuestions? Reply to this email or write to ${REPLY}.\nAegis Health Physics, Knoxville, Tennessee`;
  return { subject: o.kind === "seats" || o.kind === "license" ? `Your Aegis order and ${o.kind === "license" ? "facility code" : "seat codes"}` : "Your Aegis Health Physics order", html, text };
}

function button(href, label) {
  return `<p style="margin:16px 0"><a href="${href}" style="display:inline-block;background:#E5AC00;color:#0B2A4A;font-weight:700;padding:12px 22px;border-radius:8px;text-decoration:none">${esc(label)}</a></p>`;
}

export async function sendOrderEmail(o) {
  try {
    if (!o.to) return;
    const key = process.env.RESEND_API_KEY;
    const m = buildOrderEmail(o);
    if (!key) { console.log(JSON.stringify({ event: "order_email_skipped", reason: "no RESEND_API_KEY", to: o.to, kind: o.kind })); return; }
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "content-type": "application/json", "Idempotency-Key": "order-" + o.sessionId },
      body: JSON.stringify({ from: FROM(), to: [o.to], reply_to: REPLY, subject: m.subject, html: m.html, text: m.text }),
    });
    if (!r.ok) console.error("order email failed", r.status, await r.text());
  } catch (e) {
    console.error("order email error", e);
  }
}

// Free or reviewer access given from the admin page. setUrl (one-time password link) is included only for a brand-new account.
export async function sendAccessEmail({ to, items, until, setUrl }) {
  try {
    const key = process.env.RESEND_API_KEY;
    if (!to || !key) { console.log(JSON.stringify({ event: "access_email_skipped", to, reason: key ? "no address" : "no RESEND_API_KEY" })); return false; }
    const list = items.map((i) => `<li style="margin:6px 0"><a href="${SITE()}${i.path}">${esc(i.name)}</a></li>`).join("");
    const first = SITE() + items[0].path;
    const start = setUrl
      ? `<p>An account has been created for you with this email address. Set your password to get started:</p>${button(setUrl, "Set your password")}<p style="font-size:14px;color:#5C6B7A">This link works once and expires after a short time. If it has expired, open any of the links above, choose "Forgot password" and enter this email address.</p>`
      : `<p>Sign in with this email address and your existing password.</p>${button(first, "Open " + (items.length > 1 ? "your first course" : "it now"))}`;
    const html = `<!doctype html><html><body style="margin:0;background:#F3F6F9;font-family:Arial,Helvetica,sans-serif;color:#263746">
  <div style="max-width:600px;margin:0 auto;padding:24px">
    <div style="background:#0B2A4A;color:#fff;padding:18px 24px;border-radius:10px 10px 0 0;border-bottom:4px solid #E5AC00"><b style="font-size:18px">Aegis Health Physics</b></div>
    <div style="background:#fff;padding:24px;border-radius:0 0 10px 10px;font-size:16px;line-height:1.5">
      <h1 style="font-size:22px;color:#0B2A4A;margin:0 0 12px">You've been given access</h1>
      <p>You can use the following until ${esc(day(until))}:</p><ul style="padding-left:20px">${list}</ul>
      ${start}
      <p style="font-size:14px;color:#5C6B7A;margin-top:24px">Questions? Reply to this email or write to ${REPLY}.</p>
    </div>
    <p style="font-size:12px;color:#5C6B7A;text-align:center;margin-top:12px">Aegis Health Physics · Knoxville, Tennessee · ${REPLY}</p>
  </div></body></html>`;
    const text = `You've been given access to Aegis Health Physics until ${day(until)}:\n${items.map((i) => `- ${i.name}: ${SITE()}${i.path}`).join("\n")}\n\n${setUrl ? `An account has been created for you with this email address. Set your password (link works once and expires after a short time): ${setUrl}\nIf it has expired, open any link above, choose "Forgot password" and enter this email address.` : "Sign in with this email address and your existing password."}\n\nQuestions? Reply to this email or write to ${REPLY}.\nAegis Health Physics, Knoxville, Tennessee`;
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "content-type": "application/json" },
      body: JSON.stringify({ from: FROM(), to: [to], reply_to: REPLY, subject: "Your Aegis Health Physics access", html, text }),
    });
    if (!r.ok) { console.error("access email failed", r.status, await r.text()); return false; }
    return true;
  } catch (e) { console.error("access email error", e); return false; }
}

// Copy of a course certificate, sent when a learner passes. Keeps the record after course access ends.
export async function sendCertificateEmail(o) {
  try {
    const key = process.env.RESEND_API_KEY;
    if (!o.to || !key) { console.log(JSON.stringify({ event: "certificate_email_skipped", to: o.to, reason: key ? "no address" : "no RESEND_API_KEY" })); return false; }
    const date = day(Date.now());
    const trainer = "Aegis Health Physics, Knoxville, Tennessee · (865) 314-3893 · " + REPLY;
    const rows = [["Name", o.name], ["Course", o.course + (o.version ? ", version " + o.version : "")], ["Completed", date], ["Final exam", `${o.score} of ${o.total}, passed`], ["Certificate ID", o.certId]];
    if (o.track) rows.splice(2, 0, ["Track", o.track]);
    const table = (r) => r.map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#5C6B7A;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;color:#0B2A4A;font-weight:600">${esc(v)}</td></tr>`).join("");
    let dotHtml = "", dotText = "";
    if (o.dot) {
      const rec = [["Employee", o.name], ["Employer", o.employer || ""], ["Hazmat function", o.fn || ""], ["Most recent training completed", date], ["Training materials", o.materials || o.course], ["Trainer", trainer], ["Tested", `Final exam ${o.score} of ${o.total}, passed`], ["Certificate ID", o.certId]];
      dotHtml = `<h2 style="font-size:17px;color:#0B2A4A;margin:22px 0 8px">Hazmat employee training record, 49 CFR 172.704(d)</h2><table style="border-collapse:collapse;font-size:14px">${table(rec)}</table>
      <p style="font-size:14px;margin:14px 0 4px">Employer certification: I certify that the hazmat employee named above has been trained and tested as required by 49 CFR 172.704.</p>
      <p style="font-size:14px;margin:18px 0 0;color:#5C6B7A">Name and title ______________________ &nbsp; Signature ______________________ &nbsp; Date __________</p>
      <p style="font-size:13px;color:#5C6B7A">Give this record to your employer to sign and keep. Recurrent training is required at least once every three years.</p>`;
      dotText = `\n\nHazmat employee training record, 49 CFR 172.704(d)\n${rec.map(([k, v]) => `${k}: ${v}`).join("\n")}\nEmployer certification: I certify that the hazmat employee named above has been trained and tested as required by 49 CFR 172.704.\nName and title / Signature / Date: ______________`;
    }
    const html = `<!doctype html><html><body style="margin:0;background:#F3F6F9;font-family:Arial,Helvetica,sans-serif;color:#263746">
  <div style="max-width:640px;margin:0 auto;padding:24px">
    <div style="background:#0B2A4A;color:#fff;padding:18px 24px;border-radius:10px 10px 0 0;border-bottom:4px solid #E5AC00"><b style="font-size:18px">Aegis Health Physics</b></div>
    <div style="background:#fff;padding:24px;border-radius:0 0 10px 10px;font-size:16px;line-height:1.5">
      <h1 style="font-size:22px;color:#0B2A4A;margin:0 0 6px">Certificate of Completion</h1>
      <p style="margin:0 0 14px">Congratulations on finishing the course. Keep this email for your training records; it stays valid after your course access ends.</p>
      <table style="border-collapse:collapse;font-size:15px">${table(rows)}</table>
      ${dotHtml}
      <p style="font-size:14px;color:#5C6B7A;margin-top:24px">Trainer: ${esc(trainer)}<br>To print the full certificate again while your access is open, return to <a href="${SITE()}${o.path}">${SITE()}${o.path}</a>.</p>
    </div>
    <p style="font-size:12px;color:#5C6B7A;text-align:center;margin-top:12px">Aegis Health Physics · Knoxville, Tennessee · ${REPLY}</p>
  </div></body></html>`;
    const text = `Certificate of Completion\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}${dotText}\n\nTrainer: ${trainer}\nKeep this email for your training records.`;
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "content-type": "application/json", "Idempotency-Key": "cert-" + o.certId },
      body: JSON.stringify({ from: FROM(), to: [o.to], reply_to: REPLY, subject: `Your certificate: ${o.course}`, html, text }),
    });
    if (!r.ok) { console.error("certificate email failed", r.status, await r.text()); return false; }
    return true;
  } catch (e) { console.error("certificate email error", e); return false; }
}

// Tells the owner a learner reported a problem with a question. Goes to REPORT_EMAIL, or the business inbox.
export async function sendReportEmail({ bank, key: bankKey, reportId, questionId, message, from, q }) {
  try {
    const key = process.env.RESEND_API_KEY;
    if (!key) { console.log(JSON.stringify({ event: "report_email_skipped", reason: "no RESEND_API_KEY", reportId })); return false; }
    const where = q ? `Exam ${q.exam}, question ${q.seq}` : questionId;
    const opts = q ? (q.o || []).map((t, i) => `${"ABCDE"[i]}. ${t}${i === q.a ? "  (keyed answer)" : ""}`) : [];
    const url = SITE() + "/admin/#reports";
    const html = `<!doctype html><html><body style="margin:0;background:#F3F6F9;font-family:Arial,Helvetica,sans-serif;color:#263746">
  <div style="max-width:600px;margin:0 auto;padding:24px">
    <div style="background:#0B2A4A;color:#fff;padding:18px 24px;border-radius:10px 10px 0 0;border-bottom:4px solid #E5AC00"><b style="font-size:18px">Aegis Health Physics</b></div>
    <div style="background:#fff;padding:24px;border-radius:0 0 10px 10px;font-size:16px;line-height:1.5">
      <h1 style="font-size:20px;color:#0B2A4A;margin:0 0 4px">Problem reported: ${esc(bank)}, ${esc(where)}</h1>
      <p style="margin:0 0 14px;color:#5C6B7A;font-size:14px">${esc(questionId)} · from ${esc(from)}</p>
      <p style="white-space:pre-line;background:#FCEBEA;border-radius:8px;padding:12px 14px;margin:0 0 16px">${esc(message)}</p>
      ${q ? `<p style="margin:0 0 8px;font-weight:600;white-space:pre-line">${esc(q.q)}</p><p style="margin:0;font-size:15px">${opts.map(esc).join("<br>")}</p>` : ""}
      ${button(url, "Open problem reports")}
      <p style="font-size:14px;color:#5C6B7A;margin:0">Replying to this email writes to the learner.</p>
    </div>
  </div></body></html>`;
    const text = `Problem reported: ${bank}, ${where} (${questionId})\nFrom: ${from}\n\n${message}\n\n${q ? q.q + "\n" + opts.join("\n") + "\n\n" : ""}Open problem reports: ${url}\nReplying to this email writes to the learner.`;
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "content-type": "application/json", "Idempotency-Key": `report-${bankKey}-${reportId}` },
      body: JSON.stringify({ from: FROM(), to: [process.env.REPORT_EMAIL || REPLY], reply_to: from || REPLY, subject: `Problem reported: ${bank}, ${where}`, html, text }),
    });
    if (!r.ok) { console.error("report email failed", r.status, await r.text()); return false; }
    return true;
  } catch (e) { console.error("report email error", e); return false; }
}
