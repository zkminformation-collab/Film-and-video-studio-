import test from 'node:test';
import assert from 'node:assert/strict';
import {scopeMedia} from '../src/components/media/mediaScope.ts';
import {builtinProductionAssets} from '../src/data/builtinProductionAssets.ts';
import {readFileSync} from 'node:fs';
test('studio view excludes starter items, keeping uploads, renders and generated media',()=>{
 const rows=['builtin','upload','rendered','ai_generated','licensed'].map((source,id)=>({id:String(id),source}));
 const samples=new Set(['0','4']);
 assert.deepEqual(scopeMedia(rows,'studio',samples),rows.slice(1,4));
 assert.deepEqual(scopeMedia(rows,'upload',samples),[rows[1]]);
 assert.equal(scopeMedia(rows,'all',samples).length,5);
 assert.deepEqual(scopeMedia([],'studio',samples),[]);
});
test('production view counts each original only once',()=>{
 const code=readFileSync(new URL('../src/components/media/ProductionAssetWorkspace.tsx', import.meta.url),'utf8');
 assert.doesNotMatch(code,/productionAssetVariants/);
 assert.match(code,/const assets = builtinProductionAssets;/);
 assert.equal(new Set(builtinProductionAssets.map(a=>a.url)).size,builtinProductionAssets.length);
});
