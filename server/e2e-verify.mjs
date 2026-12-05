const BaseUrl="http://localhost:8801/api";
const RunTag=Date.now();
const Results=[];

const CreateSession=(Label)=>{
const Cookies=new Map();
const ExtractCookies=(HeadersObj)=>{
if(typeof HeadersObj.getSetCookie==="function")return HeadersObj.getSetCookie();
const Raw=HeadersObj.get("set-cookie");
return Raw?[Raw]:[];
};
const Request=async(Method,Path,Body=null)=>{
const Headers={};
if(Cookies.size>0)Headers.Cookie=[...Cookies.entries()].map(([K,V])=>`${K}=${V}`).join("; ");
const Options={method:Method,headers:Headers};
if(Body instanceof FormData){
Options.body=Body;
}else if(Body!==null){
Headers["Content-Type"]="application/json";
Options.body=JSON.stringify(Body);
}
const Res=await fetch(`${BaseUrl}${Path}`,Options);
for(const Entry of ExtractCookies(Res.headers)){
const Pair=Entry.split(";")[0];
const EqIdx=Pair.indexOf("=");
if(EqIdx>0)Cookies.set(Pair.slice(0,EqIdx).trim(),Pair.slice(EqIdx+1).trim());
}
const Text=await Res.text();
let Data={};
try{Data=Text?JSON.parse(Text):{};}catch{Data={Raw:Text};}
return{Status:Res.status,Ok:Res.ok,Data};
};
return{Label,Cookies,Request};
};

const Assert=(Condition,Message)=>{
if(!Condition)throw new Error(Message);
};

const RunStep=async(Name,Fn)=>{
try{
await Fn();
Results.push({Step:Name,Status:"PASS"});
console.log(`[PASS] ${Name}`);
}catch(Err){
Results.push({Step:Name,Status:"FAIL",Reason:Err.message});
console.error(`[FAIL] ${Name} -> ${Err.message}`);
throw Err;
}
};

const RunE2ESuite=async()=>{
const Pouncer=CreateSession("PouncerA");
const Client=CreateSession("ClientB");
let SpecialtyId=null;
let DomainCode="GENAI";
let ClawId=null;
let BasicTierId=null;
let EngagementId=null;
let MilestoneId=null;
let UploadedFileId=null;
let HuntId=null;
let ProposalId=null;

await RunStep("1. SQL Taxonomy & Merit Ranks (GET /taxonomy)",async()=>{
const Res=await Pouncer.Request("GET","/taxonomy");
Assert(Res.Status===200,`Expected 200, got ${Res.Status}`);
Assert(Array.isArray(Res.Data.Domains)&&Res.Data.Domains.length>=6,"Missing core AI domains");
Assert(Array.isArray(Res.Data.Specialties)&&Res.Data.Specialties.length>0,"Missing AI specialties");
const FirstSpec=Res.Data.Specialties[0];
SpecialtyId=FirstSpec.SpecialtyId;
const MatchedDomain=Res.Data.Domains.find((D)=>D.DomainId===FirstSpec.DomainId);
if(MatchedDomain&&["ML","DL","NLP","CV","GENAI","DA"].includes(MatchedDomain.DomainCode))DomainCode=MatchedDomain.DomainCode;
});

await RunStep("2. Pouncer Registration, Mongo Telemetry & Session Check (POST /auth/register, GET /auth/me)",async()=>{
const Reg=await Pouncer.Request("POST","/auth/register",{
DisplayName:`Pouncer ${RunTag}`,
Email:`pouncer_${RunTag}@test.com`,
Password:"Password123!",
CountryCode:"US",
IsClient:true,
IsPouncer:false,
AnalyticsConsent:true
});
Assert(Reg.Status===201,`Expected 201, got ${Reg.Status}: ${JSON.stringify(Reg.Data)}`);
Assert(Pouncer.Cookies.has("AccessToken"),"AccessToken HTTP-only cookie missing");
const Me=await Pouncer.Request("GET","/auth/me");
Assert(Me.Status===200&&Me.Data.User?.Email===`pouncer_${RunTag}@test.com`,"GET /auth/me session check failed");
});

await RunStep("3. Pouncer Profile Activation (POST /auth/activate-pouncer)",async()=>{
const Res=await Pouncer.Request("POST","/auth/activate-pouncer",{
Headline:"Production RAG & Multi-Agent Systems Engineer",
Bio:"Architecting enterprise RAG pipelines, PyTorch fine-tuning, and low-latency inference servers.",
HourlyRateUsd:85,
GitHubUrl:"https://github.com/pouncers-verify",
HuggingFaceUrl:null
});
Assert(Res.Status===200,`Expected 200, got ${Res.Status}: ${JSON.stringify(Res.Data)}`);
Assert(Boolean(Res.Data.User?.IsPouncer),"IsPouncer did not update to true");
Assert(Boolean(Res.Data.PouncerSummary),"PouncerSummary missing after activation");
});

await RunStep("4. Publish 3-Tier AI Claw (POST /claws)",async()=>{
const Res=await Pouncer.Request("POST","/claws",{
SpecialtyId,
Title:`Enterprise RAG Evaluation Harness ${RunTag}`,
Summary:"Full vector indexing, hybrid reranking, automated faithfulness metrics, and Docker deployment handoff.",
BasicPriceUsd:100,
BasicComputeUsd:15,
BasicDays:5,
StandardPriceUsd:250,
StandardComputeUsd:35,
StandardDays:10,
PremiumPriceUsd:500,
PremiumComputeUsd:75,
PremiumDays:21
});
Assert(Res.Status===201,`Expected 201, got ${Res.Status}: ${JSON.stringify(Res.Data)}`);
ClawId=Res.Data.Claw?.ClawId;
Assert(Boolean(ClawId),"ClawId missing in response");
});

await RunStep("5. Catalog, Claw Detail & Pouncer Discovery Views (GET /claws, /claws/:id, /pouncers)",async()=>{
const Detail=await Pouncer.Request("GET",`/claws/${ClawId}`);
Assert(Detail.Status===200&&Array.isArray(Detail.Data.Tiers)&&Detail.Data.Tiers.length===3,"Expected 3 pricing tiers");
BasicTierId=Detail.Data.Tiers[0].ClawTierId??Detail.Data.Tiers[0].TierId;
Assert(Boolean(BasicTierId),"BasicTierId missing");
const Catalog=await Client.Request("GET","/claws");
Assert(Catalog.Status===200&&(Catalog.Data.Claws||[]).some((C)=>C.ClawId===ClawId),"Published Claw missing from catalog");
const Pouncers=await Client.Request("GET","/pouncers");
Assert(Pouncers.Status===200&&Array.isArray(Pouncers.Data.Pouncers),"GET /pouncers failed");
});

await RunStep("6. Self-Purchase Guardrail (POST /claws/tiers/:tierId/order as Pouncer)",async()=>{
const Res=await Pouncer.Request("POST",`/claws/tiers/${BasicTierId}/order`);
Assert(Res.Status>=400,`Expected error status on self-order, got ${Res.Status}`);
});

await RunStep("7. Client Registration & Claw Order Creation (Account B)",async()=>{
const Reg=await Client.Request("POST","/auth/register",{
DisplayName:`Client ${RunTag}`,
Email:`client_${RunTag}@test.com`,
Password:"Password123!",
CountryCode:"US",
IsClient:true,
IsPouncer:false,
AnalyticsConsent:false
});
Assert(Reg.Status===201,`Client register failed: ${Reg.Status}`);
const Order=await Client.Request("POST",`/claws/tiers/${BasicTierId}/order`);
Assert(Order.Status===201,`Order failed: ${Order.Status}: ${JSON.stringify(Order.Data)}`);
EngagementId=Order.Data.Engagement?.EngagementId;
Assert(Boolean(EngagementId),"EngagementId missing");
});

await RunStep("8. Double-Entry Escrow Lock (POST /engagements/:id/fund-escrow)",async()=>{
const Fund=await Client.Request("POST",`/engagements/${EngagementId}/fund-escrow`,{PaymentMethod:"card_sim"});
Assert(Fund.Status===200,`Escrow funding failed: ${Fund.Status}: ${JSON.stringify(Fund.Data)}`);
const Check=await Client.Request("GET",`/engagements/${EngagementId}`);
Assert(Check.Status===200&&Array.isArray(Check.Data.Milestones)&&Check.Data.Milestones.length>0,"Milestones missing after funding");
MilestoneId=Check.Data.Milestones[0].MilestoneId;
});

await RunStep("9. Digital NDA Execution (POST /engagements/:id/sign-nda)",async()=>{
const Res=await Pouncer.Request("POST",`/engagements/${EngagementId}/sign-nda`);
Assert(Res.Status===200&&Boolean(Res.Data.Nda),`NDA signing failed: ${Res.Status}: ${JSON.stringify(Res.Data)}`);
});

await RunStep("10. Deliverable File Upload & Scanner Registration (POST /engagements/files/upload)",async()=>{
const Form=new FormData();
Form.append("File",new Blob([`Evaluation Report ${RunTag}: Faithfulness 0.97, P95 Latency 118ms`],{type:"text/plain"}),`eval-report-${RunTag}.txt`);
Form.append("AssetPurpose","deliverable");
const Upload=await Pouncer.Request("POST","/engagements/files/upload",Form);
Assert(Upload.Status===201&&Boolean(Upload.Data.FileAsset?.FileId),`File upload failed: ${Upload.Status}: ${JSON.stringify(Upload.Data)}`);
UploadedFileId=Upload.Data.FileAsset.FileId;
});

await RunStep("11. Milestone Deliverable Submission (POST /engagements/milestones/:milestoneId/deliver)",async()=>{
const Deliver=await Pouncer.Request("POST",`/engagements/milestones/${MilestoneId}/deliver`,{
PrimaryFileId:UploadedFileId,
ReleaseNotes:"Completed vector indexing pipeline, evaluation harness, and Docker handoff.",
MetricsJson:JSON.stringify({Faithfulness:0.97,P95LatencyMs:118})
});
Assert(Deliver.Status===201&&Boolean(Deliver.Data.Delivery),`Delivery submission failed: ${Deliver.Status}: ${JSON.stringify(Deliver.Data)}`);
});

await RunStep("12. Client Milestone Approval & Escrow Release (POST /engagements/milestones/:milestoneId/release)",async()=>{
const Release=await Client.Request("POST",`/engagements/milestones/${MilestoneId}/release`);
Assert(Release.Status===200,`Milestone release failed: ${Release.Status}: ${JSON.stringify(Release.Data)}`);
});

await RunStep("13. Wallet Balance & Double-Entry Ledger Verification (GET /engagements/wallet/overview)",async()=>{
const WalletRes=await Pouncer.Request("GET","/engagements/wallet/overview");
Assert(WalletRes.Status===200&&Boolean(WalletRes.Data.Wallet),"Wallet overview failed");
const TotalHeld=Number(WalletRes.Data.Wallet.AvailableBalanceUsd||0)+Number(WalletRes.Data.Wallet.PendingClearanceUsd||0);
Assert(TotalHeld>0,`Expected positive wallet credit after release, got ${TotalHeld}`);
Assert(Array.isArray(WalletRes.Data.Ledger)&&WalletRes.Data.Ledger.length>0,"Expected double-entry ledger records");
});

await RunStep("14. Post-Completion Engagement Review (POST /engagements/:id/reviews)",async()=>{
const Review=await Client.Request("POST",`/engagements/${EngagementId}/reviews`,{
OverallRating:5,
TechnicalQuality:5,
Communication:5,
Timeliness:5,
Comment:"Delivered production RAG pipeline and evaluation suite ahead of schedule."
});
Assert(Review.Status===201&&Boolean(Review.Data.Review),`Review submission failed: ${Review.Status}: ${JSON.stringify(Review.Data)}`);
});

await RunStep("15. Cross-DB Project Hunt, Proposal Bidding & Conversion (POST /hunts -> /proposals -> /accept)",async()=>{
const HuntRes=await Client.Request("POST","/hunts",{
SpecialtyId,
DomainCode,
Title:`Custom Multi-Agent Compliance Orchestrator ${RunTag}`,
Summary:"Need a deterministic multi-agent workflow with audit trails, guardrails, and containerized deployment.",
BudgetMinUsd:250,
BudgetMaxUsd:650,
ComputeBudgetUsd:50,
PositionsAvailable:1,
IsConfidential:true,
RequiresNda:true,
DeadlineDays:14,
SpecPayload:{TargetLatencyMs:120,DeploymentTarget:"Docker"}
});
Assert(HuntRes.Status===201&&Boolean(HuntRes.Data.Hunt?.ProjectId),`Hunt creation failed: ${HuntRes.Status}: ${JSON.stringify(HuntRes.Data)}`);
HuntId=HuntRes.Data.Hunt.ProjectId;
const HuntDetail=await Pouncer.Request("GET",`/hunts/${HuntId}`);
Assert(HuntDetail.Status===200&&Boolean(HuntDetail.Data.AiSpecDoc),"MongoDB AiSpecDoc missing on Hunt detail");
const PropRes=await Pouncer.Request("POST",`/hunts/${HuntId}/proposals`,{
CoverPitch:"We can deliver the deterministic agent graph with automated evals in 7 days.",
ProposedLaborUsd:350,
ProposedComputeUsd:40,
ProposedDays:7
});
Assert(PropRes.Status===201&&Boolean(PropRes.Data.Proposal?.ProposalId),`Proposal failed: ${PropRes.Status}: ${JSON.stringify(PropRes.Data)}`);
ProposalId=PropRes.Data.Proposal.ProposalId;
const AcceptRes=await Client.Request("POST",`/hunts/proposals/${ProposalId}/accept`);
Assert(AcceptRes.Status===201&&Boolean(AcceptRes.Data.Engagement?.EngagementId),`Proposal accept failed: ${AcceptRes.Status}: ${JSON.stringify(AcceptRes.Data)}`);
});

await RunStep("16. MongoDB Messaging, DLP Quarantine & RBAC Staff Lockdown",async()=>{
const CleanMsg=await Client.Request("POST",`/messages/engagement/${EngagementId}`,{
Body:"Uploaded the benchmark logs and Docker Compose manifest to the workspace."
});
Assert(CleanMsg.Status===201&&CleanMsg.Data.Quarantined===false,"Clean message should deliver with 201");
const Thread=await Pouncer.Request("GET",`/messages/engagement/${EngagementId}`);
Assert(Thread.Status===200&&(Thread.Data.Messages||[]).length>=1,"Delivered message missing in MongoDB thread");
const DlpMsg=await Pouncer.Request("POST",`/messages/engagement/${EngagementId}`,{
Body:"Contact me directly at offplatform.leak@gmail.com to settle outside the platform."
});
Assert(DlpMsg.Status===202&&DlpMsg.Data.Quarantined===true,`Expected DLP 202 quarantine, got ${DlpMsg.Status}`);
const AdminProbe=await Client.Request("GET","/admin/overview");
Assert(AdminProbe.Status===403,`Expected 403 RBAC block on /admin/overview, got ${AdminProbe.Status}`);
});

console.log(`\nCompleted ${Results.length}/${Results.length} end-to-end checks successfully.`);
};

RunE2ESuite().catch(()=>{
console.error("\nVerification suite halted on failure.");
process.exit(1);
});