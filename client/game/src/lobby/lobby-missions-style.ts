/** Mystery Dungeon lobby stylesheet — isolated responsibility 2/4. */
export const DUNGEON_LOBBY_MISSIONS_STYLE = String.raw`/* --------------------------------------------------------------------------
   01. MISSION HEADER: parchment and compass.                                  */
.mondria-dungeon__stage-select{margin:0;padding:0;border:0;background:none;min-width:0}
.mondria-dungeon__board-heading{position:relative;display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:85px;margin:0 0 6px;padding:8px 8px 7px 91px;background:linear-gradient(90deg,#063943c4,#0b4f52dd 72%,#06394191);border-bottom:1px solid #99a97b70}
.mondria-dungeon__board-heading::before{content:'';position:absolute;left:-12px;top:5px;width:73px;height:73px;background:url('/ui/mystery-dungeon/v3/compass.svg') center/contain no-repeat;filter:drop-shadow(0 4px 2px #001616bb)}
.mondria-dungeon__board-heading::after{content:'';position:absolute;pointer-events:none;left:68px;top:2px;width:295px;height:38px;background:url('/ui/mystery-dungeon/v3/parchment-ribbon.svg') center/100% 100% no-repeat;z-index:0;opacity:.98}
.mondria-dungeon__board-titles{z-index:1;min-width:0}
.mondria-dungeon__board-eyebrow{position:relative;z-index:1;display:block;margin:0 0 6px 15px;color:#33261b;font-size:14px;line-height:1.4;font-weight:1000;letter-spacing:0;text-shadow:0 1px #fff4bd}
.mondria-dungeon__stage-select h2{margin:0;color:#fff0bf;font-family:Georgia,'Trebuchet MS',serif;font-size:clamp(23px,2.6vw,34px);font-weight:1000;line-height:1.12;letter-spacing:-.025em;text-shadow:2px 3px #1c2524,0 0 8px #102a2a}
.mondria-dungeon__stage-select .mondria-dungeon__board-titles p{margin:4px 0 0;color:#e7ede0;font-size:12px;line-height:1.35;text-shadow:0 1px 2px #000}
.mondria-dungeon__stage-test{flex:0 0 auto;z-index:1;min-height:42px;margin:0;padding:8px 15px;border:3px solid #60c7d1;border-radius:24px;background:linear-gradient(#009faa,#056b7c 65%,#034c5b);color:#fff5d4;font-size:12px;font-weight:950;box-shadow:inset 0 2px #92f4f398,0 4px 0 #073039,0 6px 10px #0006}
.mondria-dungeon__stage-test--active{border-color:#ffdc7a;background:linear-gradient(#906929,#5a4824)}
/* --------------------------------------------------------------------------
   02. FEATURED DESTINATION.                                                   */
.mondria-dungeon__stage-workbench{display:flex;flex-direction:column;gap:8px;min-width:0}
.mondria-dungeon__feature{--md-stage-accent:#88a86f;position:relative;isolation:isolate;display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);min-height:254px;overflow:hidden;border:3px solid #d3a65c;border-radius:16px;background:linear-gradient(135deg,#0e4d51,#072b39 64%,#072c37);box-shadow:inset 0 0 0 2px #ffe4a4,0 5px 0 #3a261c,0 7px 14px #0007}
.mondria-dungeon__feature::after{content:'';position:absolute;pointer-events:none;z-index:2;inset:8px;border:1px solid #8cae83a6;border-radius:9px}
.mondria-dungeon__feature-scene{position:relative;min-width:0;min-height:250px;padding:8px 4px 8px 8px;overflow:hidden;background:radial-gradient(circle at 48% 42%,#518c65,#164e50 65%,#0b2732)}
.mondria-dungeon__feature-scene .mondria-dungeon__map-frame{width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:4px;border:3px solid #efc571;border-radius:12px;background:#133c37 url('/ui/mystery-dungeon/v3/forest-feature.webp') center/cover;box-shadow:inset 0 0 0 2px #714e2a,0 2px 3px #052222}
.mondria-dungeon__feature-scene .mondria-dungeon__map-frame::after{inset:5px 5px 27px;border-radius:7px;border:1px solid #ffe09c66;box-shadow:inset 0 0 23px #041c2388}
.mondria-dungeon__feature-scene .mondria-dungeon__map{display:block;width:100%;height:calc(100% - 22px);max-height:230px;object-fit:cover;aspect-ratio:auto;border:0;border-radius:7px;image-rendering:auto;background:transparent}
.mondria-dungeon__feature-scene .mondria-dungeon__map-caption{display:block;margin:0;padding:4px 7px;line-height:1.1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffedc4;background:#0a3740dd;font-size:9px;font-weight:650}
.mondria-dungeon__feature-content{display:flex;flex-direction:column;align-items:flex-start;gap:10px;min-width:0;padding:17px 23px 17px 24px;z-index:1;background:radial-gradient(circle at 90% 3%,#4e947b4d,transparent 30%),linear-gradient(135deg,#0c4550dd,#082b37ef)}
.mondria-dungeon__feature-eyebrow{color:#ffda89;font-size:11px;letter-spacing:.03em;font-weight:850;text-shadow:0 1px #071b24}
.mondria-dungeon__feature h3{margin:0;color:#fff2c7;font-family:Georgia,'Trebuchet MS',serif;font-size:clamp(26px,2.7vw,39px);line-height:1.09;letter-spacing:-.015em;font-weight:1000;text-shadow:2px 3px #0a252e}
.mondria-dungeon__feature p{margin:0;color:#e8f0e5;font-size:13px;line-height:1.4;font-weight:700}
.mondria-dungeon__feature-badges{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.mondria-dungeon__feature-badges span{padding:6px 11px;border:2px solid #6dc8a1;border-radius:24px;background:linear-gradient(#136a61,#0a4a46);color:#fff0bc;font-size:12px;font-weight:950;box-shadow:inset 0 1px #b7fbd344,0 3px #012b2a}
.mondria-dungeon__feature-badges span:nth-child(2){border-color:#74d5dd;background:linear-gradient(#126171,#06434c)}
.mondria-dungeon__feature-badges .mondria-dungeon__feature-locked{border-color:#d5b46d;background:#66482c}
.mondria-dungeon__stage-floor-picker{display:flex;align-items:center;gap:10px;margin:0;color:#ffe2a9;font-size:12px;font-weight:850}
.mondria-dungeon__stage-floor-picker select{min-height:32px;padding:5px 8px;border:2px solid #7eb2aa;border-radius:8px;background:#0e4349;color:#ffe9b7}
.mondria-dungeon__feature .mondria-dungeon__start{align-self:stretch;margin-top:auto;width:100%;min-height:53px;padding:9px 10px;border:3px solid #ffe6a6;border-radius:24px;background:linear-gradient(#ffdd8c 0%,#ffc143 46%,#e79a1c 100%);color:#322216;box-shadow:inset 0 3px #fff7bb88,0 4px 0 #754121,0 6px 13px #000a;text-shadow:0 1px #fff0c1;font-size:17px;font-weight:1000}
.mondria-dungeon__feature .mondria-dungeon__start:hover:not(:disabled){filter:brightness(1.1);transform:translateY(-1px)}
.mondria-dungeon__feature .mondria-dungeon__start:disabled{filter:grayscale(.3);opacity:.7;transform:none;background:linear-gradient(#8a9281,#626d69);color:#fff8e5;box-shadow:none}
.mondria-dungeon__feature .mondria-dungeon__feature-footnote{color:#afdad4;font-size:10px;line-height:1.25;font-weight:600}
/* --------------------------------------------------------------------------
   03. 19 SCENIC STAGE CARDS — authored art, not flattened HTML screenshots.   */
.mondria-dungeon__gallery-heading{position:relative;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:43px;margin-top:4px;padding:4px 12px 4px 52px;border-top:2px solid #caa66b9c;border-bottom:1px solid #8ba16e8c;background:linear-gradient(90deg,#124852,#0d3e47)}
.mondria-dungeon__gallery-heading::before{content:'';position:absolute;left:5px;top:2px;width:37px;height:37px;background:url('/ui/mystery-dungeon/v3/compass.svg') center/contain no-repeat}
.mondria-dungeon__gallery-heading h3{margin:0;color:#ffe5a7;font-family:Georgia,'Trebuchet MS',serif;font-size:19px;font-weight:1000;text-shadow:0 2px #07272c}
.mondria-dungeon__gallery-heading span{color:#efebd4;font-size:11px;font-weight:750}
.mondria-dungeon__stage-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:133px;gap:8px;max-height:288px;overflow:auto;overscroll-behavior:contain;padding:4px 5px 6px 2px;scrollbar-color:#cba963 #1a4649}
.mondria-dungeon__stage-choice{--md-stage-accent:#4fa77a;position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:flex-end;min-width:0;min-height:133px;overflow:hidden;padding:7px 9px;border:2px solid #86aaa9;border-radius:14px;color:#fff5d8;text-align:left;background:#1a4350;box-shadow:inset 0 0 0 1px #eef1d76e,0 3px 0 #092832;transition:transform .13s,border-color .13s,box-shadow .13s}
.mondria-dungeon__stage-choice::before{content:'';position:absolute;z-index:-2;inset:0;background:var(--md-preview-art) center/cover no-repeat,linear-gradient(125deg,#276d58,#143853);filter:saturate(1.20) contrast(1.12)}
.mondria-dungeon__stage-choice::after{content:'';position:absolute;z-index:-1;inset:0;background:linear-gradient(180deg,#092f3b66 0%,transparent 25%,#0b263b55 46%,#061b27ee 78%,#061b27fa 100%)}
.mondria-dungeon__stage-choice:hover{transform:translateY(-2px);border-color:#f5e0a0;box-shadow:inset 0 0 0 2px #ffe3a677,0 5px 0 #072d33}
.mondria-dungeon__stage-choice[aria-pressed='true']{border:3px solid #ffe774;padding:6px 8px;box-shadow:inset 0 0 0 2px #fff8bbd9,0 0 15px #ffe159d9,0 4px 0 #3b4720}
.mondria-dungeon__stage-choice--locked{border-color:#7e9ba5;filter:none}
.mondria-dungeon__stage-choice--locked::after{background:linear-gradient(#122c3b20,#071d28c9 87%)}
.mondria-dungeon__stage-choice--locked .mondria-dungeon__stage-mascot{filter:drop-shadow(1px 3px 1px #0009) saturate(.85)}
.mondria-dungeon__stage-no{position:absolute;z-index:2;top:5px;left:4px;width:48px;height:32px;display:flex;align-items:center;justify-content:center;padding:2px 7px 5px;border:0;background:url('/ui/mystery-dungeon/v3/parchment-ribbon.svg') center/100% 100% no-repeat;color:#2c2019;font-size:15px;font-weight:1000;text-shadow:0 1px #fff2b7}
.mondria-dungeon__stage-lock{position:absolute;z-index:2;top:7px;right:7px;max-width:75%;padding:4px 8px;border:1px solid #f6ca71;border-radius:99px;background:linear-gradient(#d5a75a,#906330);color:#fff9d3;font-size:8px;font-weight:950;line-height:1.2;white-space:normal;text-align:center;text-shadow:0 1px #60442b}
.mondria-dungeon__stage-choice[aria-pressed='true'] .mondria-dungeon__stage-lock{background:linear-gradient(#ffef7f,#ffc72b);color:#2a260b;text-shadow:none}
.mondria-dungeon__stage-lock:empty{display:none}
.mondria-dungeon__stage-art{position:absolute;z-index:0;right:8px;top:17px;display:flex;align-items:center;justify-content:center;width:58px;height:58px}
.mondria-dungeon__stage-mascot{width:100%;height:100%;object-fit:contain;filter:drop-shadow(2px 4px 1px #061723ad)}
.mondria-dungeon__stage-copy{z-index:1;display:flex;flex-direction:column;justify-content:flex-end;gap:1px;min-height:66px;margin-top:auto;padding:0 0 3px}
.mondria-dungeon__stage-name{display:block;font-size:14px;font-weight:1000;line-height:1.12;color:#fff5de;white-space:normal;overflow:visible;text-shadow:1px 2px #07171c,-1px -1px #07171c}
.mondria-dungeon__stage-choice small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:18px;font-size:9px;line-height:1.2;color:#fffcdf;text-shadow:0 1px #030e14}
.mondria-dungeon__stage-meta{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:5px;margin-top:4px;font-size:9px;font-weight:950}
.mondria-dungeon__stage-pill{padding:3px 8px;min-width:32px;text-align:center;border:1px solid #83dbcb;border-radius:100px;background:#043f48e6;color:#fff5be;white-space:nowrap;box-shadow:0 1px #142e33}
.mondria-dungeon__stage-meta .mondria-dungeon__stage-pill:nth-child(2){border-color:#f0c763;color:#ffe398}
.mondria-dungeon__stage-choice[data-stage-index='0']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/tiny-woods.webp')}
.mondria-dungeon__stage-choice[data-stage-index='1']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/thunderwave-cave.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='2']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/mt-steel.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='3']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/sinister-woods.webp')}
.mondria-dungeon__stage-choice[data-stage-index='4']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/silent-chasm.webp')}
.mondria-dungeon__stage-choice[data-stage-index='5']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/mt-thunder.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='6']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/mt-thunder-peak.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='7']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/great-canyon.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='8']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/lapis-cave.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='9']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/mt-blaze.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='10']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/mt-blaze-peak.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='11']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/frosty-forest.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='12']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/frosty-grotto.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='13']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/mt-freeze.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='14']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/mt-freeze-peak.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='15']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/magma-cavern.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='16']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/magma-cavern-pit.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='17']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/sky-tower.webp?v=2')}
.mondria-dungeon__stage-choice[data-stage-index='18']{--md-preview-art:url('/ui/mystery-dungeon/v3/stages/sky-tower-summit.webp?v=2')}
`;
