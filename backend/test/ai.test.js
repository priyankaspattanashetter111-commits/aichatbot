import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generate} from '../src/services/ai.js';
import {config} from '../src/config/env.js';
test('Responses API contract, owner-scoped cache, and provider failures',async()=>{
 const original=globalThis.fetch,mode=config.aiMode,key=config.apiKey,nlp=config.nlp;
 let count=0;config.aiMode='live';config.apiKey='test-not-a-real-key';config.nlp='';
 globalThis.fetch=async(url,options)=>{
  count++;assert.equal(url,'https://api.openai.com/v1/responses');const body=JSON.parse(options.body);assert.equal(body.store,false);assert.equal(body.input[0].role,'user');
  return new Response(JSON.stringify({output:[{type:'message',content:[{type:'output_text',text:'A verified test answer.'}]}]}),{status:200});
 };
 try{
  const messages=[{role:'user',content:'contract-test'}],preferences={botName:'Test',language:'English',scope:'owner-a'};
  assert.equal((await generate(messages,preferences,'casual')).text,'A verified test answer.');
  assert.equal((await generate(messages,preferences,'casual')).cached,true);assert.equal(count,1);
  await generate(messages,{...preferences,scope:'owner-b'},'casual');assert.equal(count,2);
  globalThis.fetch=async()=>new Response('{}',{status:429});
  await assert.rejects(generate([{role:'user',content:'uncached-error'}],preferences,'casual'),/quota/);
 }finally{globalThis.fetch=original;config.aiMode=mode;config.apiKey=key;config.nlp=nlp;}
});
