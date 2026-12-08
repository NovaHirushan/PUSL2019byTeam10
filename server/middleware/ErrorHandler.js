const BadRequestCodes=new Set([50007,50020,50021,50023,50024,50028,50029,50030,50031,51002,51010,51012,51020,51040,51071,51090]);
const ForbiddenCodes=new Set([50003]);
export function ErrorHandler(Err,Req,Res,Next){
try{
if(Res.headersSent)return Next(Err);
if(Err?.name==="ZodError"){
return Res.status(400).json({Error:"Validation failed.",Details:Err.issues.map(Issue=>({Field:Issue.path.join(".")||"body",Message:Issue.message}))});
}
if(Err?.type==="entity.parse.failed"){
return Res.status(400).json({Error:"Request body must be valid JSON."});
}
if(Err?.type==="entity.too.large"){
return Res.status(413).json({Error:"Request body is too large."});
}
const SqlNumber=Number(Err?.number||Err?.originalError?.info?.number||0);
if(SqlNumber>=50000&&SqlNumber<=51999){
return Res.status(BadRequestCodes.has(SqlNumber)?400:ForbiddenCodes.has(SqlNumber)?403:409).json({Error:String(Err.message||"Request violates a business rule.").trim(),Code:SqlNumber});
}
if(SqlNumber===2627||SqlNumber===2601){
return Res.status(409).json({Error:"Duplicate record violates uniqueness constraint."});
}
if(SqlNumber===547){
return Res.status(409).json({Error:"Operation violates referential or check constraint."});
}
if(Err?.code===121){
return Res.status(400).json({Error:"Document failed schema validation."});
}
if(Err?.name==="ConnectionError"||Err?.code==="ESOCKET"||Err?.code==="ELOGIN"){
console.error("Database unavailable:",Err);
return Res.status(503).json({Error:"Service temporarily unavailable."});
}
const Status=Number(Err?.statusCode||Err?.status)||500;
if(Status>=500||SqlNumber){
console.error("Unhandled server error:",Err);
return Res.status(500).json({Error:"Internal server error."});
}
return Res.status(Status).json({Error:Err?.expose&&Err?.message?Err.message:"Request could not be processed."});
}catch(HandlerErr){
console.error("Error handler failure:",HandlerErr);
return Res.status(500).json({Error:"Internal server error."});
}
}
