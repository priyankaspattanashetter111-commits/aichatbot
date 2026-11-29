import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {generate} from '../services/ai.js';
export const sendSchema=z.object({chatId:z.uuid(),content:z.string().trim().min(1).max(8000)});
export function chatService(store,io){
  const busy=new Set();
  return async(user,payload)=>{
    const {chatId,content}=sendSchema.parse(payload);
    if(busy.has(user.id))throw new Error('Please wait for your current response.');
    busy.add(user.id);
    try{
      const chat=await store.one('chats',{id:chatId,userId:user.id});
      if(!chat)throw new Error('Conversation not found.');
      if(chat.messages.length>=400)throw new Error('This chat is full. Please start a new conversation.');
      const stamp=()=>new Date().toISOString();
      const human={id:randomUUID(),role:'user',content,createdAt:stamp()};
      const start=Date.now();
      const result=await generate([...chat.messages,human],{...user.preferences,scope:user.id},chat.category);
      const answer={id:randomUUID(),role:'assistant',content:result.text,createdAt:stamp(),latencyMs:Date.now()-start,feedback:0,cached:result.cached,provider:result.provider};
      chat.messages.push(human,answer);chat.updatedAt=stamp();
      if(chat.messages.length===2)chat.title=content.slice(0,65);
      await store.put('chats',chat);
      io?.to('user:'+user.id).emit('chat:updated',chat);
      return chat;
    }finally{busy.delete(user.id);}
  };
}
