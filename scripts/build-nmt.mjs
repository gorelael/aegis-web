// Builds the nuclear medicine technologist (NMT) study app and its free sample from the CHP study app
// (public/app/index.html), so both banks always share one set of code and look identical.
//   public/nmt/app/index.html     the paid NMT question bank (ARRT(N) and NMTCB CNMT prep)
//   public/nmt/sample/index.html  10 free questions from data/nmt-sample.json, answers kept in the browser
// Run after any change to the app:  node scripts/build-nmt.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const app = readFileSync("public/app/index.html", "utf8");
const data = JSON.parse(readFileSync("data/nmt-sample.json", "utf8"));

const BANK = {
  key: "nmt", name: "Nuclear Medicine Technologist", app: "/nmt/app/", page: "/nmt/", sample: "/nmt/sample/",
  T: { questions: "nm_questions", attempts: "nm_attempts", flags: "nm_flags", reports: "nm_question_reports", notes: "nm_topic_notes" },
  rpc: "has_nmt_access", untilRpc: "nmt_access_until", checkout: { course: "nmt-bank" },
  examWord: "Practice exam", examFilter: "Practice exam",
  blueprint: "the ARRT 2027 content weights", subWord: "topic area", search: "e.g. HIDA, dose calibrator, PSMA",
  examN: 200, perQ: 0.9,
  timedNote: "The ARRT exam allows 3.5 hours for 230 questions, about 0.9 minutes each.",
  sampleNote: "Free sample: 10 of the 1,171 questions. Your answers stay in this browser.",
  buy: "Get the full bank, $150",
  pitch: `<h1>Unlock the full nuclear medicine bank</h1><p>1,171 original questions in 5 full-length practice exams, built on the 2027 ARRT nuclear medicine content specifications with added depth for the NMTCB CNMT. Each question explains why every option is right or wrong, with references.</p><p style="font-size:22px;margin:16px 0"><b>$150</b> · one payment, 6 months of access</p>`,
  domains: { "1": "Patient Care", "2": "Safety", "3": "Image Production", "4": "Procedures" },
  subs: {
    "1.1": "Ethics, law and professional practice", "1.2": "Patient communication, preparation and history",
    "1.3": "Patient assessment, monitoring and assistance", "1.4": "Medical emergencies", "1.5": "Infection control",
    "1.6": "Pharmacology and interventional drugs", "2.1": "Radiation physics", "2.2": "Radiation biology",
    "2.3": "Radiation protection and regulations", "2.4": "Radioactive materials handling",
    "3.1": "Survey meters, dose calibrators and probes", "3.2": "Gamma camera and SPECT", "3.3": "PET and PET/CT",
    "3.4": "Data processing and informatics", "4.1": "Radionuclides and radiopharmaceuticals", "4.2": "Cardiac",
    "4.3": "Endocrine and oncology", "4.4": "Gastrointestinal and genitourinary", "4.5": "Other imaging",
  },
  // ARRT 2027 scored items: Patient Care 26, Safety 27, Image Production 30, Procedures 117 (of 200)
  weight: { "1": 13, "2": 13.5, "3": 15, "4": 58.5 },
};
const bankTag = `<script>window.AEGIS_BANK=${JSON.stringify(BANK).replace(/</g, "\\u003c")};</script>\n`;

function base(page) {
  let out = page
    .replace('<a href="/app/">Study app</a>', '<a href="/nmt/app/">Study app</a>')
    .replace("Independent practice questions. Not affiliated with or endorsed by the American Board of Health Physics.",
      "Independent practice questions. Not affiliated with or endorsed by the ARRT or the NMTCB.");
  const i = out.indexOf("<script>\nconst VIZ={};");
  if (i < 0) throw new Error("NMT build failed: app page layout changed.");
  return out.slice(0, i) + bankTag + out.slice(i);
}

// Paid app
let paid = base(app).replace(/<title>[^<]*<\/title>/, "<title>Nuclear Medicine Technologist Study App | Aegis Health Physics</title>");
if (!paid.includes("window.AEGIS_BANK=")) throw new Error("NMT build failed.");
paid = paid.replace("<!doctype html>", "<!doctype html>\n<!-- Built by scripts/build-nmt.mjs from public/app/index.html. Do not edit by hand. -->");
mkdirSync("public/nmt/app", { recursive: true });
writeFileSync("public/nmt/app/index.html", paid);

// Free sample: a small browser-only stand-in for the database (same as the CHP sample, with NMT table names).
const T = BANK.T;
const demo = `<script>
(function(){
const D=${JSON.stringify(data).replace(/</g, "\\u003c")};
const KEY="nmtSampleStore";
let S={attempts:[],flags:[]};try{S=Object.assign(S,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const tables={${T.questions}:()=>D.questions,${T.notes}:()=>D.notes,${T.attempts}:()=>S.attempts,${T.flags}:()=>S.flags.map(id=>({question_id:id}))};
function from(t){
  let filt=[],cols=null,rng=null,op="select",single=false;
  const run=()=>{
    if(op==="delete"){if(t==="${T.flags}"){const keep=[];S.flags.forEach(id=>{if(!filt.every(f=>f({question_id:id})))keep.push(id)});S.flags=keep;save()}return {data:null,error:null}}
    let rows=(tables[t]?tables[t]():[]).filter(r=>filt.every(f=>f(r)));
    if(rng)rows=rows.slice(rng[0],rng[1]+1);
    if(cols)rows=rows.map(r=>{const o={};cols.forEach(c=>o[c]=r[c]);return o});
    return {data:single?(rows[0]||null):rows,error:null}};
  const q={
    select(c){if(c&&c!=="*")cols=c.split(",").map(x=>x.trim());return q},
    order(){return q},range(a,b){rng=[a,b];return q},
    in(k,v){filt.push(r=>v.includes(r[k]));return q},eq(k,v){filt.push(r=>r[k]==v);return q},
    maybeSingle(){single=true;return q},
    delete(){op="delete";return q},
    insert(row){const rows=Array.isArray(row)?row:[row];
      if(t==="${T.attempts}"){rows.forEach(r=>S.attempts.push(Object.assign({created_at:new Date().toISOString()},r)));save()}
      if(t==="${T.flags}"){rows.forEach(r=>{if(!S.flags.includes(r.question_id))S.flags.push(r.question_id)});save()}
      return Promise.resolve({data:null,error:null})},
    then(res,rej){return Promise.resolve(run()).then(res,rej)}};
  return q}
window.AEGIS_DEMO={client:{from,rpc:()=>Promise.resolve({data:false,error:null}),auth:{signOut(){}}}};
})();
</script>`;
let sample = base(app)
  .replace(/<title>[^<]*<\/title>/, "<title>Free nuclear medicine technologist sample: 10 questions | Aegis Health Physics</title>")
  .replace('<meta name="robots" content="noindex">',
    '<meta name="description" content="Try 10 free nuclear medicine technologist (ARRT(N) and NMTCB CNMT) practice questions in the same study app as the full 1,171-question bank: filters, flashcards with explanations, timed exams and progress tracking.">')
  .replace('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>', demo)
  .replace(' aria-current="page">Education', ">Education");
if (!sample.includes("window.AEGIS_DEMO=")) throw new Error("NMT sample build failed: app page layout changed.");
sample = sample.replace("<!doctype html>", "<!doctype html>\n<!-- Built by scripts/build-nmt.mjs from public/app/index.html. Do not edit by hand. -->");
mkdirSync("public/nmt/sample", { recursive: true });
writeFileSync("public/nmt/sample/index.html", sample);
console.log("Built public/nmt/app/ and public/nmt/sample/ with", data.questions.length, "sample questions.");
