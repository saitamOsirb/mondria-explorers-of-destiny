// Text-only local packs: no mechanics or ROM data are committed.
export const LOCALES=["en","es","pt-BR","de","fr","it"];
export function dialogueCatalog(quiz){
 const out={};
 quiz.welcome.forEach((s,i)=>out["welcome."+i]=s);
 for(const q of quiz.questions){
  out["question."+q.id]=q.text;
  for(const a of q.answers)out["answer."+q.id+"."+a.value]=a.text;
 }
 for(const [k,v] of Object.entries(quiz.descriptions))out["nature."+k]=v;
 for(const k of ["gender","reveal","partner","nickname","end"])out[k]=quiz[k];
 quiz.genderOptions.forEach((s,i)=>out["gender."+i]=s);
 quiz.awakening.forEach((s,i)=>out["awakening.gs178.g1."+i]=s.text);
 return out;
}
export function validateDialoguePack(english,pack){
 const keys=Object.keys(english);
 if(!pack||typeof pack!=="object"||Array.isArray(pack))throw Error("Expected language object");
 const missing=keys.filter(k=>typeof pack[k]!=="string"||!pack[k].trim());
 if(missing.length)throw Error("Incomplete language pack: "+missing.length+" missing: "+missing.slice(0,8).join(", "));
 const tokens=s=>[...s.matchAll(/\{(?:NAME|POKEMON)_\d+\}/g)].map(m=>m[0]).sort().join("|");
 for(const k of keys)if(tokens(english[k])!==tokens(pack[k]))throw Error("Placeholder mismatch: "+k);
 if(Object.keys(pack).some(k=>!Object.hasOwn(english,k)))throw Error("Unknown language key");
 return Object.fromEntries(keys.map(k=>[k,pack[k]]));
}
export function localizeQuiz(quiz,pack){
 if(!pack)return quiz;
 return {...quiz,welcome:quiz.welcome.map((_,i)=>pack["welcome."+i]),
  questions:quiz.questions.map(q=>({...q,text:pack["question."+q.id],answers:q.answers.map(a=>({...a,text:pack["answer."+q.id+"."+a.value]}))})),
  descriptions:Object.fromEntries(Object.keys(quiz.descriptions).map(k=>[k,pack["nature."+k]])),
  ...Object.fromEntries(["gender","reveal","partner","nickname","end"].map(k=>[k,pack[k]])),
  genderOptions:quiz.genderOptions.map((_,i)=>pack["gender."+i]),
  awakening:quiz.awakening.map((s,i)=>({...s,text:pack["awakening.gs178.g1."+i]}))};
}
