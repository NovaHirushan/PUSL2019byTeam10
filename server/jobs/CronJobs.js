import cron from "node-cron";
import {CallProc} from "../db/MssqlPool.js";
export function StartBackgroundJobs(){
cron.schedule("0 * * * *",async()=>{
try{
await CallProc("dbo.UspJobClearBalances");
await CallProc("dbo.UspJobAutoAcceptDeliveries");
await CallProc("dbo.UspJobFlagLateEngagements");
}catch(Err){
console.error("Scheduled job error:",Err.message);
}
});
}