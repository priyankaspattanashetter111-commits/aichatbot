import {createStore} from './config/store.js';
import {createApp} from './app.js';
import {config} from './config/env.js';
const store=await createStore();
const {server,io}=createApp(store);
server.listen(config.port,'0.0.0.0',()=>console.log(`Aura API: http://localhost:${config.port} | ${config.storage} storage | ${config.aiMode==='demo'?'demo AI':`${config.aiProvider} (${config.model})`}`));
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{io.close();server.close(()=>process.exit(0));setTimeout(()=>process.exit(1),8000).unref();});
