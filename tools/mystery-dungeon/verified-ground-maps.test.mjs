import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { verifyGroundLinks } from './verify-ground-links.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), 'imported');
const read = name => JSON.parse(readFileSync(join(root, name), 'utf8'));
const ids = ['base_camp', 'guild_path', 'guild_hut', 'base_camp_2', 'post_office', 'luminous_spring'];

test('all ten PMDO transitions arrive on genuine walkable source markers',()=>{
  const terrains=Object.fromEntries(ids.map(id=>[id,read(id+'.terrain.json')]));
  const markers=Object.fromEntries(ids.map(id=>[id,read(id+'.markers.json')]));
  const links=read('ground-links.json');
  assert.equal(links.links.length,10);
  assert.equal(verifyGroundLinks(links,terrains,markers).length,10);
  assert.equal(new Set(links.links.map(link=>link.from+'/'+link.portal)).size,10);
});

test('Base Town and Pelipper Office retain original visual dimensions and atlas grids',()=>{
  for(const [id,width,height,cellSize,sheet] of [
    ['base_camp_2',114,96,8,'TownBase'],
    ['post_office',48,39,24,'PostOffice'],
  ]){
    const terrain=read(id+'.terrain.json'),plan=read(id+'.render-plan.json');
    assert.deepEqual([terrain.width,terrain.height,plan.cellSize],
      [width,height,cellSize]);
    assert.equal(terrain.tags.length,width*height);
    assert.ok(terrain.tags.every(tag=>Number.isSafeInteger(tag)&&tag>=0));
    assert.deepEqual(plan.sheets,[sheet]);
    for(const layer of plan.layers){
      assert.equal(layer.width*cellSize,width*8);
      assert.equal(layer.height*cellSize,height*8);
      for(const cell of layer.cells)for(const frame of cell.frames){
        assert.equal(frame.sheet,sheet);
        assert.ok(Number.isSafeInteger(frame.tx)&&frame.tx>=0);
        assert.ok(Number.isSafeInteger(frame.ty)&&frame.ty>=0);
      }
    }
  }
});
