import express from "express";
import {z} from "zod";
import {CallProc,QueryView,SqlTypes} from "../db/MssqlPool.js";
import {Int32,MessagesCol,ObjectId} from "../db/MongoPool.js";
import {DlpSnippetMax,ScanMessageDlp} from "../services/DlpScanner.js";
import {RequireAuth} from "../middleware/AuthMiddleware.js";
const Router=express.Router();
const MaxInt=2147483647;
const PageCap=100;
const OpenProposalStates=new Set(["submitted","shortlisted"]);
const OpenEngagementStates=new Set(["pending_requirements","active","disputed"]);
const VisibleStates=["delivered","cleared"];
const ThreadParams=z.object({
contextType:z.enum(["proposal","engagement"],{errorMap:()=>({message:"Chat context must be proposal or engagement."})}),
contextId:z.string().regex(/^[1-9]\d{0,9}$/,"Chat context id must be a positive integer.").transform(Number).refine(Val=>Val<=MaxInt,"Chat context id is out of range.")
}).strict();
const ListQuery=z.object({
Before:z.string().refine(Val=>ObjectId.isValid(Val)&&/^[a-f0-9]{24}$/i.test(Val),"Before must be a message id.").optional(),
Limit:z.string().regex(/^[1-9]\d{0,2}$/,"Limit must be a positive integer.").transform(Number).refine(Val=>Val<=PageCap,`Limit must be at most ${PageCap}.`).default("50")
}).strict();
const PostBody=z.object({
Body:z.string({required_error:"Body is required.",invalid_type_error:"Body must be text."}).trim().min(1,"Body cannot be empty.").max(4000,"Body must be at most 4000 characters.")
}).strict();
const HttpError=(Status,Message)=>Object.assign(new Error(Message),{statusCode:Status,expose:true});
async function LoadThread(ContextType,ContextId){
const Params=[{Name:"ContextId",Type:SqlTypes.Int,Value:ContextId}];
if(ContextType==="proposal"){
const Rows=await QueryView("select ProposalId,ProjectId,HuntTitle,ClientId,PouncerId,ProposalStatus,AwardedEngagementId from dbo.VwHuntProposals where ProposalId=@ContextId",Params);
const Row=Rows[0];
if(!Row)return null;
return{ContextType,ContextId,ClientId:Row.ClientId,PouncerId:Row.PouncerId,Status:Row.ProposalStatus,IsOpen:OpenProposalStates.has(Row.ProposalStatus),AwardedEngagementId:Row.AwardedEngagementId??null,Title:Row.HuntTitle};
}
const Rows=await QueryView("select top 1 EngagementId,ClientId,PouncerId,EngagementStatus from dbo.VwEngagementFinancials where EngagementId=@ContextId",Params);
const Row=Rows[0];
if(!Row)return null;
return{ContextType,ContextId,ClientId:Row.ClientId,PouncerId:Row.PouncerId,Status:Row.EngagementStatus,IsOpen:OpenEngagementStates.has(Row.EngagementStatus),AwardedEngagementId:null,Title:null};
}
async function ResolveThread(Req){
const {contextType:ContextType,contextId:ContextId}=ThreadParams.parse(Req.params);
const Thread=await LoadThread(ContextType,ContextId);
const UserId=Req.AuthUser.UserId;
const IsParty=Boolean(Thread)&&(Thread.ClientId===UserId||Thread.PouncerId===UserId);
if(!Thread||(!IsParty&&!Req.AuthUser.IsAdmin))throw HttpError(404,"Chat thread not found.");
return{...Thread,IsParty};
}
function ThreadSummary(Thread){
return{ContextType:Thread.ContextType,ContextId:Thread.ContextId,Status:Thread.Status,IsOpen:Thread.IsOpen,AwardedEngagementId:Thread.AwardedEngagementId,Title:Thread.Title};
}
function ShapeMessage(Doc,Viewer){
const Base={MessageId:Doc._id.toHexString(),ContextType:Doc.ContextType,ContextId:Doc.ContextId,SenderUserId:Doc.SenderUserId,SenderName:Doc.SenderName??null,Status:Doc.Status,CreatedAt:Doc.CreatedAt};
if(Viewer.IsAdmin)return{...Base,Body:Doc.Body,DlpMeta:Doc.DlpMeta??null};
if(VisibleStates.includes(Doc.Status))return{...Base,Body:Doc.Body,DlpMeta:null};
return{...Base,Body:null,DlpMeta:Doc.DlpMeta?{Category:Doc.DlpMeta.Category??null}:null};
}
async function InsertWithRetry(Col,Doc){
try{
await Col.insertOne(Doc);
return true;
}catch(FirstErr){
if(FirstErr?.code===11000)return true;
try{
await Col.insertOne(Doc);
return true;
}catch(RetryErr){
if(RetryErr?.code===11000)return true;
console.error("Quarantined message not stored in Mongo:",Doc._id.toHexString(),RetryErr.message);
return false;
}
}
}
Router.get("/:contextType/:contextId",RequireAuth,async(Req,Res,Next)=>{
try{
const Thread=await ResolveThread(Req);
const {Before,Limit}=ListQuery.parse(Req.query);
const Viewer={UserId:Req.AuthUser.UserId,IsAdmin:Boolean(Req.AuthUser.IsAdmin)&&!Thread.IsParty};
const Filter={ContextType:Thread.ContextType,ContextId:new Int32(Thread.ContextId)};
if(!Viewer.IsAdmin)Filter.$or=[{Status:{$in:VisibleStates}},{SenderUserId:new Int32(Viewer.UserId)}];
if(Before)Filter._id={$lt:new ObjectId(Before)};
const Col=await MessagesCol();
const Docs=await Col.find(Filter).sort({_id:-1}).limit(Limit+1).toArray();
const HasMore=Docs.length>Limit;
const Page=Docs.slice(0,Limit).reverse();
return Res.json({Thread:ThreadSummary(Thread),Messages:Page.map(Doc=>ShapeMessage(Doc,Viewer)),HasMore,NextBefore:HasMore?Page[0]._id.toHexString():null});
}catch(Err){
Next(Err);
}
});
Router.post("/:contextType/:contextId",RequireAuth,async(Req,Res,Next)=>{
try{
const Thread=await ResolveThread(Req);
const {Body}=PostBody.parse(Req.body);
if(!Thread.IsParty)throw HttpError(403,"Only the parties to this chat can send messages.");
if(!Thread.IsOpen){
const Hint=Thread.AwardedEngagementId?` Continue in Engagement ${Thread.AwardedEngagementId}.`:"";
throw HttpError(409,`This ${Thread.ContextType} chat is closed (${Thread.Status}).${Hint}`);
}
const MsgId=new ObjectId();
const Scan=ScanMessageDlp(Body);
const Col=await MessagesCol();
const NowUtc=new Date();
const Doc={_id:MsgId,ContextType:Thread.ContextType,ContextId:new Int32(Thread.ContextId),SenderUserId:new Int32(Req.AuthUser.UserId),SenderName:Req.AuthUser.DisplayName,Body,Status:"delivered",DlpMeta:null,CreatedAt:NowUtc};
if(Scan.IsFlagged){
let Incident=null;
try{
const {Rows}=await CallProc("dbo.UspQuarantineDlpMessage",[
{Name:"SenderUserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"ContextType",Type:SqlTypes.NVarChar(10),Value:Thread.ContextType},
{Name:"ContextId",Type:SqlTypes.Int,Value:Thread.ContextId},
{Name:"MongoMessageId",Type:SqlTypes.Char(24),Value:MsgId.toHexString()},
{Name:"Category",Type:SqlTypes.NVarChar(22),Value:Scan.MatchedCategory},
{Name:"RiskScore",Type:SqlTypes.TinyInt,Value:Scan.RiskScore},
{Name:"Snippet",Type:SqlTypes.NVarChar(DlpSnippetMax),Value:Scan.SnippetRedacted||"[REDACTED]"}
]);
Incident=Rows[0]||null;
}catch(ProcErr){
const SqlNumber=Number(ProcErr?.number||ProcErr?.originalError?.info?.number||0);
if(SqlNumber!==50029)throw ProcErr;
}
if(Incident){
Doc.Status="quarantined_dlp";
Doc.DlpMeta={IncidentId:new Int32(Incident.IncidentId),Category:Scan.MatchedCategory,RiskScore:new Int32(Scan.RiskScore)};
const MessageStored=await InsertWithRetry(Col,Doc);
return Res.status(202).json({
Quarantined:true,
Reason:"Message held for review: it looks like it shares contact or payment details. Keep all communication and payments on Pouncers.com.",
MessageId:MsgId.toHexString(),
MessageStored,
Incident:{IncidentId:Incident.IncidentId,Category:Incident.Category,RiskScore:Incident.RiskScore,Status:Incident.Status,DetectedAt:Incident.DetectedAt}
});
}
}
await Col.insertOne(Doc);
return Res.status(201).json({Quarantined:false,Message:ShapeMessage(Doc,{UserId:Req.AuthUser.UserId,IsAdmin:false})});
}catch(Err){
Next(Err);
}
});
export default Router;
