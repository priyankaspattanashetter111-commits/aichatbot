import {Router} from 'express';
import {randomUUID} from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {z} from 'zod';
import rateLimit from 'express-rate-limit';
import {config} from '../config/env.js';
import {cookieOptions,publicUser,requireAuth} from '../middleware/auth.js';
import {analytics} from '../services/ai.js';
const credentials=z.object({email:z.email().max(254).transform(s=>s.toLowerCase()),password:z.string().min(10).max(128).refine(s=>Buffer.byteLength(s,'utf8')<=72,'Password must be at most 72 UTF-8 bytes.')});
export function apiRoutes(store,send,revokeSession=()=>{}){
 const api=Router();
 const authLimit=rateLimit({windowMs:900000,limit:20,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Too many sign-in attempts. Try again in 15 minutes.'}});
 const chatLimit=rateLimit({windowMs:60000,limit:15,keyGenerator:req=>req.user.id,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Please wait a minute before sending more messages.'}});
 const issue=async(user,res)=>{
   const id=randomUUID();await store.put('sessions',{id,userId:user.id,expiresAt:new Date(Date.now()+7*86400000).toISOString()});
   res.cookie('aura_session',jwt.sign({},config.secret,{subject:user.id,jwtid:id,expiresIn:'7d',issuer:'aura',algorithm:'HS256'}),cookieOptions).json({user:publicUser(user)});
 };
 api.get('/health',(_req,res)=>res.json({status:'ok',storage:config.storage,aiMode:config.aiMode,aiProvider:config.aiMode==='demo'?'demo':config.aiProvider,model:config.aiMode==='demo'?'Demo assistant':(config.aiProvider==='openai'?config.openaiModel:config.groqModel),nlp:config.nlp?'Flask configured':'local',analytics:config.analytics?'Spring Boot configured':'local'}));
 api.post('/auth/register',authLimit,async(req,res)=>{
   const body=credentials.extend({name:z.string().trim().min(2).max(60)}).parse(req.body);
   if(await store.one('users',{email:body.email}))return res.status(409).json({error:'An account with that email already exists.'});
   const user={id:randomUUID(),name:body.name,email:body.email,password:await bcrypt.hash(body.password,12),role:body.email===config.admin?'admin':'user',preferences:{botName:'Aura',theme:'light',language:'English'},createdAt:new Date().toISOString()};
   try{await store.put('users',user);}catch(e){if(e.code===11000)return res.status(409).json({error:'An account with that email already exists.'});throw e;}
   await issue(user,res);
 });
 api.post('/auth/login',authLimit,async(req,res)=>{
   const body=credentials.parse(req.body);const user=await store.one('users',{email:body.email});
   if(!user||!await bcrypt.compare(body.password,user.password))return res.status(401).json({error:'Email or password is incorrect.'});
   await issue(user,res);
 });
 api.use(requireAuth(store));
 api.get('/auth/me',(req,res)=>res.json({user:publicUser(req.user)}));
 api.post('/auth/logout',async(req,res)=>{await store.remove('sessions',{id:req.session.id});revokeSession(req.session.id);res.clearCookie('aura_session',cookieOptions).json({ok:true});});
 api.patch('/preferences',async(req,res)=>{
   const prefs=z.object({botName:z.string().trim().min(1).max(30),theme:z.enum(['light','dark']),language:z.enum(['English','Hindi','Spanish','French','German','Japanese'])}).parse(req.body);
   req.user.preferences=prefs;await store.put('users',req.user);res.json({user:publicUser(req.user)});
 });
 api.get('/chats',async(req,res)=>{const chats=await store.all('chats',{userId:req.user.id});res.json({chats:chats.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).map(({messages,...c})=>({...c,messageCount:messages.length}))});});
 api.post('/chats',async(req,res)=>{
   const {category}=z.object({category:z.enum(['casual','professional','creative']).default('casual')}).parse(req.body);
   const now=new Date().toISOString();const chat={id:randomUUID(),userId:req.user.id,title:'New conversation',category,messages:[],createdAt:now,updatedAt:now};
   await store.put('chats',chat);res.status(201).json({chat});
 });
 api.get('/chats/:id',async(req,res)=>{const chat=await store.one('chats',{id:req.params.id,userId:req.user.id});if(!chat)return res.status(404).json({error:'Conversation not found.'});res.json({chat});});
 api.delete('/chats/:id',async(req,res)=>{await store.remove('chats',{id:req.params.id,userId:req.user.id});res.json({ok:true});});
 api.patch('/chats/:id',async(req,res)=>{
   const {title}=z.object({title:z.string().trim().min(1).max(80)}).parse(req.body);
   const chat=await store.one('chats',{id:req.params.id,userId:req.user.id});if(!chat)return res.status(404).json({error:'Conversation not found.'});
   chat.title=title;chat.updatedAt=new Date().toISOString();await store.put('chats',chat);res.json({chat});
 });
 api.post('/messages',chatLimit,async(req,res)=>res.json({chat:await send(req.user,req.body)}));
 api.patch('/chats/:id/messages/:messageId/feedback',async(req,res)=>{
   const {rating}=z.object({rating:z.union([z.literal(-1),z.literal(0),z.literal(1)])}).parse(req.body);
   const chat=await store.one('chats',{id:req.params.id,userId:req.user.id});const message=chat?.messages.find(m=>m.id===req.params.messageId&&m.role==='assistant');
   if(!message)return res.status(404).json({error:'Response not found.'});message.feedback=rating;await store.put('chats',chat);res.json({ok:true});
 });
 api.get('/admin/analytics',async(req,res)=>{if(req.user.role!=='admin')return res.status(403).json({error:'Administrator access is required.'});res.json(await analytics(await store.all('chats'),await store.all('users')));});
 return api;
}
