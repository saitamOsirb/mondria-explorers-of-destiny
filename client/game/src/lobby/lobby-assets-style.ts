/**
 * Lobby art direction: use the authored v3 illustrations, not generic generated
 * rectangular SVG skins. Each image is a separate asset with a clear job.
 * The layout modules own sizing and interaction; this layer only does finish.
 */
export const DUNGEON_LOBBY_ASSET_STYLE = String.raw`
.mondria-dungeon:not(.mondria-dungeon--playing){
 background-color:#81c8d5;
 background-image:
   url('/ui/mystery-dungeon/v3/left-scenery.webp'),
   url('/ui/mystery-dungeon/v3/right-scenery.webp'),
   url('/ui/mystery-dungeon/v3/sky-banner.webp');
 background-position:left bottom,right bottom,center top;
 background-size:auto 100%,auto 100%,100% auto;
 background-repeat:no-repeat;
}
.mondria-dungeon__layout--lobby>.mondria-dungeon__play{
 background:linear-gradient(145deg,#0c5054f5,#073d47f5 68%,#082e3af5);
 border:4px solid #bb884d;
 box-shadow:inset 0 0 0 2px #f5d791,inset 0 0 0 6px #174b4b,
   0 4px 0 #533621,0 11px 23px #001b24a6;
}
.mondria-dungeon__layout--lobby>.mondria-dungeon__roster{
 background:#f0dbaa url('/ui/mystery-dungeon/v3/parchment-panel.svg')
   center/100% 100% no-repeat;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__board-heading::before,
.mondria-dungeon__layout--lobby .mondria-dungeon__gallery-heading::before{
 background-image:url('/ui/mystery-dungeon/v3/compass.svg');
}
.mondria-dungeon__layout--lobby .mondria-dungeon__board-heading::after,
.mondria-dungeon__layout--lobby .mondria-dungeon__roster-kicker,
.mondria-dungeon__layout--lobby .mondria-dungeon__party-preview h3,
.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__sub{
 background-image:url('/ui/mystery-dungeon/v3/parchment-ribbon.svg');
 background-size:100% 100%;background-repeat:no-repeat;
}
.mondria-dungeon__layout--lobby>.mondria-dungeon__roster::before{
 background-image:url('/ui/mystery-dungeon/v3/wood-crossbar.svg');
}
.mondria-dungeon__layout--lobby>.mondria-dungeon__roster::after,
.mondria-dungeon__layout--lobby .mondria-dungeon__party-preview::after{
 background-image:url('/ui/mystery-dungeon/v3/crest.svg');
}
.mondria-dungeon__layout--lobby .mondria-dungeon__stage-no{
 background-image:url('/ui/mystery-dungeon/v3/parchment-ribbon.svg');
}
.mondria-dungeon__layout--lobby .mondria-dungeon__feature{
 background:linear-gradient(140deg,#104c53,#092c3a);
}
.mondria-dungeon__layout--lobby .mondria-dungeon__feature-scene{
 background:radial-gradient(circle at 50% 40%,#377a63,#0f3d4d);
}
.mondria-dungeon__layout--lobby .mondria-dungeon__companion{
 background:radial-gradient(circle at 23% 32%,#9966aa8a,transparent 55%),
   linear-gradient(120deg,#673c7f,#493461);
}
.mondria-dungeon__layout--lobby .mondria-dungeon__mon{
 background:linear-gradient(#254e62,#14344b);
}
.mondria-dungeon__layout--lobby .mondria-dungeon__mon[aria-pressed='true']{
 background:linear-gradient(#448b63,#245746);
}
.mondria-dungeon__layout--lobby .mondria-dungeon__party-slot{
 background:#0a3541e9;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__party-slot--picked{
 background:linear-gradient(#28754d,#135541);
}
.mondria-dungeon__layout--lobby .mondria-dungeon__feature .mondria-dungeon__start,
.mondria-dungeon__layout--lobby .mondria-dungeon__rescue-primary{
 background:linear-gradient(#ffe7a0,#ffc447 49%,#e3971d);
}
.mondria-dungeon__layout--lobby .mondria-dungeon__rescue-secondary,
.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__fullscreen{
 background:linear-gradient(#2da3aa,#08677b 63%,#063b51);
}
.mondria-dungeon__layout--lobby .mondria-dungeon__admission button{
 background:linear-gradient(#a0db63,#53a32c 58%,#26712c);
}
.mondria-dungeon__stage-grid{
 grid-auto-rows:clamp(121px,14.5dvh,145px);
 max-height:clamp(325px,43dvh,445px);
}
.mondria-dungeon__layout--lobby .mondria-dungeon__stage-name{
 font-size:clamp(13px,1vw,16px);line-height:1.16;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__stage-choice small{
 font-size:clamp(10px,.7vw,11px);line-height:1.25;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__mon strong{
 font-size:clamp(11px,.86vw,13px);
}
.mondria-dungeon__layout--lobby .mondria-dungeon__mon small{
 font-size:clamp(9px,.66vw,11px);
}
.mondria-dungeon__layout--lobby .mondria-dungeon__stage-choice[aria-pressed='true']{
 box-shadow:inset 0 0 0 2px #fff3a7,0 0 12px #ffdb65b5;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__stage-choice--locked:not([aria-pressed='true']){
 filter:saturate(.77);
}
.mondria-dungeon__stage-choice{
 min-height:120px;
}
.mondria-dungeon__layout--lobby>.mondria-dungeon__play{
 min-height:0;
}
@media(max-width:760px){
 .mondria-dungeon:not(.mondria-dungeon--playing){
   background-position:left bottom,right bottom,center top;
   background-size:auto 100%,auto 100%,auto 55%;
 }
 .mondria-dungeon__stage-grid{
   grid-auto-rows:132px;max-height:285px;
 }
}

/* Desktop proportions from the 1672 × 941 lobby concept. */
@media (min-width:1321px) {
 .mondria-dungeon .mondria-dungeon__body--lobby:not(.mondria-dungeon__body--playing){
   padding:12px clamp(22px,3vw,50px) 12px clamp(26px,4.5vw,76px);
 }
 .mondria-dungeon__layout--lobby{
   grid-template-columns:minmax(0,1fr) minmax(370px,28.8%);
   gap:14px;
 }
 .mondria-dungeon__layout--lobby>.mondria-dungeon__play{
   padding:12px 12px 10px;
   min-height:calc(100dvh - 113px);
   gap:7px;
 }
 .mondria-dungeon__layout--lobby>.mondria-dungeon__roster{
   padding:56px 13px 16px;
   gap:8px;
   max-height:calc(100dvh - 112px);
 }
 .mondria-dungeon__board-heading{
   min-height:82px;
   margin-bottom:4px;
 }
 .mondria-dungeon__feature{
   min-height:clamp(220px,29.8dvh,280px);
   grid-template-columns:minmax(0,1.06fr) minmax(0,.94fr);
 }
 .mondria-dungeon__feature-scene{
   min-height:clamp(216px,29.2dvh,273px);
 }
 .mondria-dungeon__feature-landscape,
 .mondria-dungeon__feature-illustration{
   min-height:clamp(205px,27.5dvh,260px);
 }
 .mondria-dungeon__feature-content{padding:15px 21px;gap:8px}
 .mondria-dungeon__feature h3{font-size:clamp(28px,2.65vw,44px)}
 .mondria-dungeon__gallery-heading{min-height:42px;margin-top:2px}
 .mondria-dungeon__stage-grid{
   grid-template-columns:repeat(4,minmax(0,1fr));
   grid-auto-rows:clamp(112px,13.5dvh,130px);
   max-height:clamp(278px,35dvh,350px);
   overflow-y:auto;
   gap:8px;
 }
 .mondria-dungeon__stage-choice{
   min-height:0;
   padding:8px 10px;
   border-radius:13px;
 }
 .mondria-dungeon__stage-copy{min-height:54px}
 .mondria-dungeon__stage-name{font-size:clamp(13px,1.02vw,16px)}
 .mondria-dungeon__stage-art{width:56px;height:56px}
 .mondria-dungeon__layout--lobby .mondria-dungeon__mon{
   height:57px;min-height:57px;
 }
 .mondria-dungeon__layout--lobby .mondria-dungeon__party-preview{
   gap:8px;
 }
 .mondria-dungeon__layout--lobby .mondria-dungeon__party-slot{min-height:38px}
}
.mondria-dungeon__layout--lobby .mondria-dungeon__stage-choice::before{
 /* Scene thumbnails are independently authored assets, never the global backdrop. */
 background-size:cover;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__feature-illustration{
 object-position:center center;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__stage-choice[aria-pressed="true"]{
 outline:2px solid #ffe78a;
 outline-offset:-4px;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__roster-options{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
}
@media (max-width:1020px) {
 .mondria-dungeon__layout--lobby .mondria-dungeon__roster-options{
   grid-template-columns:repeat(2,minmax(0,1fr));
 }
}

/* Two framed sections share the expedition board. */
.mondria-dungeon__gallery {
 min-width:0;
 padding:0 8px 5px;
 border:2px solid #b98b46;
 border-radius:14px;
 background:linear-gradient(180deg,#0a2b39,#0e4650);
 box-shadow:inset 0 0 0 1px #f5d98c,0 3px #39291e;
}
.mondria-dungeon__gallery-heading {
 margin:0;
 padding:0 10px 0 0;
 border-top:0;
 background:none;
}
.mondria-dungeon__gallery-heading::before { z-index:1; left:7px; }
.mondria-dungeon__gallery-heading h3 {
 min-height:38px;
 display:flex;
 align-items:center;
 padding:0 30px 3px 48px;
 color:#281c11;
 background:url('/ui/mystery-dungeon/v3/parchment-ribbon.svg') center/100% 100% no-repeat;
 text-shadow:0 1px #fff2c0;
}
.mondria-dungeon__gallery-heading > span { text-align:right; }
.mondria-dungeon__stage-grid {
 scrollbar-gutter:stable;
 padding:8px 6px 8px 4px;
}
.mondria-dungeon__stage-choice {
 border-color:#a5c4bf;
 box-shadow:inset 0 0 0 1px #eaf5dd60,0 3px #031f29;
}
.mondria-dungeon__stage-choice::after {
 background:linear-gradient(180deg,#051e290a 18%,#041b2b77 48%,#041b29f5 94%);
}
.mondria-dungeon__stage-copy { padding-inline-end:clamp(22px,4vw,64px); }
.mondria-dungeon__stage-art { top:auto; bottom:24px; right:7px; }
.mondria-dungeon__stage-choice--locked .mondria-dungeon__stage-lock {
 background:#122e3dea;
 border-color:#e7cc8959;
}
.mondria-dungeon__stage-select h2,
.mondria-dungeon__feature h3 { font-style:italic; }
.mondria-dungeon__feature-content {
 background:radial-gradient(ellipse at 98% 0%,#3f795d88,transparent 42%),
   linear-gradient(135deg,#104c4d,#05262e 85%);
}
.mondria-dungeon__feature-landscape-caption {
 background:linear-gradient(90deg,#082e35f5,#082e35d9);
}
.mondria-dungeon__layout--lobby .mondria-dungeon__feature .mondria-dungeon__start:not(:disabled),
.mondria-dungeon__layout--lobby .mondria-dungeon__rescue-primary:not(:disabled) {
 background:linear-gradient(#fff0ae 0%,#ffd569 17%,#ffbe29 50%,#eda20c 51%,#ffc428 92%);
 border-color:#ffe891;
 box-shadow:inset 0 2px #fffad7,inset 0 -3px #b87408,0 4px #71401c,0 7px 12px #0719229e;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__admission {
 margin-top:auto;
}
@media (min-width:1321px) {
 .mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__header {
   padding-inline:9vw 2.4vw;
   border-bottom-color:transparent;
 }
 .mondria-dungeon__stage-select { display:flex; flex:1; flex-direction:column; }
 .mondria-dungeon__stage-workbench { flex:1; }
 .mondria-dungeon__feature .mondria-dungeon__start { font-size:clamp(17px,1.35vw,23px); }
}
@media (max-width:760px) {
 .mondria-dungeon__layout--lobby .mondria-dungeon__mon { width:100%; }
 .mondria-dungeon__layout--lobby .mondria-dungeon__admission {
   grid-template-columns:minmax(0,1fr);
 }
 .mondria-dungeon__layout--lobby .mondria-dungeon__admission button {
   grid-column:1;
   grid-row:auto;
 }
}
@media (max-width:760px) {
 .mondria-dungeon__layout--lobby .mondria-dungeon__mon { width:100%; }
 .mondria-dungeon__layout--lobby .mondria-dungeon__admission {
   grid-template-columns:minmax(0,1fr);
 }
 .mondria-dungeon__layout--lobby .mondria-dungeon__admission button {
   grid-column:1;
   grid-row:auto;
 }
}
@media (max-width:520px) {
 .mondria-dungeon__gallery { padding-inline:4px; }
 .mondria-dungeon__gallery-heading h3 { padding-right:16px; font-size:14px; }
 .mondria-dungeon__stage-art { width:40px; height:40px; opacity:.86; }
}
`;
