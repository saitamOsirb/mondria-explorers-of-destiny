/** Mystery Dungeon lobby stylesheet — isolated responsibility 4/4. */
export const DUNGEON_LOBBY_RESPONSIVE_STYLE = String.raw`/* --------------------------------------------------------------------------
   06. RESPONSIVE. No container is fixed to a screenshot pixel coordinate.      */
@media (max-width:1320px){
 .mondria-dungeon__layout--lobby{grid-template-columns:minmax(0,1fr) 355px}
 .mondria-dungeon__stage-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
 .mondria-dungeon__stage-choice{min-height:140px}
 .mondria-dungeon__feature{grid-template-columns:minmax(0,1fr) minmax(285px,.9fr)}
}
@media (max-width:1020px){
 .mondria-dungeon__layout--lobby{grid-template-columns:1fr;max-width:900px}
 .mondria-dungeon__layout--lobby>.mondria-dungeon__play{order:0;min-height:0}
 .mondria-dungeon__layout--lobby>.mondria-dungeon__roster{position:relative;top:auto;order:1;max-height:none;overflow:visible;display:grid;grid-template-columns:1fr 1fr;align-items:start;gap:10px;padding-top:55px}
 .mondria-dungeon__layout--lobby .mondria-dungeon__roster-kicker,.mondria-dungeon__layout--lobby .mondria-dungeon__roster-info{grid-column:1/-1}
 .mondria-dungeon__layout--lobby .mondria-dungeon__companion{grid-column:1}
 .mondria-dungeon__layout--lobby .mondria-dungeon__roster-options{grid-column:1}
 .mondria-dungeon__layout--lobby .mondria-dungeon__party-preview{grid-column:2;grid-row:3/span 2;margin-top:0}
 .mondria-dungeon__stage-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
}
@media (max-width:760px){
 .mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__header{flex-basis:auto;min-height:75px;padding:8px 10px;gap:6px}
 .mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__brand>img{width:42px;height:48px}
 .mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) h1{font-size:22px}
 .mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__sub{min-width:160px;margin-top:2px;font-size:11px;padding:2px 14px 5px}
 .mondria-dungeon__fullscreen,.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__close{min-height:34px;padding:6px 9px;border-width:2px;font-size:10px}
 .mondria-dungeon__body--lobby{padding:8px}
 .mondria-dungeon__layout--lobby>.mondria-dungeon__play{padding:9px;border-width:3px;border-radius:12px}
 .mondria-dungeon__board-heading{min-height:100px;padding:40px 7px 6px 8px;align-items:flex-end;gap:8px}
 .mondria-dungeon__board-heading::before{left:0;top:3px;width:43px;height:43px}
 .mondria-dungeon__board-heading::after{left:37px;top:3px;width:230px;height:34px}
 .mondria-dungeon__board-eyebrow{position:absolute;top:9px;left:55px;margin:0;font-size:11px}
 .mondria-dungeon__stage-select h2{font-size:23px}
 .mondria-dungeon__stage-select .mondria-dungeon__board-titles p{font-size:10px}
 .mondria-dungeon__stage-test{padding:6px 9px;min-height:36px;font-size:10px}
 .mondria-dungeon__feature{grid-template-columns:1fr;min-height:0}
 .mondria-dungeon__feature-scene{min-height:200px;height:220px;padding:7px}
 .mondria-dungeon__feature-scene .mondria-dungeon__map-frame{max-height:none;height:100%}
 .mondria-dungeon__feature-scene .mondria-dungeon__map{max-height:174px}
 .mondria-dungeon__feature-content{padding:13px;gap:8px}
 .mondria-dungeon__feature h3{font-size:28px}
 .mondria-dungeon__feature .mondria-dungeon__start{min-height:43px}
 .mondria-dungeon__gallery-heading h3{font-size:16px}
 .mondria-dungeon__stage-grid{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:132px;max-height:282px}
 .mondria-dungeon__layout--lobby>.mondria-dungeon__roster{display:flex;flex-direction:column;padding:48px 11px 12px}
 .mondria-dungeon__layout--lobby .mondria-dungeon__companion,.mondria-dungeon__roster-options,.mondria-dungeon__layout--lobby .mondria-dungeon__party-preview{width:100%}
}
@media(max-width:410px){
 .mondria-dungeon__brand{gap:4px}
 .mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__header{flex-wrap:wrap}
 .mondria-dungeon__header-actions{gap:4px}
 .mondria-dungeon__board-heading{flex-wrap:wrap}
 .mondria-dungeon__stage-select h2{font-size:20px}
 .mondria-dungeon__stage-name{font-size:12px}
 .mondria-dungeon__stage-copy{min-height:59px}
 .mondria-dungeon__stage-meta{font-size:8px}
}
/* On short and narrow displays, keep both panels usable without shrinking the world art. */
@media (max-width:1020px){
 .mondria-dungeon__layout--lobby{grid-template-columns:1fr}
 .mondria-dungeon__layout--lobby>.mondria-dungeon__play{min-height:0}
}
@media(prefers-reduced-motion:reduce){
 .mondria-dungeon__stage-choice,.mondria-dungeon__layout--lobby .mondria-dungeon__mon,.mondria-dungeon__feature .mondria-dungeon__start{transition:none}
 .mondria-dungeon__stage-choice:hover{transform:none}
}

/* --------------------------------------------------------------------------
   07. FINAL RESCUE LOBBY — reference layout at desktop resolutions.
   Use the complete illustrated screen, never shrink everything into a
   narrow strip with an unused lower half. The dungeon play HUD is isolated.
   -------------------------------------------------------------------------- */
.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__header{
  flex-basis:88px;min-height:88px;padding:8px clamp(24px,4vw,76px);
  border-bottom:3px solid #efc978;background:linear-gradient(180deg,#03404a12,#07334332);
}
.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) h1{
  font-size:clamp(32px,2.85vw,47px);color:#fff0c0;
  text-shadow:2px 4px 0 #793917,-1px -1px #623015,0 0 12px #0f3037;
}
.mondria-dungeon .mondria-dungeon__body--lobby:not(.mondria-dungeon__body--playing){
  flex:1;padding:14px clamp(22px,3.2vw,58px) 20px;
}
.mondria-dungeon__layout--lobby{
  grid-template-columns:minmax(0,1fr) minmax(400px,29%);
  gap:20px;align-items:stretch;
}
.mondria-dungeon__layout--lobby>.mondria-dungeon__play{
  min-height:calc(100dvh - 138px);padding:14px;gap:10px;
  border:5px solid #9d682d;border-radius:25px;
  background:linear-gradient(155deg,#0b4c50f4,#073b43f2 66%,#092e38f2);
  box-shadow:inset 0 0 0 2px #f9db8f,inset 0 0 0 6px #194e4d,
    0 5px 0 #48281d,0 12px 24px #001c1dab;
}
.mondria-dungeon__layout--lobby>.mondria-dungeon__roster{
  position:sticky;top:0;align-self:start;max-height:calc(100dvh - 118px);
  padding:62px 15px 19px;border-radius:22px;
  background-color:#f0d49d;
}
.mondria-dungeon__board-heading{
  min-height:87px;padding-left:94px;background:
  linear-gradient(90deg,#104a4b77,#0b514f88 65%,#063f4588);
}
.mondria-dungeon__board-heading::after{width:310px}
.mondria-dungeon__board-heading::before{width:78px;height:78px}
.mondria-dungeon__stage-select h2{font-size:clamp(27px,2.45vw,38px)}
.mondria-dungeon__board-eyebrow{font-size:15px}
.mondria-dungeon__stage-workbench{gap:9px}
.mondria-dungeon__feature{
  min-height:264px;grid-template-columns:minmax(0,1.12fr) minmax(0,.88fr);
  border:3px solid #e2b75e;border-radius:19px;
}
.mondria-dungeon__feature-scene{min-height:264px;padding:7px}
.mondria-dungeon__feature-landscape{
  position:relative;width:100%;height:100%;min-height:245px;
  overflow:hidden;border:4px solid #e8bf70;border-radius:15px;
  background:#286b53;box-shadow:inset 0 0 0 2px #fff3b6,0 3px 5px #001c20;
}
.mondria-dungeon__feature-illustration{
  display:block;width:100%;height:100%;min-height:245px;
  object-fit:cover;object-position:center;image-rendering:auto;
}
.mondria-dungeon__feature-explorer{
  position:absolute;z-index:2;left:48%;top:51%;width:14%;height:26%;
  max-width:90px;max-height:83px;object-fit:contain;
  image-rendering:pixelated;filter:drop-shadow(1px 4px 2px #102116b3);
}
.mondria-dungeon__feature-landscape-caption{
  position:absolute;z-index:3;bottom:0;left:0;right:0;
  padding:6px 10px;background:#0a3547d9;color:#fff0cd;
  font-size:11px;font-weight:750;white-space:nowrap;overflow:hidden;
  text-overflow:ellipsis;
}
.mondria-dungeon__feature-content{padding:17px 22px;gap:10px}
.mondria-dungeon__feature h3{font-size:clamp(28px,2.5vw,42px)}
.mondria-dungeon__feature .mondria-dungeon__start{
  min-height:58px;border-radius:27px;font-size:18px;
  background:linear-gradient(#ffe7a1,#ffc447 48%,#e69613);
}
.mondria-dungeon__gallery-heading{
  min-height:43px;margin-top:4px;padding-left:55px;
}
.mondria-dungeon__gallery-heading h3{font-size:20px}
.mondria-dungeon__stage-grid{
  grid-template-columns:repeat(4,minmax(0,1fr));
  grid-auto-rows:134px;gap:9px;max-height:281px;padding:4px;
}
.mondria-dungeon__stage-choice{min-height:134px}
.mondria-dungeon__stage-name{font-size:15px}
.mondria-dungeon__stage-art{width:64px;height:64px;top:18px}
.mondria-dungeon__stage-choice small{font-size:10px}
.mondria-dungeon__layout--lobby .mondria-dungeon__companion{min-height:106px}
.mondria-dungeon__layout--lobby .mondria-dungeon__companion-art{
  width:98px;height:86px;flex-basis:98px;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__mon{
  height:60px;min-height:60px;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__party-slot{min-height:41px}
.mondria-dungeon__layout--lobby .mondria-dungeon__party-preview{gap:9px}
.mondria-dungeon__layout--lobby .mondria-dungeon__admission{
  min-height:57px;padding:10px 14px;
}
@media(max-width:1320px) and (min-width:1021px){
  .mondria-dungeon__layout--lobby{grid-template-columns:minmax(0,1fr) minmax(355px,30%)}
  .mondria-dungeon__stage-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
  .mondria-dungeon__feature{grid-template-columns:minmax(0,1fr) minmax(270px,.88fr)}
}
@media(max-width:1020px){
  .mondria-dungeon__layout--lobby{grid-template-columns:1fr}
  .mondria-dungeon__layout--lobby>.mondria-dungeon__play{min-height:0}
  .mondria-dungeon__layout--lobby>.mondria-dungeon__roster{
    position:relative;max-height:none;grid-template-columns:1fr 1fr;
  }
}
@media(max-width:760px){
  .mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__header{
    min-height:75px;flex-basis:auto;padding:8px 10px;
  }
  .mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) h1{font-size:22px}
  .mondria-dungeon .mondria-dungeon__body--lobby:not(.mondria-dungeon__body--playing){padding:8px}
  .mondria-dungeon__layout--lobby{gap:12px}
  .mondria-dungeon__layout--lobby>.mondria-dungeon__play{padding:9px;border-width:3px}
  .mondria-dungeon__feature{grid-template-columns:1fr}
  .mondria-dungeon__feature-scene{min-height:210px;height:220px}
  .mondria-dungeon__feature-landscape,.mondria-dungeon__feature-illustration{min-height:195px}
  .mondria-dungeon__stage-grid{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:132px}
  .mondria-dungeon__layout--lobby>.mondria-dungeon__roster{
    display:flex;flex-direction:column;max-height:none;padding:48px 11px 12px;
  }
}
`;
