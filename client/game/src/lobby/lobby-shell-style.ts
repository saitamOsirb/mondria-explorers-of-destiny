/** Mystery Dungeon lobby stylesheet — isolated responsibility 1/4. */
export const DUNGEON_LOBBY_SHELL_STYLE = String.raw`
/* --------------------------------------------------------------------------
   00. GAME WORLD AND SHELL: the lobby is a real fullscreen video-game scene.
   All selectors are scoped to --lobby so tactical dungeon HUD is untouched.
   -------------------------------------------------------------------------- */
.mondria-dungeon{--md-cream:#fff4c9;--md-gold:#ffcc6b;--md-teal:#0a4650;--md-rim:#dfae5e;--md-navy:#102e3f;--md-asset:'/ui/mystery-dungeon/v3/';isolation:isolate;background:#0a2a30;color:#fff5d8}
.mondria-dungeon:not(.mondria-dungeon--playing){
 /* Neutral fallback only; the authored scenery layers belong to lobby-assets-style. */
 background-color:#81c8d5;
}

.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing){position:relative;z-index:1;background:transparent}
.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__header{position:relative;isolation:isolate;flex:0 0 96px;min-height:96px;padding:10px clamp(18px,3.8vw,74px);border-bottom:5px solid #e4aa55;background:linear-gradient(180deg,#07384025,#0b32463a);box-shadow:inset 0 -2px #ffe4a1,0 5px 0 #2a1f1a,0 10px 24px #051c2255;z-index:10}
.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__brand{gap:12px;filter:drop-shadow(0 3px 2px #0d1b1dbb)}
.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__brand>img{width:66px;height:68px;object-fit:contain;filter:drop-shadow(0 2px #5d321d) drop-shadow(0 0 8px #f2e7bc)}
.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) h1{margin:0;color:#ffecb9;font-family:Georgia,Georgia,'Trebuchet MS',serif;font-weight:950;font-size:clamp(25px,2.9vw,42px);line-height:1;letter-spacing:.012em;text-shadow:2px 3px 0 #5d2b18,-1px -1px #4c2519,0 0 7px #151d1e}
.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__tag{display:none}
.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__sub{display:inline-block;min-width:280px;margin-top:5px;padding:3px 25px 6px;color:#412519;font-size:15px;line-height:1.2;font-weight:950;text-align:center;text-shadow:0 1px #fff5d7;background:url('/ui/mystery-dungeon/v3/parchment-ribbon.svg') center/100% 100% no-repeat;transform:translateX(-15px)}
.mondria-dungeon__header-actions{display:flex;align-items:center;justify-content:flex-end;gap:11px;flex-wrap:wrap}
.mondria-dungeon__fullscreen,.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__close{min-height:46px;padding:8px 17px;color:#fff5d8;border:3px solid #80d6df;border-radius:25px;background:linear-gradient(#248f9e,#035b6d 56%,#06404e);font-size:13px;font-weight:950;text-shadow:0 2px #073944;box-shadow:inset 0 2px #bafaff99,0 4px 0 #051c2b,0 7px 12px #0007}
.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__close{border-color:#e8c27c;background:linear-gradient(#31616b,#153647 65%,#152838)}
.mondria-dungeon__fullscreen:hover,.mondria-dungeon__shell:not(.mondria-dungeon__shell--playing) .mondria-dungeon__close:hover{filter:brightness(1.14)}
.mondria-dungeon .mondria-dungeon__body--lobby:not(.mondria-dungeon__body--playing){position:relative;isolation:isolate;min-height:0;overflow:auto;overscroll-behavior:contain;padding:clamp(14px,1.4vw,24px) clamp(12px,2.2vw,42px) 25px;background:transparent;scrollbar-color:#c59b62 #19444b}
.mondria-dungeon__body--lobby::after{content:none}
.mondria-dungeon__layout--lobby{display:grid;grid-template-columns:minmax(0,1fr) minmax(350px,26%);align-items:start;gap:clamp(12px,1.4vw,22px);width:100%;max-width:none;margin:0 auto}
.mondria-dungeon__layout--lobby>.mondria-dungeon__play{order:0;position:relative;isolation:isolate;min-width:0;min-height:max(650px,calc(100dvh - 160px));padding:15px 14px 12px;gap:8px;border:4px solid #ab713c;border-radius:19px;background:linear-gradient(165deg,#0c5356ef,#0a3e45f2 55%,#0a2837e9);box-shadow:inset 0 0 0 2px #f4ce7d,inset 0 0 0 6px #0b383d,0 4px 0 #33261b,0 15px 34px #00181bbb}
.mondria-dungeon__layout--lobby>.mondria-dungeon__play::before{content:'';position:absolute;pointer-events:none;inset:9px;border:1px solid #ccad65;border-radius:9px;opacity:.55;z-index:-1}
.mondria-dungeon__layout--lobby>.mondria-dungeon__roster{order:1;position:sticky;top:0;min-width:0;max-height:calc(100dvh - 130px);overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column;gap:9px;padding:62px 17px 19px;border:5px solid #7c4b2b;border-radius:17px;background:#f4dfa8 url('/ui/mystery-dungeon/v3/parchment-panel.svg') center/100% 100% no-repeat;color:#3e2a1a;box-shadow:inset 0 0 0 3px #ffe5ad,0 6px 0 #432518,0 17px 36px #001a20a1;scrollbar-color:#9a6f45 #e6c58b}
.mondria-dungeon__layout--lobby>.mondria-dungeon__roster::before{content:'';position:absolute;z-index:0;inset:0 0 auto;height:41px;background:url('/ui/mystery-dungeon/v3/wood-crossbar.svg') center top/100% 42px no-repeat;pointer-events:none}
.mondria-dungeon__layout--lobby>.mondria-dungeon__roster::after{content:'';position:absolute;z-index:1;pointer-events:none;top:0;right:4px;width:70px;height:93px;background:url('/ui/mystery-dungeon/v3/crest.svg') center/contain no-repeat;filter:drop-shadow(1px 5px 3px #442b1baa)}
.mondria-dungeon__layout--lobby .mondria-dungeon__roster-kicker{position:relative;z-index:1;align-self:flex-start;display:flex;align-items:center;justify-content:center;min-width:230px;min-height:43px;max-width:calc(100% - 40px);margin:-49px 0 2px -5px;padding:8px 30px 10px 24px;color:#3c2419;font-size:16px;font-weight:1000;line-height:1.1;letter-spacing:0;text-align:center;text-shadow:0 1px #fff4c7;background:url('/ui/mystery-dungeon/v3/parchment-ribbon.svg') center/100% 100% no-repeat;filter:drop-shadow(0 3px 2px #452b1a99)}
.mondria-dungeon__layout--lobby .mondria-dungeon__roster-info{margin:0 0 4px;color:#3e3124;font-size:12px;text-align:center;font-weight:750;line-height:1.3}
`;
