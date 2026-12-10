import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import request from 'supertest';
import {io as client} from 'socket.io-client';
import {createStore} from '../src/config/store.js';
import {createApp} from '../src/app.js';
import {config} from '../src/config/env.js';
let dir,store,app,server,io,alice,bob,chatId,cookie,port;
before(async()=>{
 dir=await mkdtemp(path.join(tmpdir(),'aura-test-'));
 store=await createStore({mode:'file',file:path.join(dir,'test.json')});
 ({app,server,io}=createApp(store));await new Promise(r=>server.listen(0,'127.0.0.1',r));port=server.address().port;
 alice=request.agent(app);bob=request.agent(app);config.aiMode='demo';
});
after(async()=>{await new Promise(r=>io.close(r));if(server.listening)await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true});});
test('unauthenticated chat access is rejected',async()=>{await request(app).get('/api/chats').expect(401);});
test('registration validates input and sets an HttpOnly cookie',async()=>{
 await alice.post('/api/auth/register').send({name:'A',email:'bad',password:'short'}).expect(400);
 const r=await alice.post('/api/auth/register').send({name:'Alice Example',email:'alice@example.test',password:'strong-password-123'}).expect(200);
 assert.equal(r.body.user.password,undefined);assert.match(r.headers['set-cookie'][0],/HttpOnly/);cookie=r.headers['set-cookie'][0].split(';')[0];
 await bob.post('/api/auth/register').send({name:'Bob Example',email:'bob@example.test',password:'strong-password-123'}).expect(200);
});
test('duplicate accounts and invalid passwords are rejected',async()=>{
 await request(app).post('/api/auth/register').send({name:'Someone',email:'alice@example.test',password:'strong-password-123'}).expect(409);
 await request(app).post('/api/auth/login').send({email:'alice@example.test',password:'wrong-password-123'}).expect(401);
});
test('cross-origin mutations are blocked',async()=>{await alice.post('/api/chats').set('Origin','https://untrusted.test').send({}).expect(403);});
test('users cannot access or modify another user’s conversation',async()=>{
 const r=await alice.post('/api/chats').send({category:'creative'}).expect(201);chatId=r.body.chat.id;
 await bob.get('/api/chats/'+chatId).expect(404);
 await bob.patch('/api/chats/'+chatId).send({title:'Stolen'}).expect(404);
 await bob.delete('/api/chats/'+chatId).expect(200);
 await alice.get('/api/chats/'+chatId).expect(200);
});
test('chat validates input and persists both messages with a demo label',async()=>{
 await alice.post('/api/messages').send({chatId,content:' '}).expect(400);
 const r=await alice.post('/api/messages').send({chatId,content:'Help me plan a project'}).expect(200);
 assert.equal(r.body.chat.messages.length,2);assert.equal(r.body.chat.messages[1].provider,'demo');assert.match(r.body.chat.messages[1].content,/no AI provider was called/);
 const history=await alice.get('/api/chats').expect(200);assert.equal(history.body.chats[0].messageCount,2);
});
test('authenticated Socket.IO delivers saved updates',async()=>{
 const socket=client('http://127.0.0.1:'+port,{transports:['polling'],extraHeaders:{Origin:config.origin,Cookie:cookie},reconnection:false});
 try{
  await new Promise((resolve,reject)=>{socket.once('connect',resolve);socket.once('connect_error',reject);});
  const update=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(new Error('Socket update timeout')),5000);socket.once('chat:updated',c=>{clearTimeout(timeout);resolve(c);});});
  await alice.post('/api/messages').send({chatId,content:'Now break it into steps'}).expect(200);
  assert.equal((await update).messages.length,4);
 }finally{socket.disconnect();}
});
test('feedback, personalization, rename, and role access are enforced',async()=>{
 const r=await alice.get('/api/chats/'+chatId);const id=r.body.chat.messages[1].id;
 await bob.patch(`/api/chats/${chatId}/messages/${id}/feedback`).send({rating:1}).expect(404);
 await alice.patch(`/api/chats/${chatId}/messages/${id}/feedback`).send({rating:1}).expect(200);
 const prefs={botName:'Nova',theme:'dark',language:'Hindi'};
 const p=await alice.patch('/api/preferences').send(prefs).expect(200);assert.deepEqual(p.body.user.preferences,prefs);
 await alice.patch('/api/chats/'+chatId).send({title:'Project plan'}).expect(200);
 await alice.get('/api/admin/analytics').expect(403);
 const user=await store.one('users',{email:'alice@example.test'});user.role='admin';await store.put('users',user);
 const stats=await alice.get('/api/admin/analytics').expect(200);assert.equal(stats.body.responses,2);assert.equal(stats.body.positiveRate,100);
});
test('chat route passes conversation history to Groq and preserves response format',async()=>{
 const originalFetch=globalThis.fetch;
 const prevMode=config.aiMode,prevProvider=config.aiProvider,prevKey=config.groqApiKey,prevModel=config.groqModel;
 config.aiMode='live';config.aiProvider='groq';config.groqApiKey='gsk-test-route-key';config.groqModel='openai/gpt-oss-120b';
 let seenMessages=[];
 globalThis.fetch=async(url,options)=>{
  assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
  seenMessages=JSON.parse(options.body).messages;
  return new Response(JSON.stringify({choices:[{message:{content:'Groq live route response'}}]}),{status:200});
 };
 try{
  const r=await alice.post('/api/messages').send({chatId,content:'Verify full history reaches Groq'}).expect(200);
  assert.equal(r.body.chat.id,chatId);
  assert.equal(r.body.chat.messages.length,6);
  assert.equal(r.body.chat.messages[5].provider,'openai/gpt-oss-120b');
  assert.equal(r.body.chat.messages[5].content,'Groq live route response');
  assert.equal(seenMessages[0].role,'system');
  assert.equal(seenMessages.at(-1).content,'Verify full history reaches Groq');
  assert.equal(seenMessages.length,6);
 }finally{
  globalThis.fetch=originalFetch;
  config.aiMode=prevMode;config.aiProvider=prevProvider;config.groqApiKey=prevKey;config.groqModel=prevModel;
 }
});
test('data survives reopening the local store and logout revokes sessions',async()=>{
 const reopened=await createStore({mode:'file',file:path.join(dir,'test.json')});assert.equal((await reopened.one('chats',{id:chatId})).title,'Project plan');
 await alice.post('/api/auth/logout').expect(200);await alice.get('/api/auth/me').expect(401);
 await request(app).get('/api/auth/me').set('Cookie',cookie).expect(401);
});
