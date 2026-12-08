import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import compression from "compression";
import {Env} from "../config/Env.js";
import {GetMssqlPool,SqlTypes} from "../db/MssqlPool.js";
import {GetMongoDb} from "../db/MongoPool.js";
import {ErrorHandler} from "../middleware/ErrorHandler.js";
import {RequireAuth} from "../middleware/AuthMiddleware.js";
import {InjectionSniffer} from "../middleware/InjectionSniffer.js";
import {StartBackgroundJobs} from "../jobs/CronJobs.js";
import AuthRoutes from "../routes/AuthRoutes.js";
import TaxonomyRoutes from "../routes/TaxonomyRoutes.js";
import ClawRoutes from "../routes/ClawRoutes.js";
import HuntRoutes from "../routes/HuntRoutes.js";
import EngagementRoutes from "../routes/EngagementRoutes.js";
import MessageRoutes from "../routes/MessageRoutes.js";
import AdminRoutes from "../routes/AdminRoutes.js";
const App=express();
App.use(cors({origin:Env.ClientUrl,credentials:true}));
App.use(compression());
App.use(express.json({limit:"2mb"}));
App.use(cookieParser());
const UploadNamePattern=/^\/\d{10,16}_[a-f0-9]{12}(\.[a-z0-9]{1,10})?$/i;
async function GetFileAccess(StoredName){
const SqlPool=await GetMssqlPool();
const Result=await SqlPool.request().input("StoredName",SqlTypes.NVarChar(300),StoredName).query("select IsPublicCover,IsHuntAttachment,UploadedBy,ClientId,PouncerId from dbo.VwFileAccess where StoredName=@StoredName");
return Result.recordset;
}
function CanReadFile(Rows,AuthUser){
if(!Rows.length)return false;
if(AuthUser.IsAdmin)return true;
const UserId=AuthUser.UserId;
return Rows.some(Row=>Row.IsHuntAttachment||Row.UploadedBy===UserId||Row.ClientId===UserId||Row.PouncerId===UserId);
}
function SetFileHeaders(Res){
Res.set({"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Disposition":"attachment","Content-Security-Policy":"default-src 'none'; sandbox"});
}
App.use("/uploads",async(Req,Res,Next)=>{
try{
if(Req.method!=="GET"&&Req.method!=="HEAD")return Res.status(405).set("Allow","GET, HEAD").json({Error:"Method not allowed."});
if(!UploadNamePattern.test(Req.path))return Res.status(404).json({Error:"File not found."});
const Rows=await GetFileAccess(Req.path.slice(1));
if(Rows.some(Row=>Row.IsPublicCover)){
SetFileHeaders(Res);
return Next();
}
return RequireAuth(Req,Res,()=>{
if(!CanReadFile(Rows,Req.AuthUser))return Res.status(404).json({Error:"File not found."});
SetFileHeaders(Res);
return Next();
});
}catch(Err){
return Next(Err);
}
},express.static(Env.UploadDir,{index:false,dotfiles:"deny",redirect:false,fallthrough:false,etag:false,lastModified:false}));
async function ProbeMssql(){
try{
const SqlPool=await GetMssqlPool();
await SqlPool.request().query("select 1 as Ok");
return{Connected:true};
}catch(Err){
return{Connected:false,Error:Err.message};
}
}
async function ProbeMongo(){
try{
const MongoDb=await GetMongoDb();
const Ping=await MongoDb.command({ping:1});
return{Connected:Ping.ok===1};
}catch(Err){
return{Connected:false,Error:Err.message};
}
}
App.get("/api/health",async(Req,Res,Next)=>{
try{
const [Mssql,Mongo]=await Promise.all([ProbeMssql(),ProbeMongo()]);
const Healthy=Mssql.Connected&&Mongo.Connected;
return Res.status(Healthy?200:503).json({Status:Healthy?"ok":"degraded",Mssql,Mongo,TimestampUtc:new Date().toISOString()});
}catch(Err){
Next(Err);
}
});
App.use("/api",InjectionSniffer);
App.use("/api/auth",AuthRoutes);
App.use("/api",TaxonomyRoutes);
App.use("/api/claws",ClawRoutes);
App.use("/api/hunts",HuntRoutes);
App.use("/api/engagements",EngagementRoutes);
App.use("/api/messages",MessageRoutes);
App.use("/api/admin",AdminRoutes);
App.use(ErrorHandler);
async function Boot(){
try{
await GetMssqlPool();
await GetMongoDb();
StartBackgroundJobs();
App.listen(Env.Port,()=>{
console.log(`Pouncers.com API listening on http://localhost:${Env.Port}`);
});
}catch(Err){
console.error("Failed to boot Pouncers API:",Err);
process.exit(1);
}
}
Boot();