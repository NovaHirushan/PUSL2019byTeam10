import {MongoClient,ObjectId,Int32} from "mongodb";
import {Env} from "../config/Env.js";
let ClientInstance=null;
let DbInstance=null;
export {ObjectId,Int32};
export async function GetMongoDb(){
if(DbInstance)return DbInstance;
ClientInstance=new MongoClient(Env.MongoUri,{maxPoolSize:15});
await ClientInstance.connect();
DbInstance=ClientInstance.db(Env.MongoDbName);
return DbInstance;
}
export async function MessagesCol(){
const Db=await GetMongoDb();
return Db.collection("messages");
}
export async function ProjectAiSpecsCol(){
const Db=await GetMongoDb();
return Db.collection("ProjectAiSpecs");
}
export async function BehaviorEventsCol(){
const Db=await GetMongoDb();
return Db.collection("BehaviorEvents");
}