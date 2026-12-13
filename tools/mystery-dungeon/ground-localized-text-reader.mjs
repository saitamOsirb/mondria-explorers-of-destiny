// B24P layout calibrated by three native functions and four message records.
// Base pointer (EN) + four unsigned byte offsets (DE, FR, IT, ES).
// Validate exact contiguous NUL-terminated strings; do not execute text controls.
const LANGUAGES=["en","de","fr","it","es"];
export function isGroundMessageOpcode(op){return op>=0x32&&op<=0x39;}
export function isGroundChoiceTextOpcode(op){return op>=0xd3&&op<=0xd5||op===0xd9;}
export function isGroundLocalizedTextOpcode(op){return isGroundMessageOpcode(op)||isGroundChoiceTextOpcode(op);}

// Reference: pret/pmd-red charmap.txt at 69fd3c11cb8d90fc727984344ef5f3e90226f2c8.
// Tokenize only documented controls. Unknown sequences stay opaque; rawHex
// on each translation is authoritative. Never substitute runtime arguments.
export function tokenizeGroundText(bytes){
  const tokens=[];let text="";
  const flush=()=>{if(text){tokens.push({kind:"text",value:text});text="";}};
  const add=(kind,raw,fields={})=>{flush();tokens.push({kind,raw,...fields});};
  const escapes={"22":'"',"27":"'","2c":",","93":"“","94":"”"};
  const simple={"W":"wait-press","w":"wait-press","P":"extra-message","p":"extra-message",
    "n":"newline","N":"newline","R":"reset-color","r":"reset-color","+":"center-align"};
  for(let i=0;i<bytes.length;){
    const b=bytes[i],c=String.fromCharCode(b),next=String.fromCharCode(bytes[i+1]??0);
    if(b===10){add("newline",c);i++;continue;}
    if(c==="~"&&i+2<bytes.length){
      const raw=bytes.subarray(i,i+3).toString("latin1"),key=raw.slice(1).toLowerCase();
      if(Object.hasOwn(escapes,key)){text+=escapes[key];i+=3;continue;}
      if(/^[0-9a-f]{2}$/.test(key)){add("unknown-escape",raw);i+=3;continue;}
    }
    if(c==="$"&&i+1<bytes.length){
      const digit=String.fromCharCode(bytes[i+2]??0);
      const groups={d:["value",4],i:["move-item",1],m:["pokemon",8],n:["name",9]};
      if(Object.hasOwn(groups,next)&&/^[0-9]$/.test(digit)&&Number(digit)<=groups[next][1]){
        add("placeholder",c+next+digit,{argument:groups[next][0],index:Number(digit)});i+=3;continue;
      }
      if(next==="h"||next==="t"){
        add("placeholder",c+next,{argument:next==="h"?"friend-area":"team-name"});i+=2;continue;
      }
      add("unknown-control",c+next);i+=2;continue;
    }
    if(c==="#"&&i+1<bytes.length){
      if((next==="C"||next==="c")&&i+2<bytes.length){
        const code=String.fromCharCode(bytes[i+2]);add("color",c+next+code,{code});i+=3;continue;
      }
      if(next==="~"&&i+2<bytes.length){
        add("wait-frames",bytes.subarray(i,i+3).toString("latin1"),{frames:bytes[i+2]});i+=3;continue;
      }
      if((next==="="||next==="_")&&i+3<bytes.length&&bytes[i+3]===46){
        add(next==="="?"move-x-position":"unknown-control",bytes.subarray(i,i+4).toString("latin1"),
          {parameter:bytes[i+2]});i+=4;continue;
      }
      if(next===">"){
        const match=bytes.subarray(i+2,i+6).toString("latin1").match(/^(22|35|42|44|46|52|54|64|66|80|82|92|118|128|147|159)\./);
        if(match){add("alignment-parameter",bytes.subarray(i,i+2+match[0].length).toString("latin1"),{parameter:Number(match[1])});i+=2+match[0].length;continue;}
      }
      if(Object.hasOwn(simple,next)){add(simple[next],c+next);i+=2;continue;}
      add("unknown-control",c+next);i+=2;continue;
    }
    // Western punctuation documented in charmap.txt. In the regional letter
    // the opening/closing quotation glyph can use the two-byte form.
    const pair=b===0x81?({0x63:"…",0x64:"‥",0x66:"’",0x67:"“",0x68:"”"})[bytes[i+1]]:undefined;
    if(pair){text+=pair;i+=2;continue;}
    const western=({0x85:"⋯",0x86:"†",0x88:"ˆ",0x89:"‰",0x8a:"Š",0x8b:"‹",0x8c:"Œ",0x8e:"Ž",0x91:"‘",0x92:"’",0x93:"“",0x94:"”",0x95:"•",0x98:"˜",0x99:"™",0x9a:"š",0x9b:"›",0x9c:"œ",0x9e:"ž",0x9f:"Ÿ"})[b];
    if(western){text+=western;i++;continue;}
    // Preserve non-Western glyph sequences and nonprintable bytes explicitly.
    if(b===0x81||b===0x82||b===0x83||b===0x84||b===0x87){
      if(b===0x81&&bytes[i+1]===0x60){text+="〜";i+=2;continue;}
      const n=Math.min(2,bytes.length-i);add("glyph-bytes",bytes.subarray(i,i+n).toString("latin1"),
        {hex:bytes.subarray(i,i+n).toString("hex")});i+=n;continue;
    }
    if(b<32||b>=0x7f&&b<0xa0){add("unknown-byte",c,{hex:bytes.subarray(i,i+1).toString("hex")});i++;continue;}
    text+=c;i++;
  }
  flush();
  return {tokens,plainText:tokens.map(t=>t.kind==="text"?t.value:t.kind==="newline"?"\n":
    t.kind==="placeholder"?t.raw:t.kind.startsWith("unknown")||t.kind==="glyph-bytes"?t.raw:"").join(""),
    unknownTokenCount:tokens.filter(t=>t.kind.startsWith("unknown")||t.kind==="glyph-bytes").length};
}
export function readEuropeanMessageBlock(rom,at,ceiling=rom.length,{conditionalMessage=false,allowControlOnly=false}={}){
  const result={status:"invalid-localized-block",baseOffset:null,relativeOffsets:[],translations:[],endOffset:null};
  if(!Number.isInteger(at)||at<0||at+24>rom.length||!(isGroundLocalizedTextOpcode(rom[at])||
    conditionalMessage&&[0xd0,0xd1].includes(rom[at])))return result;
  const ptr=rom.readUInt32LE(at+12),base=ptr-0x08000000;
  const offsets=[0,...Array.from({length:4},(_,i)=>rom.readUInt16LE(at+16+i*2))];
  result.baseOffset=base;result.relativeOffsets=offsets;
  if(base<0||base>=rom.length||offsets.some((v,i)=>i>0&&v<=offsets[i-1]))return result;
  const limit=Math.min(rom.length,ceiling);
  const translations=[];let structuralOnly=false;
  for(let i=0;i<5;i++){
    const start=base+offsets[i],next=i<4?base+offsets[i+1]:Math.min(limit,start+2048);
    if(start<0||next>limit||start>=next||next-start>2048)return result;
    const end=rom.indexOf(0,start);
    if(end<start||end>=next||(i<4&&end!==next-1))return result;
    if(end===start&&!allowControlOnly)return result;
    const bytes=rom.subarray(start,end);
    // Preserve all bytes, including game formatting. Latin-1 preview is
    // diagnostic, not the final PMD rendering or control-code decoder.
    if(!bytes.some(b=>b>=65&&b<=90||b>=97&&b<=122||b>=0xc0)){
      if(!allowControlOnly)return result;
      structuralOnly=true;
    }
    translations.push({language:LANGUAGES[i],offset:start,relativeOffset:offsets[i],
      byteLength:bytes.length,rawHex:bytes.toString("hex"),preview:bytes.toString("latin1"),...tokenizeGroundText(bytes),endOffset:end+1});
  }
  return {...result,status:structuralOnly?"validated-five-language-structural-block":"validated-five-language-block",translations,endOffset:translations[4].endOffset};
}
