import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { installPmdoLocal } from './install-pmdo-local.mjs';

test('local PMDO installer never overwrites an existing validated package',()=>{
  const root=mkdtempSync(join(tmpdir(),'mondria-pmdo-installer-'));
  try{
    const assets=join(root,'assets');
    const target=join(root,'installed');
    mkdirSync(join(assets,'Tile','24x24'),{recursive:true});
    mkdirSync(target,{recursive:true});
    writeFileSync(join(target,'manifest.json'),'existing');
    assert.throws(()=>installPmdoLocal(assets,target),/Refusing to overwrite/);
    assert.equal(readFileSync(join(target,'manifest.json'),'utf8'),'existing');
  }finally{rmSync(root,{recursive:true,force:true});}
});

test('local PMDO installer rejects missing art without installing a partial package',()=>{
  const root=mkdtempSync(join(tmpdir(),'mondria-pmdo-missing-'));
  try{
    const assets=join(root,'assets');
    const target=join(root,'installed');
    mkdirSync(join(assets,'Tile','24x24'),{recursive:true});
    assert.throws(()=>installPmdoLocal(assets,target),/Missing ground atlas/);
    assert.equal(existsSync(target),false);
  }finally{rmSync(root,{recursive:true,force:true});}
});

test('failed six-map upgrade leaves the previous installed PMDO package untouched',()=>{
  const root=mkdtempSync(join(tmpdir(),'mondria-pmdo-upgrade-'));
  try{
    const assets=join(root,'assets'),target=join(root,'installed');
    mkdirSync(join(assets,'Tile','24x24'),{recursive:true});
    mkdirSync(target,{recursive:true});
    writeFileSync(join(target,'manifest.json'),'older package');
    assert.throws(()=>installPmdoLocal(assets,target,{upgrade:true}),/Missing ground atlas/);
    assert.equal(readFileSync(join(target,'manifest.json'),'utf8'),'older package');
  }finally{rmSync(root,{recursive:true,force:true});}
});
