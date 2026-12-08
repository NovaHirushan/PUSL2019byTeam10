try{
db=db.getSiblingDB("pouncers");
const NowUtc=new Date();
const DomainCycle=["NLP","CV","GENAI","DL","ML","GENAI","NLP","ML","CV","DA","NLP","GENAI"];
const SpecBatch=[];
for(let Idx=1;Idx<=12;Idx++){
const HexId="6751000000000000000000"+String(Idx).padStart(2,"0");
const DomainCode=DomainCycle[Idx-1];
let SpecPayload={TargetLatencyMs:120,DeploymentTarget:"Docker GPU"};
if(DomainCode==="NLP"){
SpecPayload={EmbeddingModel:"bge-large-en-v1.5",VectorStore:"Qdrant",ChunkSizeTokens:512,MinRecallAt5:0.94,CitationGrounding:true};
}else if(DomainCode==="CV"){
SpecPayload={Architecture:"YOLOv8x",InputResolution:"1280x1280",TargetMap50:0.96,EdgeRuntime:"TensorRT INT8",MinFps:60};
}else if(DomainCode==="GENAI"){
SpecPayload={BaseModel:"Llama-3.1-8B-Instruct",AdapterMethod:"QLoRA r=32",Alignment:"DPO",MaxHallucinationRate:0.02};
}else if(DomainCode==="DL"){
SpecPayload={Precision:"INT8",QuantizationTool:"ONNX Runtime",MaxVramGb:8,TargetSpeedupFactor:3.5};
}else if(DomainCode==="ML"){
SpecPayload={AlgorithmFamily:"XGBoost + LightGBM",TargetAucRoc:0.95,Explainability:"SHAP",InferenceSlaMs:25};
}else{
SpecPayload={WarehouseEngine:"DuckDB + dbt",RefreshCadence:"15m",AnomalyMethod:"IsolationForest"};
}
SpecBatch.push({_id:ObjectId(HexId),ProjectId:Int32(Idx),DomainCode:DomainCode,SpecPayload:SpecPayload,CreatedAt:NowUtc});
}
db.ProjectAiSpecs.insertMany(SpecBatch);
const MsgBatch=[
{ContextType:"engagement",ContextId:Int32(11),SenderUserId:Int32(11),SenderName:"Marcus Vance",Body:"Escrow is funded. Please share your staging benchmark plan for the RAG copilot.",Status:"delivered",DlpMeta:null,CreatedAt:new Date(NowUtc.getTime()-3600000)},
{ContextType:"engagement",ContextId:Int32(11),SenderUserId:Int32(1),SenderName:"Aria Chen",Body:"Ingestion pipeline and Qdrant hybrid index are live in staging. Uploading latency metrics shortly.",Status:"delivered",DlpMeta:null,CreatedAt:new Date(NowUtc.getTime()-1800000)}
];
const Categories=["contact_identifier","obfuscated_contact","social_handle","off_platform_payment"];
for(let DlpIdx=1;DlpIdx<=15;DlpIdx++){
const MsgHex="6752000000000000000000"+String(DlpIdx).padStart(2,"0");
const SenderId=((DlpIdx-1)%10)+1;
const StatusVal=DlpIdx<=10?"blocked":"quarantined_dlp";
const CatVal=Categories[DlpIdx%4];
MsgBatch.push({
_id:ObjectId(MsgHex),
ContextType:"engagement",
ContextId:Int32(11),
SenderUserId:Int32(SenderId),
SenderName:"Pouncer #"+SenderId,
Body:"Let us move to WhatsApp +1-555-019-"+String(DlpIdx).padStart(2,"0")+" and settle via direct wire.",
Status:StatusVal,
DlpMeta:{IncidentId:Int32(DlpIdx),Category:CatVal,RiskScore:Int32(DlpIdx<=10?90:75)},
CreatedAt:new Date(NowUtc.getTime()-(DlpIdx*60000))
});
}
db.messages.insertMany(MsgBatch);
const EventBatch=[];
for(let EvIdx=1;EvIdx<=15;EvIdx++){
EventBatch.push({
UserId:Int32(((EvIdx-1)%10)+1),
EventType:EvIdx%2===0?"hunt_viewed":"claw_tier_compared",
EntityType:EvIdx%2===0?"project":"claw",
EntityId:Int32(((EvIdx-1)%10)+1),
Meta:{Source:"web_app",SessionIdx:EvIdx},
Ts:new Date(NowUtc.getTime()-(EvIdx*120000))
});
}
db.BehaviorEvents.insertMany(EventBatch);
print("MongoDB seed data inserted successfully.");
}catch(Err){
printjson(Err);
throw Err;
}