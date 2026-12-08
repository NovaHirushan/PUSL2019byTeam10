import express from "express";
import {z} from "zod";
import {CallProc,QueryView,SqlTypes} from "../db/MssqlPool.js";
import {BehaviorEventsCol,Int32} from "../db/MongoPool.js";
import {RequireAuth,RequireClient,RequirePouncer} from "../middleware/AuthMiddleware.js";
const Router=express.Router();
const MaxInt=2147483647;
const MaxMoney=9999999999.99;
const Tiers=["basic","standard","premium"];
const IdField=Label=>z.union([z.string(),z.number()],{errorMap:()=>({message:`${Label} must be a positive integer.`})}).transform(Val=>String(Val).trim()).refine(Val=>/^[1-9]\d{0,9}$/.test(Val)&&Number(Val)<=MaxInt,`${Label} must be a positive integer.`).transform(Number);
const IdBody=Label=>z.number({required_error:`${Label} is required.`,invalid_type_error:`${Label} must be a number.`}).int(`${Label} must be a whole number.`).positive(`${Label} must be a positive integer.`).max(MaxInt,`${Label} is out of range.`);
const Money=(Label,AllowZero)=>z.number({required_error:`${Label} is required.`,invalid_type_error:`${Label} must be a number.`}).finite(`${Label} must be a finite number.`).refine(Val=>AllowZero?Val>=0:Val>0,AllowZero?`${Label} cannot be negative.`:`${Label} must be greater than zero.`).refine(Val=>Val<=MaxMoney,`${Label} is too large.`).refine(Val=>Math.abs(Val*100-Math.round(Val*100))<1e-6,`${Label} can have at most 2 decimal places.`);
const Text=(Label,Min,Max)=>z.string({required_error:`${Label} is required.`,invalid_type_error:`${Label} must be text.`}).trim().min(Min,`${Label} must be at least ${Min} characters.`).max(Max,`${Label} must be at most ${Max} characters.`);
const PackageSchema=Label=>z.object({
Price:Money(`${Label}.Price`,false),
ComputeAllowance:Money(`${Label}.ComputeAllowance`,true).default(0),
DeliveryDays:z.number({required_error:`${Label}.DeliveryDays is required.`,invalid_type_error:`${Label}.DeliveryDays must be a number.`}).int(`${Label}.DeliveryDays must be a whole number.`).min(1,`${Label}.DeliveryDays must be at least 1.`).max(365,`${Label}.DeliveryDays must be at most 365.`)
},{required_error:`${Label} package is required.`,invalid_type_error:`${Label} must be an object.`}).strict();
const CreateSchema=z.object({
CategoryId:IdBody("CategoryId"),
Title:Text("Title",8,120),
Description:Text("Description",30,2000),
Basic:PackageSchema("Basic"),
Standard:PackageSchema("Standard"),
Premium:PackageSchema("Premium")
},{required_error:"Request body is required.",invalid_type_error:"Request body must be a JSON object."}).strict();
const OrderSchema=z.object({
Tier:z.enum(Tiers,{errorMap:()=>({message:"Tier must be basic, standard or premium."})}),
IntakeNotes:Text("IntakeNotes",1,1000).nullable().optional()
},{required_error:"Request body is required.",invalid_type_error:"Request body must be a JSON object."}).strict();
const Sorts=["rating","newest","price_asc","price_desc"];
const PriceQuery=Label=>z.string({invalid_type_error:`${Label} must be a single value.`}).trim().regex(/^\d{1,10}(\.\d{1,2})?$/,`${Label} must be a non-negative amount with at most 2 decimal places.`).transform(Number).refine(Val=>Val<=MaxMoney,`${Label} is too large.`);
const ListQuerySchema=z.object({
CategoryId:IdField("CategoryId").optional(),
PouncerId:IdField("PouncerId").optional(),
Search:z.string({invalid_type_error:"Search must be a single value."}).trim().max(100,"Search must be at most 100 characters.").optional().transform(Val=>Val||null),
MinPrice:PriceQuery("MinPrice").optional(),
MaxPrice:PriceQuery("MaxPrice").optional(),
Sort:z.enum(Sorts,{errorMap:()=>({message:"Sort must be rating, newest, price_asc or price_desc."})}).default("rating"),
Page:IdField("Page").refine(Val=>Val<=10000,"Page must be at most 10000.").default("1"),
PageSize:IdField("PageSize").refine(Val=>Val<=100,"PageSize must be at most 100.").default("20")
}).strict().refine(Val=>Val.MinPrice===undefined||Val.MaxPrice===undefined||Val.MinPrice<=Val.MaxPrice,{message:"MinPrice must not exceed MaxPrice.",path:["MinPrice"]});
const LikePattern=Val=>Val?`%${Val.replace(/[\\%_[]/g,Char=>`\\${Char}`)}%`:null;
const ListSql="select x.*,count(*) over() as TotalTally from(select distinct mc.ClawId,mc.PouncerId,mc.PouncerName,mc.PouncerCountry,mc.RankName,mc.BayesianRating,mc.ReviewCount,mc.CategoryId,mc.CategoryName,mc.Title,mc.Description,mc.CoverFileId,mc.AvgRating,mc.OrdersCompleted,mc.PublishedAt,mc.StartingPrice from dbo.VwMarketplaceClaws mc where mc.ClawStatus=N'active' and mc.PouncerStatus=N'active' and (@CategoryId is null or exists(select 1 from dbo.VwAiTaxonomy t where t.CategoryId=mc.CategoryId and (t.CategoryId=@CategoryId or t.ParentCategoryId=@CategoryId or t.RootCategoryId=@CategoryId))) and (@PouncerId is null or mc.PouncerId=@PouncerId) and (@Search is null or mc.Title like @Search escape N'\\' or mc.Description like @Search escape N'\\' or mc.PouncerName like @Search escape N'\\' or mc.CategoryName like @Search escape N'\\') and (@MinPrice is null or mc.StartingPrice>=@MinPrice) and (@MaxPrice is null or mc.StartingPrice<=@MaxPrice)) x order by case when @Sort=N'price_asc' then x.StartingPrice end asc,case when @Sort=N'price_desc' then x.StartingPrice end desc,case when @Sort=N'newest' then x.PublishedAt end desc,x.BayesianRating desc,x.ClawId desc offset @Skip rows fetch next @Take rows only";
const CoverSchema=z.object({
FileId:IdBody("FileId")
},{required_error:"Request body is required.",invalid_type_error:"Request body must be a JSON object."}).strict();
const ClawParams=z.object({id:IdField("Claw id")});
const ClawCols=["ClawId","PouncerId","PouncerName","PouncerCountry","RankName","BayesianRating","ReviewCount","OnTimeRate","CategoryId","CategoryName","Title","Description","ClawStatus","CoverFileId","AvgRating","OrdersCompleted","CreatedAt","PublishedAt","StartingPrice"];
const PackageCols=["Tier","PackageName","PackageDescription","Price","IncludedComputeAllowance","DeliveryDays","RevisionsIncluded","LatencyTargetMs","AccuracyTarget"];
const Pick=(Row,Cols)=>Object.fromEntries(Cols.map(Col=>[Col,Row[Col]]));
const GroupClaws=Rows=>{
const ByClaw=new Map();
for(const Row of Rows){
if(!ByClaw.has(Row.ClawId))ByClaw.set(Row.ClawId,{...Pick(Row,ClawCols),Packages:[]});
ByClaw.get(Row.ClawId).Packages.push(Pick(Row,PackageCols));
}
return[...ByClaw.values()];
};
const TierOrder="case Tier when N'basic' then 1 when N'standard' then 2 else 3 end";
Router.get("/",async(Req,Res,Next)=>{
try{
const Input=ListQuerySchema.parse(Req.query);
const Rows=await QueryView(ListSql,[
{Name:"CategoryId",Type:SqlTypes.Int,Value:Input.CategoryId??null},
{Name:"PouncerId",Type:SqlTypes.Int,Value:Input.PouncerId??null},
{Name:"Search",Type:SqlTypes.NVarChar(210),Value:LikePattern(Input.Search)},
{Name:"MinPrice",Type:SqlTypes.Decimal(12,2),Value:Input.MinPrice??null},
{Name:"MaxPrice",Type:SqlTypes.Decimal(12,2),Value:Input.MaxPrice??null},
{Name:"Sort",Type:SqlTypes.NVarChar(10),Value:Input.Sort},
{Name:"Skip",Type:SqlTypes.Int,Value:(Input.Page-1)*Input.PageSize},
{Name:"Take",Type:SqlTypes.Int,Value:Input.PageSize}
]);
const Total=Rows[0]?.TotalTally??0;
const Claws=Rows.map(({TotalTally,...Claw})=>Claw);
return Res.json({Claws,Page:Input.Page,PageSize:Input.PageSize,Total,HasMore:Input.Page*Input.PageSize<Total});
}catch(Err){
Next(Err);
}
});
Router.get("/mine",RequireAuth,RequirePouncer,async(Req,Res,Next)=>{
try{
const Rows=await QueryView(`select * from dbo.VwMarketplaceClaws where PouncerId=@PouncerId order by ClawId desc,${TierOrder}`,[{Name:"PouncerId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId}]);
return Res.json({Claws:GroupClaws(Rows)});
}catch(Err){
Next(Err);
}
});
Router.get("/:id",async(Req,Res,Next)=>{
try{
const {id:ClawId}=ClawParams.parse(Req.params);
const Rows=await QueryView(`select * from dbo.VwMarketplaceClaws where ClawId=@ClawId and ClawStatus=N'active' and PouncerStatus=N'active' order by ${TierOrder}`,[{Name:"ClawId",Type:SqlTypes.Int,Value:ClawId}]);
const Claw=GroupClaws(Rows)[0];
if(!Claw)return Res.status(404).json({Error:"Claw not found."});
return Res.json({Claw});
}catch(Err){
Next(Err);
}
});
Router.post("/",RequireAuth,RequirePouncer,async(Req,Res,Next)=>{
try{
const Input=CreateSchema.parse(Req.body);
const Params=[
{Name:"PouncerId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"CategoryId",Type:SqlTypes.Int,Value:Input.CategoryId},
{Name:"Title",Type:SqlTypes.NVarChar(120),Value:Input.Title},
{Name:"Description",Type:SqlTypes.NVarChar(2000),Value:Input.Description}
];
for(const Label of ["Basic","Standard","Premium"]){
Params.push(
{Name:`${Label}Price`,Type:SqlTypes.Decimal(12,2),Value:Input[Label].Price},
{Name:`${Label}Compute`,Type:SqlTypes.Decimal(12,2),Value:Input[Label].ComputeAllowance},
{Name:`${Label}Days`,Type:SqlTypes.Int,Value:Input[Label].DeliveryDays}
);
}
const {Rows}=await CallProc("dbo.UspCreateClaw",Params);
return Res.status(201).json({Claw:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/:id/cover",RequireAuth,RequirePouncer,async(Req,Res,Next)=>{
try{
const {id:ClawId}=ClawParams.parse(Req.params);
const Input=CoverSchema.parse(Req.body);
const {Rows}=await CallProc("dbo.UspSetClawCover",[
{Name:"PouncerId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"ClawId",Type:SqlTypes.Int,Value:ClawId},
{Name:"FileId",Type:SqlTypes.Int,Value:Input.FileId}
]);
if(!Rows[0])throw Object.assign(new Error("Claw was not returned after setting the cover."),{statusCode:500});
return Res.json({Claw:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/:id/orders",RequireAuth,RequireClient,async(Req,Res,Next)=>{
try{
const {id:ClawId}=ClawParams.parse(Req.params);
const Input=OrderSchema.parse(Req.body);
const {Rows}=await CallProc("dbo.UspOrderClaw",[
{Name:"ClawId",Type:SqlTypes.Int,Value:ClawId},
{Name:"Tier",Type:SqlTypes.NVarChar(10),Value:Input.Tier},
{Name:"ClientId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"IntakeNotes",Type:SqlTypes.NVarChar(1000),Value:Input.IntakeNotes??null}
]);
const Engagement=Rows[0];
if(!Engagement)throw Object.assign(new Error("Engagement was not returned after ordering."),{statusCode:500});
try{
const Events=await BehaviorEventsCol();
await Events.insertOne({UserId:new Int32(Req.AuthUser.UserId),EventType:"claw_ordered",EntityType:"engagement",EntityId:new Int32(Engagement.EngagementId),Meta:{ClawId,Tier:Input.Tier},Ts:new Date()});
}catch(EventErr){
console.error("Behavior event save failed for Engagement",Engagement.EngagementId,EventErr);
}
return Res.status(201).json({Engagement});
}catch(Err){
Next(Err);
}
});
export default Router;
