// Compile the installed Pixi package and its CSP polyfill into ONE module
// instance. No CDN, no unsafe-eval directive, no second UMD Pixi instance.
import {createRequire} from "node:module";
import {join} from "node:path";
import {readFile} from "node:fs/promises";
export const PIXI_ENTRY='import "pixi.js/unsafe-eval"; export * from "pixi.js";';
export async function buildPreviewPixi(clientRoot,requireClient=createRequire(join(clientRoot,"package.json"))){
 // Explorers already distributes a single CSP-safe Pixi bundle. The standalone
 // client does not install pixi.js; reuse its checked-in bundle in that case.
 try { requireClient.resolve("pixi.js"); }
 catch (error) {
  if (error.code !== "MODULE_NOT_FOUND") throw error;
  return readFile(join(clientRoot,"public/dungeon/awakening/pixi-csp.mjs"));
 }
 const requireVite=createRequire(requireClient.resolve("vite"));
 const esbuild=requireVite("esbuild");
 const result=await esbuild.build({
  stdin:{contents:PIXI_ENTRY,resolveDir:clientRoot,sourcefile:"mondria-pixi-csp.mjs",loader:"js"},
  absWorkingDir:clientRoot,bundle:true,write:false,format:"esm",platform:"browser",
  target:"es2022",minify:true,splitting:false,legalComments:"inline",logLevel:"warning",
  define:{"process.env.NODE_ENV":'"production"'},
 });
 if(result.outputFiles.length!==1)throw Error("Expected one self-contained Pixi CSP module");
 return result.outputFiles[0].contents;
}

export async function buildPreviewModule(clientRoot,entry,requireClient=createRequire(join(clientRoot,"package.json"))){
 const esbuild=createRequire(requireClient.resolve("vite"))("esbuild");
 const result=await esbuild.build({entryPoints:[entry],absWorkingDir:clientRoot,bundle:true,write:false,format:"esm",platform:"browser",target:"es2022",splitting:false,logLevel:"warning"});
 if(result.outputFiles.length!==1)throw Error("Expected one browser module");
 return result.outputFiles[0].contents;
}
