import type {AwakeningLocale} from './awakening-intro.js';

export const REVEAL_STORAGE_KEY='mondria:dungeon:identity-reveal:v1';
export interface RevealedHero {readonly name:string;readonly species:number}

export function validRevealedHero(value:RevealedHero):boolean {
  return typeof value.name==='string' && value.name.length>0 && value.name.length<=64 &&
    Number.isSafeInteger(value.species) && value.species>0;
}

const WORDS={
  es:{title:'Un nuevo cuerpo',message:'La luz se disipa. Una nueva forma te recibe en este mundo.',
    identity:'Tu compañero de aventuras es',continue:'Comenzar aventura'},
  en:{title:'A new form',message:'The light fades. A new form welcomes you to this world.',
    identity:'Your adventure companion is',continue:'Begin adventure'},
  'pt-BR':{title:'Uma nova forma',message:'A luz desaparece. Uma nova forma recebe você neste mundo.',
    identity:'Seu companheiro de aventuras é',continue:'Começar aventura'},
} as const;

/** Reveals only the starter identity supplied by the authenticated town server. */
export function mountAwakeningReveal(doc:Document,parent:HTMLElement,locale:AwakeningLocale,
  hero:RevealedHero,iconUrl:string|null):()=>void {
  if(!validRevealedHero(hero))throw new Error('Invalid server-supplied dungeon hero');
  const win=doc.defaultView;
  if(!win)return ()=>{};
  let storage:Storage|null=null;
  try{storage=win.localStorage;}catch{/* storage disabled */}
  try{if(storage?.getItem(REVEAL_STORAGE_KEY)==='complete')return ()=>{};}catch{/* storage disabled */}
  if(!doc.getElementById('md-awakening-reveal-style')){
    const style=doc.createElement('style');style.id='md-awakening-reveal-style';
    style.textContent=`.md-reveal{position:absolute;inset:0;z-index:31;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle at 50% 42%,#426d84,#14283d 48%,#080e1d);color:#fff7dc;text-align:center}
.md-reveal__card{width:min(490px,calc(100% - 32px));padding:32px 20px;background:#091b30c9;border:2px solid #d4c394;border-radius:12px;box-shadow:0 15px 60px #02040ac2}
.md-reveal__card h2{margin:0 0 12px;font:700 28px Georgia,serif;color:#fff0b1}.md-reveal__card p{line-height:1.5;margin:10px 0 16px}
.md-reveal__hero{width:100px;height:100px;margin:14px auto;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle,#b9f0ff7d,#3e789c3d 65%,transparent 70%);animation:md-reveal-pulse 2.2s ease-in-out infinite}
.md-reveal__hero img{width:80px;height:80px;object-fit:contain;image-rendering:pixelated}.md-reveal__hero span{font:700 36px Georgia,serif;color:#f8ffff}
.md-reveal button{min-height:40px;padding:10px 22px;border:0;border-radius:6px;background:#e4d6a4;color:#14243b;font-weight:700;cursor:pointer}
@keyframes md-reveal-pulse{50%{transform:scale(1.08);filter:brightness(1.2)}}@media(prefers-reduced-motion:reduce){.md-reveal__hero{animation:none}}`;
    doc.head.append(style);
  }
  const words=WORDS[locale];
  const overlay=doc.createElement('section');overlay.className='md-reveal';
  overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
  overlay.setAttribute('aria-label',words.title);
  const card=doc.createElement('div');card.className='md-reveal__card';
  const title=doc.createElement('h2');title.textContent=words.title;
  const description=doc.createElement('p');description.textContent=words.message;
  const sprite=doc.createElement('div');sprite.className='md-reveal__hero';
  if(iconUrl && /^\/(?!\/)[\w/.-]+\.png(?:\?[\w=&.-]+)?$/.test(iconUrl)){
    const image=doc.createElement('img');image.src=iconUrl;image.alt=hero.name;sprite.append(image);
  }else{
    const number=doc.createElement('span');number.textContent=String(hero.species);sprite.append(number);
  }
  const identity=doc.createElement('p');identity.textContent=`${words.identity}: ${hero.name}`;
  const button=doc.createElement('button');button.type='button';button.textContent=words.continue;
  button.addEventListener('click',()=>{
    try{storage?.setItem(REVEAL_STORAGE_KEY,'complete');}catch{/* storage disabled */}
    overlay.remove();
  });
  card.append(title,description,sprite,identity,button);overlay.append(card);parent.append(overlay);
  button.focus({preventScroll:true});
  return ()=>overlay.remove();
}
