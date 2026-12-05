import express from "express";
import {CallProc,QueryView,SqlTypes} from "../db/MssqlPool.js";
const Router=express.Router();
Router.get("/taxonomy",async(Req,Res,Next)=>{
try{
const Domains=await QueryView("select * from dbo.AiDomain order by DomainId asc");
const Specialties=await QueryView("select * from dbo.AiSpecialty order by DomainId asc,SpecialtyId asc");
const Skills=await QueryView("select * from dbo.AiSkill order by SpecialtyId asc,SkillName asc");
const Ranks=await QueryView("select * from dbo.MeritRank order by MinCompletedEngagements asc");
return Res.json({Domains,Specialties,Skills,Ranks});
}catch(Err){
Next(Err);
}
});
Router.get("/pouncers",async(Req,Res,Next)=>{
try{
const DomainCode=Req.query.DomainCode||null;
const SkillId=Req.query.SkillId?Number(Req.query.SkillId):null;
const MinRating=Req.query.MinRating?Number(Req.query.MinRating):0;
const OnlyAvailable=Req.query.OnlyAvailable==="1"?1:0;
const {Rows}=await CallProc("dbo.UspFindPouncersBySkills",[
{Name:"DomainCode",Type:SqlTypes.VarChar(20),Value:DomainCode},
{Name:"SkillId",Type:SqlTypes.Int,Value:SkillId},
{Name:"MinRating",Type:SqlTypes.Decimal(3,2),Value:MinRating},
{Name:"OnlyAvailable",Type:SqlTypes.Bit,Value:OnlyAvailable}
]);
return Res.json({Pouncers:Rows});
}catch(Err){
Next(Err);
}
});
Router.get("/pouncers/:id",async(Req,Res,Next)=>{
try{
const PouncerId=Number(Req.params.id);
const Summary=await QueryView("select * from dbo.VwPouncerSummary where PouncerId=@Id",[{Name:"Id",Type:SqlTypes.Int,Value:PouncerId}]);
if(!Summary[0])return Res.status(404).json({Error:"Pouncer not found."});
const Skills=await QueryView("select ps.*,sk.SkillName,sk.SkillCategory,sp.SpecialtyName,dm.DomainCode from dbo.PouncerSkill ps join dbo.AiSkill sk on sk.SkillId=ps.SkillId join dbo.AiSpecialty sp on sp.SpecialtyId=sk.SpecialtyId join dbo.AiDomain dm on dm.DomainId=sp.DomainId where ps.PouncerId=@Id",[{Name:"Id",Type:SqlTypes.Int,Value:PouncerId}]);
const Portfolio=await QueryView("select pp.*,sp.SpecialtyName from dbo.PouncerPortfolio pp join dbo.AiSpecialty sp on sp.SpecialtyId=pp.SpecialtyId where pp.PouncerId=@Id",[{Name:"Id",Type:SqlTypes.Int,Value:PouncerId}]);
const Reviews=await QueryView("select r.*,ua.DisplayName as ReviewerName from dbo.Review r join dbo.UserAccount ua on ua.UserId=r.ReviewerUserId where r.RevieweeUserId=@Id order by r.CreatedAt desc",[{Name:"Id",Type:SqlTypes.Int,Value:PouncerId}]);
return Res.json({Profile:Summary[0],Skills,Portfolio,Reviews});
}catch(Err){
Next(Err);
}
});
export default Router;