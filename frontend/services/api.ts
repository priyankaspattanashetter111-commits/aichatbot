export const BASE=process.env.NEXT_PUBLIC_API_URL||'';
export async function api<T=any>(path:string,options:RequestInit={}):Promise<T>{
 const res=await fetch(BASE+'/api'+path,{...options,headers:{'Content-Type':'application/json',...options.headers},credentials:'include'});
 const body=await res.json().catch(()=>({error:'The server returned an unexpected response.'}));
 if(!res.ok)throw new Error(body.error||'Something went wrong. Please retry.');return body;
}
export type Preferences={botName:string;theme:'light'|'dark';language:string};
export type User={id:string;name:string;email:string;role:'user'|'admin';preferences:Preferences};
export type Message={id:string;role:'user'|'assistant';content:string;createdAt:string;feedback?:number;provider?:string;latencyMs?:number};
export type Chat={id:string;title:string;category:string;messages:Message[];updatedAt:string;messageCount?:number};
