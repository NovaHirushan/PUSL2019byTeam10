import crypto from "crypto";
import express from "express";
import {z} from "zod";
import {CallProc,QueryView,SqlTypes} from "../db/MssqlPool.js";
import {InspectUploadedFile,UploadMiddleware} from "../services/FileScanner.js";
import {RequireAuth,RequireClient,RequirePouncer} from "../middleware/AuthMiddleware.js";
const Router=express.Router();
Router.get("/",RequireAuth,async(Req,Res,Next)=>{
try{
const UserId=Req.AuthUser.UserId;
const Rows=await QueryView(
"select v.*,e.ClientId,e.PouncerId,e.ProjectId,e.ClawTierId from dbo.VwPaymentEscrowSummary v join dbo.Engagement e on e.EngagementId=v.EngagementId where e.ClientId=@UserId or e.PouncerId=@UserId order by v.EngagementId desc",
[{Name:"UserId",Type:SqlTypes.Int,Value:UserId}]
);
return Res.json({Engagements:Rows});
}catch(Err){
Next(Err);
}
});
Router.get("/:id",RequireAuth,async(Req,Res,Next)=>{
try{
const EngagementId=Number(Req.params.id);
const UserId=Req.AuthUser.UserId;
const Rows=await QueryView("select v.*,e.ClientId,e.PouncerId,e.ProjectId,e.ClawTierId,e.StartedAt from dbo.VwPaymentEscrowSummary v join dbo.Engagement e on e.EngagementId=v.EngagementId where v.EngagementId=@Id",[{Name:"Id",Type:SqlTypes.Int,Value:EngagementId}]);
const Eng=Rows[0];
if(!Eng)return Res.status(404).json({Error:"Engagement not found."});
if(Eng.ClientId!==UserId&&Eng.PouncerId!==UserId&&!Req.AuthUser.StaffRole)return Res.status(403).json({Error:"Access denied."});
const Milestones=await QueryView("select * from dbo.EngagementMilestone where EngagementId=@Id order by SequenceNo asc",[{Name:"Id",Type:SqlTypes.Int,Value:EngagementId}]);
const NdaRows=await QueryView("select * from dbo.NdaAgreement where EngagementId=@Id",[{Name:"Id",Type:SqlTypes.Int,Value:EngagementId}]);
const Deliveries=await QueryView("select ds.*,fa.OriginalFileName,fa.ScanStatus,fa.Sha256Hash from dbo.DeliverySubmission ds join dbo.EngagementMilestone em on em.MilestoneId=ds.MilestoneId join dbo.FileAsset fa on fa.FileId=ds.PrimaryFileId where em.EngagementId=@Id order by ds.SubmittedAt desc",[{Name:"Id",Type:SqlTypes.Int,Value:EngagementId}]);
const Disputes=await QueryView("select * from dbo.Dispute where EngagementId=@Id order by OpenedAt desc",[{Name:"Id",Type:SqlTypes.Int,Value:EngagementId}]);
const Reviews=await QueryView("select * from dbo.Review where EngagementId=@Id",[{Name:"Id",Type:SqlTypes.Int,Value:EngagementId}]);
return Res.json({Engagement:Eng,Milestones,Nda:NdaRows[0]||null,Deliveries,Disputes,Reviews});
}catch(Err){
Next(Err);
}
});
Router.post("/:id/fund-escrow",RequireAuth,RequireClient,async(Req,Res,Next)=>{
try{
const EngagementId=Number(Req.params.id);
const Body=z.object({PaymentMethod:z.enum(["card_sim","wire_sim","wallet_credit"]).default("card_sim")}).parse(Req.body||{});
const ExternalRef=`PAY-${Date.now().toString(36).toUpperCase()}`;
const {Rows}=await CallProc("dbo.UspFundEscrow",[
{Name:"EngagementId",Type:SqlTypes.Int,Value:EngagementId},
{Name:"ClientId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"PaymentMethod",Type:SqlTypes.VarChar(25),Value:Body.PaymentMethod},
{Name:"ExternalRef",Type:SqlTypes.VarChar(100),Value:ExternalRef}
]);
return Res.json({Summary:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/:id/sign-nda",RequireAuth,RequirePouncer,async(Req,Res,Next)=>{
try{
const EngagementId=Number(Req.params.id);
const RawIp=Req.ip||"127.0.0.1";
const IpHash=crypto.createHash("sha256").update(RawIp).digest("hex");
const {Rows}=await CallProc("dbo.UspSignNda",[
{Name:"EngagementId",Type:SqlTypes.Int,Value:EngagementId},
{Name:"PouncerId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"PouncerIpHash",Type:SqlTypes.Char(64),Value:IpHash}
]);
return Res.json({Nda:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/files/upload",RequireAuth,UploadMiddleware.single("File"),async(Req,Res,Next)=>{
try{
if(!Req.file)return Res.status(400).json({Error:"No file attached under field name File."});
const Scanned=await InspectUploadedFile(Req.file);
const AssetPurpose=Req.body.AssetPurpose||"deliverable";
const {Rows}=await CallProc("dbo.UspRegisterFileAsset",[
{Name:"UploaderUserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"OriginalFileName",Type:SqlTypes.NVarChar(255),Value:Scanned.OriginalFileName},
{Name:"StoredFileName",Type:SqlTypes.VarChar(255),Value:Scanned.StoredFileName},
{Name:"MimeType",Type:SqlTypes.VarChar(120),Value:Scanned.MimeType},
{Name:"FileSizeBytes",Type:SqlTypes.BigInt,Value:Scanned.FileSizeBytes},
{Name:"Sha256Hash",Type:SqlTypes.Char(64),Value:Scanned.Sha256Hash},
{Name:"AssetPurpose",Type:SqlTypes.VarChar(25),Value:AssetPurpose},
{Name:"ScanStatus",Type:SqlTypes.VarChar(20),Value:Scanned.ScanStatus}
]);
return Res.status(201).json({FileAsset:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/milestones/:milestoneId/deliver",RequireAuth,RequirePouncer,async(Req,Res,Next)=>{
try{
const MilestoneId=Number(Req.params.milestoneId);
const Input=z.object({
PrimaryFileId:z.number().int().positive(),
ReleaseNotes:z.string().min(5).max(2000),
MetricsJson:z.string().max(1000).optional().nullable()
}).parse(Req.body);
const {Rows}=await CallProc("dbo.UspSubmitDelivery",[
{Name:"MilestoneId",Type:SqlTypes.Int,Value:MilestoneId},
{Name:"PouncerId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"PrimaryFileId",Type:SqlTypes.Int,Value:Input.PrimaryFileId},
{Name:"ReleaseNotes",Type:SqlTypes.NVarChar(2000),Value:Input.ReleaseNotes},
{Name:"MetricsJson",Type:SqlTypes.NVarChar(1000),Value:Input.MetricsJson||null}
]);
return Res.status(201).json({Delivery:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/milestones/:milestoneId/release",RequireAuth,RequireClient,async(Req,Res,Next)=>{
try{
const MilestoneId=Number(Req.params.milestoneId);
const {Rows}=await CallProc("dbo.UspReleaseMilestone",[
{Name:"MilestoneId",Type:SqlTypes.Int,Value:MilestoneId},
{Name:"ClientId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId}
]);
return Res.json({Summary:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/:id/reviews",RequireAuth,async(Req,Res,Next)=>{
try{
const EngagementId=Number(Req.params.id);
const Input=z.object({
OverallRating:z.number().int().min(1).max(5),
TechnicalQuality:z.number().int().min(1).max(5),
Communication:z.number().int().min(1).max(5),
Timeliness:z.number().int().min(1).max(5),
Comment:z.string().min(5).max(1500)
}).parse(Req.body);
const {Rows}=await CallProc("dbo.UspSubmitReview",[
{Name:"EngagementId",Type:SqlTypes.Int,Value:EngagementId},
{Name:"ReviewerUserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"OverallRating",Type:SqlTypes.TinyInt,Value:Input.OverallRating},
{Name:"TechnicalQuality",Type:SqlTypes.TinyInt,Value:Input.TechnicalQuality},
{Name:"Communication",Type:SqlTypes.TinyInt,Value:Input.Communication},
{Name:"Timeliness",Type:SqlTypes.TinyInt,Value:Input.Timeliness},
{Name:"Comment",Type:SqlTypes.NVarChar(1500),Value:Input.Comment}
]);
return Res.status(201).json({Review:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/:id/disputes",RequireAuth,async(Req,Res,Next)=>{
try{
const EngagementId=Number(Req.params.id);
const Input=z.object({
MilestoneId:z.number().int().positive().optional().nullable(),
ReasonCode:z.enum(["missed_deadline","quality_mismatch","non_delivery","scope_creep","nda_breach"]),
Description:z.string().min(10).max(2000)
}).parse(Req.body);
const {Rows}=await CallProc("dbo.UspOpenDispute",[
{Name:"EngagementId",Type:SqlTypes.Int,Value:EngagementId},
{Name:"MilestoneId",Type:SqlTypes.Int,Value:Input.MilestoneId||null},
{Name:"OpenedByUserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"ReasonCode",Type:SqlTypes.VarChar(30),Value:Input.ReasonCode},
{Name:"Description",Type:SqlTypes.NVarChar(2000),Value:Input.Description}
]);
return Res.status(201).json({Dispute:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.get("/wallet/overview",RequireAuth,async(Req,Res,Next)=>{
try{
const UserId=Req.AuthUser.UserId;
const Wallet=await QueryView("select * from dbo.WalletAccount where UserId=@Id",[{Name:"Id",Type:SqlTypes.Int,Value:UserId}]);
const Methods=await QueryView("select * from dbo.PayoutMethod where UserId=@Id",[{Name:"Id",Type:SqlTypes.Int,Value:UserId}]);
const Payouts=await QueryView("select * from dbo.PayoutRequest where PouncerId=@Id order by RequestedAt desc",[{Name:"Id",Type:SqlTypes.Int,Value:UserId}]);
const Ledger=await QueryView("select top 25 le.EntryId,le.AccountBucket,le.Direction,le.AmountUsd,lt.TxnType,lt.ReferenceCode,lt.Description,lt.CreatedAt from dbo.LedgerEntry le join dbo.LedgerTransaction lt on lt.TxnId=le.TxnId where le.WalletId=@WalletId order by le.EntryId desc",[{Name:"WalletId",Type:SqlTypes.Int,Value:Wallet[0]?.WalletId||0}]);
return Res.json({Wallet:Wallet[0]||null,Methods,Payouts,Ledger});
}catch(Err){
Next(Err);
}
});
Router.post("/wallet/payout",RequireAuth,RequirePouncer,async(Req,Res,Next)=>{
try{
const Input=z.object({
MethodId:z.number().int().positive(),
AmountUsd:z.number().min(20).max(50000)
}).parse(Req.body);
const {Rows}=await CallProc("dbo.UspRequestPayout",[
{Name:"PouncerId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"MethodId",Type:SqlTypes.Int,Value:Input.MethodId},
{Name:"AmountUsd",Type:SqlTypes.Decimal(12,2),Value:Input.AmountUsd}
]);
return Res.status(201).json({Payout:Rows[0]});
}catch(Err){
Next(Err);
}
});
export default Router;