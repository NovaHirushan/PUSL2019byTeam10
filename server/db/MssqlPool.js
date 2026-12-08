import sql from "mssql";
import {Env} from "../config/Env.js";
let PoolInstance=null;
export const SqlTypes={
Int:sql.Int,
BigInt:sql.BigInt,
TinyInt:sql.TinyInt,
Bit:sql.Bit,
Decimal:(Precision=12,Scale=2)=>sql.Decimal(Precision,Scale),
VarChar:(Len=sql.MAX)=>sql.VarChar(Len),
NVarChar:(Len=sql.MAX)=>sql.NVarChar(Len),
Char:(Len)=>sql.Char(Len),
Date:sql.Date,
DateTime2:sql.DateTime2
};
export async function GetMssqlPool(){
if(PoolInstance&&PoolInstance.connected)return PoolInstance;
PoolInstance=await new sql.ConnectionPool({
server:Env.MssqlHost,
port:Env.MssqlPort,
database:Env.MssqlDatabase,
user:Env.MssqlUser,
password:Env.MssqlPassword,
options:{encrypt:false,trustServerCertificate:true},
pool:{max:15,min:2,idleTimeoutMillis:30000}
}).connect();
return PoolInstance;
}
export async function CallProc(ProcName,Params=[]){
const Pool=await GetMssqlPool();
const Req=Pool.request();
for(const Param of Params){
Req.input(Param.Name,Param.Type,Param.Value===undefined?null:Param.Value);
}
const Result=await Req.execute(ProcName);
return{
Rows:Result.recordset||[],
RowSets:Result.recordsets||[],
ReturnValue:Result.returnValue
};
}
export async function QueryView(SqlText,Params=[]){
const Pool=await GetMssqlPool();
const Req=Pool.request();
for(const Param of Params){
Req.input(Param.Name,Param.Type,Param.Value===undefined?null:Param.Value);
}
const Result=await Req.query(SqlText);
return Result.recordset||[];
}