import express from "express";
import {z} from "zod";
import {CallProc,QueryView,SqlTypes} from "../db/MssqlPool.js";
import {Int32,ObjectId,ProjectAiSpecsCol} from "../db/MongoPool.js";
import {RequireAuth,RequireClient,RequirePouncer} from "../middleware/AuthMiddleware.js";
const Router=express.Router();
Router.get("/",async(Req,Res,Next)=>{
try{
const StatusFilter=Req.query.Status||null;
const Hunts=await QueryView(
"select * from dbo.VwClientProjectTracker where (@Status is null or ProjectStatus=@Status) order by ProjectId desc",
[{Name:"Status",Type:SqlTypes.VarChar(20),Value:StatusFilter}]
);
return Res.json({Hunts});
}catch(Err){
Next(Err);
}
});
Router.get("/:id",async(Req,Res,Next)=>{
try{
const ProjectId=Number(Req.params.id);
const Rows=await QueryView("select p.*,t.ClientName,t.DomainName,t.SpecialtyName,t.ProposalTally,t.ActiveEngagementTally from dbo.Project p join dbo.VwClientProjectTracker t on t.ProjectId=p.ProjectId where p.ProjectId=@Id",[{Name:"Id",Type:SqlTypes.Int,Value:ProjectId}]);
if(!Rows[0])return Res.status(404).json({Error:"Hunt not found."});
const Skills=await QueryView("select prs.IsMandatory,sk.SkillId,sk.SkillName,sk.SkillCategory from dbo.ProjectRequiredSkill prs join dbo.AiSkill sk on sk.SkillId=prs.SkillId where prs.ProjectId=@Id",[{Name:"Id",Type:SqlTypes.Int,Value:ProjectId}]);
const Proposals=await QueryView("select pr.*,vs.DisplayName as PouncerName,vs.RankCode,vs.RankTitle,vs.BayesianRating,vs.OnTimePct from dbo.Proposal pr join dbo.VwPouncerSummary vs on vs.PouncerId=pr.PouncerId where pr.ProjectId=@Id order by pr.CreatedAt desc",[{Name:"Id",Type:SqlTypes.Int,Value:ProjectId}]);
const SpecsCol=await ProjectAiSpecsCol();
const AiSpecDoc=await SpecsCol.findOne({ProjectId:new Int32(ProjectId)});
return Res.json({Hunt:Rows[0],RequiredSkills:Skills,Proposals,AiSpecDoc});
}catch(Err){
Next(Err);
}
});
Router.post("/",RequireAuth,RequireClient,async(Req,Res,Next)=>{
let InsertedMongoId=null;
try{
const Input=z.object({
SpecialtyId:z.number().int().positive(),
DomainCode:z.enum(["ML","DL","NLP","CV","GENAI","DA"]),
Title:z.string().min(8).max(200),
Summary:z.string().min(15).max(3000),
BudgetMinUsd:z.number().min(50),
BudgetMaxUsd:z.number().min(50),
ComputeBudgetUsd:z.number().min(0).default(0),
PositionsAvailable:z.number().int().min(1).max(20).default(1),
IsConfidential:z.boolean().default(false),
RequiresNda:z.boolean().default(false),
DeadlineDays:z.number().int().min(1).max(365).default(30),
SpecPayload:z.record(z.any()).default({TargetLatencyMs:150,DeploymentTarget:"Docker"})
}).parse(Req.body);
const SpecsCol=await ProjectAiSpecsCol();
const MongoObjectId=new ObjectId();
InsertedMongoId=MongoObjectId;
await SpecsCol.insertOne({
_id:MongoObjectId,
ProjectId:new Int32(0),
DomainCode:Input.DomainCode,
SpecPayload:Input.SpecPayload,
CreatedAt:new Date()
});
const DeadlineAt=new Date(Date.now()+Input.DeadlineDays*24*3600*1000);
const {Rows}=await CallProc("dbo.UspPublishProject",[
{Name:"ClientId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"OrgId",Type:SqlTypes.Int,Value:null},
{Name:"SpecialtyId",Type:SqlTypes.Int,Value:Input.SpecialtyId},
{Name:"Title",Type:SqlTypes.NVarChar(200),Value:Input.Title},
{Name:"Summary",Type:SqlTypes.NVarChar(3000),Value:Input.Summary},
{Name:"MongoSpecObjectId",Type:SqlTypes.Char(24),Value:MongoObjectId.toHexString()},
{Name:"BudgetMinUsd",Type:SqlTypes.Decimal(12,2),Value:Input.BudgetMinUsd},
{Name:"BudgetMaxUsd",Type:SqlTypes.Decimal(12,2),Value:Input.BudgetMaxUsd},
{Name:"ComputeBudgetUsd",Type:SqlTypes.Decimal(12,2),Value:Input.ComputeBudgetUsd},
{Name:"PositionsAvailable",Type:SqlTypes.Int,Value:Input.PositionsAvailable},
{Name:"IsConfidential",Type:SqlTypes.Bit,Value:Input.IsConfidential},
{Name:"RequiresNda",Type:SqlTypes.Bit,Value:Input.RequiresNda},
{Name:"DeadlineAt",Type:SqlTypes.DateTime2,Value:DeadlineAt}
]);
const CreatedHunt=Rows[0];
await SpecsCol.updateOne({_id:MongoObjectId},{$set:{ProjectId:new Int32(CreatedHunt.ProjectId)}});
return Res.status(201).json({Hunt:CreatedHunt});
}catch(Err){
if(InsertedMongoId){
const SpecsCol=await ProjectAiSpecsCol();
await SpecsCol.deleteOne({_id:InsertedMongoId}).catch(()=>{});
}
Next(Err);
}
});
Router.post("/:id/proposals",RequireAuth,RequirePouncer,async(Req,Res,Next)=>{
try{
const ProjectId=Number(Req.params.id);
const Input=z.object({
CoverPitch:z.string().min(15).max(2500),
ProposedLaborUsd:z.number().min(50),
ProposedComputeUsd:z.number().min(0).default(0),
ProposedDays:z.number().int().min(1).max(365)
}).parse(Req.body);
const {Rows}=await CallProc("dbo.UspSubmitProposal",[
{Name:"ProjectId",Type:SqlTypes.Int,Value:ProjectId},
{Name:"PouncerId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"CoverPitch",Type:SqlTypes.NVarChar(2500),Value:Input.CoverPitch},
{Name:"ProposedLaborUsd",Type:SqlTypes.Decimal(12,2),Value:Input.ProposedLaborUsd},
{Name:"ProposedComputeUsd",Type:SqlTypes.Decimal(12,2),Value:Input.ProposedComputeUsd},
{Name:"ProposedDays",Type:SqlTypes.Int,Value:Input.ProposedDays}
]);
return Res.status(201).json({Proposal:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/proposals/:proposalId/accept",RequireAuth,RequireClient,async(Req,Res,Next)=>{
try{
const ProposalId=Number(Req.params.proposalId);
const {Rows}=await CallProc("dbo.UspAcceptProposal",[
{Name:"ProposalId",Type:SqlTypes.Int,Value:ProposalId},
{Name:"ClientId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId}
]);
return Res.status(201).json({Engagement:Rows[0]});
}catch(Err){
Next(Err);
}
});
export default Router;