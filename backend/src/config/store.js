import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { models } from '../models/index.js';
import { config } from './env.js';

// Shared repository contract for MongoDB and the explicitly selected local demo store.
export async function createStore({mode=config.storage,file=path.resolve('data/aura.json')}={}) {
  if (mode === 'mongo') {
    await mongoose.connect(config.mongo, {serverSelectionTimeoutMS:10000});
    await Promise.all(Object.values(models).map(m=>m.init()));
    return {
      async all(table,filter={}) { return models[table].find(filter).select('-_id -__v').lean(); },
      async one(table,filter) { return models[table].findOne(filter).select('-_id -__v').lean(); },
      async put(table,value) { await models[table].findOneAndUpdate({id:value.id},{$set:value},{upsert:true,runValidators:true}); return value; },
      async remove(table,filter) { await models[table].deleteMany(filter); }
    };
  }
  if (mode !== 'file') throw new Error('Unsupported storage mode');
  await mkdir(path.dirname(file),{recursive:true});
  let data={users:[],sessions:[],chats:[]};
  try {data=JSON.parse(await readFile(file,'utf8'));} catch(e) {if(e.code!=='ENOENT') throw e;}
  let queue=Promise.resolve();
  const match=(v,f)=>Object.entries(f).every(([k,x])=>v[k]===x);
  const persist=()=>{const snapshot=JSON.stringify(data,null,2); queue=queue.then(async()=>{await writeFile(file+'.tmp',snapshot); await rename(file+'.tmp',file);}); return queue;};
  return {
    async all(t,f={}){return structuredClone(data[t].filter(v=>match(v,f)));},
    async one(t,f){return structuredClone(data[t].find(v=>match(v,f))||null);},
    async put(t,v){const i=data[t].findIndex(x=>x.id===v.id); if(i<0)data[t].push(structuredClone(v));else data[t][i]=structuredClone(v);await persist();return v;},
    async remove(t,f){data[t]=data[t].filter(v=>!match(v,f));await persist();}
  };
}
