import jwt from "jsonwebtoken";
import {Env} from "../config/Env.js";
export function SignAuthToken(Payload){
return jwt.sign(Payload,Env.JwtSecret,{expiresIn:"7d"});
}
export function RequireAuth(Req,Res,Next){
try{
const AuthHeader=Req.headers.authorization||"";
const BearerToken=AuthHeader.startsWith("Bearer ")?AuthHeader.slice(7):null;
const CookieToken=Req.cookies?.AccessToken||null;
const Token=BearerToken||CookieToken;
if(!Token)return Res.status(401).json({Error:"Authentication required."});
Req.AuthUser=jwt.verify(Token,Env.JwtSecret);
Next();
}catch(Err){
return Res.status(401).json({Error:"Invalid or expired session token."});
}
}
export function RequireClient(Req,Res,Next){
if(!Req.AuthUser?.IsClient)return Res.status(403).json({Error:"Client role required."});
Next();
}
export function RequirePouncer(Req,Res,Next){
if(!Req.AuthUser?.IsPouncer)return Res.status(403).json({Error:"Pouncer role required."});
Next();
}
export function RequireStaff(Req,Res,Next){
if(!Req.AuthUser?.StaffRole)return Res.status(403).json({Error:"Admin staff role required."});
Next();
}