import express from "express";
import {z} from "zod";
import {CallProc,QueryView,SqlTypes} from "../db/MssqlPool.js";
import {MessagesCol,ObjectId} from "../db/MongoPool.js";
import {RequireAuth,RequireStaff} from "../middleware/AuthMiddleware.js";
const Router=express.Router();
Router.get("/overview",RequireAuth,RequireStaff,async(Req,Res,Next)=>{
try{
const Revenue=await QueryView("select * from dbo.VwPlatformRevenueMonthly");
const Funnel=await QueryView("select * from dbo.VwHuntFunnel order by TotalHuntsTally desc");
const DlpQueue=await QueryView("select * from dbo.VwDlpAdminQueue order by case when IncidentStatus='quarantined' then 0 else 1 end,RiskScore desc");
const Disputes=await QueryView("select d.*,cu.DisplayName as ClientName,pu.DisplayName as PouncerName,dbo.FnEscrowBalance(d.EngagementId) as HeldEscrowUsd from dbo.Dispute d join dbo.Engagement e on e.EngagementId=d.EngagementId join dbo.UserAccount cu on cu.UserId=e.ClientId join dbo.UserAccount pu on pu.UserId=e.PouncerId order by case when d.DisputeStatus in('open','under_review') then 0 else 1 end,d.DisputeId desc");
const LedgerProof=await QueryView("select sum(case when Direction='DR' then AmountUsd else 0.00 end) as TotalDebitsUsd,sum(case when Direction='CR' then AmountUsd else 0.00 end) as TotalCreditsUsd,sum(case when Direction='DR' then AmountUsd else -AmountUsd end) as NetLedgerImbalanceUsd from dbo.LedgerEntry");
return Res.json({Revenue,Funnel,DlpQueue,Disputes,LedgerProof:LedgerProof[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/dlp/:incidentId/resolve",RequireAuth,RequireStaff,async(Req,Res,Next)=>{
try{
const IncidentId=Number(Req.params.incidentId);
const {Decision}=z.object({Decision:z.enum(["confirmed_violation","false_positive"])}).parse(Req.body);
const {Rows}=await CallProc("dbo.UspResolveDlpIncident",[
{Name:"IncidentId",Type:SqlTypes.Int,Value:IncidentId},
{Name:"StaffId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"Decision",Type:SqlTypes.VarChar(30),Value:Decision}
]);
const Updated=Rows[0];
if(Updated?.MongoMessageObjectId&&ObjectId.isValid(Updated.MongoMessageObjectId)){
const Col=await MessagesCol();
const NextMongoStatus=Decision==="confirmed_violation"?"blocked":"cleared";
await Col.updateOne({_id:new ObjectId(Updated.MongoMessageObjectId)},{$set:{Status:NextMongoStatus}});
}
return Res.json({Incident:Updated});
}catch(Err){
Next(Err);
}
});
Router.post("/disputes/:disputeId/resolve",RequireAuth,RequireStaff,async(Req,Res,Next)=>{
try{
const DisputeId=Number(Req.params.disputeId);
const Input=z.object({
ResolutionOutcome:z.enum(["resolved_client","resolved_pouncer","split_settlement"]),
ResolutionNotes:z.string().min(5).max(1500)
}).parse(Req.body);
const {Rows}=await CallProc("dbo.UspResolveDispute",[
{Name:"DisputeId",Type:SqlTypes.Int,Value:DisputeId},
{Name:"StaffId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"ResolutionOutcome",Type:SqlTypes.VarChar(25),Value:Input.ResolutionOutcome},
{Name:"ResolutionNotes",Type:SqlTypes.NVarChar(1500),Value:Input.ResolutionNotes}
]);
return Res.json({Dispute:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/jobs/run",RequireAuth,RequireStaff,async(Req,Res,Next)=>{
try{
await CallProc("dbo.UspJobClearBalances");
await CallProc("dbo.UspJobAutoAcceptDeliveries");
const Late=await CallProc("dbo.UspJobFlagLateEngagements");
return Res.json({Executed:true,LateEngagementsCount:Late.Rows.length});
}catch(Err){
Next(Err);
}
});
export default Router;