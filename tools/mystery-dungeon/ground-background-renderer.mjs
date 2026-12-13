import { deflateSync } from "node:zlib";
import { decodeGroundChunkMap, decodeGroundCollision } from "./red-rom-reader.mjs";

const TILE_PIXELS = 8;
const TILE_BYTES = 32;

/** Read the BPL palette without synthesizing colours or artwork. Index zero
 * is transparent; each GBA palette stores its remaining 15 RGBX colours. */
export function decodeGroundPalettes(bpl) {
  if (!Buffer.isBuffer(bpl) || bpl.length < 4)
    throw new Error("Invalid BPL palette header");
  const count = bpl.readUInt16LE(0);
  if (!count || count > 16 || bpl.length < 4 + count * 15 * 4)
    throw new Error("BPL palette count or length is invalid");
  return Array.from({ length: count }, (_, palette) =>
    Array.from({ length: 16 }, (_, color) => {
      if (!color) return [0, 0, 0, 0];
      const at = 4 + (palette * 15 + color - 1) * 4;
      return [bpl[at], bpl[at + 1], bpl[at + 2], 255];
    }));
}

/** BPL animated palette records: one signed duration/count pair per
 * palette followed by fifteen RGBX colours per frame. Reference:
 * pret/pmd-red include/structs/str_ground_bg.h and src/ground_bg.c. */
export function decodeGroundPaletteAnimations(bpl) {
  const palettes=decodeGroundPalettes(bpl);
  const flag=bpl.readInt16LE(2);
  const base=4+palettes.length*60;
  if(!flag)return {flag,bytesConsumed:base,animations:[]};
  let cursor=base+palettes.length*4;
  if(cursor>bpl.length)throw new Error("Truncated BPL animation specifications");
  const animations=[];
  for(let palette=0;palette<palettes.length;palette++){
    const durationTicks=bpl.readInt16LE(base+palette*4);
    const count=bpl.readInt16LE(base+palette*4+2);
    if(count<0||cursor+count*60>bpl.length)
      throw new Error("Invalid BPL animation frame count for palette "+palette);
    if(!count)continue;
    const frames=Array.from({length:count},()=>{
      const colors=[[0,0,0,0]];
      for(let i=0;i<15;i++){
        colors.push([...bpl.subarray(cursor,cursor+4)]);
        cursor+=4;
      }
      return colors;
    });
    animations.push({palette,durationTicks,frameCount:count,framesRgbx:frames});
  }
  return {flag,bytesConsumed:cursor,animations};
}

/** European B24P BPC encoding: byte runs with a two-value history,
 * then independent NRL high/low planes of the metatile words.
 * Format reference: bit-wmike/pmd-red-Vita, port/host_assets.c (UnpackEuTiles).
 * Unlike the reference loader, reject incomplete/overlong runs rather than
 * padding missing data. The directory length is an upper bound. */
export function unpackEuropeanGroundBpc(input) {
  if (!Buffer.isBuffer(input) || input.length < 16)
    throw new Error("Truncated EU BPC header");
  const w=input.readUInt16LE(0), h=input.readUInt16LE(2);
  const tiles=input.readUInt16LE(4), chunks=input.readUInt16LE(14);
  if (w!==h || ![2,3].includes(w) || tiles<1 || tiles>1024 || chunks<1 || chunks>4096)
    throw new Error("Invalid EU BPC dimensions");
  const tileBytes=(tiles-1)*32, words=(chunks-1)*w*h;
  const raw=Buffer.alloc(16+tileBytes+words*2);
  input.copy(raw,0,0,16);
  let pos=16;
  const byte=()=>{
    if(pos>=input.length) throw new Error("Truncated EU BPC stream at "+pos);
    return input[pos++];
  };
  const check=(n,remaining,stage)=>{
    if(n>remaining) throw new Error("EU BPC "+stage+" run exceeds declared size at "+pos);
  };
  let out=16, recent=0, older=0;
  while(out<16+tileBytes){
    const op=byte();
    let n, value;
    if(op<0x80){
      if(op===0x7e) n=byte()+1;
      else if(op===0x7f) {const low=byte(); n=low+256*byte()+1;}
      else n=op+1;
      check(n,16+tileBytes-out,"literal");
      if(pos+n>input.length) throw new Error("Truncated EU BPC literal");
      input.copy(raw,out,pos,pos+n); pos+=n;
    } else {
      if(op<0xc0){
        n=op===0xbf?byte()+1:op-0x80+1;
        value=byte();
        if(value!==recent){older=recent;recent=value;}
      } else {
        n=(op&31)===31?byte()+1:(op&31)+1;
        value=op<0xe0?recent:older;
        if(op>=0xe0){older=recent;recent=value;}
      }
      check(n,16+tileBytes-out,"tile");
      raw.fill(value,out,out+n);
    }
    out+=n;
  }
  if(pos%2) byte(); // alignment byte; not part of the NRL planes
  for(const plane of [1,0]){
    let cell=0;
    while(cell<words){
      const op=byte();
      const n=op<0x80?op+1:(op&63)+1;
      check(n,words-cell,"metatile");
      if(op<0x80){cell+=n;continue;}
      if(op<0xc0){
        const v=byte();
        for(let j=0;j<n;j++) raw[16+tileBytes+2*(cell++)+plane]=v;
      } else {
        for(let j=0;j<n;j++) raw[16+tileBytes+2*(cell++)+plane]=byte();
      }
    }
  }
  return {raw, bytesConsumed:pos};
}

/**
 * GBA BPC stores raw 4bpp tiles and u16 chunk entries (pret/pmd-red ground_bg.c).
 * Archive pointer distances are upper bounds, not exact resource lengths.
 */
export function decodeRawGroundBpc(bpc) {
  if (!Buffer.isBuffer(bpc) || bpc.length < 16)
    throw new Error("Invalid BPC header");
  const chunkWidth = bpc.readUInt16LE(0);
  const chunkHeight = bpc.readUInt16LE(2);
  const tileCount = bpc.readUInt16LE(4);
  const chunkCount = bpc.readUInt16LE(14);
  if (![2, 3].includes(chunkWidth) || chunkWidth !== chunkHeight ||
      tileCount < 1 || tileCount > 1024 || chunkCount < 1 || chunkCount > 4096)
    throw new Error("Unsupported BPC dimensions");
  const tileDataEnd = 16 + (tileCount - 1) * TILE_BYTES;
  const chunkBytes = (chunkCount - 1) * chunkWidth * chunkHeight * 2;
  if (bpc.length < tileDataEnd + chunkBytes)
    throw new Error(`Truncated BPC: need ${tileDataEnd + chunkBytes}, got ${bpc.length}; tiles=${tileCount}, chunks=${chunkCount}`);
  const chunks = [Array(chunkWidth * chunkHeight).fill(0)];
  let at = tileDataEnd;
  for (let c = 1; c < chunkCount; c++) {
    const cells = [];
    for (let n = 0; n < chunkWidth * chunkHeight; n++) {
      const value = bpc.readUInt16LE(at);
      at += 2;
      cells.push({ tileId: value & 0x3ff, flipX: Boolean(value & 0x400),
        flipY: Boolean(value & 0x800), palette: value >>> 12 });
    }
    chunks.push(cells);
  }
  return { chunkWidth, chunkHeight, tileCount, chunkCount,
    tileData: bpc.subarray(16, tileDataEnd), chunks,
    bytesConsumed: tileDataEnd + chunkBytes,
    animatedTileCounts: Array.from({length:4},(_,i)=>bpc.readUInt16LE(6+i*2)) };
}

/** Compose real ground tile pixels with tile flips and palette selection.
 * RGBA format stays independent from PNG compression and browser rendering. */
export function renderGroundPixels(bpl, rawBpc, bma, layout = null, animations = [], {packedEuropean=false} = {}) {
  const palettes = decodeGroundPalettes(bpl);
  const unpacked = packedEuropean ? unpackEuropeanGroundBpc(rawBpc) : null;
  const tiles = decodeRawGroundBpc(unpacked?.raw ?? rawBpc);
  const map = layout ?? decodeGroundChunkMap(bma);
  const collision = layout ? layout.collisionLayers[0] ?? null : decodeGroundCollision(bma, map);
  const matrices = layout ? layout.chunkLayers : [map.chunkIndices];
  const tileParts = [tiles.tileData];
  const animationSlots = [];
  let firstTileId = tiles.tileCount;
  for (const [slot,count] of tiles.animatedTileCounts.entries()) {
    if (!count) continue;
    const bpa = animations[slot];
    if (!bpa || bpa.length < 4) throw new Error(`Missing BPA slot ${slot+1} (${count} tiles)`);
    const tileCount = bpa.readUInt16LE(0), frames = bpa.readUInt16LE(2);
    const start = 4 + frames * 4;
    if (tileCount !== count || !frames || bpa.length < start + count * TILE_BYTES * frames)
      throw new Error(`Invalid BPA slot ${slot+1}: tiles=${tileCount}, frames=${frames}, expected=${count}`);
    const frameBytes=count*TILE_BYTES;
    animationSlots.push({slot:slot+1,firstTileId,tileCount:count,
      animated:slot<2,durations:Array.from({length:frames},(_,i)=>bpa.readUInt32LE(4+i*4)),
      frames:Array.from({length:frames},(_,i)=>bpa.subarray(start+i*frameBytes,start+(i+1)*frameBytes))});
    firstTileId+=count;
    tileParts.push(bpa.subarray(start,start+frameBytes));
  }
  const tileData = Buffer.concat(tileParts);
  if (tiles.chunkWidth !== (layout?.chunkWidth ?? map.widthTiles / map.widthChunks) ||
      tiles.chunkHeight !== (layout?.chunkHeight ?? map.heightTiles / map.heightChunks))
    throw new Error("BPC and BMA chunk geometry differs");
  const width = map.widthTiles * TILE_PIXELS;
  const height = map.heightTiles * TILE_PIXELS;
  const rgba = Buffer.alloc(width * height * 4);
  for (const matrix of [...matrices].reverse()) {
  for (let chunkY = 0; chunkY < map.heightChunks; chunkY++) {
    for (let chunkX = 0; chunkX < map.widthChunks; chunkX++) {
      const chunkId = matrix[chunkY][chunkX];
      if (chunkId >= tiles.chunkCount)
        throw new Error("BMA references a missing BPC chunk");
      const chunk = tiles.chunks[chunkId];
      for (let localY = 0; localY < tiles.chunkHeight; localY++) {
        for (let localX = 0; localX < tiles.chunkWidth; localX++) {
          const entry = chunk[localY * tiles.chunkWidth + localX];
          if (!entry || typeof entry === "number") continue;
          const { tileId, flipX, flipY, palette } = entry;
          if (!tileId) continue;
          if (tileId > tileData.length / TILE_BYTES || palette >= palettes.length)
            throw new Error(`Invalid BPC tile index or palette: tile=${tileId}, palette=${palette}, tiles=${tileData.length/TILE_BYTES}, palettes=${palettes.length}`);
          const tileStart = (tileId - 1) * TILE_BYTES;
          const tileX = (chunkX * tiles.chunkWidth + localX) * TILE_PIXELS;
          const tileY = (chunkY * tiles.chunkHeight + localY) * TILE_PIXELS;
          for (let py = 0; py < TILE_PIXELS; py++) {
            for (let px = 0; px < TILE_PIXELS; px++) {
              const sourceX = flipX ? TILE_PIXELS - 1 - px : px;
              const sourceY = flipY ? TILE_PIXELS - 1 - py : py;
              if (tileX + px >= width || tileY + py >= height) continue;
              const byte = tileData[tileStart + sourceY * 4 + (sourceX >>> 1)];
              const colorIndex = (sourceX & 1) ? byte >>> 4 : byte & 0x0f;
              if (!colorIndex) continue;
              const [r, g, b, a] = palettes[palette][colorIndex];
              const at = ((tileY + py) * width + tileX + px) * 4;
              rgba[at] = r;
              rgba[at + 1] = g;
              rgba[at + 2] = b;
              rgba[at + 3] = a;
            }
          }
        }
      }
    }
  }
  }
  return { width, height, rgba, collision, graphicSource:{palettes,tiles,tileData,animationSlots}, bpcEncoding: packedEuropean ? "eu-packed" : "raw", bpcBytesConsumed: unpacked?.bytesConsumed ?? tiles.bytesConsumed };
}

/** Build an editable atlas of 8x8 palette-resolved tiles and layer GIDs.
 * The base atlas preserves one entry per used ROM tile/palette pair.
 * Tiled flip bits preserve the original BPC cell transforms. Frame atlas
 * entries are appended independently, so animated tiles keep stable IDs.
 * Layer composition is checked byte-for-byte against renderGroundPixels. */
export function buildGroundGraphicAtlas(render,layout) {
  const {palettes,tiles,tileData,animationSlots}=render.graphicSource;
  const entries=[],byKey=new Map(),animated=[];
  function addTile(tileId,palette,bytes,frame=0){
    const id=entries.length;
    entries.push({id,tileId,palette,frame,bytes});
    return id;
  }
  function gid(entry){
    if(!entry||typeof entry==="number"||!entry.tileId)return 0;
    const {tileId,palette,flipX,flipY}=entry;
    if(tileId>tileData.length/TILE_BYTES||palette>=palettes.length)
      throw new Error("Invalid graphic atlas tile/palette");
    const key=tileId+":"+palette;
    if(!byKey.has(key)){
      const start=(tileId-1)*TILE_BYTES;
      const id=addTile(tileId,palette,tileData.subarray(start,start+TILE_BYTES));
      byKey.set(key,id);
      const slot=animationSlots.find(a=>tileId>=a.firstTileId&&tileId<a.firstTileId+a.tileCount);
      if(slot){
        const local=(tileId-slot.firstTileId)*TILE_BYTES;
        const frames=[id];
        for(let i=1;i<slot.frames.length;i++)
          frames.push(addTile(tileId,palette,slot.frames[i].subarray(local,local+TILE_BYTES),i));
        animated.push({id,slot:slot.slot,tileId,palette,animated:slot.animated,
          frameTileIds:frames,durationTicks:slot.durations});
      }
    }
    return ((byKey.get(key)+1)|(flipX?0x80000000:0)|(flipY?0x40000000:0))>>>0;
  }
  // BMA layer zero is topmost in the existing renderer.
  const layers=layout.chunkLayers.map((matrix,index)=>{
    const data=Array(layout.widthTiles*layout.heightTiles).fill(0);
    for(let cy=0;cy<layout.heightChunks;cy++)for(let cx=0;cx<layout.widthChunks;cx++){
      const chunk=tiles.chunks[matrix[cy][cx]];
      if(!chunk)throw new Error("BMA references absent metatile");
      for(let y=0;y<tiles.chunkHeight;y++)for(let x=0;x<tiles.chunkWidth;x++){
        const tx=cx*tiles.chunkWidth+x,ty=cy*tiles.chunkHeight+y;
        if(tx<layout.widthTiles&&ty<layout.heightTiles)
          data[ty*layout.widthTiles+tx]=gid(chunk[y*tiles.chunkWidth+x]);
      }
    }
    return {sourceLayer:index,data};
  });
  const columns=Math.min(128,Math.max(1,entries.length));
  const rows=Math.max(1,Math.ceil(entries.length/columns));
  const width=columns*8,height=rows*8;
  if(width*height*4>64*1024*1024)throw new Error("Graphic atlas exceeds memory limit");
  const rgba=Buffer.alloc(width*height*4);
  for(const {id,palette,bytes} of entries){
    if(bytes.length!==TILE_BYTES)throw new Error("Truncated graphic atlas tile");
    const sx=id%columns*8,sy=Math.floor(id/columns)*8;
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      const b=bytes[y*4+(x>>>1)],color=x&1?b>>>4:b&15;
      if(!color)continue;
      const p=((sy+y)*width+sx+x)*4;
      rgba.set(palettes[palette][color],p);
    }
  }
  const compose=Buffer.alloc(render.rgba.length);
  const layerImages=[];
  for(const layer of [...layers].reverse()){
    const pixels=Buffer.alloc(render.rgba.length);
    for(let ty=0;ty<layout.heightTiles;ty++)for(let tx=0;tx<layout.widthTiles;tx++){
      const word=layer.data[ty*layout.widthTiles+tx];
      if(!word)continue;
      const id=(word&0x0fffffff)-1;
      const sx=id%columns*8,sy=Math.floor(id/columns)*8;
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const ax=sx+(word&0x80000000?7-x:x),ay=sy+(word&0x40000000?7-y:y);
        const from=(ay*width+ax)*4;
        if(!rgba[from+3])continue;
        const to=((ty*8+y)*render.width+tx*8+x)*4;
        rgba.copy(pixels,to,from,from+4);
        rgba.copy(compose,to,from,from+4);
      }
    }
    layerImages.push({sourceLayer:layer.sourceLayer,png:encodeGroundPng(render.width,render.height,pixels)});
  }
  if(!compose.equals(render.rgba))throw new Error("Editable atlas pixels differ from original render");
  const tileProperties=entries.map(({id,tileId,palette,frame})=>({id,properties:[
    {name:"romTileId",type:"int",value:tileId},
    {name:"romPalette",type:"int",value:palette},
    {name:"bpaFrame",type:"int",value:frame}]}));
  for(const a of animated){
    if(a.animated&&a.frameTileIds.length>1)
      tileProperties[a.id].animation=a.frameTileIds.map((tileid,i)=>({tileid,
        // The original timer is post-decremented. Tiled requires milliseconds.
        duration:Math.max(1,Math.round((a.durationTicks[i]+1)*1000/60))}));
  }
  const tileset={type:"tileset",version:"1.10",tiledversion:"1.11.2",
    name:"Original ROM ground tiles",image:"tileset-original.png",
    imagewidth:width,imageheight:height,tilewidth:8,tileheight:8,
    columns,tilecount:Math.max(1,entries.length),margin:0,spacing:0,tiles:tileProperties};
  return {tileset,atlas:encodeGroundPng(width,height,rgba),layers,layerImages,
    tileIndices:entries.length?Buffer.concat(entries.map(e=>e.bytes)):Buffer.alloc(32),
    palettes,animations:{timing:"ROM ticks; Tiled approximates 60 updates/sec (post-decrement +1)",
      slots:animationSlots.map(({frames,...a})=>({...a,frameCount:frames.length})),tiles:animated},
    pixelEquivalent:true};
}

function pngCrc(buffer) {
  let crc = -1;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++)
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ -1) >>> 0;
}

function pngChunk(name, data) {
  const type = Buffer.from(name, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(pngCrc(Buffer.concat([type, data])));
  return Buffer.concat([length, type, data, checksum]);
}

/** Tiny PNG encoder without npm dependencies; RGBA rows use filter type 0. */
export function encodeGroundPng(width, height, rgba) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      !Buffer.isBuffer(rgba) || rgba.length !== width * height * 4)
    throw new Error("Invalid ground image dimensions or RGBA buffer");
  const scanlines = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const row = y * (1 + width * 4);
    scanlines[row] = 0;
    rgba.copy(scanlines, row + 1, y * width * 4, (y + 1) * width * 4);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; header[9] = 6;
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"),
    pngChunk("IHDR", header), pngChunk("IDAT", deflateSync(scanlines)),
    pngChunk("IEND", Buffer.alloc(0))]);
}
