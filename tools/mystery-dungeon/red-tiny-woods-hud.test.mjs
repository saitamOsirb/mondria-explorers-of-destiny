import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
const html=await readFile(new URL("./red-tiny-woods.html",import.meta.url),"utf8");
test("retro HUD preserves single element IDs and hides submenus by default",()=>{
 const ids=[...html.split('<script type="module">')[0].matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 for(const id of ["hud","host","minimap","menu","command-root","command-moves","command-items","command-settings","fatal","controls","pad"])assert.ok(ids.includes(id),id);
 for(const id of ["moves","items","settings"])assert.match(html,new RegExp('id="command-'+id+'" class="menu-page" hidden'));
 assert.doesNotMatch(html,/id="sound-toggle"|modeButtons/);
});
test("browser module has valid JavaScript syntax",()=>{
 const code=html.match(/<script type="module">([\s\S]+)<\/script>/)[1];
 const result=spawnSync(process.execPath,["--input-type=module","--check"],{input:code,encoding:"utf8"});
 assert.equal(result.status,0,result.stderr);
});

test("compact team HUD retains member stats at 190px with smaller portraits",()=>{
 const css=html.split("/* Compact per-member cards")[1].split("</style>")[0];
 assert.match(css,/#hud\{width:min\(190px,/);
 assert.match(css,/--portrait-size:22px/);
 assert.match(css,/\.meter\{height:4px/);
 assert.match(css,/width:min\(170px,/);
 for(const id of ["level-value","exp-value","hp-value","belly-value","partner-level","partner-next","online-team"])
  assert.ok(html.includes('id="'+id+'"'),id);
});

test("unexplored and deep wall cells use only the decorative texture, not hidden DTEF terrain",()=>{
 assert.match(html,/const fog=cell==="\?"\|\|cell==="#"&&dungeonWallProximity\(rows,x,y\)===0/);
 assert.match(html,/if\(fog&&backdropCtx\)quads\.push\(\{image:backdrop,\.\.\.forestBackdropSource\(x,y\)/);
 assert.match(html,/if\(!fog&&ready\)\{const rule=dtefRuleIndex\(rows,x,y\)/);
 assert.match(html,/const visible=p=>inCamera\(p\)&&\["\.",">"\]\.includes\(view\.floor\.rows\[p\.y\]\?\.\[p\.x\]\)/);
});
