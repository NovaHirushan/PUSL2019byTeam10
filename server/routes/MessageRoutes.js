import express from "express";
import {z} from "zod";
import {CallProc,SqlTypes} from "../db/MssqlPool.js";
import {Int32,MessagesCol,ObjectId} from "../db/MongoPool.js";
import {ScanMessageDlp} from "../services/DlpScanner.js";
import {RequireAuth} from "../middleware/AuthMiddleware.js";
const Router=express.Router();
Router.get("/:contextType/:contextId",RequireAuth,async(Req,Res,Next)=>{
try{
const ContextType=z.enum(["project","engagement","direct"]).parse(Req.params.contextType);
const ContextId=Number(Req.params.contextId);
const Col=await MessagesCol();
const Items=await Col.find({
ContextType,
ContextId:new Int32(ContextId),
Status:{$in:["delivered","cleared"]}
}).sort({CreatedAt:1}).limit(100).toArray();
return Res.json({Messages:Items});
}catch(Err){
Next(Err);
}
});
Router.post("/:contextType/:contextId",RequireAuth,async(Req,Res,Next)=>{
try{
const ContextType=z.enum(["project","engagement","direct"]).parse(Req.params.contextType);
const ContextId=Number(Req.params.contextId);
const {Body}=z.object({Body:z.string().min(1).max(4000)}).parse(Req.body);
const Scan=ScanMessageDlp(Body);
const Col=await MessagesCol();
const MsgId=new ObjectId();
const NowUtc=new Date();
if(Scan.IsFlagged){
await Col.insertOne({
_id:MsgId,
ContextType,
ContextId:new Int32(ContextId),
SenderUserId:new Int32(Req.AuthUser.UserId),
SenderName:Req.AuthUser.DisplayName,
Body,
Status:"quarantined_dlp",
DlpMeta:{Category:Scan.MatchedCategory,RiskScore:Scan.RiskScore},
CreatedAt:NowUtc
});
const {Rows}=await CallProc("dbo.UspQuarantineDlpMessage",[
{Name:"SenderUserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"ContextType",Type:SqlTypes.VarChar(20),Value:ContextType},
{Name:"ContextId",Type:SqlTypes.Int,Value:ContextId},
{Name:"MongoMessageObjectId",Type:SqlTypes.Char(24),Value:MsgId.toHexString()},
{Name:"MatchedCategory",Type:SqlTypes.VarChar(30),Value:Scan.MatchedCategory},
{Name:"RiskScore",Type:SqlTypes.TinyInt,Value:Scan.RiskScore},
{Name:"SnippetRedacted",Type:SqlTypes.NVarChar(300),Value:Scan.SnippetRedacted}
]);
return Res.status(202).json({
Quarantined:true,
Reason:`Blocked by Data Loss Prevention (${Scan.MatchedCategory}). Keep all communications and payments inside Pouncers.com.`,
Incident:Rows[0]
});
}
const Doc={
_id:MsgId,
ContextType,
ContextId:new Int32(ContextId),
SenderUserId:new Int32(Req.AuthUser.UserId),
SenderName:Req.AuthUser.DisplayName,
Body,
Status:"delivered",
DlpMeta:null,
CreatedAt:NowUtc
};
await Col.insertOne(Doc);
return Res.status(201).json({Quarantined:false,Message:Doc});
}catch(Err){
Next(Err);
}
});
export default Router;