/* The current car, build and plate, saved in the browser; plus checks that keep any build valid. */
"use strict";
/* ---------- state ---------- */
// plateCar: the car id the plate belongs to, or null if we couldn't look the plate up.
let state={car:"golf",mods:{},plate:"",plateCar:null};
// The build from the last visit ({car,mods}), offered as "Bring back your last build" while the car is stock (Website #376).
let lastBuild=null;
// Saved builds used the old project name as their key; move them over once.
try{const old=localStorage.getItem("modvista.build");if(old!==null){if(localStorage.getItem("customizacions.build")===null)localStorage.setItem("customizacions.build",old);localStorage.removeItem("modvista.build");}}catch(e){}
// Every visit starts stock: parts only go on when the user asks in the chat. The car and plate are remembered.
try{const s=JSON.parse(localStorage.getItem("customizacions.build")||"null");if(s&&CARS.some(c=>c.id===s.car)){const had=m=>m&&typeof m==="object"&&Object.keys(m).length;if(had(s.mods))lastBuild={car:s.car,mods:s.mods};else if(s.last&&had(s.last.mods)&&CARS.some(c=>c.id===s.last.car))lastBuild={car:s.last.car,mods:s.last.mods};state={car:s.car,mods:{},plate:s.plate||"",plateCar:CARS.some(c=>c.id===s.plateCar)?s.plateCar:null};}}catch(e){}
function save(){try{localStorage.setItem("customizacions.build",JSON.stringify(lastBuild?{...state,last:lastBuild}:state));}catch(e){}}
const car=()=>CARS.find(c=>c.id===state.car);
// How many parts a build has: each extra part (underglow, roll cage...) counts on its own, not as one "custom" part.
function partCount(mods){mods=mods||{};return Object.keys(mods).reduce((n,id)=>n+(id==="custom"?((mods.custom&&Array.isArray(mods.custom.items))?mods.custom.items.length:0):1),0);}

function nearest(arr,v){return arr.reduce((a,b)=>Math.abs(b-v)<Math.abs(a-v)?b:a);}
function toColour(v,fallback){
  if(validHex(v)) return (v[0]==="#"?v:"#"+v).toLowerCase();
  const s=String(v||"").toLowerCase(); const f=COLOURS.find(c=>s.includes(c[0])); return f?f[1]:fallback;
}
// True only for a list's own names, not ones every object has built in, like "constructor" (Website #344).
const ownKey=(o,k)=>typeof k==="string"&&Object.prototype.hasOwnProperty.call(o,k);
function sanitize(id,p,c){
  p=p||{};
  switch(id){
    case "tune": {const st=parseInt(p.stage,10),o={stage:[1,2,3].includes(st)?st:1};if(p.pops===true)o.pops=true;return o;}
    case "wheels": return {size:nearest([17,18,19,20,21],parseInt(p.size,10)||c.wheel+1),style:WHEEL_STYLES.includes(p.style)?p.style:"multi-spoke",finish:ownKey(RIM_FINISH,p.finish)?p.finish:"gunmetal",...(p.lip===true?{lip:true}:{})};
    case "drop": {const d={mm:Math.max(15,Math.min(50,Math.round((parseInt(p.mm,10)||30)/5)*5))}; if(p.air===true) d.air=true; else if(p.springs===true) d.springs=true; return d;}
    case "brakes": return {caliper:ownKey(CALIPER,p.caliper)?p.caliper:"red"};
    case "spoiler": return {type:["lip","ducktail","gt-wing","roof-ext","pedestal"].includes(p.type)?p.type:"ducktail"};
    case "wrap": {const w={colour:toColour(p.colour,"#16181c"),finish:["gloss","satin","matte","chrome","metallic","pearl","chameleon","brushed","carbon"].includes(p.finish)?p.finish:"gloss"}; if(p.paint===true&&!["chrome","chameleon","brushed","carbon"].includes(w.finish)) w.paint=true; return w;}
    case "stripes": return {colour:toColour(p.colour,"#ecebe6")};
    case "widebody": return p.painted===true?{painted:true}:{};
    case "tint": return {vlt:nearest([5,20,35,50,70],parseInt(p.vlt,10)||35)};
    case "custom": return {items:(Array.isArray(p.items)?p.items:[]).slice(0,30).map(i=>({name:String(i&&i.name||"").slice(0,60),price:Number.isFinite(+i.price)&&+i.price>0?Math.round(+i.price):null,text:String(i&&i.text||"").slice(0,160),...(i&&i.reg?{reg:String(i.reg).toUpperCase().replace(/[^A-Z0-9 ]/g,"").slice(0,8)}:{}),...(i&&i.style?{style:cleanPlateStyle(i.style)}:{})})).filter(i=>i.name)};
    default: return {};
  }
}
function sanitizeAll(m,c){const o={};for(const k in m) if(ownKey(MODS,k)) o[k]=sanitize(k,m[k],c);
  // Chrome wheels always carry their priced "Chrome wheel finish" extra, even from an old link or saved build (Car #306).
  if(o.wheels&&o.wheels.finish==="chrome"&&!(o.custom&&o.custom.items.some(i=>i.name==="Chrome wheel finish"))){
    const e=EXTRA_PARTS.find(x=>x.name==="Chrome wheel finish");
    o.custom={items:[...(o.custom?o.custom.items:[]),{name:e.name,price:e.price,text:e.text}]};}
  return o;}
try{if(lastBuild){lastBuild.mods=sanitizeAll(lastBuild.mods,CARS.find(c=>c.id===lastBuild.car));if(!partCount(lastBuild.mods))lastBuild=null;}}catch(e){lastBuild=null;}

/* ---------- build links ---------- */
// A copy of the parts with no number plate regs in it (Website #312); the car's own parts are left as they are.
// Regs go from the private plate, and from made-up (unpriced) parts like "My reg ry04 car": any current-style reg
// (the year numbers are 02-29 or 51-79, so "TE37" is safe), and older or short ones if the part mentions a reg or plate.
// Those can have a space ("RYN 1", "1 RYN"). A short word beside a number can go too; better that than leak a reg (#316).
const REG_NOW=/\b[a-z]{2}(?:0[2-9]|[12]\d|5[1-9]|[67]\d)\s?[a-z]{3}\b/gi;
const REG_ANY=/\b(?:[a-z]{2}\d{2}\s?[a-z]{3}|[a-z]\d{1,3}\s?[a-z]{3}|[a-z]{3}\s?\d{1,3}[a-z]|[a-z]{1,3}\d{1,4}[a-z]{0,3}|(?!reg\b)[a-z]{1,3}\s\d{1,4}(?:\s?[a-z]{1,3})?|\d{1,4}\s?[a-z]{1,3})\b/gi;
function withoutRegs(mods){
  if(!mods||!mods.custom||!Array.isArray(mods.custom.items)) return mods;
  const items=mods.custom.items.map(it=>{
    const o={...it}; delete o.reg;
    if(o.price==null){
      const re=/\b(?:reg|registration|plates?)\b/i.test(o.name+" "+o.text)?REG_ANY:REG_NOW;
      const clean=s=>String(s||"").replace(re," ").replace(/\s+/g," ").trim();
      o.name=clean(o.name)||"Custom part"; o.text=clean(o.text);
    }
    return o;
  });
  return {...mods,custom:{...mods.custom,items}};
}
// A shared link carries the car and parts (no plate or private reg) as ?b=... before the #tab.
function buildCode(){const j=JSON.stringify({c:state.car,m:withoutRegs(state.mods)});return btoa(unescape(encodeURIComponent(j))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
function buildLink(){return location.origin+location.pathname+"?b="+buildCode()+"#build";}
// Opening a build link fits that build (checked by sanitizeAll), then tidies the address so a reload starts as normal.
try{const code=new URLSearchParams(location.search).get("b");if(code){
  const j=JSON.parse(decodeURIComponent(escape(atob(code.replace(/-/g,"+").replace(/_/g,"/")))));
  if(j&&CARS.some(c=>c.id===j.c)&&j.m&&typeof j.m==="object"){if(j.c!==state.car){state.car=j.c;state.plate="";state.plateCar=null;}state.mods=withoutRegs(sanitizeAll(j.m,car()));window.fromBuildLink=true;lastBuild=null;}
  history.replaceState(null,"",location.pathname+location.hash);
}}catch(e){}
