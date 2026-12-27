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

  // Patient dose
  const D=window.DOSE;opt($("pdDrug"),D.DRUGS.map(x=>[x.id,x.name]),"f-fdg");opt($("pdU"),ACT,"mCi");
  const span=y=>y*365.25<1.5?"about a day":y*12<1?"about "+Math.round(y*365.25)+" days":y<2?"about "+fmt(y*12,2)+(fmt(y*12,2)==="1"?" month":" months"):"about "+fmt(y,2)+" years";
  bind("pdForm",()=>{
    const a=pos("pdA");if(isNaN(a))return need("pdOut","Enter an activity greater than zero.");
    const x=D.dose($("pdDrug").value,a*C.UNITS.activity.u[$("pdU").value]/1e6),r=x.drug,two=v=>+(v*(1+1e-9)).toPrecision(2),eff=two(x.eff),org=two(x.organ);
    out("pdOut",fmt(eff,2)+" mSv","effective dose, or "+fmt(eff*100,2)+" mrem","Highest organ dose: "+r.o.toLowerCase()+", "+fmt(org,2)+" mGy ("+fmt(org/10,2)+" rad)","Similar to "+span(x.years)+" of average US natural background","Source: "+r.src+", standard adult");
  });
  D.DRUGS.forEach(r=>{const tr=document.createElement("tr");[r.name,r.e,r.o,r.d,r.src].forEach((t,n)=>{const c=document.createElement(n?"td":"th");if(!n)c.scope="row";c.textContent=t;tr.append(c)});$("pdRows").append(tr)});

  // Units
  const G=C.UNITS;opt($("ucG"),Object.keys(G).map(k=>[k,G[k].label]),"activity");let g=null;
  bind("ucForm",()=>{
    const k=$("ucG").value;if(k!==g){opt($("ucU"),Object.keys(G[k].u),{activity:"mCi",equiv:"mrem",absorbed:"rad",exposure:"mR"}[k]);g=k}
    const v=nonneg("ucV"),u=$("ucU").value,o=$("ucOut");if(isNaN(v))return need("ucOut","Enter a number.");
    o.innerHTML="";const dl=document.createElement("dl");Object.keys(G[k].u).filter(x=>x!==u).forEach(x=>{const r=document.createElement("div"),a=document.createElement("dt"),b=document.createElement("dd");a.textContent=x;b.textContent=fmt(v*G[k].u[u]/G[k].u[x]);r.append(a,b);dl.append(r)});o.append(dl);
  });

  // Data table
  C.RATE.slice().sort(byName).forEach(k=>{const i=C.ISO[k],tr=document.createElement("tr");[k,i.t.toLocaleString("en-US",{maximumSignificantDigits:4})+" "+i.u,i.g,C.WITH[k]?fmt(C.gamma(k),3):"–",...i.pb].forEach((t,n)=>{const c=document.createElement(n?"td":"th");if(!n)c.scope="row";c.textContent=t;tr.append(c)});$("isoRows").append(tr)});
})();
