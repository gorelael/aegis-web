/* Worked math for the calculators: the equation, then the same equation with the visitor's own numbers. */
(function(){
  const C=window.CALC,U={s:"s",min:"min",h:"h",d:"d",y:"y"};
  const sup={"⁰":0,"¹":1,"²":2,"³":3,"⁴":4,"⁵":5,"⁶":6,"⁷":7,"⁸":8,"⁹":9,"⁻":"-"};
  const plain=(v,d)=>{if(v===0)return "0";const a=Math.abs(v);if(a<1e-4||a>=1e7){const [m,e]=v.toExponential(d-1).split("e");return (+m)+"\\times 10^{"+(+e)+"}"}return (+v.toPrecision(d)).toLocaleString("en-US",{maximumFractionDigits:10}).replace(/,/g,"{,}")};
  const N=(v,d=4)=>plain(v,d);
  const un=u=>"\\,\\text{"+u.replace(/[⁰¹²³⁴-⁹⁻]+/g,m=>"}^{"+[...m].map(c=>sup[c]).join("")+"}\\text{")+"}";
  const q=(v,u,d)=>N(v,d)+un(u);
  const tidy=t=>t.replace(/\\text\{\}/g,"");
  const span=(sec,u)=>q(sec/C.TIME[u],U[u]);
  // steps: [left side, right side 1, right side 2, ...]
  function show(res,steps){const box=document.getElementById(res).closest(".box");let w=box.querySelector(".work");
    if(!w){w=document.createElement("div");w.className="work";box.append(w)}
    w.replaceChildren();w.hidden=!steps||!window.katex;if(w.hidden)return;
    const h=document.createElement("h3");h.textContent="The math";const m=document.createElement("div");w.append(h,m);
    try{katex.render(tidy("\\begin{aligned}"+steps[0]+steps.slice(1).map((x,i)=>(i?"\\\\[8pt]":"")+"&="+x).join("")+"\\end{aligned}"),m,{displayMode:true,strict:"ignore",throwOnError:true})}catch(e){w.hidden=true}}
  const T="T_{1/2}";
  const W={show,
    after:(a,u,t,th,tu,r)=>["A","A_0\\times 0.5^{\\,t/"+T+"}",q(a,u)+"\\times 0.5^{\\,"+span(t,tu)+"\\,/\\,"+span(th,tu)+"}",q(r,u)],
    before:(a,u,t,th,tu,r)=>["A_0","\\frac{A}{0.5^{\\,t/"+T+"}}","\\frac{"+q(a,u)+"}{0.5^{\\,"+span(t,tu)+"\\,/\\,"+span(th,tu)+"}}",q(r,u)],
    time:(a,b,u,t,th,tu)=>["t",T+"\\times\\log_2\\!\\left(\\frac{A_0}{A}\\right)",span(th,tu)+"\\times\\log_2\\!\\left(\\frac{"+q(a,u)+"}{"+q(b,u)+"}\\right)",span(t,tu)],
    half:(a,b,u,t,th,tu)=>[T,"\\frac{t}{\\log_2(A_0/A)}","\\frac{"+span(t,tu)+"}{\\log_2("+N(a)+"/"+N(b)+")}",span(th,tu)],
    // distances in cm; the gamma constant is in R·cm²/(mCi·h)
    point:(g,mci,d,r,_,t)=>["\\dot{X}","\\frac{\\Gamma A}{d^{2}}"+(t?"\\times T":""),"\\frac{"+N(g,3)+"\\times "+N(mci)+"}{"+N(d)+"^{2}}\\times 1{,}000"+(t?"\\times "+N(t,3):""),q(r,"mR/h",3)],
    line:(g,mci,d,r,L)=>["\\dot{X}","\\frac{\\Gamma C_L}{h}\\times 2\\tan^{-1}\\!\\left(\\frac{L}{2h}\\right)\\quad C_L=\\frac{A}{L}="+q(mci/L,"mCi/cm",3),"\\frac{"+N(g,3)+"\\times "+N(mci/L,3)+"}{"+N(d)+"}\\times 2\\tan^{-1}\\!\\left(\\frac{"+N(L)+"}{2\\times "+N(d)+"}\\right)\\times 1{,}000",q(r,"mR/h",3)],
    disc:(g,mci,d,r,R)=>["\\dot{X}","\\pi\\,\\Gamma\\,C_a\\ln\\!\\left(\\frac{r^{2}+h^{2}}{h^{2}}\\right)\\quad C_a=\\frac{A}{\\pi r^{2}}="+q(mci/(Math.PI*R*R),"mCi/cm²",3),"\\pi\\times "+N(g,3)+"\\times "+N(mci/(Math.PI*R*R),3)+"\\times\\ln\\!\\left(\\frac{"+N(R)+"^{2}+"+N(d)+"^{2}}{"+N(d)+"^{2}}\\right)\\times 1{,}000",q(r,"mR/h",3)],
    release:(g,mci,T,E,D)=>["D","\\frac{34.6\\,\\Gamma\\,Q\\,T\\,E}{(100\\,\\text{cm})^{2}}","\\frac{34.6\\times "+N(g,3)+"\\times "+N(mci)+"\\times "+N(T)+"\\times "+E+"}{100^{2}}",q(D,"rem",3)],
    inv:(r,d1,d2,u,x)=>["I_2","I_1\\times\\left(\\frac{d_1}{d_2}\\right)^{2}",q(r,u)+"\\times\\left(\\frac{"+q(d1,"cm")+"}{"+q(d2,"cm")+"}\\right)^{2}",q(x,u,3)],
    invD:(r,d1,t,u,d)=>["d_2","d_1\\times\\sqrt{\\frac{I_1}{I_2}}",q(d1,"cm")+"\\times\\sqrt{\\frac{"+q(r,u)+"}{"+q(t,u)+"}}",q(d,"cm",3)],
    hvl:(r,x,h,u,o)=>["I","I_0\\times 0.5^{\\,x/\\text{HVL}}",q(r,u)+"\\times 0.5^{\\,"+q(x*10,"mm")+"\\,/\\,"+q(h*10,"mm")+"}",q(o,u,3)],
    hvlX:(r,t,h,u,x)=>["x","\\text{HVL}\\times\\log_2\\!\\left(\\frac{I_0}{I}\\right)",q(h*10,"mm")+"\\times\\log_2\\!\\left(\\frac{"+q(r,u)+"}{"+q(t,u)+"}\\right)",q(x*10,"mm",3)],
    trans:(r,T,u,o)=>["I","I_0\\times T",q(r,u)+"\\times "+N(T,3),q(o,u,3)],
    transX:(r,t,u)=>["T","\\frac{I}{I_0}","\\frac{"+q(t,u)+"}{"+q(r,u)+"}",N(t/r,3)]};
  window.WORK=W;
})();
