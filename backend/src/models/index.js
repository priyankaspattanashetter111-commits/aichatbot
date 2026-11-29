import mongoose from 'mongoose';
const { Schema } = mongoose;
const preferences = { botName: {type:String,default:'Aura'}, theme:{type:String,default:'light'}, language:{type:String,default:'English'} };
const user = new Schema({id:{type:String,unique:true},name:String,email:{type:String,unique:true},password:String,role:String,preferences,createdAt:String});
const session = new Schema({id:{type:String,unique:true},userId:{type:String,index:true},expiresAt:{type:Date,expires:0}});
const message = new Schema({id:String,role:String,content:String,createdAt:String,feedback:{type:Number,default:0},latencyMs:Number,cached:Boolean,provider:String},{_id:false});
const chat = new Schema({id:{type:String,unique:true},userId:String,title:String,category:String,messages:[message],createdAt:String,updatedAt:String});
chat.index({userId:1,updatedAt:-1});
export const models = {users:mongoose.model('User',user), sessions:mongoose.model('Session',session), chats:mongoose.model('Chat',chat)};
