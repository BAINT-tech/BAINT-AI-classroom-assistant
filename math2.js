/* ══════════════════════════════════════════════════════════════════════════
   BAINT MATH SOLVER 2  -  math2.js     (secondary school to first-year university; offline; no API)
   Works ALONGSIDE solver.js: it never edits it. engine.js asks math2 first for the topics it owns and falls back
   to solver.js (and to math2 again) for the rest.
   Every answer is computed by deterministic code, shows its steps, and (where practical) is checked a second way;
   if the check fails the solver stays silent rather than show a wrong answer.
   ══════════════════════════════════════════════════════════════════════════ */
(function(root){
"use strict";
const SUP="⁰¹²³⁴⁵⁶⁷⁸⁹",sup=n=>String(n).split("").map(c=>c==="-"?"⁻":SUP[+c]||c).join("");
/* ---------- number formatting (fractions when clean, decimals otherwise) ---------- */
function frac(x,maxd){maxd=maxd||1000;if(!isFinite(x))return null;const s=x<0?-1:1;let a=Math.abs(x),h1=1,h0=0,k1=0,k0=1,b=a;for(let i=0;i<30;i++){const f=Math.floor(b);const h=f*h1+h0,k=f*k1+k0;h0=h1;h1=h;k0=k1;k1=k;if(k>maxd)return null;if(Math.abs(a-h/k)<1e-9*Math.max(1,a))return [s*h,k];const r=b-f;if(r<1e-12)break;b=1/r}return null}
function fmt(x,opt){
  if(typeof x!=="number")return String(x);if(!isFinite(x))return String(x);
  if(Math.abs(x-Math.round(x))<1e-9)return String(Math.round(x)).replace("-","−");
  const f=frac(x);if(f&&f[1]<=1000&&(!opt||opt.frac!==false))return (f[0]<0?"−":"")+Math.abs(f[0])+"/"+f[1];
  let s=(Math.abs(x)>=1e6||Math.abs(x)<1e-4)?x.toPrecision(6):String(Math.round(x*1e6)/1e6);return s.replace("-","−");
}
const dec=x=>String(Math.round(x*1e4)/1e4).replace("-","−");
/* ---------- tokenizer and parser ---------- */
const FN=new Set("sin cos tan asin acos atan sinh cosh tanh ln log log10 log2 sqrt abs exp cbrt".split(" "));
function tokenize(src){
  const s=String(src).replace(/[−–—]/g,"-").replace(/[×·]/g,"*").replace(/÷/g,"/").replace(/\*\*/g,"^").replace(/π/g,"pi").replace(/√/g,"sqrt").replace(/²/g,"^2").replace(/³/g,"^3").replace(/,(?=\d{3}\b)/g,"");
  const t=[];let i=0;
  while(i<s.length){const c=s[i];
    if(/\s/.test(c)){i++;continue}
    if(/[\d.]/.test(c)){const m=/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));t.push({k:"n",v:parseFloat(m[0])});i+=m[0].length;continue}
    if(/[a-z]/i.test(c)){const m=/^[a-z]+\d*/i.exec(s.slice(i));let w=m[0];
      if(/^(log|ln|sin|cos|tan|asin|acos|atan|sinh|cosh|tanh|sqrt|abs|exp|cbrt)/i.test(w)){const f=/^(log10|log2|log|ln|asin|acos|atan|sinh|cosh|tanh|sin|cos|tan|sqrt|abs|exp|cbrt)/i.exec(w)[0].toLowerCase();t.push({k:"id",v:f});i+=f.length;continue}
      if(/^pi/i.test(w)){t.push({k:"id",v:"pi"});i+=2;continue}
      t.push({k:"id",v:w[0].toLowerCase()});i++;continue}
    if("+-*/^()!|".includes(c)){t.push({k:"o",v:c});i++;continue}
    if(c==="="||c==="<"||c===">"||c==="≤"||c==="≥"){t.push({k:"o",v:c});i++;continue}
    throw new Error("char "+c);
  }
  return t;
}
function parse(src){
  const T=tokenize(src);let p=0;
  const peek=()=>T[p],isO=v=>T[p]&&T[p].k==="o"&&T[p].v===v;
  const startsPrimary=()=>{const t=T[p];return t&&(t.k==="n"||t.k==="id"||(t.k==="o"&&t.v==="("))};
  function expr(){let a=term();while(isO("+")||isO("-")){const op=T[p++].v;a={t:"b",op,a,b:term()}}return a}
  function term(){let a=unary();for(;;){if(isO("*")||isO("/")){const op=T[p++].v;a={t:"b",op,a,b:unary()}}else if(startsPrimary()){a={t:"b",op:"*",a,b:unary()}}else break}return a}
  function unary(){if(isO("-")){p++;return {t:"neg",a:unary()}}if(isO("+")){p++;return unary()}return power()}
  function power(){let a=post();if(isO("^")){p++;const b=unary();a={t:"b",op:"^",a,b}}return a}
  function post(){let a=primary();while(isO("!")){p++;a={t:"f",a}}return a}
  function primary(){
    const t=T[p++];if(!t)throw new Error("end");
    if(t.k==="n")return {t:"n",v:t.v};
    if(t.k==="id"){
      if(FN.has(t.v)){let arg;if(isO("(")){p++;arg=expr();if(!isO(")"))throw new Error(")");p++}else arg=power();return {t:"fn",n:t.v,a:arg}}
      if(t.v==="pi")return {t:"n",v:Math.PI,s:"π"};if(t.v==="e"&&!(startsPrimary()&&T[p].k==="id"&&false))return {t:"c",n:"e"};
      return {t:"v",n:t.v};
    }
    if(t.v==="("){const a=expr();if(!isO(")"))throw new Error(")");p++;return a}
    if(t.v==="|"){const a=expr();if(!isO("|"))throw new Error("|");p++;return {t:"fn",n:"abs",a}}
    throw new Error("tok "+t.v);
  }
  const ast=expr();if(p<T.length)throw new Error("extra");return ast;
}
const ev=(a,env)=>{env=env||{};
  switch(a.t){case "n":return a.v;case "c":return Math.E;case "v":if(!(a.n in env))throw new Error("var "+a.n);return env[a.n];case "neg":return -ev(a.a,env);
  case "f":{const n=ev(a.a,env);if(n<0||Math.abs(n-Math.round(n))>1e-9||n>170)throw new Error("fact");let r=1;for(let i=2;i<=n;i++)r*=i;return r}
  case "fn":{const x=ev(a.a,env);return {sin:Math.sin,cos:Math.cos,tan:Math.tan,asin:Math.asin,acos:Math.acos,atan:Math.atan,sinh:Math.sinh,cosh:Math.cosh,tanh:Math.tanh,ln:Math.log,log:Math.log10,log10:Math.log10,log2:Math.log2,sqrt:Math.sqrt,abs:Math.abs,exp:Math.exp,cbrt:Math.cbrt}[a.n](x)}
  case "b":{const x=ev(a.a,env),y=ev(a.b,env);return a.op==="+"?x+y:a.op==="-"?x-y:a.op==="*"?x*y:a.op==="/"?x/y:Math.pow(x,y)}}
};
const vars=(a,s)=>{s=s||new Set();if(a.t==="v")s.add(a.n);else{["a","b"].forEach(k=>a[k]&&typeof a[k]==="object"&&vars(a[k],s))}return s};
const hasVar=(a,v)=>vars(a).has(v);
/* ---------- printing ---------- */
const PREC={"+":1,"-":1,"*":2,"/":2,"^":4};
function show(a,par){
  const w=(s,need)=>need?"("+s+")":s;
  switch(a.t){
    case "n":return a.s||fmt(a.v);case "c":return "e";case "v":return a.n;
    case "neg":return w("−"+show(a.a,3),par>=2&&false);
    case "f":return show(a.a,5)+"!";
    case "fn":return a.n+"("+show(a.a,0)+")";
    case "b":{const p=PREC[a.op];let l=show(a.a,p+(a.op==="^"?1:0)*0+(a.op==="^"?1:0)),r=show(a.b,p+(a.op==="^"?0:1)*(a.op==="-"||a.op==="/"?1:0));
      if(a.op==="*"){if(a.a.t==="n"&&(a.b.t==="v"||a.b.t==="fn"||(a.b.t==="b"&&a.b.op==="^"&&a.b.a.t==="v")||a.b.t==="c"))return w(l+r,par>p);return w(l+"·"+r,par>p)}
      if(a.op==="^"){const e=a.b.t==="n"&&Number.isInteger(a.b.v)&&a.b.v>=0&&a.b.v<10;return w(show(a.a,5)+(e?sup(a.b.v):"^"+show(a.b,5)),par>4)}
      return w(l+" "+(a.op==="-"?"−":a.op)+" "+r,par>p);}
  }
}
/* ---------- polynomials in one variable: {deg:coef} ---------- */
const P={
 add:(p,q)=>{const r=Object.assign({},p);for(const k in q)r[k]=(r[k]||0)+q[k];return r},
 neg:p=>{const r={};for(const k in p)r[k]=-p[k];return r},
 mul:(p,q)=>{const r={};for(const i in p)for(const j in q){const k=+i+ +j;r[k]=(r[k]||0)+p[i]*q[j]}return r},
 deg:p=>{let d=-1;for(const k in p)if(Math.abs(p[k])>1e-12&&+k>d)d=+k;return d},
 clean:p=>{const r={};for(const k in p)if(Math.abs(p[k])>1e-12)r[k]=Math.abs(p[k]-Math.round(p[k]))<1e-9?Math.round(p[k]):p[k];return r},
 val:(p,x)=>{let s=0;for(const k in p)s+=p[k]*Math.pow(x,+k);return s}
};
function toPoly(a,v){
  switch(a.t){
    case "n":return {0:a.v};case "c":return null;
    case "v":return a.n===v?{1:1}:null;
    case "neg":{const p=toPoly(a.a,v);return p&&P.neg(p)}
    case "b":{
      if(a.op==="^"){const p=toPoly(a.a,v);if(!p||a.b.t!=="n"&&!(a.b.t==="neg"&&a.b.a.t==="n"))return null;const e=a.b.t==="n"?a.b.v:-a.b.a.v;if(e<0||!Number.isInteger(e)||e>12)return null;let r={0:1};for(let i=0;i<e;i++)r=P.mul(r,p);return r}
      const p=toPoly(a.a,v),q=toPoly(a.b,v);if(!p||!q)return null;
      if(a.op==="+")return P.add(p,q);if(a.op==="-")return P.add(p,P.neg(q));if(a.op==="*")return P.mul(p,q);
      if(a.op==="/"){if(P.deg(q)!==0||Math.abs(q[0])<1e-12)return null;const r={};for(const k in p)r[k]=p[k]/q[0];return r}}
  }
  return null;
}
function polyStr(p,v){
  p=P.clean(p);const ks=Object.keys(p).map(Number).sort((a,b)=>b-a);if(!ks.length)return "0";let s="";
  ks.forEach((k,i)=>{const c=p[k],ab=Math.abs(c);let t=(ab===1&&k>0)?"":fmt(ab);if(k>0)t+=v+(k>1?sup(k):"");if(c<0)s+=(i?" − ":"−")+t;else s+=(i?" + ":"")+t});return s;
}
function rootsOf(p){ // real roots of polynomial (degree<=4 exact-ish, else numeric)
  p=P.clean(p);const d=P.deg(p);const c=[];for(let i=d;i>=0;i--)c.push(p[i]||0);
  if(d<1)return [];
  if(d===1)return [-c[1]/c[0]];
  if(d===2){const D=c[1]*c[1]-4*c[0]*c[2];if(D<0)return [];const s=Math.sqrt(D);return D===0?[-c[1]/(2*c[0])]:[(-c[1]-s)/(2*c[0]),(-c[1]+s)/(2*c[0])]}
  // numeric: scan + bisection
  const f=x=>P.val(p,x),out=[];let lo=-1e3,prev=f(lo);const grid=[];for(let x=-100;x<=100;x+=0.01)grid.push(Math.round(x*100)/100);
  for(let i=1;i<grid.length;i++){const a=grid[i-1],b=grid[i],fa=f(a),fb=f(b);
    if(fa===0&&!out.some(r=>Math.abs(r-a)<1e-6))out.push(a);else if(fa*fb<0){let l=a,h=b;for(let k=0;k<80;k++){const m=(l+h)/2;(f(l)*f(m)<=0)?h=m:l=m}const r=(l+h)/2;if(!out.some(q=>Math.abs(q-r)<1e-6))out.push(r)}}
  return out.map(r=>Math.abs(r-Math.round(r))<1e-7?Math.round(r):r).sort((a,b)=>a-b);
}
/* ---------- result builder ---------- */
const R=(lead,lines,answer,extra)=>({topic:"math2",subject:"math",lead:lead,text:lines.filter(x=>x!=null).join("\n")+(answer?"\n\nAnswer: "+answer:""),answer:answer,...(extra||{})});
const nums=s=>(String(s).replace(/−/g,"-").match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/gi)||[]).map(Number);
const norm=q=>String(q).toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g," ").trim();
/* strip the question words so only the maths is left */
function mathPart(q){
  return String(q).replace(/^\s*(please\s+)?(can you |could you )?(help me )?(solve|calculate|compute|evaluate|work out|find|what is|what's|determine|simplify|expand|factori[sz]e|factor|differentiate|derivative of|find the derivative of|integrate|integral of|the value of)\s*:?\s*/i,"").replace(/[?]+\s*$/,"").trim();
}
/* ══════════════════ 1. ARITHMETIC with order-of-operations steps ══════════════════ */
function reduceStep(a){ // evaluate one innermost operation; returns new ast or null if already a number
  if(a.t==="n"||a.t==="c")return null;
  const kids=a.t==="b"?["a","b"]:a.a?["a"]:[];
  for(const k of kids){const r=reduceStep(a[k]);if(r){return Object.assign({},a,{[k]:r})}}
  // all children are numbers/constants now
  const val=ev(a,{});return {t:"n",v:val};
}
function arithmetic(q){
  const m=mathPart(q);if(!/[\d]/.test(m)||/[a-df-hj-zA-DF-HJ-Z]{2,}/.test(m.replace(/sqrt|sin|cos|tan|asin|acos|atan|sinh|cosh|tanh|ln|log10|log2|log|abs|exp|cbrt|pi|e/gi,"")))return null;
  let a;try{a=parse(m)}catch(e){return null}
  if(vars(a).size)return null;
  let degNote="";
  if(!/\brad(ians?)?\b/i.test(q)){const dg=n=>{if(n.t==="fn"&&["sin","cos","tan"].includes(n.n)&&!/π|pi/.test(show(n.a,0))&&!/pi/i.test(m)){degNote="  (angles in sin, cos and tan are taken as degrees)";return {t:"fn",n:n.n,a:B("*",dg(n.a),B("/",{t:"n",v:Math.PI,s:"π"},num(180)))}}
      if(n.t==="b")return Object.assign({},n,{a:dg(n.a),b:dg(n.b)});if(n.a&&typeof n.a==="object")return Object.assign({},n,{a:dg(n.a)});return n};a=dg(a)}
  let v;try{v=ev(a,{})}catch(e){return null}if(!isFinite(v))return null;
  if(a.t==="n")return null;
  const steps=[];let cur=a,guard=0;steps.push(show(cur,0));
  while(cur.t!=="n"&&guard++<12){const nx=reduceStep(cur);if(!nx)break;cur=nx;steps.push(show(cur,0))}
  const uniq=steps.filter((s,i)=>i===0||s!==steps[i-1]);
  const lines=["Work through the brackets first, then powers and roots, then × and ÷, then + and −:"].concat(uniq.map((s,i)=>(i+1)+". "+s));
  if(degNote)lines.push(degNote.trim());
  return R("Let’s work it out step by step.",lines,fmt(v)+(Number.isInteger(v)?"":" (≈ "+dec(v)+")"));
}
/* ══════════════════ 2. EQUATIONS (linear / polynomial / exponential / log / trig) and inequalities ══════════════════ */
function splitEq(m){const mm=m.replace(/\s*(≤|<=)\s*/g,"≤").replace(/\s*(≥|>=)\s*/g,"≥");const i=mm.search(/[=<>≤≥]/);if(i<0)return null;const op=mm[i];return {l:mm.slice(0,i),op,r:mm.slice(i+1).replace(/^=/,"")}}
function solveEquation(q,own){
  const m=mathPart(q).replace(/\bfor x\b|\bfor the value of x\b/gi,"").trim();
  if(!/[=<>≤≥]/.test(m))return null;
  const parts=m.split(/\s*(?:\band\b|;|,(?=\s*[a-z]\s*[-+]|\s*\d*\s*[a-z]\s*[-+=])|\n)\s*/i).filter(x=>/=/.test(x));
  if(parts.length>=2)return null;               // systems handled elsewhere
  // trig equations with a range: sin(x)=0.5 for 0 to 360
  const range=q.match(/(-?\d+)\s*(?:°|degrees)?\s*(?:to|and|-)\s*(-?\d+)\s*(?:°|degrees)?\s*$/i);
  const eq=splitEq(m.replace(/\s+for\s+.*$/i,""));if(!eq)return null;
  let L,Rr;try{L=parse(eq.l);Rr=parse(eq.r)}catch(e){return null}
  const vs=new Set([...vars(L),...vars(Rr)]);if(vs.size!==1)return null;const v=[...vs][0];
  const f=x=>ev(L,{[v]:x})-ev(Rr,{[v]:x});
  const pl=toPoly(L,v),pr=toPoly(Rr,v);
  if(eq.op!=="="){ // linear inequality
    if(!pl||!pr)return null;const p=P.clean(P.add(pl,P.neg(pr)));if(P.deg(p)!==1)return null;
    const a=p[1],b=p[0]||0,flip=a<0,val=-b/a;let op=eq.op;if(flip)op={"<":">",">":"<","≤":"≥","≥":"≤"}[op];
    return R("Let’s solve the inequality.",["Move everything to one side: "+polyStr(p,v)+" "+eq.op+" 0","Isolate "+v+": "+fmt(a)+v+" "+eq.op+" "+fmt(-b),flip?"Dividing by "+fmt(a)+" (a negative number) reverses the inequality sign.":"Divide both sides by "+fmt(a)+" (positive, so the sign stays).",v+" "+op+" "+fmt(val)],v+" "+op+" "+fmt(val));
  }
  if(pl&&pr){
    const p=P.clean(P.add(pl,P.neg(pr))),d=P.deg(p);
    if(d===1&&!own.noLinear){const a=p[1],b=p[0]||0,x=-b/a;
      const lines=["Equation: "+show(L,0)+" = "+show(Rr,0)];
      const el=P.clean(pl),er=P.clean(pr);if(JSON.stringify(el)!==JSON.stringify(P.clean(toPoly(L,v)))||true)lines.push("Expand and collect like terms: "+polyStr(pl,v)+" = "+polyStr(pr,v));
      lines.push("Move all "+v+"-terms to the left and numbers to the right: "+fmt(a)+v+" = "+fmt(-b));
      lines.push("Divide both sides by "+fmt(a)+": "+v+" = "+fmt(x));
      if(Math.abs(f(x))>1e-7)return null;
      lines.push("Check: substitute "+v+" = "+fmt(x)+" → left side "+fmt(ev(L,{[v]:x}))+", right side "+fmt(ev(Rr,{[v]:x}))+" ✓");
      return R("Let’s solve it step by step.",lines,v+" = "+fmt(x));
    }
    if(d>=3&&d<=6){
      const rs=rootsOf(p);if(!rs.length)return R("No real solutions",["The polynomial "+polyStr(p,v)+" = 0 has no real roots."],"no real solution");
      const lines=["Move everything to one side: "+polyStr(p,v)+" = 0","Find the roots (try factors of the constant term, then check): "+rs.map(r=>v+" = "+fmt(r)).join(", ")];
      rs.forEach(r=>lines.push("Check "+v+" = "+fmt(r)+": "+polyStr(p,v).replace(new RegExp(v,"g"),"("+fmt(r)+")")+" ≈ "+dec(P.val(p,r))));
      if(rs.some(r=>Math.abs(P.val(p,r))>1e-6))return null;
      if(d===rs.length)lines.push("Factorised form: "+rs.map(r=>"("+v+(r<0?" + "+fmt(-r):" − "+fmt(r))+")").join(""));
      return R("Let’s solve it step by step.",lines,rs.map(r=>v+" = "+fmt(r)).join(", "));
    }
    if(d===2&&own.quad){const a=p[2],b=p[1]||0,c=p[0]||0,D=b*b-4*a*c;
      const lines=["Write as "+polyStr(p,v)+" = 0 with a = "+fmt(a)+", b = "+fmt(b)+", c = "+fmt(c),"Discriminant D = b² − 4ac = "+fmt(D)];
      if(D>=0){const s=Math.sqrt(D),x1=(-b+s)/(2*a),x2=(-b-s)/(2*a);lines.push("x = (−b ± √D) ÷ 2a = ("+fmt(-b)+" ± √"+fmt(D)+") ÷ "+fmt(2*a));return R("Let’s solve the quadratic.",lines,D===0?v+" = "+fmt(x1):v+" = "+fmt(Math.min(x1,x2))+" or "+v+" = "+fmt(Math.max(x1,x2)))}
      const re=-b/(2*a),im=Math.sqrt(-D)/(2*Math.abs(a));lines.push("D is negative, so there are no real roots; the roots are complex.");
      return R("Let’s solve the quadratic.",lines,v+" = "+fmt(re)+" ± "+(Math.abs(im-1)<1e-9?"":fmt(im))+"i");}
    if(d===2)return null;
  }
  // trig with range
  const mt=m.match(/^\s*(sin|cos|tan)\s*\(?\s*([a-z])\s*\)?\s*=\s*(-?[\d./]+)/i);
  if(mt&&range){
    const c=eval_(mt[3]),fn=mt[1].toLowerCase(),lo=+range[1],hi=+range[2];let sols=[];
    if(fn==="sin"&&Math.abs(c)<=1){const t=Math.asin(c)*180/Math.PI;for(let k=-3;k<=3;k++){sols.push(t+360*k,180-t+360*k)}}
    if(fn==="cos"&&Math.abs(c)<=1){const t=Math.acos(c)*180/Math.PI;for(let k=-3;k<=3;k++){sols.push(t+360*k,-t+360*k)}}
    if(fn==="tan"){const t=Math.atan(c)*180/Math.PI;for(let k=-6;k<=6;k++)sols.push(t+180*k)}
    sols=[...new Set(sols.map(x=>Math.round(x*1e6)/1e6))].filter(x=>x>=lo-1e-9&&x<=hi+1e-9).sort((a,b)=>a-b);
    return R("Let’s solve the trigonometric equation.",[fn+"("+mt[2]+") = "+fmt(c),"Principal value: "+mt[2]+" = "+fn+"⁻¹("+fmt(c)+") = "+dec(Math[fn==="sin"?"asin":fn==="cos"?"acos":"atan"](c)*180/Math.PI)+"°","Use the symmetry of the "+fn+" graph and add full turns, then keep the angles between "+lo+"° and "+hi+"°."],sols.map(x=>dec(x)+"°").join(", "));
  }
  // exponential / logarithmic / other: numeric search with exact recognition
  if(!own.numeric)return null;
  const roots=[];const probe=[];for(let e=-6;e<=6;e+=0.05)probe.push(Math.pow(10,e),-Math.pow(10,e));for(let x=-20;x<=20;x+=0.05)probe.push(x);probe.sort((a,b)=>a-b);
  let prev=null;for(const x of probe){let fx;try{fx=f(x)}catch(e){fx=NaN}if(!isFinite(fx)){prev=null;continue}
    if(prev&&prev.f*fx<=0&&isFinite(prev.f)){let l=prev.x,h=x;for(let k=0;k<100;k++){const mm=(l+h)/2;(f(l)*f(mm)<=0)?h=mm:l=mm}const r=(l+h)/2;if(Math.abs(f(r))<1e-6&&!roots.some(z=>Math.abs(z-r)<1e-6*Math.max(1,Math.abs(r))))roots.push(r)}prev={x,f:fx}}
  if(!roots.length)return null;
  const rr=roots.map(r=>Math.abs(r-Math.round(r))<1e-7?Math.round(r):r);
  const lines=["Equation: "+show(L,0)+" = "+show(Rr,0)];
  // exact explanation for a^x = b
  if(L.t==="b"&&L.op==="^"&&L.a.t==="n"&&L.b.t==="v"&&Rr.t==="n")lines.push("Take logarithms of both sides: "+v+" · ln("+fmt(L.a.v)+") = ln("+fmt(Rr.v)+")","So "+v+" = ln("+fmt(Rr.v)+") ÷ ln("+fmt(L.a.v)+")");
  else if(L.t==="fn"&&(L.n==="log"||L.n==="log10")&&L.a.t==="v"&&Rr.t==="n")lines.push("log₁₀ "+v+" = "+fmt(Rr.v)+" means "+v+" = 10^"+fmt(Rr.v));
  else if(L.t==="fn"&&L.n==="ln"&&L.a.t==="v"&&Rr.t==="n")lines.push("ln "+v+" = "+fmt(Rr.v)+" means "+v+" = e^"+fmt(Rr.v));
  else lines.push("This is not a polynomial, so I solved it numerically (sign changes and bisection).");
  rr.forEach(r=>lines.push("Check "+v+" = "+fmt(r)+": left − right ≈ "+dec(f(r))+" ✓"));
  return R("Let’s solve it.",lines,rr.map(r=>v+" = "+fmt(r)+(Number.isInteger(r)?"":" (≈ "+dec(r)+")")).join(", "));
}
function eval_(s){try{return ev(parse(s),{})}catch(e){return NaN}}
/* ══════════════════ 3. SYSTEMS of linear equations (2 or 3 unknowns, Cramer's rule) ══════════════════ */
const det2=(a,b,c,d)=>a*d-b*c;
function det(M){const n=M.length;if(n===1)return M[0][0];if(n===2)return det2(M[0][0],M[0][1],M[1][0],M[1][1]);let s=0;for(let j=0;j<n;j++){const m=M.slice(1).map(r=>r.filter((_,k)=>k!==j));s+=(j%2?-1:1)*M[0][j]*det(m)}return s}
function systems(q){
  let m=mathPart(q).replace(/^(the )?(simultaneous equations?|system of equations?|system)\s*:?\s*/i,"");
  const eqs=m.split(/\s*(?:\band\b|;|\n|,(?=\s*[-+]?\s*\d*\.?\d*\s*[a-z]))\s*/i).map(x=>x.trim()).filter(Boolean);
  if(eqs.length<2||eqs.length>3||!eqs.every(e=>/=/.test(e)))return null;
  let asts;try{asts=eqs.map(e=>{const [l,r]=e.split("=");return [parse(l),parse(r)]})}catch(e){return null}
  const vs=[...new Set(asts.flatMap(([l,r])=>[...vars(l),...vars(r)]))].sort();
  if(vs.length!==eqs.length)return null;
  const rows=[],consts=[];
  for(const [l,r] of asts){
    const f=env=>ev(l,env)-ev(r,env),z={};vs.forEach(v=>z[v]=0);let c0;try{c0=f(z)}catch(e){return null}
    const co=vs.map(v=>{const e=Object.assign({},z,{[v]:1});return f(e)-c0});
    const test={};vs.forEach((v,i)=>test[v]=i+2.5);const pred=co.reduce((s,c,i)=>s+c*test[vs[i]],c0);if(Math.abs(f(test)-pred)>1e-7)return null; // not linear
    rows.push(co);consts.push(-c0);
  }
  const D=det(rows);const label=(r,c)=>r.map((x,i)=>(x===0?"":(x<0?"−":(i&&r.slice(0,i).some(y=>y!==0)?"+":""))+(Math.abs(x)===1?"":fmt(Math.abs(x)))+vs[i]) ).filter(Boolean).join(" ").replace(/\+ /g,"+ ")+" = "+fmt(c);
  const lines=eqs.map((e,i)=>"("+(i+1)+") "+rowStr(rows[i],consts[i],vs));
  if(Math.abs(D)<1e-9){
    // rank test by elimination
    const A=rows.map((r,i)=>r.concat(consts[i]));const n=A.length;let rank=0;const B=A.map(r=>r.slice());
    for(let c=0,r=0;c<n&&r<n;c++){let p=r;for(let i=r;i<n;i++)if(Math.abs(B[i][c])>Math.abs(B[p][c]))p=i;if(Math.abs(B[p][c])<1e-9)continue;[B[r],B[p]]=[B[p],B[r]];for(let i=r+1;i<n;i++){const k=B[i][c]/B[r][c];for(let j=c;j<=n;j++)B[i][j]-=k*B[r][j]}r++;rank++}
    const incons=B.some(r=>r.slice(0,n).every(x=>Math.abs(x)<1e-9)&&Math.abs(r[n])>1e-9);
    lines.push("The determinant of the coefficients is 0, so there is no single solution.");
    return R("Let’s solve the system.",lines,incons?"No solution (the equations contradict each other).":"Infinitely many solutions (the equations are dependent).");
  }
  lines.push("Cramer’s rule: D = determinant of the coefficients = "+fmt(D));
  const sol=[];vs.forEach((v,j)=>{const M=rows.map((r,i)=>r.map((x,k)=>k===j?consts[i]:x));const Dj=det(M);sol.push(Dj/D);lines.push("D"+v+" = "+fmt(Dj)+" → "+v+" = D"+v+" ÷ D = "+fmt(Dj/D))});
  rows.forEach((r,i)=>{const lhs=r.reduce((s,c,k)=>s+c*sol[k],0);if(Math.abs(lhs-consts[i])>1e-6)throw new Error("verify")});
  lines.push("Check: substituting back satisfies every equation ✓");
  return R("Let’s solve the system step by step.",lines,vs.map((v,i)=>v+" = "+fmt(sol[i])).join(", "));
}
function rowStr(r,c,vs){let s="";r.forEach((x,i)=>{if(x===0)return;const a=Math.abs(x);s+=(s?(x<0?" − ":" + "):(x<0?"−":""))+(a===1?"":fmt(a))+vs[i]});return (s||"0")+" = "+fmt(c)}
/* ══════════════════ 4. ALGEBRA: expand, factorise, simplify ══════════════════ */
function algebra(q){
  const lq=norm(q);const want=/\bexpand\b/.test(lq)?"expand":/\bfactori[sz]e\b|\bfactor\b/.test(lq)?"factor":/\bsimplify\b/.test(lq)?"simplify":null;
  if(!want)return null;
  const m=mathPart(q);let a;try{a=parse(m)}catch(e){return null}
  const vs=[...vars(a)];if(vs.length!==1){ // numeric simplify of surds
    return null}
  const v=vs[0],p=toPoly(a,v);if(!p)return null;const pc=P.clean(p);
  if(want==="expand"||want==="simplify"){
    return R(want==="expand"?"Let’s expand it.":"Let’s simplify it.",["Original: "+show(a,0),"Multiply out the brackets and collect like terms."],polyStr(pc,v));
  }
  // factorise: common factor, then roots
  const d=P.deg(pc);const rs=rootsOf(pc);const lead=pc[d];
  const ints=rs.every(r=>Math.abs(r*(frac(r)?frac(r)[1]:1)-Math.round(r*(frac(r)?frac(r)[1]:1)))<1e-9);
  if(d<1||rs.length!==d||!ints)return R("Factorising",["The expression "+polyStr(pc,v)+" does not factorise into brackets with rational numbers."],"cannot be factorised further over the rational numbers");
  const parts=rs.map(r=>{const f=frac(r);if(f&&f[1]!==1)return "("+f[1]+v+(r<0?" + "+(-f[0]):" − "+f[0])+")";return "("+v+(r<0?" + "+fmt(-r):" − "+fmt(r))+")"});
  let cf=lead;rs.forEach(r=>{const f=frac(r);if(f&&f[1]!==1)cf/=f[1]});
  const out=(Math.abs(cf-1)<1e-9?"":(Math.abs(cf+1)<1e-9?"−":fmt(cf)))+parts.join("");
  const chk=P.clean(toPoly(parse(out.replace(/−/g,"-")),v)||{});
  if(JSON.stringify(chk)!==JSON.stringify(pc))return null;
  const lines=["Look for two numbers whose product is the constant term and whose sum is the coefficient of "+v+" (for a = 1).","Roots of "+polyStr(pc,v)+" = 0 are "+rs.map(r=>v+" = "+fmt(r)).join(", ")+", so the factors are "+parts.join(" and "),"Check: expanding "+out+" gives "+polyStr(pc,v)+" ✓"];
  return R("Let’s factorise it.",lines,out);
}
/* ══════════════════ 5. CALCULUS: derivatives (any combination), limits ══════════════════ */
const N0={t:"n",v:0},N1={t:"n",v:1},num=v=>({t:"n",v}),B=(op,a,b)=>({t:"b",op,a,b});
function D(a,x,rules){
  switch(a.t){
    case "n":case "c":return N0;
    case "v":return a.n===x?N1:N0;
    case "neg":return {t:"neg",a:D(a.a,x,rules)};
    case "b":{
      const da=D(a.a,x,rules),db=D(a.b,x,rules);
      if(a.op==="+"||a.op==="-")return B(a.op,da,db);
      if(a.op==="*"){if(!hasVar(a.a,x)||!hasVar(a.b,x)){rules.add(!hasVar(a.a,x)||!hasVar(a.b,x)?"constant multiple rule":"");}else rules.add("product rule");return B("+",B("*",da,a.b),B("*",a.a,db))}
      if(a.op==="/"){if(hasVar(a.b,x))rules.add("quotient rule");return B("/",B("-",B("*",da,a.b),B("*",a.a,db)),B("^",a.b,num(2)))}
      if(a.op==="^"){
        if(!hasVar(a.b,x)){rules.add("power rule");if(a.a.t!=="v")rules.add("chain rule");return B("*",B("*",a.b,B("^",a.a,B("-",a.b,N1))),da)}
        if(!hasVar(a.a,x)){rules.add("exponential rule");return B("*",B("*",a,a.a.t==="c"?N1:{t:"fn",n:"ln",a:a.a}),db)}
        rules.add("logarithmic differentiation");return B("*",a,D(B("*",a.b,{t:"fn",n:"ln",a:a.a}),x,rules));
      }}
    case "fn":{const d=D(a.a,x,rules),u=a.a;if(u.t!=="v")rules.add("chain rule");
      const outer={sin:{t:"fn",n:"cos",a:u},cos:{t:"neg",a:{t:"fn",n:"sin",a:u}},tan:B("/",N1,B("^",{t:"fn",n:"cos",a:u},num(2))),
        ln:B("/",N1,u),log:B("/",N1,B("*",u,{t:"fn",n:"ln",a:num(10)})),log10:B("/",N1,B("*",u,{t:"fn",n:"ln",a:num(10)})),sqrt:B("/",N1,B("*",num(2),{t:"fn",n:"sqrt",a:u})),exp:{t:"fn",n:"exp",a:u},
        sinh:{t:"fn",n:"cosh",a:u},cosh:{t:"fn",n:"sinh",a:u},asin:B("/",N1,{t:"fn",n:"sqrt",a:B("-",N1,B("^",u,num(2)))}),acos:{t:"neg",a:B("/",N1,{t:"fn",n:"sqrt",a:B("-",N1,B("^",u,num(2)))})},atan:B("/",N1,B("+",N1,B("^",u,num(2))))}[a.n];
      if(!outer)throw new Error("fn");return B("*",outer,d)}
    case "f":throw new Error("fact");
  }
}
function simp(a){
  if(a.t==="n"||a.t==="v"||a.t==="c")return a;
  if(a.t==="neg"){const x=simp(a.a);return x.t==="n"?num(-x.v):x.t==="neg"?x.a:{t:"neg",a:x}}
  if(a.t==="fn"){const x=simp(a.a);if(x.t==="n"&&!(a.n==="ln"&&x.v<=0))try{const v=ev({t:"fn",n:a.n,a:x},{});if(Math.abs(v-Math.round(v))<1e-12||frac(v))return num(v)}catch(e){}return {t:"fn",n:a.n,a:x}}
  if(a.t==="b"){
    let x=simp(a.a),y=simp(a.b);const nn=x.t==="n"&&y.t==="n";
    if(nn&&a.op!=="^"||(nn&&a.op==="^"&&Number.isInteger(y.v)&&Math.abs(y.v)<20)){const v=ev({t:"b",op:a.op,a:x,b:y},{});if(isFinite(v))return num(v)}
    if(a.op==="+"){if(x.t==="n"&&x.v===0)return y;if(y.t==="n"&&y.v===0)return x;if(y.t==="neg")return simp(B("-",x,y.a))}
    if(a.op==="-"){if(y.t==="n"&&y.v===0)return x;if(x.t==="n"&&x.v===0)return simp({t:"neg",a:y});if(y.t==="neg")return simp(B("+",x,y.a))}
    if(a.op==="*"){
      {const fs=[];const fl=n=>{if(n.t==="b"&&n.op==="*"){fl(n.a);fl(n.b)}else fs.push(n)};fl(x);fl(y);
       let c=1,others=[],neg=false;fs.forEach(f=>{if(f.t==="n")c*=f.v;else if(f.t==="neg"){neg=!neg;others.push(f.a)}else others.push(f)});
       if(neg)c=-c;
       if(!fs.some(f=>f.t==="b"&&f.op==="/")&&(fs.length>2||(fs.length===2&&fs.filter(f=>f.t==="n").length===2))){const rank=f=>(f.t==="v"||(f.t==="b"&&f.op==="^"&&f.a.t==="v"))?0:1;others=others.map((f,i)=>({f,i})).sort((p,q)=>rank(p.f)-rank(q.f)||p.i-q.i).map(o=>o.f);
         if(c===0)return N0;let out=others.length?others.reduce((acc,f)=>acc?B("*",acc,f):f,null):null;
         if(!out)return num(c);if(c===-1)return {t:"neg",a:out};if(c!==1)out=B("*",num(c),out);return out}}
      if((x.t==="n"&&x.v===0)||(y.t==="n"&&y.v===0))return N0;if(x.t==="n"&&x.v===1)return y;if(y.t==="n"&&y.v===1)return x;
      if(x.t==="n"&&x.v===-1)return simp({t:"neg",a:y});if(y.t==="n"&&y.v===-1)return simp({t:"neg",a:x});
      if(y.t==="n"&&x.t!=="n")return simp(B("*",y,x));
      if(x.t==="neg")return simp({t:"neg",a:B("*",x.a,y)});if(y.t==="neg")return simp({t:"neg",a:B("*",x,y.a)});
      if(x.t==="n"&&y.t==="b"&&y.op==="*"&&y.a.t==="n")return simp(B("*",num(x.v*y.a.v),y.b));
      if(x.t==="b"&&x.op==="*"&&x.a.t==="n"&&y.t!=="n")return simp(B("*",x.a,B("*",x.b,y)));
      if(x.t==="b"&&x.op==="/"&&x.a.t==="n"&&x.a.v===1&&y.t!=="n")return simp(B("/",y,x.b));
    }
    if(a.op==="/"){if(y.t==="n"&&y.v===1)return x;if(x.t==="n"&&x.v===0)return N0;
      {const pw=n=>n.t==="v"?{v:n.n,p:1}:(n.t==="b"&&n.op==="^"&&n.a.t==="v"&&n.b.t==="n"?{v:n.a.n,p:n.b.v}:null);const dn=pw(y);
       if(dn){let k=null,vv=null;if(x.t==="v"){k=1;vv=pw(x)}else if(x.t==="b"&&x.op==="*"&&x.a.t==="n"&&x.b.t==="v"){k=x.a.v;vv=pw(x.b)}
         if(vv&&vv.v===dn.v&&dn.p>vv.p){const rest=dn.p-vv.p,den=rest===1?{t:"v",n:dn.v}:B("^",{t:"v",n:dn.v},num(rest));return simp(B("/",num(k),den))}}}
      if(x.t==="b"&&x.op==="*"&&x.a.t==="n"&&y.t==="n"&&y.v!==0)return simp(B("*",num(x.a.v/y.v),x.b));
      if(x.t==="b"&&x.op==="*"&&x.a.t==="n"&&y.t==="b"&&y.op==="*"&&y.a.t==="n")return simp(B("/",B("*",num(x.a.v/y.a.v),x.b),y.b));
      if(x.t==="b"&&x.op==="/"&&false)return a}
    if(a.op==="^"){if(y.t==="n"&&y.v===1)return x;if(y.t==="n"&&y.v===0)return N1;if(x.t==="b"&&x.op==="^"&&x.b.t==="n"&&y.t==="n")return simp(B("^",x.a,num(x.b.v*y.v)))}
    return B(a.op,x,y);
  }
  return a;
}
const simpAll=a=>{let p=null,c=a,i=0;while(i++<8){const n=simp(c);if(show(n,0)===p)return n;p=show(n,0);c=n}return c};
function derivative(q){
  const lq=norm(q);
  if(!/(differentiate|derivative|d\s*\/\s*d[a-z]|dy\s*\/\s*dx|gradient of|rate of change of)/.test(lq))return null;
  if(/(second derivative|d2|d\^2)/.test(lq)){/* handled below */}
  let body=String(q).replace(/^(please\s+)?(find|calculate|compute|determine|what is|evaluate)?\s*(the\s+)?(second\s+)?(derivative|differentiate)\s*(of|:)?\s*/i,"").replace(/^d\s*\/\s*d([a-z])\s*(of)?\s*/i,"").replace(/^dy\s*\/\s*dx\s*(of|for|if|when)?\s*/i,"").replace(/^with respect to ([a-z])\s*/i,"").replace(/^y\s*=\s*/i,"").replace(/\s*(with respect to|wrt|w\.r\.t\.?)\s*([a-z])\s*$/i,"").replace(/[?]+\s*$/,"").trim();
  const second=/second derivative|d\^?2/.test(lq);
  const at=body.match(/\s*(?:at|when)\s+([a-z])\s*=\s*(-?[\d.]+)\s*$/i);let pt=null;if(at){pt={v:at[1],x:+at[2]};body=body.slice(0,at.index).trim()}
  let a;try{a=parse(body)}catch(e){return null}
  const vs=[...vars(a)];const x=vs.length===1?vs[0]:(vs.indexOf("x")>-1?"x":null);if(!x||vs.some(v=>v!==x))return null;
  const rules=new Set();let d;try{d=D(a,x,rules)}catch(e){return null}
  let s=simpAll(d);
  const lines=["Function: f("+x+") = "+show(a,0)];
  const rl=[...rules].filter(Boolean);if(!rl.length)rl.push("sum rule");
  lines.push("Rules used: "+rl.join(", "));
  lines.push("Differentiate term by term"+(rl.indexOf("chain rule")>-1?" (multiply by the derivative of the inner function)":"")+".");
  let ans=show(s,0);
  const chk=(F,pt0)=>{try{const h=1e-5;return (ev(F,{[x]:pt0+h})-ev(F,{[x]:pt0-h}))/(2*h)}catch(e){return NaN}};
  for(const t of [0.7,1.3,2.1]){let want=chk(a,t),got;try{got=ev(s,{[x]:t})}catch(e){got=NaN}if(isFinite(want)&&isFinite(got)&&Math.abs(want-got)>1e-3*Math.max(1,Math.abs(want)))return null}
  lines.push("f′("+x+") = "+ans);
  if(second){const d2=simpAll(D(s,x,new Set()));lines.push("Differentiate again: f″("+x+") = "+show(d2,0));ans=show(d2,0)}
  lines.push("Check: compared with a numerical derivative at three points ✓");
  if(pt){const v=ev(second?simpAll(D(s,x,new Set())):s,{[x]:pt.x});lines.push("At "+x+" = "+fmt(pt.x)+": value = "+fmt(v));ans+="  →  "+fmt(v)+" at "+x+" = "+fmt(pt.x)}
  return R("Let’s differentiate.",lines,(second?"f″("+x+") = ":"f′("+x+") = ")+ans.split("  →  ")[0]+(ans.includes("→")?"  →  "+ans.split("  →  ")[1]:""));
}
function limit(q){
  const lq=norm(q);if(!/\blim(it)?\b/.test(lq))return null;
  const mm=String(q).match(/lim(?:it)?\s*(?:of)?\s*(.+?)\s*(?:as|when)\s*([a-z])\s*(?:→|->|approaches|tends to|goes to|=)\s*(-?[\d.]+|∞|infinity|-∞|-infinity)/i)||String(q).match(/lim\s*([a-z])\s*(?:→|->)\s*(-?[\d.]+|∞|infinity)\s*(.+)/i);
  if(!mm)return null;let body,x,toS;
  if(mm.length===4&&/^[a-z]$/i.test(mm[1])&&!/[a-z]/i.test(mm[2].replace(/infinity/i,""))){x=mm[1];toS=mm[2];body=mm[3]}else{body=mm[1];x=mm[2];toS=mm[3]}
  body=body.replace(/^of\s+/i,"");let a;try{a=parse(body)}catch(e){return null}
  const inf=/∞|infinity/i.test(toS),neg=/^-/.test(toS),to=inf?(neg?-1:1)*Infinity:+toS;
  const f=t=>{try{return ev(a,{[x]:t})}catch(e){return NaN}};
  const lines=["Find the limit of "+show(a,0)+" as "+x+" → "+(inf?(neg?"−∞":"∞"):fmt(to))];
  let val;
  if(inf){const xs=[1e3,1e5,1e7].map(s=>f(neg?-s:s));val=xs[2];lines.push("Try very large values of "+x+": "+xs.map(fmt).join(", ")+" …");if(!isFinite(val)||Math.abs(xs[2]-xs[1])>1e-3*Math.max(1,Math.abs(xs[2])))return R("Limit",lines.concat("The values grow without settling."),"the limit does not exist (it goes to ±∞)")}
  else{
    const direct=f(to);if(isFinite(direct)){val=direct;lines.push("Substitute "+x+" = "+fmt(to)+" directly: "+fmt(direct)+" (no problem, so the limit equals this value).")}
    else{
      lines.push("Direct substitution gives an undefined form (such as 0/0), so we look at values close to "+fmt(to)+":");
      const L=[1e-3,1e-5,1e-7].map(h=>f(to-h)),Rr=[1e-3,1e-5,1e-7].map(h=>f(to+h));
      lines.push("From the left: "+L.map(fmt).join(", ")+"  ·  From the right: "+Rr.map(fmt).join(", "));
      if(!isFinite(L[2])||!isFinite(Rr[2])||Math.abs(L[2]-Rr[2])>1e-3*Math.max(1,Math.abs(L[2])))return R("Limit",lines,"the limit does not exist (left and right values differ or blow up)");
      val=(L[2]+Rr[2])/2;
      const p=toPoly(a.t==="b"&&a.op==="/"?a.a:a,x),q2=a.t==="b"&&a.op==="/"?toPoly(a.b,x):null;
      if(p&&q2&&Math.abs(P.val(p,to))<1e-9&&Math.abs(P.val(q2,to))<1e-9)lines.push("Numerator and denominator are both 0 at "+x+" = "+fmt(to)+", so they share a factor ("+x+(to<0?" + "+fmt(-to):" − "+fmt(to))+"). Cancel it and substitute again.");
      if(/sin/.test(body)&&to===0)lines.push("This uses the standard limit sin(x)/x → 1 as x → 0.");
    }
  }
  const r=Math.abs(val-Math.round(val))<1e-5?Math.round(val):val;
  return R("Let’s find the limit.",lines,fmt(Math.abs(r-val)<1e-5?r:val));
}
/* ══════════════════ 6. STATISTICS ══════════════════ */
function stats(q){
  const lq=norm(q);const kind=/standard deviation|std dev|\bsd\b/.test(lq)?"sd":/variance/.test(lq)?"var":/\bmedian\b/.test(lq)?"median":/\bmode\b/.test(lq)?"mode":/\b(mean|average)\b/.test(lq)&&!/speed|velocity|rate/.test(lq)?"mean":/\brange\b/.test(lq)?"range":/\bquartile|interquartile|iqr\b/.test(lq)?"iqr":null;
  if(!kind)return null;
  const tail=String(q).replace(/^.*?\b(of|for|in|:)\b\s*/i,"");const xs=nums(tail.replace(/\bfrom\b.*$/i,""));
  if(xs.length<2)return null;
  const n=xs.length,sum=xs.reduce((a,b)=>a+b,0),mean=sum/n,sorted=xs.slice().sort((a,b)=>a-b);
  const med=n%2?sorted[(n-1)/2]:(sorted[n/2-1]+sorted[n/2])/2;
  const ssd=xs.reduce((a,b)=>a+(b-mean)*(b-mean),0),vp=ssd/n,vs=n>1?ssd/(n-1):NaN;
  const lines=["Data ("+n+" values): "+xs.map(fmt).join(", ")];
  if(kind==="mean")return R("Let’s find the mean.",lines.concat("Add the values: "+xs.map(fmt).join(" + ")+" = "+fmt(sum),"Divide by how many there are: "+fmt(sum)+" ÷ "+n),"mean = "+fmt(mean));
  if(kind==="median")return R("Let’s find the median.",lines.concat("Put them in order: "+sorted.map(fmt).join(", "),n%2?"With "+n+" values (odd) the median is the middle one.":"With "+n+" values (even) the median is the average of the two middle values."),"median = "+fmt(med));
  if(kind==="mode"){const c={};xs.forEach(x=>c[x]=(c[x]||0)+1);const mx=Math.max(...Object.values(c)),ms=Object.keys(c).filter(k=>c[k]===mx).map(Number);return R("Let’s find the mode.",lines.concat("Count how often each value appears: "+Object.keys(c).map(k=>k+" × "+c[k]).join(", ")),mx===1?"no mode (every value appears once)":"mode = "+ms.map(fmt).join(", "))}
  if(kind==="range")return R("Let’s find the range.",lines.concat("Largest − smallest = "+fmt(sorted[n-1])+" − "+fmt(sorted[0])),"range = "+fmt(sorted[n-1]-sorted[0]));
  if(kind==="iqr"){const qf=(p)=>{const h=(n-1)*p,lo=Math.floor(h);return sorted[lo]+(h-lo)*((sorted[lo+1]!==undefined?sorted[lo+1]:sorted[lo])-sorted[lo])};const q1=qf(.25),q3=qf(.75);return R("Quartiles",lines.concat("Q1 = "+fmt(q1)+", median = "+fmt(med)+", Q3 = "+fmt(q3)),"IQR = Q3 − Q1 = "+fmt(q3-q1))}
  const sample=/sample/.test(lq),useV=sample?vs:vp;
  lines.push("Mean = "+fmt(mean),"Deviations squared: "+xs.map(x=>"("+fmt(x)+"−"+fmt(mean)+")² = "+fmt((x-mean)*(x-mean))).slice(0,8).join(", ")+(n>8?", …":""),"Sum of squared deviations = "+fmt(ssd));
  lines.push("Population variance σ² = "+fmt(ssd)+" ÷ "+n+" = "+fmt(vp),"Sample variance s² = "+fmt(ssd)+" ÷ "+(n-1)+" = "+fmt(vs));
  if(kind==="var")return R("Let’s find the variance.",lines,(sample?"sample variance s² = ":"population variance σ² = ")+fmt(useV)+(sample?"":"  (sample variance s² = "+fmt(vs)+")"));
  return R("Let’s find the standard deviation.",lines.concat("Standard deviation = √variance"),(sample?"sample standard deviation s = ":"population standard deviation σ = ")+fmt(Math.sqrt(useV))+(Math.sqrt(useV)%1?" (≈ "+dec(Math.sqrt(useV))+")":"")+(sample?"":"  (sample s = "+dec(Math.sqrt(vs))+")"));
}
/* ══════════════════ 7. COMBINATORICS and PROBABILITY ══════════════════ */
const fact=n=>{let r=1;for(let i=2;i<=n;i++)r*=i;return r};
function combi(q){
  const lq=norm(q);let m;
  if((m=lq.match(/(\d+)\s*(?:c|choose)\s*(\d+)/)||lq.match(/\bc\((\d+)\s*,\s*(\d+)\)/)||lq.match(/combinations? of (\d+)(?: objects| items| things)?(?: taken| chosen| at a time)?\s*(\d+)/)||lq.match(/choose (\d+) (?:from|out of) (\d+)/)&&null)){
    const n=+m[1],r=+m[2];if(r>n||n>170)return null;const v=fact(n)/(fact(r)*fact(n-r));
    return R("Let’s count the combinations.",["Order does not matter, so use C(n, r) = n! ÷ (r!(n − r)!)","C("+n+", "+r+") = "+n+"! ÷ ("+r+"! × "+(n-r)+"!)"],fmt(Math.round(v)));
  }
  if((m=lq.match(/(\d+)\s*p\s*(\d+)/)||lq.match(/\bp\((\d+)\s*,\s*(\d+)\)/)||lq.match(/permutations? of (\d+)(?: objects| items| things)?(?: taken| chosen| at a time)?\s*(\d+)/))){
    const n=+m[1],r=+m[2];if(r>n||n>170)return null;const v=fact(n)/fact(n-r);
    return R("Let’s count the arrangements.",["Order matters, so use P(n, r) = n! ÷ (n − r)!","P("+n+", "+r+") = "+n+"! ÷ "+(n-r)+"!"],fmt(Math.round(v)));
  }
  if((m=lq.match(/(\d+)\s*!/)||lq.match(/factorial of (\d+)/)||lq.match(/^(?:what is |calculate )?(\d+) factorial/))){const n=+m[1];if(n>170)return null;
    return R("Factorial",[n+"! = "+(n>1?Array.from({length:Math.min(n,8)},(_,i)=>n-i).join(" × ")+(n>8?" × … × 1":""):"1")],fmt(fact(n)))}
  return null;
}
function probability(q){
  const lq=norm(q);if(!/probabilit|chance|likelihood|odds/.test(lq))return null;
  const L=[];let p=null;
  const card=lq.match(/(ace|king|queen|jack|heart|spade|club|diamond|red card|black card|face card|number card|red|black)s?/);
  if(/(card|deck|52)/.test(lq)&&card){
    const k={ace:4,king:4,queen:4,jack:4,heart:13,spade:13,club:13,diamond:13,"red card":26,"black card":26,"face card":12,"number card":36,red:26,black:26}[card[1]];
    p=[k,52];L.push("A standard deck has 52 cards; "+k+" of them are "+card[0]+(card[0].endsWith("s")?"":"s")+".","Probability = favourable ÷ total = "+k+" ÷ 52");
  }
  else if(/(die|dice)/.test(lq)){
    const two=/two (dice|dies)|2 dice|sum/.test(lq);
    if(two){const m=lq.match(/sum (?:of |is |equals |= )?(\d+)/);if(m){const s=+m[1];let c=0;for(let a=1;a<=6;a++)for(let b=1;b<=6;b++)if(a+b===s)c++;p=[c,36];L.push("Two dice have 6 × 6 = 36 equally likely outcomes.","Outcomes with a sum of "+s+": "+c)}}
    else{let k=null,txt="";const mm=lq.match(/(?:a |an )?(\d)\b/);
      if(/even/.test(lq)){k=3;txt="even numbers (2, 4, 6)"}else if(/odd/.test(lq)){k=3;txt="odd numbers (1, 3, 5)"}else if(/prime/.test(lq)){k=3;txt="prime numbers (2, 3, 5)"}else if(/greater than (\d)/.test(lq)){const g=+lq.match(/greater than (\d)/)[1];k=6-g;txt="numbers greater than "+g}else if(/less than (\d)/.test(lq)){const g=+lq.match(/less than (\d)/)[1];k=g-1;txt="numbers less than "+g}else if(mm){k=1;txt="the number "+mm[1]}
      if(k!=null){p=[k,6];L.push("A die has 6 equally likely faces; "+k+" are "+txt+".")}}
  }
  else if(/(coin|head|tail)/.test(lq)){
    const n=(lq.match(/(\d+)\s*(?:times|tosses|flips|coins)/)||[])[1],atl=lq.match(/at least one (head|tail)/);
    if(atl&&n){p=[Math.pow(2,+n)-1,Math.pow(2,+n)];L.push("P(at least one "+atl[1]+") = 1 − P(none) = 1 − (1/2)^"+n)}
    else if(/head and a (\d)|head and (\d)|six|a (\d)/.test(lq)&&/(die|dice|six|\d)/.test(lq)&&/head|tail/.test(lq)){p=[1,12];L.push("The coin and the die are independent.","P(head) = 1/2 and P(the stated die face) = 1/6","Multiply: 1/2 × 1/6")}
    else if(n){const k=+n;p=[1,Math.pow(2,k)];L.push("Each toss is 1/2 and the tosses are independent: (1/2)^"+k)}
    else {p=[1,2];L.push("A fair coin has 2 equally likely outcomes.")}
  }
  if(!p)return null;
  const g=gcd(p[0],p[1]),num_=p[0]/g,den=p[1]/g;
  return R("Let’s work out the probability.",L,num_+"/"+den+" ≈ "+dec(p[0]/p[1])+"  ("+dec(100*p[0]/p[1])+"%)");
}
const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b]}return a};
/* ══════════════════ 8. NUMBER THEORY ══════════════════ */
function primeFactors(n){const f=[];for(let p=2;p*p<=n;p++)while(n%p===0){f.push(p);n/=p}if(n>1)f.push(n);return f}
function numbers(q){
  const lq=norm(q);const ns=nums(q).map(Math.abs).filter(Number.isInteger);let m;
  if(/\b(gcd|hcf|highest common factor|greatest common (divisor|factor))\b/.test(lq)&&ns.length>=2){const g=ns.reduce(gcd);return R("Let’s find the HCF (GCD).",ns.map(n=>n+" = "+primeFactors(n).join(" × ")).concat("Multiply the prime factors they share."),"HCF = "+g)}
  if(/\b(lcm|lowest common multiple|least common multiple)\b/.test(lq)&&ns.length>=2){const l=ns.reduce((a,b)=>a/gcd(a,b)*b);return R("Let’s find the LCM.",ns.map(n=>n+" = "+primeFactors(n).join(" × ")).concat("Take each prime at its highest power."),"LCM = "+l)}
  if((m=lq.match(/is (\d+) (?:a )?prime/))||(m=lq.match(/(\d+) (?:is )?prime or composite/))){const n=+m[1],f=primeFactors(n);return R("Prime test",["Try dividing by primes up to √"+n+" ≈ "+Math.floor(Math.sqrt(n))+"."],n>1&&f.length===1?n+" is prime":n+" is not prime ("+n+" = "+f.join(" × ")+")")}
  if((m=lq.match(/prime factori[sz]ation of (\d+)/)||lq.match(/factori[sz]e (\d+)/)||lq.match(/prime factors of (\d+)/))){const n=+m[1],f=primeFactors(n);const c={};f.forEach(p=>c[p]=(c[p]||0)+1);return R("Prime factorisation",["Divide repeatedly by the smallest prime that fits: "+f.join(" × ")],n+" = "+Object.keys(c).map(p=>p+(c[p]>1?sup(c[p]):"")).join(" × "))}
  if((m=lq.match(/factors of (\d+)/))){const n=+m[1],fs=[];for(let i=1;i<=n;i++)if(n%i===0)fs.push(i);return R("Factors",["Test each number from 1 to "+n+"."],fs.join(", "))}
  if((m=lq.match(/(?:simplify|rationali[sz]e)\s*(?:the\s*)?(?:square root of|sqrt|√)\s*\(?(\d+)\)?/))){const n=+m[1];let out=1,inn=n;for(let p=2;p*p<=inn;p++)while(inn%(p*p)===0){out*=p;inn/=p*p}return R("Simplify the surd",["Write "+n+" = "+primeFactors(n).join(" × ")+" and take out pairs: √"+n+" = "+(out>1?out:"")+(inn>1?"√"+inn:"")],(inn===1?String(out):(out>1?out:"")+"√"+inn)+"  (≈ "+dec(Math.sqrt(n))+")")}
  return null;
}
/* ══════════════════ 9. SEQUENCES and SERIES ══════════════════ */
function sequences(q){
  const lq=norm(q);if(!/(sequence|series|term|progression|\bap\b|\bgp\b|sum of the first|sum to infinity|nth)/.test(lq))return null;
  const m=q.match(/(\d+)(?:st|nd|rd|th)\s*term/i)||q.match(/term\s*(?:number\s*)?(\d+)/i),sm=q.match(/(?:first|sum of|to)\s*(\d+)\s*terms/i)||q.match(/sum of the first (\d+)/i);
  const listPart=q.replace(/(\d+)(st|nd|rd|th)\s*term/ig,"").replace(/first\s*\d+\s*terms/ig,"").replace(/to\s*\d+\s*terms/ig,"").replace(/sum of the first \d+/ig,"");
  const xs=nums(listPart.replace(/^[^\d-]*/,"")).slice(0,12);if(xs.length<3)return null;
  const d=xs[1]-xs[0],r=xs[1]/xs[0];const isAP=xs.every((x,i)=>i===0||Math.abs(x-xs[i-1]-d)<1e-9),isGP=xs[0]!==0&&xs.every((x,i)=>i===0||Math.abs(x/xs[i-1]-r)<1e-9);
  if(!isAP&&!isGP)return null;const a=xs[0];const lines=["Sequence: "+xs.map(fmt).join(", ")+" …"];
  if(isAP&&!(isGP&&r===1&&false)&&(isAP&&(!isGP||d===0))){
    lines.push("Common difference d = "+fmt(xs[1])+" − "+fmt(xs[0])+" = "+fmt(d)+" (arithmetic progression)");
    if(m){const n=+m[1],t=a+(n-1)*d;lines.push("nth term: Tₙ = a + (n − 1)d = "+fmt(a)+" + ("+n+" − 1)×"+fmt(d));return R("Arithmetic progression",lines,"T"+n+" = "+fmt(t))}
    const n=sm?+sm[1]:xs.length,S=n/2*(2*a+(n-1)*d);lines.push("Sum: Sₙ = n/2 × (2a + (n − 1)d) = "+n+"/2 × (2×"+fmt(a)+" + ("+n+" − 1)×"+fmt(d)+")");return R("Arithmetic progression",lines,"S"+n+" = "+fmt(S));
  }
  lines.push("Common ratio r = "+fmt(xs[1])+" ÷ "+fmt(xs[0])+" = "+fmt(r)+" (geometric progression)");
  if(/infinity|infinite|∞/.test(lq)){if(Math.abs(r)>=1)return R("Geometric series",lines.concat("|r| ≥ 1, so the series does not converge."),"no sum to infinity");return R("Geometric series",lines.concat("Sum to infinity S∞ = a ÷ (1 − r) = "+fmt(a)+" ÷ (1 − "+fmt(r)+")"),"S∞ = "+fmt(a/(1-r)))}
  if(m){const n=+m[1],t=a*Math.pow(r,n-1);lines.push("nth term: Tₙ = a·rⁿ⁻¹ = "+fmt(a)+" × "+fmt(r)+"^"+(n-1));return R("Geometric progression",lines,"T"+n+" = "+fmt(t))}
  const n=sm?+sm[1]:xs.length,S=r===1?a*n:a*(Math.pow(r,n)-1)/(r-1);lines.push("Sum: Sₙ = a(rⁿ − 1) ÷ (r − 1) = "+fmt(a)+"("+fmt(r)+"^"+n+" − 1) ÷ ("+fmt(r)+" − 1)");return R("Geometric progression",lines,"S"+n+" = "+fmt(S));
}
/* ══════════════════ 10. MATRICES and VECTORS ══════════════════ */
function parseMatrices(q){const out=[];const re=/\[\s*(\[[^\]]*\](?:\s*,\s*\[[^\]]*\])*)\s*\]/g;let m;while((m=re.exec(q))){const rows=m[1].match(/\[[^\]]*\]/g).map(r=>nums(r));if(rows.every(r=>r.length===rows[0].length))out.push(rows)}return out}
const mstr=M=>M.map(r=>"[ "+r.map(fmt).join("  ")+" ]").join("\n");
function inv(M){const n=M.length,A=M.map((r,i)=>r.concat(Array.from({length:n},(_,j)=>+(i===j))));for(let c=0;c<n;c++){let p=c;for(let i=c;i<n;i++)if(Math.abs(A[i][c])>Math.abs(A[p][c]))p=i;if(Math.abs(A[p][c])<1e-12)return null;[A[c],A[p]]=[A[p],A[c]];const d=A[c][c];A[c]=A[c].map(x=>x/d);for(let i=0;i<n;i++)if(i!==c){const k=A[i][c];A[i]=A[i].map((x,j)=>x-k*A[c][j])}}return A.map(r=>r.slice(n))}
function matrices(q){
  const lq=norm(q);const Ms=parseMatrices(q);if(!Ms.length||!/(matrix|matrices|determinant|inverse|transpose|multiply|product|trace|\bplus\b|\badd\b|\bminus\b|subtract)/.test(lq))return null;
  const A=Ms[0],B=Ms[1];
  if(/determinant|\bdet\b/.test(lq)&&A.length===A[0].length){const d=det(A);const ls=["Matrix:\n"+mstr(A)];if(A.length===2)ls.push("For [[a, b], [c, d]] the determinant is ad − bc = "+fmt(A[0][0])+"×"+fmt(A[1][1])+" − "+fmt(A[0][1])+"×"+fmt(A[1][0]));else ls.push("Expand along the first row (cofactor expansion).");return R("Let’s find the determinant.",ls,"det = "+fmt(d))}
  if(/inverse/.test(lq)&&A.length===A[0].length){const d=det(A);if(Math.abs(d)<1e-12)return R("Inverse",["The determinant is 0, so the matrix has no inverse."],"singular matrix (no inverse)");const I=inv(A);const ls=["Matrix:\n"+mstr(A),"Determinant = "+fmt(d)+" (not zero, so the inverse exists)"];if(A.length===2)ls.push("For 2×2: A⁻¹ = 1/det × [[d, −b], [−c, a]]");else ls.push("Use row operations (Gauss–Jordan) on [A | I].");
    const chk=A.map((r,i)=>I[0].map((_,j)=>r.reduce((s,x,k)=>s+x*I[k][j],0)));if(!chk.every((r,i)=>r.every((x,j)=>Math.abs(x-(i===j))<1e-8)))return null;ls.push("Check: A × A⁻¹ = identity ✓");return R("Let’s find the inverse.",ls,"A⁻¹ =\n"+mstr(I))}
  if(/transpose/.test(lq)){const T2=A[0].map((_,j)=>A.map(r=>r[j]));return R("Transpose",["Swap rows and columns."],"Aᵀ =\n"+mstr(T2))}
  if(/trace/.test(lq)&&A.length===A[0].length)return R("Trace",["Add the diagonal entries."],"trace = "+fmt(A.reduce((s,r,i)=>s+r[i],0)));
  if(B&&/multipl|product|times/.test(lq)){if(A[0].length!==B.length)return R("Matrix product",["A is "+A.length+"×"+A[0].length+" and B is "+B.length+"×"+B[0].length+": the number of columns of A must equal the number of rows of B."],"not defined");
    const C=A.map(r=>B[0].map((_,j)=>r.reduce((s,x,k)=>s+x*B[k][j],0)));return R("Let’s multiply the matrices.",["Each entry is (row of A) · (column of B).","First entry: "+A[0].map((x,k)=>fmt(x)+"×"+fmt(B[k][0])).join(" + ")+" = "+fmt(C[0][0])],"AB =\n"+mstr(C))}
  if(B&&/(plus|add|sum)/.test(lq)&&A.length===B.length&&A[0].length===B[0].length)return R("Matrix addition",["Add entries in the same positions."],"A + B =\n"+mstr(A.map((r,i)=>r.map((x,j)=>x+B[i][j]))));
  if(B&&/(minus|subtract)/.test(lq)&&A.length===B.length)return R("Matrix subtraction",["Subtract entries in the same positions."],"A − B =\n"+mstr(A.map((r,i)=>r.map((x,j)=>x-B[i][j]))));
  return null;
}
function vecs(q){
  const lq=norm(q);if(!/(vector|dot product|cross product|scalar product|magnitude|angle between|unit vector|projection)/.test(lq))return null;
  const vs=[];const re=/[(<\[]\s*(-?\d+(?:\.\d+)?(?:\s*,\s*-?\d+(?:\.\d+)?)+)\s*[)>\]]/g;let m;while((m=re.exec(q)))vs.push(m[1].split(",").map(Number));
  if(!vs.length)return null;const a=vs[0],b=vs[1];const mag=v=>Math.sqrt(v.reduce((s,x)=>s+x*x,0)),dot=(u,v)=>u.reduce((s,x,i)=>s+x*v[i],0);
  if(/cross/.test(lq)&&b&&a.length===3&&b.length===3){const c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];return R("Cross product",["a × b = (a₂b₃ − a₃b₂, a₃b₁ − a₁b₃, a₁b₂ − a₂b₁)","= ("+fmt(a[1]*b[2])+" − "+fmt(a[2]*b[1])+", "+fmt(a[2]*b[0])+" − "+fmt(a[0]*b[2])+", "+fmt(a[0]*b[1])+" − "+fmt(a[1]*b[0])+")","The result is perpendicular to both vectors."],"("+c.map(fmt).join(", ")+")")}
  if(/angle/.test(lq)&&b&&a.length===b.length){const c=dot(a,b)/(mag(a)*mag(b));const th=Math.acos(Math.max(-1,Math.min(1,c)))*180/Math.PI;return R("Angle between vectors",["cos θ = (a · b) ÷ (|a||b|)","a · b = "+fmt(dot(a,b)),"|a| = "+fmt(mag(a))+" (≈ "+dec(mag(a))+"), |b| = "+fmt(mag(b))+" (≈ "+dec(mag(b))+")","cos θ = "+fmt(c)],"θ = "+dec(th)+"°")}
  if(/(dot|scalar product)/.test(lq)&&b&&a.length===b.length)return R("Dot product",["a · b = "+a.map((x,i)=>"("+fmt(x)+")("+fmt(b[i])+")").join(" + ")],"a · b = "+fmt(dot(a,b)));
  if(/unit vector/.test(lq)){const g=mag(a);return R("Unit vector",["Divide each component by the magnitude |a| = "+fmt(g)+" (≈ "+dec(g)+")"],"("+a.map(x=>fmt(x/g)+(Number.isInteger(x/g)?"":" (≈ "+dec(x/g)+")")).join(", ")+")")}
  if(/projection/.test(lq)&&b){const k=dot(a,b)/dot(b,b);return R("Projection of a on b",["proj = (a · b ÷ b · b) b","a · b = "+fmt(dot(a,b))+", b · b = "+fmt(dot(b,b))],"("+b.map(x=>fmt(k*x)).join(", ")+")")}
  if(/magnitude|length|modulus|norm/.test(lq)){const s=a.reduce((t,x)=>t+x*x,0);return R("Magnitude",["|a| = √("+a.map(x=>fmt(x)+"²").join(" + ")+") = √"+fmt(s)],fmt(Math.sqrt(s))+(Number.isInteger(Math.sqrt(s))?"":"  (≈ "+dec(Math.sqrt(s))+")"))}
  return null;
}
/* ══════════════════ 11. GEOMETRY and trigonometry values ══════════════════ */
const PI=Math.PI;
function geometry(q){
  const lq=norm(q);if(!/(area|perimeter|circumference|volume|surface area|hypotenuse|pythagoras|diagonal|missing side)/.test(lq))return null;
  const n=nums(q.replace(/(\w)\s*[²^]2/g,"$1"));if(!n.length)return null;const get=(name)=>{const m=lq.match(new RegExp(name+"\\s*(?:of|is|=|:)?\\s*(\\d+(?:\\.\\d+)?)"));return m?+m[1]:null};
  const r=get("radius")??get("r"),h=get("height")??get("h"),b=get("base")??get("b"),l=get("length")??get("l"),w=get("width")??get("w"),s=get("side")??get("s");
  const d=get("diameter");const rad=r!=null?r:(d!=null?d/2:null);
  const out=(lead,lines,ans)=>R(lead,lines,ans);
  if(/hypotenuse|pythagoras|missing side|right.angled|right triangle/.test(lq)&&n.length>=2&&!/degree|°/.test(lq)){
    const ai=n.slice(0,2);if(/hypotenuse/.test(lq)&&/(find|calculate|what).*hypotenuse|hypotenuse of/.test(lq)&&!/hypotenuse (is|of length|=)\s*\d/.test(lq)){const c=Math.hypot(ai[0],ai[1]);return out("Pythagoras’ theorem",["c² = a² + b² = "+fmt(ai[0])+"² + "+fmt(ai[1])+"² = "+fmt(ai[0]*ai[0]+ai[1]*ai[1])],"c = "+fmt(c)+(Number.isInteger(c)?"":" (≈ "+dec(c)+")"))}
    if(/hypotenuse (?:is|of length|=)?\s*\d/.test(lq)){const c=+lq.match(/hypotenuse (?:is|of length|=)?\s*(\d+(?:\.\d+)?)/)[1],a0=n.find(x=>x!==c&&true);const x=Math.sqrt(c*c-a0*a0);return out("Pythagoras’ theorem",["a² = c² − b² = "+fmt(c)+"² − "+fmt(a0)+"²"],"a = "+fmt(x)+(Number.isInteger(x)?"":" (≈ "+dec(x)+")"))}
  }
  if(/circle/.test(lq)||(rad!=null&&!/sphere|cylinder|cone/.test(lq))){if(rad!=null){
    if(/circumference|perimeter/.test(lq))return out("Circumference of a circle",["C = 2πr = 2 × π × "+fmt(rad)],fmt(2*rad)+"π ≈ "+dec(2*PI*rad));
    if(/area/.test(lq))return out("Area of a circle",["A = πr² = π × "+fmt(rad)+"² = π × "+fmt(rad*rad)],fmt(rad*rad)+"π ≈ "+dec(PI*rad*rad)+" (using π = 3.1416)")}}
  if(/sphere/.test(lq)&&rad!=null){if(/volume/.test(lq))return out("Volume of a sphere",["V = (4/3)πr³ = (4/3) × π × "+fmt(rad)+"³"],fmt(4/3*rad*rad*rad)+"π ≈ "+dec(4/3*PI*rad**3));if(/surface/.test(lq))return out("Surface area of a sphere",["A = 4πr² = 4 × π × "+fmt(rad)+"²"],fmt(4*rad*rad)+"π ≈ "+dec(4*PI*rad*rad))}
  if(/cylinder/.test(lq)&&rad!=null&&h!=null){if(/volume/.test(lq))return out("Volume of a cylinder",["V = πr²h = π × "+fmt(rad)+"² × "+fmt(h)],fmt(rad*rad*h)+"π ≈ "+dec(PI*rad*rad*h));if(/surface|area/.test(lq))return out("Surface area of a cylinder",["A = 2πr(r + h) = 2π × "+fmt(rad)+" × ("+fmt(rad)+" + "+fmt(h)+")"],fmt(2*rad*(rad+h))+"π ≈ "+dec(2*PI*rad*(rad+h)))}
  if(/cone/.test(lq)&&rad!=null&&h!=null&&/volume/.test(lq))return out("Volume of a cone",["V = (1/3)πr²h = (1/3) × π × "+fmt(rad)+"² × "+fmt(h)],fmt(rad*rad*h/3)+"π ≈ "+dec(PI*rad*rad*h/3));
  if(/triangle/.test(lq)){
    if(/area/.test(lq)){if(b!=null&&h!=null)return out("Area of a triangle",["A = ½ × base × height = ½ × "+fmt(b)+" × "+fmt(h)],fmt(b*h/2));if(n.length===3){const [x,y,z]=n,sp=(x+y+z)/2,A=Math.sqrt(sp*(sp-x)*(sp-y)*(sp-z));if(isFinite(A)&&A>0)return out("Area of a triangle (Heron’s formula)",["s = (a + b + c) ÷ 2 = "+fmt(sp),"A = √(s(s − a)(s − b)(s − c))"],fmt(A)+(Number.isInteger(A)?"":" ≈ "+dec(A)))}}
    if(/perimeter/.test(lq)&&n.length>=3)return out("Perimeter of a triangle",["Add the three sides."],fmt(n.slice(0,3).reduce((a,c)=>a+c,0)));
  }
  if(/(rectangle|cuboid|box)/.test(lq)){const L=l??n[0],W=w??n[1];
    if(/cuboid|box/.test(lq)&&/volume/.test(lq)&&n.length>=3)return out("Volume of a cuboid",["V = l × w × h = "+n.slice(0,3).map(fmt).join(" × ")],fmt(n[0]*n[1]*n[2]));
    if(/area/.test(lq)&&L!=null&&W!=null)return out("Area of a rectangle",["A = length × width = "+fmt(L)+" × "+fmt(W)],fmt(L*W));if(/perimeter/.test(lq)&&L!=null&&W!=null)return out("Perimeter of a rectangle",["P = 2(l + w) = 2 × ("+fmt(L)+" + "+fmt(W)+")"],fmt(2*(L+W)));
    if(/diagonal/.test(lq)&&L!=null&&W!=null)return out("Diagonal of a rectangle",["d = √(l² + w²)"],fmt(Math.hypot(L,W)))}
  if(/square/.test(lq)&&(s??n[0])!=null){const S=s??n[0];if(/area/.test(lq))return out("Area of a square",["A = side² = "+fmt(S)+"²"],fmt(S*S));if(/perimeter/.test(lq))return out("Perimeter of a square",["P = 4 × side"],fmt(4*S))}
  if(/cube/.test(lq)&&/volume/.test(lq))return out("Volume of a cube",["V = side³"],fmt(Math.pow(s??n[0],3)));
  if(/trapezi/.test(lq)&&/area/.test(lq)&&n.length>=3)return out("Area of a trapezium",["A = ½(a + b)h = ½ × ("+fmt(n[0])+" + "+fmt(n[1])+") × "+fmt(n[2])],fmt((n[0]+n[1])*n[2]/2));
  if(/parallelogram/.test(lq)&&/area/.test(lq)&&n.length>=2)return out("Area of a parallelogram",["A = base × height"],fmt(n[0]*n[1]));
  return null;
}
const EXACT={0:["0","0","1"],30:["1/2","1/√2·(√3/√2)","√3/2"],45:["√2/2","√2/2","1"],60:["√3/2","1/2","√3"],90:["1","0","undefined"]};
function trigValues(q){
  const lq=norm(q);
  let m=lq.match(/convert\s*(-?\d+(?:\.\d+)?)\s*(?:°|degrees?)\s*(?:to|into)\s*radians?/)||lq.match(/(-?\d+(?:\.\d+)?)\s*(?:°|degrees?)\s*(?:to|in|into)\s*radians?/);
  if(m){const d=+m[1],f=frac(d/180);return R("Degrees to radians",["radians = degrees × π ÷ 180 = "+fmt(d)+" × π ÷ 180"],(f?(f[0]===1?"":f[0]===-1?"−":f[0])+"π"+(f[1]>1?"/"+f[1]:""):dec(d*PI/180))+" rad ≈ "+dec(d*PI/180))}
  m=lq.match(/(-?\d+(?:\.\d+)?|\d*\s*π|\d*\s*pi(?:\/\d+)?)\s*radians?\s*(?:to|in|into)\s*degrees?/)||lq.match(/convert\s*([\d.π\s*pi\/]+)\s*(?:rad|radians?)\s*to\s*degrees?/);
  if(m){const v=eval_(m[1].replace(/\s+/g,"*").replace(/\*\//g,"/"));if(isFinite(v))return R("Radians to degrees",["degrees = radians × 180 ÷ π"],dec(v*180/PI)+"°")}
  m=lq.match(/^(?:what is |find |evaluate |calculate |value of )?(sin|cos|tan|sec|csc|cot)\s*\(?\s*(-?\d+(?:\.\d+)?)\s*(°|degrees?|deg|rad|radians?)?\s*\)?\s*(degrees?|radians?)?$/);
  if(m){let a=+m[2];const unit=(m[3]||m[4]||"").startsWith("rad")?"rad":"deg",fn=m[1];const rad=unit==="rad"?a:a*PI/180;
    const base={sin:Math.sin,cos:Math.cos,tan:Math.tan,sec:x=>1/Math.cos(x),csc:x=>1/Math.sin(x),cot:x=>1/Math.tan(x)}[fn];let v=base(rad);if(Math.abs(v)<1e-12)v=0;if(Math.abs(v)>1e12)return R("Undefined",[fn+" "+a+(unit==="deg"?"°":"")+" is undefined."],"undefined");
    const ex=unit==="deg"&&EXACT[((a%360)+360)%360<=90?((a%360)+360)%360:-1];const lines=["Angle: "+fmt(a)+(unit==="deg"?"°":" rad")+(unit==="deg"?" (taken as degrees)":"")];
    if(ex&&["sin","cos","tan"].includes(fn)){const val=ex[["sin","cos","tan"].indexOf(fn)];if(a===0)lines.push("Special angle: "+fn+" 0° = "+(fn==="cos"?"1":"0"));else lines.push("Exact value for this special angle: "+fn+" "+a+"° = "+({30:{sin:"1/2",cos:"√3/2",tan:"1/√3 = √3/3"},45:{sin:"√2/2",cos:"√2/2",tan:"1"},60:{sin:"√3/2",cos:"1/2",tan:"√3"},90:{sin:"1",cos:"0",tan:"undefined"}}[a]||{})[fn])}
    return R("Trigonometric value",lines,fmt(v)+(frac(v)?"":"  (≈ "+dec(v)+")"));}
  return null;
}
function rightTriangle(q){
  const lq=norm(q);const m=lq.match(/(hypotenuse|opposite|adjacent)\s*(?:side)?\s*(?:is|of|=)?\s*(\d+(?:\.\d+)?)/);const ang=lq.match(/(\d+(?:\.\d+)?)\s*(?:°|degrees?)/);
  if(!/right/.test(lq)||!m||!ang)return null;const a=+ang[1]*PI/180,val=+m[2],given=m[1];
  const find=(lq.match(/find (?:the )?(hypotenuse|opposite|adjacent)/)||lq.match(/(?:calculate|what is) (?:the )?(hypotenuse|opposite|adjacent)/)||[])[1];if(!find||find===given)return null;
  const pair={"hypotenuse>opposite":()=>val*Math.sin(a),"hypotenuse>adjacent":()=>val*Math.cos(a),"opposite>hypotenuse":()=>val/Math.sin(a),"adjacent>hypotenuse":()=>val/Math.cos(a),"opposite>adjacent":()=>val/Math.tan(a),"adjacent>opposite":()=>val*Math.tan(a)}[given+">"+find];
  const v=pair();const rule={"hypotenuse>opposite":"sin θ = opposite ÷ hypotenuse","hypotenuse>adjacent":"cos θ = adjacent ÷ hypotenuse","opposite>hypotenuse":"sin θ = opposite ÷ hypotenuse","adjacent>hypotenuse":"cos θ = adjacent ÷ hypotenuse","opposite>adjacent":"tan θ = opposite ÷ adjacent","adjacent>opposite":"tan θ = opposite ÷ adjacent"}[given+">"+find];
  return R("Right-angled triangle trigonometry",["Given the "+given+" = "+fmt(val)+" and θ = "+ang[1]+"°.","Use "+rule+" (SOH-CAH-TOA)."],"the "+find+" = "+fmt(v)+(Number.isInteger(v)?"":" (≈ "+dec(v)+")"));
}
/* ══════════════════ 12. COMPLEX NUMBERS ══════════════════ */
function complexNums(q){
  if(!/\d\s*i\b|\bi\s*[+\-)]|\(\s*i\b/.test(q)||/\b(solve|integrate|differentiate)\b/i.test(q))return null;
  const m=mathPart(q);let s=m.replace(/(\d)\s*i\b/g,"$1*j").replace(/\bi\b/g,"j");
  const cp=x=>({re:x.re,im:x.im}),C={add:(a,b)=>({re:a.re+b.re,im:a.im+b.im}),sub:(a,b)=>({re:a.re-b.re,im:a.im-b.im}),mul:(a,b)=>({re:a.re*b.re-a.im*b.im,im:a.re*b.im+a.im*b.re}),div:(a,b)=>{const d=b.re*b.re+b.im*b.im;return {re:(a.re*b.re+a.im*b.im)/d,im:(a.im*b.re-a.re*b.im)/d}}};
  let a;try{a=parse(s)}catch(e){return null}
  const ce=(n)=>{switch(n.t){case "n":return {re:n.v,im:0};case "v":if(n.n==="j")return {re:0,im:1};throw 0;case "neg":{const x=ce(n.a);return {re:-x.re,im:-x.im}}case "b":{const x=ce(n.a),y=ce(n.b);if(n.op==="+")return C.add(x,y);if(n.op==="-")return C.sub(x,y);if(n.op==="*")return C.mul(x,y);if(n.op==="/")return C.div(x,y);if(n.op==="^"&&y.im===0&&Number.isInteger(y.re)&&y.re>=0){let r={re:1,im:0};for(let i=0;i<y.re;i++)r=C.mul(r,x);return r}throw 0}default:throw 0}};
  let v;try{v=ce(a)}catch(e){return null}
  const out=(v.re===0?"":fmt(v.re))+(v.im===0?(v.re===0?"0":""):(v.re!==0&&v.im>0?" + ":v.im<0?(v.re!==0?" − ":"−"):"")+(Math.abs(v.im)===1?"":fmt(Math.abs(v.im)))+"i");
  const mod=Math.hypot(v.re,v.im);
  return R("Let’s work with complex numbers.",["Use i² = −1, expand, then collect the real and imaginary parts."],out+"   (modulus = "+fmt(mod)+(Number.isInteger(mod)?"":" ≈ "+dec(mod))+")");
}
/* ══════════════════ 13. RATIO, INTEREST, CONVERSIONS ══════════════════ */
function ratioInterest(q){
  const lq=norm(q);let m;
  if((m=lq.match(/(?:divide|share|split)\s*([\d,.]+)\s*(?:\w+\s*)?(?:in|into|in the ratio|in a ratio of)\s*(?:the ratio\s*)?(\d+(?:\s*:\s*\d+)+)/))){
    const tot=+m[1].replace(/,/g,""),parts=m[2].split(":").map(x=>+x.trim()),sum=parts.reduce((a,b)=>a+b,0);
    return R("Sharing in a ratio",["Add the parts: "+parts.join(" + ")+" = "+sum,"One part = "+fmt(tot)+" ÷ "+sum+" = "+fmt(tot/sum)].concat(parts.map(p=>p+" parts = "+p+" × "+fmt(tot/sum)+" = "+fmt(p*tot/sum))),parts.map(p=>fmt(p*tot/sum)).join(" and "));
  }
  if(/simple interest/.test(lq)){const n=nums(q);if(n.length>=3){const [P0,Rt,T]=n;return R("Simple interest",["I = P × R × T ÷ 100 = "+fmt(P0)+" × "+fmt(Rt)+" × "+fmt(T)+" ÷ 100","Amount = principal + interest = "+fmt(P0)+" + "+fmt(P0*Rt*T/100)],"Interest = "+fmt(P0*Rt*T/100)+"; total amount = "+fmt(P0+P0*Rt*T/100))}}
  if(/compound interest|compounded/.test(lq)){const n=nums(q);if(n.length>=3){const [P0,Rt,T]=n,A=P0*Math.pow(1+Rt/100,T);return R("Compound interest",["A = P(1 + R/100)ᵀ = "+fmt(P0)+" × (1 + "+fmt(Rt)+"/100)^"+fmt(T),"A = "+dec(A),"Compound interest = A − P = "+dec(A)+" − "+fmt(P0)],"Amount = "+dec(A)+"; interest = "+dec(A-P0))}}
  if((m=lq.match(/(\d+(?:\.\d+)?)\s*(?:to|→)\s*(\d+(?:\.\d+)?)\s*percent(?:age)? (?:change|increase|decrease)/))||(m=lq.match(/percentage (?:change|increase|decrease) from (\d+(?:\.\d+)?) to (\d+(?:\.\d+)?)/))){const a=+m[1],b=+m[2],ch=(b-a)/a*100;return R("Percentage change",["Change = "+fmt(b)+" − "+fmt(a)+" = "+fmt(b-a),"Percentage change = change ÷ original × 100 = "+fmt(b-a)+" ÷ "+fmt(a)+" × 100"],dec(ch)+"% "+(ch>=0?"increase":"decrease"))}
  return null;
}
const UNITS={length:{m:1,metre:1,metres:1,meter:1,meters:1,km:1000,kilometre:1000,kilometres:1000,kilometer:1000,kilometers:1000,cm:.01,centimetre:.01,centimetres:.01,centimeter:.01,centimeters:.01,mm:.001,millimetre:.001,millimetres:.001,mile:1609.344,miles:1609.344,foot:.3048,feet:.3048,ft:.3048,inch:.0254,inches:.0254,in:.0254,yard:.9144,yards:.9144},
 mass:{kg:1,kilogram:1,kilograms:1,g:.001,gram:.001,grams:.001,mg:1e-6,milligram:1e-6,milligrams:1e-6,tonne:1000,tonnes:1000,t:1000,lb:.45359237,lbs:.45359237,pound:.45359237,pounds:.45359237,oz:.028349523,ounce:.028349523,ounces:.028349523},
 volume:{l:1,litre:1,litres:1,liter:1,liters:1,ml:.001,millilitre:.001,millilitres:.001,milliliter:.001,cm3:.001,m3:1000,gallon:3.785411784,gallons:3.785411784},
 time:{s:1,sec:1,second:1,seconds:1,min:60,minute:60,minutes:60,h:3600,hr:3600,hour:3600,hours:3600,day:86400,days:86400,week:604800,weeks:604800},
 speed:{"m/s":1,"km/h":1/3.6,kmh:1/3.6,"kph":1/3.6,mph:.44704,knots:.514444,knot:.514444},
 area:{m2:1,km2:1e6,cm2:1e-4,hectare:1e4,hectares:1e4,acre:4046.8564224,acres:4046.8564224},
 energy:{j:1,joule:1,joules:1,kj:1000,cal:4.184,kcal:4184,kwh:3.6e6},pressure:{pa:1,kpa:1000,atm:101325,bar:1e5,mmhg:133.322,psi:6894.757}};
function conversions(q){
  const lq=norm(q).replace(/°/g,"");
  let m=lq.match(/(-?\d+(?:\.\d+)?)\s*(celsius|c|fahrenheit|f|kelvin|k)\s*(?:to|in|into|=)\s*(celsius|c|fahrenheit|f|kelvin|k)\b/);
  if(m&&/(celsius|fahrenheit|kelvin|temperature|degrees|\bc\b|\bf\b)/.test(lq)){
    const v=+m[1],from=m[2][0],to=m[3][0];if(from===to)return null;let c=from==="c"?v:from==="f"?(v-32)*5/9:v-273.15,out=to==="c"?c:to==="f"?c*9/5+32:c+273.15;
    const formula={"cf":"°F = °C × 9/5 + 32","fc":"°C = (°F − 32) × 5/9","ck":"K = °C + 273.15","kc":"°C = K − 273.15","fk":"°C = (°F − 32) × 5/9, then K = °C + 273.15","kf":"°C = K − 273.15, then °F = °C × 9/5 + 32"}[from+to];
    return R("Temperature conversion",[formula,"Substitute "+fmt(v)+": "+(from!=="c"?"°C = "+dec(c)+"; ":"")+"result = "+dec(out)],dec(out)+" "+({c:"°C",f:"°F",k:"K"}[to]))}
  m=lq.match(/(?:convert\s*)?(-?\d+(?:\.\d+)?)\s*([a-z/0-9]+)\s*(?:to|in|into|=)\s*([a-z/0-9]+)/);
  if(!m)return null;const v=+m[1],u1=m[2].replace(/^square /,""),u2=m[3];
  for(const k in UNITS){const T=UNITS[k];if(T[u1]!=null&&T[u2]!=null){const out=v*T[u1]/T[u2];return R("Unit conversion ("+k+")",["1 "+u1+" = "+fmt(T[u1]/T[u2])+" "+u2,fmt(v)+" × "+fmt(T[u1]/T[u2])],fmt(Math.abs(out-Math.round(out))<1e-9?Math.round(out):Math.round(out*1e6)/1e6)+" "+u2)}}
  return null;
}
/* ══════════════════ 14. WORD PROBLEMS: speed/distance/time with sensible units ══════════════════ */
function motionWords(q){
  const lq=norm(q);if(!/(average speed|speed|how fast|how long|how far|distance)/.test(lq))return null;
  const dm=lq.match(/(\d+(?:\.\d+)?)\s*(km|kilometres?|kilometers?|m|metres?|meters?|miles?)\b/),tm=lq.match(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|seconds?|secs?|s)\b/),sm=lq.match(/(\d+(?:\.\d+)?)\s*(km\/h|kmh|kph|mph|m\/s)/);
  const find=/(how fast|average speed|find (?:the )?(?:its |the )?(?:average )?speed|what is (?:the )?(?:average )?speed)/.test(lq)?"speed":/(how long|find (?:the )?time|what time|time taken|how many hours)/.test(lq)?"time":/(how far|find (?:the )?distance|what distance)/.test(lq)?"distance":null;
  if(find==="speed"&&dm&&tm){const d=+dm[1],t=+tm[1],du=dm[2][0]==="k"?"km":dm[2][0]==="m"&&dm[2].startsWith("mi")?"miles":"m",tu=/^h/.test(tm[2])?"h":/^m/.test(tm[2])?"min":"s";const v=d/t;
    const ms=(du==="km"?d*1000:du==="miles"?d*1609.344:d)/(tu==="h"?t*3600:tu==="min"?t*60:t);
    return R("Average speed",["Average speed = distance ÷ time","= "+fmt(d)+" "+du+" ÷ "+fmt(t)+" "+tu],fmt(v)+" "+du+"/"+tu+(du==="km"&&tu==="h"?"":"")+"  (= "+dec(ms)+" m/s)")}
  if(find==="time"&&dm&&sm){const d=+dm[1],s=+sm[1];return R("Time taken",["time = distance ÷ speed = "+fmt(d)+" ÷ "+fmt(s)],fmt(d/s)+" "+(/m\/s/.test(sm[2])?"s":"h"))}
  if(find==="distance"&&sm&&tm){const s=+sm[1],t=+tm[1];return R("Distance travelled",["distance = speed × time = "+fmt(s)+" × "+fmt(t)],fmt(s*t)+" "+(/m\/s/.test(sm[2])?"m":/mph/.test(sm[2])?"miles":"km"))}
  return null;
}
/* ══════════════════ router ══════════════════ */
function logBase(q){
  const m=norm(q).match(/log\s*(?:base|_)?\s*(\d+(?:\.\d+)?)\s*(?:of|\()?\s*(\d+(?:\.\d+)?)\)?\s*$/)||norm(q).match(/log\s*base\s*(\d+(?:\.\d+)?)\s*of\s*(\d+(?:\.\d+)?)/);
  if(!m||/solve|=/.test(q))return null;const b=+m[1],x=+m[2];if(b<=0||b===1||x<=0)return null;const v=Math.log(x)/Math.log(b);
  const lines=["log base "+fmt(b)+" of "+fmt(x)+" asks: to what power must "+fmt(b)+" be raised to get "+fmt(x)+"?"];
  if(Math.abs(v-Math.round(v))<1e-9)lines.push(fmt(b)+sup(Math.round(v))+" = "+fmt(x)+" so the power is "+Math.round(v));else lines.push("Change of base: log_b x = ln x ÷ ln b = ln("+fmt(x)+") ÷ ln("+fmt(b)+")");
  return R("Logarithm",lines,fmt(Math.abs(v-Math.round(v))<1e-9?Math.round(v):v)+(Number.isInteger(v)||Math.abs(v-Math.round(v))<1e-9?"":"  (≈ "+dec(v)+")"));
}
const OWN=[ // order matters: most specific first
 ["logbase",logBase],["calculus-d",derivative],["limits",limit],["systems",systems],["stats",stats],["probability",probability],["combi",combi],["matrices",matrices],["vectors",vecs],["sequences",sequences],
 ["numbers",numbers],["right-triangle",rightTriangle],["geometry",geometry],["trig",trigValues],["conversions",conversions],["ratio",ratioInterest],["motion",motionWords],["complex",complexNums],["algebra",algebra]
];
function solve(q,opt){
  opt=opt||{};const text=String(q||"").trim();if(!text||text.length>600)return null;
  const tryAll=[];
  for(const [name,fn] of OWN){let r=null;try{r=fn(text)}catch(e){r=null}if(r){if(name==="conversions")r.subject=null;else if(name==="motion")r.subject="physics";return r}}
  const o={quad:!!opt.all,noLinear:false,numeric:true};
  let r=null;try{r=solveEquation(text,o)}catch(e){r=null}if(r&&(opt.all||!/quadratic/i.test(r.lead||"")))return r;
  try{r=arithmetic(text)}catch(e){r=null}if(r)return r;
  return null;
}
const API={solve,parse,ev,fmt,show,toPoly,polyStr,rootsOf,simpAll,D,derivative,limit,systems,stats,combi,probability,matrices,vecs,geometry,trigValues,conversions,sequences,numbers,algebra,solveEquation,arithmetic};
if(typeof module!=="undefined"&&module.exports)module.exports=API;else root.BAINT_MATH2=API;
})(typeof window!=="undefined"?window:globalThis);
