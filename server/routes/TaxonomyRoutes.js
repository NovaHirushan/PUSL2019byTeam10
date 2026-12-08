import express from "express";
import {z} from "zod";
import {CallProc,QueryView,SqlTypes} from "../db/MssqlPool.js";
const Router=express.Router();
const MaxInt=2147483647;
const IdField=Label=>z.string({invalid_type_error:`${Label} must be a single value.`}).trim().refine(Val=>/^[1-9]\d{0,9}$/.test(Val)&&Number(Val)<=MaxInt,`${Label} must be a positive integer.`).transform(Number);
const FinderQuery=z.object({
CategoryId:IdField("CategoryId").optional(),
SkillId:IdField("SkillId").optional(),
MinRating:z.string({invalid_type_error:"MinRating must be a single value."}).trim().regex(/^[0-5](\.\d{1,2})?$/,"MinRating must be between 0 and 5.").transform(Number).refine(Val=>Val<=5,"MinRating must be between 0 and 5.").optional(),
OnlyAvailable:z.enum(["true","1","false","0"],{errorMap:()=>({message:"OnlyAvailable must be true, 1, false or 0."})}).transform(Val=>Val==="true"||Val==="1").optional()
}).strict();
const PouncerParams=z.object({id:IdField("Pouncer id")});
const ProfileCols="PouncerId,DisplayName,CountryCode,RankName,Headline,ComputeTier,AvailableForHire,BayesianRating,ReviewCount,OnTimeRate,CompletedEngagementsTally,ActiveClawsTally";
Router.get("/taxonomy",async(Req,Res,Next)=>{
try{
const Rows=await QueryView("select CategoryId,ParentCategoryId,RootCategoryId,Depth,Code,Name,Slug,SortOrder,IsActive from dbo.VwAiTaxonomy where IsActive=1 order by Depth asc,SortOrder asc,CategoryId asc");
const Categories=Rows.map(Row=>({CategoryId:Row.CategoryId,ParentCategoryId:Row.ParentCategoryId,RootCategoryId:Row.RootCategoryId,Depth:Row.Depth,Code:Row.Code,Name:Row.Name,Slug:Row.Slug,SortOrder:Row.SortOrder,Children:[]}));
const ById=new Map(Categories.map(Category=>[Category.CategoryId,Category]));
const Domains=[];
for(const Category of Categories){
const Parent=Category.ParentCategoryId?ById.get(Category.ParentCategoryId):null;
if(Parent)Parent.Children.push(Category);
else if(Category.Depth===1)Domains.push(Category);
}
return Res.json({Domains,Categories:Categories.map(({Children,...Flat})=>Flat)});
}catch(Err){
Next(Err);
}
});
Router.get("/stats",async(Req,Res,Next)=>{
try{
const Rows=await QueryView("select VerifiedPouncers,LiveClaws,HuntsDelivered,AvgClientRating from dbo.VwPlatformStats");
if(!Rows[0])throw new Error("Platform stats are unavailable.");
return Res.json({Stats:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.get("/pouncers",async(Req,Res,Next)=>{
try{
const Input=FinderQuery.parse(Req.query);
const {Rows}=await CallProc("dbo.UspFindPouncersBySkills",[
{Name:"CategoryId",Type:SqlTypes.Int,Value:Input.CategoryId??null},
{Name:"SkillId",Type:SqlTypes.Int,Value:Input.SkillId??null},
{Name:"MinRating",Type:SqlTypes.Decimal(3,2),Value:Input.MinRating??0},
{Name:"OnlyAvailable",Type:SqlTypes.Bit,Value:Input.OnlyAvailable??false}
]);
return Res.json({Pouncers:Rows});
}catch(Err){
Next(Err);
}
});
Router.get("/pouncers/:id",async(Req,Res,Next)=>{
try{
const {id:PouncerId}=PouncerParams.parse(Req.params);
const Summary=await QueryView(`select ${ProfileCols} from dbo.VwPouncerSummary where PouncerId=@Id and AccountStatus=N'active' and VerifiedAt is not null`,[{Name:"Id",Type:SqlTypes.Int,Value:PouncerId}]);
if(!Summary[0])return Res.status(404).json({Error:"Pouncer not found."});
const Claws=await QueryView("select distinct ClawId,CategoryId,CategoryName,Title,AvgRating,OrdersCompleted,PublishedAt,StartingPrice from dbo.VwMarketplaceClaws where PouncerId=@Id and ClawStatus=N'active' order by PublishedAt desc",[{Name:"Id",Type:SqlTypes.Int,Value:PouncerId}]);
return Res.json({Profile:Summary[0],Claws});
}catch(Err){
Next(Err);
}
});
export default Router;
