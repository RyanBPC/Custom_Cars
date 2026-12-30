/* Keyword advisor: turns a plain-English request into a build plan without AI. */
"use strict";
/* offline interpreter */
/* Beginner questions ("what would you recommend", "mods under £500"): suggest, don't fit. */
/* "i have 2k to spend", "i've got £2000", "got 500 quid", "something for 5 grand": a budget, read like "under £2000" (Car #131, #170). */
/* "sleepy daily" / "sleeper daily": power that hides under the bonnet, so it still looks standard (Car #170). */
const SLEEPER_DAILY=/\bsleep(?:er|y) daily\b|\bdaily sleeper\b/;
const HAVE_BUDGET=/\b(?:i have|i'?ve got|ive got|i got|got|for|with)\s+(?:about |around |roughly )?(?:£\s*(\d[\d,]*)\s*(k\b)?|(\d[\d,]*)\s*(k\b|grand\b|quid\b|pounds\b)|(\d[\d,]*)(?=\s+to spend\b))|\b(?:what (?:can|could) i (?:get|do|buy|have)) for (?:about |around |roughly )?(\d{1,2},\d{3}|\d{3,5})(?![\w,.-])(?!\s*(?:bhp|hp|nm|mm|miles))/;
function adviceAsked(t){return HAVE_BUDGET.test(t)||SLEEPER_DAILY.test(t)||/\b(recommend|suggest|ideas?|first mods?|best mods?|good mods?|cheap|budget|afford|beginner|starter|cheapest|build me something|where (?:do|should|can) i (?:start|begin)|what (?:should|would|do|can) (?:i|you) (?:do|get|add|fit|try)(?: \w+)? (?:first|next)|what should i (?:do|get|add|start)|what (?:mods?|parts|upgrades?) should i (?:do|get|add|fit|start with))\b|\bmods?\b.*£\s*\d|\b(?:under|below|less than|up to|max)\s*£?\s*\d/.test(t);}
function starterIdeas(t,car){
  const hb=t.match(HAVE_BUDGET); if(hb){const k=hb[2]||/^(?:k|grand)$/.test(hb[4]||"")?"k":""; t=t.replace(hb[0]," under £"+(hb[1]||hb[3]||hb[5]||hb[6])+k+" ");}
  const IDEAS=[["lowering springs","drop",{springs:true,mm:30}],["stage 1 remap","tune",{stage:1}],["dark windows","tint",{}],["smoked lights","lights",{}],["lip spoiler","spoiler",{type:"lip"}],["induction kit","intake",{}],["racing stripes","stripes",{}],["aero kit","bodykit",{}],["louder exhaust","exhaust",{}]];
  const m=t.match(/(?:under|below|less than|up to|max|budget(?: of)?|for)\s*£\s*(\d[\d,]*)\s*(k\b)?|£\s*(\d[\d,]*)\s*(k\b)?|(?:under|below|less than|up to|max)\s*(\d[\d,]*)\s*(k\b)?/);
  const n=m?parseInt((m[1]||m[3]||m[5]).replace(/,/g,""),10)*((m[2]||m[4]||m[6])?1000:1):null;
  const sleeper=SLEEPER_DAILY.test(t);
  const cheap=/\bcheap|\bbudget\b(?!\s*(?:of\s*)?£?\s*\d)/.test(t)&&n===null;
  let list=IDEAS.map(([say,id,p])=>({say,price:modPrice(id,p,car),hidden:id==="tune"||id==="intake"})).filter(i=>(n===null||i.price<=n)&&(!sleeper||i.hidden));
  if(cheap) list.sort((a,b)=>a.price-b.price);
  list=list.slice(0,3);
  const money=v=>"£"+v.toLocaleString("en-GB");
  if(!list.length) return `Most parts start at about ${money(Math.min(...IDEAS.map(([,id,p])=>modPrice(id,p,car))))} fitted, so ${money(n)} is a bit tight. Try one of the gallery builds for ideas, or save up a little.`;
  if(sleeper&&list.length) return `For a sleeper daily the ${car.model} keeps its standard look and gains power under the bonnet: ${list.map(i=>`${i.say} (about ${money(i.price)})`).join(", ")}. Keep the standard wheels and exhaust so it still looks stock. Say one to try it on, e.g. "${list[0].say}".`;
  const lead=n!==null?`Good first mods for the ${car.model} under ${money(n)}:`:cheap?`Cheapest good first mods for the ${car.model}:`:`Good first mods for the ${car.model}:`;
  return `${lead} ${list.map(i=>`${i.say} (about ${money(i.price)})`).join(", ")}. Say one to try it on, e.g. "${list[0].say}", or try one of the gallery builds.`;
}
const REFURB_RE=/\brefurb\w*|\b(?:kerb|curb)(?:ed| rash| damage)\b|\b(?:repair|fix) (?:my |the )?(?:kerbed |scuffed )?(?:wheels|alloys|rims)\b|\bscuffed (?:wheels|alloys|rims)\b/;
function colourNear(t,re){
  const m=t.match(re); if(!m) return null;
  let before=t.slice(Math.max(0,m.index-32),m.index);
  const cut=before.split(/,|;|\band\b|\bwith\b|\bplus\b|\balso\b/); before=cut[cut.length-1];
  let best=null,bi=-1;
  // The colour nearest the part wins; when two end at the same place, the longer name wins ("light grey" beats "grey").
  for(const [n,h] of COLOURS){const i=before.lastIndexOf(n);if(i>=0&&i+n.length>bi){best=h;bi=i+n.length;}}
  if(best) return best;
  let after=t.slice(m.index+m[0].length,m.index+m[0].length+24).split(/,|;|\band\b|\bwith\b/)[0];
  for(const [n,h] of COLOURS){if(after.includes(n)) return h;}
  return null;
}
// Words the chat understands. A close misspelling ("bonet", "spoilor", "exaust", "fiber") is read as the right word.
// Cosmetic parts whose colour or finish the user chooses: the word each colour belongs to, and the part's wording.
const COSMETIC_NEAR={"Sport steering wheel":/steering/,"Wheel spacers":/spacer/,"Low-profile tyres":/profile|tyre/,"Smoked headlights":/head/,"Smoked tail lights":/tail|rear/,"Coloured mirror caps":/mirror/,"Coloured badges":/badges?|emblems?/,"Caliper paint":/calipers?/,"Centre cap swap":/caps?\b/,"Floor mats":/mats?\b|edging/,"Bonnet wrap":/bonnet|hood/,"Seat covers":/seats?|upholster|covers?|leather|alcantara|interior/,"Dashboard trim":/dash/,"Coloured seat belts":/belts?/};
// Drilled / grooved discs are their own upgrade (Car #238), so "drilled brake discs" doesn't also fit the big brake kit.
const DISC_RE=/\b(?:(?:cross[- ]?)?drilled|grooved|slotted)(?:\s+(?:and|&|or)\s+(?:(?:cross[- ]?)?drilled|grooved|slotted))?\s+(?:brake\s+)?(?:discs?|rotors?)(?:\s+and\s+pads)?\b/g;
// "Brake pads" / "new discs and pads" are a service-sized upgrade (Website #94), not the big brake kit.
const PADS_RE=/(?<!\b(?:big|bigger|larger|upgraded?|drilled|grooved|slotted) )(?:\b(?:new|better|performance|uprated|sports?|fast[- ]road)\s+)?(?:\bbrake\s+(?:pads?|discs?|rotors?)(?:\s+(?:and|&)\s+(?:pads|discs|rotors))?|\bpads\s+(?:and|&)\s+discs|\bdiscs\s+(?:and|&)\s+pads|\bperformance pads)\b/g;
const CALIPER_PAINT_RE=/calipers? paint|paint(?:ed)? (?:the |my )?(?:brake )?calipers?|painted (?:brake )?calipers?|calipers? (?:colou?r|painted)/;
// "Yellow calipers" on its own is caliper paint; big brakes are asked for with big/kit/upgrade/BBK/Brembo/pistons or to stop better.
// "big", "kit" and "upgrade" only count when they're about the calipers: in "red calipers, body kit" the kit is another part (Car #308).
const BIG_BRAKE_RE=new RegExp(String.raw`\bbbk\b|brembo|\bpot\b|piston|stop better|stopping power|bigger brakes|\bcalipers?\s+(?:kit|upgrade)|\b(?:big|upgraded?)\s+(?:(?:to|my|the|some|new|front|rear|brakes?|gloss|satin|matte?|bright|dark|${COLOURS.map(x=>x[0].replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")})\s+){0,4}calipers?\b`);
// "red brake calipers" is the calipers' colour (how Gemini's photo read words it), so "brake" just before "caliper" doesn't mean the kit.
const isCaliperPaint=t=>CALIPER_PAINT_RE.test(t)||(/\bcalipers?\b/.test(t)&&!BIG_BRAKE_RE.test(t)&&!/\bbrakes?\b/.test(t.replace(PADS_RE," ").replace(/\bbrakes? (?=calipers?\b)/g,"")));
const SMOKED_HEAD_RE=/smoked? head ?lights?|head ?lights? (?:smoked|tinted)|tint(?:ed)? (?:the )?head ?lights?/;
const SMOKED_TAIL_RE=/smoked? (?:tail|rear) ?lights?|(?:tail|rear) ?lights? (?:smoked|tinted)|tint(?:ed)? (?:the )?(?:tail|rear) ?lights?/;
// The clause of a sentence that's about one part (so "red centre caps, chrome window trim" gives the caps red, not chrome).
function clauseFor(t,re,seps){const cl=t.split(seps).find(c=>re.test(c)); return cl||t;}
const PART_CLAUSE_RE=/\b(?:bonnet|hood|trim|caps?|grilles?|mirrors?|seats?|mats?|dash(?:board)?|stitch\w*|markers?|calipers?|edging|tyres?|spacers?|wheels?|rims?|alloys?|head ?lights?|tail ?lights?|stripes?|roof|underglow|steering|ambient)\b/;
const GLOW_RE=/under ?glow|neon|underbody|rock ?lights?/, AMBIENT_RE=/interior lights?|ambient|led interior/;
function cosmeticText(name,t){
  if(name==="Exhaust tip finish"){const c=(t.match(/tipfinish(bk|cf|bt|ti|ch)/)||[])[1]; return ({bk:"gloss black",cf:"carbon-fibre",bt:"burnt titanium",ti:"titanium",ch:"polished chrome"}[c]||"gloss black")+" covers on the standard exhaust tips (a look-only change: the exhaust sounds the same)";}
  if(!COSMETIC_NEAR[name]) return null;
  t=clauseFor(t,COSMETIC_NEAR[name],["Seat covers","Sport steering wheel","Floor mats"].includes(name)?/,|;/:/,|;|\band\b|\bplus\b/);
  if(name==="Sport steering wheel"){const grip=/carbon/.test(t)?"carbon":/leather/.test(t)&&!/alcantara/.test(t)?"leather":"Alcantara", shape=/round|circular/.test(t)?"round":"flat-bottomed";
    const mk=t.match(/([a-z0-9-]+(?: [a-z0-9-]+)?) (?:top )?marker/), mc=mk&&COLOURS.filter(x=>new RegExp("\\b"+x[0]+"\\b").test(mk[1])).sort((a,b)=>b[0].length-a[0].length)[0];
    const sk=t.match(/([a-z0-9-]+(?: [a-z0-9-]+)?) (?:contrast )?stitch/), sc=sk&&COLOURS.filter(x=>new RegExp("\\b"+x[0]+"\\b").test(sk[1])).sort((a,b)=>b[0].length-a[0].length)[0];
    return "a "+shape+" "+grip+" sport steering wheel"+(/no (?:top )?marker/.test(t)?" with no top marker":" with a "+(mc?mc[0]:"red")+" top marker")+(sc?" and "+sc[0]+" stitching":"");}
  if(name==="Wheel spacers"){const mm=t.match(/\b([5-9]|1\d|2[0-5])\s*mm\b(?=[^,]*spacer)/); return (mm?Math.round(+mm[1]/5)*5||5:20)+"mm wheel spacers so the wheels sit flush with the arches";}
  if(name==="Low-profile tyres"){const p=t.match(/\b(45|40|35|30)(?:[- ]?(?:profile|series)|\b)/); return (p?p[1]:"35")+"-profile low-profile tyres with thin sidewalls";}
  if(name==="Smoked headlights"||name==="Smoked tail lights"){const seg=(t.split(/,|\band\b|\bwith\b/).find(x=>name==="Smoked headlights"?/head/.test(x):/tail|rear/.test(x))||t), lv=/\blight(?:ly)?\s+smok|light smoke/.test(seg)?"light":/dark|heavy|black(?:ed)?[- ]?out/.test(seg)?"dark":"medium"; return lv+(name==="Smoked headlights"?" smoked headlight lenses":" smoked tail-light lenses");}
  const h=colourNear(t,name==="Floor mats"&&/edg/.test(t)?/edging/:COSMETIC_NEAR[name]), c=h&&(COLOURS.find(x=>x[1]===h)||[])[0];
  if(name==="Caliper paint") return (c||"red")+" painted brake calipers";
  if(name==="Coloured seat belts") return (c&&c!=="black"?c:"red")+" seat belt webbing";
  if(name==="Centre cap swap") return /chrome|silver/.test(t)?"chrome wheel centre caps":(c||"black")+" wheel centre caps";
  if(name==="Coloured badges") return (/body[- ]colou?r|colou?r[- ]?(?:coded|matched)/.test(t)?"body-coloured":c||"red")+" painted badges";
  if(name==="Coloured mirror caps") return (/body[- ]colou?r/.test(t)?"body-coloured":c||"red")+" wing mirror caps";
  if(name==="Floor mats") return /rubber/.test(t)?"black rubber floor mats"+(/embroider/.test(t)?" with an embroidered badge":""):"black carpet floor mats with "+(c&&(c!=="black"||/\bblack[- ](?:colou?red |contrast |stitched )?edg|edging (?:in |to )?black\b/.test(t))?c:"red")+" edging"+(/embroider/.test(t)?" and an embroidered badge":"");
  if(name==="Bonnet wrap") return /carbon/.test(t)?"a carbon-look vinyl wrap on the bonnet":"a "+(/matte?\b/.test(t)?"matte":/satin/.test(t)?"satin":"gloss")+" "+(c||"black")+" vinyl wrap on the bonnet";
  if(name==="Dashboard trim") return /alumin|brushed|metal/.test(t)?"brushed aluminium dashboard trim":/piano|gloss black/.test(t)?"piano black dashboard trim":/wood|walnut|oak/.test(t)?"wood dashboard trim":/painted|colou?r/.test(t)&&c?c+" painted dashboard trim":"carbon-fibre dashboard trim";
  // Seat covers: leather or Alcantara, one colour or two-tone (the first colour on the bolsters, the second on the centre panels).
  const mat=/alcantara|suede/.test(t)?"Alcantara":/cloth|fabric/.test(t)?"cloth":/quilt|diamond/.test(t)?"quilted leather":"leather";
  // Contrast stitching: the colour said with "stitching" goes on the stitches, not the seats.
  const st=t.match(/with ([a-z0-9 -]+?) (?:contrast )?stitch/), stc=st&&COLOURS.filter(x=>new RegExp("\\b"+x[0]+"\\b").test(st[1])).sort((a,b)=>b[0].length-a[0].length)[0];
  const stitch=stc?" with "+stc[0]+" stitching":"";
  if(st) t=t.replace(st[0]," ");
  if(/two[- ]?tone/.test(t)){const cs=COLOURS.map(x=>[t.search(new RegExp("\\b"+x[0]+"\\b")),x[0]]).filter(x=>x[0]>=0).sort((a,b)=>a[0]-b[0]||b[1].length-a[1].length).map(x=>x[1]).filter((x,i,a)=>!a.slice(0,i).some(y=>y.includes(x))); return "two-tone "+(cs[0]||"black")+" and "+(cs[1]||"red")+" "+mat+" seat covers"+stitch;}
  const c2=colourNear(t,COSMETIC_NEAR[name]), cn=c2&&(COLOURS.find(x=>x[1]===c2)||[])[0];
  // Cream, beige and oxblood are interior-only shades, not paint colours (Car #178).
  return ((t.match(/\b(tan|cream|beige|oxblood)\b/)||[])[1]||cn||"black")+" "+mat+" seat covers"+stitch;
}
const PARSE_WORDS="bonnet hood spoiler wing ducktail exhaust exhausts wheels wheel rims alloys carbon fibre fiber underglow stripes stripe racing tint tinted windows window lower lowered lowering coilovers suspension brakes brake calipers caliper bodykit widebody splitter diffuser skirts intake turbo remap tune headlights lights smoked wrap paint respray colour color matte satin gloss chrome roof rack snorkel louvres louvers canards visors harness harnesses steering shifter subwoofer speakers interior ambient bucket seats cage mirror mirrors decals graphics flames camo graffiti plate number intercooler scoop vents quad tips bumper sequential indicators eyelids spacers camber terrain tyres tires lift lifted louder faster power stance slammed slam massive spoilers pedestal extension marker flat bottom bottomed machined diamond polished lips lipped split twin bbs profile lettering letters lightly medium shift chameleon iridescent brushed quilted cloth stitching rubber embroidered badge honeycomb mesh grille trim handles centre center hub painted edging dashboard leather alcantara suede upholstery covers two-tone low-profile stretched sidewalls flare flares arch arches overfenders strip sunstrip banner windscreen belt belts".split(" ");
// Ordinary words and car names are never "corrected" ("back" must not become "rack", "golf" not "gold").
const PARSE_KEEP=new Set("came rock rocks list lists line lines wood wooden walnut dash caps mats cash cars word good spacer space serious series dechrome dechromed lose flower flowers slower slowly shower showers tower towers mower blower follower track back side more make take have some also that this then than them they want with like need just love nice cool look looks rear front real full good best feel keep sound wide deep dark does done give here there when what your into onto over under extra every maybe could would should thing things stuff little really super very much many same lets please thanks cheers mate bring check change turn same seat doors door body tail high tall long short lows boot gear gets wants fits tone toned tones limo quiet quieter light lighter bright pale fine time tint ride springs spring bagged bags badge badges badgeless debadge debadged decat decatted stock standard original factory normal glass privacy downpipe downpipes steps wind winds deflector deflectors sport sports towbar towbars strap straps inch inches brace braces limited slip diff diffs quaife roll anti catch cooler coolers quid grand alloy pedal pedals clutch gauge gauges drift fire bulb bulbs lambo lambos scissor scissors gullwing butterfly suicide hook hooks eye eyes drilled grooved disc discs rotor rotors rake raked darker darkest horn horns whistle whistles flutter chipped".split(" "));
function editDistance(a,b){
  const d=[];for(let i=0;i<=a.length;i++){d[i]=[i];for(let j=1;j<=b.length;j++)d[i][j]=i?0:j;}
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1); // swapped letters count as one slip
  }
  return d[a.length][b.length];
}
function fixTypos(t){
  const vocab=[...PARSE_WORDS,...COLOURS.flatMap(([n])=>n.split(" "))];
  const keep=new Set([...PARSE_KEEP,...ALL_CARS.flatMap(c=>c.keys.join(" ").split(/[^a-z0-9]+/))]);
  return t.replace(/[a-z]{4,}/g,w=>{
    if(keep.has(w)||vocab.includes(w)) return w;
    const lim=w.length>=7?2:1; let best=w,bd=lim+1;
    for(const v of vocab){ if(Math.abs(v.length-w.length)>lim) continue; const d=editDistance(w,v); if(d<bd){bd=d;best=v;} }
    return bd<=lim?best:w;
  });
}
// With no colour asked for, stripes contrast with the paint (black on a light car, white on a dark one).
function stripeContrast(c){
  const p=(state.mods.wrap&&state.mods.wrap.colour)||c.colour||"#ecebe6", n=parseInt(p.slice(1),16);
  const lum=(0.299*(n>>16&255)+0.587*(n>>8&255)+0.114*(n&255))/255;
  return lum>0.55?"#16181c":"#ecebe6";
}
// Wheels named by brand or model alone ("bronze te37s", "volk rays", "ozs", "bbs", "vossens") are a wheel ask (Car #218).
// Done before the typo fixer, which would turn "rotas" or "volk" into other words. "rays" alone ("rays of light") isn't caught.
// A TE37 has six straight spokes, so it gets the closest style: 5-spoke.
// Options' "bbs style cross spoke gold wheels" already says wheels: a second "wheels" before the colour would lose it (Car #346).
const WHEEL_BRAND_RE=/\b(te ?37s?|volk(?:s| rays?)?|rays (?=wheels?|rims?|alloys?)|oz(?:s| racing)|rotas?|vossens?|bbs(?:es)?|rotiforms?|japan racing|jr ?11s?|enkeis?|work emotions?|advan(?: rgs?)?)\b(?!\s+(?:wheels?|rims?|alloys?)\b|(?<=\bbbs) style cross[- ]spoke (?:[a-z]+ ){0,2}(?:wheels|rims|alloys)\b)/g;
// "Steel wheels" / "steel rims" are steelies, the same extra as "add steelies", not alloys (Car #241). "Stainless steel" stays an exhaust word.
const STEEL_WHEEL_RE=/\b(?<!stainless )steel (?:wheels?|rims?)\b/g;
function wheelBrands(t){return t.replace(STEEL_WHEEL_RE,"steelies").replace(WHEEL_BRAND_RE,m=>/^te ?37/.test(m)?" te37 5-spoke wheels ":` ${m} wheels `);}
const SEAT_COL=[...COLOURS.map(x=>x[0]),"tan","cream","beige","oxblood"].sort((a,b)=>b.length-a.length).map(x=>x.replace(/[-]/g,"\\-")).join("|");
const SEAT_MAT=String.raw`(?:\s+(leather|alcantara|suede))?`;
const SEAT_COLOUR_RE=new RegExp(String.raw`\b(?:(?:make|paint|do|change|turn|colou?r|dye|have)\s+(?:the\s+|my\s+|its\s+)?(?:interior|seats?|upholstery|cabin)\s+(?:(?:to|in)\s+)?(${SEAT_COL})${SEAT_MAT}|(?:re-?trim|re-?upholster|re-?cover|trim)\s+(?:the\s+|my\s+|its\s+)?(?:interior|seats?)\s+(?:in\s+)?(${SEAT_COL})${SEAT_MAT})\b`,"g");
// Paint names said short ("make it nardo", "lapiz with gold wheels") mean the full colour (Car #296).
// Only when that part of the sentence is nothing but a paint ask, so "add a dolphin sticker" or "daytona wheels" is left alone.
const SHORT_PAINT={nardo:"grey",daytona:"grey",dolphin:"grey",moonstone:"grey",lapiz:"blue",estoril:"blue",portimao:"blue","snapper rocks":"blue",oryx:"white",pomelo:"yellow",tornado:"red",melbourne:"red","british racing":"green"};
const SHORT_PAINT_RE=new RegExp(String.raw`((?:^|[,.;!?]|\b(?:and|with|plus|but|then|also)\b)\s*(?:(?:can|could|you|we|i|i'?d|like|please|pls|just|want|have|get|make|paint|wrap|re-?spray|turn|change|colou?r|go|look|it|this|the|my|car|${CARS.flatMap(c=>c.keys).sort((a,b)=>b.length-a.length).join("|")}|in|to|into|for|a|an|nice|full|satin|matte?|gloss|glossy|metallic|pearl)\s+)*)(${Object.keys(SHORT_PAINT).join("|")})(?=\s*(?:$|[,.;!?]|\b(?:and|with|plus|but|then|also|please|pls|now|instead|all over|paint|wrap|re-?spray|colou?r)\b))`,"g");
function paintNames(t){
  return t.replace(/\b(nardo|daytona|dolphin|moonstone|mineral) gray\b/g,"$1 grey").replace(SHORT_PAINT_RE,(m,pre,n)=>pre+n+" "+SHORT_PAINT[n]);
}
/* Going back to the car's own parts (Car #240, #318). A go-back has to end there (or at "and", a comma...). */
const BACK_END=String.raw`(?=\s*(?:$|[,.;!?&+]|(?:and|with|plus|please|pls|then|also|but|now|again|thanks)\b))`;
const BACK_NOT=String.raw`(?<!\b(?:don'?t|do not|never|not)\s+(?:want\s+(?:to\s+)?)?|\b(?:what|which|is|are|was|were)\s+(?:(?:is|are|was|were|this|that|these|those|it|the|my)\s+)*)`; // nor a question: "is that the exhaust it came with"
// "Put the old wheels back", "back to my old exhaust", "the wheels it came with": the same as "standard wheels".
// Not the spoiler: the car's own may be none at all, so "put my old spoiler back" can mean one that was taken off.
const OLD_PART=String.raw`(wheels|rims|alloys|exhaust|suspension|brakes|calipers|paint|colou?r|bumpers?|(?:head)?lights)`;
const OLD_BACK_RE=new RegExp(BACK_NOT+String.raw`\b(?:(?:put|bring|get|want|have)\s+(?:the\s+|my\s+|its\s+)?(?:old|previous|original|standard|stock|factory)\s+${OLD_PART}\s+back(?:\s+on)?|(?:put|bring)\s+back\s+(?:the\s+|my\s+|its\s+)?(?:old|previous|original|standard|stock|factory)\s+${OLD_PART}|(?:(?:go|put it|change|swap|switch)\s+)?back\s+to\s+(?:the\s+|my\s+|its\s+)?(?:old|previous)\s+${OLD_PART}|(?:(?:put|go|fit|want|get|have)\s+)?(?:back\s+(?:to\s+|on\s+)?)?(?:the\s+)?${OLD_PART}\s+(?:that\s+|which\s+)?(?:it|the car|she)\s+came\s+with(?:\s+back(?:\s+on)?)?)`+BACK_END,"g");
// "Put the original seats back", "back to standard seats", "seats back to standard", or just "standard seats".
const STOCK_WORD="(?:standard|stock|original|oem|factory|normal)", ANY_SEATS=String.raw`(?:the\s+|my\s+)?(?:(?!(?:rear|back|heated)\b)[a-z]+\s+){0,2}seats?`;
const SEATS_OUT=String.raw`(?:(?:take|pull|rip)\s+(?:out\s+${ANY_SEATS}|${ANY_SEATS}\s+out)\s+(?:and|then)\s+(?:then\s+)?)?`;
const STOCK_SEATS=String.raw`(?:the\s+|my\s+|its\s+)?(?:${STOCK_WORD}|old|previous)\s+(?:front\s+)?seats?`;
const STOCK_SEATS_RE=new RegExp(BACK_NOT+String.raw`\b${SEATS_OUT}(?:(?:put|bring|get|want|have)\s+${STOCK_SEATS}\s+back(?:\s+(?:in|on))?|(?:put|bring)\s+back\s+${STOCK_SEATS}|(?:(?:go|put it|change|swap|switch)\s+)?back\s+to\s+${STOCK_SEATS}|(?:put|set|take|bring|turn|change|switch|swap)\s+(?:the\s+|my\s+)?seats?\s+(?:back\s+)?to\s+(?:the\s+)?${STOCK_WORD}(?:\s+(?:ones|seats))?|seats?\s+back\s+to\s+${STOCK_WORD}|(?:swap|change|replace)\s+${ANY_SEATS}\s+(?:back\s+)?(?:for|with|to)\s+(?:the\s+|my\s+)?(?:${STOCK_WORD}|old|previous)\s+(?:seats?|ones)|(?:(?:put|go|fit|want|get|have)\s+)?(?:back\s+(?:to\s+|in\s+)?)?(?:the\s+)?seats\s+(?:that\s+|which\s+)?(?:it|the car|she)\s+came\s+with(?:\s+back(?:\s+(?:in|on))?)?|(?<=(?:^|[,.;!]|\b(?:and|then|want|have|fit|with|please))\s*(?:the\s+)?)${STOCK_WORD}\s+(?:front\s+)?seats?)`+BACK_END,"g");
// The extras that replace or re-cover the car's own seats; heated seats, harnesses and seat belts are add-ons and stay.
const SEAT_PARTS=["Bucket seats","Seat covers"];
// Going back to one standard area (Car #320, #322): what comes off for each. Everything else stays on the car.
const STOCK_AREAS={
  seats:{word:"seats?",items:SEAT_PARTS,are:"seats are"},
  engine:{word:String.raw`(?:engine|ecu)(?:\s+(?:re)?map|\s+tune|\s+power)?|(?:re)?map|tune|power`,mods:["tune"],items:[],are:"engine map is"},
  "steering wheel":{word:String.raw`steering(?:\s+wheel)?`,items:["Sport steering wheel"],are:"steering wheel is"},
  bonnet:{word:"bonnet|hood",items:["Carbon-fibre bonnet","Bonnet vents","Bonnet pins","Bonnet wrap","Air scoop"],are:"bonnet is"},
  interior:{word:"interior|cabin",items:[...SEAT_PARTS,"Sport steering wheel","Roll cage","Racing harnesses","Coloured seat belts","Dashboard trim","Floor mats","LED ambient interior lighting","LED interior bulbs","Short shifter","Alloy pedal covers","Boost gauge","Shift lights"],are:"interior is"}};
const areaOf=w=>Object.keys(STOCK_AREAS).find(k=>new RegExp(String.raw`(?:^|\s)(?:${STOCK_AREAS[k].word})$`).test(w));
const AREA=Object.keys(STOCK_AREAS).filter(k=>k!=="seats").map(k=>STOCK_AREAS[k].word).join("|"); // seats have their own rule above
const OLD_AREA=String.raw`(?:the\s+|my\s+|its\s+)?(?:${STOCK_WORD}|old|previous)\s+(${AREA})`;
// "Put the standard bonnet back", "back to the standard map", "back to standard power".
const AREA_BACK_RE=new RegExp(String.raw`\b(?:(?:put|bring|get|want|have)\s+${OLD_AREA}\s+back(?:\s+(?:on|in))?|(?:put|bring)\s+back\s+${OLD_AREA}|(?:(?:go|put it|change|swap|switch)\s+)?back\s+to\s+${OLD_AREA})`+BACK_END,"g");
// Words before "back to standard" that mean the whole car, so it's still a full reset.
const WHOLE_CAR=/(?:^|\s)(?:it|this|that|her|him|she|them|everything|all|lot|thing|things|whole|car|motor|vehicle|build|mods|parts|upgrades|way|same)$/;
const NOT_BACK=/\b(?:don'?t|do not|never|not)\s+(?:(?:want|need)\s+(?:to\s+)?)?(?:(?:put|set|take|bring|turn|change|switch|return|have|get|go)\s+)?$/;
/* "Remove everything except the wheels" (Car #324): a full clear that names parts to keep. Those stay exactly as they are
   and only the rest comes off. If a named part isn't on the car, or the message isn't clear, nothing changes and the chat asks.
   Builds ("everything except a wing") and plain resets don't match, so they're read as before. */
const KEEP_ALL=String.raw`(?:everything(?: else)?|it all|the lot|the rest|all(?: of)?(?: (?:the|my|its))?(?: other)? (?:mods|parts|upgrades|extras)|all of it)`;
const KEEP_OFF=String.raw`(?:remove|take off|get rid of|ditch|lose|bin|scrap|clear|delete|strip(?: off)?|undo)`;
const KEEP_STD=String.raw`back to (?:the )?(?:stock|standard|original|factory|normal)`;
const KEEP_BUT=String.raw`(?:except(?: for)?|apart from|other than|besides|but not|but(?! (?:not|keep|leave|add|fit|put|make|give|then|with|paint|wrap|lower|want|need|i|we|you|can|could|please|also|just|an?|some|new|bigger|smaller)\b))`;
const KEEP_CLEAR=String.raw`(?:${KEEP_OFF} ${KEEP_ALL}(?: off)?|take ${KEEP_ALL} off|(?:(?:put|take|set|bring|turn|change|go) )?(?:(?:it|this|the car|my car|the whole car|${KEEP_ALL}) )?${KEEP_STD}|make (?:it|the car) (?:standard|stock|original|normal|factory)(?: again)?|reset(?: (?:it|the car|my car|the build|${KEEP_ALL}))?|start (?:again|over)|strip (?:it|the car|my car) (?:back|down))(?: (?:from|on) (?:it|the car|my car))?`;
const KEEP_RES=[
  // "Put everything except the wheels back to standard", "take everything apart from the wheels off".
  new RegExp(String.raw`\b(?:put|take|set|bring|turn|change) ${KEEP_ALL},? ${KEEP_BUT} (.+?) (?:${KEEP_STD}|off)(?![a-z])(.*)$`),
  // "Keep the wheels and remove everything else".
  new RegExp(String.raw`\b(?:keep|leave) (?:just |only )?(.+?)(?:,| and| but| then)+ (?:${KEEP_OFF} (?:everything else|the rest)(?: off)?|take (?:everything else|the rest) off|(?:put|take|set|bring) (?:everything else|the rest) ${KEEP_STD})(?![a-z])(.*)$`),
  // "Remove everything except the wheels", "start again but keep the wheels".
  new RegExp(String.raw`\b${KEEP_CLEAR}\s*[,.;]?\s*(?:${KEEP_BUT}|(?:(?:and|but|just|please|only) )*(?:keep|leave)) (.+)()$`)];
// What each part can be called, once colours, sizes and finishes are taken off the front.
const KEEP_MODS={tune:"(?:engine )?(?:re)?map|(?:engine )?tune|stage [1-3](?: (?:re)?map| tune)?",intake:"(?:cold[- ]air )?intake|induction kit|air filter",exhaust:"exhausts?|cat[- ]?back(?: exhaust)?",
  wheels:"wheels?|rims?|alloys?|\\d{2}s",drop:"coilovers?|(?:lowering )?springs|suspension|lowering|drop|ride height|air (?:ride|suspension)",brakes:"brakes?|brake kit|calipers?",
  bodykit:"body ?kit|aero(?: kit)?",widebody:"wide ?body(?: kit| arches)?|arches",spoiler:"spoiler|wing|duck ?tail|gt[- ]wing",wrap:"wrap|vinyl wrap|paint(?:work| job)?|respray|colou?r",
  stripes:"(?:racing )?stripes?",tint:"(?:window )?tints?|tinted windows",lights:"(?:head|tail )?lights"};
// Extras that are part of how a kept part looks.
const KEEP_WITH={wheels:["Chrome wheel finish","Alloy wheel refurb","Centre cap swap"],exhaust:["Exhaust tip finish"],brakes:["Caliper paint"],lights:["Smoked headlights","Smoked tail lights"]};
function keepPlan(text){
  const t=paintNames(fixTypos(wheelBrands(String(text).toLowerCase()))).replace(/[’]/g,"'").replace(/\s+/g," ").trim()
    .replace(/\b(?:evrything|everthing|everyting|evreything|everythin|eveything)\b/g,"everything").replace(/\b(?:excpet|exept|expect for|execpt)\b/g,"except")
    .replace(/\b(?:don'?t|dont|do not) (?:touch|change|remove|take off|lose|delete)\b/g,(w,at,all)=>at&&/(?:except|apart from|but|keep|leave)\b/.test(all.slice(0,at))?"keep":w); // "... and don't touch the paint" is one more part to keep
  let m=null; for(const re of KEEP_RES) if((m=t.match(re))) break;
  if(!m) return null;
  const c=car(), mods=state.mods||{}, had=(mods.custom&&mods.custom.items)||[];
  const answer=reply=>({reply,switchCar:null,reset:false,apply:[],remove:[],notes:{}});
  if(CARS.some(x=>x.id!==c.id&&x.keys.some(k=>new RegExp("(^|[^a-z0-9])"+k.replace(/-/g,"\\-")+"([^a-z0-9]|$)").test(t)))) return answer("That names another car, so I haven't changed anything. Switch car first, or say which parts to keep on this one.");
  if(!Object.keys(mods).length) return answer("Your car is already standard, so there's nothing to take off.");
  // "I want the bonnet back to standard but keep the wheels" is about the bonnet, not a clear-out (Car #325).
  const lead=t.slice(0,m.index).trim();
  if(m[0].startsWith("back to")&&/\b(?:the|my|its) [a-z ]+$/.test(lead)&&areaOf(lead)&&!/\b(?:don't|dont|do not|never|not)\b/.test(t)) return null;
  // Anything before the request ("don't ...", "add underglow and ...") makes it unclear, so nothing is wiped on a guess.
  const before=t.slice(0,m.index).replace(/\b(?:please|pls|can|could|would|you|we|i'd|i'll|i|want|like|need|to|let's|lets|just|now|ok|okay|right|hi|hey|so|actually|then|go|and)\b|[^a-z0-9]/g,"");
  if(before) return answer("I wasn't sure about the first part of that, so I haven't changed anything. Please ask for the clear-out on its own, like \"remove everything except the wheels\".");
  // New requests after the kept parts ("... and add underglow") are read on their own, with only the kept parts on the car.
  const cut=(m[1]+(m[2]?" , "+m[2]:"")).match(/^(.*?)(?:\s*[.;!?]+\s*|\s*(?:,|\b(?:and|then|but|plus)\b)+\s*(?=(?:(?:and|then|also|please|i want to|can you|could you)\s+)*(?:add|fit|put|make|paint|wrap|lower|tint|give|remap|install|drop|slam|change|remove|take|lose|delete|get|i want|don'?t|do not)\s+\S)|$)(.*)$/);
  let list=" "+cut[1].replace(/[^a-z0-9' ,&+-]/g," ")+" ";
  let rest=cut[2].replace(/^[\s,.;!?]+|[\s,.;!?]+$/g,"");
  if(/^(?:please|pls|thanks|thank you|cheers|mate)?$/.test(rest)) rest="";
  const ids=new Set(), names=new Set(), unknown=[];
  // Fitted extras named in full first: some have "and" in the name.
  for(const i of [...had].sort((a,b)=>b.name.length-a.name.length)){
    const n=i.name.toLowerCase(), at=n?list.indexOf(" "+n):-1;
    if(at>=0&&!/[a-z0-9-]/.test(list[at+n.length+1]||"")){names.add(i.name); list=list.slice(0,at)+" , "+list.slice(at+n.length+1);}
  }
  const look=new Set([...COLOURS.flatMap(x=>x[0].split(" ")),...Object.keys(RIM_FINISH),..."matte matt satin gloss glossy metallic pearl chrome machined polished carbon fibre fiber smoked dark light tinted big bigger large small new nice loud louder valved forged mesh multi-spoke multi 5-spoke spoke monoblock deep-dish deep dish turbofan bbs bbs-mesh y-spoke split-spoke rear boot front sport alloy painted inch in".split(" ")]);
  const ends=s=>new RegExp(`^(?:${s})$`);
  for(const raw of list.split(/,|&|\+|\band\b|\bor\b|\bplus\b/)){
    const p=raw.replace(/\b(?:please|pls|thanks|thank you|cheers|mate)\b/g," ").replace(/\s+/g," ").trim()
      .replace(/^(?:(?:but|also|not|for|keep|leave|just|only|the|my|its|those|these|that|this)(?:\s+|$))+/,"")
      .replace(/\s+(?:alone|on|on it|on the car|as (?:it is|they are|is)|how (?:it is|they are)|where they are)$/,"").trim();
    if(!p) continue;
    const words=p.split(" "); while(words.length>1&&(look.has(words[0])||/^\d{2}(?:in|-inch)?$/.test(words[0]))) words.shift();
    const noun=words.join(" ");
    const known=EXTRA_PARTS.filter(e=>e.re.test(p));
    const id=Object.keys(KEEP_MODS).find(k=>ends(KEEP_MODS[k]).test(p)||ends(KEEP_MODS[k]).test(noun));
    const area=Object.keys(STOCK_AREAS).find(k=>k!=="engine"&&ends(STOCK_AREAS[k].word).test(p));
    let hit=false;
    const keepId=k=>{if(mods[k]){hit=true;ids.add(k);}};
    const keepNames=list=>had.filter(i=>list.includes(i.name)).forEach(i=>{hit=true;names.add(i.name);});
    keepNames(known.map(e=>e.name));
    // "Bonnet wrap" is that extra, not the whole car's wrap; "chrome wheels" is both the wheels and their finish.
    if(id&&(!known.length||id==="wheels")){keepId(id); keepNames(KEEP_WITH[id]||[]);}
    if(p==="engine") keepId("tune");
    if(area) keepNames(STOCK_AREAS[area].items);
    // Made-up parts: every word has to be in the part's name ("flames" is "Flames on the doors").
    if(!hit&&!id&&p.length>2) keepNames(had.filter(i=>p.split(" ").every(w=>(" "+i.name.toLowerCase()+" ").includes(" "+w+" "))).map(i=>i.name));
    if(!hit) unknown.push(p);
  }
  const small=s=>s.replace(/^[A-Z](?=[a-z])/,x=>x.toLowerCase());
  const say=(keys,items)=>[...keys.filter(k=>k!=="custom").map(k=>small(modLabel(k,mods[k]))),...items.map(i=>i.name)].join(", ");
  if(unknown.length||(!ids.size&&!names.size)) return answer(`${unknown.length?`I can't find "${unknown.join('" or "')}" on your car`:"I'm not sure which parts to keep"}, so I haven't changed anything. Your car has: ${say(Object.keys(mods),had)}. Which parts should I keep?`);
  const items=had.filter(i=>names.has(i.name)), keptMods={};
  for(const k of Object.keys(mods)) if(ids.has(k)) keptMods[k]=mods[k];
  if(items.length) keptMods.custom={...mods.custom,items};
  const remove=Object.keys(mods).filter(k=>!keptMods[k]), fewer=items.length>0&&items.length<had.length;
  const keptSay=say(Object.keys(keptMods),items), off=remove.length>0||fewer;
  let reply=off?`Everything else is off. Kept just as it was: ${keptSay}.`:`That's all that's on your car (${keptSay}), so there's nothing else to take off.`;
  let apply=fewer?[{id:"custom",params:keptMods.custom}]:[];
  if(rest){
    const full=state.mods; let next;
    try{state.mods=keptMods; next=planParts(rest);} finally{state.mods=full;}
    if(next.reset||next.switchCar||(!next.apply.length&&!next.remove.length)) return answer("I wasn't sure about the last part of that, so I haven't changed anything. Please ask for the clear-out on its own first.");
    for(const k of next.remove) if(!remove.includes(k)) remove.push(k);
    apply=[...apply.filter(a=>!next.remove.includes(a.id)&&!next.apply.some(b=>b.id===a.id)),...next.apply];
    reply=`${off?"Everything else is off. ":""}Kept: ${keptSay}. Then: ${next.reply}`;
  }
  return {reply,switchCar:null,reset:false,apply,remove,notes:{}};
}
/* "Don't remove the wheels", "don't reset it" (Car #327): a don't / do not / never in front of a removal or reset means no change
   for that bit. It's taken out and the rest of the message is read as usual. If the rest would still clear the car, nothing changes
   and the chat asks. "Why don't you remove it", "don't just remove the wheels" and "I don't want the wheels" aren't read this way. */
const DONT=String.raw`(?<!\bwhy (?:do |did )?(?:you |we |i )?)\b(?:(?:don'?t|do not|never|not)(?: ever)?(?: (?:(?:want|need|have|mean|wish|ask|like)(?: (?:you|it|us|me))? to|(?:want|like) you))?|didn'?t (?:want|ask|mean|say)(?: you)? to)\s+`;
const DONT_CAR=String.raw`(?:it(?: all)?|this|everything|all of it|the lot|(?:the |my )?(?:whole )?(?:car|build))`;
const DONT_RESET_RE=new RegExp(DONT+String.raw`(?:reset(?:ting)?(?: ${DONT_CAR})?|start(?:ing)? (?:again|over)|(?:(?:go|put|take|set|bring|turn|change)(?: ${DONT_CAR})? )?${KEEP_STD}|make (?:it|the car|my car) (?:standard|stock|original|normal|factory)(?: again)?|undo ${DONT_CAR})(?![a-z-])`,"g");
const DONT_OFF_RE=new RegExp(DONT+String.raw`(?:(?:remove|removing|take off|taking off|get rid of|getting rid of|ditch|lose|bin|scrap|clear|delete|strip(?: off)?|undo|wipe)\s+([^,.;!?]+)|take\s+((?:(?!\b(?:off|and|but)\b)[^,.;!?])+?)\s+off(?![a-z]))`);
// Where the part being left on ends: at a new request, or at a reason ("because I like them"), which is dropped.
const DONT_ASK=String.raw`(?:(?:just|then|also|please|instead|can you|could you|i want to|i want|i'd like)\s+)*(?:add|fit|put|make|give|install|change|swap|replace|remove|take|get|paint (?:it|the|my)|wrap (?:it|the|my)|tint (?:it|the|my)|lower|drop it|slam|keep|leave|reset|start (?:again|over)|lose|ditch|don'?t|do not|never|i want|i'd like)\b`;
const DONT_WHY=String.raw`(?:because|cos|cause|as|since|until|till|unless|yet|if|when)`;
// "No need to remove it", "you needn't reset it", "without taking the wheels off" and "avoid removing it" are read as "don't ..." (Car #331).
const DONT_DO={removing:"remove",taking:"take",getting:"get",ditching:"ditch",losing:"lose",binning:"bin",scrapping:"scrap",clearing:"clear",deleting:"delete",stripping:"strip",undoing:"undo",wiping:"wipe",resetting:"reset",starting:"start",going:"go",putting:"put",setting:"set",bringing:"bring",turning:"turn",changing:"change",making:"make"};
const DONT_ALSO_RE=new RegExp(String.raw`\b(?:(?:there(?:'?s| is)(?: really)? )?no need (?:for (?:you|me|us) )?to|(?:(?:you|we|i) )?(?:needn'?t|need not)|(?:(?:please|try to) )*avoid|without(?: (?:you|me))?(?: (?:having|needing|wanting) to)?) (${Object.entries(DONT_DO).flat().join("|")})\b`,"g");
function dontPlan(text){
  let t=paintNames(fixTypos(wheelBrands(String(text).toLowerCase().replace(/[’]/g,"'")))).replace(/\s+/g," ").trim();
  // Only when a removal or reset follows: "without making it lower" and "without losing comfort" are left as they are.
  t=t.replace(DONT_ALSO_RE,(m,v,at,all)=>{const d="don't "+(DONT_DO[v]||v), s=d+all.slice(at+m.length);
    if(d==="don't lose"&&!new RegExp(String.raw`^don't lose (?:(?:the|my|its|any|those|these) )*(?:${Object.values(KEEP_MODS).join("|")}|${KEEP_ALL}|it|them|anything)(?![a-z])`).test(s)) return m;
    return s.search(DONT_RESET_RE)===0||s.search(DONT_OFF_RE)===0?d:m;});
  if(!/\b(?:don'?t|didn'?t|not|never)\b/.test(t)) return null;
  const had=((state.mods||{}).custom&&state.mods.custom.items)||[], parts=[];
  let whole=false, hit=false;
  t=t.replace(DONT_RESET_RE,()=>{hit=whole=true; return " , ";});
  // A bare part name carries on the list ("the wheels and spoiler"); anything with a colour, size or "add" is a new request.
  const named=s=>{const w=s.replace(/^(?:(?:the|my|its|those|these|that)\s+)+/,"").trim();
    return Object.values(KEEP_MODS).some(x=>new RegExp(`^(?:${x})$`).test(w))||had.some(i=>i.name.toLowerCase()===w)
      ||(w!==s&&w.split(" ").length<4&&!/\b(?:can|should|is|are|needs?|off|go|too)\b/.test(w));};
  for(let m;(m=t.match(DONT_OFF_RE));){
    hit=true;
    let after=t.slice(m.index+m[0].length), obj=m[2]||"";
    if(!obj){
      const cut=m[1].match(new RegExp(String.raw`^(.*?)(?=\s+(?:and|or|nor|but|then|just|only|instead|${DONT_WHY})\b|\s*[&+]|\s+${DONT_ASK}|$)(.*)$`));
      obj=cut[1]; after=cut[2]+after;
    }
    const list=[obj];
    for(let n;(n=after.match(/^\s*(?:,\s*(?:and|or|nor)\b|,|\band\b|\bor\b|\bnor\b|&|\+)\s*((?:(?!\b(?:and|or|nor|but|then|because|just)\b)[^,.;!?&+])+)/));){
      const seg=n[1].trim().replace(/\s+(?:please|pls|thanks|yet)$/,"");
      if(new RegExp("^"+DONT_ASK).test(seg)||!named(seg)) break;
      list.push(seg); after=after.slice(n[0].length);
    }
    after=after.replace(new RegExp(String.raw`^\s*${DONT_WHY}\b(?:(?!\b(?:and|but|then|just)\s+${DONT_ASK})[^,.;!?])*`),"");
    // "Don't remove everything, just the wheels" asks for the wheels to come off.
    after=after.replace(/^[\s,.;]*(?:but\s+)?(?:just|only)\s+(?=(?:the|my)\s+[a-z -]+$)/," , remove ");
    for(const raw of list){
      const p=raw.replace(/(?:\s+(?:please|pls|thanks|mate|yet|off|from (?:it|the car|my car)))+$/,"").trim();
      if(new RegExp(`^(?:${DONT_CAR}|${KEEP_ALL}|all|anything|them|any(?: (?:parts|mods))?)(?: (?:back|down))?$`).test(p)) whole=true;
      else if(p&&!parts.includes(p)) parts.push(p);
    }
    // "... and make them black" is about the part just named.
    if(list.length===1&&/^(?:the|my|its)\s+[a-z ]+$/.test(obj)) after=after.replace(/\b(make|paint|change) them\b/,"$1 "+obj);
    t=t.slice(0,m.index)+" , "+after;
  }
  if(!hit) return null;
  const answer=reply=>({reply,switchCar:null,reset:false,apply:[],remove:[],notes:{}});
  const left=parts.length?`OK, I haven't taken off ${parts.length>1?parts.slice(0,-1).join(", ")+" or "+parts[parts.length-1]:parts[0]}.`:"OK, I haven't taken anything off.";
  const rest=t.replace(/^(?:[\s,.;!?]|\b(?:and|but|then|please)\b)+|(?:[\s,.;!?]|\b(?:and|but|then|please|just)\b)+$/g,"").replace(/(?:\s*,\s*)+/g," , ");
  if(!rest.replace(/\b(?:please|pls|thanks|thank you|cheers|mate|can|could|would|you|i|i'd|we|rather|no|yes|ok|okay|oh|wait|actually|hey|hi|so|just|and|but|or|to|it|them|yet|instead)\b|[^a-z0-9]/g,"")) return answer(left);
  const next=planParts(rest);
  if(next.reset) return answer(`I wasn't sure whether to clear the car, so I haven't changed anything. ${parts.length?`To take off the rest, say "remove everything except ${parts.join(" and ")}".`:'Say "back to standard" on its own to clear it.'}`);
  if(next.switchCar&&next.switchCar!==state.car) return answer("Switching car starts a fresh build without your parts, so I haven't changed anything. Ask for the other car on its own to switch.");
  if(/^Just say it simply/.test(next.reply)) return answer(left);
  return {...next,reply:parts.length?next.reply+" "+left.replace(/^OK, /,""):next.reply};
}
/* "Keep the wheels", "leave the wheels alone", "don't change the wheels" (Car #325): the part named stays exactly as it is and the
   rest of the message is done. Only when nothing new is asked of that part: "keep the wheels but make them black" and "keep the
   exhaust standard" don't match, so they're read as before. */
const LEAVE_NOT=/(?:\b(?:don'?t|do not|never|not|can'?t|cannot|won'?t|didn'?t|doesn'?t|why|how)\b(?:\s+(?!and\b|but\b|then\b)[a-z']+){0,4})\s*$/;
const LEAVE_PART=String.raw`((?:(?!\b(?:and|or|but|then|with|while|if|because|to|for|as|alone|on|the same|how|don'?t|doesn'?t)\b)[a-z0-9″" -])+?)`;
const LEAVE_END=String.raw`(?:\s+(?:please|pls|thanks|mate|though))*(?=\s*(?:$|[,.;!?&+]|\b(?:and|or|but|then|while|plus|because|cos|as i)\b|\b(?:add|fit|remove|lower it|remap it|(?:paint|wrap|tint) (?:it|the|my))(?:\s|$)))`;
const LEAVE_AS=String.raw`(?:\s+(?:alone|on|the same|unchanged|untouched|as (?:it is|they are|is)|how (?:it is|they are)|exactly as (?:it is|they are)))?`;
const LEAVE_RES=[
  new RegExp(String.raw`\b(?:keep|leave)\s+(?:(?:just|only)\s+)?${LEAVE_PART}${LEAVE_AS}${LEAVE_END}`,"g"),
  // "Don't change the wheels to black" is still no change, so what comes after "to" goes with it.
  new RegExp(String.raw`(?<!\bwhy (?:do |did )?(?:you |we |i )?)\b(?:(?:don'?t|do not|never)(?: (?:want|need)(?: you)? to| want you to)?\s+(?:change|touch|swap|replace|alter|mess with)|(?:there(?:'?s| is) )?no need to (?:change|touch|swap|replace)|(?:(?:you|we|i) )?(?:needn'?t|need not) (?:change|touch|swap|replace)|(?:avoid|without) (?:changing|touching|swapping|replacing|altering))\s+${LEAVE_PART}(?:\s+(?:to|for)\s+(?:(?!\b(?:and|but|then)\b)[^,.;!?])+)?${LEAVE_END}`,"g"),
  new RegExp(String.raw`\b((?:the|my)\s+[a-z -]+?)\s+(?:don'?t|doesn'?t|do not|does not)\s+need\s+(?:to be\s+(?:changed|removed|replaced|swapped)|changing|removing|replacing|swapping)${LEAVE_END}`,"g")];
const LEAVE_WANT_RE=new RegExp(String.raw`\bi still want\s+((?:the|my)\s+[a-z -]+?)${LEAVE_END}`,"g");
const LEAVE_LOOK=new Set("matte matt satin gloss glossy carbon fibre fiber smoked dark tinted big large new nice loud valved forged mesh multi-spoke monoblock deep-dish turbofan rear front alloy inch in".split(" "));
// Which part a few words name: {id} for a main part, {names} for fitted extras, or null when it isn't clearly one part.
function leavePart(words,bare){
  const mods=state.mods||{}, had=(mods.custom&&mods.custom.items)||[];
  let p=words.replace(/\s+/g," ").trim();
  const det=/^(?:the|my|its|those|these)\s/.test(p);
  p=p.replace(/^(?:(?:the|my|its|those|these)\s+)+/,"");
  if(!p||(bare&&!det&&p.includes(" "))) return null;
  const is=(re,s)=>new RegExp(`^(?:${re})$`).test(s);
  const extra=had.filter(i=>i.name.toLowerCase()===p||EXTRA_PARTS.some(e=>e.name===i.name&&e.re.test(p)));
  if(extra.length&&!is(KEEP_MODS.wheels,p.split(" ").pop())) return {say:p,id:"",names:extra.map(i=>i.name)};
  const w=p.split(" ");
  while(w.length>1&&(LEAVE_LOOK.has(w[0])||RIM_FINISH[w[0]]||COLOURS.some(x=>x[0]===w[0])||/^\d{2}(?:in|-inch|"|″)?$/.test(w[0]))) w.shift();
  const noun=w.join(" ");
  const id=Object.keys(KEEP_MODS).find(k=>is(KEEP_MODS[k],p))||(!EXTRA_PARTS.some(e=>e.re.test(p))&&Object.keys(KEEP_MODS).find(k=>is(KEEP_MODS[k],noun)))||(is(KEEP_MODS.wheels,noun)?"wheels":"");
  if(id) return {say:p,id,names:had.filter(i=>(KEEP_WITH[id]||[]).includes(i.name)).map(i=>i.name)};
  const area=Object.keys(STOCK_AREAS).find(k=>is(STOCK_AREAS[k].word,p));
  if(area) return {say:p,id:(STOCK_AREAS[area].mods||[])[0]||"",names:had.filter(i=>STOCK_AREAS[area].items.includes(i.name)).map(i=>i.name)};
  return null;
}
function leavePlan(text){
  let t=paintNames(fixTypos(wheelBrands(String(text).toLowerCase().replace(/[’]/g,"'")))).replace(/\s+/g," ").trim();
  if(!/\b(?:keep|leave|still want|change|changing|touch|touching|swap|swapping|replace|replacing|alter|altering|mess|need)\b/.test(t)) return null;
  const parts=[]; let only=false, unclear=false, firm=false;
  const mods=state.mods||{}, had=(mods.custom&&mods.custom.items)||[];
  const take=(re,i)=>{
    re.lastIndex=0;
    for(let m;(m=re.exec(t));){
      const part=leavePart(m[1]), before=t.slice(0,m.index);
      if(!part||(i===0&&LEAVE_NOT.test(before))||(i===3&&!(part.id&&mods[part.id])&&!part.names.length)) continue;
      let after=t.slice(m.index+m[0].length);
      const list=[part];
      // "The wheels and the spoiler": only words that are a part and nothing else carry the list on.
      for(let n;(n=after.match(/^\s*(?:,\s*(?:and|or)\b|,|\band\b|\bor\b|&|\+)\s*((?:(?!\b(?:and|or|but|then)\b)[^,.;!?&+])+)/));){
        const next=leavePart(n[1].replace(/\s+(?:alone|on|the same|as they are|please|pls|thanks)\s*$/,""),true); if(!next) break;
        list.push(next); after=after.slice(n[0].length);
      }
      // A new look for the part itself ("but make them black", "but in black") isn't "leave it alone".
      if(/^[\s,]*(?:(?:and|but|just|then|please)\s+)*(?:(?:make|paint|change|turn|wrap|get|have|want|put|swap|refurb|polish|powder ?coat)\s+(?:them|those|these)\b|in\s)/.test(after)
        ||(!/s$/.test(list[list.length-1].say)&&/^[\s,]*(?:but|just)\s+(?:(?:just|please)\s+)*(?:make|paint|change|turn|wrap)\s+it\b/.test(after))){unclear=true;return;}
      after=after.replace(/^\s*(?:because|cos|as i)\b(?:(?!\b(?:and|but|then)\b)[^,.;!?])*/,"");
      if(/\b(?:just|only)\b/.test(m[0])||/\b(?:just|only)(?: want to)?\s*$/.test(before)) only=true;
      if(i===1||i===2) firm=true;
      for(const x of list) if(!parts.some(y=>y.say===x.say)) parts.push(x);
      t=before+" , "+after; re.lastIndex=0;
    }
  };
  // "Don't change ..." first, so "keep" never sees the middle of it.
  take(LEAVE_RES[1],1); take(LEAVE_RES[2],2); take(LEAVE_RES[0],0); take(LEAVE_WANT_RE,3);
  if(unclear||!parts.length) return null;
  const and=a=>a.length>1?a.slice(0,-1).join(", ")+" and "+a[a.length-1]:a[0];
  const answer=reply=>({reply,switchCar:null,reset:false,apply:[],remove:[],notes:{}});
  const named=and(parts.map(x=>x.say)), left=`I've left the ${named} alone.`;
  const rest=t.replace(/^(?:[\s,.;!?]|\b(?:and|but|then|please|while|also)\b)+|(?:[\s,.;!?]|\b(?:and|but|then|please|just|while|also)\b)+$/g,"").replace(/(?:\s*,\s*)+/g," , ");
  if(!rest.replace(/\b(?:please|pls|thanks|thank you|cheers|mate|can|could|would|should|you|i|i'd|i'll|we|want|like|need|rather|prefer|to|no|yes|ok|okay|oh|wait|actually|hey|hi|so|just|only|and|but|or|it|them|instead|still|let's|lets|think)\b|[^a-z0-9]/g,""))
    return answer(`OK, ${left}${only?` To take off the rest, say "remove everything except the ${named}".`:""}`);
  // Kept extras are put to one side while the rest is read, so it can't take them off or say it has.
  const ids=parts.map(x=>x.id).filter(Boolean), names=parts.flatMap(x=>x.names), kept=had.filter(i=>names.includes(i.name)), c=car(), full=state.mods;
  let next;
  try{
    if(kept.length){const others=had.filter(i=>!kept.includes(i)); state.mods={...mods}; if(others.length) state.mods.custom={...mods.custom,items:others}; else delete state.mods.custom;}
    next=planParts(rest);
  } finally{state.mods=full;}
  if(next.switchCar&&next.switchCar!==state.car) return answer("Switching car starts a fresh build without your parts, so I haven't changed anything. Ask for the other car on its own to switch.");
  if(next.reset) return answer(`I wasn't sure whether to clear the car, so I haven't changed anything. To take off the rest, say "remove everything except the ${named}".`);
  if(/^Just say it simply/.test(next.reply)) return answer(`OK, ${left}`);
  // A build ("full track build but keep the wheels") can't change a part that was left alone, and nor can anything after "don't
  // change it". "Keep the spoiler but add a bigger wing" asks for a new one, so that's read as before.
  const clash=next.apply.filter(a=>ids.includes(a.id));
  if(clash.length&&!firm&&next.apply.filter(a=>a.id!=="custom").length<4) return null;
  let reply=next.reply;
  for(const a of clash){
    const label=modLabel(a.id,sanitize(a.id,a.params,c)).toLowerCase();
    reply=reply.replace(", "+label,"").replace(label+", ","").replace(`Fitted: ${label}.`,"");
    if(a.id==="tune") reply=reply.replace("Remember to tell your insurer about any power upgrade.","");
    if(a.id==="drop") reply=reply.replace(/(?:Raise it up|Watch out) for speed bumps\./,"");
  }
  const apply=next.apply.filter(a=>!ids.includes(a.id)); let remove=next.remove.filter(id=>!ids.includes(id));
  if(kept.length){
    // Back in the order they were in, with anything new at the end.
    const cu=apply.find(a=>a.id==="custom");
    if(cu||remove.includes("custom")){
      const now=cu?(cu.params.items||[]).filter(i=>!names.includes(i.name)):[];
      const items=[...had.filter(i=>kept.includes(i)||now.some(x=>x.name===i.name)).map(i=>kept.includes(i)?i:now.find(x=>x.name===i.name)),...now.filter(x=>!had.some(i=>i.name===x.name))];
      remove=remove.filter(id=>id!=="custom");
      if(cu) cu.params={...cu.params,items}; else apply.push({id:"custom",params:{...mods.custom,items}});
    }
  }
  return {...next,apply,remove,reply:(reply.replace(/\s+/g," ").trim()+" "+left).trim()};
}
/* "Keep everything", "don't change anything", "leave it alone" (Car #342): nothing on the car changes, and anything else asked for
   is done. "Everything" here used to read as the track build. "Everything except a wing" on its own doesn't match. */
const ALL_AS=String.raw`(?:alone|the same|unchanged|untouched|like that|(?:exactly )?(?:as|how) (?:it|they) (?:is|are)|(?:exactly )?as is)`;
const ALL_WHAT=String.raw`(?:everything|it all|all of it|the lot|(?:all )?(?:of )?(?:the|my) (?:mods|parts|upgrades)|(?:the|my) (?:whole )?(?:car|build))`;
const ALL_RES=[
  new RegExp(String.raw`(?<!\bwhy (?:do |did )?(?:you |we |i )?)\b(?:(?:don'?t|do not|never)(?: (?:want|need)(?: you)? to| want you to)?\s+(?:change|touch|swap|replace|alter|mess with)|without (?:changing|touching|altering))\s+(?:anything|everything|a thing|any of it|it|the car|my car)( else)?${LEAVE_END}`),
  new RegExp(String.raw`\b(?:keep|leave)\s+(?:${ALL_WHAT}|the rest)( else)?(?:\s+${ALL_AS})?${LEAVE_END}`),
  new RegExp(String.raw`\b(?:keep|leave)\s+it()\s+${ALL_AS}${LEAVE_END}`)];
// "Keep everything off / standard / black", "keep everything except the wheels": not sure what's wanted, so nothing changes and it asks.
const ALL_ASK_RE=new RegExp(String.raw`\b(?:keep|leave)\s+everything(?:\s+${ALL_AS})?\s+(?:(off|stock|standard|original|factory|normal)(?![a-z])|(?!please|pls|thanks|mate|though|else|${ALL_AS})[a-z]+\s*$|(?:except|apart from|other than|bar|but)(?: for)?\s+(?!(?:please\s+)?${DONT_ASK}))`);
const LEAVE_FILL=/\b(?:please|pls|thanks|thank you|cheers|mate|can|could|would|should|you|i|i'd|i'll|we|want|like|need|rather|prefer|to|no|yes|ok|okay|oh|wait|actually|hey|hi|so|just|only|and|but|or|then|also|while|it|them|instead|still|let's|lets|think)\b|[^a-z0-9]/g;
const tidyRest=s=>s.replace(/^(?:[\s,.;!?]|\b(?:and|but|then|please|while|also)\b)+|(?:[\s,.;!?]|\b(?:and|but|then|please|just|while|also)\b)+$/g,"").replace(/(?:\s*,\s*)+/g," , ");
const noChange=reply=>({reply,switchCar:null,reset:false,apply:[],remove:[],notes:{}});
// Takes the names of parts that won't be fitted out of a reply.
function dropFromReply(reply,out,c){
  for(const a of out){
    const label=(a.name||modLabel(a.id,sanitize(a.id,a.params,c))).toLowerCase();
    for(const x of [", "+label,label+", ",`fitted: ${label}.`]){const at=reply.toLowerCase().indexOf(x); if(at>=0){reply=reply.slice(0,at)+reply.slice(at+x.length); break;}}
    if(a.id==="tune") reply=reply.replace("Remember to tell your insurer about any power upgrade.","");
    if(a.id==="drop") reply=reply.replace(/(?:Raise it up|Watch out) for speed bumps\./,"");
  }
  return reply.replace(/\s+/g," ").trim();
}
function keepAllPlan(text){
  let t=paintNames(fixTypos(wheelBrands(String(text).toLowerCase().replace(/[’]/g,"'")))).replace(/\s+/g," ").trim()
    .replace(/\b(?:evrything|everthing|everyting|evreything|everythin|eveything)\b/g,"everything");
  if(!/\b(?:keep|leave|change|changing|touch|touching|swap|replace|alter|altering|mess)\b/.test(t)) return null;
  const ask=t.match(ALL_ASK_RE);
  if(ask&&!LEAVE_NOT.test(t.slice(0,ask.index))) return noChange(`I wasn't sure about that, so I haven't changed anything. ${ask[1]?'To take every part off, say "back to standard".':'To take one part off, say "remove" and its name.'}`);
  let hit=false, strict=false;
  ALL_RES.forEach((re,i)=>{
    const m=t.match(re); if(!m) return;
    const before=t.slice(0,m.index), it=i===2||(i===0&&/\bit\b/.test(m[0])&&!/any of it/.test(m[0]));
    // "Leave it alone" after other words is about the part just named, so it's read as before.
    if((i>0&&LEAVE_NOT.test(before))||(it&&before.replace(LEAVE_FILL,""))) return;
    hit=true; if(!m[1]&&!/\bthe rest\b/.test(m[0])) strict=true;
    // "I like the wheels, don't change anything": the first bit asks for nothing.
    const chat=/\b(?:like|love|happy|perfect|nice|good|great)\b/.test(before)&&!new RegExp(String.raw`\b${DONT_ASK}`).test(before);
    t=(chat?"":before)+" , "+t.slice(m.index+m[0].length).replace(/^\s*(?:because|cos|as i)\b(?:(?!\b(?:and|but|then)\b)[^,.;!?])*/,"");
  });
  if(!hit) return null;
  const left="OK, I haven't changed anything.", rest=tidyRest(t);
  if(!rest.replace(LEAVE_FILL,"")) return noChange(left);
  const next=planParts(rest), mods=state.mods||{}, c=car();
  if(strict&&next.switchCar&&next.switchCar!==state.car) return noChange("Switching car starts a fresh build without your parts, so I haven't changed anything. Ask for the other car on its own to switch.");
  if(strict&&next.reset) return noChange('I wasn\'t sure whether to clear the car, so I haven\'t changed anything. Say "back to standard" on its own to clear it.');
  if(/^Just say it simply/.test(next.reply)) return noChange(left);
  // "Track build but keep everything": only the parts that aren't on the car yet are fitted.
  const main=next.apply.filter(a=>a.id!=="custom"), clash=strict&&main.length>3?main.filter(a=>mods[a.id]):[];
  if(!clash.length) return next;
  return {...next,apply:next.apply.filter(a=>!clash.includes(a)),reply:(dropFromReply(next.reply,clash,c)+" I've left the parts already on your car alone.").trim()};
}
/* "Leave the spoiler off", "keep the body kit off", "keep the exhaust standard" (Car #342): that part isn't fitted and the rest of
   the message is done. If it's already on the car it stays on, and the chat says how to take it off. "Leave the front plate off"
   is a part of its own (Front plate delete), so plates are read as before. */
const OFF_RE=/\b(?:keep|leave)\s+((?:(?!\b(?:keep|leave|but|then|with|to|for|it|them|off|on|alone|take|taking|get|turn|switch|put|add|fit|make|remove|plates?|stock|standard|original|factory)\b)[a-z0-9 &-])+?)\s+(?:off|(?:completely |totally )?(?:stock|standard|original|factory))(?:\s+(?:it|the car|my car))?(?:\s+(?:please|pls|thanks|mate|though))*(?=\s*(?:$|[,.;!?]|\b(?:and|but|then|while|because|cos)\b))/;
function keepOffPlan(text){
  const t=paintNames(fixTypos(wheelBrands(String(text).toLowerCase().replace(/[’]/g,"'")))).replace(/\s+/g," ").trim();
  const m=t.match(OFF_RE);
  if(!m||LEAVE_NOT.test(t.slice(0,m.index))) return null;
  const parts=[];
  for(const w of m[1].split(/\s*(?:&|\band\b|\bor\b)\s*/).filter(Boolean)){
    const bare=w.replace(/^(?:(?:the|my|its|any|a|an)\s+)+/,"").trim(), extra=EXTRA_PARTS.filter(e=>e.re.test(bare));
    const p=leavePart(w)||(extra.length?{say:bare,id:"",names:extra.map(e=>e.name)}:null);
    if(!p) return null;
    parts.push(p);
  }
  if(!parts.length) return null;
  const mods=state.mods||{}, had=(mods.custom&&mods.custom.items)||[], c=car();
  const join=a=>a.length>1?a.slice(0,-1).join(", ")+" and "+a[a.length-1]:a[0];
  const isOn=p=>!!((p.id&&mods[p.id])||had.some(i=>p.names.includes(i.name)));
  const tail=next=>{
    const fresh=next&&(next.reset||(next.switchCar&&next.switchCar!==state.car));
    const on=fresh?[]:parts.filter(p=>isOn(p)&&!(next&&next.remove.includes(p.id))), not=parts.filter(p=>!on.includes(p));
    const out=[];
    if(not.length) out.push(`I haven't fitted anything for the ${join(not.map(p=>p.say))}.`);
    if(on.length) out.push(`Your car already has a change there (${join(on.map(p=>p.say))}), which I've left alone. To undo it, say "remove the ${join(on.map(p=>p.say))}".`);
    return out.join(" ");
  };
  const rest=tidyRest(t.slice(0,m.index)+" , "+t.slice(m.index+m[0].length));
  if(!rest.replace(LEAVE_FILL,"")) return noChange("OK. "+tail());
  const next=planParts(rest);
  if(/^Just say it simply/.test(next.reply)) return noChange("OK. "+tail());
  const ids=parts.map(p=>p.id).filter(Boolean), names=parts.flatMap(p=>p.names), out=next.apply.filter(a=>ids.includes(a.id)), apply=[];
  for(const a of next.apply){
    if(out.includes(a)) continue;
    if(a.id!=="custom"){apply.push(a);continue;}
    const all=a.params.items||[], items=all.filter(i=>!names.includes(i.name)||had.some(x=>x.name===i.name));
    out.push(...all.filter(i=>!items.includes(i)));
    if(items.length) apply.push({...a,params:{...a.params,items}});
  }
  return {...next,apply,reply:(dropFromReply(next.reply,out,c)+" "+tail(next)).trim()};
}
/* A bit more or less of what's already fitted (Car #332): "another 10mm", "go lower", "bigger wheels". */
const MORE_MM_RE=/\b(?:another|an? (?:extra|further|additional)|extra|a further|further|additional)\s+(\d{1,2})\s*mm\b(?!\s*(?:wheel\s+)?spacers?)|\b(\d{1,2})\s*mm\s+(?:more|further|extra)\b(?!\s*(?:wheel\s+)?spacers?)/;
const MORE_INCH_RE=/\b(?:another|an? (?:extra|further)|a further)\s+(?:(half) an? |(one|1)\s+)?inch\b(?!\s+(?:bigger|smaller|wheels?|rims?|alloys?))/;
const MORE_LOW_RE=/\b(?:go|(?:make|get|bring|want|have) (?:it|the car|my car|her)|sit)\s+(?:(?:even|a bit|a little|a touch|slightly|still|much)\s+)*lower\b|\b(?:even|still|a bit|a little|a touch|slightly)\s+lower\b|\b(?:lower|drop|slam)\s+(?:it |the car |her )?(?:(?:even|a bit|a little|a touch|some|slightly|down)\s+)*(?:more|further|again)\b(?=\s*(?:$|[,.!?;]|and\b|then\b|please\b|but\b|with\b))/;
const SIZE_GAP=String.raw`(?:(?!(?:and|with|but|then|plus|or|add|spoiler|wing|brakes?|exhaust|turbo|calipers?|kit|arches|splitter|diffuser|intake)\b)[a-z-]+\s+){0,2}`;
const FINISH_END=String.raw`(?=\s*(?:$|[,.;!?]|(?:and|but|then|please|pls|too|instead|again|now)\b))`;
const CHROME_AFTER_RE=new RegExp(String.raw`(?<!steering )\b(wheels?|rims?|alloys?)\s+(?:(?:in|to|to be)\s+)?chrome`+FINISH_END,"g");
const CHROME_TO_RE=new RegExp(String.raw`\bchrome\s+(wheels?|rims?|alloys?)\s+(?:(?:to|for|into|in)\s+)?((?:(?:matte?|gloss|satin)\s+)?(?:${Object.keys(RIM_FINISH).filter(k=>!/chrome|-/.test(k)).join("|")}))(?:\s+(?:ones|wheels|rims|alloys))?`+FINISH_END,"g");
const WHEEL_STEP_RE=new RegExp(String.raw`\b(bigger|larger|smaller)\s+${SIZE_GAP}(?:wheels?|rims?|alloys?)\b(?!\s+(?:arch|spacers?|nuts?))|(?<!steering )\b(?:wheels?|rims?|alloys?)\s+${SIZE_GAP}(bigger|larger|smaller)\b(?!\s+(?:spoiler|wing|brakes?|exhaust|turbo|calipers?|kit|arches|splitter|diffuser|intake)\b)`);
function planParts(text){
  const keeping=keepPlan(text); if(keeping) return keeping;
  const dont=dontPlan(text); if(dont) return dont;
  const all=keepAllPlan(text); if(all) return all;
  const off=keepOffPlan(text); if(off) return off;
  const leave=leavePlan(text); if(leave) return leave;
  let t=" "+paintNames(fixTypos(wheelBrands(text.toLowerCase())))+" "; const apply=[],remove=[]; let switchCar=null, reset=false;
  // "Make the wheels chrome" is "chrome wheels", and "change the chrome wheels to black" is "black wheels" (Car #305).
  t=t.replace(CHROME_AFTER_RE,"chrome $1").replace(CHROME_TO_RE,"$2 $1");
  // "Scoop on the bonnet" is the bonnet scoop; "carbon lip" / "carbon front lip" is the carbon-look front splitter (Car #267; on its own since Car #268).
  // "Carbon lip spoiler", "lip kit", "boot lip" keep their own meaning.
  // "Make the seats red", "make the interior red", "retrim the seats in red leather": the red leather Seat covers, like "red interior" (Car #279).
  t=t.replace(SEAT_COLOUR_RE,(m,c1,m1,c2,m2)=>" "+(c1||c2)+" "+(m1||m2||"leather")+" seats ");
  t=t.replace(/\b(?:an?\s+|some\s+)?(?:air\s+)?scoops?\s+(?:on|onto|in|for)\s+(?:the\s+|my\s+|its\s+)?(bonnet|hood|roof)\b/g," $1 scoop ")
     .replace(/\bcarbon(?:[- ]fib(?:re|er))?\s+(?:front\s+)?lips?\b(?!\s*(?:spoilers?|kits?))/g," carbon front lip ")
  // "Pop and bang map", "pop n bang tune", "pop & bang": the same as "pops and bangs" (Car #276).
     .replace(/\b(?:an?\s+|some\s+)?pops?\s*(?:and|n|'n'?|&|\+)\s*bangs?(?:\s+(?:maps?|tunes?|remaps?|settings?))?(?![\w])/g," pops and bangs ");
  // "Golf R look", "golf r bumpers", "R-Line", "make it look like an R": the R look kit from existing parts (Car #150), not a car switch.
  // Only a bare "golf r" asked on another car still switches to the Golf (then fits the kit).
  const GOLF_R_RE=/\b(?:(?:vw |volkswagen )?golf\s+r(?![a-z0-9])(?:[- ]?line\b)?|r[- ]line\b|(?:look|looks|style)\s+like\s+an?\s+r(?![a-z0-9]))/g;
  let rLook=null;
  // "Add a golf r badge", "r badges", "R emblems": just the badges (about £40), not the whole R look (Car #249).
  const R_BADGE_RE=/\b(?:(?:vw |volkswagen )?golf\s+)?r\s+(?:badges?|emblems?|logos?)\b/g;
  const rBadge=R_BADGE_RE.test(t)&&!/\bline\b/.test(t), rBadgeOff=rBadge&&/\b(?:remove|take|get rid|delete|ditch|lose|no)\b/.test(t);
  if(rBadge) t=t.replace(R_BADGE_RE," r-badges ");
  if(GOLF_R_RE.test(t)){const toGolf=state.car!=="golf"&&/golf/.test(t)&&!/look|style|bumper|kit|skirt|\bline\b/.test(t);
    rLook=/r[- ]line/.test(t)?"rline":"r";
    if(/\bblue\b/.test(t)&&!/\b(?:lapiz|estoril|portimao|snapper rocks|miami|baby|navy|sky|light|pale)\s+blue\b/.test(t)) t=t.replace(/\b(?:(?:dark|bright|deep)\s+)?blue\b/g," lapiz blue ");
    t=(toGolf?" golf ":"")+(rLook==="r"?" quad tips ":"")+" side skirts 19 inch silver wheels , "+t.replace(GOLF_R_RE," ").replace(/\b(?:bumpers?|body ?kit|kit|style|look|wheels?|rims?|alloys?|exhausts?)\b/g," ");}
  // "red golf badges" is about the badges, not a car switch (Car #163).
  const tSw=t.replace(/\b[a-z0-9-]+\s+(?=(?:badges?|emblems?)\b)/g," ");
  for(const c of CARS){if(c.keys.some(k=>new RegExp("(^|[^a-z0-9])"+k.replace(/[-]/g,"\\-")+"([^a-z0-9]|$)").test(tSw))){switchCar=c.id;break;}}
  // Just the make ("bmw please", "show me the bmw", "switch to the vw") switches car too.
  // Only when that part of the sentence is nothing but the make, so "bmw wheels" on the Golf stays a wheel request.
  if(!switchCar){
    const MAKE_WORDS={volkswagen:["vw","volkswagen","volkswagon"],bmw:["bmw","beemer","bimmer"]};
    const FILLER=/\b(can|could|i|we|you|please|pls|show|me|us|the|a|an|my|switch|swap|change|go|back|to|into|over|let'?s|lets|see|look|at|try|use|load|open|pick|choose|select|want|get|have|do|drive|build|car|one|instead|now|then|ok|okay|thanks|cheers|just|let)\b/g;
    for(const part of t.split(/[,.;!?]|\band\b|\bor\b/)){
      const left=part.replace(FILLER," ").trim();
      const hit=left&&CARS.find(x=>(MAKE_WORDS[x.make.toLowerCase()]||[x.make.toLowerCase()]).includes(left));
      if(hit){switchCar=hit.id;break;}
    }
  }
  const c=CARS.find(x=>x.id===(switchCar||state.car));
  // A car we have specs for but no 3D model ("porsche 911", "civic type r") isn't fitted as a part: the reply says it isn't in the studio yet.
  // Words shared with shown cars or other things ("ford", "v8", "mk5") don't count.
  const hiddenNote=[];
  if(!switchCar){const shownMakes=CARS.map(x=>x.make.toLowerCase());
    for(const h of ALL_CARS){if(CARS.includes(h)) continue;
      const ks=h.keys.filter(k=>!shownMakes.includes(k)&&!["v8","mk5"].includes(k)), re=new RegExp("(^|[^a-z0-9])("+ks.map(k=>k.replace(/[-]/g,"\-")).join("|")+")(?=[^a-z0-9]|$)","g");
      if(ks.length&&re.test(t)){t=t.replace(re," ").replace(new RegExp("\b"+h.make.toLowerCase().replace(/[-]/g,"\-")+"\b","g")," ");
        const shown=CARS.map(x=>x.make==="Volkswagen"?x.model:x.make+" "+x.model.split(" ")[0]);
        hiddenNote.push(`The ${h.make} ${h.model} isn't in the studio yet. For now you can build the ${shown.slice(0,-1).join(", ")} or ${shown[shown.length-1]}.`);break;}}}
  // A reset phrase is taken out of the text so words like "everything" can't also trigger other parts.
  // "remove all" only counts as a reset when nothing specific follows ("remove all the stripes" just removes stripes).
  const RESET_RE=/\b(reset|(?:put it |take it |go )?back to (?:stock|standard|original|factory)|undo (?:everything|it all|all|the lot)|clear (?:everything|it all|the lot)|start (again|over)|remove (everything|all(?=\s*(?:$|[,.;!]|\band\b|\bthe (?:mods|parts|upgrades)\b|\bmods\b|\bparts\b|\bupgrades\b|\bof it\b))))\b/g;
  // "Stock wheels", "standard exhaust", "put the wheels back to stock" take that part off (back to the factory one), so they're read before the reset rule.
  const STOCK_PART={wheel:"wheels",wheels:"wheels",rim:"wheels",rims:"wheels",alloy:"wheels",alloys:"wheels",exhaust:"exhaust",suspension:"suspension",height:"suspension","ride height":"suspension",brake:"brakes",brakes:"brakes",calipers:"brakes",lights:"lights",headlights:"lights",bumper:"body kit",taillights:"lights","tail lights":"lights",windows:"tint",glass:"tint",spoiler:"spoiler",bumpers:"body kit",paint:"wrap",colour:"wrap",color:"wrap"};
  // "Quieter exhaust" / "make the exhaust quieter" means back to the standard exhaust, the quietest one.
  const QUIET_RE=/\b(?:quiet(?:er)?|silent|less (?:loud|noisy)|toned?[- ]down)\s+(?:the\s+)?exhausts?\b|\bexhausts?\s+(?:a (?:bit|little|lot)\s+)?(?:quieter|less (?:loud|noisy))\b|\b(?:tone|turn)\s+(?:the\s+)?exhausts?\s+down\b|\bmake\s+(?:it|the car|her|him)\s+(?:a (?:bit|little|lot)\s+)?(?:quieter|less (?:loud|noisy))\b|\bquieter\s+please\b|\b(?:it'?s|its|it is|exhaust is|way)?\s*too (?:loud|noisy)\b/g;
  // "Get rid of everything", "take it all off", "make it standard again" mean back to stock, not the "everything" track build (Car #235).
  t=t.replace(/\b(?:get rid of|ditch|lose|bin|scrap)\s+(?:everything|it all|the lot|all (?:of )?(?:the |my |its )?(?:mods|parts|upgrades|extras))\b|\btake\s+(?:it all|everything|the lot|all (?:the |my )?(?:mods|parts|upgrades))\s+off\b|\bmake\s+(?:it|the car)\s+(?:standard|stock|original|normal|factory)\s+again\b/g," reset ");
  // "Put the interior back to how it was" means back to standard. "Put it back how it was" is left alone: that's closer to an undo (Car #234, #323).
  t=t.replace(/\b(?!(?:it|that|this|them)\b)([a-z]+)\s+back\s+to\s+(?:how|the way)\s+(?:it|they)\s+(?:was|were)(?:\s+(?:before|originally))?(?![a-z])/g,"$1 back to standard");
  // "Put everything back to standard": "everything" goes with it, so it can't also fit the "everything" track build (Car #323).
  t=t.replace(new RegExp(String.raw`(?:\b(?:put|take|set|bring|turn|change|switch|return|get|go)\s+)?\b${KEEP_ALL}\s+(?:goes\s+)?${KEEP_STD}(?![a-z-])(?:\s+again\b)?(?=\s*(?:$|[,.;!?]|(?:and|then|but|please|pls|now|for|on|mate|thanks|cheers)\b))`,"g"),(m,at)=>NOT_BACK.test(t.slice(0,at))?" , ":" reset ");
  // "Spoiler delete" / "add a rear wing delete" means taking the spoiler off, not fitting one (Car #259).
  t=t.replace(/\b(?:(?:add|fit|get|want|do|give it)\s+)?(?:an?\s+|the\s+|my\s+)?(?:rear\s+|boot\s+|back\s+)?(?:spoiler|wing)\s+delete\b/g," remove the spoiler ");
  // "Take the wheels off" / "take my spoiler off" means remove them, the same as "take off the wheels".
  t=t.replace(/\btake\s+(?:the\s+|my\s+|that\s+|those\s+)?([a-z][a-z -]{1,30}?)\s+off\b/g,(m,w)=>/^(?:it|them|everything|all)$/.test(w)?m:" remove the "+w+" ");
  // "Not too loud" / "nothing too noisy" is a limit, not a complaint: blank it so it can't read as "quieter" (Car #106).
  const NOT_LOUD_RE=/\b(?:not|nothing|isn'?t|aren'?t|won'?t be|don'?t want it)\s+(?:too|that|so|overly|crazy|stupidly)\s+(?:loud|noisy)\b/g;
  const notLoud=NOT_LOUD_RE.test(t); if(notLoud) t=t.replace(NOT_LOUD_RE," ");
  // "Spoiler not too big" / "nothing too big on the wing" means a small one, not the GT wing.
  if(/spoiler|\bwing\b|duck ?tail/.test(t)) t=t.replace(/\b(?:not|nothing|isn'?t|don'?t want (?:it|anything))\s+(?:too|that|so|overly|crazy)\s+(?:big|large|huge|tall|much|over the top)\b/g," subtle ");
  const quiet=QUIET_RE.test(t); if(quiet) t=t.replace(QUIET_RE," standard exhaust ");
  // "Carbon (kidney) grilles": the studio's grille part is gloss black, so fit that and say carbon costs a bit more.
  const CARBON_GRILLE_RE=/\bcarbon(?:[- ]fib(?:re|er))?\s+(?:front\s+|kidney\s+)?(?:grilles?|kidneys?)\b/g;
  const carbonGrille=false; // carbon grilles are their own part now ("Carbon grille" in EXTRA_PARTS)
  const SP=String.raw`(ride height|tail lights|\d{2}s|`+Object.keys(STOCK_PART).filter(k=>!k.includes(" ")).join("|")+")";
  const stockNames=[];
  const toStock=w=>{const k=/^\d{2}s$/.test(w)?"wheels":STOCK_PART[w]; if(!stockNames.includes(k)) stockNames.push(k); return " remove the "+k+" , ";};
  // Old parts and standard seats are read before the reset rule: "back to standard seats" used to clear the whole car (Car #240, #318).
  t=t.replace(OLD_BACK_RE,(m,...g)=>toStock(g.slice(0,4).find(Boolean)));
  let seatsStock=false;
  t=t.replace(STOCK_SEATS_RE,()=>{seatsStock=true; return " ";});
  // "Put the interior / engine / bonnet back to standard" takes off only that part; it used to clear the whole car (Car #320, #322).
  const areas=[], askBack=[], leftAlone=[];
  const addArea=k=>{if(!areas.includes(k)) areas.push(k);};
  t=t.replace(AREA_BACK_RE,(m,...g)=>{
    const w=g.slice(0,3).find(Boolean), at=g.find(x=>typeof x==="number");
    if(NOT_BACK.test(t.slice(0,at))) leftAlone.push(w); else addArea(areaOf(w));
    return " ";});
  const PART_NOUN=`(?:${Object.values(STOCK_AREAS).map(a=>a.word).join("|")}|${SP.slice(1,-1)}|grilles?|roof|mirrors?|badges?|tyres?|trim|dash(?:board)?|skirts?|splitter|diffuser|arches|plates?)`;
  // One part ("my wheels", "the carbon bonnet"), or a list ("the interior and the engine"), straight before "back to standard".
  const ONE_PART=String.raw`(?:(?:the|my|its)\s+(?:(?!(?:and|the|my|its|back)\b)[a-z0-9-]+\s+){0,2}(?!back\b)[a-z0-9-]+|${PART_NOUN})`;
  t=t.replace(new RegExp(String.raw`(^\s*|[,.;!?]\s*|\b(?:and|then|but|please|just|you|i|to|want|have|get|put|set|take|bring|turn|change|switch|return|make|go|don'?t)\s+)(${ONE_PART}(?:\s*(?:,|&|\band\b)\s*(?:and\s+)?${ONE_PART})*)\s+(?:go(?:es)?\s+)?back\s+to\s+(?:the\s+|its\s+)?${STOCK_WORD}\b(?!\s+(?:size\s+)?${SP.replace("(","(?:")}\b)(?:\s+(?:ones?|spec|again))?`,"g"),(m,pre,list,at)=>{
    const parts=list.split(/\s*(?:,|&|\band\b)\s*/).filter(Boolean).map(w=>w.replace(/^(?:the|my|its)\s+/,""));
    const whole=w=>WHOLE_CAR.test(w)||CARS.some(x=>[...x.keys,x.make.toLowerCase(),"gti"].some(k=>w===k||w.endsWith(" "+k)));
    if(parts.some(whole)) return m; // the car itself: left for the reset rule
    if(NOT_BACK.test(t.slice(0,at)+pre)){leftAlone.push(...parts); return " , ";}
    let out=" , ";
    for(const w of parts){
      const area=areaOf(w), sp=w.match(new RegExp(String.raw`(?:^|\s)${SP}$`));
      if(area) addArea(area); else if(sp) out+=toStock(sp[1]); else askBack.push(w);
    }
    return out;});
  t=t.replace(new RegExp(String.raw`\b(?:put|set|take|bring|turn|change)\s+(?:the\s+)?`+SP+String.raw`\s+back\s+to\s+(?:stock|standard|original|factory|normal)\b`,"g"),(m,w)=>toStock(w));
  t=t.replace(new RegExp(String.raw`\b(?:back to (?:the )?)?(?:stock|standard|original|oem|factory|normal)\s+(?:size\s+)?`+SP+String.raw`\b`,"g"),(m,w)=>toStock(w));
  if(RESET_RE.test(t)){reset=true;t=t.replace(RESET_RE," ");}
  // UK slang is read before the removal rule, so the "delete"/"remove" in these doesn't take parts off.
  const notes=[...hiddenNote];
  // "Black out the windscreen" can't be done on a UK road car: fit nothing, give the 75% rule, point at the sun strip (Car #295).
  const SCREEN_BLACK_RE=/\b(?:black(?:ed)?[- ]?out|blacken|limo(?:\s+tint)?)\s+(?:the\s+|my\s+|its\s+)?(?:front\s+)?windscreen\b|\bwindscreen\s+(?:blacked[- ]?out|black[- ]?out|limo(?:\s+tint(?:ed)?)?)\b/g;
  if(SCREEN_BLACK_RE.test(t)){t=t.replace(SCREEN_BLACK_RE," ");notes.push("The windscreen can't be blacked out: UK law says it must let through at least 75% of light (front side windows 70%), so a dark screen is a fine and an MOT fail. A dark sun strip across the top is allowed: say \"add a sun strip\".");}
  // "Murdered out" / a bare "blacked out" (no part named after it) is the all-black look: matte black, no chrome, black wheels (Car #295).
  // "Blacked out grille", "blacked out windows", "black out the chrome" keep their own meaning.
  let murdered=false;
  // The typo fixer has already turned "blacked" into "black", so a bare "black out" counts only with nothing, "and"/"please" or "the car" after it.
  t=t.replace(/\b(?:(?:fully|full|completely|totally)\s+)?(murder(?:ed)?[- ]?out|black(?:ed)?[- ]out)\b(?:\s+(?:look|style|build|golf|(?:the\s+)?(?:whole\s+)?car))?(\s+(?:the\s+|my\s+|its\s+)?([a-z-]+))?/g,(m,k,tail,w)=>{
    if(!/^murder/.test(k)&&w&&!/^(?:and|please|with|for|on|but|then|plus)$/.test(w)) return m;
    murdered=true; return " matte black wrap, chrome delete, black badges and black wheels "+(tail||"");});
  if(murdered) notes.push("That's the murdered-out look: everything black, so a matte black wrap, no chrome and black wheels.");
  if(rBadge&&!rBadgeOff) notes.push("R badges on a car that isn't an R are legal, but tell your insurer (it's a modification) and some buyers are put off by fake badges. Say \"golf r look\" for the R's wheels, skirts and quad tips too.");
  if(rLook) notes.push(rLook==="r"?"That's the Golf R look: quad exhaust tips, side skirts and 19 inch silver wheels. It's the look only, not the R's 4Motion engine; say \"stage 2\" for more power, or \"make it lapiz blue\" for the R's best-known colour.":"That's the R-Line look (VW's sporty-looking trim): side skirts and 19 inch silver wheels. Say \"golf r look\" to add the R's quad exhaust tips too.");
  // A wheel refurb or kerb-rash repair keeps the car's own wheels (Car #132): the clause is taken out so it can't fit new wheels or a wrap.
  let refurb=null;
  if(REFURB_RE.test(t)){const cl=clauseFor(t,REFURB_RE,/,|;|\band\b|\bplus\b|\bthen\b/),h=colourNear(cl,REFURB_RE)||colourNear(cl,/wheels?|alloys?|rims?|them/), cn=h&&(COLOURS.find(x=>x[1]===h)||[])[0];
    const fin=cn?((/\bgloss\b/.test(cl)?"gloss ":/\bsatin\b/.test(cl)?"satin ":/\bmatte?\b/.test(cl)?"matte ":"")+cn):/diamond[- ]?cut|machined/.test(cl)?"diamond-cut":null;
    refurb={name:"Alloy wheel refurb",price:400,text:fin?"your own four alloys refurbished in "+fin:"your own four alloys refurbished, kerb rash repaired"};
    notes.push("Your own wheels stay on: a refurb repairs kerb rash and refinishes all four, usually about £80-£120 a wheel."+(fin?" Shown as a note for now; the 3D wheels keep their colour.":""));
    t=t.replace(cl," ");}
  if(quiet) notes.push("The standard exhaust is the quietest: every aftermarket exhaust is louder.");
  if(notLoud&&!quiet) notes.push("For a sportier sound that isn't too loud, the valved cat-back is the one: louder than standard, but keep the valves shut for a quiet cruise, and it stays under the MOT noise limit.");
  if(carbonGrille) notes.push("The studio shows the gloss black grille; real carbon fibre grilles look similar and cost a bit more (about £250).");
  // Nitrous and anti-lag are rare on UK road cars, so neither is fitted; offer a stage 2 remap instead (Car #179).
  const NITROUS_RE=/(?:\b(?:an?|some|the|an?other)\s+)?\b(?:nitrous(?: oxide)?|nos|n2o|nitro)(?: kit| system| bottle)?\b|(?:\b(?:an?|some|the)\s+)?\banti[- ]?lag(?: system)?\b|\bals\b/g;
  const nitro=t.match(NITROUS_RE);
  if(nitro){const al=nitro.some(m=>/lag/.test(m)); t=t.replace(NITROUS_RE," ");notes.push((al?"I haven't fitted anti-lag: it's a rally part that keeps the turbo spinning by burning fuel in the exhaust, which wrecks turbos and catalytic converters and is very loud.":"I haven't fitted nitrous: it's rare on UK road cars, most insurers refuse to cover it, and it can damage the engine.")+((CARS.find(x=>x.id===(switchCar||state.car))||{}).turbo?' For safe extra power, say "stage 2 remap".':' For more power, say "stage 1 remap".'));}
  // "Add a heated steering wheel" is a factory option, not the Alcantara sport wheel (Car #282): fit nothing and say why.
  const HEATED_WHEEL_RE=/(?:\b(?:an?|some|the|my)\s+)?\bheated\s+(?:steering(?:\s+wheel)?|wheel)\b|\bsteering\s+wheel\s+heat(?:er|ing)\b/g;
  if(HEATED_WHEEL_RE.test(t)){t=t.replace(HEATED_WHEEL_RE," ");notes.push('I haven\'t fitted a heated steering wheel: it\'s a factory option, and adding one later needs the right wheel, airbag work and new wiring, so few UK garages do it. For a new wheel, say "sport steering wheel".');}
  // "Add a loud horn" is a horn, not a louder exhaust (Car #255): the chat turns it into "hornset" so "loud" can't fit the exhaust.
  const HORN_RE=/(?:\b(?:an?|some|the|my)\s+)?(?:\b(?:loud(?:er|est)?|big(?:ger)?|air|twin|dual|train|truck|lorry|trumpet|musical|novelty|tune|tuneful)\s+)*\bhorns?\b(?:\s+(?:louder|loud)\b)?/g;
  if(HORN_RE.test(t)){t=t.replace(HORN_RE," hornset ");if(!/\b(?:remove|take off|get rid of|delete|no)\b/.test(t)) notes.push("UK law bans horns that play a tune, and you mustn't sound it while parked or between 11:30pm and 7am in a built-up area.");}
  // "Black exhaust tips" / "make the exhaust tips black" is a small finish on the standard tips, not the £1,600 louder exhaust (Car #288).
  const TIP_CODES={black:"bk",carbon:"cf",burnt:"bt",titanium:"ti",chrome:"ch",polished:"ch"};
  const TIP_FIN=String.raw`(?:(?:gloss|glossy|matte?|satin)\s+)?(black(?:ed)?|carbon(?:\s+fib(?:re|er))?|burnt(?:\s+titanium)?|titanium|chrome|polished)`;
  // "Remove the black tips" / "take the tips off" / "no tips" takes off only the tip finish, never the exhaust (Car #291).
  const TIP_OFF_RE=new RegExp(String.raw`\b(?:remove|delete|take off|take out|get rid of|lose|ditch|no)\s+(?:the\s+|my\s+|its\s+|any\s+|those\s+)?(?:`+TIP_FIN.replace(/\((?!\?)/g,"(?:")+String.raw`\s+)?(?:(?:exhaust|tail ?pipe)\s+)?tips?(?:\s+(?:finish|covers?))?\b`,"g");
  let tipOff=false;
  const tipHad=((state.mods.custom&&state.mods.custom.items)||[]).map(i=>i.name);
  // A plain "remove the tips" with quad tips fitted (and no finish fitted) is left for the normal removal rule.
  if(TIP_OFF_RE.test(t)&&!(tipHad.includes("Quad exhaust tips")&&!tipHad.includes("Exhaust tip finish"))){t=t.replace(TIP_OFF_RE," ");tipOff=true;
    if(!tipHad.includes("Exhaust tip finish")) notes.push("There's no tip finish fitted, so the car keeps its standard exhaust tips.");}
  // A trailing "on the exhaust" belongs to the tips ("chrome tips on the exhaust"), so it can't also fit the louder exhaust.
  const TIP_RE=new RegExp(String.raw`(?:\b(?:an?|some|the|my)\s+)?\b`+TIP_FIN+String.raw`\s+(?:(?:exhaust|tail ?pipe)\s+)?tips\b(?:\s+(?:on|for)\s+(?:the\s+|my\s+|its\s+)?(?:exhausts?|tail ?pipes?))?|\b(?:exhaust|tail ?pipe)\s+tips\s+(?:in\s+)?`+TIP_FIN+String.raw`\b`,"g");
  t=t.replace(TIP_RE,(m,a,b)=>" tipfinish"+TIP_CODES[(a||b).split(/\s/)[0].replace(/ed$/,"")]+" ");
  // "Turbo whistle", "turbo flutter", "turbo sound" are a sound question, not the £3,000+ stage 3 kit (Car #255).
  const TURBO_SOUND_RE=/(?:\b(?:an?|some|the|more)\s+)?(?:\bturbo\s+)?\b(?:whistle|whistles|whistling|flutter|flutters|fluttering|stu-?tu-?tu)\b|(?:\b(?:an?|some|the|more)\s+)?\bturbo\s+(?:sounds?|noises?|spool|whoosh)\b/g;
  if(TURBO_SOUND_RE.test(t)){t=t.replace(TURBO_SOUND_RE," ");const tc=CARS.find(x=>x.id===(switchCar||state.car))||{};
    notes.push(tc.turbo?'I haven\'t fitted anything for the turbo whistle: you hear it more with an induction kit (an open air filter that lets the turbo\'s whistle and whoosh through). Say "induction kit" to fit one.'
      :`The ${tc.model||"car"} has no turbo, so there's no whistle to bring out. An induction kit gives a louder intake roar instead: say "induction kit".`);}
  // "Spare wheel delete" / "remove the spare" takes off the space saver extra, never the road wheels (Car #266).
  const SPARE_OFF_RE=/\b(?:(?:add|fit|get|do|want|give it)\s+)?(?:an?\s+|the\s+)?(?:spare(?:\s+(?:wheel|tyre|tire))?s?|space ?saver(?:\s+(?:spare|wheel|tyre|tire))?s?)\s+(?:delete|deleted|removal|removed)\b|\b(?:remove|delete|ditch|lose|bin|take out|get rid of|no)\s+(?:the\s+|my\s+|its\s+|a\s+)?(?:spare(?:\s+(?:wheel|tyre|tire))?s?|space ?saver(?:\s+(?:spare|wheel|tyre|tire))?s?)\b/g;
  let spareOff=false;
  if(SPARE_OFF_RE.test(t)){t=t.replace(SPARE_OFF_RE," ");spareOff=true;const hadSpare=((state.mods.custom&&state.mods.custom.items)||[]).some(i=>i.name==="Space saver spare wheel");
    if(!hadSpare) notes.push(`The ${c.model} comes with a tyre repair kit (sealant and a small pump) instead of a spare wheel, so there's no spare to delete. Your wheels are unchanged.`);}
  // A decat fails the MOT, so it's never fitted; suggest a legal cat-back exhaust instead.
  const DECAT_RE=/\bde-?cat(?:ted)?\b|\bcat(?:alytic converter)? delete\b|\b(?:remove|delete|take off|take out|get rid of|lose)\s+(?:the\s+)?(?:cat|catalytic converter)\b(?!-)/g;
  const decat=DECAT_RE.test(t);
  if(decat){t=t.replace(DECAT_RE," ");notes.push("I haven't done a decat: taking out the catalytic converter fails the UK MOT and isn't road legal. For more sound, say \"cat-back exhaust\" instead.");}
  // An exhaust/silencer delete or straight-through pipe is very loud and can fail the MOT, so fit the valved cat-back and say why (Car #162).
  const EXH_DELETE_RE=/\b(?:exhaust|silencer|back ?box|resonator|muffler)s?\s+(?:delete|deleted|removal|removed)\b|\b(?:remove|delete|take off|take out|get rid of|lose|no)\s+(?:the\s+|my\s+)?(?:rear\s+|middle\s+|centre\s+|center\s+)?(?:silencers?|back ?box(?:es)?|resonators?|mufflers?)\b|\bstraight[- ]?(?:through|thru|pipes?d?)\b(?:\s+exhaust)?|\bde-?silenced?\b/g;
  if(EXH_DELETE_RE.test(t)){t=t.replace(EXH_DELETE_RE," exhaust ");notes.push("A full silencer delete or straight-through pipe is very loud and can fail the MOT and noise rules (and get you pulled over), so I've fitted a valved cat-back: loud when you want, quiet when you don't.");}
  // "Delete the badges", "badgeless", "remove the GTI badges" all mean the debadge part.
  const DEBADGE_RE=/\bbadge ?delete\b|\bbadgeless\b|\bde-?badged?\b|\b(?:remove|delete|take off|take out|get rid of|lose|no)\s+(?:all\s+)?(?:the\s+)?(?:[a-z]+\s+)?badges?\b/g;
  if(DEBADGE_RE.test(t)) t=t.replace(DEBADGE_RE," debadge ");
  // "Black out the chrome", "delete the chrome trim", "no chrome" mean the trim (chrome delete), not a chrome wrap.
  const DECHROME_RE=/\b(?:black(?:ed)?[- ]?out|delete|remove|take off|get rid of|lose|no)\s+(?:all\s+)?(?:the\s+)?(?:window\s+)?chrome(?:\s+(?:trim|bits|window trim|surrounds?))?\b(?!\s*(?:wrap|paint|finish|respray|wheels?|rims?|alloys?))|\bchrome(?:\s+(?:window\s+)?trim)?\s+(?:blacked out|black[- ]?out|removed|deleted|delete|removal)\b|\bde-?chromed?\b/g;
  if(DECHROME_RE.test(t)) t=t.replace(DECHROME_RE," chrome delete ");
  // Your own reg: "make my plate say RYAN 1", "private plate reading AB12 CDE", "plate 'R1 YAN'" put a private plate on with that text.
  // Read from what was typed (the typo fixer would turn "reading" into "racing" and could change the reg itself).
  const REG_RE=/\b(?:(?:private|personal(?:ised)?|custom|number|reg(?:istration)?)\s+)?plates?\s+(?:that\s+|which\s+)?(?:says?|saying|reads?|reading|to say|to read|to)\s+["']?([a-z0-9]{1,7}(?:\s[a-z0-9]{1,7})?)["']?|\b(?:private|personal(?:ised)?|custom|number)\s+plates?\s+["']([a-z0-9 ]{1,9})["']/;
  let regPlate="";
  const regM=(" "+String(text).toLowerCase().replace(/\s+/g," ")+" ").match(REG_RE);
  if(regM&&!/\b(?:4d|3d|gel|border|square|short|oblong|union|standard|bike)\b/.test(regM[1]||regM[2]||"")){ // "plates to 4d" is a style, not a reg
    const reg=cleanReg(regM[1]||regM[2]);
    if(reg){
      // take the phrase (as the typo fixer left it) out of the text, so its words aren't read as other parts
      const ws=regM[0].trim().split(" "), words=ws.length-ws.findIndex(w=>/^plates?$/.test(w))-1; // words after "plate"
      t=t.replace(new RegExp(String.raw`\b(?:(?:private|personal(?:ised)?|custom|number|reg(?:istration)?)\s+)?plates?\b(?:\s+\S+){0,${words}}`)," ");
      regPlate=reg; // fitted with the other extra parts below
      notes.push(`Your number plates now read ${reg}.`);
    }
  }
  // "Private plate RY04 CAR", "private plate with RY04 CAR", "private reg RY4N": the reg straight after, if it looks like a UK reg (Car #311).
  // It has to end there (or at "and", a comma...), and sizes, wheel names and the site's own list of car names ("19in", "TE37") are never read as a reg.
  const PRIV_REG_RE=/\b(?:private|personal(?:ised|ized)?|custom|cherished)\s+(?:number\s+)?(?:plates?|reg(?:istration)?)\s*:?\s+(?:(?:with|is|saying|says|reading)\s+)?(?:(?:the|my)\s+)?(?:reg(?:istration)?\s+)?["']?([a-z]{1,3}\d{1,3}\s?[a-z]{3}|[a-z]{3}\s?\d{1,3}[a-z]|[a-z]{1,3}\d{1,3}[a-z]{1,3}|[a-z]{1,3}\s?\d{1,4}|\d{1,4}[a-z]{1,3})(?=["']?\s*(?:$|[,.;!?&+]|(?:and|with|on|plus|please|pls|then|also)\b))["']?/;
  const NOT_REG=/^(?:(?:and|the|for|add|fit|put|set|on|in|at|to|of|or|my|a|is|get|but|no|x|mk|te|ce|rpf|bbs)\s?\d+[a-z]*|\d+(?:st|nd|rd|th|in|ins|mm|cm|k|kg|s|d|x|v|w|hp|ps|bhp|nm|mph)|(?:4d|3d).*)$/;
  if(!regPlate){
    const pm=String(text).toLowerCase().replace(/\s+/g," ").trim().match(PRIV_REG_RE);
    const before=pm?pm.input.slice(0,pm.index):"";
    if(pm&&!NOT_REG.test(pm[1])&&!ALL_CARS.some(x=>x.keys.includes(pm[1]))&&!/\b(?:remove|delete|take off|get rid of|lose|ditch|without|no)\s+(?:the\s+|my\s+|a\s+)?$/.test(before)){
      t=t.replace(PRIV_REG_RE," ");
      regPlate=cleanReg(pm[1]);
      notes.push(`Your number plates now read ${regPlate}.`);
    }
  }
  // Plate styles: "3d gel plates", "4d plates", "4d gel plates", "square plate", "short plates", "red border", "union jack plates".
  let plateStyle=null;
  // "Put the standard plate back", "put my old reg back", "go back to my old plate": only the private plate comes off (Car #314).
  // Other extras and the plate style stay. "Standard plates" is still a plate style, so only "old/original/previous" take the plural.
  const STD_REG=String.raw`(?:the\s+|my\s+|its\s+)?(?:(?:standard|normal|stock|factory)\s+(?:(?:number\s+)?plate|reg(?:istration)?(?:\s+plate)?)|(?:old|original|previous)\s+(?:(?:number\s+)?plates?|reg(?:istration)?(?:\s+plates?)?))`;
  const STD_REG_RE=new RegExp(String.raw`\b(?:(?:put|bring|get|want|have)\s+${STD_REG}\s+back(?:\s+on)?|(?:put|bring)\s+back\s+${STD_REG}|(?:(?:go|put|change|swap|switch)\s+(?:(?:it|(?:my|the)\s+(?:private\s+)?(?:(?:number\s+)?plate|reg(?:istration)?))\s+)?)?back\s+to\s+${STD_REG})(?=\s*(?:$|[,.;!?&+]|(?:and|with|on|plus|please|pls|then|also)\b))`);
  let regOff=false, styleText=String(text).toLowerCase().replace(/\s+/g," ").trim();
  const stdM=regPlate?null:styleText.match(STD_REG_RE);
  if(stdM){
    const on=((state.mods.custom&&state.mods.custom.items)||[]).map(i=>i.name), plateGone=/plate/.test(stdM[0])&&on.some(n=>/^(?:Front|Rear) plate delete$/.test(n));
    styleText=styleText.replace(STD_REG_RE," "); // so "standard plate" doesn't change the plate style too
    t=t.replace(STD_REG_RE,plateGone?" plate back ":" "); // deleted plates go back on as well (read below)
    regOff=on.includes("Private number plate");
    if(regOff) notes.push("Your car is back on its standard reg.");
    else if(!plateGone) notes.push("Your car already has its standard reg: there's no private plate fitted.");
  }
  const tl=" "+styleText+" ";
  if(/\bplates?\b|\bborder\b/.test(tl)&&!/\b(?:no|remove|delete|take off|without)\s+(?:the\s+|both\s+)?(?:front\s+|rear\s+|back\s+)?(?:number\s+)?plates?\b/.test(tl)){
    const st={};
    if(/\b4d\b|laser[- ]?cut|raised (?:acrylic )?letters/.test(tl)) st.finish=/\bgel\b|\bgloss(?:y)?\b|\b3d\b/.test(tl)?"4dgel":"4d";
    else if(/\b3d\b|\bgel\b|glossy letters|domed letters|resin letters/.test(tl)) st.finish="gel";
    else if(/\b(?:standard|normal|printed|flat) (?:letters|lettering|plates?)\b/.test(tl)) st.finish="standard";
    if(/\bsquare\b/.test(tl)) st.shape="square"; else if(/\bshort\b/.test(tl)) st.shape="short"; else if(/\b(?:motor ?bike|motorcycle|bike) (?:size|plates?)\b/.test(tl)) st.shape="bike"; else if(/\b(?:oblong|standard (?:size|shape))\b/.test(tl)) st.shape="standard";
    const bm=tl.match(/\b(black|silver|chrome|red|blue|carbon)(?: fibre| fiber)? border\b/); if(bm) st.border=bm[1]==="chrome"?"silver":bm[1]; else if(/\bno border\b/.test(tl)) st.border="none";
    if(/\bunion (?:jack|flag)\b/.test(tl)) st.badge="flag"; else if(/\bno (?:badge|flag)\b|\bwithout (?:the )?(?:badge|flag)\b/.test(tl)) st.badge="none"; else if(/\buk badge\b/.test(tl)) st.badge="uk";
    if(Object.keys(st).length){
      plateStyle={...(plateStyleOf(state.mods)||{}),...st};
      t=t.replace(/\b(?:4d|3d|gel|laser[- ]?cut|glossy|square|short|oblong|union jack|union flag|(?:black|silver|chrome|red|blue|carbon) border)\b/g," ");
      notes.push("Plate style set: shown on both number plates.");
    }
  }
  // Number plates: "no plates" / "remove the front plate" / "rear plate off" take plates off (the plate delete parts);
  // "put the plates back on" / "add the rear plate" put them back. Read here, before "no"/"remove" would mean taking a part off.
  const PL=String.raw`(?:number\s+|reg(?:istration)?\s+|licen[cs]e\s+)?plate`, OFF=String.raw`(?:no|remove|delete|take off|take out|get rid of|lose|ditch|without)\s+(?:the\s+|both\s+|my\s+|its\s+)?`;
  // (The typo fixer has already turned "plates" into "plate", so "plate" with no front/rear means both.)
  const plateRe=end=>new RegExp(String.raw`\b${OFF}${end}${PL}\b|${end?String.raw`\b`:String.raw`(?<!(?:front|rear|back)\s+)\b`}${end}${PL}\s+(?:off|delete|deleted|removed)\b`,"g");
  const PLATE_BACK_RE=new RegExp(String.raw`\b(?:put|add|fit|bring)\s+(?:back\s+)?(?:on\s+)?(?:the\s+|both\s+|my\s+|a\s+)?((?:front|rear|back)\s+)?${PL}\b(?!\s+(?:delete|deleted|removed|off)\b)(?:\s+back)?(?:\s+on)?|\b((?:front|rear|back)\s+)?${PL}\s+back(?:\s+on)?\b`,"g");
  const plateBack=[];
  t=t.replace(PLATE_BACK_RE,(m,e1,e2)=>{const e=(e1||e2||"").trim();if(e!=="rear"&&e!=="back")plateBack.push("Front plate delete");if(e!=="front")plateBack.push("Rear plate delete");return " ";});
  t=t.replace(plateRe(String.raw`front\s+`)," fplate_off ").replace(plateRe(String.raw`(?:rear|back)\s+`)," rplate_off ").replace(plateRe("")," fplate_off rplate_off ")
     .replace(/ fplate_off /g," front plate delete , ").replace(/ rplate_off /g," rear plate delete , "); // commas, so "delete rear plate" isn't read as a removal
  if(plateBack.length){ // the plate delete parts come off with the other extra parts below
    notes.push(plateBack.length>1?"Both number plates are back on.":plateBack[0].startsWith("Front")?"The front number plate is back on.":"The rear number plate is back on.");
  }
  // "Wrap the roof black" / "roof in gloss black" is the black roof part (~£450), not a full-body wrap.
  // "Roof wrap black" / "roof wrapped in black" too, and a bare "roof wrap" is the black roof as well (Car #173).
  t=t.replace(/\b(?:(?:wrap|paint|respray|do|colou?r|black out)\s+(?:the\s+|my\s+|its\s+)?roof|roof(?:\s+wrap(?:ped)?)?)\s+(?:in\s+)?(?:(?:gloss|glossy|piano|satin|matte?)\s+)?black\b(?!\s+(?:wheels?|rims?|alloys?|mirrors?|calipers?))/g," black roof ");
  const ROOF_WRAP_RE=/(?<!\b(?:carbon|black|gloss|satin|matte?)\s+)\broof wrap(?:ped)?\b(?!\s+(?:in\s+)?(?:carbon|gloss|glossy|piano|satin|matte?)\b)/g;
  if(ROOF_WRAP_RE.test(t)){t=t.replace(ROOF_WRAP_RE," black roof ");notes.push(`I've gone for a gloss black roof, the usual colour for a roof wrap. Say "carbon roof" if you'd like carbon instead.`);}
  // Sunroofs are a factory option (Car #173): fitting one later means cutting the roof, so nothing is fitted.
  const SUNROOF_RE=/\b(?:(?:add|fit|get|install|want|put in|give it)\s+)?(?:an?\s+|the\s+|some\s+)?(?:sun ?roof|moon ?roof|panoramic (?:glass |sun ?)?roof|panoramic|glass roof|pano roof)s?\b/g;
  if(SUNROOF_RE.test(t)){t=t.replace(SUNROOF_RE," ");notes.push(`A sunroof or panoramic roof is a factory option on the ${c.model}. Fitting one later means cutting the roof, costs a lot and often leaks, so it's rarely worth it. For the look of a dark glass roof, say "black roof" (about £450) or "carbon roof".`);}
  // Convertible / roof chop / soft top (Car #246): nothing is fitted, the chat explains the real cost and catches.
  const ROOF_CHOP_RE=/\b(?:(?:make|turn)\s+(?:it|her|the car|my car)\s+(?:into\s+)?(?:an?\s+)?(?:convertible|cabrio(?:let)?|drop ?top|roadster)|(?:(?:add|fit|get|install|want|put on|give it)\s+)?(?:an?\s+|the\s+|some\s+)?(?:convertible|cabrio(?:let)?)(?:\s+(?:roof|top|conversion|kit))?|(?:(?:add|fit|get|install|want|put on|give it)\s+)?(?:an?\s+|the\s+)?(?:soft ?top|rag ?top|drop ?top|folding roof|roof chop)(?:\s+(?:roof|conversion|kit))?|(?:chop|cut|saw|take|rip|remove|lose|get rid of)\s+(?:off\s+)?(?:the\s+|my\s+|its\s+)?roof(?!\s*(?:rack|bars?|box|spoiler|wrap(?:ped)?|rails?|light|lights|scoop|vent|wing)\b)(?:\s+off)?|no roof|roofless)\b/g;
  if(ROOF_CHOP_RE.test(t)){t=t.replace(ROOF_CHOP_RE," ");notes.push(c.id==="mx5"?`The ${c.model} is already a roadster: its fabric roof folds down by hand in a few seconds. For a different look, try "black roof" or a wrap like "satin black wrap".`:`Turning the ${c.model} into a convertible means cutting the roof off and strengthening the whole shell so it doesn't flex or crack. It costs many thousands, must be declared to the DVLA and your insurer, and as a DIY job it usually ends badly, so it isn't in the studio.${c.id==="golf"?" VW made a Golf Cabriolet up to 2016 if you'd like a real one.":" Buying a factory convertible is far cheaper where one exists."} For a fresh roof look, say "black roof" (about £450) or "carbon roof".`);}
  // "make it an m4" / "st style" on the 440i or Fiesta: the real thing isn't a bolt-on, so say so and offer a lookalike build.
  const PROPER_RE=c.id==="bmw440i"?/\b(?:(?:make|turn)\s+(?:it|her|the car|my car)\s+(?:(?:in)?to\s+)?(?:an?\s+)?m4|m4\s+(?:style|look|bumpers?|kit|conversion)|(?:an?\s+)?m4\s+look(?:alike)?)\b/g:c.id==="fiesta"?/\b(?:(?:make|turn)\s+(?:it|her|the car|my car)\s+(?:(?:in)?to\s+)?(?:an?\s+)?st(?!\w)|st\s+(?:style|look|front bumper|bumpers?|seats|kit|conversion))/g:null;
  if(PROPER_RE&&PROPER_RE.test(t)){t=t.replace(PROPER_RE," ");const m4=c.id==="bmw440i";notes.push(m4?`A real M4 isn't a bolt-on: it has a different engine, wider arches and bigger brakes, so it isn't in the studio. For a lookalike, try "aero kit, gloss black grille, quad exhaust tips, 19s".`:`A real Fiesta ST isn't a bolt-on: it has a different 3-cylinder engine, brakes and suspension, so it isn't in the studio. For a lookalike, try "17s, lowering springs, lip spoiler, rear spoiler".`);}
  // 440i: LCI / CS style rear lights are LED tail lights; BMW laser headlights are a factory option, so fit nothing (Car #287).
  if(/\b(?:lci|csl?)\s+(?:tail|rear)\s?lights?\b/.test(t)) t=t.replace(/\b(?:lci|csl?)\s+(?:tail|rear)\s?lights?\b/g," led tail lights ");
  if(/\blaser\s+(?:head\s?)?(?:lights?|lamps?)\b/.test(t)){t=t.replace(/\blaser\s+(?:head\s?)?(?:lights?|lamps?)\b/g," ");notes.push(`BMW laser headlights are a factory option, so they can't be added here and I've fitted nothing. For a bright, modern look, try "LED headlights".`);}
  // "Lambo doors" / scissor / gullwing / butterfly doors (Car #228): nothing is fitted, the chat explains the real cost and catches.
  const LAMBO_DOOR_RE=/\b(?:(?:add|fit|get|install|want|put on|give it)\s+)?(?:an?\s+|the\s+|some\s+)?(?:lambo(?:rghini)?|scissors?|gull ?wing|butterfly|vertical|suicide)(?:[- ]style)?\s+doors?(?:\s+(?:kit|conversion|hinges?))?\b/g;
  if(LAMBO_DOOR_RE.test(t)){const gull=/gull ?wing/.test(t);t=t.replace(LAMBO_DOOR_RE," ");notes.push(`${gull?"True gullwing doors hinge in the roof, so they can't be fitted to the "+c.model+". ":""}Bolt-on "lambo door" hinge kits do exist (roughly £1,500-£3,000 fitted), but the wings often have to be cut or re-set, the doors can sag or leak, and you must tell your insurer. They aren't in the studio. For a bolder side view, try "side skirts" or a wrap like "satin black wrap".`);}
  // "Rake" is a stance word (the back sits higher than the front), not big brakes (Car #238). Nothing is fitted.
  const RAKE_RE=/\b(?:(?:give|add|want|get)\s+(?:it\s+)?)?(?:some\s+|a\s+(?:bit of\s+|little\s+)?|more\s+)?(?:rake|raked)(?:\s+(?:stance|look))?\b/g;
  if(RAKE_RE.test(t)){t=t.replace(RAKE_RE," ");notes.push(`"Rake" means the back of the car sits a little higher than the front, a classic hot hatch stance. The studio lowers both ends evenly; with coilovers a fitter can set the front lower. Say "lower it 30mm" or "coilovers".`);}
  // Air suspension ("air ride", "bagged", "on air") is shown aired out at the lowest setting.
  // "Air Lift" is the air ride brand, so it reads as air ride, not a lift kit.
  t=t.replace(/\bair ?lift(?: performance)?\b/g," air ride ");
  // "Bags of power" is British for "lots of power", not air bags.
  t=t.replace(/\bbags of (power|torque)\b/g," more $1 ").replace(/\bbags of\b/g," ");
  // With air ride already on the car, "raise it up" / "air it up" means pump it up for driving, not a lift kit.
  const airOn=!(reset||(switchCar&&switchCar!==state.car))&&state.mods.drop&&state.mods.drop.air;
  const AIRUP_RE=/\b(?:raise|lift|pump|air)\s+(?:it|the car|her)\s+up\b|\b(?:raise|lift)\s+it\b(?!\s*\d)|\bair (?:it )?up\b|\b(?:ride|sit) higher\b/g;
  if(airOn&&!/lift kit|lifted/.test(t)&&AIRUP_RE.test(t)){t=t.replace(AIRUP_RE," ");notes.push("Aired up for driving. The 3D car stays shown aired out, its parked look.");}
  // Lowering springs (Eibach, H&R) are the cheap fixed drop, not coilovers.
  const springs=!/coilover/.test(t)&&/\blowering springs?\b|\bsprings\b|\beibach\b|\bh ?& ?r\b/.test(t);
  const air=/\bair ?ride\b|\bbagged\b|\bbags\b|\bon air\b|\bair suspension\b/.test(t);
  // "except/apart from/but not" also count, so "everything except a wing" is a track build with no wing.
  // Handle every removal clause ("remove the wing and the wheels"). A clause ends where the user starts asking for something new.
  // Quad tips are their own part: the word "exhaust" in "quad exhaust tips" doesn't mean the £1,600 louder exhaust.
  const QUAD_TIPS_RE=/\b(?:quad|four)\s+exhausts?(?:\s+(?:tips|pipes))?\b/g;
  const REM_MAP={wing:"spoiler",spoiler:"spoiler",wheel:"wheels",rim:"wheels",alloy:"wheels",kit:"bodykit",splitter:"bodykit",wide:"widebody",arch:"widebody",flare:"widebody",exhaust:"exhaust",tint:"tint",stripe:"stripes",wrap:"wrap",coilover:"drop",spring:"drop",suspension:"drop",remap:"tune",tune:"tune",brake:"brakes",caliper:"brakes",lights:"lights",smoke:"lights",intake:"intake"};
  const REM_PHRASES=[["widebody kit","widebody"],["wide body kit","widebody"],["wide body","widebody"],["brake kit","brakes"],["body kit","bodykit"],["bodykit","bodykit"],["aero kit","bodykit"],["air ride","drop"],["airride","drop"],["air suspension","drop"],["bags","drop"],["bagged","drop"]];
  const remWords=[];
  // What's left of the sentence once the removals are taken out, so "remove the red calipers" isn't also read as asking for red ones (Car #317).
  let kept="", keptAt=0;
  // Saying what you don't want ("no spoiler", "without stripes", "don't add a wing") counts as a removal, so that part is never fitted.
  // "and red calipers" / "and 19 inch rims" / "and a stage 1 remap" / "and tint the windows" describe something being asked for, so they aren't part of the removal.
  // A bare or "the" part ("and stripes", "and the wheels") still is. Each match runs to the next "and", so "no wing and red calipers and no stripes" still drops the stripes.
  const COLOUR_WORDS=COLOURS.map(x=>x[0].replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|");
  const ASK_PARTS=String.raw`(?:calipers?|brakes?|stripes?|(?:head|tail|fog)?\s?lights?|lenses|mirrors?|caps?|spoiler|wing|wrap|exhaust|tips|grilles?|splitter|lip|bonnet|hood|roof|tint|windows?)`;
  const PART_ASK_RE=new RegExp(String.raw`\band\s+(?:(?:some|new|an?)\s+)*(?:(?:(?:(?:gloss|glossy|matte?|satin)\s+)?(?:chrome|`+COLOUR_WORDS+String.raw`|1[7-9]|2[01])(?:\s*(?:-?\s?inch(?:es)?\b|in\b|"|”))?\s+(?:(?!and\b)[a-z]+\s+){0,2}(?:wheels?|rims?|alloys?)\b|(?:1[7-9]|2[01])s\b)`
    +String.raw`|(?:(?:gloss|glossy|matte?|satin|bright|deep|dark|light)\s+)?(?:chrome|carbon(?:\s+fib(?:re|er))?|smoked?|tinted|big|bigger|louder|`+COLOUR_WORDS+String.raw`)\s+(?:(?!and\b)[a-z]+\s+){0,2}`+ASK_PARTS+String.raw`\b`
    +String.raw`|stage\s*[1-3]\b|\d+\s*%\s*(?:tint|windows?)\b|limo\s+tint\b|lowering\s+springs?\b|(?:tint|wrap|remap|tune|lower)\s+(?:it|the|my)\b|tint\s+windows?\b|drop\s+it\b)(?:(?!\band\b)[\s\S])*`,"g");
  // "chrome delete" names a part, so its "delete" doesn't take off whatever comes next.
  for(const rem of t.matchAll(/\b(remove|take off|(?<!\bchrome\s+)delete|get rid of|lose|no more|no|without|except(?: for)?|apart from|but not|other than|minus|(?:don'?t|do not) (?:add|want|fit|put on|put|need|give it))\s+(the\s+|a\s+|an\s+|any\s+)?([^,;.]+)/g)){
    const cut=rem[3].split(/\b(add|fit|put|give|make|then|but|with)\b/)[0], cutEnd=rem.index+rem[0].length-rem[3].length+cut.length;
    kept+=t.slice(keptAt,rem.index)+" "+(cut.match(PART_ASK_RE)||[]).join(" ")+" "; keptAt=cutEnd;
    let w=cut.replace(PART_ASK_RE," ");
    // Match whole part names first, so "big brake kit" doesn't also remove the aero "kit".
    for(const [ph,id] of REM_PHRASES) if(w.includes(ph)){if(!remove.includes(id))remove.push(id);w=w.split(ph).join(" ");}
    const remPart=w.replace(QUAD_TIPS_RE," ");
    for(const k in REM_MAP) if(remPart.includes(k)&&!remove.includes(REM_MAP[k])) remove.push(REM_MAP[k]);
    remWords.push(w);
  }
  kept+=t.slice(keptAt);
  const calipersOff=remWords.some(w=>/\bcalipers?\b/.test(w));
  // Caliper paint is wanted only if the calipers are asked for outside the part being removed ("standard brakes with red calipers" still is).
  const caliperPaintAsked=calipersOff||remove.includes("brakes")?isCaliperPaint(kept):null;
  const removing=remove.length>0;
  // One entry per part: a later, more specific ask ("full build with a big wing") replaces the earlier one instead of listing it twice.
  const add=(id,params)=>{if(!removing||!remove.includes(id)){const k=apply.findIndex(a=>a.id===id); if(k>=0) apply.splice(k,1); apply.push({id,params});}};
  // A police look is illegal to drive in the UK (impersonating the police), so it isn't fitted; "police livery" mustn't become stripes.
  const POLICE_RE=/\b(?:police|cop|panda)\s+(?:car|livery|look|style|wrap|stripes?|decals?|lights?|spec)\b|\bjam ?sandwich\b|\bbattenburg\b/g;
  if(POLICE_RE.test(t)){t=t.replace(POLICE_RE," ");notes.push("I can't fit a police look: driving a car made to look like a police car can count as impersonating the police in the UK. Try racing stripes or a two-colour wrap for a bold look instead.");}
  // "Sound like a V8": cylinders make that sound, so be honest and fit the closest thing, the valved exhaust.
  const v8=t.match(/\bsounds?\s+(?:more\s+)?like\s+(?:an?\s+)?v ?(6|8|10|12)\b/);
  if(v8){t=t.replace(v8[0]," louder exhaust ");const n=+v8[1];notes.push(c.cyl>=n?`It already has ${c.cyl} cylinders, and the valved cat-back exhaust brings that sound out.`:`A ${c.cyl}-cylinder engine can't truly sound like a V${n}: that sound comes from the number of cylinders. The valved cat-back exhaust is the closest, so that's on.`);}
  // Stretched tyres are a stance look that isn't modelled; any wheels asked for alongside are still fitted.
  const STRETCH_RE=/\bstretch(?:ed)?\s+(?:tyres?|tires?)\b|\btyre stretch\b/g;
  if(STRETCH_RE.test(t)){t=t.replace(STRETCH_RE," ");notes.push("Stretched tyres (a narrow tyre on a wide rim) are a stance look that isn't shown in 3D yet. Many insurers and MOT testers dislike them, because a stretched tyre can come off the rim.");}
  // Clutch, boost gauge and drift asks depend on the car (Car #169): a DSG or auto has no clutch pedal, a non-turbo has no boost.
  if(/\bclutch(?:es)?\b/.test(t)&&(c.box==="dsg"||c.box==="auto")){t=t.replace(/\bclutch(?:es)?\b/g," ");notes.push(`The ${c.model} has ${c.box==="dsg"?"a DSG gearbox":"an automatic gearbox"} with no clutch pedal, so there's no clutch to swap. For big power the gearbox software gets tuned instead (a ${c.box==="dsg"?"DSG":"gearbox"} remap, about £400), usually done alongside a stage 2 remap.`);}
  if(/\bboost gauges?\b/.test(t)&&!c.turbo){t=t.replace(/\bboost gauges?\b/g," ");notes.push(`The ${c.model}'s ${c.engine.split(",")[0]} has no turbo, so there's no boost for a gauge to show. A shift light strip is a popular gauge-style add-on instead (say "add shift lights").`);}
  // Puncture kits come with the car (Car #172): most UK hot hatches ship with sealant and a pump instead of a spare, so nothing is fitted.
  const PUNCTURE_RE=/\b(?:puncture|tyres?|tires?) (?:repair |sealant |inflator )?kits?\b|\b(?:tyres?|tires?) (?:sealant|weld|inflator)\b/g;
  if(PUNCTURE_RE.test(t)){t=t.replace(PUNCTURE_RE," ");notes.push(`The ${c.model} already comes with a tyre repair kit (a bottle of sealant and a small pump, in the boot floor), so there's nothing to add. If you'd rather carry a real spare, say "add a spare wheel" (a space saver, about £150).`);}
  const DRIFT_RE=/\bdrift(?:ing)?\s+(?:build|car|spec|setup|set up|missile|look)\b|\bmake it drift\b|\bfor drifting\b/g;
  if(DRIFT_RE.test(t)){t=t.replace(DRIFT_RE," coilovers lower it 30mm limited slip diff bucket seats ");notes.push(c.drive==="RWD"?`Drift build: coilovers, a limited slip diff and bucket seats. The ${c.model} is rear-wheel drive, so it's a proper drift base. Only drift on a track or at a drift day, never on the road.`:`Drift build: coilovers, a limited slip diff and bucket seats. The ${c.model} is ${c.drive==="AWD"?"all-wheel":"front-wheel"} drive, though, and real drift cars are rear-wheel drive, like the BMW 440i. Only drift on a track or at a drift day, never on the road.`);}
  // What's on the car now, unless this message clears it or switches car: "another 10mm" and "bigger wheels" work from it (Car #332).
  const nowOn=reset||(switchCar&&switchCar!==state.car)?{}:state.mods||{}; let atLimit=false, keepRim=false; // keepRim: the wheels change but their finish wasn't mentioned
  const track=/\b(track|full build|go wild|everything|race car|time attack|the (?:full )?works|go all out|all[- ]out)\b/.test(t);
  if(track){add("drop",{mm:35});add("brakes",{caliper:"red"});add("bodykit",{});add("spoiler",{type:"gt-wing"});add("wheels",{size:Math.min(21,c.wheel+1),style:"monoblock",finish:"gunmetal"});add("tune",{stage:2});add("exhaust",{});}
  // "Polished lips" alone: put a polished lip on the wheels already fitted, or on the default ones (Car #245).
  const lipOnly=/\bpolished lips?\b/.test(t)&&!/wheel|\brims?\b|alloy/.test(t), curW=state.mods&&state.mods.wheels;
  if(lipOnly&&curW&&!remove.includes("wheels")) {add("wheels",{...curW,lip:true}); keepRim=true;}
  // "19s" on its own means 19-inch wheels.
  if((/\b(1[7-9]|2[01])s\b/.test(t)||(lipOnly&&!curW)||/wheel|\brims?\b|alloy/.test(t.replace(/steering wheel|wheel spacers?|wheel arch(es)?|fly ?wheels?|spare (?:wheel|tyre|tire)s?|space ?saver wheels?|(?:alloy|aluminium|aluminum) pedals?/g,"")))&&!remove.includes("wheels")){
    // Only take a size that has a unit ("19-inch", "19in", 19") or sits just before a wheel word ("19 bronze wheels"), so "20% tint" isn't read as 20-inch wheels.
    const sz=t.match(/\b(1[7-9]|2[01])\s*(?:"|”|''|-?\s?inch(?:es)?\b|in\b|s\b)/)||t.match(/\b(1[7-9]|2[01])\s+(?:[a-z]+\s+){0,2}(?:wheels?|rims?|alloys?)\b/);
    const style=/\bbbs\b|cross[- ]?spoke/.test(t)?"bbs-mesh":/\b(?:5|five)[- ]?spoke/.test(t)?"5-spoke":/\by[- ]?spoke/.test(t)?"y-spoke":/(?:split|twin)[- ]?spoke/.test(t)?"split-spoke":/mesh|cross/.test(t)?"mesh":/forged|mono/.test(t)?"monoblock":/dish|deep/.test(t)?"deep-dish":/turbo ?fan|fan/.test(t)?"turbofan":/spoke/.test(t)?"multi-spoke":"multi-spoke";
    const fc=colourNear(t,/wheel|rim|alloy/); let finish="gunmetal";
    if(fc){const name=(COLOURS.find(x=>x[1]===fc)||[""])[0];finish=Object.keys(RIM_FINISH).find(k=>name.includes(k))||(name.includes("grey")||name.includes("gray")?"gunmetal":"gunmetal");}
    // Plain words for size: "huge/massive" = 21", "bigger" = +1 or +2, "smaller" = -1.
    const plainSize=/huge|massive|giant|biggest/.test(t)?21:/much bigger|way bigger/.test(t)?Math.min(21,c.wheel+2):/smaller/.test(t)?Math.max(17,c.wheel-1):Math.min(21,c.wheel+1);
    // Finishes a colour doesn't name: machined (diamond-cut), chrome, matte black; and a polished lip.
    // "Polished wheels/alloys/rims" means bright bare metal: show the machined finish and say so; "polished lip wheels" keeps its colour (Car #245).
    if(/\bpolished\s+(?:[a-z0-9"”-]+\s+){0,2}(?:wheels?|rims?|alloys?)\b/.test(t)&&!/polished lips?\b/.test(t)&&!fc){finish="machined";notes.push("Polished alloys are shown with the bright machined (diamond-cut) finish, the closest look in the studio. Say \"chrome wheels\" for a mirror finish.");}
    else if(/machined|diamond[- ]?cut/.test(t)) finish="machined"; else if(/chrome\s+(?:[a-z0-9"”-]+\s+){0,3}(?:wheels?|rims?|alloys?)/.test(t)) finish="chrome"; else if(finish==="black"&&/matte?\s+black\s+(?:[a-z0-9"”-]+\s+){0,3}(?:wheels?|rims?|alloys?)/.test(t)) finish="matte-black";
    const lip=/polished lip|lipped|step(?:ped)? lip|with a lip|two[- ]?tone (?:wheels|rims)/.test(t);
    const step=!sz&&!track&&nowOn.wheels&&!/huge|massive|giant|biggest/.test(t)&&t.match(WHEEL_STEP_RE);
    if(step){
      // Already on aftermarket wheels: go up or down from their size, and keep whatever wasn't named.
      const w=nowOn.wheels, down=(step[1]||step[2])==="smaller", by=/\b(?:much|way|loads|a lot) (?:bigger|larger|smaller)\b/.test(t)?2:1;
      const size=Math.max(17,Math.min(21,w.size+(down?-by:by))), named={};
      if(/\bbbs\b|spoke|mesh|cross|forged|mono|dish|turbo ?fan/.test(t)) named.style=style;
      if(fc||finish!=="gunmetal") named.finish=finish;
      if(lip) named.lip=true;
      keepRim=!named.finish;
      if(size===w.size){atLimit=true; notes.push(`Your wheels are already ${size}″, the ${down?"smallest":"biggest"} size here, so I've kept that size.`);}
      if(size!==w.size||Object.keys(named).length) add("wheels",{...w,...named,size});
    }
    else add("wheels",{size:sz?+sz[1]:plainSize,style,finish,...(lip?{lip:true}:{})});
  }
  // Word edges, so "flowers", "slower" or "teardrop" don't lower the car.
  if((air||springs||/\blower(s|ed|ing)?\b|\bdrop(s|ped)?\b|coilover|stance|\bslam|suspension|\blow\b(?![- ]?pro)|closer to the ground|sits? low|ground clearance/.test(t))&&!/lift|raise|higher/.test(t)&&!remove.includes("drop")){
    // Already lowered, and asked for a bit more: work from the drop that's fitted, and keep the same kind (springs, coilovers or air).
    const d=nowOn.drop, sameKind=d&&(!air||d.air)&&(!springs||d.springs)&&(!/coilover/.test(t)||(!d.air&&!d.springs));
    const moreMm=t.match(MORE_MM_RE), moreInch=!moreMm&&t.match(MORE_INCH_RE), moreLow=!/\bslam|(?:really|super|as) low\b/.test(t)&&!/\d\s*(?:mm|inch|")/.test(t.replace(/\b\d+\s*mm\s+(?:wheel\s+)?spacers?/g,""))&&MORE_LOW_RE.test(t);
    if(sameKind&&!track&&(moreMm||moreInch||moreLow)){
      const by=moreMm?+(moreMm[1]||moreMm[2]):moreInch?(moreInch[1]?15:25):/a bit|slightly|a little|a touch/.test(t)?5:10;
      const top=Math.max(d.mm,d.springs?40:50), want=d.mm+by, mm=Math.min(top,Math.round(want/5)*5);
      if(want>top){atLimit=true;
        const low=d.mm===top?`It's already ${top}mm lower`:`I've set ${top}mm`;
        notes.push(d.air?"It's already on air suspension, shown aired out at its lowest, so it can't go lower here.":d.springs?`${low}, about the most lowering springs can do. For lower, say "coilovers".`:`${low}, the lowest the studio goes. Any lower usually needs air suspension and arch work, so say "air ride" if you want it on the floor.`);}
      if(mm!==d.mm) add("drop",{...d,mm});
      else if(want<=top) notes.push("Drops here go in 5mm steps, so that's too small a change to make.");
    }
    else {
    // Prefer a mm number next to a lowering word ("lower it 40mm", "40mm drop"); never one for spacers ("15mm spacers").
    let mm=t.match(/\b(?:lower\w*|drop\w*|slam\w*|coilovers?)\s+(?:it\s+|the car\s+)?(?:by\s+)?(\d{2,3})\s*mm/)||t.match(/\b(\d{2,3})\s*mm\s+(?:lower|drop)/)||t.match(/\b(\d{2,3})\s*mm\b(?!\s*(?:wheel\s+)?spacers?)/);
    // Inches ("lower it 2 inches", "drop it an inch"): 25.4mm each, rounded to the nearest 5mm. Only 1-4 inches right after a lowering word, so "19 inch wheels" is never a drop.
    if(!mm){const inch=t.match(/\b(?:lower\w*|drop\w*|slam\w*)\s+(?:it\s+|the car\s+)?(?:by\s+)?(an?|one|two|three|four|[1-4](?:\.5)?)\s*(?:inch(?:es)?\b|in\b|"|”)/);
      if(inch){const n={a:1,an:1,one:1,two:2,three:3,four:4}[inch[1]]||+inch[1]; mm=[null,String(Math.round(n*25.4/5)*5)]; notes.push(`${n} inch${n>1?"es":""} is about ${Math.round(n*25.4)}mm.`);}}
    if(air) notes.push("That's air suspension, shown aired out at its lowest (50mm down).");
    // Say why an out-of-range drop was changed, so it doesn't look misheard.
    if(mm&&!air){const want=+mm[1],lo=springs?20:15,hi=springs?40:50;
      if(want>hi) notes.push(springs?`Lowering springs go down about ${hi}mm at most, so I've set ${hi}mm. For lower, say "coilovers".`:`${hi}mm is the lowest the studio goes. Any lower usually needs air suspension and arch work, so say "air ride" if you want it on the floor.`);
      else if(want<lo) notes.push(`${lo}mm is the smallest drop here, so I've set ${lo}mm.`);}
    add("drop",air?{mm:50,air:true}:springs?{mm:mm?Math.min(40,Math.max(20,+mm[1])):30,springs:true}:{mm:mm?+mm[1]:/slam|really low|super low|as low/.test(t)?50:/a bit|slightly|little/.test(t)?20:30});}}
  const ts=t.replace(/wing ?(vents?|mirrors?)/g,"").replace(/\bfront lip (?:spoiler|splitter)s?\b/g," front splitter "); // "wing vents" and "wing mirrors" aren't spoilers; a "front lip spoiler" is the splitter in the aero kit (Car #231)
  if(/spoiler|\bwing\b|duck ?tail|\bboot lip\b/.test(ts)&&!remove.includes("spoiler")) add("spoiler",{type:/pedestal|boot wing|mid(?:-| )?(?:height )?wing/.test(ts)?"pedestal":/roof (?:spoiler )?ext|spoiler extension|roof spoiler|maxton/.test(ts)?"roof-ext":/duck/.test(ts)?"ducktail":/\blip\b|small|subtle/.test(ts)?"lip":/gt|big|huge|massive|giant|large|track|swan|tall|\bwing\b/.test(ts)?"gt-wing":"ducktail"});
  if(/\bbody ?kit|\blip ?kit|(?<!side ?)skirt|aero|more aggressive|sportier look|sporty look|look sporty|look sportier|make it sportier|racier/.test(t)&&!remove.includes("bodykit")) add("bodykit",{});
  if(/wide ?body|widebody|wider|flare|arches|wide arch|over ?fenders?|fat|chunky/.test(t)&&!remove.includes("widebody")) add("widebody",/painted|body[- ]colou?r(?:ed)?|colou?r[- ]coded|to match/.test(t)?{painted:true}:{});
  // "No pops and bangs" asks for them to stay off, so it adds nothing.
  const NOPOPS_RE=/\b(?:no|without|remove|lose|get rid of|turn off|switch off)\s+(?:the\s+)?(?:pops|bangs|crackles?)(?:\s+(?:and|n|&)\s+bangs)?\b/g;
  const noPops=NOPOPS_RE.test(t); if(noPops){t=t.replace(NOPOPS_RE," ");notes.push("No pops and bangs: they're a remap setting, and a tuner can switch them off.");}
  if(/exhaust|louder|\bloud\b|noisier|pops|bangs|crackle|burble|growl|straight pipe|sounds? (better|meaner|angrier|nastier|sportier)|better sound/.test(t.replace(QUAD_TIPS_RE," "))&&!remove.includes("exhaust")) add("exhaust",{});
  if(/intake|induction|air filter|cold air/.test(t)) add("intake",{});
  // Pops and bangs are a remap setting (an overrun map), not just an exhaust part.
  const pops=/\bpops\b|\bbangs\b|\bcrackles?\b|\boverrun\b|\bburble (?:map|tune)\b/.test(t)&&!remove.includes("exhaust");
  // A downpipe is the usual stage 2 part, so on its own it means a stage 2 build.
  const downpipe=/\bdown ?pipes?\b/.test(t); if(downpipe&&!/stage ?3|big turbo|bigger turbo|hybrid turbo/.test(t)) notes.push("A downpipe is part of a stage 2 build, so it goes with the stage 2 remap.");
  // Side steps are an SUV/van part; point hatchback owners to side skirts instead.
  if(/\bside ?steps?\b|\brunning boards?\b/.test(t)) notes.push("Side steps don't really suit a hatchback. Try \"side skirts\" for a lower look along the sides.");
  // A power target ("300bhp", "make it 350 horsepower", "get it to 400hp") picks the lowest remap stage that reaches it (Car #177),
  // using the same numbers as the Studio panel (perf.js). The number is taken out so the plain "bhp" rule below doesn't add stage 1 again.
  let pwStage=0;
  {const m=t.match(/\b(\d{2,4})\s?(?:bhp|hp|horse ?power|ps)\b/);
   if(m&&!/stage ?[123]/.test(t)&&!remove.includes("tune")){
     const want=+m[1]; t=t.replace(m[0]," ");
     if(want<=c.hp) notes.push(`The ${c.model} already makes about ${c.hp}bhp as standard, so it doesn't need a remap for ${want}bhp.`);
     else{const s=[1,2,3].find(n=>perf(c,{tune:{stage:n}}).hp>=want); pwStage=s||3; const got=perf(c,{tune:{stage:pwStage}}).hp;
       notes.push(s?`Stage ${s} gets your ${c.model} to about ${got}bhp (standard is ${c.hp}bhp).`
         :`Even stage 3 only gets your ${c.model} to about ${got}bhp (standard is ${c.hp}bhp), so I've fitted that, the most the remaps here reach.`);}}}
  const st=t.match(/stage ?([123])/)||(downpipe&&[0,"2"])||(pwStage&&[0,String(pwStage)]);
  if(st) add("tune",{stage:+st[1]});
  else if(/big turbo|bigger turbo|supercharg|turbo upgrade/.test(t)) add("tune",{stage:3});
  // "Fit a turbo" on its own: a bigger turbo if the car already has one, a turbo conversion if it doesn't. Both are the priced stage 3 kit.
  else if(/\bturbo(?:charge[ds]?|charger|charging|ed)?\b(?!\s*fan)/.test(t)&&!/\bturbo\s*fans?\b/.test(t)&&!/\b(?:no|without|remove|lose|get rid of|take off|delete|don'?t want)\s+(?:the\s+|a\s+|my\s+|any\s+)?turbo/.test(t)&&!remove.includes("tune")){
    add("tune",{stage:3});
    notes.push(c.turbo?`The ${c.model} already has a turbo, so this is a bigger hybrid turbo with a custom map (stage 3).`
      :`The ${c.model} has no turbo, so this is a turbo or supercharger conversion with a custom map (stage 3). It's big work, so use a specialist.`);}
  else if(/(much|way|really|insanely|seriously) (faster|quicker|more power)|max power|loads of power/.test(t)) add("tune",{stage:2});
  else if((/faster|quicker|more power|remap|tune|chip|more hp|horsepower|bhp|\bspeed\b|more pull|more torque|\bfast\b|power up/.test(t)||pops)&&!remove.includes("tune")) add("tune",{stage:1});
  if(pops&&apply.some(a=>a.id==="tune")) notes.push("Pops and bangs come from the remap, so that's on too. Keep it quiet near homes.");
  // Pops are stored on the remap (they crackle in the engine sound); a new stage keeps them, "no pops and bangs" switches them off.
  {const oldTune=!(reset||(switchCar&&switchCar!==state.car))&&state.mods.tune, tu=apply.find(a=>a.id==="tune");
   if(tu){if(pops||(!noPops&&oldTune&&oldTune.pops)) tu.params.pops=true;}
   else if(noPops&&oldTune&&oldTune.pops&&!remove.includes("tune")) add("tune",{stage:oldTune.stage});}
  if(/brake|caliper|stop better|stopping power/.test(t.replace(DISC_RE," ").replace(PADS_RE," "))&&(apply.some(a=>a.id==="brakes")||!isCaliperPaint(t))&&!remove.includes("brakes")){const cc=colourNear(t,/brake|caliper/);const name=cc?(COLOURS.find(x=>x[1]===cc)||[""])[0]:"red";add("brakes",{caliper:Object.keys(CALIPER).find(k=>name.includes(k))||"red"});}
  // "tinted headlights" means smoked lights only, so hide tint words next to a lights word before looking for window tint.
  const tT=t.replace(/\btint(?:ed)?\s+(?:the\s+|my\s+)?(?:(?:head|tail|rear|front|fog)\s?)?lights?\b|\b(?:(?:head|tail|rear|front|fog)\s?)?lights?\s+tinted\b/g," ");
  if(/tint|\blimo\b|dark(er)? windows|windows? (?:a (?:bit|lot) |much |even )?dark(?:er)?\b|black(ed)?[- ]?out windows|privacy glass/.test(tT)&&!remove.includes("tint")){const notInch="(?!\\s*-?\\s*(?:inch|in\\b|\"|”|s\\b))"; // so "tint and 20 inch wheels" isn't read as 20% tint
    const v=tT.match(/\b(20|35|50|70)\s*(?:%|per ?cent)/)||tT.match(new RegExp("\\btint\\w*\\s+(?:[a-z]+\\s+){0,2}(20|35|50|70)\\b"+notInch))||tT.match(new RegExp("\\b(20|35|50|70)\\b"+notInch+"\\s+(?:[a-z]+\\s+)?tint"));const limo=/\blimo\b|\b5\s*(?:%|per ?cent)/.test(tT); if(limo) notes.push("Limo tint (5%) is shown on the rear windows only: UK law says the front side windows must let through at least 70% of light.");
    if(/\blegal\b|\blegally\b|\bthe law\b/.test(tT)&&!limo) notes.push(TINT_LAW.replace(/ Police[\s\S]*/,"")+" So the tint goes on the rear windows only.");
    add("tint",{vlt:limo?5:v?+v[1]:/privacy/.test(tT)?20:35});}
  if(/stripe|livery|go-faster/.test(t)&&!remove.includes("stripes")) add("stripes",{colour:colourNear(t,/stripe|livery/)||stripeContrast(c)});
  // Only lights words, so colours like "light grey" don't fit smoked lenses.
  // Fog, spot and rally lights are their own parts (the light bar covers spot/rally), so they don't fit smoked lenses too.
  const tL=t.replace(/\b(?:(?:selective\s+)?yellow\s+|amber\s+)?(?:fog|spot|rally|driving)\s?(?:lights?|lamps?)\b/g," ");
  if(/\bfog\s?(?:lights?|lamps?)\b/.test(t)&&!/\bsmoked?\b/.test(tL)) notes.push(`Fog lights aren't in the studio yet, so the ${c.model} keeps its standard ones. Yellow fog bulbs are a cheap retro look (about £20-£40 a pair).`);
  // Clear / "euro" lenses are see-through, the opposite of smoked, so they don't fit smoked lights (Car #46).
  const clearL=/\b(?:clear|euro|crystal)\s+(?:(?:head|tail|rear|front|side)\s?)?(?:lights?|lenses?|lamps?|indicators?)\b/.test(t)&&!/\bsmoked?\b|dark(?:er)? lights|tinted lights/.test(tL);
  if(clearL) notes.push(`Clear (euro) lenses aren't in the studio yet, so the ${c.model} keeps its standard lights. Say "smoked lights" if you want them darker instead.`);
  // Matrix headlights and DRLs are factory parts, so the LED headlight upgrade stands in (Car #113).
  if(/matrix (?:led )?(?:head)?lights?|daytime running lights?|\bdrls?\b/.test(t)) notes.push(`Matrix headlights and daytime running lights come from the factory, so I've fitted the LED headlight upgrade, the closest look for the ${c.model}.`);
  // Rock lights are small LED pods under the arches and sills, so they fit the LED underglow part (Car #283).
  if(/\brock ?lights?\b/.test(t)) notes.push(`Rock lights are small LED pods under the arches and sills, so I've fitted them as LED underglow. Same UK rule: no red at the front, nothing flashing, and keep them off while driving.`);
  // Neons (underglow), puddle/welcome lights, number plate bulbs and DRLs are their own parts, so they don't fit smoked lenses too (Car #113).
  const tL2=tL.replace(/\b(?:neon(?:\s+[a-z]+)?\s+lights?|neons?|puddle lights?|(?:door )?projector lights?|door (?:logo )?lights?|matrix (?:led )?(?:head)?lights?|daytime running lights?|drls?|rock ?lights?|(?:shift|rev) ?lights?|(?:welcome|approach) lights?|(?:number )?plate (?:lights?|bulbs?|lamps?))\b/g," ");
  if(!clearL&&!SMOKED_TAIL_RE.test(t)&&!SMOKED_HEAD_RE.test(t)&&/\bsmoked?\b|\b(head|tail) ?lights?\b|\blights\b|\blenses\b|dark(er)? lights|tinted lights/.test(tL2)&&!/light ?bar|underglow|angel|halo|led |dynamic|hid|xenon|brighter|sequential|eyelid|interior light|ambient/.test(t)&&!remove.includes("lights")) add("lights",{});
  // A colour right before a part ("gloss black mirror caps", "black roof", "red calipers") belongs to that part, not the paint.
  const colNames=COLOURS.map(x=>x[0]).sort((x,y)=>y.length-x.length).map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|");
  // Two-tone seat covers go first, as a whole: taking out only "red leather" would leave "two-tone deep black pearl", which reads as a pearl wrap (Car #345).
  const seatCol=String.raw`(?:(?:gloss|glossy|matte?|satin)\s+)?(?:`+colNames+")";
  const tw0=t.replace(new RegExp(String.raw`\btwo[- ]?tone\s+`+seatCol+String.raw`\s+(?:and|&)\s+`+seatCol+String.raw`\s+(?:quilted\s+)?(?:(?:leather|alcantara|cloth)\s+)?(?:seat covers?|seats?)\b`,"g")," seats ")
    .replace(new RegExp(String.raw`\b(?:(?:gloss|glossy|matte?|satin|piano)\s+)?(?:`+colNames+String.raw`)\s+(?:wing\s+)?(?:mirror caps?|mirrors?|roof|wheels?|rims?|alloys?|calipers?|brakes?|stripes?|badges?|(?:kidney\s+|front\s+)?grilles?|kidneys?|bonnet|hood|(?:leather\s+|alcantara\s+)?seats?|(?:leather\s+|alcantara\s+)?seat covers?|(?:leather\s+)?interior(?!\s+(?:light|lighting|lights|trim))|leather|alcantara|(?:centre|center|wheel|hub)\s+caps?|edging|(?:painted\s+)?dash(?:board)?|(?:top\s+)?markers?|(?:contrast\s+)?stitching|(?:window\s+)?(?:trim|line))\b`,"g")," ")
    // The whole colour name goes with the calipers, so "deep black pearl" doesn't leave "black pearl" behind (Car #345).
    .replace(new RegExp(String.raw`\bpaint(?:ed)? (?:the |my )?(?:brake )?calipers? (?:in )?(?:(?:gloss|glossy|matte?|satin)\s+)?(?:`+colNames+String.raw`)\b`,"g")," ")
    .replace(/\bpaint(?:ed)? (?:the |my )?(?:brake )?calipers? (?:in )?[a-z]+\b|\btwo[- ]?tone [a-z ]+? and [a-z]+\b/g," ");
  // The car's paint only comes from clauses about the car: a clause about another part ("chrome window trim",
  // "gloss black y-spoke wheels", "satin blue bonnet wrap") keeps its colour and finish to that part.
  const tw=tw0.split(/,|;|\band\b|\bplus\b|\bwith\b/).filter(cl=>!PART_CLAUSE_RE.test(cl)||/\b(?:car|whole|body|respray|full wrap)\b/.test(cl)).join(" , ");
  // "chrome delete" is the trim part, and "chrome turbofan wheels" is the wheels' finish; neither is a chrome wrap.
  const twc=tw.replace(/\bchrome delete\b/g," ").replace(new RegExp(CHROME_WHEELS_RE.source,"g")," ");
  // A colour can sit between "carbon-look" and "wrap" ("carbon-look red wrap", as Options asks): tinted carbon (Car #347).
  const tintedCarbon=new RegExp(String.raw`\bcarbon[- ](?:look|fibre|fiber)\s+(?:`+colNames+String.raw`)\s+wrap`).test(twc);
  const finish=/colou?r[- ]?shift|chameleon|iridescent|flip ?flop/.test(twc)?"chameleon":/brushed/.test(twc)?"brushed":/carbon[- ](?:look|fibre|fiber)? ?wrap|wrap(?:ped)? (?:it )?in carbon/.test(twc)||tintedCarbon?"carbon":/matte|matt\b/.test(twc)?"matte":/satin/.test(twc)?"satin":/chrome/.test(twc)?"chrome":/\bpearl(?:escent)?\b/.test(tw)?"pearl":/metallic|metal flake/.test(tw)?"metallic":"gloss";
  let wrapCol=colourNear(tw,/wrap|paint|respray|colou?r/);
  if(!wrapCol&&/matte|satin|chrome|gloss|metallic|pearl|shift|chameleon|brushed/.test(twc)) wrapCol=colourNear(twc,/matte|matt\b|satin|chrome|gloss|metallic|pearl(?:escent)?\b|colou?r[- ]?shift|chameleon|brushed(?: metal)?/);
  if(!wrapCol&&finish==="chameleon"&&/wrap/.test(twc)) wrapCol="#5b2d86";
  if(!wrapCol&&finish==="brushed"&&/wrap/.test(twc)) wrapCol="#c5c8cc";
  if(!wrapCol&&finish==="carbon") wrapCol="#2a2d31";
  // "Wrap it in chrome" / "chrome wrap" with no colour named is a silver chrome wrap.
  if(!wrapCol&&finish==="chrome"&&/\bwrap|\bin chrome\b|\b(?:full|all) chrome\b|\bchrome (?:paint|finish|respray)\b/.test(twc)) wrapCol="#c5c8cc";
  if(!wrapCol){const m=tw.match(/\b(?:make it|turn it|paint it|want it|colour it|color it|change it to|go)\s+(?:a |an )?(?:nice |dark |bright )?([a-z ]{3,24}?)(?=\s*(?:,|\.|!|$|\band\b|\bwith\b|\bplease\b))/); if(m){const f=COLOURS.find(x=>m[1].includes(x[0])); if(f) wrapCol=f[1];}}
  // A colour typed on its own ("nardo grey", "nardo grey with black roof") is a respray. Only a clause that is just a colour counts, so "black roof" stays a roof.
  if(!wrapCol){for(const part of t.split(/,|;|\.|!|\band\b|\bwith\b|\bplus\b|\balso\b|\bbut\b/)){const w=part.replace(/\b(please|pls|i want|i'?d like|can i have|can it be|it in|in|a|an|nice|metallic|pearlescent|matte?|satin|gloss|glossy|paint(work)?|colou?r|finish|the|my|car|it|all|over)\b/g," ").replace(/\s+/g," ").trim(); const f=w&&COLOURS.find(x=>x[0]===w); if(f){wrapCol=f[1];break;}}}
  // A factory colour keeps its factory finish (Estoril Blue is metallic) unless another finish was named.
  const fac=wrapCol&&COLOURS.find(x=>x[1]===wrapCol&&x[2]); const wfin=fac&&finish==="gloss"&&!/gloss/.test(tw)?fac[2]:finish;
  // "Paint it red" / "respray" is a respray, not a vinyl wrap (unless wrap or chrome was said).
  const isPaint=/\b(?:paint(?:ed|work|job)?|re-?spray(?:ed)?)\b/.test(tw)&&!/\bwrap/.test(tw)&&wfin!=="chrome";
  if(wrapCol&&!remove.includes("wrap")) add("wrap",isPaint?{colour:wrapCol,finish:wfin,paint:true}:{colour:wrapCol,finish:wfin});
  // Extra parts (underglow, carbon bonnet…) and anything else the user names become custom parts.
  const freshCar=reset||(switchCar&&switchCar!==state.car);
  const had=freshCar||!state.mods.custom?[]:state.mods.custom.items;
  const inRemoval=s=>remWords.some(w=>s.split(" ").some(x=>x.length>3&&w.includes(x.toLowerCase())));
  let items=had.filter(i=>!inRemoval(i.name.toLowerCase()));
  if(plateBack.length) items=items.filter(i=>!plateBack.includes(i.name));
  if(regOff) items=items.filter(i=>i.name!=="Private number plate");
  if(regPlate) items=[...items.filter(i=>i.name!=="Private number plate"),{name:"Private number plate",in3d:true,price:250,text:"",reg:regPlate}];
  if(plateStyle){const it=plateStyleItem(plateStyle); items=[...items.filter(i=>i.name!=="Styled number plates"),...(it?[it]:[])];}
  if(refurb) items=[...items.filter(i=>i.name!==refurb.name),refurb];
  // "Standard brakes" / "put the original calipers back" also takes the paint off (Car #317).
  if(stockNames.includes("brakes")&&!caliperPaintAsked) items=items.filter(i=>i.name!=="Caliper paint");
  if(seatsStock) addArea("seats");
  for(const k of areas) items=items.filter(i=>!STOCK_AREAS[k].items.includes(i.name));
  // The remap comes off too, unless a new one was asked for.
  const areaMods=freshCar?[]:areas.flatMap(k=>STOCK_AREAS[k].mods||[]).filter(id=>state.mods[id]&&!apply.some(a=>a.id===id)&&!remove.includes(id));
  remove.push(...areaMods);
  if(spareOff) items=items.filter(i=>i.name!=="Space saver spare wheel");
  if(tipOff) items=items.filter(i=>i.name!=="Exhaust tip finish");
  // New wheels in any other finish take the chrome finish (and its price) off with them (Car #305).
  const newW=apply.find(a=>a.id==="wheels");
  if(newW&&newW.params.finish!=="chrome"&&!keepRim) items=items.filter(i=>i.name!=="Chrome wheel finish");
  const removedCustom=items.length<had.length;
  // A cosmetic part asked for again in a new colour or finish ("tan seats" after "black seats") is changed, not doubled.
  for(const e of EXTRA_PARTS) if(COSMETIC_NEAR[e.name]&&e.re.test(t)&&items.some(i=>i.name===e.name&&i.text!==cosmeticText(e.name,t))) items=items.filter(i=>i.name!==e.name);
  // Glow lights asked for again in another colour ("red underglow" after "underglow") change colour, not doubled (Car #330).
  for(const [n,re] of [["LED underglow",GLOW_RE],["LED ambient interior lighting",AMBIENT_RE]]){
    const on=items.find(i=>i.name===n), e=on&&EXTRA_PARTS.find(x=>x.name===n), h=e&&e.re.test(t)&&colourNear(t,re), col=h&&COLOURS.find(x=>x[1]===h);
    if(col&&!on.text.startsWith(col[0]+" ")) items=items.filter(i=>i!==on);
  }
  for(const e of EXTRA_PARTS) if((e.re.test(t)||(e.name==="Caliper paint"&&(caliperPaintAsked===null?isCaliperPaint(t):caliperPaintAsked))||(e.name==="Smoked tail lights"&&SMOKED_HEAD_RE.test(t)&&/(?:and|&) (?:the )?(?:tail|rear) ?lights?/.test(t)))&&!(e.name==="Caliper paint"&&caliperPaintAsked===false)&&((e.name==="Caliper paint"&&caliperPaintAsked)||!remWords.some(w=>e.re.test(w)))&&!items.some(i=>i.name===e.name)&&!(/^(?:Side skirts|Front splitter|Rear diffuser)$/.test(e.name)&&(state.mods.bodykit||apply.some(a=>a.id==="bodykit")))&&!(e.name==="Caliper paint"&&apply.some(a=>a.id==="brakes"))&&!(e.name==="Carbon mirror caps"&&!/carbon/.test(t)&&EXTRA_PARTS.some(x=>x.name==="Coloured mirror caps"&&x.re.test(t)))&&!(e.name==="Two-tone black roof"&&/seat|leather|alcantara|upholster/.test(t)&&!/roof/.test(t))) {let tx=e.text||(e.name==="Custom graphic wrap"?text.trim().slice(0,160):e.name.toLowerCase()); if(e.name==="LED underglow"||e.name==="LED ambient interior lighting"){const h=colourNear(t,e.name==="LED underglow"?GLOW_RE:AMBIENT_RE); const c=h&&COLOURS.find(x=>x[1]===h); if(c) tx=c[0]+" "+tx;} tx=cosmeticText(e.name,e.name==="Caliper paint"&&caliperPaintAsked?kept:t)||tx; if(e.name==="Windscreen sun strip"){const w=text.match(/\b(?:saying|that says|says|reading|reads)\s+["'“]?([A-Za-z0-9][A-Za-z0-9 \-]{0,11}?)["'”]?(?=\s*(?:,|\.|!|$|\band\b|\bon\b|\bplease\b))/i); tx='a dark windscreen sun strip with white lettering saying "'+(w?w[1].trim().toUpperCase():"GTI")+'"';} items.push({name:e.name,price:e.price,text:tx});}
  if(!apply.length&&!remove.length&&!removedCustom&&items.length===had.length&&items.every(i=>had.includes(i))&&!reset&&!decat&&!hiddenNote.length&&!(switchCar&&switchCar!==state.car)){
    let m=t.match(/\b(?:let'?s do|lets get|can (?:i|you|we) (?:get|have|add|do|fit)|could (?:i|you) (?:get|add)|i'?d like|i would like|give me|chuck on|slap on|throw on|bolt on|add|fit|put on|put|give it|install|i want|want|get me|stick on|do)\s+(?:a |an |some |the |me )?([a-z0-9][a-z0-9 '\-]{2,40}?)(?=\s*(?:,|\.|!|$|\band\b|\bon it\b|\bplease\b))/);
    // A question ("what should i do first", "where do i start") is never a part name (Car #131).
    if(m&&adviceAsked(t)) m=null;
    // Already on the car: say so instead of adding a second, made-up one with no price (Car #330).
    const again=m?items.filter(i=>(i.name.toLowerCase()+" and ").startsWith(m[1].trim()+" and ")||EXTRA_PARTS.some(e=>e.name===i.name&&e.re.test(" "+m[1]+" "))):[];
    if(again.length){
      const list=again.map(i=>i.name.replace(/^[A-Z](?=[a-z])/,x=>x.toLowerCase())), said=list.length>1?list.slice(0,-1).join(", ")+" and "+list[list.length-1]:list[0];
      notes.push(`Your car already has ${list.length>1?"these":"this"} fitted: ${said}. Nothing has been changed. To take ${list.length>1?"one":"it"} off, say "remove the ${list[0]}".`);
    }
    else if(m){const name=m[1].trim().replace(/^\w/,x=>x.toUpperCase()); items.push({name,price:null,text:m[1].trim()});}
  }
  // Halogen headlights converted with HID or unapproved LED bulbs fail the MOT (Website #369).
  if(items.some(i=>i.name==="LED headlight upgrade")&&!had.some(i=>i.name==="LED headlight upgrade")) notes.push("MOT tip: HID or unapproved LED bulbs in halogen headlights fail on cars first used from 1 April 1986, so fit complete approved headlight units or bulbs approved for your car.");
  if(items.length!==had.length||removedCustom||items.some((i,k)=>i!==had[k])){ if(items.length) add("custom",{items}); else if(had.length) remove.push("custom"); }
  // Say what happened to the calipers: a big brake kit's colour can't come off on its own (Car #317).
  const brakesWereOn=!freshCar&&!!(state.mods&&state.mods.brakes), paintOff=had.some(i=>i.name==="Caliper paint")&&!items.some(i=>i.name==="Caliper paint");
  const caliperNote=!calipersOff||caliperPaintAsked||reset?"":brakesWereOn?"The calipers are part of the big brake kit, so the whole kit is off and the standard brakes are back.":paintOff?"The caliper paint is off, so the calipers are back to their standard colour.":"";
  const onlyCalipers=calipersOff&&!caliperPaintAsked&&remove.every(id=>id==="brakes"||id==="custom")&&had.filter(i=>!items.includes(i)).every(i=>i.name==="Caliper paint")&&!/[a-z]/.test(kept.replace(/\b(?:please|pls|can|could|you|i|just|the|and|thanks)\b/g,""));
  if(caliperNote&&!onlyCalipers) notes.push(caliperNote);
  // Say what went back to standard (Car #318, #320), on its own when nothing else was asked for.
  const areaItems=areas.flatMap(k=>STOCK_AREAS[k].items), areaGone=had.filter(i=>areaItems.includes(i.name)&&!items.includes(i));
  const areaNotes=freshCar?[]:areas.filter(k=>!items.some(i=>STOCK_AREAS[k].items.includes(i.name))&&!(STOCK_AREAS[k].mods||[]).some(id=>apply.some(a=>a.id===id))).map(k=>{
    const A=STOCK_AREAS[k], off=[...areaGone.filter(i=>A.items.includes(i.name)).map(i=>i.name.replace(/^[A-Z](?=[a-z])/,x=>x.toLowerCase())),...areaMods.filter(id=>(A.mods||[]).includes(id)).map(()=>"remap")];
    if(!off.length) return `Your car already has its standard ${k==="engine"?"engine map":k}.`;
    return `The standard ${A.are} back${k==="interior"?` (taken off: ${off.join(", ")})`:""}.`;});
  const backNotes=[...areaNotes];
  if(askBack.length) backNotes.push(`I'm not sure what to take off for the ${askBack.join(" and ")}, so I haven't changed that. Which part do you mean? Say "remove" and its name, or "put the car back to standard" to take everything off.`);
  if(leftAlone.length) backNotes.push(`OK, I've left the ${leftAlone.join(" and ")} as it is.`);
  const onlyBack=backNotes.length&&!reset&&!apply.some(a=>a.id!=="custom")&&remove.every(id=>id==="custom"||areaMods.includes(id))&&items.every(i=>had.includes(i))&&had.length-items.length===areaGone.length&&!notes.length&&!switchCar;
  if(!onlyBack) notes.push(...backNotes);
  let reply;
  // Name only what's new: catalogue parts, plus extra parts that weren't on the car before.
  const names=apply.filter(a=>a.id!=="custom").map(a=>modLabel(a.id,sanitize(a.id,a.params,c)).toLowerCase()).concat(items.filter(i=>!had.includes(i)).map(i=>i.name));
  const switchMsg=switchCar&&switchCar!==state.car?`Switched to the ${c.make} ${c.model}.`:"";
  const warnings=[apply.some(a=>a.id==="tune")?"Remember to tell your insurer about any power upgrade.":"",apply.some(a=>a.id==="drop")?(apply.some(a=>a.id==="drop"&&a.params.air)?"Raise it up for speed bumps.":"Watch out for speed bumps."):""];
  if(reset&&names.length) reply=[switchMsg,`Back to stock, then fitted: ${names.join(", ")}.`,...warnings].filter(Boolean).join(" ");
  else if(reset) reply=[switchMsg,"Back to stock. Clean slate. What shall we start with?"].filter(Boolean).join(" ");
  else if(names.length) reply=[switchMsg,`Fitted: ${names.join(", ")}.`,...warnings].filter(Boolean).join(" ");
  else if(onlyBack) reply=backNotes.join(" ");
  else if(onlyCalipers) reply=caliperNote||"The calipers are already the standard ones, so there's nothing to take off.";
  else if(remove.length&&stockNames.length) reply=`Back to the standard ${stockNames.map(n=>n==="wrap"?"paint":n==="tint"?"windows":n).join(" and ")}. Anything else?`;
  else if(remove.length){
    // Only say "Taken off" when something was actually on the car; "no spoiler" on a stock car just confirms it won't be added.
    const wasOn=id=>id==="custom"?had.length>0:!freshCar&&!!(state.mods&&state.mods[id]);
    const SAY={tune:"a remap",intake:"an intake",exhaust:"a louder exhaust",wheels:"new wheels",drop:"lowering",brakes:"big brakes",bodykit:"an aero kit",widebody:"widebody arches",spoiler:"a spoiler",wrap:"a wrap",stripes:"stripes",tint:"window tint",lights:"smoked lights",custom:"extra parts"};
    const parts=remove.filter(id=>SAY[id]).map(id=>SAY[id]);
    reply=remove.some(wasOn)||(calipersOff&&paintOff)||!parts.length?"Taken off. Anything else?":`No problem, I won't add ${parts.length>1?parts.slice(0,-1).join(", ")+" or "+parts[parts.length-1]:parts[0]}.`;
  }
  else if(switchCar) reply=`Here's the ${c.make} ${c.model}. Try asking for wheels, a drop, a wrap colour, a spoiler or more power.`;
  else if(removedCustom) reply="Taken off. Anything else?";
  else if(adviceAsked(t)) reply=starterIdeas(t,c);
  else reply="Just say it simply, like \"big spoiler\", \"make it blue\", \"bigger wheels\", \"lower it\", \"louder\", \"more power\", \"dark windows\", \"underglow\" or \"carbon bonnet\". If it's something unusual, say \"add\" and what you want, e.g. \"add flames on the doors\".";
  if(notes.length) reply=(reply.startsWith("Just say it simply")?"":reply+" ")+notes.join(" ");
  return {reply,switchCar,reset,apply,remove,notes:{},...(atLimit?{atLimit}:{})};
}

/* Price questions ("how much is a remap", "what do coilovers cost", "how much is my build") get a price, nothing is fitted.
   "add it" / "yes" straight after fits the part that was asked about. */
let priceAsked=null;
const PRICE_Q=/\bhow much\b(?!\s+(?:power|bhp|hp|horse ?power|torque|faster|quicker|lower|louder|more power|lower|higher|bigger|smaller|wider))|\bwhat\b.*\b(?:costs?|price)\b|\b(?:price|cost)s? (?:of|for)\b|\bhow pricey\b/;
const ADD_IT=/^\s*(?:yes|yeah|yep|yup|go on|ok(?:ay)?|sure|go for it|do it|let'?s do it|add (?:it|that|them|those)(?: on| to (?:it|the car))?|fit (?:it|that|them|those)|i'?ll (?:take|have) (?:it|that|them))\b[\s!.,]*(?:then|please|pls|thanks)?[\s!.]*$/;
/* Plain questions ("what is a remap", "how fast is it now", "is it road legal") get an answer, nothing is fitted.
   "add it" straight after a "what is" question fits that part (same as a price question). */
const SPEED_Q=/\bhow (?:fast|quick)\b|\bhow (?:much|many) (?:power|bhp|hp|horse ?power|torque)\b|\bwhat(?:'s| is|s) (?:the |its |my )?(?:power|bhp|0-62|0 to 62|top speed)\b|\bwhat (?:bhp|hp|horse ?power|power)\b(?! (?:upgrade|mods?|parts?|kit))|^\s*(?:bhp|hp|horse ?power|power)\s*\?/;
/* "what bhp is it", "what power does it have", "hp?": the same spec answer, nothing fitted (Car #260). */
/* "0-60 time", "what is 0-62", "whats the top speed", "vmax": a speed question even without "how" or "?" (Car #110). */
const SPEED_TOPIC=/(?:^|\s)0 ?(?:-|to) ?6[02](?:mph)?\b|\bzero to (?:sixty|60|62)\b|\btop ?speed\b|\bv ?max\b/;
/* "is it fast", "is my car quick", "is the golf slow": a speed question, nothing is fitted (Car #128). */
const SPEED_IS=/^\s*(?:is|isn'?t|is not) (?:it|she|this|my car|the car|this car|my \w+|the \w+)(?: \w+)? (?:fast|quick|slow|rapid|nippy|powerful)\b/;
const SPEED_WANT=/\b(?:make|add|fit|give|increase|more|raise|improve|boost|faster|quicker|better|higher|remove|delimit|derestrict|unlimit)\b/;
// Car #244: UK window tint law, said when someone asks how dark they can go, or asks for tint "but legal".
const TINT_LAW="UK law: the windscreen must let through at least 75% of light and the front side windows at least 70%, so front tint is basically not allowed (most cars' glass is already close to that). The rear side windows and back screen can be any darkness. Police can test front tint at the roadside with a light meter: too dark means a fine, and they can order it removed (a prohibition notice) before you drive again.";
const TINT_HOW=/\bhow dark\b[^?]*\b(?:tint|windows?|glass)\b|\b(?:tint|windows?|glass)\b[^?]*\bhow dark\b|\b(?:what|whats|what's|which)\b[^?]*\b(?:darkest|legal)\b[^?]*\btint\b|\btint(?:ing)? (?:law|laws|rules?|limits?)\b/;
const LEGAL_Q=/\b(?:road ?legal|legal|illegal|mot|insurance|insurer|insure)\b/;
const ASKING=/\?|^\s*(?:is|are|will|would|does|do|can|could|should|am|what|how|whats|what's)\b/;
const INFO_Q=/^\s*(?:what(?:'s| is| are| does| do)|whats|how (?:does|do)|tell me about|explain)\b/;
/* Advice questions ("should i get a remap", "is a stage 2 remap worth it", "would coilovers suit it", "does a remap void warranty")
   get the same what-it-is answer as INFO_Q; nothing is fitted until the user says "add it". */
const ADVICE_Q=/^\s*(?:should i|shall i|is\b.*\bworth|are .*\bworth|(?:would|will|could)\b.*\b(?:suit|look good|ruin|affect|void|hurt|wreck|be worth)|do(?:es)?\b.*\b(?:ruin|affect|void|suit|hurt|wreck)|(?:what|which)\b.*\bsuits?|(?:what|which)\b(?:(?!\bcolou?rs?\b).)*\b(?:should|shall) i (?:get|buy|fit|go for))\b/;
const WARRANTY_Q=/\bwarrant(?:y|ee)\b/;
const WARRANTY_NOTE="Warranty: if your car is still under the maker's warranty, a remap or suspension change can let the dealer refuse claims on related parts (engine, gearbox, suspension). Looks-only parts like wraps, wheels or tint usually don't affect it. Ask your dealer before you buy.";
function questionReply(low){
  const none={switchCar:null,reset:false,apply:[],remove:[],notes:{}};
  const car=CARS.find(x=>x.id===state.car), mods=state.mods||{}, n=partCount(mods);
  if(SPEED_IS.test(low)||(SPEED_Q.test(low)||SPEED_TOPIC.test(low))&&(ASKING.test(low)||(SPEED_TOPIC.test(low)&&!SPEED_WANT.test(low)))){
    const x=perf(car,mods), b=perf(car,{});
    const top=car.topSpeed?` Top speed is ${car.topSpeed} mph${car.limited?", limited":""}${car.limited&&x.hp!==b.hp?" (a remap keeps the limiter)":!car.limited&&x.hp>b.hp?" as standard; more power adds a little":""}.`:"";
    const r=n&&x.hp!==b.hp?`Your ${car.model} now makes about ${x.hp} bhp and ${x.nm} Nm (standard is ${b.hp} bhp), with 0-62 mph in about ${x.t62}s (standard ${b.t62}s).`
      :`Your ${car.model} makes ${x.hp} bhp and ${x.nm} Nm, with 0-62 mph in ${x.t62}s${n?". Your parts so far don't add power":" as standard"}.`;
    return {reply:r+top+` The Studio's numbers panel shows the full list.${x.hp===b.hp?' Say "add a remap" for more power.':""}`,...none};
  }
  if(TINT_HOW.test(low)) return {reply:TINT_LAW+(mods.tint?` Your build has ${mods.tint.vlt}% tint on the rear windows only, which is fine.`:' Say "dark windows" to tint the rear windows.'),guide:"tint",...none};
  if(LEGAL_Q.test(low)&&ASKING.test(low)){
    // "Is underglow legal?" / "are smoked lights legal": answer for the part named, not the general build.
    const asked=low.replace(/[?!.,]/g," ").replace(/\b(?:is|are|will|would|does|do|can|could|should|am|what|whats|what's|how|about|it|its|a|an|the|my|this|that|these|those|road|legal|illegal|mot|insurance|insurer|insure|affect|pass|fail|uk|in|on|car|cars|get|getting|have|having|fit|fitting|fitted|to|be|of|with|for|me|i|still|and|they|them|really|actually|allowed|please|pls)\b/g," ").replace(/\s+/g," ").trim();
    const RULE={
      underglow:"Underglow is legal to fit, but on the road it mustn't show red to the front, white to the back, or any blue or flashing light; the safe way is to only switch it on when parked.",
      lightbar:"A light bar is legal to fit, but it must stay off on public roads (it's for off-road use).",
      plates:"3D and 4D raised plates are legal if they're made to the British Standard (BS AU 145e) with the standard font and spacing; tinted, ghost or re-spaced plates aren't.",
      spoiler:"A spoiler or wing is legal if it's fixed firmly and has no sharp edges sticking out past the car.",
      lights:"Smoked lights are only legal if they're still bright enough and the right colour (white front, red rear, orange indicators); dark smoked tail lights often fail the MOT.",
      tint:"Front side windows must let through at least 70% of light, and the windscreen 75%, so darker front tint is illegal on the road, even if it passes the MOT. Police and DVSA can measure it. Rear windows can be any darkness.",
      exhaust:"A louder exhaust is legal if it keeps its catalytic converter and isn't too loud; a decat or very loud system can fail the MOT's noise and emissions checks.",
      decat:"A decat (taking out the catalytic converter) fails the MOT emissions test and isn't road legal.",
      drop:"Lowered cars are legal, but the tyres mustn't rub and the headlights may need re-aiming.",
      tune:"A remap is legal, but it must be declared to your insurer.",
      wheels:"Bigger wheels are legal if the tyres don't rub or stick out past the arches.",
      body:"Body kits and wide arches are legal if the tyres stay covered and there are no sharp edges.",
      wrap:"A wrap or respray is legal; for a full colour change, tell the DVLA (on your V5C) and your insurer.",
      // Car #114: extra parts named by the user, matched on their words (no part is fitted).
      cage:"A roll cage is legal on the road, but pad any bars your head could hit, and tell your insurer.",
      bullbar:"Only EU-approved, pedestrian-safe bull bars are legal on newer cars; old metal ones aren't.",
      lift:"A lift kit is legal if the tyres stay inside the arches and the lights still line up; tell your insurer.",
      spacers:"Wheel spacers are legal if they're fitted properly and the tyres don't stick out past the arches.",
      camber:"Negative camber is legal, but the uneven tyre wear it causes can fail the MOT.",
      towbar:"A tow bar is legal if it's type-approved for your car; check the towing limit on your V5C.",
      canards:"Canards are legal if they're fixed firmly and have no sharp edges.",
      seats:"Bucket seats and harnesses are legal, but keep working seatbelts for every seat you use.",
      rearseats:"Taking the rear seats out is legal, but tell the DVLA if the number of seats changes, and your insurer."};
    const keys=[];
    const TEXT_RULES=[[/\broll ?cages?\b/,"cage"],[/\bbull ?bars?\b|\bnudge ?bars?\b/,"bullbar"],[/\blift(?:ed)? kits?\b|\blift(?:ed|ing)? (?:it|the car)\b/,"lift"],
      [/\b(?:wheel )?spacers?\b/,"spacers"],[/\bcamber\b/,"camber"],[/\btow ?(?:bars?|hitch|ball)\b/,"towbar"],[/\bcanards?\b|\bdive ?planes?\b/,"canards"],
      [/\bbucket seats?\b|\bharness(?:es)?\b|\bracing seats?\b/,"seats"],[/\b(?:remov\w*|delet\w*|tak\w* out|no)\b.*\brear seats?\b|\brear seats? (?:out|delete|removed?)\b/,"rearseats"],
      [/\bwraps?\b|\bwrapp(?:ed|ing)\b/,"wrap"]];
    let rest=asked;
    if(/\bde-?cat(?:ted)?\b|\bcat(?:alytic converter)? delete\b|\bstraight ?pipes?d?\b/.test(low)){keys.push("decat"); rest=rest.replace(/\bstraight ?pipes?d?\b/g," ");}
    for(const [re,k] of TEXT_RULES) if(re.test(low)){keys.push(k); rest=rest.replace(new RegExp(re.source,"g")," ");}
    rest=rest.replace(/\s+/g," ").trim();
    if(!keys.includes("decat")&&rest){
      const p=planParts(rest);
      for(const a of p.apply||[]){
        if(a.id==="custom"){for(const i of a.params.items||[]){const k=i.name==="LED underglow"?"underglow":i.name==="LED light bar"?"lightbar":i.name==="Styled number plates"?"plates":null; if(k) keys.push(k);}}
        else{const k=a.id==="widebody"||a.id==="bodykit"?"body":a.id; if(RULE[k]) keys.push(k);}
      }
    }
    // Which Journal guide explains this rule in full (Journal ids in js/data/content.js); anything else -> the MOT guide.
    const GUIDE={tint:"tint",underglow:"underglow",wheels:"wheels",spacers:"wheels",wrap:"wrap",tune:"insurance",exhaust:"exhaust",decat:"exhaust"};
    if(keys.length) return {reply:[...new Set(keys)].map(k=>RULE[k]).join(" ")+" Tell your insurer about every mod, or a claim can be refused.",guide:GUIDE[keys[0]]||"mot",...none};
    const tips=["Tell your insurer about every mod, or a claim can be refused."];
    if(mods.tint) tips.push("Front side windows must let through at least 70% of light, and the windscreen 75%, so darker front tint is illegal on the road, even if it passes the MOT. Police and DVSA can measure it.");
    if(mods.exhaust||/exhaust|loud/.test(low)) tips.push("A loud or decat exhaust can fail the MOT's noise and emissions checks.");
    if(mods.drop) tips.push("Lowered cars are legal, but the tyres mustn't rub and the headlights may need re-aiming.");
    if(mods.tune) tips.push("A remap is legal, but it must be declared to your insurer.");
    if(n&&!mods.tint) tips.push("Nothing else on this build is illegal on its own if it's fitted well.");
    return {reply:(n?"For your build: ":`As standard your ${car.model} is fully road legal. If you add parts: `)+tips.join(" "),guide:/\binsur/.test(low)?"insurance":/\btint/.test(low)?"tint":/\bexhaust|\bloud|\bde-?cat/.test(low)?"exhaust":"mot",...none};
  }
  const warranty=WARRANTY_Q.test(low)&&ASKING.test(low), advice=ADVICE_Q.test(low)||warranty;
  if(!INFO_Q.test(low)&&!advice) return null;
  const warn=warranty?" "+WARRANTY_NOTE:"", warnOnly=warranty?{reply:WARRANTY_NOTE,...none}:null;
  let part=low.replace(/[?]/g," ").replace(/\b(?:what|whats|what's|how|tell|me|about|explain|is|are|does|do|mean|means|meaning|a|an|the|it|they|them|that|this|on|my|car|for|to|work|works|good|actually|exactly|please|pls)\b/g," ");
  if(advice) part=part.replace(/\b(?:should|shall|would|will|could|i|we|get|getting|buy|add|fit|have|go|worth|really|suit|suits|look|looks|ruin|ruins|affect|affects|void|voids|hurt|hurts|wreck|wrecks|warranty|warrantee|ride|handling|which|best|mods?|modding|modifications?|any|of|be|with|its|or|not)\b/g," ");
  part=part.replace(/\s+/g," ").trim();
  if(!part) return warnOnly;
  const p=planParts(part), a=(p.apply||[]).find(x=>x.id!=="custom");
  if(!a) return extraReply(p,part,mods,car)||warnOnly;
  const q=sanitize(a.id,a.params,car), info=modInfo(a.id,q,car);
  if(!info||!info.what) return warnOnly;
  const on=JSON.stringify(mods[a.id])===JSON.stringify(q);
  if(!on) priceAsked=part;
  return {reply:(`${modLabel(a.id,q)}: ${info.what} ${info.effect||""} About £${Math.round(modPrice(a.id,q,car)+(a.id==="wheels"&&q.finish==="chrome"?EXTRA_PARTS.find(e=>e.name==="Chrome wheel finish").price:0)).toLocaleString("en-GB")} fitted on the ${car.model}.${on?" It's already on your car.":' Say "add it" to try it.'}`+warn).replace(/\s+/g," "),priceQuestion:true,...none};
}
/* Extra parts asked about ("is underglow worth it", "should i get bucket seats", "what is a roll cage"): explain and price them,
   fit nothing until "add it" (Car #126). Uses the Price list wording (EXTRA_SAY in sections.js) when it's loaded. */
function extraReply(p,part,mods,car){
  const c=(p.apply||[]).find(x=>x.id==="custom"), items=((c&&c.params&&c.params.items)||[]).filter(i=>i.price);
  if(!items.length) return null;
  const have=(mods.custom&&mods.custom.items)||[], say=typeof EXTRA_SAY!=="undefined"?EXTRA_SAY:{};
  const off=items.filter(i=>!have.some(x=>x.name===i.name));
  const list=items.map(i=>{const d=String(say[i.name]||i.text||"").replace(/,? visible through the windows/,"").trim(), on=!off.includes(i);
    return `${i.name}: ${d?d[0].toUpperCase()+d.slice(1)+". ":""}About £${Math.round(i.price).toLocaleString("en-GB")} fitted.${on?" It's already on your car.":""}`;}).join(" ");
  const law=items.some(i=>i.name==="LED underglow")?" UK law: on the road it mustn't show red to the front, white to the back, or any blue or flashing light; the safe way is to only switch it on when parked.":"";
  if(off.length) priceAsked=part;
  return {reply:(list+law+(off.length?` Say "add it" to fit ${off.length>1?"them":"it"}.`:"")).replace(/\s+/g," "),priceQuestion:true,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
}
/* "What mods add value", "will mods affect resale value", "keep its value": a plain answer, nothing fitted (Car #128).
   "good value" / "value for money" are price questions, not this. */
const VALUE_Q=/\bresale\b|\b(?:add|adds|keep|keeps|hold|holds|affect|affects|lower|lowers|ruin|ruins|hurt|hurts|increase|increases|boost|raise|lose|loses|kill|kills)\b.*\bvalue\b/;
const VALUE_NOT=/\b(?:good|best|great|better|cheap) value\b|\bvalue for money\b/;
const VALUE_REPLY="Most mods don't add value: when you sell, dealers and buyers usually pay less for a modified car, and some won't buy one at all. To keep its value, keep the original parts so you can put them back, and pick parts that come off cleanly, like a wrap, wheels or window tint. A remap or body changes are the hardest to sell on. Either way, tell your insurer about every mod.";
/* "What's it worth", "how much is my golf worth": the car's price, then the value answer, nothing fitted (Car #297).
   "is a remap worth it" and "what's it worth adding" are not this. */
const WORTH_Q=/\b(?:what(?:['’]?s| is| would| will)|how much(?:['’]?s| is| would| will))\s+(?:it|she|(?:my|the|this)\s+(?:car|build|golf(?: gti)?|gti|fiesta(?: st)?|bmw|440i))\s+(?:be\s+)?worth(?:\s+(?:now|today|roughly|about|then|with (?:the|these|all the|my) (?:mods|parts)|please|pls|mate))*\s*[?.!]*\s*$/;
function worthReply(low){
  const named=(low.match(/\b(?:golf|gti|fiesta|bmw|440i)\b/)||[])[0], id={golf:"golf",gti:"golf",fiesta:"fiesta",bmw:"bmw440i","440i":"bmw440i"}[named]||state.car;
  const car=CARS.find(x=>x.id===id), price="£"+Math.round(car.price).toLocaleString("en-GB");
  return {reply:`${car.used?`A used ${car.model} costs from about ${price}`:`A new ${car.model} costs from about ${price}, and a used one is usually worth less`}. Yours depends on its age, mileage, condition and service history, so check what similar ones are for sale at on Autotrader. ${VALUE_REPLY}`,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
}
/* "softer suspension", "make it comfier", "smoother ride": take a drop off instead of fitting coilovers (Car #133).
   "better mpg", "more economical": a plain answer, nothing fitted. */
const COMFORT_Q=/\b(?:soft(?:er)?|comf(?:ier|y)|(?:more )?comfortable|smoother|plush(?:er)?|less (?:harsh|firm|stiff|bumpy|crashy))(?: \w+)? (?:ride|suspension|setup|springs|dampers|shocks)\b|\bmake (?:it|the car|my car|her) (?:softer|comfier|comfy|more comfortable|smoother|plusher|less (?:harsh|firm|stiff|bumpy))\b|\b(?:quieter|smoother|better|nicer|comfier|softer|plusher) ride\b|\bride (?:comfort|quality)\b|\b(?:too|very|really|so) (?:harsh|stiff|firm|bumpy|crashy)\b/;
const MPG_Q=/\bmpg\b|\bmiles (?:per|to the|a|to a) gallon\b|\b(?:fuel |petrol )?econom(?:y|ical)\b|\bfuel (?:efficien\w*|saving)\b|\b(?:use|uses|using|burn|burns) less (?:fuel|petrol|diesel)\b|\bsave (?:on )?(?:fuel|petrol)\b/;
/* "What tyres does it have", "what size tyres", "tyre size?": the size for the wheels on the car now, nothing fitted (Car #285).
   "add track tyres", "stretched tyres", "low profile tyres" and "what tyres should I get" are not this. */
const TYRE_Q=/\b(?:what|which|whats|what['’]s)\s+(?:size\s+(?:of\s+)?)?(?:tyres?|tires?)(?:\s+size)?\b(?!\s+(?:should|would|do you|are best|is best|to get|to buy|for|brands?|pressures?|psi|tread))|\b(?:what|which)\s+(?:size|sizes)\s+(?:(?:are|is)\s+)?(?:the\s+|its\s+|my\s+)?(?:tyres?|tires?)\b(?!\s+(?:for|on|with))|^\s*(?:the\s+|its\s+|my\s+)?(?:tyres?|tires?)\s+sizes?\s*(?:\?|$|please|pls)|\bhow (?:big|wide|tall) are (?:the|its|my) (?:tyres?|tires?)\b/;
/* "What brakes does it have", "what wheels are on it", "does it have a spoiler": say what's on the car now, fit nothing (Car #353).
   "give it big brakes", "add a spoiler" and "what wheels should I get" are not this. */
const PART_W="(?:big |bigger |upgraded |aftermarket |performance |sports? )?(?:brakes?|brake kit|calipers?|callipers?|rims?|wheels?|alloys?|exhausts?|suspension|coilovers?|lowering springs|springs|spoilers?|wings?)";
const PART_WHO="(?:it|she|the car|my car|this car|the golf|my golf|the fiesta|my fiesta|the bmw|my bmw)";
const PART_HOLD=`(?:does ${PART_WHO} (?:have|come with|run|use)|has ${PART_WHO} got|do i have|have i got|(?:is|are) (?:on|fitted(?: to| on)?) (?:it|her|there|${PART_WHO}|this|mine)|(?:is|are) (?:it|she) (?:on|running|using)|(?:is|are) fitted)`;
const PART_Q=new RegExp(String.raw`\b(?:what|which|whats|what['’]s)\s+(?:kind of |sort of |type of |size )?(${PART_W})\s+${PART_HOLD}\b|\b(?:does ${PART_WHO} (?:have|come with)|has ${PART_WHO} got|do i have|have i got|is there|are there)\s+(?:a |an |any |some )?(${PART_W})(?:\s+(?:on (?:it|there|the car|my car)|fitted|already|yet|then))*\s*[?.!]*\s*$`);
function partQReply(low){
  const m=low.match(PART_Q), w=(m[1]||m[2]).trim(), car=CARS.find(x=>x.id===state.car), mods=state.mods||{};
  const id=/brake|cal/.test(w)?"brakes":/rim|wheel|alloy/.test(w)?"wheels":/exhaust/.test(w)?"exhaust":/susp|coil|spring/.test(w)?"drop":"spoiler";
  const std={brakes:"the standard brakes, no big brake kit",wheels:`its standard ${car.wheel}″ wheels`,exhaust:"the standard exhaust, no aftermarket one",drop:"the standard suspension, not lowered",spoiler:"no aftermarket spoiler, just the standard bodywork"}[id];
  const tryIt={brakes:"big brakes",wheels:`${Math.min(car.wheel+2,21)} inch wheels`,exhaust:"valved exhaust",drop:"coilovers",spoiler:"lip spoiler"}[id];
  const on=mods[id], r=on?`Your ${car.model} has ${modLabel(id,on).replace(/^./,c=>c.toLowerCase())}. It's already on, so nothing has been changed.`
    :`Your ${car.model} has ${std}. Nothing has been changed. Say "${tryIt}" to see it on the car.`;
  return {reply:r,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
}
/* "is it remapped", "has it been lowered", "are the windows tinted": a plain yes or no from the build, fit nothing (Car #359).
   "remap it", "lower it" and "tune it" still fit the part. */
const STATE_Q=new RegExp(String.raw`^\s*(?:so |and |ok )?(?:(?:is|has) ${PART_WHO}(?: (?:been|already|already been|ever been))?|are (?:the |its |my )?windows(?: been)?) (remapped|tuned|tune|chipped|mapped|lowered|slammed|dropped|wrapped|tinted)(?: (?:yet|already|at all|then|or not))*\s*[?.!]*\s*$`);
/* "does it have a remap", "has it got tints", "is it on coilovers", "is it remapped or not": the same yes or no, never fit or downgrade (Car #361).
   It runs before PART_Q, so "does it have coilovers" gets this ride-height answer too. */
const STATE_Q2=new RegExp(String.raw`^\s*(?:so |and |ok )?(?:does ${PART_WHO} have|has ${PART_WHO} (?:got|had)|is ${PART_WHO} (?:on|running)|do i have|have i got) (?:a |an |any |some )?(remap|tune|map|tints?|tinted windows|window tints?|coilovers|lowering springs|springs|wrap)(?: (?:on it|fitted|already|yet|then|or not))*\s*[?.!]*\s*$`);
function stateQReply(low){
  const w=(low.match(STATE_Q)||low.match(STATE_Q2))[1], car=CARS.find(x=>x.id===state.car), mods=state.mods||{};
  const id=/map|tun|chip/.test(w)?"tune":/low|slam|drop|coil|spring/.test(w)?"drop":/wrap/.test(w)?"wrap":"tint";
  const no={tune:`No, it's on the standard ${car.hp} bhp map. Say "stage 1 remap" to fit one.`,drop:`No, it's at the standard ride height. Say "coilovers" to lower it.`,
    wrap:`No, it isn't wrapped. Say "satin black wrap" to try one.`,tint:`No, the windows aren't tinted. Say "window tint" to try it.`}[id];
  const on=mods[id];
  return {reply:on?`Yes, your ${car.model} has ${id==="tune"?"a ":""}${modLabel(id,on).replace(/^./,c=>c.toLowerCase())}. It's already on, so nothing has been changed.`:no+" Nothing has been changed.",switchCar:null,reset:false,apply:[],remove:[],notes:{}};
}
/* "has it got a body kit", "does it have underglow", "is it debadged": the same answer from the build, fit nothing (Car #362).
   "add underglow" and "debadge it" still fit the part. */
const EXTRA_Q=new RegExp(String.raw`^\s*(?:so |and |ok )?(?:(?:does ${PART_WHO} have|has ${PART_WHO} (?:got|had)|do i have|have i got|is there|are there) (?:a |an |any |some )?(body ?kit|aero(?: kit)?|under ?glow|neons?|chrome delete|black(?:ed out)? badges)|(?:is|has) ${PART_WHO}(?: been)? (de-?badged|chrome[- ]deleted))(?: (?:on it|fitted|already|yet|then|or not))*\s*[?.!]*\s*$`);
function extraQReply(low){
  const m=low.match(EXTRA_Q), w=m[1]||m[2], mods=state.mods||{}, car=CARS.find(x=>x.id===state.car);
  const [name,no,tryIt]=/glow|neon/.test(w)?["LED underglow","no underglow","underglow"]:/badge|chrome/.test(w)?["Chrome delete and black badges","its standard badges and trim","debadge it"]:[null,"no aero kit, just the standard bumpers and skirts","body kit"];
  const on=name?((mods.custom||{}).items||[]).some(i=>i.name===name):!!mods.bodykit;
  const r=on?`Yes, your ${car.model} has ${name?name.replace(/^C/,"c"):"an aero kit"}. It's already on, so nothing has been changed.`
    :`No, your ${car.model} has ${no}. Nothing has been changed. Say "${tryIt}" to try it.`;
  return {reply:r,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
}
/* "What tyres should I get", "best tyres": plain advice, nothing fitted (Website #94). */
const TYRE_PICK_Q=/^\s*(?:what|which)\b(?!.*\b(?:pressures?|psi|size|colou?r)\b).*\b(?:tyres?|tires?)\b.*\b(?:should|shall|would you|are best|is best|to get|to buy)\b|^\s*(?:what (?:are|is) (?:the )?)?best (?:tyres?|tires?)\b/;
function tyrePickReply(){
  const car=CARS.find(x=>x.id===state.car), t=tyreFor(car,((state.mods||{}).wheels||{}).size||car.wheel);
  const size=Array.isArray(t)?`${t[0]} front and ${t[1]} rear`:t;
  return {reply:`For most road driving, get a well-reviewed performance summer tyre such as the Michelin Pilot Sport 4, Continental PremiumContact or Goodyear Eagle F1, or an all-season tyre if you drive through cold, wet winters. Your size is ${size}, about £600 for four fitted. Good tyres do more for grip and braking than most mods. Say "performance tyres" to add them to the build.`,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
}
function tyreReply(){
  const car=CARS.find(x=>x.id===state.car), w=(state.mods||{}).wheels, size=w&&w.size?w.size:car.wheel;
  const say=t=>Array.isArray(t)?`${t[0]} front and ${t[1]} rear`:t, now=tyreFor(car,size), std=tyreFor(car,car.wheel);
  const r=size!==car.wheel?`On your ${size}″ wheels the ${car.model} runs ${say(now)} tyres. The standard ${car.wheel}″ wheels use ${say(std)}.`
    :`On its standard ${size}″ wheels the ${car.model} runs ${say(now)} tyres.`;
  return {reply:r+` Bigger wheels need lower, thinner tyres, so the size changes if you change the wheels. Nothing has been changed.`,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
}
/* "What engine does it have", "is it manual or auto", "what gearbox is it": say the engine, power and gearbox, fit nothing (Car #354).
   "what engine should I get", "engine swap" and "what engine mods" are not this. Weight is Car #226. */
const ENGINE_WHO="(?:it|she|the car|my car|this car|the golf|my golf|the fiesta|my fiesta|the bmw|my bmw)";
const ENGINE_Q=new RegExp(String.raw`\b(?:what|which|whats|what['’]s)\s+(?:is\s+)?(?:the\s+|its\s+|my\s+)?(?:kind of |sort of |type of |size )?(?:engine|motor|gearbox|transmission)\b(?!\s+(?:should|would|do you|is best|to get|to buy|for|mods?|upgrades?|swaps?|parts?|tunes?|bay|oil|lights?|noise|sounds?|covers?)\b)|\b(?:is|does) ${ENGINE_WHO} (?:a |an |have a |come with a |come in )?(?:manual|auto|automatic|dsg|paddle shift)\b|\bmanual or auto(?:matic)?\b|\bauto(?:matic)? or manual\b|\bhow big is (?:the|its|my) engine\b|\bhow many (?:gears|cylinders)\b`);
function engineReply(){
  const car=CARS.find(x=>x.id===state.car), mods=state.mods||{}, x=perf(car,mods), b=perf(car,{});
  const power=x.hp!==b.hp?`about ${x.hp} bhp with your parts (${b.hp} bhp as standard)`:`${b.hp} bhp and ${b.nm} Nm`;
  const box=car.gears?`${car.gears}-speed ${car.box==="dsg"?"DSG automatic (a dual-clutch auto with paddles)":car.box==="auto"?"automatic":"manual"}`:"";
  const drive={FWD:"the front wheels",RWD:"the rear wheels",AWD:"all four wheels"}[car.drive];
  return {reply:`Your ${car.model} has a ${car.engine}${/petrol|diesel/.test(car.engine)?"":" petrol"} engine making ${power}.`+(box?` The gearbox is ${/^8/.test(box)?"an":"a"} ${box}`+(drive?`, driving ${drive}.`:"."):"")
    +` Mods here don't change the engine or gearbox. Nothing has been changed.${x.hp===b.hp?' Say "add a remap" for more power.':""}`,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
}
function comfortReply(low){
  const car=CARS.find(x=>x.id===state.car), mods=state.mods||{}, d=mods.drop, w=mods.wheels;
  const none={switchCar:null,reset:false,apply:[],remove:[],notes:{}};
  if(MPG_Q.test(low)&&!COMFORT_Q.test(low)){
    const worse=[w&&w.size>car.wheel?"bigger wheels":"",d?"the drop":"",mods.widebody?"the wide arches":"",mods.spoiler?"the spoiler":""].filter(Boolean);
    /* "what mpg does it get", "fuel economy?": the figure first, then the tips (Car #356). "better mpg" gets just the tips. */
    const ask=car.mpg&&!/\b(?:better|more|improv\w*|increas\w*|boost|sav\w*|less|worse|affect\w*|make|remap)\b/.test(low);
    return {reply:(ask?`A standard ${car.model} does about ${car.mpg} mpg combined (an approximate official figure; expect less in town or when driven hard). `:"")
      +`For better mpg, the standard car is hard to beat: keep the ${car.wheel}″ wheels, check the tyre pressures every month, take off roof racks you're not using and drive smoothly.`
      +(car.turbo?` A remap can help a little on a turbo car like the ${car.model}, but most people use the extra power, so it rarely saves fuel.`:` The ${car.model} has no turbo, so a remap won't help much here.`)
      +(worse.length?` On your build, ${worse.join(", ").replace(/, ([^,]*)$/," and $1")} use a bit more fuel.`:"")+" Nothing has been changed.",...none};
  }
  const r=[];
  if(d&&!d.air) r.push(`I've taken the ${d.springs?"lowering springs":"coilovers"} off, so it's back on the standard suspension, the comfiest setup for the road.`);
  else if(d&&d.air) r.push("Air ride can be raised up for a softer ride, so I've left it on.");
  else r.push(`The standard suspension is already the comfiest setup for the ${car.model}, so I haven't fitted anything.`);
  r.push(`Lowering and bigger wheels make the ride firmer${w&&w.size>car.wheel?` (your ${w.size}″ wheels have thinner tyres; the standard ${car.wheel}″ are softer)`:""}.`);
  if(car.id==="golf") r.push("Adaptive dampers (DCC) are a factory option on the Golf GTI that let you pick a Comfort mode.");
  return {reply:r.join(" "),...none,remove:d&&!d.air?["drop"]:[]};
}
/* "change the colour", "new colour", "what colours can i have" with no colour named: list some choices, fit nothing (Car #143).
   Colour on another part ("colour of the wheels", "stitching colour") is left to the normal rules. */
const COLOUR_ASK=/\bcolou?rs?\b|\brespray\b|\bpaint ?job\b/;
const COLOUR_ASK_NOT=/\b(?:badges?|emblems?|wheels?|rims?|alloys?|calipers?|callipers?|seats?|stitching|interior|lights?|underglow|glow|tint|windows?|stripes?|roof|mirrors?|bonnet|belts?|grilles?|kidneys?|wrap|matte|satin|gloss|chrome|carbon)\b|custom-[0-9a-f]{6}/;
function colourAskReply(low){
  if(!COLOUR_ASK.test(low)||COLOUR_ASK_NOT.test(low)||PRICE_Q.test(low)) return null;
  if(low.search(OLD_BACK_RE)>=0) return null; // "put the old colour back" takes the wrap off (Car #240)
  if(COLOURS.some(c=>new RegExp("\\b"+c[0]+"\\b").test(low))) return null;
  const car=CARS.find(x=>x.id===state.car), w=(state.mods||{}).wrap;
  const now=w&&w.colour?`It's ${(w.finish?w.finish+" ":"")+colourName(w.colour).toLowerCase()} now (${w.paint?"a respray":"a wrap"}).`:`It's in the factory ${car.colourName||colourName(car.colour)} now.`;
  return {reply:`${now} Popular UK choices: Nardo grey, white, black, red, blue, British racing green, midnight purple or baby blue, and real factory colours like Kings Red or Estoril Blue work too. Say "paint it nardo grey" for a respray or "wrap it satin black" for a wrap (cheaper, and it peels off). You can also pick one on the Options panel under Paint and wrap. Nothing has been changed.`,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
}
/* "all wheel drive", "awd", "4wd", "rear wheel drive": the car's real drive, nothing fitted (Car #144).
   The wheels rule reads any "wheel", so this has to come first. */
const DRIVE_Q=/\b(?:all|four|4|front|rear|two|2)[- ]?wheel[- ]?drive\b|\bwheel[- ]drive\b|\b(?:awd|4wd|4x4|fwd|rwd|2wd|4motion|xdrive|quattro)\b/;
function driveReply(){
  const car=CARS.find(x=>x.id===state.car);
  const say={FWD:"front-wheel drive",RWD:"rear-wheel drive",AWD:"all-wheel drive"}[car.drive]||"front-wheel drive";
  const r=[`The ${car.model} is ${say}.`];
  if(car.id==="golf") r.push("The all-wheel drive Golf is the Golf R (4Motion), a different car from the factory.");
  r.push("Changing which wheels are driven isn't a bolt-on mod: it means a new gearbox, driveshafts, rear axle and floor, so it's cheaper to buy a car that already has it.");
  if(car.drive==="FWD") r.push(`For more grip out of corners, ${car.id==="golf"?'a limited slip diff helps (say "add an lsd")':"good tyres help most"}, and coilovers or anti-roll bars make it sharper.`);
  r.push("Nothing has been changed.");
  return {reply:r.join(" "),switchCar:null,reset:false,apply:[],remove:[],notes:{}};
}
/* "make it handle better", "more grip", "corner better": fit coilovers and anti-roll bars and say why (Car #129).
   Only when the normal rules find no part, so "lower it for better handling" works as before; questions are left to the advice rules. */
const HANDLE_Q=/\bhandl(?:e|es|ing)\b.*\b(?:better|sharper|nicer|well|properly)\b|\b(?:better|sharper|improved?|improve|more|tighter) handling\b|\bimprove (?:the |its |my )?handling\b|\b(?:more|better|extra) (?:grip|traction)\b|\bgrip(?:s|py)? better\b|\bcorner(?:s|ing)? (?:better|faster|flatter|harder|sharper|quicker)\b|\b(?:faster|better|quicker) (?:in|through|round|around) (?:the )?(?:corners|bends)\b|\bless (?:body )?roll\b|\bgo ?-?kart\b/;
function handlingReply(text,low){
  if(!HANDLE_Q.test(low)||PRICE_Q.test(low)||ADVICE_Q.test(low)||INFO_Q.test(low)) return null;
  if((planParts(text).apply||[]).length) return null;
  const car=CARS.find(x=>x.id===state.car), mods=state.mods||{}, d=mods.drop;
  const arb=((mods.custom&&mods.custom.items)||[]).some(i=>i.name==="Uprated anti-roll bars");
  const p=planParts(d?"add anti roll bars":"coilovers and add anti roll bars");
  if(arb) p.apply=(p.apply||[]).filter(a=>a.id!=="custom");
  const fit=[d?"":"coilovers (−30mm)",arb?"":"uprated anti-roll bars"].filter(Boolean);
  const r=[fit.length?`For sharper handling I've fitted ${fit.join(" and ")}: less body roll and quicker steering.`:"Your build already has the handling parts I'd pick first."];
  if(d&&fit.length) r.push(`I've kept your ${d.air?"air ride":d.springs?"lowering springs":"coilovers"} as they are.`);
  r.push("Good tyres matter most: a set of performance tyres is the biggest grip upgrade on any car.");
  r.push(car.id==="golf"?'Next step on the Golf: a limited slip diff for grip out of corners (say "add an lsd").':'A strut brace and a wheel alignment are good next steps (say "add a strut brace").');
  return {...p,reply:r.join(" ")};
}
/* Practical "can i get it on finance", "can i fit it myself", "where can i get it done", "how long does it take to fit",
   "is it diy": a plain answer, nothing fitted (Car #149). Before, "it on finance" / "it myself" became blank custom parts. */
const PRACTICAL_FIN=/\bfinance\b|\bpay (?:monthly|in instal?ments)\b|\bmonthly payments?\b|\bklarna\b|\bpaypal credit\b|\bspread the cost\b/;
const PRACTICAL_CHEAP=/\b(?:get|do|make|have) (?:it|this|that|them|my mods|the mods|the parts) (?:done |fitted )?cheaper\b|\bcheaper way\b|\bsave (?:some )?money on (?:it|this|mods|parts|my build)\b/;
const PRACTICAL_DELIVER=/\b(?:get|have) (?:it|this|that|them|the parts?) (?:delivered|posted|shipped)\b|\b(?:do|can) you (?:deliver|ship|post)\b|\bdelivery\b/;
const PRACTICAL_DIY=/\bmyself\b|\bdiy\b|\bat home\b|\bself[- ]fit\b|\bon my (?:own|drive)\b/;
const PRACTICAL_WHERE=/\bwhere (?:can|do|should|would|could) (?:i|you|we) (?:get|have|take)\b.*\b(?:done|fitted|installed|sorted|it|them)\b|\bwho (?:can|could|should|would) (?:fit|install|do)\b|\bfind a (?:garage|fitter|specialist|tuner)\b/;
const PRACTICAL_TIME=/\bhow long\b(?!.*(?:\b0-?6[02]\b|\b6[02] ?mph\b|\b0 to 6[02]\b))|\b(?:do|done|fit|fitted) (?:it|this|that|them|everything|the lot)? ?in (?:a|one) (?:day|weekend|morning|afternoon)\b|\bhow (?:quick|quickly|fast) can (?:you|they|i|it) (?:fit|do|be)\b/;
// [words, name, fitting time, who fits it, DIY advice, what to say to try it]
const PRACTICAL_PARTS=[
  [/\bremap|\btune\b|\bstage ?[123]\b|\becu\b/,"A remap","about an hour","a tuner","It isn't DIY: the tuner uses their own software.","add a remap"],
  [/\bwheels?\b|\brims?\b|\balloys?\b|\btyres?\b/,"New wheels and tyres","about an hour","a tyre shop","Leave it to a tyre shop: new tyres need fitting and balancing.","new wheels"],
  [/\btint\b|\bwindows?\b/,"Window tint","2 to 3 hours","a tint shop","Leave it to a tint shop: the film is hard to get on bubble-free.","dark windows"],
  [/\bcoilovers?\b|\bsprings?\b|\bsuspension\b|\blower(?:ed|ing)?\b|\bdrop\b|\bair ride\b/,"Coilovers or lowering springs","about half a day, plus a wheel alignment","a garage","Leave it to a garage: springs are under huge force and it needs an alignment after.","lower it"],
  [/\bexhaust\b|\bcat ?back\b|\bdownpipe\b|\btips?\b/,"A cat-back exhaust","1 to 2 hours","a garage with a ramp","Best at a garage: old bolts are often seized.","louder exhaust"],
  [/\bbrakes?\b|\bcalipers?\b|\bbbk\b/,"Big brakes","about half a day","a garage","Leave it to a garage: brakes are a safety part.","bigger brakes"],
  [/\bwrap\b/,"A full wrap","2 to 4 days","a wrap shop","It's a wrap-shop job; small bits like the roof or mirrors are possible at home with practice.","wrap it satin black"],
  [/\brespray\b|\bpaint\b/,"A respray","1 to 2 weeks","a bodyshop","It isn't DIY: it needs a paint booth.","paint it nardo grey"],
  [/\bspoiler\b|\bwing\b|\blip\b|\bsplitter\b|\bskirts?\b|\bdiffuser\b|\baero\b|\bbody ?kit\b|\bbonnet\b|\bwidebody\b|\barches\b/,"Body and aero parts","a few hours (a widebody takes 1 to 2 weeks)","a bodyshop","Some just bolt on, but most need drilling or paint matching, so a bodyshop is safer.","big spoiler"],
  [/\bintake\b|\binduction\b|\bair filter\b/,"An intake","about an hour","a garage","It's one of the easier DIY jobs with basic tools.","add an intake"],
  [/\bunderglow\b|\bleds?\b|\blights?\b|\bheadlights?\b/,"LED lights","1 to 3 hours","an auto electrician","An auto electrician is safest for the wiring.","underglow"],
  [/\bmirror caps?\b|\bgear knob\b|\bfloor mats?\b|\bbadges?\b|\bdebadge\b|\bseat covers?\b|\btrim\b/,"Small trim parts (mirror caps, mats, badges)","under an hour","home or any garage","They're easy to do yourself.",""]
];
function practicalReply(low){
  const fin=PRACTICAL_FIN.test(low), cheap=PRACTICAL_CHEAP.test(low), del=PRACTICAL_DELIVER.test(low), diy=PRACTICAL_DIY.test(low), where=PRACTICAL_WHERE.test(low), time=PRACTICAL_TIME.test(low);
  if(!(fin||cheap||del||diy||where||time)) return null;
  const car=CARS.find(x=>x.id===state.car), r=[];
  const named=PRACTICAL_PARTS.filter(p=>p[0].test(low));
  if(fin) r.push("Finance depends on who sells or fits the parts: many UK tuners, wheel and tyre shops offer pay-monthly (sometimes 0%), so ask them. Check the interest rate first, and remember a modified car can cost more to insure.");
  if(cheap) r.push("To spend less: get two or three quotes, look at good used parts (wheels especially), use a mobile fitter for tint or wheels, and do small trim bits yourself.");
  if(del) r.push("This site doesn't sell parts; the part cards on the Build page link to UK sellers, and most deliver in a few days. Bigger jobs still need a garage to fit them.");
  if(named.length&&(diy||time)){
    for(const p of named) r.push((time?`Fitting ${p[1][0].toLowerCase()+p[1].slice(1)} takes ${p[2]}, at ${p[3]}.`:p[1]+"?")+(diy?" "+p[4]:""));
  } else {
    if(time) r.push("Rough fitting times: a remap or new wheels about an hour, window tint 2 to 3 hours, coilovers or an exhaust half a day, a wrap 2 to 4 days, a respray 1 to 2 weeks. A typical first build of wheels, a drop and tint can be done in a day or two.");
    if(diy) r.push(`As a beginner, small trim parts (mirror caps, mats, badges) and an intake are fine to do yourself. Leave suspension, brakes, exhausts, tint, wraps and remaps to a garage or specialist: they need special tools, and some are safety parts.`);
  }
  if(where) r.push(`For fitting, an independent ${car.make==="Volkswagen"?"VW":car.make} specialist or performance garage near you is usually best; use a tint or wrap shop for those, and a tuner with a rolling road for a remap. Read reviews and ask to see cars they've done.`);
  r.push("The Price list shows what each part costs fitted. Nothing has been changed.");
  if(named.length===1&&named[0][5]&&(diy||time)) r.push(`Say "${named[0][5]}" to try it on.`);
  return {reply:r.join(" "),switchCar:null,reset:false,apply:[],remove:[],notes:{}};
}
/* "What's on my car", "what have i got", "list my parts", "show my build", "total cost": name the fitted parts, then the total (Car #130). */
/* "what mods does it have", "what have i done to it": list the build too (Car #355). */
const FITTED_Q=/\bwhat(?:'s| is|s| has| have)? (?:been )?(?:modified|modded|changed|different)\b(?: (?:on|about|with) (?:it|her|my car|the car|my build))?(?: (?:from|to|than|compared to|vs) (?:standard|stock|original|factory))?\s*\??\s*$|\bwhat(?:'s| is|s) different (?:from|to|than|compared to|vs) (?:standard|stock|original|factory)\b|\bwhat(?:'s| is|s)? (?:on|fitted (?:to|on)) (?:my|the|this) (?:car|golf|fiesta|bmw|build)\b|\bwhat(?:'s| is|s)? on (?:it|her)(?: now| so far)?\s*\??\s*$|\bwhat (?:have|has) (?:i|it) got\b(?! to\b)|\bwhat (?:mods|parts|upgrades|modifications) (?:have i|do i have|are on|are fitted|has it|is it|does (?:it|she|my car|the car|my build) have)\b|\bwhat (?:did i|have i|i've) (?:fit|fitted|add|added|put on)(?: (?:to|on) (?:it|her|my car|the car|my build))?(?: so far)?\s*\??\s*$|\bwhat(?: have i| has been| did i do| i've|'s been|s been| is been| has been) done(?: to (?:it|her|my car|the car|my build|the build))?(?: so far)?\s*\??\s*$|\bwhat(?:'s| is|s| has| have)? (?:been )?fitted\b|\blist (?:my|the|all (?:of )?(?:my|the)) (?:parts|mods|build)\b|\bshow (?:me )?(?:my|the) (?:build|parts|mods)\b|\btotal (?:cost|price)\b(?! (?:of|for) (?!my\b|the build\b|it\b))|\bwhat(?:'s| is|s) the total\b/;
/* "is it modded", "is it stock", "has it been modified": a plain yes or no, then the build (Car #357). */
const MODDED_Q=/^\s*(?:so |and |ok )?(?:does (?:it|she|my car|the car|this car|my build) (?:have|got) (?:any )?(?:mods|modifications|upgrades)|(?:are|is) there (?:any|anything) (?:mods|modifications|upgrades|modified|changed) (?:on|to) (?:it|her)|any (?:mods|modifications|upgrades) (?:on|to) (?:it|her|the car|my car)|anything (?:modified|modded|changed|different)(?: on (?:it|her))?)\s*\??\s*$|^\s*(?:so |and |ok )?(?:is|has) (?:it|she|my car|the car|this car|my build|(?:my|the|this) (?:golf|fiesta|bmw)) (?:still |already |been |got |had )?(?:modded|modified|stock|standard|original|any (?:mods|modifications|upgrades))\s*\??\s*$/;
/* "how much is insurance", "what insurance group is it", "will mods put my insurance up": the car's UK group and plain tips, nothing fitted (Car #179). */
const INSURE_Q=/\binsur(?:e|ed|ance|er|ers|ing)\b/;
const INSURE_ASK=/\bhow much\b|\bgroups?\b|\bgo(?:es)? up\b|\bputs? (?:\w+ ){0,3}up\b|\bcosts?\b|\bprices?\b|\bpricey\b|\bexpensive\b|\bcheap(?:er|est)?\b|\bdear\b|\bpremiums?\b|\bquotes?\b|\braise\b|\bincrease\b|\bhigher\b|\brise\b/;
function insuranceReply(){
  const car=CARS.find(x=>x.id===state.car), n=partCount(state.mods||{}), g=car.insuranceGroup;
  const band=!g?"":g<=10?" (a low group, one of the cheaper cars to insure, which is why it's a popular first car)":g<=30?" (a middle group)":g<=40?" (a high group, so expect a big quote if you're a young or new driver)":" (a very high group, so expect a big quote if you're a young or new driver)";
  const grp=g?`The ${car.model} is around insurance group ${g} out of 50${band}.`:`Insurance groups run from 1 to 50; check the ${car.model}'s group on a comparison site.`;
  return {reply:`${grp} Every mod must be declared to your insurer, or a claim can be refused. Power (a remap) and wheels or body kits put the price up most; tint and interior parts the least.${n?` Your build has ${n} part${n>1?"s":""}, so list ${n>1?"them all":"it"} when you get a quote.`:""} Get quotes with your mods listed before you buy any parts.`,guide:"insurance",switchCar:null,reset:false,apply:[],remove:[],notes:{}};
}
function buildReply(){
  const money=v=>"£"+Math.round(v).toLocaleString("en-GB");
  const cur=CARS.find(x=>x.id===state.car), bc=buildCost(cur,state.mods), n=partCount(state.mods);
  if(!n) return {reply:`Your ${cur.model} is still standard: about ${money(cur.price)} ${cur.used?"used":"new"}, with no parts added yet. Ask "how much is a remap" (or any part) to see its price.`,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
  const names=Object.keys(state.mods).flatMap(id=>id==="custom"?((state.mods.custom&&state.mods.custom.items)||[]).map(i=>i.name):[modLabel(id,state.mods[id])]).filter(Boolean);
  const shown=names.slice(0,6).join("; ")+(names.length>6?` and ${names.length-6} more`:"");
  return {reply:`On your ${cur.model}: ${shown}. The car is about ${money(cur.price)} ${cur.used?"used":"new"}, plus ${money(bc)} for ${n} part${n>1?"s":""} with fitting, so about ${money(cur.price+bc)} in total. The Price list page shows what each part costs.`,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
}
/* "How do I reset it?", "should I remove the wheels?", "can I go back to standard later?" (Car #328): asking about a removal or
   reset changes nothing and says how to do it. "Can you remove it" and "can I remove it" (no "later") are still requests. */
const ASK_OFF_LEAD=new RegExp(String.raw`^(?:(?:hi|hey|hello|ok|okay|so|and|but|also|then|please|um|oh|just wondering|quick question|do you know|any idea)\s+)*(?:(?:how (?:do|can|could|would|should) (?:i|we|you)|how to|(?:what|when) should (?:i|we) do to|should (?:i|we)|(?:what happens|what would happen|what will happen|what'll happen|what) if (?:i|we|you)|(?:is|would|will) it (?:be )?(?:(?:very|really|quite|too|that) )?(?:easy|hard|difficult|simple|tricky)(?: for (?:me|us))? to|how (?:easy|hard|difficult|simple) (?:is|would|will) it (?:be )?to)|((?:can|could) (?:(?:i|we|you)(?: always| still)?|it(?: always| still)? be)))\s+(?:(?:just|ever|easily|actually|then|quickly|safely)\s+)*`);
const ASK_OFF_LATER=/\s+(?:later(?: on)?|afterwards?|in (?:the )?future|at some point|another time|some day|one day)$/;
// Only these start a new request beside the question; anything else there ("I love the wheels") is talk, so it's left alone.
const ASK_OFF_REQ=/^(?:(?:and|then|also|but|please|just|now|can you|could you|i want to|i'd like to)\s+)*(?:add|fit|put|make|give|install|paint|wrap|tint|lower|drop|slam|remap|remove|take|get rid of|reset|don'?t)\s+\S|^(?:(?:ok|then|just|please)\s+)*reset$/;
function askOffPlan(text){
  const t=paintNames(fixTypos(wheelBrands(String(text).toLowerCase().replace(/[’]/g,"'")))).replace(/\s+/g," ").trim();
  const mods=state.mods||{}, had=(mods.custom&&mods.custom.items)||[], rest=[];
  const std=new RegExp(String.raw`^(?:put|take|set|bring|turn|change|get|switch) ((?:the |my |its )?[a-z][a-z -]*?) ${KEEP_STD}(?![a-z-])`);
  let hit=false, whole=false, part="";
  for(const raw of t.split(/[.;!?]+|,/)){
    const s=raw.trim(); if(!s) continue;
    const m=s.match(ASK_OFF_LEAD);
    let q=m?s.slice(m[0].length).replace(/\s+(?:please|pls|thanks|mate|then)$/,""):"";
    if(m&&m[1]){if(!ASK_OFF_LATER.test(q)||/\b(?:and|but|then)\b/.test(q)) q=""; else if(/ be$/.test(m[1])) q=q.replace(/^(?:put|set|changed|taken|turned|brought) back/,"go back").replace(/^removed$/,"remove it").replace(/^reset$/,"reset it");}
    q=q.replace(ASK_OFF_LATER,"").replace(/^get (?=(?:it|this|everything|the (?:car|build)|my car) back to )/,"put ");
    if(!q){rest.push(s);continue;}
    const d="don't "+q, sp=q.match(std), off=d.search(DONT_OFF_RE)===0&&d.match(DONT_OFF_RE);
    if(d.search(DONT_RESET_RE)===0){hit=whole=true;continue;}
    let p=sp?sp[1]:off?(off[1]||off[2]):"";
    p=p.replace(/\s+(?:and|but|or|then|to|if|when|from|without|again|myself|yet|off|first|now)\b.*$/,"").replace(/^(?:(?:the|my|its|those|these|that|a|an|any|one)\s+)+/,"").trim();
    if(!p){rest.push(s);continue;}
    if(!/^(?:it|this)$/.test(p)&&new RegExp(`^(?:${DONT_CAR}|${KEEP_ALL}|all|them all)$`).test(p)){hit=whole=true;continue;}
    // Only parts the site knows: "how do I get rid of body roll" and "how do I remove the speed limiter" are read as before.
    const noun=p.split(" ").pop();
    if(/^(?:it|them|this|that|parts?|mods?|something|anything)$/.test(p)||Object.values(KEEP_MODS).some(x=>new RegExp(`^(?:${x})$`).test(p)||new RegExp(`^(?:${x})$`).test(noun))
      ||areaOf(p)||EXTRA_PARTS.some(e=>e.re.test(p))||had.some(i=>(" "+i.name.toLowerCase()+" ").includes(" "+p+" "))){hit=true; if(!part) part=p; continue;}
    rest.push(s);
  }
  if(!hit) return null;
  let how;
  if(whole) how='To take every part off, say "back to standard" or press Reset to stock.';
  else{
    // Only suggest words that would really take a fitted part off, and nothing else.
    let ok=false;
    if(!/^(?:it|them|this|that|parts?|mods?|something|anything)$/.test(part)){
      const x=planParts("remove the "+part), c=x.apply.find(a=>a.id==="custom");
      ok=!x.reset&&!x.switchCar&&x.apply.every(a=>a.id==="custom")&&(x.remove.some(id=>mods[id])||!!c&&(c.params.items||[]).length<had.length);
    }
    how=ok?`To take the ${part} off, say "remove the ${part}" or press the × beside that part in the Build sheet.`:"To take a part off, press the × next to it in the Build sheet.";
  }
  how="I haven't taken anything off. "+how;
  const ask=rest.filter(s=>ASK_OFF_REQ.test(s)).join(" , ");
  if(!ask) return {reply:how,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
  const next=planParts(ask);
  if(/^Just say it simply/.test(next.reply)) return {reply:how,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
  // The rest did ask for something to come off, so "I haven't taken anything off" would be wrong.
  return {...next,reply:next.reply+" "+(next.reset||next.remove.length?how.replace("I haven't taken anything off. ",""):how)};
}
/* "can i drive it after lowering", "does it need coilovers", "do you do wraps": a beginner asking, not ordering.
   Answer and fit nothing (Car #363). */
/* "save my build", "share this build", "print my build": point at the Step 4 buttons (Website #365). */
const SAVE_BUILD_Q=/^\s*(?:(?:hi|hey|so|and|ok|please|pls)[, ]+)*(?:(?:can|could) (?:i|you|we) |how (?:do|can|could) (?:i|we) |i (?:want|need|would like) to |let me |i'd like to )?(save|share|print|send|email|text|keep|download)(?: out)? (?:my|the|this|that|our|it|a copy of (?:my|the|this)) ?(?:build|car|design|setup|spec|configuration|config)?(?: (?:to|with) (?:(?:a|my|the) )?(?:mates?|friends?|buddy|dad|mum|mom|brother|sister|bro|sis|partner|girlfriend|boyfriend|someone)| please| now| as a pdf)?\s*[?!.]*\s*$/;
const PDF_Q=/^\s*(?:(?:hi|hey|so|and|ok|please|pls)[, ]+)*(?:(?:can|could) (?:i|you|we) (?:get |have )?|how (?:do|can) i (?:get )?|i (?:want|need|would like) |i'd like |get (?:me )?|give me |make |export |download )?(?:(?:it|this|my build|the build) (?:as|to) )?(?:a )?(?:pdf|export)(?: (?:of|for) (?:it|this|that|my (?:build|car)|the (?:build|car))| it| my build| the build)?(?: please)?\s*[?!.]*\s*$|^\s*export (?:it|this|my build|the build)\s*[?!.]*\s*$/;
const DRIVE_LOW_Q=/^\s*(?:so |and |ok )?(?:can i|could i|is (?:it|that)|will (?:i|it)|would (?:i|it)|am i)\b(?=.*\bdriv(?:e|ing|able|eable)\b)(?=.*\b(?:lower(?:ed|ing)?|coilovers?|slammed|lowering springs|dropped)\b)/;
const NEED_SUSP_Q=/^\s*(?:so |and |ok )?(?:does (?:it|my car|the car) need|do i (?:need|have to (?:get|have|fit))) (?:new |some )?(?:coilovers|lowering springs)\b/;
const DO_YOU_Q=/^\s*(?:(?:hi|hey|hello|so|and|ok)[, ]+)*do (?:you|u|you guys) (?:do|sell|offer|fit|supply|stock|install) (?:any |a |an )?([a-z0-9 -]+?)\s*(?:here|at all|too|as well)?\s*\?*\s*$/;
function askFirstReply(low){
  const only=reply=>({reply,switchCar:null,reset:false,apply:[],remove:[],notes:{}});
  {const sv=low.match(SAVE_BUILD_Q);
   if(sv){const w=sv[1];
    const how=w==="print"?'Press "Print build sheet" in step 4 (Finish) to print or save a PDF of it.':/^(?:share|send|email|text)/.test(w)?'Press "Copy build link" in step 4 (Finish), then paste the link to anyone.':'Press "Save build" in step 4 (Finish) to keep it on this device. "Copy build link" there lets you share it.';
    return only(how+" Nothing has been changed.");}}
  if(PDF_Q.test(low)) return only('Press "Print build sheet" in step 4 (Finish) to print or save a PDF of it. Nothing has been changed.');
  if(DRIVE_LOW_Q.test(low)) return only(`Yes, a lowered car is fine to drive on UK roads if it's set up properly. Take speed bumps and steep drives slowly (an angle helps), get a wheel alignment after fitting, and tell your insurer, because lowering counts as a modification. A drop of about 30mm is easy to live with; much lower starts to scrape. Nothing has been changed.${(state.mods||{}).drop?"":' Say "add coilovers" to try it on.'}`);
  if(NEED_SUSP_Q.test(low)) return only(`No, it doesn't need them: the standard suspension is fine. You only need coilovers or lowering springs if you want it to sit lower. Springs are the cheaper way; coilovers let you set the height. Nothing has been changed.${(state.mods||{}).drop?"":' Say "add coilovers" or "add lowering springs" to try it on.'}`);
  const m=low.match(DO_YOU_Q); if(!m||/\b(?:and|but)\b/.test(m[1])) return null;
  const x=m[1].replace(/\b(wrap|exhaust|respray|intake|tint|spoiler|splitter|diffuser|headlight|remap|spring)s\b/g,"$1");
  if(!PRACTICAL_PARTS.some(p=>p[0].test(x))) return null;
  const r=localPlan("how much is "+x);
  if((r.apply||[]).length||r.switchCar||r.reset) return null;
  const known=/£/.test(r.reply);
  return {...(known?r:only("")),reply:"This site doesn't sell or fit parts itself, but you can try them on here and a UK specialist can do the work. "+(known?r.reply:"The Price list shows what each part costs fitted. Nothing has been changed.")};
}
function localPlan(text){
  // Your own colour: "#ff8800" is read as the colour name "custom-ff8800" (see registerCustomColours).
  text=String(text).replace(/#([0-9a-f]{6})\b/gi,(m,h)=>"custom-"+h.toLowerCase()); registerCustomColours(text);
  // priceAsked is cleared by applyPlan (chat.js) on the next real message, so behind-the-scenes checks can't wipe it.
  const low=" "+paintNames(fixTypos(String(text).toLowerCase()))+" ";
  if(priceAsked&&ADD_IT.test(low)){const asked=priceAsked; priceAsked=null; return planParts(asked);}
  if(FITTED_Q.test(low)) return buildReply();
  if(MODDED_Q.test(low)){const b=buildReply(), n=partCount(state.mods), stockAsk=/\b(?:stock|standard|original)\b/.test(low);
    return {...b,reply:(stockAsk?(n?"No, it's been modified. ":"Yes. "):(n?"Yes. ":"No. "))+b.reply};}
  if(STATE_Q.test(low)||STATE_Q2.test(low)) return stateQReply(low);
  if(EXTRA_Q.test(low)) return extraQReply(low);
  {const a=askFirstReply(low); if(a) return a;}
  if(INSURE_Q.test(low)&&INSURE_ASK.test(low)) return insuranceReply();
  if(DRIVE_Q.test(low)&&!PRICE_Q.test(low)) return driveReply();
  if(WORTH_Q.test(low)) return worthReply(low);
  if(ENGINE_Q.test(low)&&!PRICE_Q.test(low)) return engineReply();
  if(TYRE_Q.test(low)&&!PRICE_Q.test(low)) return tyreReply();
  if(TYRE_PICK_Q.test(low)&&!PRICE_Q.test(low)) return tyrePickReply();
  if(PART_Q.test(low)&&!PRICE_Q.test(low)) return partQReply(low);
  if(VALUE_Q.test(low)&&!VALUE_NOT.test(low)) return {reply:VALUE_REPLY,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
  if((COMFORT_Q.test(low)||MPG_Q.test(low))&&!PRICE_Q.test(low)) return comfortReply(low);
  {const c=colourAskReply(low); if(c) return c;}
  {const h=handlingReply(text,low); if(h) return h;}
  if(!PRICE_Q.test(low)){const pr=practicalReply(low); if(pr) return pr;}
  if(!PRICE_Q.test(low)&&!LEGAL_Q.test(low)){const o=askOffPlan(text); if(o) return o;}
  if(!PRICE_Q.test(low)&&!adviceAsked(low)){const q=questionReply(low); if(q) return q;}
  if(!PRICE_Q.test(low)||adviceAsked(low)) return planParts(text);
  const money=v=>"£"+Math.round(v).toLocaleString("en-GB");
  const part=low.replace(/[?]/g," ").replace(/\b(?:how much|what|whats|what's|price|prices|cost|costs|would|will|does|do|did|is|are|it|be|to|for|of|the|a|an|roughly|about|approx(?:imately)?|cost me|me|i|we|pay|get|add|fit|fitted|having|have|on|my|car|please|pls|and|so|ok|just|typically|usually|uk)\b/g," ").replace(/\s+/g," ").trim();
  const p=part?planParts(part):{apply:[]}, c=CARS.find(x=>x.id===(p.switchCar||state.car));
  const sameCar=c.id===state.car;
  const cap=w=>w[0].toUpperCase()+w.slice(1);
  const priced=(p.apply||[]).flatMap(a=>{
    if(a.id==="custom") return (a.params.items||[]).filter(i=>i.price).map(i=>({say:i.name,price:i.price,on:sameCar&&!!(state.mods.custom&&state.mods.custom.items.some(x=>x.name===i.name))}));
    const q=sanitize(a.id,a.params,c);
    return [{say:cap(modLabel(a.id,q)),price:modPrice(a.id,q,c),on:sameCar&&JSON.stringify(state.mods[a.id])===JSON.stringify(q)}];
  });
  // "How much are bigger wheels" on the biggest size: say so, rather than giving the whole build's price (Car #332).
  if(p.atLimit&&!priced.length&&!/\b(?:build|total)\b/.test(low)) return {reply:p.reply,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
  // "How much is a wrap / respray" with no colour named: give the usual price.
  if(!priced.length&&/\b(?:wrap|re-?spray|paint(?:job| job)?)\b/.test(part)){const paint=!/\bwrap/.test(part); priced.push({say:paint?"A full respray":"A full wrap",price:modPrice("wrap",{paint,finish:"gloss"},c),on:false,generic:true});}
  const totalAsked=/\b(?:build|total|altogether|in total|so far|all (?:this|that|of (?:it|that|this))|whole thing|lot|everything)\b/.test(low);
  if(priced.length&&!totalAsked){
    const sum=priced.reduce((a,i)=>a+i.price,0), off=priced.filter(i=>!i.on&&!i.generic);
    const list=priced.map(i=>`${i.say}: about ${money(i.price)}${i.on?" (already on your car)":""}.`).join(" ");
    const tail=priced.length>1?` About ${money(sum)} together, fitted on the ${c.model} at an independent UK specialist.`:` That's for the ${c.model}, done at an independent UK specialist.`;
    if(off.length) priceAsked=part;
    const gen=priced.find(i=>i.generic);
    const next=off.length?` Say "add it" to fit ${off.length>1?"them":"it"}.`:gen?` Say a colour, like "${gen.say==="A full respray"?"paint it nardo grey":"wrap it satin black"}", to try it.`:"";
    return {reply:list+tail+next,priceQuestion:true,switchCar:null,reset:false,apply:[],remove:[],notes:{}};
  }
  if(p.switchCar&&!sameCar&&!totalAsked){const say=(c.make==="Volkswagen"?c.model:c.make+" "+c.model.split(" ")[0]).toLowerCase();
    return {reply:`A ${c.used?"used":"new"} ${c.make} ${c.model} is about ${money(c.price)}, before any parts. Say "${say}" to build one.`,switchCar:null,reset:false,apply:[],remove:[],notes:{}};}
  return buildReply();
}
