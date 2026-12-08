import express from "express";
import {z} from "zod";
import {CallProc,QueryView,SqlTypes} from "../db/MssqlPool.js";
import {MessagesCol,ObjectId} from "../db/MongoPool.js";
import {RequireAuth,RequireAdmin,RequireGovernance} from "../middleware/AuthMiddleware.js";
const Router=express.Router();
const MaxInt=2147483647;
const MaxMoney=9999999999.99;
const BodyOpts={required_error:"Request body is required.",invalid_type_error:"Request body must be a JSON object."};
const IdField=Label=>z.string().trim().refine(Val=>/^[1-9]\d{0,9}$/.test(Val)&&Number(Val)<=MaxInt,`${Label} must be a positive integer.`).transform(Number);
const Text=(Label,Min,Max)=>z.string({required_error:`${Label} is required.`,invalid_type_error:`${Label} must be text.`}).trim().min(Min,`${Label} must be at least ${Min} characters.`).max(Max,`${Label} must be at most ${Max} characters.`);
const Money=Label=>z.number({invalid_type_error:`${Label} must be a number.`}).finite(`${Label} must be a finite number.`).min(0,`${Label} cannot be negative.`).max(MaxMoney,`${Label} is too large.`).refine(Val=>Math.abs(Val*100-Math.round(Val*100))<1e-6,`${Label} can have at most 2 decimal places.`);
const EmptyBody=z.object({},{invalid_type_error:"Request body must be a JSON object."}).strict("This endpoint takes no request body fields.");
const EmptyQuery=z.object({}).strict("This endpoint takes no query parameters.");
const DlpParams=z.object({incidentId:IdField("Incident id")});
const DisputeParams=z.object({disputeId:IdField("Dispute id")});
const PouncerParams=z.object({pouncerId:IdField("Pouncer id")});
const ClawParams=z.object({clawId:IdField("Claw id")});
const ClawDecisions=["active","rejected","delisted"];
const ModerateSchema=z.object({
Decision:z.enum(ClawDecisions,{errorMap:()=>({message:"Decision must be active, rejected or delisted."})}),
Reason:Text("Reason",5,500).optional()
},BodyOpts).strict().superRefine((Val,Ctx)=>{
if(Val.Decision!=="active"&&Val.Reason===undefined)Ctx.addIssue({code:"custom",path:["Reason"],message:"Reason is required to reject or delist a Claw."});
});
const ParsePackages=Text=>{
try{
return Text?JSON.parse(Text):[];
}catch{
return[];
}
};
const DlpSchema=z.object({
Decision:z.enum(["cleared_false_positive","confirmed"],{errorMap:()=>({message:"Decision must be cleared_false_positive or confirmed."})})
},BodyOpts).strict();
const DisputeSchema=z.object({
Resolution:z.enum(["full_refund","release_to_pouncer","split"],{errorMap:()=>({message:"Resolution must be full_refund, release_to_pouncer or split."})}),
ResolutionNote:Text("ResolutionNote",5,1000),
RefundAmount:Money("RefundAmount").optional()
},BodyOpts).strict().superRefine((Val,Ctx)=>{
if(Val.Resolution==="split"&&Val.RefundAmount===undefined)Ctx.addIssue({code:"custom",path:["RefundAmount"],message:"RefundAmount is required for a split."});
if(Val.Resolution!=="split"&&Val.RefundAmount!==undefined)Ctx.addIssue({code:"custom",path:["RefundAmount"],message:"RefundAmount is only allowed for a split."});
});
async function SyncDlpMessage(MongoMessageId,Decision){
try{
if(!MongoMessageId||!ObjectId.isValid(MongoMessageId))return false;
const Col=await MessagesCol();
const Result=await Col.updateOne({_id:new ObjectId(MongoMessageId)},{$set:{Status:Decision==="confirmed"?"blocked":"cleared"}});
return Result.matchedCount===1;
}catch(Err){
console.error("DLP message status not synced to Mongo:",Err.message);
return false;
}
}
Router.get("/overview",RequireAuth,RequireGovernance,async(Req,Res,Next)=>{
try{
EmptyQuery.parse(Req.query);
const Revenue=await QueryView("select * from dbo.VwPlatformRevenueMonthly order by RevenueYear desc,RevenueMonth desc");
const Funnel=await QueryView("select * from dbo.VwHuntFunnel order by TotalHuntsTally desc,CategoryId");
const Disputes=await QueryView("select f.OpenDisputeId as DisputeId,s.* from dbo.VwPaymentEscrowSummary s join(select distinct EngagementId,OpenDisputeId from dbo.VwEngagementFinancials where OpenDisputeId is not null) f on f.EngagementId=s.EngagementId order by f.OpenDisputeId desc");
const DlpQueue=Req.AuthUser.IsAdmin?await QueryView("select top 100 * from dbo.VwDlpAdminQueue order by case when Status='open' then 0 else 1 end,RiskScore desc,IncidentId desc"):null;
return Res.json({Revenue,Funnel,Disputes,DlpQueue});
}catch(Err){
Next(Err);
}
});
Router.post("/dlp/:incidentId/resolve",RequireAuth,RequireAdmin,async(Req,Res,Next)=>{
try{
const {incidentId:IncidentId}=DlpParams.parse(Req.params);
const {Decision}=DlpSchema.parse(Req.body);
const {Rows}=await CallProc("dbo.UspResolveDlpIncident",[
{Name:"IncidentId",Type:SqlTypes.Int,Value:IncidentId},
{Name:"AdminId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"Decision",Type:SqlTypes.NVarChar(24),Value:Decision}
]);
const Incident=Rows[0];
const MessageSynced=await SyncDlpMessage(Incident?.MongoMessageId,Decision);
return Res.json({Incident,MessageSynced});
}catch(Err){
Next(Err);
}
});
Router.post("/disputes/:disputeId/resolve",RequireAuth,RequireAdmin,async(Req,Res,Next)=>{
try{
const {disputeId:DisputeId}=DisputeParams.parse(Req.params);
const Input=DisputeSchema.parse(Req.body);
const {Rows}=await CallProc("dbo.UspResolveDispute",[
{Name:"DisputeId",Type:SqlTypes.Int,Value:DisputeId},
{Name:"AdminId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"Resolution",Type:SqlTypes.NVarChar(18),Value:Input.Resolution},
{Name:"ResolutionNote",Type:SqlTypes.NVarChar(1000),Value:Input.ResolutionNote},
{Name:"RefundAmount",Type:SqlTypes.Decimal(12,2),Value:Input.RefundAmount??null}
]);
return Res.json({Dispute:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/pouncers/:pouncerId/evaluate-rank",RequireAuth,RequireAdmin,async(Req,Res,Next)=>{
try{
const {pouncerId:PouncerId}=PouncerParams.parse(Req.params);
EmptyBody.parse(Req.body??{});
await CallProc("dbo.UspEvaluateMeritRank",[{Name:"PouncerId",Type:SqlTypes.Int,Value:PouncerId}]);
return Res.json({PouncerId,Evaluated:true});
}catch(Err){
Next(Err);
}
});
Router.get("/claws/pending",RequireAuth,RequireAdmin,async(Req,Res,Next)=>{
try{
EmptyQuery.parse(Req.query);
const {Rows}=await CallProc("dbo.UspListPendingClaws",[{Name:"AdminId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId}]);
const Claws=Rows.map(({PackagesJson,...Row})=>({...Row,Packages:ParsePackages(PackagesJson)}));
return Res.json({Claws,Tally:Claws.length});
}catch(Err){
Next(Err);
}
});
Router.post("/claws/:clawId/moderate",RequireAuth,RequireAdmin,async(Req,Res,Next)=>{
try{
const {clawId:ClawId}=ClawParams.parse(Req.params);
EmptyQuery.parse(Req.query);
const Input=ModerateSchema.parse(Req.body);
const {Rows}=await CallProc("dbo.UspModerateClaw",[
{Name:"AdminId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"ClawId",Type:SqlTypes.Int,Value:ClawId},
{Name:"Decision",Type:SqlTypes.NVarChar(10),Value:Input.Decision},
{Name:"Reason",Type:SqlTypes.NVarChar(500),Value:Input.Reason??null}
]);
return Res.json({Claw:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/jobs/run",RequireAuth,RequireAdmin,async(Req,Res,Next)=>{
try{
EmptyBody.parse(Req.body??{});
const Cleared=await CallProc("dbo.UspJobClearBalances");
const Released=await CallProc("dbo.UspJobAutoAcceptDeliveries");
const Late=await CallProc("dbo.UspJobFlagLateEngagements");
return Res.json({Executed:true,ClearedTally:Cleared.Rows[0]?.ClearedTally??0,ReleasedTally:Released.Rows[0]?.ReleasedTally??0,LateEngagementsTally:Late.Rows.length});
}catch(Err){
Next(Err);
}
});
export default Router;
