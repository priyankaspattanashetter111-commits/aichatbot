import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import {Server} from 'socket.io';
import {createServer} from 'node:http';
import {ZodError} from 'zod';
import {config} from './config/env.js';
import {apiRoutes} from './routes/api.js';
import {chatService} from './controllers/chat.js';
import {authenticate,sameOrigin} from './middleware/auth.js';

export function createApp(store){
 const app=express();const server=createServer(app);
 app.set('trust proxy',config.trustProxy);
 app.use(helmet(),cors({origin:config.origin,credentials:true}),express.json({limit:'24kb'}),cookieParser(),sameOrigin);
 const io=new Server(server,{addTrailingSlash:false,cors:{origin:config.origin,credentials:true},maxHttpBufferSize:24000,allowRequest:(req,done)=>done(null,req.headers.origin===config.origin||(!req.headers.origin&&req.headers['sec-fetch-site']==='same-origin'))});
 io.use(async(socket,next)=>{
   try{const cookies=cookieParser.JSONCookies(Object.fromEntries((socket.handshake.headers.cookie||'').split(';').filter(s=>s.includes('=')).map(s=>{const i=s.indexOf('=');return [s.slice(0,i).trim(),decodeURIComponent(s.slice(i+1))];})));const auth=await authenticate(cookies.aura_session,store);socket.data.userId=auth.user.id;socket.data.sessionId=auth.session.id;socket.data.expiresAt=auth.session.expiresAt;next();}catch{next(new Error('Please sign in.'));}
 });
 // WebSocket is an authenticated delivery channel. All writes use the rate-limited REST API.
 io.on('connection',socket=>{socket.join('user:'+socket.data.userId);socket.join('session:'+socket.data.sessionId);const timer=setTimeout(()=>socket.disconnect(true),Math.max(0,new Date(socket.data.expiresAt).getTime()-Date.now()));timer.unref();socket.on('disconnect',()=>clearTimeout(timer));});
 app.use('/api',apiRoutes(store,chatService(store,io),id=>io.in('session:'+id).disconnectSockets(true)));
 app.use((_req,res)=>res.status(404).json({error:'Endpoint not found.'}));
 app.use((err,_req,res,_next)=>{
   if(err instanceof ZodError)return res.status(400).json({error:err.issues.map(i=>`${i.path.join('.')}: ${i.message}`).join('; ')});
   if(err.type==='entity.parse.failed')return res.status(400).json({error:'Invalid JSON.'});
   if(err.type==='entity.too.large')return res.status(413).json({error:'Request is too large.'});
   if(err.name?.startsWith('Mongo')||err.name==='MongooseError'){
     console.error('[storage]',err.name,err.code||'');
     return res.status(503).json({error:'Database storage is temporarily unavailable. Please retry.'});
   }
   console.error(err.name,err.message);
   const status=Number.isInteger(err.statusCode)?err.statusCode:503;
   res.status(status).json({error:err.name==='TimeoutError'?'The request timed out. Please retry.':err.message||'The service is unavailable. Please retry.'});
 });
 return {app,server,io};
}
