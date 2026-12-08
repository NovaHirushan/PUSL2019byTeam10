import {CallProc,SqlTypes} from "../db/MssqlPool.js";
const Patterns=[
["OrOneEqualsOne",/'\s*or\s+1\s*=\s*1/i],
["OrQuotedOne",/'\s*or\s*'1'\s*=\s*'1/i],
["UnionSelect",/\bunion\s+(all\s+)?select\b/i],
["DropTable",/;\s*drop\s+table\b/i],
["QuoteComment",/'\s*--/],
["XpCmdshell",/\bxp_cmdshell\b/i],
["WaitforDelay",/\bwaitfor\s+delay\b/i],
["SleepCall",/\bsleep\s*\(/i],
["InfoSchema",/\binformation_schema\b/i]
];
const MaxLen=200;
const BodyKeys=new Set(["email","password","search","query","q"]);
const IsShortKey=(Key)=>{
const Lower=String(Key).toLowerCase();
return BodyKeys.has(Lower)||Lower.endsWith("id");
};
const Flatten=(Value)=>Array.isArray(Value)?Value.flatMap(Flatten):Value!==null&&typeof Value==="object"?Object.values(Value).flatMap(Flatten):[Value];
const SafeDecode=(Text)=>{
try{
return decodeURIComponent(Text);
}catch{
return Text;
}
};
function Gather(Req){
const Values=[...Flatten(Req.query||{}),...Req.path.split("/").map(SafeDecode)];
const Body=Req.body;
if(Body&&typeof Body==="object"&&!Array.isArray(Body)){
for(const [Key,Value] of Object.entries(Body)){
if(IsShortKey(Key))Values.push(...Flatten(Value));
}
}
return Values.filter(Value=>typeof Value==="string"&&Value.length>0&&Value.length<=MaxLen);
}
export function Sniff(Values){
for(const Value of Values){
const Hit=Patterns.find(([,Rx])=>Rx.test(Value));
if(Hit)return Hit[0];
}
return null;
}
export async function InjectionSniffer(Req,Res,Next){
try{
const Pattern=Sniff(Gather(Req));
if(!Pattern)return Next();
try{
await CallProc("dbo.UspLogSecurityEvent",[{Name:"Route",Type:SqlTypes.NVarChar(200),Value:`${Req.method} ${Req.baseUrl}${Req.path}`.slice(0,200)},{Name:"Pattern",Type:SqlTypes.NVarChar(40),Value:Pattern}]);
}catch(LogErr){
console.error("Security event log failed:",LogErr.message);
}
return Res.status(400).json({Error:"Nice try.",Code:"NICE_TRY"});
}catch(Err){
return Next(Err);
}
}
