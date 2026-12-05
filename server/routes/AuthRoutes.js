import express from "express";
import bcrypt from "bcryptjs";
import {z} from "zod";
import {CallProc,QueryView,SqlTypes} from "../db/MssqlPool.js";
import {BehaviorEventsCol,Int32} from "../db/MongoPool.js";
import {RequireAuth,SignAuthToken} from "../middleware/AuthMiddleware.js";
const Router=express.Router();
const RegisterSchema=z.object({
Email:z.string().email().max(255),
Password:z.string().min(8).max(100),
DisplayName:z.string().min(2).max(120),
CountryCode:z.string().length(2).default("US"),
IsClient:z.boolean().default(true),
IsPouncer:z.boolean().default(false),
AnalyticsConsent:z.boolean().default(false)
});
const LoginSchema=z.object({
Email:z.string().email(),
Password:z.string().min(1)
});
Router.post("/register",async(Req,Res,Next)=>{
try{
const Input=RegisterSchema.parse(Req.body);
const PasswordHash=await bcrypt.hash(Input.Password,10);
const {Rows}=await CallProc("dbo.UspRegisterUser",[
{Name:"Email",Type:SqlTypes.NVarChar(255),Value:Input.Email.toLowerCase()},
{Name:"PasswordHash",Type:SqlTypes.NVarChar(255),Value:PasswordHash},
{Name:"DisplayName",Type:SqlTypes.NVarChar(120),Value:Input.DisplayName},
{Name:"CountryCode",Type:SqlTypes.Char(2),Value:Input.CountryCode.toUpperCase()},
{Name:"IsClient",Type:SqlTypes.Bit,Value:Input.IsClient},
{Name:"IsPouncer",Type:SqlTypes.Bit,Value:Input.IsPouncer},
{Name:"AnalyticsConsent",Type:SqlTypes.Bit,Value:Input.AnalyticsConsent}
]);
const User=Rows[0];
const TokenPayload={UserId:User.UserId,Email:User.Email,DisplayName:User.DisplayName,IsClient:Boolean(User.IsClient),IsPouncer:Boolean(User.IsPouncer),StaffRole:null};
const Token=SignAuthToken(TokenPayload);
const Events=await BehaviorEventsCol();
await Events.insertOne({UserId:new Int32(User.UserId),EventType:"user_registered",EntityType:"user",EntityId:new Int32(User.UserId),Meta:{IsPouncer:Boolean(User.IsPouncer)},Ts:new Date()});
Res.cookie("AccessToken",Token,{httpOnly:true,sameSite:"lax",maxAge:7*24*3600*1000});
return Res.status(201).json({Token,User:TokenPayload});
}catch(Err){
Next(Err);
}
});
Router.post("/login",async(Req,Res,Next)=>{
try{
const Input=LoginSchema.parse(Req.body);
const Users=await QueryView(
"select ua.UserId,ua.Email,ua.PasswordHash,ua.DisplayName,ua.AccountStatus,ua.IsClient,ua.IsPouncer,st.StaffRole from dbo.UserAccount ua left join dbo.AdminStaff st on st.StaffId=ua.UserId where ua.Email=@Email",
[{Name:"Email",Type:SqlTypes.NVarChar(255),Value:Input.Email.toLowerCase()}]
);
const User=Users[0];
if(!User)return Res.status(401).json({Error:"Invalid email or password."});
if(User.AccountStatus!=="active")return Res.status(403).json({Error:"Account is suspended or banned."});
const IsValid=await bcrypt.compare(Input.Password,User.PasswordHash);
if(!IsValid)return Res.status(401).json({Error:"Invalid email or password."});
const TokenPayload={UserId:User.UserId,Email:User.Email,DisplayName:User.DisplayName,IsClient:Boolean(User.IsClient),IsPouncer:Boolean(User.IsPouncer),StaffRole:User.StaffRole||null};
const Token=SignAuthToken(TokenPayload);
Res.cookie("AccessToken",Token,{httpOnly:true,sameSite:"lax",maxAge:7*24*3600*1000});
return Res.json({Token,User:TokenPayload});
}catch(Err){
Next(Err);
}
});
Router.get("/me",RequireAuth,async(Req,Res,Next)=>{
try{
const UserId=Req.AuthUser.UserId;
const Users=await QueryView(
"select ua.UserId,ua.Email,ua.DisplayName,ua.CountryCode,ua.IsClient,ua.IsPouncer,st.StaffRole,st.Department,wa.AvailableBalanceUsd,wa.PendingClearanceUsd,wa.EscrowLockedUsd from dbo.UserAccount ua left join dbo.AdminStaff st on st.StaffId=ua.UserId left join dbo.WalletAccount wa on wa.UserId=ua.UserId where ua.UserId=@UserId",
[{Name:"UserId",Type:SqlTypes.Int,Value:UserId}]
);
const PouncerRows=await QueryView("select * from dbo.VwPouncerSummary where PouncerId=@UserId",[{Name:"UserId",Type:SqlTypes.Int,Value:UserId}]);
return Res.json({User:Users[0]||null,PouncerSummary:PouncerRows[0]||null});
}catch(Err){
Next(Err);
}
});
Router.post("/activate-pouncer",RequireAuth,async(Req,Res,Next)=>{
try{
const Body=z.object({
Headline:z.string().min(5).max(180),
Bio:z.string().min(10).max(2000),
HourlyRateUsd:z.number().min(5).max(2000),
GitHubUrl:z.string().url().optional().nullable(),
HuggingFaceUrl:z.string().url().optional().nullable()
}).parse(Req.body);
const {Rows}=await CallProc("dbo.UspActivatePouncer",[
{Name:"UserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"Headline",Type:SqlTypes.NVarChar(180),Value:Body.Headline},
{Name:"Bio",Type:SqlTypes.NVarChar(2000),Value:Body.Bio},
{Name:"HourlyRateUsd",Type:SqlTypes.Decimal(10,2),Value:Body.HourlyRateUsd},
{Name:"GitHubUrl",Type:SqlTypes.NVarChar(300),Value:Body.GitHubUrl||null},
{Name:"HuggingFaceUrl",Type:SqlTypes.NVarChar(300),Value:Body.HuggingFaceUrl||null}
]);
const TokenPayload={...Req.AuthUser,IsPouncer:true};
const Token=SignAuthToken(TokenPayload);
Res.cookie("AccessToken",Token,{httpOnly:true,sameSite:"lax",maxAge:7*24*3600*1000});
return Res.json({Token,User:TokenPayload,PouncerSummary:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/logout",(Req,Res)=>{
Res.clearCookie("AccessToken");
return Res.json({LoggedOut:true});
});
export default Router;