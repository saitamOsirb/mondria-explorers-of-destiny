/** Illustrated finish for the live expedition lobby. */
export const DUNGEON_LOBBY_EXPEDITION_STYLE = String.raw`
.mondria-dungeon:not(.mondria-dungeon--playing) {
 background: #094254 url('/ui/mystery-dungeon/expedition/panorama.webp') center/cover no-repeat;
}
.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__header {
 box-shadow:none;
 border-bottom:0;
}
.mondria-dungeon__layout--lobby {
 --md-parchment: url('/ui/mystery-dungeon/expedition/parchment.webp');
 --md-gold-button: url('/ui/mystery-dungeon/expedition/button-gold.webp');
 --md-teal-button: url('/ui/mystery-dungeon/expedition/button-teal.webp');
}
.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__sub {
 background-image:url('/ui/mystery-dungeon/expedition/parchment.webp');
}
.mondria-dungeon__layout--lobby .mondria-dungeon__board-heading::after,
.mondria-dungeon__layout--lobby .mondria-dungeon__gallery-heading h3,
.mondria-dungeon__layout--lobby .mondria-dungeon__roster-kicker,
.mondria-dungeon__layout--lobby .mondria-dungeon__party-preview h3 {
 background-image:var(--md-parchment);
}
.mondria-dungeon__layout--lobby .mondria-dungeon__board-heading::before,
.mondria-dungeon__layout--lobby .mondria-dungeon__gallery-heading::before {
 background-image:url('/ui/mystery-dungeon/expedition/compass.webp');
}
.mondria-dungeon__layout--lobby > .mondria-dungeon__roster::after {
 width:clamp(67px,6.2vw,104px);
 height:64px;
 background-image:url('/ui/mystery-dungeon/expedition/rescue-banner.webp');
 background-position:right top;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__feature-landscape {
 border:0;
 padding:clamp(9px,1.35vw,22px);
 background:#102f29;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__feature-landscape::after {
 content:'';
 position:absolute;
 z-index:2;
 inset:0;
 pointer-events:none;
 background:url('/ui/mystery-dungeon/expedition/scene-frame.webp') center/100% 100% no-repeat;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__feature-landscape-caption {
 bottom:clamp(10px,1.4vw,23px);
 inset-inline:clamp(9px,1.35vw,22px);
 padding-inline:12px;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__feature-illustration {
 height:clamp(180px,25dvh,246px);
 min-height:0;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__feature .mondria-dungeon__start:not(:disabled),
.mondria-dungeon__layout--lobby .mondria-dungeon__rescue-primary:not(:disabled) {
 /* Nine-slice: 564x169 source, preserve the laurel caps at 30% scale. */
 background:none;
 border:1px solid transparent;
 border-radius:0;
 border-image-source:var(--md-gold-button);
 border-image-slice:60 124 fill;
 border-image-width:18px 37.2px;
 border-image-repeat:stretch;
 box-shadow:none;
 min-height:53px;
 padding-inline:40px;
}
.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__fullscreen,
.mondria-dungeon__layout--lobby .mondria-dungeon__rescue-secondary:not(:disabled),
.mondria-dungeon__layout--lobby .mondria-dungeon__stage-test:not([aria-pressed='true']) {
 /* Nine-slice: 507x171 source, preserve the riveted caps at 25% scale. */
 background:none;
 border:1px solid transparent;
 border-radius:0;
 border-image-source:var(--md-teal-button,url('/ui/mystery-dungeon/expedition/button-teal.webp'));
 border-image-slice:60 88 fill;
 border-image-width:15px 22px;
 border-image-repeat:stretch;
 box-shadow:none;
 min-height:42px;
 padding-inline:26px;
 white-space:normal;
 line-height:1.25;
 overflow-wrap:anywhere;
}
@media(max-width:760px) {
 .mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__fullscreen,
 .mondria-dungeon__layout--lobby .mondria-dungeon__stage-test:not([aria-pressed='true']) {
  border-image-width:12px 17.6px;
  min-height:35px;
  padding-inline:20px;
 }
 .mondria-dungeon__layout--lobby .mondria-dungeon__feature .mondria-dungeon__start:not(:disabled),
 .mondria-dungeon__layout--lobby .mondria-dungeon__rescue-primary:not(:disabled) {
  border-image-width:15px 31px;
  min-height:44px;
  padding-inline:34px;
 }
 .mondria-dungeon:not(.mondria-dungeon--playing) { background-position:52% top; }
 .mondria-dungeon__layout--lobby .mondria-dungeon__feature-illustration { height:190px; }
}
@media (min-width:1321px) {
 .mondria-dungeon__layout--lobby > .mondria-dungeon__play { min-height:0; }
 .mondria-dungeon__stage-grid { max-height:clamp(278px,38dvh,410px); }
}
.mondria-dungeon__layout--lobby .mondria-dungeon__feature-objective,
.mondria-dungeon__layout--lobby .mondria-dungeon__admission p {
 font-size:clamp(12px,.85vw,15px);
}
.mondria-dungeon__layout--lobby .mondria-dungeon__stage-choice small {
 font-size:clamp(11px,.78vw,13px);
}
/* Scenery stays behind live text, independently of the full-screen panorama. */
.mondria-dungeon__layout--lobby .mondria-dungeon__board-heading {
 background:
   linear-gradient(90deg,#06303af5 5%,#073b43ef 34%,#073c4470 62%,#042b35df 100%),
   url('/ui/mystery-dungeon/expedition/panorama.webp') center 32% / cover no-repeat;
}
.mondria-dungeon__layout--lobby .mondria-dungeon__feature-content {
 background:
   url('/ui/mystery-dungeon/expedition/panel-foliage.svg') right center / auto 100% no-repeat,
   linear-gradient(90deg,#06313af8 12%,#063a43e8 55%,#06333ac2),
   url('/ui/mystery-dungeon/expedition/panorama.webp') right 47% / cover no-repeat;
}
@media (max-width:760px) {
 .mondria-dungeon__layout--lobby .mondria-dungeon__feature-content {
   background-size:auto 90%,cover,cover;
 }
}
`;
