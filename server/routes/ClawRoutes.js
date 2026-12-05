import express from "express";
import {z} from "zod";
import {CallProc,QueryView,SqlTypes} from "../db/MssqlPool.js";
import {BehaviorEventsCol,Int32} from "../db/MongoPool.js";
import {RequireAuth,RequireClient,RequirePouncer} from "../middleware/AuthMiddleware.js";
const Router=express.Router();
Router.get("/",async(Req,Res,Next)=>{
try{
const DomainCode=Req.query.DomainCode||null;
const Claws=await QueryView(
"select c.ClawId,c.PouncerId,c.Title,c.Slug,c.Summary,c.ClawStatus,c.CreatedAt,vs.DisplayName as PouncerName,vs.RankCode,vs.RankTitle,vs.BayesianRating,vs.OnTimePct,sp.SpecialtyName,dm.DomainCode,dm.DomainName,(select min(t.LaborPriceUsd+t.EstimatedComputeUsd) from dbo.ClawPackageTier t where t.ClawId=c.ClawId) as StartingPriceUsd from dbo.Claw c join dbo.VwPouncerSummary vs on vs.PouncerId=c.PouncerId join dbo.AiSpecialty sp on sp.SpecialtyId=c.SpecialtyId join dbo.AiDomain dm on dm.DomainId=sp.DomainId where c.ClawStatus='active' and (@DomainCode is null or dm.DomainCode=@DomainCode) order by vs.BayesianRating desc,c.ClawId desc",
[{Name:"DomainCode",Type:SqlTypes.VarChar(20),Value:DomainCode}]
);
return Res.json({Claws});
}catch(Err){
Next(Err);
}
});
Router.get("/:id",async(Req,Res,Next)=>{
try{
const ClawId=Number(Req.params.id);
const Rows=await QueryView("select c.*,vs.DisplayName as PouncerName,vs.Headline,vs.RankCode,vs.RankTitle,vs.PlatformFeePct,vs.BayesianRating,vs.OnTimePct,sp.SpecialtyName,dm.DomainCode,dm.DomainName from dbo.Claw c join dbo.VwPouncerSummary vs on vs.PouncerId=c.PouncerId join dbo.AiSpecialty sp on sp.SpecialtyId=c.SpecialtyId join dbo.AiDomain dm on dm.DomainId=sp.DomainId where c.ClawId=@Id",[{Name:"Id",Type:SqlTypes.Int,Value:ClawId}]);
if(!Rows[0])return Res.status(404).json({Error:"Claw not found."});
const Tiers=await QueryView("select * from dbo.ClawPackageTier where ClawId=@Id order by LaborPriceUsd asc",[{Name:"Id",Type:SqlTypes.Int,Value:ClawId}]);
const Addons=await QueryView("select * from dbo.ClawAddon where ClawId=@Id",[{Name:"Id",Type:SqlTypes.Int,Value:ClawId}]);
const Faqs=await QueryView("select * from dbo.ClawFaq where ClawId=@Id order by SortOrder asc",[{Name:"Id",Type:SqlTypes.Int,Value:ClawId}]);
return Res.json({Claw:Rows[0],Tiers,Addons,Faqs});
}catch(Err){
Next(Err);
}
});
Router.post("/",RequireAuth,RequirePouncer,async(Req,Res,Next)=>{
try{
const Input=z.object({
SpecialtyId:z.number().int().positive(),
Title:z.string().min(8).max(180),
Summary:z.string().min(15).max(2500),
BasicPriceUsd:z.number().min(50),
BasicComputeUsd:z.number().min(0).default(0),
BasicDays:z.number().int().min(1).max(90),
StandardPriceUsd:z.number().min(100),
StandardComputeUsd:z.number().min(0).default(0),
StandardDays:z.number().int().min(1).max(120),
PremiumPriceUsd:z.number().min(200),
PremiumComputeUsd:z.number().min(0).default(0),
PremiumDays:z.number().int().min(1).max(180)
}).parse(Req.body);
const Slug=`${Input.Title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"")}-${Date.now().toString(36)}`;
const {Rows}=await CallProc("dbo.UspCreateClaw",[
{Name:"PouncerId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"SpecialtyId",Type:SqlTypes.Int,Value:Input.SpecialtyId},
{Name:"Title",Type:SqlTypes.NVarChar(180),Value:Input.Title},
{Name:"Slug",Type:SqlTypes.VarChar(200),Value:Slug},
{Name:"Summary",Type:SqlTypes.NVarChar(2500),Value:Input.Summary},
{Name:"BasicPriceUsd",Type:SqlTypes.Decimal(10,2),Value:Input.BasicPriceUsd},
{Name:"BasicComputeUsd",Type:SqlTypes.Decimal(10,2),Value:Input.BasicComputeUsd},
{Name:"BasicDays",Type:SqlTypes.Int,Value:Input.BasicDays},
{Name:"StandardPriceUsd",Type:SqlTypes.Decimal(10,2),Value:Input.StandardPriceUsd},
{Name:"StandardComputeUsd",Type:SqlTypes.Decimal(10,2),Value:Input.StandardComputeUsd},
{Name:"StandardDays",Type:SqlTypes.Int,Value:Input.StandardDays},
{Name:"PremiumPriceUsd",Type:SqlTypes.Decimal(10,2),Value:Input.PremiumPriceUsd},
{Name:"PremiumComputeUsd",Type:SqlTypes.Decimal(10,2),Value:Input.PremiumComputeUsd},
{Name:"PremiumDays",Type:SqlTypes.Int,Value:Input.PremiumDays}
]);
return Res.status(201).json({Claw:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/tiers/:tierId/order",RequireAuth,RequireClient,async(Req,Res,Next)=>{
try{
const TierId=Number(Req.params.tierId);
const {Rows}=await CallProc("dbo.UspCreateClawEngagement",[
{Name:"ClawTierId",Type:SqlTypes.Int,Value:TierId},
{Name:"ClientId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId}
]);
const Events=await BehaviorEventsCol();
await Events.insertOne({UserId:new Int32(Req.AuthUser.UserId),EventType:"claw_ordered",EntityType:"engagement",EntityId:new Int32(Rows[0].EngagementId),Meta:{TierId},Ts:new Date()});
return Res.status(201).json({Engagement:Rows[0]});
}catch(Err){
Next(Err);
}
});
export default Router;