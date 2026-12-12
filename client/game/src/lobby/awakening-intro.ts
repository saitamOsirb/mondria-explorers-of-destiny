/** Original Mondria prologue, shown locally once before the connected town view. */
export type AwakeningLocale = 'es' | 'en' | 'pt-BR';
export const AWAKENING_STORAGE_KEY = 'mondria:dungeon:awakening:v1';

const LINES: Record<AwakeningLocale, readonly string[]> = {
  es: [
    'Una luz pequeña flota en un lugar sin tiempo.',
    'Escuchas una voz lejana: «¿Puedes oírme?»',
    'Tu recuerdo se dispersa como estrellas en el agua.',
    'Algo te llama desde un mundo desconocido.',
    'Abres los ojos. Tu nueva aventura comienza.',
  ],
  en: [
    'A small light floats in a place beyond time.',
    'A distant voice calls: “Can you hear me?”',
    'Your memories scatter like stars across water.',
    'Something is calling from an unfamiliar world.',
    'You open your eyes. Your new journey begins.',
  ],
  'pt-BR': [
    'Uma pequena luz flutua em um lugar fora do tempo.',
    'Uma voz distante pergunta: “Você pode me ouvir?”',
    'Suas memórias se espalham como estrelas sobre a água.',
    'Algo chama você de um mundo desconhecido.',
    'Você abre os olhos. Sua nova jornada começa.',
  ],
};

export function awakeningLines(locale: AwakeningLocale): readonly string[] {
  return LINES[locale];
}

export function shouldShowAwakening(storage: Pick<Storage,'getItem'> | null): boolean {
  try { return storage?.getItem(AWAKENING_STORAGE_KEY) !== 'complete'; }
  catch { return true; }
}

const CSS = `
.md-awakening{position:absolute;inset:0;z-index:30;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at 50% 65%,#173d57 0%,#0b223c 46%,#050d20 100%);color:#f6f5e9;text-align:center;font-family:Georgia,serif}
.md-awakening__stars{position:absolute;inset:0;opacity:.62;background-image:radial-gradient(#e9f7ff 1px,transparent 1px),radial-gradient(#83b6d9 1px,transparent 1px);background-size:67px 71px,119px 103px;background-position:0 0,35px 21px;animation:md-awakening-drift 18s linear infinite}
.md-awakening__soul{position:absolute;left:50%;top:37%;width:35px;height:45px;transform:translate(-50%,-50%);border-radius:55% 55% 48% 48%;background:radial-gradient(ellipse at 44% 35%,#fff 3%,#e4f9ff 34%,#8edfff 68%,#5e9cd8 100%);box-shadow:0 0 18px 8px #8bd9ff83,0 0 70px 27px #2c8bd64d;animation:md-awakening-float 3s ease-in-out infinite}
.md-awakening__story{position:relative;margin-top:20vh;width:min(640px,calc(100% - 42px));padding:30px 25px;background:#07192bbf;border:1px solid #9bcce77f;border-radius:12px;box-shadow:0 12px 45px #010916ba}
.md-awakening__story p{min-height:3.5em;margin:0 0 18px;font-size:clamp(17px,2.8vw,25px);line-height:1.55}
.md-awakening__story button{font:inherit;color:#0d2944;background:#daf3ff;border:0;border-radius:6px;padding:11px 24px;cursor:pointer}
.md-awakening__skip{position:absolute;right:16px;top:16px;border:1px solid #bdd9e0a0;background:#142f47a8;color:#e8f5ff;border-radius:5px;padding:8px 12px;cursor:pointer}
@keyframes md-awakening-float{50%{transform:translate(-50%,-65%) scale(1.12)}}
@keyframes md-awakening-drift{to{background-position:67px 71px,154px 124px}}
@media(prefers-reduced-motion:reduce){.md-awakening__soul,.md-awakening__stars{animation:none}}
`;

/** Returns a cleanup function; never sends or changes game/server state. */
export function mountAwakeningIntro(
  doc: Document, parent: HTMLElement, locale: AwakeningLocale,
  onComplete: () => void = () => {},
): () => void {
  const win = doc.defaultView;
  if (!win) return () => {};
  let storage: Storage | null=null;
  try {storage=win.localStorage;} catch {/* privacy mode */}
  if (!shouldShowAwakening(storage)) {onComplete();return () => {};}
  if (!doc.getElementById('md-awakening-style')) {
    const style=doc.createElement('style');style.id='md-awakening-style';style.textContent=CSS;
    doc.head.append(style);
  }
  const overlay=doc.createElement('section');overlay.className='md-awakening';
  overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
  overlay.setAttribute('aria-label',locale==='es'?'El despertar':locale==='en'?'The awakening':'O despertar');
  const stars=doc.createElement('div');stars.className='md-awakening__stars';stars.setAttribute('aria-hidden','true');
  const soul=doc.createElement('div');soul.className='md-awakening__soul';soul.setAttribute('aria-hidden','true');
  const story=doc.createElement('div');story.className='md-awakening__story';
  const paragraph=doc.createElement('p');paragraph.setAttribute('aria-live','polite');
  const next=doc.createElement('button');next.type='button';
  const skip=doc.createElement('button');skip.type='button';skip.className='md-awakening__skip';
  skip.textContent=locale==='es'?'Saltar':locale==='en'?'Skip':'Pular';
  const lines=awakeningLines(locale);let index=0;let closed=false;
  const paint=()=>{paragraph.textContent=lines[index] ?? '';next.textContent=index===lines.length-1?
    (locale==='es'?'Despertar':locale==='en'?'Awaken':'Despertar'):
    (locale==='es'?'Continuar':locale==='en'?'Continue':'Continuar');};
  const close=()=>{
    if(closed)return;closed=true;
    try{storage?.setItem(AWAKENING_STORAGE_KEY,'complete');}catch{/* privacy mode */}
    overlay.remove();
    onComplete();
  };
  next.addEventListener('click',()=>{if(index===lines.length-1)close();else{index++;paint();}});
  skip.addEventListener('click',close);
  story.append(paragraph,next);overlay.append(stars,soul,story,skip);parent.append(overlay);
  paint();next.focus({preventScroll:true});
  return ()=>{closed=true;overlay.remove();};
}
