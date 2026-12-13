import {tokenizeGroundText} from "./ground-localized-text-reader.mjs";
import {validateDialoguePack} from "./red-intro-i18n.mjs";
const LANGS=["en","de","fr","it","es"];
// Candidate discovery, not a claim about quiz table layout. The documented
// European ground record stores pointer + four u16 relative language offsets.
// Search aligned pointers with this same shape and require an exact English
// key plus five contiguous NUL-terminated strings and preserved placeholders.
function normalized(s){return s.replace(/\s+/g," ").trim().normalize("NFC");}
function decode(bytes){
 const {tokens,unknownTokenCount}=tokenizeGroundText(bytes);
 if(unknownTokenCount)return null;
 let out="";
 for(const t of tokens){
  if(t.kind==="text")out+=t.value;
  else if(t.kind==="newline")out+="\n";
  else if(t.kind==="wait-press"||t.kind==="extra-message")out+="\n\n";
  else if(t.kind==="placeholder"&&(t.argument==="name"||t.argument==="pokemon"))out+="{"+(t.argument==="name"?"NAME":"POKEMON")+"_"+t.index+"}";
  else if(t.kind==="placeholder")return null;
 }
 return out.trim();
}
export function discoverRomLanguagePacks(rom,english){
 const targets=new Map();
 for(const [key,value] of Object.entries(english)){
  const norm=normalized(value);if(!targets.has(norm))targets.set(norm,[]);
  targets.get(norm).push(key);
 }
 const matches=new Map();
 for(let at=0;at+12<=rom.length;at+=4){
  const p=rom.readUInt32LE(at)-0x08000000;
  if(p<0||p>=rom.length)continue;
  const d=rom.readUInt16LE(at+4);
  if(d<2||d>2048||p+d>=rom.length||rom[p+d-1]!==0)continue;
  if(rom.indexOf(0,p)!==p+d-1)continue;
  const first=decode(rom.subarray(p,p+d-1));
  if(!first||!targets.has(normalized(first)))continue;
  const offsets=[0,d,rom.readUInt16LE(at+6),rom.readUInt16LE(at+8),rom.readUInt16LE(at+10)];
  if(offsets.some((v,i)=>i&& (v<=offsets[i-1]||v-offsets[i-1]>2048||p+v>=rom.length)))continue;
  const translated={en:first};let valid=true;
  for(let i=1;i<5;i++){
   const start=p+offsets[i],end=rom.indexOf(0,start);
   if(end<=start||end-start>2048||(i<4&&end!==p+offsets[i+1]-1)){valid=false;break;}
   const text=decode(rom.subarray(start,end));
   if(!text){valid=false;break;}
   translated[LANGS[i]]=text;
  }
  if(!valid)continue;
  for(const key of targets.get(normalized(first))){
   if(!matches.has(key))matches.set(key,new Map());
   for(const lang of LANGS.slice(1)){
    const list=matches.get(key);
    if(!list.has(lang))list.set(lang,new Set());
    list.get(lang).add(translated[lang]);
   }
  }
 }
 const partial={},complete={},diagnostic={};
 for(const lang of LANGS.slice(1)){
  const pack={},ambiguous=[],missing=[];
  for(const key of Object.keys(english)){
   const candidates=matches.get(key)?.get(lang);
   if(!candidates?.size){missing.push(key);continue;}
   if(candidates.size!==1){ambiguous.push(key);continue;}
   const value=[...candidates][0];
   const tokens=s=>[...s.matchAll(/\{(?:NAME|POKEMON)_\d+\}/g)].map(m=>m[0]).sort().join("|");
   if(tokens(value)!==tokens(english[key])){ambiguous.push(key);continue;}
   pack[key]=value;
  }
  partial[lang]=pack;
  diagnostic[lang]={matched:Object.keys(pack).length,total:Object.keys(english).length,missing,ambiguous};
  if(!missing.length&&!ambiguous.length)complete[lang]=validateDialoguePack(english,pack);
 }
 return {complete,partial,diagnostic};
}
