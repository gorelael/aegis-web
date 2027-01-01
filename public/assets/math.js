/* Aegis math display. Turns the plain-text math in the question banks into typeset math.
   Anything it can't read with confidence stays as the original words, with real superscripts and subscripts. */
(function(root){
const SUP={'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁺':'+','⁻':'−','ⁿ':'n'};
const SUB={'₀':'0','₁':'1','₂':'2','₃':'3','₄':'4','₅':'5','₆':'6','₇':'7','₈':'8','₉':'9','ₑ':'e','ᵢ':'i','ᵣ':'r'};
const S1='['+Object.keys(SUP).join('')+']',S2='['+Object.keys(SUB).join('')+']';
const pre='(?:[kmµμnpfMGTc])?',UB='(?:'+[pre+'(?:Bq|Ci|Gy|Sv|rad|rem|R|eV|J|g|m|s|L|l|A|V|W|Hz|T|C|mol)','n(?=/cm|/m|/s|·)','keV','MeV','GeV','mL','cc','min','hr?','sec','yr?','y','d','days?','hours?','years?','weeks?','minutes?','seconds?','cpm','dpm','cps','dps','counts?','barns?','b','ft','in','Pa','atm','K','mAs','kVp','HU','cGy','photons?','ions?','ip','dis','person','atoms?','workers?','MBq','mCi','dam'].join('|')+')';
const U1=UB+'(?:'+S1+'+)?',UNIT=new RegExp('^'+U1+'(?:[/·]'+U1+'|/\\('+U1+'(?:[/·]'+U1+')*\\))*(?![A-Za-zα-ωΑ-Ωµ_^0-9(\\-])');
const FN=/^(ln|log|exp|cos|sin|tan|arctan)$/;
const STOP=new Set('so which the that because where is are was were at if since to meets gives giving means then but when with rather than not this it its by below above has have can must be as from they there here and or only uses use every each about roughly just also after before for on'.split(' '));
const NUM=/^(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)/;
function bad(m){throw new Error(m)}
function lex(s){const t=[];let i=0,sp=false,m;const push=(k,v,x)=>{t.push(Object.assign({k,v,sp},x));sp=false};
 while(i<s.length){const r=s.slice(i),c=r[0],last=t[t.length-1];
  if(/\s/.test(c)){sp=true;i++;continue}
  if(last&&sp&&/^(num|sup|close|pct)$/.test(last.k)&&(m=UNIT.exec(r))){push('unit',m[0]);i+=m[0].length;continue}
  if(m=NUM.exec(r)){push('num',m[0]);i+=m[0].length;continue}
  if(m=new RegExp('^'+S1+'+').exec(r)){push('sup',[...m[0]].map(x=>SUP[x]).join(''));i+=m[0].length;continue}
  if(m=new RegExp('^'+S2+'+').exec(r)){push('sub',[...m[0]].map(x=>SUB[x]).join(''));i+=m[0].length;continue}
  if(c==='½'&&last&&last.k==='word'&&!sp){push('sub','1/2');i++;continue}
  if(c==='^'){if(r[1]==='('){let d=0,j=1;for(;j<r.length;j++){if(r[j]==='(')d++;if(r[j]===')'&&!--d)break}if(d)bad('paren');push('pow',r.slice(2,j));i+=j+1;continue}
   if(m=/^\^([−-]?(?:\d+(?:\.\d+)?|[A-Za-z]))/.exec(r)){push('pow',m[1]);i+=m[0].length;continue}bad('pow')}
  if(c==='_'&&(m=/^_([A-Za-zα-ωΔ0-9]+)/.exec(r))){push('sub',m[1]);i+=m[0].length;continue}
  if(c==='½'){push('num','½');i++;continue}
  if(c==='%'||c==='°'){push('pct',c);i++;continue}
  if(m=/^[A-Za-z]+(?:-[A-Za-z0-9]+)+(?![A-Za-z])/.exec(r)){push('word',m[0]);i+=m[0].length;continue}
  if(m=/^[A-Za-zÀ-ÖØ-öø-ÿĒḊẊḢα-ωΑ-Ωµ](?:[A-Za-zÀ-ÖØ-öø-ÿĒḊẊḢα-ωΑ-Ωµ\u0304'′])*/.exec(r)){push('word',m[0]);i+=m[0].length;continue}
  if('([ '.includes(c)){push('open',c);i++;continue}
  if(')]'.includes(c)){push('close',c);i++;continue}
  if(c==='√'){push('root',c);i++;continue}
  if('+−±×·*÷/'.includes(c)){push('op',c==='*'?'×':c);i++;continue}
  if(c==='-'){push('op','−');i++;continue}
  bad('char '+c)}
 // "95 x 0.5": the letter x between two quantities is a multiplication sign
 t.forEach((k,j)=>{const a=t[j-1],b=t[j+1];if(k.k==='word'&&k.v==='x'&&k.sp&&a&&b&&b.sp&&/^(num|unit|close|pct|word)$/.test(a.k)&&/^(num|open)$/.test(b.k)){k.k='op';k.v='×'}});
 return t}
const N=(t,x)=>Object.assign({t},x);
function parse(s,inExp){const t=lex(s);let p=0;const P=()=>t[p],isOp=(...v)=>P()&&P().k==='op'&&v.includes(P().v);
 function expr(){const a=[];if(isOp('−','+','±')){a.push(N('op',{v:P().v}));p++}a.push(term());while(isOp('+','−','±')){a.push(N('op',{v:P().v}));p++;a.push(term())}return a.length===1?a[0]:N('sum',{a})}
 const starts=k=>k&&(k.k==='word'||k.k==='open'||k.k==='root'||k.k==='num');
 function prod(tight){const a=[factor()];while(starts(P())&&!(tight&&P().sp)&&!(P().k==='num')){if(P().k==='open'&&P().sp&&/^(q|num|pct)$/.test(a[a.length-1].t))bad('aside');const b=factor();if(a[a.length-1].t==='text'||b.t==='text')bad('text run');a.push(b)}return a.length===1?a[0]:N('imp',{a})}
 function term(){let a=[prod(false)];while(isOp('×','·','÷','/')){const o=P(),tight=o.v==='/'&&!o.sp&&t[p+1]&&!t[p+1].sp;p++;
   if(o.v==='×'||o.v==='·'){a.push(N('op',{v:o.v}),prod(false));continue}
   if(tight){let n=a.pop();const d=prod(true);if(d.t==='q'&&!(n.t==='q'))a.push(N('slash',{n,d}));else a.push(N('frac',{n,d}));continue}
   const n=a.length===1?a[0]:N('mul',{a});a=[N('frac',{n,d:prod(false)})]}
  return a.length===1?a[0]:N('mul',{a})}
 function post(b){let sub,sup,q='';for(;;){const k=P();if(!k||k.sp)break;if(k.k==='sub'&&sub==null){sub=k.v;p++}else if(k.k==='sup'&&sup==null){sup=N('raw',{v:k.v});p++}else if(k.k==='pow'&&sup==null){sup=parse(k.v,true);p++}else if(k.k==='pct'){q+=k.v;p++}else break}
  if(sub!=null||sup)b=N('scr',{b,sub,sup});if(q)b=N('pct',{b,v:q});return b}
 function factor(){const k=P();if(!k)bad('end');
  if(k.k==='root'){p++;const b=factor();return N('sqrt',{b:b.t==='par'?b.b:b})}
  if(k.k==='open'){p++;const b=expr();const c=P();if(!c||c.k!=='close')bad('close');p++;return unit(post(N('par',{b,o:k.v,c:c.v})))}
  if(k.k==='num'){p++;const x=t[p],y=t[p+1],z=t[p+2];if(x&&x.k==='op'&&x.v==='×'&&y&&y.k==='num'&&y.v==='10'&&z&&!z.sp&&(z.k==='sup'||z.k==='pow')){p+=3;return unit(N('sci',{v:k.v,e:z.v.replace(/^\((.*)\)$/,'$1')}))}return unit(post(N('num',{v:k.v})))}
  if(k.k==='unit'){p++;return N('unit',{v:k.v})}
  if(k.k==='word'){
   if(FN.test(k.v)){p++;let base;if(P()&&(P().k==='num'||P().k==='sub')&&!P().sp&&k.v==='log'){base=P().v;p++}let sup;if(P()&&P().k==='sup'&&!P().sp){sup=P().v;p++}return N('fn',{v:k.v,base,sup,b:P()&&P().k!=='op'&&P().k!=='close'?factor():bad('fn')})}
   const nx=t[p+1],hasSub=nx&&!nx.sp&&nx.k==='sub',single=[...k.v.replace(/[\u0304'′]/g,'')].length===1,greek=/[α-ωΑ-Ω]/.test(k.v);
   if(single||hasSub||greek||(inExp&&k.v.length===2&&k.v===k.v.toLowerCase())){if(k.v==='a'&&nx&&nx.sp)bad('article');p++;return post(N('var',{v:k.v}))}
   return phrase()}
  bad('tok '+k.k)}
 function phrase(){const w=[];while(P()&&P().k==='word'){if(STOP.has(P().v.toLowerCase())||FN.test(P().v))bad('stop '+P().v);const nx=t[p+1];if(nx&&!nx.sp&&(nx.k==='sub'))break;w.push(P().v);p++}
  if(!w.length||w.length>5)bad('phrase');return post(N('text',{v:w.join(' ')}))}
 function unit(b){const k=P();if(k&&k.k==='unit'){p++;let v=k.v;if(P()&&P().k==='word'&&P().sp&&P().v!=='x'&&P().v.length>1){v+=' '+phrase().v}return N('q',{b,v})}
  if(k&&k.k==='word'&&k.sp&&k.v.length>1&&!/[α-ωΑ-Ω]/.test(k.v)&&!FN.test(k.v)){const nx=t[p+1];if(nx&&!nx.sp&&nx.k==='sub')return b;const f=phrase();if(f.t!=='text')bad('unit');return N('q',{b,v:f.v})}
  return b}
 const r=expr();if(p<t.length)bad('left '+t[p].v);return r}
/* LaTeX */
const T=s=>'\\text{'+s.replace(/([%#$&_{}])/g,'\\$1')+'}';
const num=v=>v==='½'?'\\tfrac12':v.replace(/,/g,'{,}'),raw=v=>v.replace(/−/g,'-');
function varTex(v){v=v.replace(/([A-Za-zα-ωΑ-Ω])\u0304/g,'\\bar{$1}').replace(/Ē/g,'\\bar{E}').replace(/Ḋ/g,'\\dot{D}').replace(/Ẋ/g,'\\dot{X}').replace(/Ḣ/g,'\\dot{H}').replace(/[′]/g,"'").replace(/µ/g,'μ');return /^[A-Za-z]{2,}$/.test(v)?T(v):v.replace(/([α-ωΑ-Ω])(?=[A-Za-z])/g,'$1 ')}
const unitTex=v=>{let o='',b='';for(const c of v){if(SUP[c]){if(b){o+=T(b);b=''}o+='\x01'+SUP[c]+'\x02'}else b+=c}if(b)o+=T(b);return o.replace(/\x02\x01/g,'').replace(/\x01/g,'^{').replace(/\x02/g,'}').replace(/−/g,'-')};
const subTex=v=>/^[A-Za-zα-ωΔ]$|^\d+$|^1\/2$/.test(v)?v:/^([A-Z])$/.test(v)?v:T(v);
const strip=n=>n.t==='par'?n.b:n;
const O={'×':'\\times ','·':'\\cdot ','+':'+','−':'-','±':'\\pm '};
function tex(n,small){const x=y=>tex(y,small);switch(n.t){case'none':return '{}';
 case'num':return num(n.v);case'sci':return num(n.v)+'\\times 10^{'+raw(n.e)+'}';case'raw':return raw(n.v);case'op':return O[n.v];case'text':return T(n.v);case'var':return varTex(n.v);case'unit':return unitTex(n.v);
 case'q':return x(n.b)+'\\,'+unitTex(n.v);case'pct':return x(n.b)+(n.v==='°'?'^{\\circ}':'\\'+n.v);
 case'par':{const tall=/frac|sqrt/.test(x(n.b));return (tall?'\\left':'')+n.o+x(n.b)+(tall?'\\right':'')+n.c}
 case'sum':case'mul':return n.a.map(x).join('');case'imp':return n.a.map(x).join('\\,');
 case'slash':return x(n.n)+'/'+x(n.d);
 case'frac':return small?wrapS(n.n)+'/'+wrapS(n.d):'\\frac{'+x(strip(n.n))+'}{'+x(strip(n.d))+'}';
 case'sqrt':return '\\sqrt{'+x(n.b)+'}';
 case'fn':return (n.v==='exp'?'\\exp ':'\\'+n.v)+(n.base?'_{'+n.base+'}':'')+(n.sup?'^{'+raw(n.sup)+'}':'')+(n.b.t==='par'?x(n.b):' '+x(n.b));
 case'scr':return '{'+x(n.b)+'}'+(n.sub!=null?'_{'+subTex(n.sub)+'}':'')+(n.sup?'^{'+tex(n.sup,true)+'}':'')}}
const wrapS=n=>tex(n,true);
/* leaves, used by the tests to prove nothing was lost */
function leaves(n){const f=leaves;switch(n.t){case'none':return '';case'num':case'raw':case'op':case'text':case'var':case'unit':return n.v;case'sci':return n.v+'×10'+n.e;case'q':return f(n.b)+n.v;case'pct':return f(n.b)+n.v;case'par':return n.o+f(n.b)+n.c;case'sum':case'mul':case'imp':return n.a.map(f).join('');case'slash':case'frac':return f(n.n)+'/'+f(n.d);case'sqrt':return '√'+f(n.b);case'fn':return n.v+(n.base||'')+(n.sup||'')+f(n.b);case'scr':return f(n.b)+(n.sub||'')+(n.sup?f(n.sup):'')}}
const REL=/^(=|≈|≤|≥|<|>|→|∝)$/,RT={'=':'=','≈':'\\approx','≤':'\\le','≥':'\\ge','<':'<','>':'>','→':'\\rightarrow','∝':'\\propto'};
function members(s){const o=[];let d=0,b='';for(const c of s){if('(['.includes(c))d++;if(')]'.includes(c))d--;if(!d&&REL.test(c)){o.push(b.trim(),c);b=''}else b+=c}o.push(b.trim());return o}
function equation(s,tail){const m=members(s),cont=!m[0]&&m.length>2;if(m.length<3)return null;const out=[];
 for(let i=0;i<m.length;i+=2){let n;if(!m[i]){if(i||!cont)return null;out.push({rel:null,n:N('none',{}),src:''});continue}try{n=parse(m[i])}catch(e){if(i===0&&m[i].length<=52&&/^[A-Z][A-Za-z0-9 \-]*(?:\([^()=]*\))?$/.test(m[i])&&!/ (?:is|are|was|equals|means|gives|takes|has|have|that|which|than) /.test(m[i]+' ')&&!/^(So|Since|If|At|The|For|When|Because|With|This|Both|Its?|Then|Here|Using|In) /.test(m[i]))n=N('text',{v:m[i]});else return null}
  out.push({rel:m[i-1],n,src:m[i]})}
 if(tail)out.tail=tail;return out}
const words=s=>unitTex(s.replace(/[₀-₉]/g,c=>SUB[c]||c));
function eqTex(eq,srcLen){const t=eq.map(e=>tex(e.n));if(eq.tail)t[t.length-1]+='\\;\\;'+words(eq.tail);const tall=t.some(x=>/\\frac/.test(x)),short=srcLen<=(tall?34:46);
 if(eq.length===2||short)return t.map((x,i)=>i?RT[eq[i].rel]+' '+x:x).join(' ');
 return '\\begin{aligned}'+t[0]+t.slice(1).map((x,i)=>(i?'\\\\[7pt] ':'')+'&'+RT[eq[i+1].rel]+' '+x).join(' ')+'\\end{aligned}'}
const ABB=/(?:\b(?:e\.g|i\.e|vs|approx|No|Ch|Eq|Fig|Dr|St|et al|ed|pp?|cf|U\.S|Sec)\.)$/;
function sentences(s){const o=[];let b='';for(const x of s.split(/(?<=[.!?][)"”]?)\s+(?=[A-Z(√0-9Σσλ"“ΔµĒḊḢ]|[a-zα-ω][\w]{0,4} = )/)){b=b?b+' '+x:x;if(!ABB.test(b)){o.push(b);b=''}}if(b)o.push(b);return o}
/* sentence -> {label, rows, note} or null */
function display(sen){let s=sen.trim().replace(/[.]$/,''),label='',note='';if(!/[=≈]/.test(s))return null;
 let m;for(let k=0;k<3&&(m=/^([A-Z][^=:≈]{0,70}:)\s+/.exec(s));k++){label+=(label?' ':'')+m[1];s=s.slice(m[0].length)}
 if(m=/^([A-Z][A-Za-z ,()\-]{7,70}?)\s+((?:[A-Za-zα-ωΑ-Ω]_[A-Za-zα-ω0-9]+|[A-Za-zα-ωΑ-Ω][₀-₉]+)\s*=.*)$/.exec(s)){if(!/\b(?:is|are|so|if|when|with|and|that|gives|from|the)\b/i.test(m[1])){label+=(label?' ':'')+m[1]+':';s=m[2]}}
 const go=x=>{const r=[];for(const y of x.split(/;\s+/)){const e=equation(y);if(!e)return null;r.push({eq:e,len:y.length})}return r};
 let rows=go(s);if(!rows&&(m=/^(.*[^\s])\s+(\([^()]*(?:\([^()]*\)[^()]*)*\))$/.exec(s))){rows=go(m[1]);if(rows){if(m[2].length<=36)rows[rows.length-1].eq.tail=m[2];else note=m[2]}}
 if(!rows&&(m=/^(.*[^\s])\s+((?:over|per|at|in|through|for|under)\s[^=≈,;]{1,34})$/.exec(s))){rows=go(m[1]);if(rows)rows[rows.length-1].eq.tail=m[2]}
 if(!rows&&(m=/^(.*?)(,\s+(?:which|so|or|where|since|because|with|the|about|well|far|within|not|but|and|a|an|rounded|close|then)\b.*)$/.exec(s))){rows=go(m[1]);if(rows)note=m[2].replace(/^,\s+/,'')+'.'}
 return rows?{label,rows,note}:null}
/* DOM */
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const INL=new RegExp('('+S1+'+)|('+S2+'+)|\\^\\(((?:[^()]|\\([^()]*\\))*)\\)|\\^([−-]?(?:\\d+(?:\\.\\d+)?|[A-Za-z]))|(?<=[A-Za-zα-ωΑ-ΩµḊḢẊĊ])_([A-Za-zα-ωΔ0-9]+)|(?<=[Tt])(½)|√(\\((?:[^()]|\\([^()]*\\))*\\)|[\\d.,]*\\d|[A-Za-zα-ω]+)','g');
function inline(s,box){box=box||document.createDocumentFragment();let i=0;for(const m of s.matchAll(INL)){if(m.index>i)box.append(s.slice(i,m.index));i=m.index+m[0].length;
  if(m[1])box.append(el('sup',null,[...m[1]].map(c=>SUP[c]).join('')));
  else if(m[2])box.append(el('sub',null,[...m[2]].map(c=>SUB[c]).join('')));
  else if(m[3]!=null||m[4])box.append(inline(m[3]!=null?m[3]:m[4].replace('-','−'),el('sup')));
  else if(m[5])box.append(el('sub',null,m[5]));else if(m[6])box.append(el('sub',null,'1/2'));
  else if(m[7]){const r=el('span','m-root');r.append('√');r.append(inline(m[7].replace(/^\((.*)\)$/,'$1'),el('span','m-rad')));box.append(r)}}
 if(i<s.length)box.append(s.slice(i));return box}
function kat(t,display){const e=el(display?'div':'span',display?'m-eq':'m-in');root.katex.render(t,e,{displayMode:!!display,throwOnError:true,strict:'ignore'});return e}
const ready=()=>!!root.katex;
/* explanation text: prose stays prose, worked math gets its own lines */
function block(s){const box=el('div','m-sol');for(const line of String(s).split('\n')){if(!line.trim())continue;let p=null;const prose=x=>{if(!p){p=el('p');box.append(p)}else p.append(' ');inline(x,p)};
  for(const x of sentences(line)){let d=null,els=null;if(ready()){d=display(x);if(d)try{els=d.rows.map(r=>kat(eqTex(r.eq,r.len),true))}catch(e){els=null}}
   if(!els){prose(x);continue}
   p=null;if(d.label)box.append(el('p','m-lab',null)),inline(d.label,box.lastChild);els.forEach(e=>box.append(e));if(d.note){p=null;prose(d.note[0]==='('?d.note:d.note[0].toUpperCase()+d.note.slice(1));p=null}}}
 return box}
/* one answer choice or one short line: typeset only if all of it is a formula */
const FORM=/[√^]|_|÷|\s\/\s|[α-ωΑ-Ω]/;
function short(s){s=String(s);if(ready()&&s.length<90){const x=s.replace(/\.$/,'');try{const e=equation(x);if(e&&FORM.test(x))return kat('\\displaystyle '+e.map((m,i)=>(i?RT[m.rel]+' ':'')+tex(m.n)).join(' '));if(!e){const n=parse(x);if(FORM.test(x)&&n.t!=='text'&&n.t!=='var')return kat('\\displaystyle '+tex(n))}}catch(e){}}
 return inline(s)}
/* pages that build HTML strings: mark text with data-m, then call hydrate */
function hydrate(box){box.querySelectorAll('[data-m]').forEach(e=>{const k=e.dataset.m,t=e.textContent;e.removeAttribute('data-m');e.replaceChildren(k==='block'?block(t):k==='short'?short(t):inline(t))})}
const api={hydrate,inline,block,short,display,equation,parse,tex,eqTex,leaves,sentences,members};
root.AegisMath=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
