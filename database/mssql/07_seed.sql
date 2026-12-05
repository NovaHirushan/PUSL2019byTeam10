use PouncersDB;
go
set nocount on;
begin try
insert into dbo.MeritRank(RankCode,RankTitle,MinCompletedEngagements,MinBayesianRating,MinOnTimePct,PlatformFeePct,MaxActiveCapacity)
values
('scout','Scout',0,0.00,0.00,15.00,3),
('stalker','Stalker',5,4.40,90.00,10.00,6),
('apex','Apex Pouncer',15,4.75,95.00,7.50,10);

insert into dbo.AiDomain(DomainCode,DomainName,Description,IconSlug)
values
('ML','Machine Learning','Tabular predictive modeling, feature engineering, and classical statistical pipelines.','cpu'),
('DL','Deep Learning','Custom neural architectures, distributed training, and model quantization.','layers'),
('NLP','Natural Language Processing','Transformers, retrieval-augmented generation, and semantic search engines.','message-square'),
('CV','Computer Vision','Object detection, segmentation, OCR, and real-time video inference.','eye'),
('GENAI','Generative AI','Fine-tuned LLMs, multi-agent orchestration, and diffusion workflows.','sparkles'),
('DA','Data Analytics','Executive BI pipelines, forecasting, and automated anomaly detection.','bar-chart');

insert into dbo.AiSpecialty(DomainId,SpecialtyName,Slug,Description)
values
(1,'Predictive Scoring & Churn','ml-predictive-scoring','Gradient boosted and ensemble risk models.'),
(1,'Time-Series Forecasting','ml-time-series','Demand, inventory, and financial sequence forecasting.'),
(2,'Model Optimization & ONNX','dl-model-optimization','Pruning, distillation, and TensorRT deployment.'),
(2,'Graph Neural Networks','dl-graph-networks','Node classification and link prediction over relational graphs.'),
(3,'RAG & Enterprise Search','nlp-rag-search','Hybrid vector-keyword retrieval pipelines with citation grounding.'),
(3,'Domain NER & Extraction','nlp-domain-ner','Structured entity extraction from legal and medical corpora.'),
(4,'Industrial Defect Inspection','cv-defect-inspection','High-speed edge vision pipelines for manufacturing QA.'),
(4,'Document OCR & Layout Parsing','cv-document-ocr','Multimodal table and invoice extraction.'),
(5,'Autonomous AI Agents','genai-autonomous-agents','Tool-using multi-agent workflows with guardrail evaluation.'),
(5,'LoRA Fine-Tuning & Alignment','genai-lora-tuning','Domain adaptation and DPO preference alignment.'),
(6,'Revenue & Cohort Analytics','da-revenue-cohorts','Automated SQL-to-dashboard executive intelligence.'),
(6,'Causal Inference & A/B Testing','da-causal-ab','Uplift modeling and experimentation frameworks.');

insert into dbo.AiSkill(SpecialtyId,SkillName,SkillCategory)
values
(1,'XGBoost','framework'),(1,'Scikit-Learn','framework'),(2,'Prophet','model'),
(3,'PyTorch','framework'),(3,'ONNX Runtime','mlops'),(4,'PyTorch Geometric','framework'),
(5,'LangChain','framework'),(5,'Qdrant','mlops'),(6,'spaCy','framework'),
(7,'YOLOv8','model'),(7,'OpenCV','framework'),(8,'PaddleOCR','model'),
(9,'LlamaIndex','framework'),(9,'vLLM','mlops'),(10,'HuggingFace PEFT','framework'),
(11,'dbt','mlops'),(11,'DuckDB','language'),(12,'DoWhy','math');

declare @SeedHash nvarchar(255)=N'$2a$10$rBV2JDeWW3.vKyeQcM8fFO4777l4bVeQgDL6VKrxs91.3d.z5.x.y';

exec dbo.UspRegisterUser N'aria.chen@pouncers.ai',@SeedHash,N'Aria Chen','US',0,1,1;
exec dbo.UspRegisterUser N'liam.patel@pouncers.ai',@SeedHash,N'Liam Patel','GB',0,1,1;
exec dbo.UspRegisterUser N'sofia.rodriguez@pouncers.ai',@SeedHash,N'Sofia Rodriguez','ES',0,1,1;
exec dbo.UspRegisterUser N'kenji.takahashi@pouncers.ai',@SeedHash,N'Kenji Takahashi','JP',0,1,1;
exec dbo.UspRegisterUser N'amara.okafor@pouncers.ai',@SeedHash,N'Amara Okafor','NG',0,1,1;
exec dbo.UspRegisterUser N'lukas.novak@pouncers.ai',@SeedHash,N'Lukas Novak','DE',0,1,1;
exec dbo.UspRegisterUser N'meera.krishnan@pouncers.ai',@SeedHash,N'Meera Krishnan','IN',0,1,1;
exec dbo.UspRegisterUser N'ethan.brooks@pouncers.ai',@SeedHash,N'Ethan Brooks','CA',0,1,0;
exec dbo.UspRegisterUser N'chloe.dubois@pouncers.ai',@SeedHash,N'Chloe Dubois','FR',0,1,1;
exec dbo.UspRegisterUser N'mateo.silva@pouncers.ai',@SeedHash,N'Mateo Silva','BR',0,1,1;

exec dbo.UspRegisterUser N'marcus.vance@neuralcore.io',@SeedHash,N'Marcus Vance','US',1,0,1;
exec dbo.UspRegisterUser N'elena.rostova@finpulse.co',@SeedHash,N'Elena Rostova','CH',1,0,1;
exec dbo.UspRegisterUser N'david.kim@medisight.ai',@SeedHash,N'David Kim','KR',1,0,0;
exec dbo.UspRegisterUser N'hannah.abbott@retailgrid.uk',@SeedHash,N'Hannah Abbott','GB',1,0,1;
exec dbo.UspRegisterUser N'omar.farooq@logichain.ae',@SeedHash,N'Omar Farooq','AE',1,0,1;
exec dbo.UspRegisterUser N'claire.bennett@lexvault.com',@SeedHash,N'Claire Bennett','US',1,0,1;
exec dbo.UspRegisterUser N'tomas.lindqvist@nordicfab.se',@SeedHash,N'Tomas Lindqvist','SE',1,0,0;
exec dbo.UspRegisterUser N'priya.nair@cloudscale.sg',@SeedHash,N'Priya Nair','SG',1,0,1;
exec dbo.UspRegisterUser N'gabriel.santos@agrovision.br',@SeedHash,N'Gabriel Santos','BR',1,0,1;
exec dbo.UspRegisterUser N'rachel.green@synthbio.us',@SeedHash,N'Rachel Green','US',1,0,1;

exec dbo.UspRegisterUser N'admin1@pouncers.com',@SeedHash,N'Nadia Sterling','US',0,0,0;
exec dbo.UspRegisterUser N'admin2@pouncers.com',@SeedHash,N'Victor Hale','US',0,0,0;
exec dbo.UspRegisterUser N'manager1@pouncers.com',@SeedHash,N'Sonia Alvarez','US',0,0,0;
exec dbo.UspRegisterUser N'manager2@pouncers.com',@SeedHash,N'Julian Mercer','GB',0,0,0;
exec dbo.UspRegisterUser N'mediator1@pouncers.com',@SeedHash,N'Tara Lind','CA',0,0,0;
exec dbo.UspRegisterUser N'mediator2@pouncers.com',@SeedHash,N'Devon Cross','AU',0,0,0;
exec dbo.UspRegisterUser N'trust1@pouncers.com',@SeedHash,N'Kiran Rao','IN',0,0,0;
exec dbo.UspRegisterUser N'trust2@pouncers.com',@SeedHash,N'Freya Holm','NO',0,0,0;
exec dbo.UspRegisterUser N'ops1@pouncers.com',@SeedHash,N'Caleb Stone','US',0,0,0;
exec dbo.UspRegisterUser N'ops2@pouncers.com',@SeedHash,N'Mina Park','KR',0,0,0;

insert into dbo.AdminStaff(StaffId,StaffRole,Department)
values
(21,'admin','Trust & Safety'),(22,'admin','Platform Operations'),
(23,'manager','Executive Analytics'),(24,'manager','Revenue Strategy'),
(25,'mediator','Escrow Disputes'),(26,'mediator','Enterprise Compliance'),
(27,'admin','DLP Review'),(28,'admin','Model Security'),
(29,'manager','Marketplace Growth'),(30,'mediator','Client Relations');

insert into dbo.Organization(OwnerUserId,OrgName,TaxId,Industry,BillingEmail,VerifiedStatus)
values
(11,N'NeuralCore Labs Inc.','US-94-3819201','AI Infrastructure',N'ap@neuralcore.io','verified'),
(12,N'FinPulse Analytics AG','CHE-112.904.881','FinTech',N'billing@finpulse.co','verified'),
(13,N'MediSight Diagnostics','KR-220-88-41902','HealthTech',N'finance@medisight.ai','verified'),
(14,N'RetailGrid Commerce Ltd','GB-09481726','E-Commerce',N'accounts@retailgrid.uk','verified'),
(15,N'LogiChain Autonomous','AE-8839201','Supply Chain',N'pay@logichain.ae','verified'),
(16,N'LexVault Legal AI','US-81-4492018','LegalTech',N'billing@lexvault.com','verified'),
(17,N'NordicFab Robotics AB','SE-559102-8831','Manufacturing',N'invoices@nordicfab.se','verified'),
(18,N'CloudScale Pte Ltd','SG-202194812K','Cloud SaaS',N'finance@cloudscale.sg','verified'),
(19,N'AgroVision Telemetry','BR-19.482.910/0001-22','AgriTech',N'contas@agrovision.br','pending'),
(20,N'SynthBio Genomics','US-47-2910482','BioTech',N'ap@synthbio.us','verified');

insert into dbo.OrgMember(OrgId,UserId,MemberRole)
values
(1,11,'owner'),(2,12,'owner'),(3,13,'owner'),(4,14,'owner'),(5,15,'owner'),
(6,16,'owner'),(7,17,'owner'),(8,18,'owner'),(9,19,'owner'),(10,20,'owner');

update dbo.PouncerProfile set Headline=N'Principal RAG & Enterprise Search Architect',HourlyRateUsd=110.00,KycStatus='verified',GitHubUrl=N'https://github.com/ariachen-ai',HuggingFaceUrl=N'https://huggingface.co/ariachen' where PouncerId=1;
update dbo.PouncerProfile set Headline=N'Computer Vision & Edge YOLOv8 Specialist',HourlyRateUsd=95.00,KycStatus='verified',GitHubUrl=N'https://github.com/liampatel-cv',HuggingFaceUrl=N'https://huggingface.co/liampatel' where PouncerId=2;
update dbo.PouncerProfile set Headline=N'LLM Fine-Tuning & LoRA Alignment Engineer',HourlyRateUsd=120.00,KycStatus='verified',GitHubUrl=N'https://github.com/sofiarodriguez-llm',HuggingFaceUrl=N'https://huggingface.co/sofiarod' where PouncerId=3;
update dbo.PouncerProfile set Headline=N'PyTorch Quantization & ONNX Latency Expert',HourlyRateUsd=105.00,KycStatus='verified',GitHubUrl=N'https://github.com/kenjitakahashi-dl' where PouncerId=4;
update dbo.PouncerProfile set Headline=N'Tabular ML & Credit Risk Modeling Lead',HourlyRateUsd=85.00,KycStatus='verified',GitHubUrl=N'https://github.com/amaraokafor-ml' where PouncerId=5;
update dbo.PouncerProfile set Headline=N'Multi-Agent Orchestration & vLLM Engineer',HourlyRateUsd=115.00,KycStatus='verified',HuggingFaceUrl=N'https://huggingface.co/lukasnovak' where PouncerId=6;
update dbo.PouncerProfile set Headline=N'Medical & Legal NER Extraction Specialist',HourlyRateUsd=90.00,KycStatus='verified' where PouncerId=7;
update dbo.PouncerProfile set Headline=N'Time-Series & Demand Forecasting Scientist',HourlyRateUsd=88.00,KycStatus='verified' where PouncerId=8;
update dbo.PouncerProfile set Headline=N'Document OCR & Multimodal Layout Engineer',HourlyRateUsd=92.00,KycStatus='verified' where PouncerId=9;
update dbo.PouncerProfile set Headline=N'Revenue BI & Causal Experimentation Analyst',HourlyRateUsd=80.00,KycStatus='verified' where PouncerId=10;

insert into dbo.PouncerSkill(PouncerId,SkillId,ProficiencyLevel,YearsExperience,IsVerified)
values
(1,7,'expert',5.5,1),(1,8,'expert',4.0,1),
(2,10,'expert',6.0,1),(2,11,'advanced',5.0,1),
(3,15,'expert',4.5,1),(3,4,'expert',6.0,1),
(4,4,'expert',7.0,1),(4,5,'expert',5.0,1),
(5,1,'expert',6.5,1),(5,2,'expert',7.0,1),
(6,13,'expert',4.0,1),(6,14,'advanced',3.5,1),
(7,9,'expert',5.5,1),(7,7,'advanced',3.0,1),
(8,3,'expert',5.0,1),(8,2,'expert',6.0,1),
(9,12,'expert',4.5,1),(9,11,'advanced',4.0,1),
(10,16,'expert',5.0,1),(10,18,'advanced',3.5,1);

insert into dbo.PouncerPortfolio(PouncerId,SpecialtyId,Title,Summary,RepoOrDemoUrl,BenchmarkMetric)
values
(1,5,N'Hybrid Legal RAG Engine',N'Sub-200ms citation-grounded retrieval over 1.2M clauses.',N'https://github.com/ariachen-ai/legal-rag',N'Recall@5: 96.4%'),
(2,7,N'PCB Solder Defect Detector',N'Real-time TensorRT YOLOv8 inspection on Jetson Orin.',N'https://github.com/liampatel-cv/pcb-inspect',N'mAP50: 98.1% @ 11ms'),
(3,10,N'Finance-7B LoRA Adapter',N'DPO-aligned financial reasoning adapter.',N'https://huggingface.co/sofiarod/fin-lora',N'FinQA +14.2%'),
(4,3,N'INT8 Vision Transformer Compiler',N'4x latency compression via ONNX Runtime.',N'https://github.com/kenjitakahashi-dl/vit-int8',N'Latency: 8.4ms'),
(5,1,N'Real-Time Fraud Ensemble',N'Low-latency XGBoost scoring API.',N'https://github.com/amaraokafor-ml/fraud-xgb',N'AUC-ROC: 0.978'),
(6,9,N'Autonomous SQL Analyst Swarm',N'Multi-agent planner with schema verification.',N'https://github.com/lukasnovak/sql-swarm',N'Execution Acc: 91.5%'),
(7,6,N'Clinical Trial Entity Extractor',N'Zero-hallucination spaCy + transformer pipeline.',N'https://github.com/meerakrishnan/clin-ner',N'F1 Score: 0.946'),
(8,2,N'Multi-Warehouse SKU Forecaster',N'Hierarchical Prophet + LightGBM demand engine.',N'https://github.com/ethanbrooks/sku-forecast',N'MAPE: 6.8%'),
(9,8,N'Multilingual Invoice Parser',N'End-to-end PaddleOCR table reconstruction.',N'https://github.com/chloedubois/inv-ocr',N'Field Acc: 99.1%'),
(10,12,N'Geo-Lift Marketing Attribution',N'Synthetic control causal inference pipeline.',N'https://github.com/mateosilva/geo-lift',N'R2: 0.94');

insert into dbo.Claw(PouncerId,SpecialtyId,Title,Slug,Summary,ClawStatus,ApprovedByStaffId)
values
(1,5,N'Production Enterprise RAG Pipeline with Qdrant & Hybrid Reranking','enterprise-rag-qdrant',N'Complete ingestion, chunking, vector indexing, and grounded citation API.','active',21),
(2,7,N'Custom YOLOv8 Defect Detection Model & Edge ONNX Export','yolov8-edge-defect-detection',N'Trained on your annotated dataset and benchmarked for industrial cameras.','active',21),
(3,10,N'Domain-Specific Llama/Mistral LoRA Fine-Tuning & Eval Suite','domain-llm-lora-tuning',N'Supervised fine-tuning plus DPO alignment with reproducible weights.','active',22),
(4,3,N'PyTorch to TensorRT / ONNX INT8 Latency Optimization','pytorch-onnx-quantization',N'Cut GPU inference costs by up to 65% without accuracy regression.','active',22),
(5,1,N'High-Precision Churn & Credit Risk XGBoost Pipeline','xgboost-churn-credit-risk',N'Feature store engineering, SHAP explainability, and FastAPI scoring.','active',21),
(6,9,N'Multi-Agent Tool-Calling Workflow with Guardrails','multi-agent-tool-workflow',N'Deterministic agent graph with structured JSON outputs and fallback checks.','active',27),
(7,6,N'Custom Legal & Medical Named Entity Recognition (NER) API','custom-legal-medical-ner',N'High-F1 entity extraction pipeline for PDFs and unstructured text.','active',27),
(8,2,N'Automated Multi-Horizon Demand & Revenue Forecasting','multi-horizon-demand-forecast',N'Prophet and gradient-boosted time-series pipeline with confidence intervals.','active',28),
(9,8,N'High-Accuracy Invoice & Table OCR Extraction Service','invoice-table-ocr-service',N'PaddleOCR layout parser outputting validated schema JSON.','active',28),
(10,11,N'Automated Executive BI Warehouse & Anomaly Alerting','executive-bi-anomaly-warehouse',N'dbt transformations and automated metric drift detection.','active',21);

declare @ClawIdx int=1;
while @ClawIdx<=10
begin
insert into dbo.ClawPackageTier(ClawId,TierCode,TierTitle,DeliverableSummary,LaborPriceUsd,EstimatedComputeUsd,DeliveryDays,RevisionsIncluded,TargetAccuracyPct,MaxLatencyMs)
values
(@ClawIdx,'basic',N'Starter Prototype',N'Core model baseline, evaluation report, and Dockerized inference script.',450.00,40.00,5,1,88.00,250),
(@ClawIdx,'standard',N'Production Pipeline',N'Tuned model, REST API wrapper, unit tests, and monitoring hooks.',950.00,110.00,10,2,93.50,120),
(@ClawIdx,'premium',N'Enterprise SLA Suite',N'Full distributed training, quantized edge/cloud artifacts, CI/CD, and 30-day tuning.',1850.00,260.00,18,4,97.00,45);
insert into dbo.ClawAddon(ClawId,AddonTitle,AddonPriceUsd,ExtraDays)
values(@ClawIdx,N'Dedicated Triton Inference Server Deployment',220.00,2);
insert into dbo.ClawFaq(ClawId,Question,Answer,SortOrder)
values(@ClawIdx,N'Do you sign a custom mutual NDA before accessing proprietary datasets?',N'Yes, every confidential engagement enforces a binding mutual NDA prior to full dataset unlock.',1);
set @ClawIdx=@ClawIdx+1;
end

declare @FileIdx int=1;
while @FileIdx<=24
begin
insert into dbo.FileAsset(UploaderUserId,OriginalFileName,StoredFileName,MimeType,FileSizeBytes,Sha256Hash,AssetPurpose,ScanStatus,ScannedAt)
values
(case when @FileIdx<=12 then ((@FileIdx-1)%10)+1 else ((@FileIdx-1)%10)+11 end,
concat(N'artifact_v',@FileIdx,N'.onnx'),
concat('stored_',@FileIdx,'_clean.onnx'),
'application/octet-stream',
1048576*@FileIdx,
replicate(right(concat('0',@FileIdx),2),32),
case when @FileIdx<=12 then 'deliverable' else 'sandbox_sample' end,
'clean',
sysutcdatetime());
set @FileIdx=@FileIdx+1;
end

insert into dbo.FileAsset(UploaderUserId,OriginalFileName,StoredFileName,MimeType,FileSizeBytes,Sha256Hash,AssetPurpose,ScanStatus,ScannedAt)
values(1,N'malicious_pickle_payload.pkl','stored_25_infected.pkl','application/octet-stream',524288,replicate('ff',32),'deliverable','infected',sysutcdatetime());

declare @ProjIdx int=1;
while @ProjIdx<=10
begin
declare @ClientUserId int=10+@ProjIdx;
declare @OrgIdVal int=@ProjIdx;
declare @SpecIdVal int=((@ProjIdx-1)%12)+1;
declare @NdaFlag bit=case when @ProjIdx<=5 then 1 else 0 end;
declare @TitleTxt nvarchar(200)=concat(N'Enterprise AI Deployment Hunt #',@ProjIdx);
declare @SummaryTxt nvarchar(3000)=concat(N'End-to-end production AI architecture and benchmark verification for Hunt #',@ProjIdx);
declare @MongoHex char(24)=concat('6751000000000000000000',right(concat('0',@ProjIdx),2));
declare @DeadlineVal datetime2=dateadd(day,30,sysutcdatetime());
exec dbo.UspPublishProject @ClientUserId,@OrgIdVal,@SpecIdVal,@TitleTxt,@SummaryTxt,@MongoHex,800.00,1600.00,150.00,1,@NdaFlag,@NdaFlag,@DeadlineVal;
set @ProjIdx=@ProjIdx+1;
end

insert into dbo.ProjectRequiredSkill(ProjectId,SkillId,IsMandatory)
values
(1,7,1),(1,8,1),(2,10,1),(2,11,1),(3,15,1),(3,4,1),(4,4,1),(4,5,1),(5,1,1),(5,2,1),
(6,13,1),(6,14,1),(7,9,1),(7,7,1),(8,3,1),(8,2,1),(9,12,1),(9,11,1),(10,16,1),(10,18,1);

declare @AttIdx int=1;
while @AttIdx<=10
begin
insert into dbo.ProjectAttachment(ProjectId,FileId,SandboxStage,Note)
values(@AttIdx,12+@AttIdx,'public_sample',N'Anonymized 500-row validation schema sample');
set @AttIdx=@AttIdx+1;
end

declare @LoopIdx int=1;
while @LoopIdx<=10
begin
declare @PouncerUser int=@LoopIdx;
declare @ClientUser int=10+@LoopIdx;
declare @PitchTxt nvarchar(2500)=concat(N'Custom architecture proposal with deterministic evaluation benchmarks for Hunt #',@LoopIdx);
exec dbo.UspSubmitProposal @LoopIdx,@PouncerUser,@PitchTxt,1100.00,120.00,14;
insert into dbo.ProposalMilestonePlan(ProposalId,SequenceNo,Title,DeliverableSpec,AmountUsd,DueOffsetDays)
values(@LoopIdx,1,N'Production Model & API Delivery',N'Full model weights, evaluation report, and Docker runtime.',1220.00,14);
exec dbo.UspAcceptProposal @LoopIdx,@ClientUser;
declare @EscRef varchar(100)=concat('STRIPE-SIM-00',@LoopIdx);
exec dbo.UspFundEscrow @LoopIdx,@ClientUser,'card_sim',@EscRef;
if @LoopIdx<=5
begin
declare @IpHash char(64)=replicate(right(concat('a',@LoopIdx),2),32);
exec dbo.UspSignNda @LoopIdx,@PouncerUser,@IpHash;
end
declare @NotesTxt nvarchar(2000)=concat(N'Verified ONNX artifact exceeding target accuracy SLA on Hunt #',@LoopIdx);
exec dbo.UspSubmitDelivery @LoopIdx,@PouncerUser,@LoopIdx,@NotesTxt,N'{"accuracy":96.8,"latencyMs":34}';
exec dbo.UspReleaseMilestone @LoopIdx,@ClientUser;
insert into dbo.Review(EngagementId,ReviewerUserId,RevieweeUserId,ReviewerRole,OverallRating,TechnicalQuality,Communication,Timeliness,Comment)
values(@LoopIdx,@ClientUser,@PouncerUser,'client',5,5,5,5,N'Outstanding model accuracy, clean documentation, and ahead-of-schedule delivery.');
insert into dbo.ReviewReply(ReviewId,AuthorUserId,ReplyText)
values(@LoopIdx,@PouncerUser,N'Thank you for the clear evaluation dataset and fast milestone sign-off.');
insert into dbo.HuntTrophy(ProjectId,WinnerPouncerId,BenchmarkAchieved,ShowcaseBlurb,IsPublic)
values(@LoopIdx,@PouncerUser,N'96.8% Accuracy / 34ms Latency',N'Delivered production-ready AI pipeline outperforming baseline SLA.',1);
set @LoopIdx=@LoopIdx+1;
end

exec dbo.UspJobClearBalances;

declare @PayIdx int=1;
while @PayIdx<=10
begin
insert into dbo.PayoutMethod(UserId,MethodType,AccountHolderName,AccountMask,IsDefault)
values(@PayIdx,'bank_wire',concat(N'Pouncer Account #',@PayIdx),concat('****',4400+@PayIdx),1);
exec dbo.UspRequestPayout @PayIdx,@PayIdx,250.00;
set @PayIdx=@PayIdx+1;
end

declare @OpenDeadline datetime2=dateadd(day,21,sysutcdatetime());
exec dbo.UspPublishProject 11,1,5,N'Real-Time Multimodal Support Copilot',N'Build a low-latency RAG copilot with strict single-seat award.',N'675100000000000000000011',1200.00,2000.00,200.00,1,0,0,@OpenDeadline;
exec dbo.UspSubmitProposal 11,1,N'Primary architecture proposal for Support Copilot.',1400.00,150.00,12;
exec dbo.UspSubmitProposal 11,2,N'Secondary competing proposal for Support Copilot.',1350.00,150.00,14;
exec dbo.UspAcceptProposal 11,11;
exec dbo.UspFundEscrow 11,11,'card_sim','STRIPE-SIM-0011';

exec dbo.UspPublishProject 12,2,10,N'Confidential Sovereign Risk LLM Fine-Tune',N'Proprietary banking risk model requiring signed NDA before work begins.',N'675100000000000000000012',2000.00,3500.00,400.00,1,1,1,@OpenDeadline;
exec dbo.UspSubmitProposal 12,3,N'Dedicated LoRA fine-tuning proposal with air-gapped eval.',2400.00,300.00,20;
exec dbo.UspAcceptProposal 13,12;
exec dbo.UspFundEscrow 12,12,'wire_sim','WIRE-SIM-0012';

declare @DspIdx int=1;
while @DspIdx<=10
begin
declare @DspProjId int=12+@DspIdx;
declare @DspPropId int=13+@DspIdx;
declare @DspEngId int=12+@DspIdx;
declare @DspClient int=10+@DspIdx;
declare @DspPouncer int=@DspIdx;
declare @DspTitle nvarchar(200)=concat(N'Dispute Mediation Benchmark Hunt #',@DspIdx);
declare @DspRef varchar(100)=concat('ESC-DSP-',@DspIdx);
exec dbo.UspPublishProject @DspClient,@DspIdx,1,@DspTitle,N'Scope verification sprint.',null,600.00,900.00,50.00,1,0,0,@OpenDeadline;
exec dbo.UspSubmitProposal @DspProjId,@DspPouncer,N'Sprint implementation pitch.',650.00,50.00,7;
exec dbo.UspAcceptProposal @DspPropId,@DspClient;
exec dbo.UspFundEscrow @DspEngId,@DspClient,'card_sim',@DspRef;
exec dbo.UspOpenDispute @DspEngId,null,@DspClient,'quality_mismatch',N'Model validation metrics deviated from agreed benchmark threshold.';
set @DspIdx=@DspIdx+1;
end

declare @DlpIdx int=1;
while @DlpIdx<=15
begin
declare @SenderId int=((@DlpIdx-1)%10)+1;
declare @MongoMsgId char(24)=concat('6752000000000000000000',right(concat('0',@DlpIdx),2));
declare @Cat varchar(30)=case (@DlpIdx%4) when 0 then 'phone' when 1 then 'email' when 2 then 'off_platform_chat' else 'direct_payment' end;
declare @Risk tinyint=case when @DlpIdx<=10 then 90 else 75 end;
exec dbo.UspQuarantineDlpMessage @SenderId,'engagement',11,@MongoMsgId,@Cat,@Risk,N'Let us move to [REDACTED] and settle directly.';
if @DlpIdx<=10
begin
exec dbo.UspResolveDlpIncident @DlpIdx,27,'confirmed_violation';
end
set @DlpIdx=@DlpIdx+1;
end
end try
begin catch
throw;
end catch
go