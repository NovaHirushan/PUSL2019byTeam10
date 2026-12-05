import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import compression from "compression";
import {Env} from "../config/Env.js";
import {GetMssqlPool} from "../db/MssqlPool.js";
import {GetMongoDb} from "../db/MongoPool.js";
import {ErrorHandler} from "../middleware/ErrorHandler.js";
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
App.use("/uploads",express.static(Env.UploadDir));
App.get("/api/health",async(Req,Res,Next)=>{
try{
const SqlPool=await GetMssqlPool();
const MongoDb=await GetMongoDb();
const MongoStats=await MongoDb.command({ping:1});
return Res.json({
Status:"ok",
MssqlConnected:SqlPool.connected,
MongoConnected:MongoStats.ok===1,
TimestampUtc:new Date().toISOString()
});
}catch(Err){
Next(Err);
}
});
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