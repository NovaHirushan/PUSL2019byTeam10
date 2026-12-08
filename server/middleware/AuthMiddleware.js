import jwt from "jsonwebtoken";
import {Env} from "../config/Env.js";
const JwtOptions={algorithm:"HS256",issuer:"pouncers.com",audience:"pouncers-api"};
export const AuthCookieName="AccessToken";
export const AuthCookieMaxAge=7*24*3600*1000;
export const AppRoles=Object.freeze({Client:"Client",Pouncer:"Pouncer",Admin:"Admin",Manager:"Manager"});
const ClaimKeys=new Set(["Email","DisplayName","AccountKind","Status","Roles","IsClient","IsPouncer","IsAdmin","IsManager","StaffRole","iat","exp","iss","aud","sub"]);
const RoleFlags=[["Client","IsClient"],["Pouncer","IsPouncer"],["Admin","IsAdmin"],["Manager","IsManager"]];
function ClaimsAreStrict(Decoded){
if(!Decoded||typeof Decoded!=="object")return false;
if(Object.keys(Decoded).some(Key=>!ClaimKeys.has(Key)))return false;
if(!/^[1-9]\d{0,9}$/.test(String(Decoded.sub)))return false;
if(!Array.isArray(Decoded.Roles)||new Set(Decoded.Roles).size!==Decoded.Roles.length)return false;
if(Decoded.Roles.some(Role=>!Object.hasOwn(AppRoles,Role)))return false;
return RoleFlags.every(([Role,Flag])=>Decoded[Flag]===Decoded.Roles.includes(Role));
}
export function BuildAuthClaims(Row){
const IsClient=Row.AccountKind==="member";
const IsPouncer=IsClient&&Boolean(Row.IsPouncer);
const IsAdmin=Row.AccountKind==="admin"&&Boolean(Row.IsAdmin);
const IsManager=Row.AccountKind==="manager"&&Boolean(Row.IsManager);
const Roles=[IsClient&&AppRoles.Client,IsPouncer&&AppRoles.Pouncer,IsAdmin&&AppRoles.Admin,IsManager&&AppRoles.Manager].filter(Boolean);
return{UserId:Row.UserId,Email:Row.Email,DisplayName:Row.DisplayName,AccountKind:Row.AccountKind,Status:Row.Status,Roles,IsClient,IsPouncer,IsAdmin,IsManager,StaffRole:IsAdmin?Row.ModerationScope||null:null};
}
export function SignAuthToken(Claims){
const {UserId,...Rest}=Claims;
return jwt.sign(Rest,Env.JwtSecret,{...JwtOptions,subject:String(UserId),expiresIn:"7d"});
}
export function SetAuthCookie(Req,Res,Token){
Res.cookie(AuthCookieName,Token,{httpOnly:true,sameSite:"lax",secure:Req.secure,maxAge:AuthCookieMaxAge});
}
export function ClearAuthCookie(Req,Res){
Res.clearCookie(AuthCookieName,{httpOnly:true,sameSite:"lax",secure:Req.secure});
}
export function RequireAuth(Req,Res,Next){
try{
const AuthHeader=Req.headers.authorization||"";
const BearerToken=AuthHeader.startsWith("Bearer ")?AuthHeader.slice(7).trim():null;
const Token=BearerToken||Req.cookies?.[AuthCookieName]||null;
if(!Token)return Res.status(401).json({Error:"Authentication required."});
const Decoded=jwt.verify(Token,Env.JwtSecret,{algorithms:[JwtOptions.algorithm],issuer:JwtOptions.issuer,audience:JwtOptions.audience});
if(!ClaimsAreStrict(Decoded))return Res.status(401).json({Error:"Invalid or expired session token."});
const UserId=Number(Decoded.sub);
if(!Number.isSafeInteger(UserId)||UserId>2147483647)return Res.status(401).json({Error:"Invalid or expired session token."});
Req.AuthUser={...Decoded,UserId};
return Next();
}catch(Err){
return Res.status(401).json({Error:"Invalid or expired session token."});
}
}
export function RequireRole(...Allowed){
return(Req,Res,Next)=>{
const Roles=Req.AuthUser?.Roles||[];
if(!Allowed.some(Role=>Roles.includes(Role)))return Res.status(403).json({Error:`${Allowed.join(" or ")} role required.`});
return Next();
};
}
export const RequireClient=RequireRole(AppRoles.Client);
export const RequirePouncer=RequireRole(AppRoles.Pouncer);
export const RequireAdmin=RequireRole(AppRoles.Admin);
export const RequireManager=RequireRole(AppRoles.Manager);
export const RequireStaff=RequireAdmin;
export const RequireGovernance=RequireRole(AppRoles.Admin,AppRoles.Manager);
