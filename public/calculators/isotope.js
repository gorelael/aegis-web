(function(){
  const C=window.CALC,W=window.WORK,k=document.body.dataset.iso,$=id=>document.getElementById(id);
  const T={minutes:"min",hours:"h",days:"d",years:"y"};
  const fmt=(v,d=4)=>{if(v===0)return "0";const a=Math.abs(v);if(a<1e-4||a>=1e7){const [m,e]=v.toExponential(d-1).split("e");return (+m)+" × 10"+String(+e).replace(/./g,c=>"⁰¹²³⁴⁵⁶⁷⁸⁹"[c]||"⁻")}return (+v.toPrecision(d)).toLocaleString("en-US",{maximumFractionDigits:10})};
  const num=(id,zero)=>{const e=$(id),v=e.value.trim()===""?NaN:+e.value,ok=isFinite(v)&&(zero?v>=0:v>0);e.setAttribute("aria-invalid",ok?"false":"true");return ok?v:NaN};
  const out=(id,big,...l)=>{const o=$(id);o.innerHTML="";[[big,"big"],...l.map(x=>[x])].forEach(([t,c])=>{const p=document.createElement("p");if(c)p.className=c;p.append(AegisMath.inline(t));o.append(p)})};
  const need=(id,t)=>{const o=$(id);o.innerHTML="";const p=document.createElement("p");p.className="need";p.textContent=t||"Enter a number in each box.";o.append(p);W.show(id,null)};
  const bind=(f,fn)=>{f=$(f);if(!f)return;f.addEventListener("input",fn);f.addEventListener("change",fn);f.addEventListener("submit",e=>e.preventDefault());fn()};
  bind("dForm",()=>{const a=num("dA"),t=num("dT",true)*C.TIME[T[$("dTU").value]],h=C.halfLifeSec(k);if(isNaN(a+t))return need("dOut");
    const r=C.decay(a,t,h);out("dOut",fmt(r)+" "+$("dU").value,"of "+k+" left, "+fmt(100*r/a,3)+"% of the start",fmt(t/h,3)+" half-lives");W.show("dOut",W.after(a,$("dU").value,t,h,C.ISO[k].u,r))});
  bind("rForm",()=>{const a=num("rA"),d=num("rD"),x=num("rX",true);if(isNaN(a+d+x))return need("rOut");
    const r=C.exposureRate(k,a*C.UNITS.activity.u[$("rU").value]/3.7e7,d*C.LEN[$("rDU").value]),t=C.transmission(k,"lead",x*C.LEN[$("rXU").value]);
    if(t===null)return need("rOut","That is thicker than the published data covers. The rate behind it would be below "+fmt(r/1000,3)+" mR/h.");
    out("rOut",fmt(r*t,3)+" mR/h","About "+fmt(r*t*10,3)+" µSv/h, taking 1 R as 1 rem",x>0?"Unshielded: "+fmt(r,3)+" mR/h. "+fmt(100*t,3)+"% gets through.":"Unshielded");
    W.show("rOut",W.point(C.gamma(k),a*C.UNITS.activity.u[$("rU").value]/3.7e7,d*C.LEN[$("rDU").value],r*t,0,x>0?t:0))});
})();
