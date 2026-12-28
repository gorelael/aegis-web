(function(){
  const C=window.CALC,$=id=>document.getElementById(id);
  const opt=(sel,list,v)=>{sel.innerHTML="";list.forEach(x=>{const o=document.createElement("option");[o.value,o.textContent]=Array.isArray(x)?x:[x,x];sel.append(o)});if(v)sel.value=v};
  const fmt=(v,d=4)=>{if(!isFinite(v))return "–";if(v===0)return "0";const a=Math.abs(v);
    if(a<1e-4||a>=1e7){const [m,e]=v.toExponential(d-1).split("e");return (+m)+" × 10"+String(+e).replace(/./g,c=>"⁰¹²³⁴⁵⁶⁷⁸⁹"[c]||"⁻")}
    return (+v.toPrecision(d)).toLocaleString("en-US",{maximumFractionDigits:10})};
  const dur=s=>{const a=Math.abs(s);const [n,u]=a<120?[a,"seconds"]:a<7200?[a/60,"minutes"]:a<172800?[a/3600,"hours"]:a<2*31557600?[a/86400,"days"]:[a/31557600,"years"];return fmt(n,3)+" "+u};
  const pos=id=>{const e=$(id),v=e.value.trim()===""?NaN:+e.value,ok=isFinite(v)&&v>0;e.setAttribute("aria-invalid",ok?"false":"true");return ok?v:NaN};
  const nonneg=id=>{const e=$(id),v=e.value.trim()===""?NaN:+e.value,ok=isFinite(v)&&v>=0;e.setAttribute("aria-invalid",ok?"false":"true");return ok?v:NaN};
  const out=(id,big,...lines)=>{const o=$(id);o.innerHTML="";const b=document.createElement("p");b.className="big";b.textContent=big;o.append(b);lines.filter(Boolean).forEach(t=>{const p=document.createElement("p");p.textContent=t;o.append(p)})};
  const need=(id,t)=>{const o=$(id);o.innerHTML="";const p=document.createElement("p");p.className="need";p.textContent=t||"Enter a number greater than zero in each box.";o.append(p)};
  const show=(id,on)=>{$(id).hidden=!on};
  const bind=(form,fn)=>{const f=$(form);f.addEventListener("input",fn);f.addEventListener("change",fn);f.addEventListener("submit",e=>e.preventDefault());fn()};

  // Isotope lists: medical first, then other common ones; "find" opens a search box over every isotope.
  const byName=(a,b)=>a.localeCompare(b,undefined,{numeric:true});
  const label=n=>n+" ("+C.ISO[n].t.toLocaleString("en-US",{maximumSignificantDigits:4})+" "+C.ISO[n].u+")";
  const plus=n=>n+(C.WITH[n]?" + decay products":"");
  function isoList(sel,list,txt,v,last){sel.innerHTML="";
    const group=(t,l)=>{const g=document.createElement("optgroup");g.label=t;l.forEach(n=>{const o=document.createElement("option");o.value=n;o.textContent=txt(n);g.append(o)});sel.append(g)};
    if(last){const o=document.createElement("option");[o.value,o.textContent]=last;sel.append(o)}
    group("Medical",list.filter(n=>C.MED.includes(n)).sort(byName));group("Other common isotopes",list.filter(n=>!C.MED.includes(n)).sort(byName));sel.value=v}
  const decayList=[...new Set([...C.MED,...C.MORE,...C.RATE])];
  const all=Object.keys(C.ISO).filter(n=>C.ISO[n].t).sort(byName);
  const dl=$("isoAll");all.forEach(n=>{const o=document.createElement("option");o.value=n;dl.append(o)});
  document.querySelectorAll(".isoCount").forEach(e=>e.textContent=all.length.toLocaleString("en-US"));
  // The isotope chosen in a decay tool, or null if the search box holds no known isotope
  function chosen(sel,row,box,out){const f=$(sel).value==="find";show(row,f);if(!f)return $(sel).value;
    const k=C.find($(box).value);$(box).setAttribute("aria-invalid",k||!$(box).value?"false":"true");if(!k)need(out,$(box).value.trim()?"That isotope isn't in the list. Try a form like Lu-177.":"Type an isotope, such as Lu-177.");return k}
  const ACT=["mCi","µCi","Ci","MBq","GBq","kBq","Bq"],RATE=["mR/h","mrem/h","µSv/h","mSv/h","R/h"],LEN=["cm","m","in","ft"];

  // Decay correction
  isoList($("dcIso"),decayList,label,"Tc-99m",["find","Find any isotope…"]);opt($("dcU"),ACT,"mCi");
  const p2=n=>String(n).padStart(2,"0"),n=new Date(),day=n.getFullYear()+"-"+p2(n.getMonth()+1)+"-"+p2(n.getDate());
  $("dcT0").value=day+"T07:00";$("dcT1").value=day+"T09:30";
  bind("dcForm",()=>{
    const iso=chosen("dcIso","dcFindRow","dcFind","dcOut");const want=$("dcMode").value==="back";
    $("dcALab").textContent=want?"Activity needed at the second time":"Activity at the first time";
    $("dcT0Lab").textContent=want?"First time (when you draw it up)":"First time (calibration or assay)";
    $("dcT1Lab").textContent=want?"Second time (when you give it)":"Second time (when you want the activity)";
    if(!iso)return;const a=pos("dcA"),t0=new Date($("dcT0").value),t1=new Date($("dcT1").value),dt=(t1-t0)/1000;
    if(isNaN(a)||isNaN(dt))return need("dcOut","Enter an activity and both times.");
    if(want&&dt<0)return need("dcOut","The second time is before the first time. Check the dates.");
    const th=C.halfLifeSec(iso),f=C.decay(1,dt,th),u=$("dcU").value,r=want?a/f:a*f;
    if(!isFinite(r)||r===0)return need("dcOut","Those times are too many half-lives apart to give a useful answer. Check the dates.");
    out("dcOut",fmt(r)+" "+u,want?iso+" needed at the first time":iso+" at the second time",
      "Time between: "+dur(dt)+(dt<0?", counting back to before calibration":"")+" ("+fmt(Math.abs(dt)/th,3)+" half-lives)","Decay factor: "+fmt(f));
  });

  // Half-life
  isoList($("hlIso"),decayList,label,"I-131",["find","Find any isotope…"]);{const o=document.createElement("option");o.value="custom";o.textContent="Enter my own half-life";$("hlIso").prepend(o)};opt($("hlAU"),ACT,"mCi");
  opt($("hlTU"),[["min","minutes"],["h","hours"],["d","days"],["y","years"]],"d");opt($("hlCU"),[["s","seconds"],["min","minutes"],["h","hours"],["d","days"],["y","years"]],"d");
  bind("hlForm",()=>{
    const cu=$("hlIso").value==="custom",back=$("hlMode").value==="time";show("hlCustom",cu);show("hlTRow",!back);show("hlBRow",back);
    const iso=cu?null:chosen("hlIso","hlFindRow","hlFind","hlOut");if(cu)show("hlFindRow",false);else if(!iso)return;
    const u=$("hlAU").value;$("hlBU").textContent=u;
    const th=cu?pos("hlC")*C.TIME[$("hlCU").value]:C.halfLifeSec(iso),a=pos("hlA");
    if(back){const b=pos("hlB");if(isNaN(th+a+b))return need("hlOut");
      if(b>=a)return need("hlOut","The target needs to be lower than the starting activity.");
      const t=C.timeTo(a,b,th);return out("hlOut",dur(t),"to go from "+fmt(a)+" to "+fmt(b)+" "+u,"That is "+fmt(t/th,3)+" half-lives.")}
    const t=nonneg("hlT")*C.TIME[$("hlTU").value];if(isNaN(th+a+t))return need("hlOut");
    const r=C.decay(a,t,th);out("hlOut",fmt(r)+" "+u,"remaining, "+fmt(100*r/a,3)+"% of the start",fmt(t/th,3)+" half-lives have passed. Ten half-lives is "+dur(10*th)+"."+(iso?" "+iso+" half-life: "+C.ISO[iso].t.toLocaleString("en-US",{maximumSignificantDigits:4})+" "+C.ISO[iso].u+".":""));
  });

  // Dose rate
  isoList($("drIso"),C.RATE,plus,"F-18");opt($("drU"),ACT,"mCi");opt($("drDU"),LEN,"m");
  bind("drForm",()=>{
    const a=pos("drA"),d=pos("drD");if(isNaN(a+d))return need("drOut");
    const k=$("drIso").value,mci=a*C.UNITS.activity.u[$("drU").value]/3.7e7,r=C.exposureRate(k,mci,d*C.LEN[$("drDU").value]);
    out("drOut",fmt(r,3)+" mR/h","About "+fmt(r,3)+" mrem/h or "+fmt(r*10,3)+" µSv/h, taking 1 R as 1 rem","Gamma constant for "+k+": "+fmt(C.gamma(k),3)+" R·cm²/mCi·h",C.WITH[k]&&"Includes "+Object.keys(C.WITH[k]).join(", ")+" in equilibrium. Freshly purified "+k+" reads lower until they grow in.");
  });

  // Inverse square
  opt($("isU"),RATE,"mR/h");opt($("isD1U"),LEN,"cm");opt($("isD2U"),LEN,"m");
  bind("isForm",()=>{
    const back=$("isMode").value==="dist",u=$("isU").value;show("isD2Row",!back);show("isR2Row",back);$("isR2U").textContent=u;
    const r=pos("isR"),d1=pos("isD1")*C.LEN[$("isD1U").value];
    if(back){const t=pos("isR2");if(isNaN(r+d1+t))return need("isOut");const d=C.distFor(r,d1,t);
      return out("isOut",fmt(d/100,3)+" m",fmt(d/30.48,3)+" ft, or "+fmt(d,3)+" cm, from the source")}
    const d2=pos("isD2")*C.LEN[$("isD2U").value];if(isNaN(r+d1+d2))return need("isOut");
    const x=C.rateAt(r,d1,d2);out("isOut",fmt(x,3)+" "+u,fmt(100*x/r,3)+"% of the measured rate");
  });

  // Shielding
  isoList($("shIso"),C.RATE,plus,"Tc-99m",["custom","Enter my own half-value layer"]);opt($("shU"),RATE,"mR/h");
  opt($("shXU"),["mm","cm","in"],"mm");opt($("shHU"),["mm","cm","in"],"mm");
  const cap=s=>s[0].toUpperCase()+s.slice(1);let last=null;
  bind("shForm",()=>{
    const k=$("shIso").value,cu=k==="custom",back=$("shMode").value==="thick",u=$("shU").value;
    if(!cu&&k!==last){const keep=$("shMat").value,m=C.materials(k);opt($("shMat"),m.map(x=>[x,cap(x)]),m.includes(keep)?keep:"lead")}
    last=k;show("shMatRow",!cu);show("shHRow",cu);show("shXRow",!back);show("shTRow",back);$("shTU").textContent=u;
    const mat=$("shMat").value,r=pos("shR"),hv=cu?pos("shH")*C.LEN[$("shHU").value]:0;
    const len=c=>c<1?fmt(c*10,3)+" mm":fmt(c,3)+" cm",name=cu?"shield":mat;
    if(back){const t=pos("shT");if(isNaN(r+t+hv))return need("shOut");
      if(t>=r)return need("shOut","The target needs to be lower than the unshielded rate.");
      const x=cu?hv*Math.log2(r/t):C.thickness(k,mat,t/r);
      if(x===null)return need("shOut","That is more than a 1,000-fold reduction, which is past the published data. Have a qualified expert work this one out.");
      return out("shOut",len(x)+" of "+name,"to go from "+fmt(r)+" to "+fmt(t)+" "+u,"That is "+fmt(x/2.54,3)+" inches.")}
    const x=nonneg("shX")*C.LEN[$("shXU").value];if(isNaN(r+x+hv))return need("shOut");
    const T=cu?Math.pow(2,-x/hv):C.transmission(k,mat,x);
    if(T===null)return need("shOut","That is thicker than the published data covers (0.1% transmission). The rate behind it would be below "+fmt(r/1000,3)+" "+u+".");
    out("shOut",fmt(r*T,3)+" "+u,"behind the shield. "+fmt(100*T,3)+"% gets through.");
  });

  // Units
  // Patient release
  isoList($("prIso"),Object.keys(C.DRAFT).sort(byName),label,"Lu-177");opt($("prU"),["mCi","µCi","MBq","GBq"],"mCi");
  bind("prForm",()=>{
    const k=$("prIso").value,io=k==="I-131",model=io?$("prModel").value:"basic";show("prModelRow",io);show("prTRow",model==="basic");
    const a=pos("prA"),n=pos("prN"),e=$("prT"),blank=!e.value.trim(),Tp=C.halfLifeSec(k)/86400,te=blank||model!=="basic"?0:+e.value;
    const bad=te!==0&&!(te>0&&te<=Tp*1.0001)||(!blank&&model==="basic"&&!(te>0)),whole=Number.isInteger(n);
    e.setAttribute("aria-invalid",bad);if(!isNaN(n))$("prN").setAttribute("aria-invalid",!whole);
    const tb=$("prRows");tb.innerHTML="";
    if(bad)return need("prOut","Effective half-life has to be more than zero and no longer than the physical half-life, "+fmt(Tp,3)+" days.");
    if(isNaN(a+n)||!whole)return need("prOut","Enter an activity, and a whole number of doses.");
    const r=C.release(k,a*C.UNITS.activity.u[$("prU").value]/3.7e7,n,model,te),rem=v=>v<1?fmt(v*1e3,3)+" mrem":fmt(v,3)+" rem";
    const big=r.now>.5?"Over the limit by this estimate":r.now>.1?"Can meet the rule, with instructions":"Meets the rule by this estimate";
    out("prOut",big,"Current rule: about "+rem(r.now)+" ("+fmt(r.now*10,3)+" mSv) to someone else, from one dose.",r.now>.5?"Release needs a patient-specific calculation or a measured dose rate that meets the rule.":r.now>.1?"Above 100 mrem, the rule requires instructions on limiting dose to others.":"At or below 100 mrem, this estimate doesn't trigger the instruction requirement.");
    [["Current rule, other people",r.now,"500 mrem",r.now>.5?"Over the limit":r.now>.1?"Can meet it, with instructions":"Meets it"],
     ["Proposed, other people",r.other,"500 mrem",r.other>.5?"Over the limit":r.other>.1?"Can meet it, with instructions":"Meets it"],
     ["Proposed, caregiver",r.care,"5 rem",r.care>5?"Over the limit":r.care>.5?"Can meet it, with consent and instructions":r.care>.1?"Can meet it, with instructions":"Meets it"]
    ].forEach(x=>{const tr=document.createElement("tr");[x[0],rem(x[1]),x[2],x[3]].forEach((t,j)=>{const c=document.createElement(j?"td":"th");if(!j)c.scope="row";c.textContent=t;tr.append(c)});tb.append(tr)});
  });
  const G=C.UNITS;opt($("ucG"),Object.keys(G).map(k=>[k,G[k].label]),"activity");let g=null;
  const TEACH={
    activity:"Activity counts decays, not dose. One curie is 37 billion decays per second, and one becquerel is just one. A handy anchor: 1 mCi is 37 MBq.",
    equiv:"Dose equivalent weighs absorbed dose by how harmful the radiation is, so it describes risk to people. Anchor: 100 mrem is 1 mSv, the yearly public limit.",
    equivRate:"A rate only becomes a dose once you add time. Two mrem an hour for half an hour is 1 mrem. Anchor: 1 mrem/h is 10 µSv/h.",
    absorbed:"Absorbed dose is energy left in each kilogram of material. One gray is one joule per kilogram, and equals 100 rad.",
    absorbedRate:"Absorbed dose rate is energy deposited per kilogram, over time. Fluoroscopy and radiation therapy output are given this way.",
    exposure:"Exposure measures the charge that photons free in air, so it applies only to x-rays and gammas in air. In tissue, 1 R of gammas is often rounded to 1 rad and 1 rem.",
    exposureRate:"Most survey meters with an ion chamber read exposure rate. Watch the time unit: 1 R/min is 60 R/h.",
    surface:"Wipe tests are usually reported for 100 cm² of surface. Convert counts to dpm first by dividing net counts per minute by the counter's efficiency.",
    volume:"Air and water limits in 10 CFR 20 Appendix B are in µCi/mL. Radon is usually given in pCi/L or Bq/m³. Anchor: 4 pCi/L is 148 Bq/m³.",
    specific:"Activity per mass is how soil, waste and food results are reported. A pure isotope has a fixed specific activity, and shorter half-lives make it higher.",
    energy:"One electronvolt is the energy an electron gains crossing 1 volt. It is tiny in joules, so photon energies are given in keV or MeV.",
    length:"Distance is squared in dose rate math, so a small unit slip becomes a big error. Mixing up feet and meters changes the answer by nearly 11 times.",
    area:"Area scales with the square of length, so 1 m² is 10,000 cm², not 100.",
    space:"One milliliter is one cubic centimeter. Use volume with concentration to find total activity.",
    mass:"Absorbed dose is per kilogram, so mass matters: the same energy in a smaller organ gives a higher dose.",
    flow:"Air flow and room volume together tell you how fast a release clears. Air changes per hour is flow divided by room volume.",
    pressure:"Vented ion chambers read low when air is thin. Correct the reading for temperature and pressure.",
    temperature:"Vented ion chamber corrections need absolute temperature, so convert to kelvin first.",
    time:"Match your time unit to the half-life before you do decay math. Mixing hours and days is a classic exam mistake."
  };
  const convert=()=>{
    const k=$("ucG").value,U=Object.keys(G[k].u);if(k!==g){opt($("ucU"),U,G[k].to[0]);opt($("ucT"),U,G[k].to[1]);$("ucTeach").textContent=TEACH[k];g=k}
    const e=$("ucV"),v=k==="temperature"?(e.value.trim()===""?NaN:+e.value):nonneg("ucV"),u=$("ucU").value,t=$("ucT").value,o=$("ucOut");
    if(k==="temperature"){const low=C.convert(k,v,u,"K")<-1e-9;e.setAttribute("aria-invalid",isNaN(v)||low);if(low)return need("ucOut","That is below absolute zero.")}
    if(isNaN(v))return need("ucOut","Enter a number.");
    const f=x=>k==="temperature"?(+C.convert(k,v,u,x).toFixed(2)).toLocaleString("en-US"):fmt(C.convert(k,v,u,x),5);
    out("ucOut",f(t)+" "+t,"from "+v.toLocaleString("en-US",{maximumFractionDigits:10})+" "+u);
    const dl=document.createElement("dl");U.filter(x=>x!==u&&x!==t).forEach(x=>{const r=document.createElement("div"),a=document.createElement("dt"),b=document.createElement("dd");a.textContent=x;b.textContent=f(x);r.append(a,b);dl.append(r)});o.append(dl);
  };
  bind("ucForm",convert);
  $("ucSwap").addEventListener("click",()=>{const a=$("ucU").value;$("ucU").value=$("ucT").value;$("ucT").value=a;convert()});

  // Data table
  C.RATE.slice().sort(byName).forEach(k=>{const i=C.ISO[k],tr=document.createElement("tr");[k,i.t.toLocaleString("en-US",{maximumSignificantDigits:4})+" "+i.u,i.g,C.WITH[k]?fmt(C.gamma(k),3):"–",...i.pb].forEach((t,n)=>{const c=document.createElement(n?"td":"th");if(!n)c.scope="row";c.textContent=t;tr.append(c)});$("isoRows").append(tr)});
})();
