/** Mystery Dungeon lobby stylesheet — isolated responsibility 3/4. */
export const DUNGEON_LOBBY_ROSTER_STYLE = String.raw`/* --------------------------------------------------------------------------
   04. COMPANION + RESCUE TEAM PARCHMENT.                                      */
.mondria-dungeon__layout--lobby .mondria-dungeon__companion{position:relative;display:flex;align-items:center;gap:14px;min-height:98px;margin:1px 0 3px;padding:10px 13px;border:3px solid #e8c1ff;border-radius:14px;background:radial-gradient(circle at 20% 30%,#9860b0aa,transparent 53%),linear-gradient(118deg,#653a7c,#4c376b);box-shadow:inset 0 0 0 2px #60375a,0 3px 0 #936648,0 5px 9px #76532a88}
.mondria-dungeon__layout--lobby .mondria-dungeon__companion::after{content:'✦';position:absolute;right:12px;top:8px;color:#fff0bb;font-size:19px}
.mondria-dungeon__layout--lobby .mondria-dungeon__companion-art{width:91px;height:80px;flex:0 0 91px;object-fit:contain;filter:drop-shadow(0 6px 2px #2b1e3f)}
.mondria-dungeon__layout--lobby .mondria-dungeon__companion-info{min-width:0;display:flex;flex-direction:column;gap:6px}
.mondria-dungeon__layout--lobby .mondria-dungeon__companion-info span{align-self:flex-start;border-radius:99px;background:#ffcf50;color:#412f12;padding:3px 9px;font-size:9px;font-weight:1000;line-height:1.2}
.mondria-dungeon__layout--lobby .mondria-dungeon__companion-info strong{color:#fff4c5;font-family:Georgia,'Trebuchet MS',serif;font-size:23px;font-weight:1000;line-height:1;text-shadow:1px 2px #2d1f3c}
.mondria-dungeon__layout--lobby .mondria-dungeon__companion-info small{font-size:11px;color:#f4ebf1;font-weight:750}
.mondria-dungeon__roster-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.mondria-dungeon__layout--lobby .mondria-dungeon__mon{display:flex;align-items:center;gap:7px;min-width:0;width:100%;height:57px;min-height:57px;padding:5px 7px;border:2px solid #7c9ba0;border-radius:11px;background:linear-gradient(#24485b,#14354b);color:#fff7db;box-shadow:inset 0 0 0 1px #aac9c85c,0 2px 0 #765c48;transition:filter .13s,border-color .13s}
.mondria-dungeon__layout--lobby .mondria-dungeon__mon:hover{filter:brightness(1.15);border-color:#fce19b}
.mondria-dungeon__layout--lobby .mondria-dungeon__mon[aria-pressed='true']{border-color:#ffe75a;background:linear-gradient(#44865f,#245b48);box-shadow:inset 0 0 0 1px #edff8d,0 0 10px #ecd750}
.mondria-dungeon__layout--lobby .mondria-dungeon__mon img{width:43px;height:43px;flex:0 0 43px;object-fit:contain;filter:drop-shadow(1px 3px #07152199)}
.mondria-dungeon__layout--lobby .mondria-dungeon__mon span{min-width:0}
.mondria-dungeon__layout--lobby .mondria-dungeon__mon strong{font-size:12px;line-height:1.1;color:#fff8dc}
.mondria-dungeon__layout--lobby .mondria-dungeon__mon small{font-size:9px;line-height:1.35;color:#d9eadd}
.mondria-dungeon__layout--lobby .mondria-dungeon__party-preview{position:relative;display:flex;flex-direction:column;gap:8px;margin-top:6px;padding:43px 10px 12px;border:3px solid #ba843d;border-radius:14px;background:linear-gradient(#0c4851,#082a39);box-shadow:inset 0 0 0 2px #f2d07c,0 3px 0 #5a3824,0 5px 9px #60422472;color:#f5efd5}
.mondria-dungeon__layout--lobby .mondria-dungeon__party-preview::after{content:'';position:absolute;right:7px;top:6px;width:16px;height:16px;background:url('/ui/mystery-dungeon/v3/crest.svg') center/contain no-repeat}
.mondria-dungeon__layout--lobby .mondria-dungeon__party-preview h3{position:absolute;left:-13px;right:25px;top:-7px;margin:0;min-height:43px;display:flex;align-items:center;justify-content:center;padding:3px 24px 8px;background:url('/ui/mystery-dungeon/v3/parchment-ribbon.svg') center/100% 100% no-repeat;color:#432717;font-family:Georgia,'Trebuchet MS',serif;font-size:17px;font-weight:1000;text-shadow:0 1px #fff3be}
.mondria-dungeon__layout--lobby .mondria-dungeon__party-slot{display:flex;align-items:center;gap:8px;min-height:37px;padding:6px 10px;border:2px dashed #8cb3b2;border-radius:10px;background:#092d3ddf;color:#e7f3e8;font-size:12px;font-weight:800}
.mondria-dungeon__layout--lobby .mondria-dungeon__party-slot--picked{border:2px solid #ffe769;background:linear-gradient(#29734c,#115341);box-shadow:inset 0 0 0 1px #a6ff8a,0 0 8px #a9d952}
.mondria-dungeon__layout--lobby .mondria-dungeon__party-slot img{width:28px;height:28px;flex:0 0 28px;object-fit:contain}
.mondria-dungeon__layout--lobby .mondria-dungeon__party-label{margin:0;color:#f0f8e5;font-size:11px;line-height:1.4}
.mondria-dungeon__rescue-actions{display:flex;align-items:stretch;gap:8px;flex-wrap:wrap;margin:4px 0 0}
.mondria-dungeon__layout--lobby .mondria-dungeon__rescue-actions button{flex:1;min-width:130px;min-height:50px;padding:9px 8px;font-weight:1000;font-size:12px;line-height:1.2}
.mondria-dungeon__rescue-primary{padding:8px 12px;border:3px solid #ffe5a0;border-radius:14px;background:linear-gradient(#ffe68c,#f4b02c 64%,#d08318);color:#322414;font-size:12px;font-weight:1000;box-shadow:inset 0 2px #fff6bba1,0 3px #7a3f23;text-shadow:0 1px #fff0a7}
.mondria-dungeon__rescue-secondary{padding:8px 12px;border:3px solid #7de5db;border-radius:14px;background:linear-gradient(#138b94,#086477 66%,#064452);color:#fff6d4;font-size:12px;font-weight:950;box-shadow:inset 0 2px #d0fff16e,0 3px #033644;text-shadow:0 1px #062d3b}
.mondria-dungeon__rescue-primary:hover:not(:disabled),.mondria-dungeon__rescue-secondary:hover:not(:disabled){filter:brightness(1.13)}
.mondria-dungeon__rescue-target{flex:1;min-width:110px;max-width:180px;min-height:38px;padding:7px 10px;border:2px solid #b5e0ce;border-radius:8px;background:#113d49;color:#fff2ca;font:inherit}
.mondria-dungeon__rescue-invitation{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:8px;border:1px solid #abbe9c;border-radius:8px;background:#14535a;color:#fff1c8;font-size:11px}
.mondria-dungeon__rescue-ready{margin:0;padding:10px;border:2px solid #cfdf8b;border-radius:11px;background:#30684e;color:#fff9cf;font-size:12px;font-weight:850}
.mondria-dungeon__lobby-status{padding:9px;border:1px solid #eab665;border-radius:8px;background:#6d4b2e;color:#fff0bf;font-size:12px}
/* 05. BOTTOM ADMISSION ROW, context messages and gamepad focus. */
.mondria-dungeon__layout--lobby .mondria-dungeon__admission{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;margin-top:5px;padding:10px 12px;border:2px solid #86a793;border-radius:11px;background:linear-gradient(#19414b,#092b37);box-shadow:inset 0 0 0 1px #536b5f}
.mondria-dungeon__layout--lobby .mondria-dungeon__admission p{grid-column:1;margin:0;color:#e4efdc;font-size:11px;line-height:1.4}
.mondria-dungeon__layout--lobby .mondria-dungeon__admission button{grid-column:2;grid-row:1;min-height:38px;padding:7px 16px;border:2px solid #cfff92;border-radius:10px;background:linear-gradient(#7fbd49,#2c8325);color:#fffed8;font-size:12px;font-weight:1000;text-shadow:0 1px #1f5718;box-shadow:inset 0 1px #edffe4a9}
.mondria-dungeon__layout--lobby .mondria-dungeon__admission .mondria-dungeon__message{grid-column:1/-1;color:#ffd78c;font-size:11px}
.mondria-dungeon__body--lobby>.mondria-dungeon__note{max-width:1565px;margin:8px auto 0;color:#fff0cf;font-size:10px;opacity:.86}
.mondria-dungeon button:focus-visible{outline:3px solid #fff2a0;outline-offset:3px}
.mondria-dungeon button:disabled{cursor:not-allowed}
`;
