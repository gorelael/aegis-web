// Search and column sort for the gamma constant and lead table. Starts in alphabetical order (then by mass number).
(function(){
  const body=document.getElementById("isoRows"),find=document.getElementById("isoFind"),hits=document.getElementById("isoHits"),table=document.getElementById("isoTable");
  if(!body||!find||!table)return;
  const EL={Ac:"actinium",Ag:"silver",Am:"americium",Ar:"argon",As:"arsenic",At:"astatine",Au:"gold",Ba:"barium",Be:"beryllium",Bi:"bismuth",Br:"bromine",C:"carbon",Cd:"cadmium",Ce:"cerium",Co:"cobalt",Cr:"chromium",Cs:"cesium",Cu:"copper",Dy:"dysprosium",Er:"erbium",Eu:"europium",F:"fluorine",Fe:"iron",Ga:"gallium",Gd:"gadolinium",Hg:"mercury",Ho:"holmium",I:"iodine",In:"indium",Ir:"iridium",K:"potassium",Kr:"krypton",La:"lanthanum",Lu:"lutetium",Mn:"manganese",Mo:"molybdenum",N:"nitrogen",Na:"sodium",Nb:"niobium",O:"oxygen",Pb:"lead",Pd:"palladium",Ra:"radium",Rb:"rubidium",Re:"rhenium",Rh:"rhodium",Ru:"ruthenium",Sb:"antimony",Sc:"scandium",Se:"selenium",Sm:"samarium",Sn:"tin",Sr:"strontium",Ta:"tantalum",Tb:"terbium",Tc:"technetium",Te:"tellurium",Th:"thorium",Tl:"thallium",Tm:"thulium",V:"vanadium",W:"tungsten",Xe:"xenon",Y:"yttrium",Yb:"ytterbium",Zn:"zinc",Zr:"zirconium"};
  const SEC=[[/^(s|sec)/i,1],[/^min/i,60],[/^h/i,3600],[/^d/i,86400],[/^y/i,31557600]];
  const num=t=>{const v=parseFloat(t.replace(/,/g,""));return Number.isFinite(v)?v:null};
  const time=t=>{const m=t.replace(/,/g,"").match(/^([\d.eE+-]+)\s*(\S+)/);if(!m)return null;const u=SEC.find(x=>x[0].test(m[2]));return u?+m[1]*u[1]:null};
  const rows=[...body.rows].map((tr,i)=>{const name=tr.cells[0].textContent.trim(),[sym,mass]=name.split("-");
    return{tr,i,keys:[name,sym+mass,mass+sym,EL[sym]||"",(EL[sym]||"")+mass].map(norm),sym:sym.toLowerCase(),mass:mass.toLowerCase(),v:[i,...[...tr.cells].slice(1).map((c,n)=>n?num(c.textContent):time(c.textContent))]}});
  function norm(s){return s.toLowerCase().replace(/[^a-z0-9]/g,"")}
  const all=rows.length;
  function filter(){const q=norm(find.value);let n=0;
    rows.forEach(r=>{const ok=!q||(/^\d/.test(q)?r.mass.startsWith(q)||r.keys[2].startsWith(q):/^[a-z]{1,2}$/.test(q)?r.sym.startsWith(q)||r.keys[3].startsWith(q):r.keys.some(k=>k.startsWith(q)));r.tr.hidden=!ok;if(ok)n++});
    hits.textContent=q?(n?n+" of "+all:"No match. Try the symbol, such as Lu-177."):all+" isotopes"}
  const ths=[...table.tHead.rows[0].cells];
  function sort(c,dir){const s=rows.slice().sort((a,b)=>{const x=a.v[c],y=b.v[c];if(x===null||y===null)return(x===null)-(y===null)||a.i-b.i;return(x-y)*dir||a.i-b.i});
    body.append(...s.map(r=>r.tr));ths.forEach((t,i)=>i===c?t.setAttribute("aria-sort",dir>0?"ascending":"descending"):t.removeAttribute("aria-sort"))}
  ths.forEach((th,c)=>{const b=document.createElement("button");b.type="button";b.className="sortb";const ref=th.querySelector("sup.ref");
    [...th.childNodes].forEach(n=>{if(n!==ref)b.append(n)});th.prepend(b);
    b.onclick=()=>sort(c,th.getAttribute("aria-sort")==="ascending"?-1:1)});
  find.oninput=filter;filter();ths[0].setAttribute("aria-sort","ascending");
})();
