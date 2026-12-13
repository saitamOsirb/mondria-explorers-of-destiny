/** Deterministic texture draw-list from PMDO ground cells. No graphics are copied. */
const integer = value => Number.isSafeInteger(value) && value >= 0;

export function buildGroundVisualPlan(map) {
  const texSize = map?.TexSize;
  if (!integer(texSize) || texSize < 1 || texSize > 16)
    throw new Error('Invalid PMDO texture size');
  const cellSize = texSize * 8;
  const layers = (map.Layers ?? []).map((layer, index) => {
    const columns = layer.Tiles;
    const width = columns?.length, height = columns?.[0]?.length;
    if (!integer(width) || !integer(height) || !width || !height ||
        columns.some(col => !Array.isArray(col) || col.length !== height))
      throw new Error(`Invalid visual grid at layer ${index}`);
    const cells = [];
    for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
      const tile = columns[x][y];
      if (tile?.AutoTileset) throw new Error(`Unresolved autotile ${tile.AutoTileset} at ${x},${y}`);
      for (const [stack, animation] of (tile?.Layers ?? []).entries()) {
        const frames = (animation.Frames ?? []).map(frame => {
          const sheet=frame.Sheet, tx=frame.TexLoc?.X, ty=frame.TexLoc?.Y;
          if (!/^[\w.-]+$/.test(sheet ?? '') || !integer(tx) || !integer(ty))
            throw new Error(`Invalid texture reference at ${x},${y}`);
          return {sheet, tx, ty};
        });
        if (!frames.length || !integer(animation.FrameLength) || !animation.FrameLength)
          throw new Error(`Invalid animation at ${x},${y}`);
        cells.push({x:x*cellSize,y:y*cellSize,stack,frames,frameLength:animation.FrameLength});
      }
    }
    return {name:layer.Name ?? `Layer ${index}`,order:layer.Layer ?? index,visible:layer.Visible!==false,width,height,cells};
  });
  if (!layers.length) throw new Error('No PMDO visual layers');
  const sheets=[...new Set(layers.flatMap(layer=>layer.cells.flatMap(cell=>cell.frames.map(frame=>frame.sheet))))].sort();
  return {version:1,cellSize,layers,sheets,atlasAvailable:false};
}

/** Resolve frame selection at a given elapsed tick, retaining original frame timing. */
export function frameAt(cell, elapsedTicks) {
  if (!integer(elapsedTicks)) throw new Error('Invalid tick');
  return cell.frames[Math.floor(elapsedTicks/cell.frameLength)%cell.frames.length];
}
