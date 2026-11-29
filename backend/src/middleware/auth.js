import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
export const cookieOptions={httpOnly:true,secure:config.production,sameSite:'lax',path:'/',maxAge:7*86400000};
export const publicUser=({password,_id,__v,...user})=>user;
export async function authenticate(token,store) {
  if(!token)throw new Error('Please sign in to continue.');
  const payload=jwt.verify(token,config.secret,{algorithms:['HS256'],issuer:'aura'});
  const session=await store.one('sessions',{id:payload.jti,userId:payload.sub});
  if(!session || new Date(session.expiresAt).getTime()<Date.now())throw new Error('Your session has expired. Please sign in again.');
  const user=await store.one('users',{id:payload.sub});
  if(!user)throw new Error('Account not found.');
  return {user,session};
}
export function requireAuth(store){return async(req,res,next)=>{try{Object.assign(req,await authenticate(req.cookies.aura_session,store));next();}catch{res.status(401).json({error:'Please sign in to continue.'});}};}
export function sameOrigin(req,res,next){
  if(!['GET','HEAD','OPTIONS'].includes(req.method) && req.headers.origin && req.headers.origin!==config.origin)return res.status(403).json({error:'Origin is not allowed.'});
  next();
}
