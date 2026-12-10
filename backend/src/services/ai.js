import { createHash } from 'node:crypto';
import { config } from '../config/env.js';
const cache=new Map();
export function summarize(chats,users){
  const messages=chats.flatMap(c=>c.messages).filter(m=>m.role==='assistant');
  const rated=messages.filter(m=>m.feedback);
  return {users:users.length,conversations:chats.length,responses:messages.length,avgLatencyMs:Math.round(messages.reduce((s,m)=>s+(m.latencyMs||0),0)/(messages.length||1)),positiveRate:rated.length?Math.round(rated.filter(m=>m.feedback===1).length/rated.length*100):null,cacheHits:messages.filter(m=>m.cached).length,categories:['casual','professional','creative'].map(name=>({name,count:chats.filter(c=>c.category===name).length}))};
}
export async function analytics(chats,users){
  const base=summarize(chats,users);
  if(!config.analytics)return {...base,engine:'Express (local aggregation)'};
  try {
    const r=await fetch(config.analytics+'/aggregate',{method:'POST',headers:{'Content-Type':'application/json','X-Service-Token':config.internalToken},body:JSON.stringify({users:users.length,chats:chats.map(c=>({category:c.category,messages:c.messages.map(m=>({role:m.role,latencyMs:m.latencyMs||0,feedback:m.feedback||0,cached:!!m.cached}))}))}),signal:AbortSignal.timeout(5000)});
    if(!r.ok)throw new Error();return {...await r.json(),engine:'Spring Boot'};
  }catch{return {...base,engine:'Express fallback (Spring Boot unavailable)'};}
}
export async function generate(messages,preferences,category){
  let instructions=`You are ${preferences.botName}, a helpful assistant. Use a ${category} tone. Respond in ${preferences.language}. Be accurate, clear, and honest about uncertainty. Do not claim to have performed actions outside this chat.`;
  let nlp='local';
  if(config.nlp){
    const r=await fetch(config.nlp+'/prepare',{method:'POST',headers:{'Content-Type':'application/json','X-Service-Token':config.internalToken},body:JSON.stringify({botName:preferences.botName,language:preferences.language,category}),signal:AbortSignal.timeout(5000)});
    if(!r.ok)throw new Error('Language service is unavailable. Please retry.');
    instructions=(await r.json()).instructions;nlp='Flask';
  }
  // Include full bounded context, owner scope and preferences; never share another user's cached conversation.
  const input=messages.slice(-24).map(({role,content})=>({role,content}));
  const key=createHash('sha256').update(JSON.stringify({instructions,input,scope:preferences.scope,model:config.model,mode:config.aiMode})).digest('hex');
  const found=cache.get(key);
  if(found && found.until>Date.now())return {...found.value,cached:true};
  let text,provider;
  if(config.aiMode==='demo'){
    const prompt=input.at(-1).content;
    text=`This is a demo response from ${preferences.botName}; no AI provider was called.\n\nYour request: “${prompt}”\n\nHere is a useful way to get started:\n\n1. Define the outcome and who it is for.\n2. Break the work into small, testable steps.\n3. Build the first version, check the result, and refine it.\n\nConnect an OpenAI API key and set AI_MODE=live for contextual AI answers in ${preferences.language}.`;
    provider='demo';
  }else{
    const r=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:`Bearer ${config.apiKey}`,'Content-Type':'application/json'},body:JSON.stringify({model:config.model,instructions,input,max_output_tokens:1800,store:false}),signal:AbortSignal.timeout(45000)});
    if(!r.ok){console.error('AI provider status:',r.status);throw new Error(r.status===429?'The AI provider is busy or its quota is exhausted. Please try again later.':'The AI provider could not complete this request. Please retry.');}
    const body=await r.json();
    text=body.output?.flatMap(item=>item.content||[]).filter(c=>c.type==='output_text').map(c=>c.text).join('\n');
    if(!text)throw new Error('The AI returned no text. Please try another message.');
    provider=config.model;
  }
  const value={text,provider,nlp,cached:false};
  if(cache.size>=500)cache.delete(cache.keys().next().value);
  cache.set(key,{value,until:Date.now()+300000});
  return value;
}
