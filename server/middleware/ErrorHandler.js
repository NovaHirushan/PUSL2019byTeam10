export function ErrorHandler(Err,Req,Res,Next){
if(Err?.name==="ZodError"){
return Res.status(400).json({Error:"Validation failed.",Details:Err.issues});
}
const SqlNumber=Err?.number||Err?.originalError?.info?.number;
if(SqlNumber>=50001&&SqlNumber<=50099){
const StatusCode=[50022,50027,50029,50030,50031,50033,50035].includes(SqlNumber)?403:409;
return Res.status(StatusCode).json({Error:Err.message,Code:SqlNumber});
}
if(SqlNumber===2627||SqlNumber===2601){
return Res.status(409).json({Error:"Duplicate record violates uniqueness constraint."});
}
if(SqlNumber===547){
return Res.status(409).json({Error:"Operation violates referential or check constraint."});
}
if(Err?.code===121){
return Res.status(400).json({Error:"MongoDB document failed $jsonSchema validation."});
}
const Status=Err?.statusCode||500;
return Res.status(Status).json({Error:Err?.message||"Internal server error."});
}