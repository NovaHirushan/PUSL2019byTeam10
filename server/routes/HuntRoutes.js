import express from "express";
import {z} from "zod";
import {CallProc,QueryView,SqlTypes} from "../db/MssqlPool.js";
import {Int32,ObjectId,ProjectAiSpecsCol} from "../db/MongoPool.js";
import {RequireAuth,RequireClient,RequirePouncer} from "../middleware/AuthMiddleware.js";
const Router=express.Router();
const MaxInt=2147483647;
const MaxMoney=9999999999.99;
const HuntStatuses=["draft","open","in_progress","completed","cancelled"];
const IdField=Label=>z.union([z.string(),z.number()],{errorMap:()=>({message:`${Label} must be a positive integer.`})}).transform(Val=>String(Val).trim()).refine(Val=>/^[1-9]\d{0,9}$/.test(Val)&&Number(Val)<=MaxInt,`${Label} must be a positive integer.`).transform(Number);
const IdBody=Label=>z.number({required_error:`${Label} is required.`,invalid_type_error:`${Label} must be a number.`}).int(`${Label} must be a whole number.`).positive(`${Label} must be a positive integer.`).max(MaxInt,`${Label} is out of range.`);
const Money=(Label,AllowZero)=>z.number({required_error:`${Label} is required.`,invalid_type_error:`${Label} must be a number.`}).finite(`${Label} must be a finite number.`).refine(Val=>AllowZero?Val>=0:Val>0,AllowZero?`${Label} cannot be negative.`:`${Label} must be greater than zero.`).refine(Val=>Val<=MaxMoney,`${Label} is too large.`).refine(Val=>Math.abs(Val*100-Math.round(Val*100))<1e-6,`${Label} can have at most 2 decimal places.`);
const Text=(Label,Min,Max)=>z.string({required_error:`${Label} is required.`,invalid_type_error:`${Label} must be text.`}).trim().min(Min,`${Label} must be at least ${Min} characters.`).max(Max,`${Label} must be at most ${Max} characters.`);
const Flag=Label=>z.boolean({invalid_type_error:`${Label} must be true or false.`});
const ParseDay=Val=>{
const Match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(Val);
if(!Match)return null;
const Day=new Date(Date.UTC(Number(Match[1]),Number(Match[2])-1,Number(Match[3])));
return Day.toISOString().slice(0,10)===Val?Day:null;
};
const TodayUtc=()=>new Date(new Date().toISOString().slice(0,10)+"T00:00:00Z");
const DeadlineField=z.string({required_error:"DeadlineDate is required.",invalid_type_error:"DeadlineDate must be a YYYY-MM-DD string."}).refine(Val=>ParseDay(Val)!==null,"DeadlineDate must be a valid date in YYYY-MM-DD format.").refine(Val=>!ParseDay(Val)||ParseDay(Val)>=TodayUtc(),"DeadlineDate cannot be in the past.").refine(Val=>!ParseDay(Val)||ParseDay(Val)<=new Date(TodayUtc().getTime()+730*86400000),"DeadlineDate must be within 2 years.").transform(ParseDay);
const RequirementSchema=z.object({
RequirementText:Text("RequirementText",5,500),
IsMandatory:Flag("IsMandatory").default(true),
AcceptanceMetric:Text("AcceptanceMetric",1,120).nullable().optional()
},{invalid_type_error:"Each requirement must be an object."}).strict();
const SkillSchema=z.object({
SkillId:IdBody("SkillId"),
Importance:z.enum(["required","preferred"],{errorMap:()=>({message:"Importance must be required or preferred."})}).default("required")
},{invalid_type_error:"Each skill must be an object."}).strict();
const AiSpecSchema=z.object({
DomainCode:z.enum(["ML","DL","NLP","CV","GENAI","DA"],{errorMap:()=>({message:"DomainCode must be one of ML, DL, NLP, CV, GENAI, DA."})}),
SpecPayload:z.record(z.any(),{invalid_type_error:"SpecPayload must be an object."}).refine(Val=>Object.keys(Val).length>0,"SpecPayload cannot be empty.").refine(Val=>JSON.stringify(Val).length<=20000,"SpecPayload is too large.")
},{invalid_type_error:"AiSpec must be an object."}).strict();
const PublishSchema=z.object({
OrganizationId:IdBody("OrganizationId").nullable().optional(),
CategoryId:IdBody("CategoryId"),
Title:Text("Title",8,150),
Description:Text("Description",30,3000),
DataSensitivity:z.enum(["public","internal","confidential_nda","regulated"],{errorMap:()=>({message:"DataSensitivity must be public, internal, confidential_nda or regulated."})}).default("public"),
NdaRequired:Flag("NdaRequired").default(false),
BudgetLabor:Money("BudgetLabor",false),
CloudComputeBudget:Money("CloudComputeBudget",true).default(0),
PositionsNeeded:z.number({invalid_type_error:"PositionsNeeded must be a number."}).int("PositionsNeeded must be a whole number.").min(1,"PositionsNeeded must be at least 1.").max(20,"PositionsNeeded must be at most 20.").default(1),
DeadlineDate:DeadlineField,
Requirements:z.array(RequirementSchema,{required_error:"Requirements is required.",invalid_type_error:"Requirements must be an array."}).min(1,"A Hunt needs at least one requirement.").max(25,"A Hunt can have at most 25 requirements."),
Skills:z.array(SkillSchema,{required_error:"Skills is required.",invalid_type_error:"Skills must be an array."}).min(1,"A Hunt needs at least one skill.").max(15,"A Hunt can have at most 15 skills.").refine(List=>new Set(List.map(Item=>Item.SkillId)).size===List.length,"Skills cannot repeat a SkillId."),
AiSpec:AiSpecSchema.optional()
},{required_error:"Request body is required.",invalid_type_error:"Request body must be a JSON object."}).strict();
const ProposalSchema=z.object({
CoverLetter:Text("CoverLetter",30,2000),
ProposedLabor:Money("ProposedLabor",false),
EstimatedComputeCost:Money("EstimatedComputeCost",true).default(0),
DeliveryDays:z.number({required_error:"DeliveryDays is required.",invalid_type_error:"DeliveryDays must be a number."}).int("DeliveryDays must be a whole number.").min(1,"DeliveryDays must be at least 1.").max(365,"DeliveryDays must be at most 365.")
},{required_error:"Request body is required.",invalid_type_error:"Request body must be a JSON object."}).strict();
const ListQuerySchema=z.object({
Status:z.enum(HuntStatuses,{errorMap:()=>({message:`Status must be one of ${HuntStatuses.join(", ")}.`})}).optional(),
CategoryName:Text("CategoryName",1,80).optional(),
CategoryId:IdField("CategoryId").optional(),
Search:Text("Search",1,100).optional(),
Mine:z.enum(["true","1","false","0"],{errorMap:()=>({message:"Mine must be true, 1, false or 0."})}).transform(Val=>Val==="true"||Val==="1").optional(),
Page:IdField("Page").refine(Val=>Val<=10000,"Page must be at most 10000.").default("1"),
PageSize:IdField("PageSize").refine(Val=>Val<=100,"PageSize must be at most 100.").default("20")
});
const AttachmentKinds=["brief","sample_dataset","schema_spec","production_dataset"];
const AttachSchema=z.object({
FileId:IdBody("FileId"),
AttachmentKind:z.enum(AttachmentKinds,{errorMap:()=>({message:`AttachmentKind must be one of ${AttachmentKinds.join(", ")}.`})})
},{required_error:"Request body is required.",invalid_type_error:"Request body must be a JSON object."}).strict();
const HuntParams=z.object({id:IdField("Hunt id")});
const ProposalParams=z.object({proposalId:IdField("Proposal id")});
const EmptyBody=z.object({},{invalid_type_error:"Request body must be a JSON object."}).strict("This endpoint takes no request body fields.");
const MineFlag=Req=>["true","1"].includes(String(Req.query?.Mine??"").trim().toLowerCase());
const MineAuth=(Req,Res,Next)=>MineFlag(Req)?RequireAuth(Req,Res,Next):Next();
const LikePattern=Val=>`%${Val.replace(/[\\%_[]/g,Char=>"\\"+Char)}%`;
Router.get("/",MineAuth,async(Req,Res,Next)=>{
try{
const Input=ListQuerySchema.parse(Req.query);
const ClientId=Input.Mine?Req.AuthUser?.UserId:null;
if(Input.Mine&&!ClientId)return Res.status(401).json({Error:"Authentication required."});
const Skip=(Input.Page-1)*Input.PageSize;
const Rows=await QueryView(
"select h.*,count(*) over() as TotalTally from dbo.VwClientProjectTracker h where (@Status is null or h.Status=@Status) and (@CategoryName is null or h.CategoryName=@CategoryName) and (@ClientId is null or h.ClientId=@ClientId) and (@Search is null or h.Title like @Search escape N'\\' or h.CategoryName like @Search escape N'\\' or h.ClientName like @Search escape N'\\') and (@CategoryId is null or exists(select 1 from dbo.VwAiTaxonomy t where t.Name=h.CategoryName and (t.CategoryId=@CategoryId or t.ParentCategoryId=@CategoryId or t.RootCategoryId=@CategoryId))) order by h.ProjectId desc offset @Skip rows fetch next @Take rows only",
[
{Name:"Status",Type:SqlTypes.NVarChar(12),Value:Input.Status||null},
{Name:"CategoryName",Type:SqlTypes.NVarChar(80),Value:Input.CategoryName||null},
{Name:"CategoryId",Type:SqlTypes.Int,Value:Input.CategoryId??null},
{Name:"ClientId",Type:SqlTypes.Int,Value:ClientId??null},
{Name:"Search",Type:SqlTypes.NVarChar(310),Value:Input.Search?LikePattern(Input.Search):null},
{Name:"Skip",Type:SqlTypes.Int,Value:Skip},
{Name:"Take",Type:SqlTypes.Int,Value:Input.PageSize}
]
);
const Total=Rows[0]?Number(Rows[0].TotalTally):0;
const Hunts=Rows.map(({TotalTally,...Hunt})=>Hunt);
return Res.json({Hunts,Page:Input.Page,PageSize:Input.PageSize,Total,HasMore:Skip+Hunts.length<Total});
}catch(Err){
Next(Err);
}
});
Router.get("/:id",async(Req,Res,Next)=>{
try{
const {id:ProjectId}=HuntParams.parse(Req.params);
const Rows=await QueryView("select * from dbo.VwClientProjectTracker where ProjectId=@ProjectId",[{Name:"ProjectId",Type:SqlTypes.Int,Value:ProjectId}]);
if(!Rows[0])return Res.status(404).json({Error:"Hunt not found."});
return Res.json({Hunt:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/",RequireAuth,RequireClient,async(Req,Res,Next)=>{
try{
const Input=PublishSchema.parse(Req.body);
const SpecId=Input.AiSpec?new ObjectId():null;
const {Rows}=await CallProc("dbo.UspPublishProject",[
{Name:"ClientId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"OrganizationId",Type:SqlTypes.Int,Value:Input.OrganizationId??null},
{Name:"CategoryId",Type:SqlTypes.Int,Value:Input.CategoryId},
{Name:"Title",Type:SqlTypes.NVarChar(150),Value:Input.Title},
{Name:"Description",Type:SqlTypes.NVarChar(3000),Value:Input.Description},
{Name:"DataSensitivity",Type:SqlTypes.NVarChar(16),Value:Input.DataSensitivity},
{Name:"NdaRequired",Type:SqlTypes.Bit,Value:Input.NdaRequired},
{Name:"BudgetLabor",Type:SqlTypes.Decimal(12,2),Value:Input.BudgetLabor},
{Name:"CloudComputeBudget",Type:SqlTypes.Decimal(12,2),Value:Input.CloudComputeBudget},
{Name:"PositionsNeeded",Type:SqlTypes.TinyInt,Value:Input.PositionsNeeded},
{Name:"DeadlineDate",Type:SqlTypes.Date,Value:Input.DeadlineDate},
{Name:"AiSpecRef",Type:SqlTypes.Char(24),Value:SpecId?SpecId.toHexString():null},
{Name:"RequirementsJson",Type:SqlTypes.NVarChar(),Value:JSON.stringify(Input.Requirements)},
{Name:"SkillsJson",Type:SqlTypes.NVarChar(),Value:JSON.stringify(Input.Skills)}
]);
const Hunt=Rows[0];
if(!Hunt)throw Object.assign(new Error("Hunt was not returned after publishing."),{statusCode:500});
let AiSpecSaved=null;
if(SpecId){
try{
const SpecsCol=await ProjectAiSpecsCol();
await SpecsCol.insertOne({_id:SpecId,ProjectId:new Int32(Hunt.ProjectId),DomainCode:Input.AiSpec.DomainCode,SpecPayload:Input.AiSpec.SpecPayload,CreatedAt:new Date()});
AiSpecSaved=true;
}catch(SpecErr){
console.error("AI spec save failed for Hunt",Hunt.ProjectId,SpecErr);
AiSpecSaved=false;
}
}
return Res.status(201).json({Hunt,AiSpecSaved});
}catch(Err){
Next(Err);
}
});
Router.post("/:id/attachments",RequireAuth,RequireClient,async(Req,Res,Next)=>{
try{
const {id:ProjectId}=HuntParams.parse(Req.params);
const Input=AttachSchema.parse(Req.body);
const {Rows}=await CallProc("dbo.UspAttachProjectFile",[
{Name:"ClientId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"ProjectId",Type:SqlTypes.Int,Value:ProjectId},
{Name:"FileId",Type:SqlTypes.Int,Value:Input.FileId},
{Name:"AttachmentKind",Type:SqlTypes.NVarChar(18),Value:Input.AttachmentKind}
]);
if(!Rows[0])throw Object.assign(new Error("Attachment was not returned after saving."),{statusCode:500});
return Res.status(201).json({Attachment:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/:id/proposals",RequireAuth,RequirePouncer,async(Req,Res,Next)=>{
try{
const {id:ProjectId}=HuntParams.parse(Req.params);
const Input=ProposalSchema.parse(Req.body);
const {Rows}=await CallProc("dbo.UspSubmitProposal",[
{Name:"ProjectId",Type:SqlTypes.Int,Value:ProjectId},
{Name:"PouncerId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"CoverLetter",Type:SqlTypes.NVarChar(2000),Value:Input.CoverLetter},
{Name:"ProposedLabor",Type:SqlTypes.Decimal(12,2),Value:Input.ProposedLabor},
{Name:"EstimatedComputeCost",Type:SqlTypes.Decimal(12,2),Value:Input.EstimatedComputeCost},
{Name:"DeliveryDays",Type:SqlTypes.Int,Value:Input.DeliveryDays}
]);
return Res.status(201).json({Proposal:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/proposals/:proposalId/accept",RequireAuth,RequireClient,async(Req,Res,Next)=>{
try{
const {proposalId:ProposalId}=ProposalParams.parse(Req.params);
EmptyBody.parse(Req.body??{});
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
