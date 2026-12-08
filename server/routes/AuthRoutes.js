import express from "express";
import bcrypt from "bcryptjs";
import {z} from "zod";
import {CallProc,SqlTypes} from "../db/MssqlPool.js";
import {BehaviorEventsCol,Int32} from "../db/MongoPool.js";
import {RequireAuth,RequireAdmin,SignAuthToken,BuildAuthClaims,SetAuthCookie,ClearAuthCookie} from "../middleware/AuthMiddleware.js";
const Router=express.Router();
const DecoyHash=bcrypt.hashSync("DecoyPasswordForTiming",10);
const BlockedStatuses=new Set(["suspended","banned"]);
const EmailField=z.string().trim().toLowerCase().max(254).email("Enter a valid email address.");
const RegisterSchema=z.object({
Email:EmailField,
Password:z.string().min(8,"Password must be at least 8 characters.").max(72,"Password must be at most 72 characters.").refine(Val=>/[A-Za-z]/.test(Val)&&/\d/.test(Val),"Password needs at least one letter and one digit."),
DisplayName:z.string().trim().min(2).max(80),
CountryCode:z.string().trim().regex(/^[A-Za-z]{2}$/,"CountryCode must be a 2-letter ISO code.").transform(Val=>Val.toUpperCase()).default("US"),
AnalyticsConsent:z.boolean().default(false),
MarketingConsent:z.boolean().default(false)
});
const LoginSchema=z.object({
Email:EmailField,
Password:z.string().min(1,"Password is required.").max(72)
});
const ActivatePouncerSchema=z.object({
UserId:z.number().int().positive(),
Headline:z.string().trim().min(5).max(120),
Bio:z.string().trim().max(1500).optional().nullable(),
ComputeTier:z.enum(["none","consumer_gpu","cloud_gpu","cluster"]).default("none"),
GithubUrl:z.string().trim().max(200).regex(/^https:\/\/github\.com\/\S+$/,"GithubUrl must start with https://github.com/.").optional().nullable(),
HuggingfaceUrl:z.string().trim().max(200).regex(/^https:\/\/huggingface\.co\/\S+$/,"HuggingfaceUrl must start with https://huggingface.co/.").optional().nullable()
});
async function LoadAuthUser(Params){
const {Rows}=await CallProc("dbo.UspGetAuthUser",Params);
return Rows[0]||null;
}
async function LogBehaviorEvent(UserId,EventType,Meta){
try{
const Events=await BehaviorEventsCol();
await Events.insertOne({UserId:new Int32(UserId),EventType,EntityType:"user",EntityId:new Int32(UserId),Meta,Ts:new Date()});
}catch(Err){
console.error(`Behavior event ${EventType} not logged:`,Err.message);
}
}
function IssueSession(Req,Res,Claims){
const Token=SignAuthToken(Claims);
SetAuthCookie(Req,Res,Token);
return Token;
}
Router.post("/register",async(Req,Res,Next)=>{
try{
const Input=RegisterSchema.parse(Req.body);
const PasswordHash=await bcrypt.hash(Input.Password,10);
const {Rows}=await CallProc("dbo.UspRegisterUser",[
{Name:"Email",Type:SqlTypes.NVarChar(254),Value:Input.Email},
{Name:"PasswordHash",Type:SqlTypes.NVarChar(255),Value:PasswordHash},
{Name:"DisplayName",Type:SqlTypes.NVarChar(80),Value:Input.DisplayName},
{Name:"CountryCode",Type:SqlTypes.Char(2),Value:Input.CountryCode},
{Name:"AnalyticsConsent",Type:SqlTypes.Bit,Value:Input.AnalyticsConsent},
{Name:"MarketingConsent",Type:SqlTypes.Bit,Value:Input.MarketingConsent}
]);
if(!Rows[0])throw new Error("Registration did not return the new account.");
const Claims=BuildAuthClaims(Rows[0]);
const Token=IssueSession(Req,Res,Claims);
await LogBehaviorEvent(Claims.UserId,"user_registered",{AnalyticsConsent:Input.AnalyticsConsent});
return Res.status(201).json({Token,User:Claims});
}catch(Err){
return Next(Err);
}
});
Router.post("/login",async(Req,Res,Next)=>{
try{
const Input=LoginSchema.parse(Req.body);
const User=await LoadAuthUser([{Name:"Email",Type:SqlTypes.NVarChar(254),Value:Input.Email}]);
const IsValid=await bcrypt.compare(Input.Password,User?.PasswordHash||DecoyHash);
if(!User||User.IsDeleted||!IsValid)return Res.status(401).json({Error:"Invalid email or password."});
if(BlockedStatuses.has(User.Status))return Res.status(403).json({Error:"Account is suspended or banned."});
const Claims=BuildAuthClaims(User);
const Token=IssueSession(Req,Res,Claims);
return Res.json({Token,User:Claims});
}catch(Err){
return Next(Err);
}
});
Router.get("/me",RequireAuth,async(Req,Res,Next)=>{
try{
const User=await LoadAuthUser([{Name:"UserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId}]);
if(!User||User.IsDeleted||BlockedStatuses.has(User.Status)){
ClearAuthCookie(Req,Res);
return Res.status(401).json({Error:"Session is no longer valid."});
}
const Claims=BuildAuthClaims(User);
const RolesChanged=Claims.Roles.join()!==Req.AuthUser.Roles.join()||Claims.Status!==Req.AuthUser.Status;
const Token=RolesChanged?IssueSession(Req,Res,Claims):undefined;
return Res.json({User:{...Claims,CountryCode:User.CountryCode,AvatarUrl:User.AvatarUrl,MfaEnabled:Boolean(User.MfaEnabled),RankName:User.RankName,ModerationScope:User.ModerationScope,Department:User.Department,ApprovalLimit:User.ApprovalLimit,AvailableBalance:User.AvailableBalance,PendingBalance:User.PendingBalance},Token});
}catch(Err){
return Next(Err);
}
});
Router.post("/activate-pouncer",RequireAuth,RequireAdmin,async(Req,Res,Next)=>{
try{
const Body=ActivatePouncerSchema.parse(Req.body);
const {Rows}=await CallProc("dbo.UspActivatePouncer",[
{Name:"UserId",Type:SqlTypes.Int,Value:Body.UserId},
{Name:"AdminId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"Headline",Type:SqlTypes.NVarChar(120),Value:Body.Headline},
{Name:"Bio",Type:SqlTypes.NVarChar(1500),Value:Body.Bio||null},
{Name:"ComputeTier",Type:SqlTypes.NVarChar(15),Value:Body.ComputeTier},
{Name:"GithubUrl",Type:SqlTypes.NVarChar(200),Value:Body.GithubUrl||null},
{Name:"HuggingfaceUrl",Type:SqlTypes.NVarChar(200),Value:Body.HuggingfaceUrl||null}
]);
await LogBehaviorEvent(Body.UserId,"pouncer_verified",{AdminId:Req.AuthUser.UserId});
return Res.json({PouncerSummary:Rows[0]||null});
}catch(Err){
return Next(Err);
}
});
Router.post("/logout",(Req,Res)=>{
ClearAuthCookie(Req,Res);
return Res.json({LoggedOut:true});
});
export default Router;
