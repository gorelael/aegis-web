// Builds public/chp/sample/index.html from the real study app (public/app/index.html),
// so the free sample always looks and works exactly like the paid bank.
// Run after any change to the app:  node scripts/build-sample.mjs
// Questions and concept notes for the sample live in data/chp-sample.json.
import { readFileSync, writeFileSync } from "node:fs";

const app = readFileSync("public/app/index.html", "utf8");
const data = JSON.parse(readFileSync("data/chp-sample.json", "utf8"));

// A small browser-only stand-in for the database: answers and flags stay in this browser.
const demo = `<script>
(function(){
const D=${JSON.stringify(data).replace(/</g, "\\u003c")};
const KEY="chpSampleStore";
let S={attempts:[],flags:[]};try{S=Object.assign(S,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const tables={questions:()=>D.questions,topic_notes:()=>D.notes,attempts:()=>S.attempts,flags:()=>S.flags.map(id=>({question_id:id})),subscriptions:()=>[]};
function from(t){
  let filt=[],cols=null,rng=null,op="select",single=false;
  const run=()=>{
    if(op==="delete"){if(t==="flags"){const keep=[];S.flags.forEach(id=>{if(!filt.every(f=>f({question_id:id})))keep.push(id)});S.flags=keep;save()}return {data:null,error:null}}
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
      if(t==="attempts"){rows.forEach(r=>S.attempts.push(Object.assign({created_at:new Date().toISOString()},r)));save()}
      if(t==="flags"){rows.forEach(r=>{if(!S.flags.includes(r.question_id))S.flags.push(r.question_id)});save()}
      return Promise.resolve({data:null,error:null})},
    then(res,rej){return Promise.resolve(run()).then(res,rej)}};
  return q}
window.AEGIS_DEMO={client:{from,rpc:()=>Promise.resolve({data:false,error:null}),auth:{signOut(){}}}};
})();
</script>`;

let out = app
  .replace(/<title>[^<]*<\/title>/, "<title>Free ABHP CHP Part I Exam Prep sample: 10 questions | Aegis Health Physics</title>")
  .replace('<meta name="robots" content="noindex">',
    '<meta name="description" content="Try 10 free ABHP CHP Part I practice questions in the same study app as the full bank: filters, flashcards with worked solutions, timed exams, concept notes and progress tracking.">')
  .replace('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>', demo)
  .replace(' aria-current="page">Education', '>Education');
if (out === app || !out.includes("window.AEGIS_DEMO=")) throw new Error("Sample build failed: app page layout changed.");
out = out.replace("<!doctype html>", "<!doctype html>\n<!-- Built by scripts/build-sample.mjs from public/app/index.html. Do not edit by hand. -->");
writeFileSync("public/chp/sample/index.html", out);
console.log("Built public/chp/sample/index.html with", data.questions.length, "questions and", data.notes.length, "concept notes.");
