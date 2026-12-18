import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createProductionStoryboardRouter} from '../server/productionStoryboard.ts';
const settings = {idea:'ಮಲ್ಲನ ಬುಟ್ಟಿ',style:'3D cartoon',aspectRatio:'16:9',cutCount:4};
const sheet = {
  title: settings.idea, style:settings.style, aspect_ratio:'16:9',cut_count:4,
  palette:['#123'],environment_fingerprint:'Village',
  character:{name:'ಮಲ್ಲ',description:'Malla',views:['Front'],details:['Basket']},
  hero_prop:'Basket',location:{reference_prompt:'Village',floor_plan_prompt:'Path'},
  cuts:[1,2,3,4].map(id=>({id,lens:'35 mm',duration:5,shot:'Wide',camera_move:'Locked',
    action:'ಮಲ್ಲ ನಡೆಯುತ್ತಾನೆ',image_prompt:'Malla and basket',video_prompt:'Walk'})),
  lighting:['Dawn'],mood_keywords:['Warm'],cinematography_notes:['Locked'],
};
async function endpoint(t, env, fetcher, readIdentity=async()=>true) {
  const app=express();
  app.use('/storyboard',createProductionStoryboardRouter(readIdentity,{env,fetcher}));
  const server=await new Promise(resolve=>{const listener=app.listen(0,'127.0.0.1',()=>resolve(listener));});
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const url='http://127.0.0.1:'+server.address().port+'/storyboard';
  return (override={})=>fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...settings,...override})});
}
const env={
  STUDIO_STORYBOARD_FREE_ONLY:'1',OPENROUTER_API_KEY:'test-openrouter',OPENROUTER_MODEL:'paid-override',
  GROQ_FREE_API_KEY:'test-groq',GROQ_FREE_MODEL:'free-model',
  GEMINI_API_KEY:'general-key',ANTHROPIC_API_KEY:'general-key',
};
test('free request falls back on 429 and skips the busy provider until cooldown',async(t)=>{
  const calls=[];
  const post=await endpoint(t,env,async(url, options)=>{
    calls.push({host:new URL(url).hostname,body:JSON.parse(options.body),key:options.headers.Authorization});
    if (calls.at(-1).host==='openrouter.ai') return new Response(null,{status:429,headers:{'retry-after':'60'}});
    return Response.json({choices:[{message:{content:JSON.stringify(sheet)}}]});
  });
  const first=await post();
  assert.equal(first.status,200);
  assert.equal((await first.json()).provider.id,'groq');
  assert.equal(calls[0].body.model,'openrouter/free');
  assert.equal(calls[1].key,'Bearer test-groq');
  assert.deepEqual(calls[0].body.messages,calls[1].body.messages);
  assert.equal((await post()).status,200);
  assert.deepEqual(calls.map(call=>call.host),['openrouter.ai','api.groq.com','api.groq.com']);
});
test('all free providers exhausted returns retry time without calling paid providers',async(t)=>{
  let calls=0;
  const post=await endpoint(t,env,async()=>{calls++;return new Response(null,{status:429,headers:{'retry-after':'30'}});});
  const response=await post();
  assert.equal(response.status,429);
  assert.ok(Number(response.headers.get('retry-after'))>0);
  assert.equal((await response.json()).code,'FREE_PROVIDER_UNAVAILABLE');
  assert.equal((await post({provider:'claude'})).status,503);
  assert.equal(calls,2);
});
test('unauthenticated traffic cannot consume free quota',async(t)=>{
  const post=await endpoint(t,env,async()=>assert.fail('provider called'),async()=>null);
  assert.equal((await post()).status,401);
});
