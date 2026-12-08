import crypto from "crypto";
import fs from "fs";
import express from "express";
import {z} from "zod";
import {CallProc,QueryView,SqlTypes} from "../db/MssqlPool.js";
import {InspectUploadedFile,UploadMiddleware} from "../services/FileScanner.js";
import {AppRoles,RequireAuth,RequireClient,RequirePouncer,RequireRole} from "../middleware/AuthMiddleware.js";
const Router=express.Router();
const MaxInt=2147483647;
const MaxMoney=9999999999.99;
const EngagementStatuses=["pending_requirements","active","completed","disputed","cancelled"];
const RequireMember=RequireRole(AppRoles.Client,AppRoles.Pouncer);
const IdField=Label=>z.union([z.string(),z.number()],{errorMap:()=>({message:`${Label} must be a positive integer.`})}).transform(Val=>String(Val).trim()).refine(Val=>/^[1-9]\d{0,9}$/.test(Val)&&Number(Val)<=MaxInt,`${Label} must be a positive integer.`).transform(Number);
const IdBody=Label=>z.number({required_error:`${Label} is required.`,invalid_type_error:`${Label} must be a number.`}).int(`${Label} must be a whole number.`).positive(`${Label} must be a positive integer.`).max(MaxInt,`${Label} is out of range.`);
const Money=Label=>z.number({required_error:`${Label} is required.`,invalid_type_error:`${Label} must be a number.`}).finite(`${Label} must be a finite number.`).refine(Val=>Val>0,`${Label} must be greater than zero.`).refine(Val=>Val<=MaxMoney,`${Label} is too large.`).refine(Val=>Math.abs(Val*100-Math.round(Val*100))<1e-6,`${Label} can have at most 2 decimal places.`);
const Text=(Label,Min,Max)=>z.string({required_error:`${Label} is required.`,invalid_type_error:`${Label} must be text.`}).trim().min(Min,`${Label} must be at least ${Min} characters.`).max(Max,`${Label} must be at most ${Max} characters.`);
const BodyOpts={required_error:"Request body is required.",invalid_type_error:"Request body must be a JSON object."};
const EmptyBody=z.object({},{invalid_type_error:"Request body must be a JSON object."}).strict("This endpoint takes no request body fields.");
const EngagementParams=z.object({id:IdField("Engagement id")});
const MilestoneParams=z.object({id:IdField("Engagement id"),milestoneNo:IdField("Milestone number").refine(Val=>Val<=1000,"Milestone number must be at most 1000.")});
const ListQuerySchema=z.object({
Status:z.enum(EngagementStatuses,{errorMap:()=>({message:`Status must be one of ${EngagementStatuses.join(", ")}.`})}).optional(),
Page:IdField("Page").refine(Val=>Val<=10000,"Page must be at most 10000.").default("1"),
PageSize:IdField("PageSize").refine(Val=>Val<=100,"PageSize must be at most 100.").default("20")
});
const IdempotencyHeader=z.object({"Idempotency-Key":z.string({required_error:"Idempotency-Key header is required.",invalid_type_error:"Idempotency-Key header must be a single value."}).trim().regex(/^[A-Za-z0-9_-]{16,64}$/,"Idempotency-Key must be 16-64 characters of letters, digits, dash or underscore.")});
const AgreementSchema=z.object({
AgreementType:z.enum(["nda","ip_assignment","sow"],{errorMap:()=>({message:"AgreementType must be nda, ip_assignment or sow."})}).default("nda")
},{invalid_type_error:"Request body must be a JSON object."}).strict();
const DeliverySchema=z.object({
Notes:Text("Notes",1,1500).nullable().optional(),
FileIds:z.array(IdBody("FileId"),{required_error:"FileIds is required.",invalid_type_error:"FileIds must be an array."}).min(1,"A delivery needs at least one file.").max(10,"A delivery can have at most 10 files.").refine(List=>new Set(List).size===List.length,"FileIds cannot repeat a FileId.")
},BodyOpts).strict();
const ReviewSchema=z.object({
Rating:z.number({required_error:"Rating is required.",invalid_type_error:"Rating must be a number."}).int("Rating must be a whole number.").min(1,"Rating must be between 1 and 5.").max(5,"Rating must be between 1 and 5."),
Comment:Text("Comment",5,1500).nullable().optional()
},BodyOpts).strict();
const DisputeSchema=z.object({Reason:Text("Reason",10,1000)},BodyOpts).strict();
const PayoutSchema=z.object({Amount:Money("Amount"),DestinationRef:Text("DestinationRef",4,100)},BodyOpts).strict();
const EmptyQuery=z.object({}).strict("This endpoint takes no query parameters.");
const PageFields={Page:IdField("Page").refine(Val=>Val<=10000,"Page must be at most 10000.").default("1"),PageSize:IdField("PageSize").refine(Val=>Val<=100,"PageSize must be at most 100.").default("20")};
const TxnTypes=["milestone_release","clearing","payout","refund","escrow_funding"];
const PayoutStatuses=["requested","approved","paid","rejected"];
const LedgerQuerySchema=z.object({TxnType:z.enum(TxnTypes,{errorMap:()=>({message:`TxnType must be one of ${TxnTypes.join(", ")}.`})}).optional(),...PageFields}).strict();
const PayoutQuerySchema=z.object({Status:z.enum(PayoutStatuses,{errorMap:()=>({message:`Status must be one of ${PayoutStatuses.join(", ")}.`})}).optional(),...PageFields}).strict();
const Forbidden=Message=>Object.assign(new Error(Message),{statusCode:403,expose:true});
const FileSchema=z.object({
OriginalName:Text("File name",1,200),
StorageKey:Text("StorageKey",1,300),
MimeType:Text("MimeType",1,100),
SizeBytes:z.number().int().positive("Uploaded file cannot be empty."),
Sha256:z.string().regex(/^[0-9a-f]{64}$/),
ScanStatus:z.enum(["clean","infected"])
});
const EngagementCols=["EngagementId","Source","ClientId","ClientName","PouncerId","PouncerName","EngagementStatus","AgreedLabor","ComputeAmount","IsLate","CreatedAt","StartedAt","DueAt","CompletedAt","ClawId","ClawTier","PriceSnapshot","ProposalId","ProjectId","NdaRequired","NdaSignedByClientAt","NdaSignedByPouncerAt","UnsignedAgreementTally","OpenDisputeId","ClientReviewed","PouncerReviewed"];
const EscrowCols=["PaymentId","PaymentStatus","EscrowedAt","ClientFeeRate","CommissionRate","ClientFee","EscrowTotal","Commission","PouncerNet","PlatformRevenue","TotalFunded","RemainingEscrow"];
const MilestoneCols=["MilestoneNo","MilestoneTitle","MilestoneAmount","MilestoneComputeShare","MilestoneDueDate","MilestoneStatus","MilestoneApprovedAt","LatestDeliveryId","LatestDeliveryStatus","LatestDeliverySubmittedAt","LatestDeliveryAcceptedBy","LatestDeliveryFileTally"];
const Pick=(Row,Cols)=>Object.fromEntries(Cols.map(Col=>[Col,Row[Col]]));
const RemoveFile=async FilePath=>{
try{
if(FilePath)await fs.promises.unlink(FilePath);
}catch(UnlinkErr){
if(UnlinkErr.code!=="ENOENT")console.error("Could not remove uploaded file",FilePath,UnlinkErr);
}
};
const BadRequest=Message=>Object.assign(new Error(Message),{statusCode:400,expose:true});
const AcceptUpload=(Req,Res,Next)=>UploadMiddleware.single("File")(Req,Res,UploadErr=>{
if(!UploadErr)return Next();
if(UploadErr.code==="LIMIT_FILE_SIZE")return Next(Object.assign(new Error("File is larger than the 25 MB limit."),{statusCode:413,expose:true}));
if(UploadErr.name==="MulterError")return Next(BadRequest(UploadErr.code==="LIMIT_UNEXPECTED_FILE"?"Only one file under field name File is accepted.":`Upload rejected: ${UploadErr.message}.`));
return Next(UploadErr);
});
Router.get("/",RequireAuth,async(Req,Res,Next)=>{
try{
const Input=ListQuerySchema.parse(Req.query);
const Engagements=await QueryView(
"select s.*,iif(f.ClientId=@UserId,'client','pouncer') as MyRole from dbo.VwPaymentEscrowSummary s cross apply(select top 1 x.ClientId from dbo.VwEngagementFinancials x where x.EngagementId=s.EngagementId and (x.ClientId=@UserId or x.PouncerId=@UserId)) f where (@Status is null or s.EngagementStatus=@Status) order by s.EngagementId desc offset @Skip rows fetch next @Take rows only",
[
{Name:"UserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"Status",Type:SqlTypes.NVarChar(22),Value:Input.Status||null},
{Name:"Skip",Type:SqlTypes.Int,Value:(Input.Page-1)*Input.PageSize},
{Name:"Take",Type:SqlTypes.Int,Value:Input.PageSize}
]
);
return Res.json({Engagements,Page:Input.Page,PageSize:Input.PageSize});
}catch(Err){
Next(Err);
}
});
Router.get("/wallet/overview",RequireAuth,RequireMember,async(Req,Res,Next)=>{
try{
EmptyQuery.parse(Req.query);
const {Rows}=await CallProc("dbo.UspGetAuthUser",[{Name:"UserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId}]);
const Row=Rows[0];
if(!Row||Row.IsDeleted)return Res.status(404).json({Error:"Account not found."});
if(Row.UserId!==Req.AuthUser.UserId||Row.AccountKind!=="member")throw Forbidden("Wallet access is limited to the signed-in member.");
return Res.json({Wallet:{UserId:Row.UserId,HasWallet:Row.AvailableBalance!==null,AvailableBalance:Row.AvailableBalance??0,PendingBalance:Row.PendingBalance??0,RankName:Row.RankName??null}});
}catch(Err){
Next(Err);
}
});
Router.get("/wallet/ledger",RequireAuth,RequirePouncer,async(Req,Res,Next)=>{
try{
const Input=LedgerQuerySchema.parse(Req.query);
const Entries=await QueryView(
"select TxnId,EntryId,TxnType,EngagementId,MilestoneNo,PayoutId,Description,PostedAt,Direction,Bucket,Amount,SignedAmount from dbo.VwUserWalletActivity where UserId=@UserId and (@TxnType is null or TxnType=@TxnType) order by PostedAt desc,EntryId desc offset @Skip rows fetch next @Take rows only",
[
{Name:"UserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"TxnType",Type:SqlTypes.NVarChar(20),Value:Input.TxnType||null},
{Name:"Skip",Type:SqlTypes.Int,Value:(Input.Page-1)*Input.PageSize},
{Name:"Take",Type:SqlTypes.Int,Value:Input.PageSize}
]
);
return Res.json({Entries,Page:Input.Page,PageSize:Input.PageSize});
}catch(Err){
Next(Err);
}
});
Router.get("/wallet/payouts",RequireAuth,RequirePouncer,async(Req,Res,Next)=>{
try{
const Input=PayoutQuerySchema.parse(Req.query);
const Payouts=await QueryView(
"select PayoutId,TxnId,PayoutAmount as Amount,PayoutStatus as Status,DestinationRefMasked,PayoutRequestedAt as RequestedAt,PayoutApprovedAt as ApprovedAt,PayoutPaidAt as PaidAt from dbo.VwUserWalletActivity where UserId=@UserId and TxnType='payout' and Direction='debit' and (@Status is null or PayoutStatus=@Status) order by PayoutId desc offset @Skip rows fetch next @Take rows only",
[
{Name:"UserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"Status",Type:SqlTypes.NVarChar(10),Value:Input.Status||null},
{Name:"Skip",Type:SqlTypes.Int,Value:(Input.Page-1)*Input.PageSize},
{Name:"Take",Type:SqlTypes.Int,Value:Input.PageSize}
]
);
return Res.json({Payouts,Page:Input.Page,PageSize:Input.PageSize});
}catch(Err){
Next(Err);
}
});
Router.post("/wallet/payout",RequireAuth,RequirePouncer,async(Req,Res,Next)=>{
try{
EmptyQuery.parse(Req.query);
const Input=PayoutSchema.parse(Req.body);
const {Rows}=await CallProc("dbo.UspRequestPayout",[
{Name:"PouncerId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"Amount",Type:SqlTypes.Decimal(12,2),Value:Input.Amount},
{Name:"DestinationRef",Type:SqlTypes.NVarChar(100),Value:Input.DestinationRef}
]);
const Payout=Rows[0];
return Res.status(201).json({Payout:Payout&&{...Payout,DestinationRef:`****${String(Payout.DestinationRef).slice(-4)}`}});
}catch(Err){
Next(Err);
}
});
Router.post("/files/upload",RequireAuth,RequireMember,AcceptUpload,async(Req,Res,Next)=>{
const StoredPath=Req.file?.path||null;
try{
if(!Req.file)throw BadRequest("No file attached under field name File.");
if(Object.keys(Req.body||{}).length)throw BadRequest(`Unknown form fields: ${Object.keys(Req.body).join(", ")}.`);
const Scanned=await InspectUploadedFile(Req.file);
const Input=FileSchema.parse({OriginalName:Scanned.OriginalFileName,StorageKey:`uploads/${Scanned.StoredFileName}`,MimeType:Scanned.MimeType,SizeBytes:Scanned.FileSizeBytes,Sha256:Scanned.Sha256Hash,ScanStatus:Scanned.ScanStatus});
const {Rows}=await CallProc("dbo.UspRegisterFileAsset",[
{Name:"OwnerUserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"OriginalName",Type:SqlTypes.NVarChar(200),Value:Input.OriginalName},
{Name:"StorageKey",Type:SqlTypes.NVarChar(300),Value:Input.StorageKey},
{Name:"MimeType",Type:SqlTypes.NVarChar(100),Value:Input.MimeType},
{Name:"SizeBytes",Type:SqlTypes.BigInt,Value:Input.SizeBytes},
{Name:"Sha256",Type:SqlTypes.Char(64),Value:Input.Sha256},
{Name:"ScanStatus",Type:SqlTypes.NVarChar(10),Value:Input.ScanStatus}
]);
if(Input.ScanStatus==="infected")await RemoveFile(StoredPath);
return Res.status(201).json({FileAsset:Rows[0]});
}catch(Err){
await RemoveFile(StoredPath);
Next(Err);
}
});
Router.get("/:id",RequireAuth,async(Req,Res,Next)=>{
try{
const {id:EngagementId}=EngagementParams.parse(Req.params);
const Rows=await QueryView(
"select f.*,s.ClientFeeRate,s.CommissionRate,s.ClientFee,s.EscrowTotal,s.Commission,s.PouncerNet,s.PlatformRevenue,s.TotalFunded,s.RemainingEscrow from dbo.VwEngagementFinancials f join dbo.VwPaymentEscrowSummary s on s.EngagementId=f.EngagementId where f.EngagementId=@EngagementId and (f.ClientId=@UserId or f.PouncerId=@UserId or @IsAdmin=1) order by f.MilestoneNo",
[
{Name:"EngagementId",Type:SqlTypes.Int,Value:EngagementId},
{Name:"UserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"IsAdmin",Type:SqlTypes.Bit,Value:Req.AuthUser.IsAdmin===true}
]
);
if(!Rows[0])return Res.status(404).json({Error:"Engagement not found."});
return Res.json({Engagement:Pick(Rows[0],EngagementCols),Escrow:Pick(Rows[0],EscrowCols),Milestones:Rows.filter(Row=>Row.MilestoneNo!==null).map(Row=>Pick(Row,MilestoneCols))});
}catch(Err){
Next(Err);
}
});
Router.post("/:id/fund-escrow",RequireAuth,RequireClient,async(Req,Res,Next)=>{
try{
const {id:EngagementId}=EngagementParams.parse(Req.params);
const {"Idempotency-Key":IdempotencyKey}=IdempotencyHeader.parse({"Idempotency-Key":Req.get("Idempotency-Key")});
EmptyBody.parse(Req.body??{});
const {Rows}=await CallProc("dbo.UspFundEscrow",[
{Name:"EngagementId",Type:SqlTypes.Int,Value:EngagementId},
{Name:"ClientId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"IdempotencyKey",Type:SqlTypes.NVarChar(64),Value:IdempotencyKey},
{Name:"GatewayRef",Type:SqlTypes.NVarChar(80),Value:`SIM-${crypto.randomUUID()}`}
]);
return Res.json({Escrow:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/:id/agreements/sign",RequireAuth,RequireMember,async(Req,Res,Next)=>{
try{
const {id:EngagementId}=EngagementParams.parse(Req.params);
const Input=AgreementSchema.parse(Req.body??{});
const {Rows}=await CallProc("dbo.UspSignAgreement",[
{Name:"EngagementId",Type:SqlTypes.Int,Value:EngagementId},
{Name:"UserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"AgreementType",Type:SqlTypes.NVarChar(14),Value:Input.AgreementType}
]);
return Res.json({Agreements:Rows});
}catch(Err){
Next(Err);
}
});
Router.post("/:id/milestones/:milestoneNo/deliver",RequireAuth,RequirePouncer,async(Req,Res,Next)=>{
try{
const {id:EngagementId,milestoneNo:MilestoneNo}=MilestoneParams.parse(Req.params);
const Input=DeliverySchema.parse(Req.body);
const {Rows}=await CallProc("dbo.UspSubmitDelivery",[
{Name:"EngagementId",Type:SqlTypes.Int,Value:EngagementId},
{Name:"MilestoneNo",Type:SqlTypes.Int,Value:MilestoneNo},
{Name:"PouncerId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"Notes",Type:SqlTypes.NVarChar(1500),Value:Input.Notes??null},
{Name:"FileIdsJson",Type:SqlTypes.NVarChar(),Value:JSON.stringify(Input.FileIds)}
]);
return Res.status(201).json({Delivery:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/:id/milestones/:milestoneNo/release",RequireAuth,RequireClient,async(Req,Res,Next)=>{
try{
const {id:EngagementId,milestoneNo:MilestoneNo}=MilestoneParams.parse(Req.params);
EmptyBody.parse(Req.body??{});
const {Rows}=await CallProc("dbo.UspReleaseMilestone",[
{Name:"EngagementId",Type:SqlTypes.Int,Value:EngagementId},
{Name:"MilestoneNo",Type:SqlTypes.Int,Value:MilestoneNo},
{Name:"ClientId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"AcceptedBy",Type:SqlTypes.NVarChar(10),Value:"client"}
]);
return Res.json({Escrow:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/:id/reviews",RequireAuth,RequireMember,async(Req,Res,Next)=>{
try{
const {id:EngagementId}=EngagementParams.parse(Req.params);
const Input=ReviewSchema.parse(Req.body);
const {Rows}=await CallProc("dbo.UspSubmitReview",[
{Name:"EngagementId",Type:SqlTypes.Int,Value:EngagementId},
{Name:"ReviewerUserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"Rating",Type:SqlTypes.TinyInt,Value:Input.Rating},
{Name:"Comment",Type:SqlTypes.NVarChar(1500),Value:Input.Comment??null}
]);
return Res.status(201).json({Review:Rows[0]});
}catch(Err){
Next(Err);
}
});
Router.post("/:id/disputes",RequireAuth,RequireMember,async(Req,Res,Next)=>{
try{
const {id:EngagementId}=EngagementParams.parse(Req.params);
const Input=DisputeSchema.parse(Req.body);
const {Rows}=await CallProc("dbo.UspOpenDispute",[
{Name:"EngagementId",Type:SqlTypes.Int,Value:EngagementId},
{Name:"OpenedByUserId",Type:SqlTypes.Int,Value:Req.AuthUser.UserId},
{Name:"Reason",Type:SqlTypes.NVarChar(1000),Value:Input.Reason}
]);
return Res.status(201).json({Dispute:Rows[0]});
}catch(Err){
Next(Err);
}
});
export default Router;
