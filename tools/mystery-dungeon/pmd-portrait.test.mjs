import test from "node:test";
import assert from "node:assert/strict";
import {portraitFrame} from "./pmd-portrait.mjs";
function fixture(){
 const images=[],draws=[];
 const node=()=>({children:[],setAttribute(){},append(x){this.children.push(x);},replaceChildren(...x){this.children=x;},getContext(){return {drawImage(...args){draws.push(args);}};}});
 return {images,draws,doc:{createElement:node},makeImage:()=>{const img=node();images.push(img);return img;}};
}
test("portrait stays inside frame and uses original image",()=>{
 const f=fixture(),p=portraitFrame({id:12,name:"Butterfree",...f});
 assert.equal(p.className,"pmd-portrait");assert.equal(f.images[0].src,"/portrait/12.png");
 f.images[0].naturalWidth=f.images[0].naturalHeight=40;f.images[0].onload();
 assert.equal(p.children[0].children[0],f.images[0]);
});
test("missing portrait renders one idle frame, never the entire atlas",()=>{
 const f=fixture(),p=portraitFrame({id:12,idle:{width:32,height:32},...f});
 f.images[0].onerror();assert.equal(f.images[1].src,"/awakening-sprite/12.png");
 f.images[1].naturalWidth=128;f.images[1].naturalHeight=256;f.images[1].onload();
 assert.deepEqual(f.draws[0].slice(1),[0,0,32,32,0,0,32,32]);
 assert.equal(p.children[0].children[0].width,32);
});
