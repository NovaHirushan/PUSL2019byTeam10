use master;
go
begin try
if len(N'$(MSSQL_API_PASSWORD)')<8 or len(N'$(MSSQL_REPORT_PASSWORD)')<8 throw 50001,'MSSQL_API_PASSWORD and MSSQL_REPORT_PASSWORD must be set and at least 8 characters.',1;
if db_id(N'PouncersDB') is null create database PouncersDB;
if not exists(select 1 from sys.server_principals where name=N'ApiRuntime') create login ApiRuntime with password=N'$(MSSQL_API_PASSWORD)',check_policy=off;
else alter login ApiRuntime with password=N'$(MSSQL_API_PASSWORD)';
if not exists(select 1 from sys.server_principals where name=N'ReportReader') create login ReportReader with password=N'$(MSSQL_REPORT_PASSWORD)',check_policy=off;
else alter login ReportReader with password=N'$(MSSQL_REPORT_PASSWORD)';
end try
begin catch
throw;
end catch
go
use PouncersDB;
go
begin try
if not exists(select 1 from sys.database_principals where name=N'ApiRuntime') create user ApiRuntime for login ApiRuntime;
if not exists(select 1 from sys.database_principals where name=N'ReportReader') create user ReportReader for login ReportReader;
end try
begin catch
throw;
end catch
go
go

set ansi_nulls on;
set quoted_identifier on;
set xact_abort on;
go
use PouncersDB;
go
begin try
begin tran;
drop table if exists dbo.HuntTrophy,dbo.DataAuditLog,dbo.AccountSanction,dbo.DlpIncident,dbo.Dispute,dbo.Review,dbo.LedgerEntry,dbo.LedgerTxn,dbo.Payout,dbo.Payment,dbo.Wallet,dbo.EngagementAgreement,dbo.DeliveryFile,dbo.Delivery,dbo.Milestone,dbo.ProjectAssignment,dbo.ClawOrder,dbo.Engagement,dbo.Proposal,dbo.ProjectAttachment,dbo.ProjectSkill,dbo.ProjectRequirement,dbo.Project,dbo.ClawSkill,dbo.ClawPackage,dbo.Claw,dbo.PouncerSkill,dbo.Pouncer,dbo.OrgMember,dbo.Organization,dbo.Client,dbo.Manager,dbo.AdminStaff,dbo.FileAsset,dbo.UserConsent,dbo.AppUser,dbo.PlatformConfig,dbo.AiSkill,dbo.AiCategory,dbo.MeritRank;
drop table if exists dbo.PolicyStrike,dbo.PayoutRequest,dbo.PayoutMethod,dbo.LedgerTransaction,dbo.EscrowFunding,dbo.WalletAccount,dbo.ReviewReply,dbo.DeliverySubmission,dbo.EngagementMilestone,dbo.NdaAgreement,dbo.ProposalMilestonePlan,dbo.ProjectRequiredSkill,dbo.ClawFaq,dbo.ClawAddon,dbo.ClawPackageTier,dbo.ClientProfile,dbo.PouncerPortfolio,dbo.PouncerProfile,dbo.AiSpecialty,dbo.AiDomain,dbo.UserAccount;

create table dbo.MeritRank(
RankId tinyint not null constraint PkMeritRank primary key,
RankName nvarchar(20) not null constraint UqMeritRank_RankName unique,
RankOrder tinyint not null constraint UqMeritRank_RankOrder unique constraint CkMeritRank_RankOrder check(RankOrder>=1),
MinCompleted int not null constraint CkMeritRank_MinCompleted check(MinCompleted>=0),
MinBayesian decimal(3,2) not null constraint CkMeritRank_MinBayesian check(MinBayesian between 0 and 5),
MinEarnings decimal(12,2) not null constraint CkMeritRank_MinEarnings check(MinEarnings>=0),
MinOnTimeRate decimal(4,3) null constraint CkMeritRank_MinOnTimeRate check(MinOnTimeRate between 0 and 1),
CommissionRate decimal(4,3) not null constraint CkMeritRank_CommissionRate check(CommissionRate between 0 and 0.500),
ClearingDays tinyint not null constraint CkMeritRank_ClearingDays check(ClearingDays>=0),
MaxActiveClaws int null constraint CkMeritRank_MaxActiveClaws check(MaxActiveClaws>=1)
);

create table dbo.AiCategory(
CategoryId int identity(1,1) not null constraint PkAiCategory primary key,
ParentCategoryId int null constraint FkAiCategory_AiCategory foreign key references dbo.AiCategory(CategoryId),
Depth tinyint not null constraint CkAiCategory_Depth check(Depth between 1 and 3),
Name nvarchar(80) not null,
Slug nvarchar(80) not null constraint UqAiCategory_Slug unique,
IsActive bit not null constraint DfAiCategory_IsActive default 1,
constraint UqAiCategory_ParentName unique(ParentCategoryId,Name),
constraint CkAiCategory_RootParent check((Depth=1 and ParentCategoryId is null) or (Depth>1 and ParentCategoryId is not null))
);

create table dbo.AiSkill(
SkillId int identity(1,1) not null constraint PkAiSkill primary key,
CategoryId int not null constraint FkAiSkill_AiCategory foreign key references dbo.AiCategory(CategoryId),
SkillName nvarchar(80) not null constraint UqAiSkill_SkillName unique,
SkillType nvarchar(20) not null constraint CkAiSkill_SkillType check(SkillType in('framework','library','technique','tool','language','model_family')),
IsActive bit not null constraint DfAiSkill_IsActive default 1
);

create table dbo.PlatformConfig(
ConfigKey nvarchar(50) not null constraint PkPlatformConfig primary key,
ConfigValue nvarchar(100) not null,
ValueType nvarchar(10) not null constraint CkPlatformConfig_ValueType check(ValueType in('int','decimal','text')),
Description nvarchar(200) not null,
UpdatedAt datetime2(0) not null constraint DfPlatformConfig_UpdatedAt default sysutcdatetime()
);

create table dbo.AppUser(
UserId int identity(1,1) not null constraint PkAppUser primary key,
Email nvarchar(254) not null constraint UqAppUser_Email unique constraint CkAppUser_Email check(Email like '%_@_%._%'),
PasswordHash nvarchar(255) not null,
DisplayName nvarchar(80) not null,
CountryCode char(2) not null constraint CkAppUser_CountryCode check(CountryCode like '[A-Z][A-Z]'),
AvatarUrl nvarchar(300) null,
AccountKind nvarchar(10) not null constraint CkAppUser_AccountKind check(AccountKind in('member','admin','manager')),
Status nvarchar(12) not null constraint DfAppUser_Status default 'active' constraint CkAppUser_Status check(Status in('active','restricted','suspended','banned')),
MfaEnabled bit not null constraint DfAppUser_MfaEnabled default 0,
IsDeleted bit not null constraint DfAppUser_IsDeleted default 0,
CreatedAt datetime2(0) not null constraint DfAppUser_CreatedAt default sysutcdatetime(),
LastLoginAt datetime2(0) null,
constraint UqAppUser_IdKind unique(UserId,AccountKind)
);

create table dbo.UserConsent(
ConsentId int identity(1,1) not null constraint PkUserConsent primary key,
UserId int not null constraint FkUserConsent_AppUser foreign key references dbo.AppUser(UserId),
ConsentType nvarchar(12) not null constraint CkUserConsent_ConsentType check(ConsentType in('terms','privacy','analytics','marketing')),
IsGranted bit not null,
GrantedAt datetime2(0) not null,
RevokedAt datetime2(0) null,
PolicyVersion nvarchar(10) not null,
constraint UqUserConsent_UserType unique(UserId,ConsentType),
constraint CkUserConsent_RevokedAfterGrant check(RevokedAt is null or RevokedAt>=GrantedAt)
);

create table dbo.FileAsset(
FileId int identity(1,1) not null constraint PkFileAsset primary key,
OwnerUserId int not null constraint FkFileAsset_AppUser foreign key references dbo.AppUser(UserId),
OriginalName nvarchar(200) not null,
MimeType nvarchar(100) not null,
SizeBytes bigint not null constraint CkFileAsset_SizeBytes check(SizeBytes>0),
StorageKey nvarchar(300) not null constraint UqFileAsset_StorageKey unique,
Sha256 char(64) not null,
ScanStatus nvarchar(10) not null constraint DfFileAsset_ScanStatus default 'pending' constraint CkFileAsset_ScanStatus check(ScanStatus in('pending','clean','infected')),
ScannedAt datetime2(0) null,
UploadedAt datetime2(0) not null constraint DfFileAsset_UploadedAt default sysutcdatetime(),
constraint CkFileAsset_ScanPair check((ScanStatus='pending' and ScannedAt is null) or (ScanStatus<>'pending' and ScannedAt is not null))
);

create table dbo.AdminStaff(
AdminId int not null constraint PkAdminStaff primary key,
AccountKind as cast('admin' as nvarchar(10)) persisted,
ModerationScope nvarchar(15) not null constraint CkAdminStaff_ModerationScope check(ModerationScope in('all','trust_safety','finance')),
EmployeeCode nvarchar(20) not null constraint UqAdminStaff_EmployeeCode unique,
HiredAt date not null,
constraint FkAdminStaff_AppUser foreign key(AdminId,AccountKind) references dbo.AppUser(UserId,AccountKind)
);

create table dbo.Manager(
ManagerId int not null constraint PkManager primary key,
AccountKind as cast('manager' as nvarchar(10)) persisted,
ApprovalLimit decimal(12,2) not null constraint CkManager_ApprovalLimit check(ApprovalLimit>=0),
Department nvarchar(60) not null,
constraint FkManager_AppUser foreign key(ManagerId,AccountKind) references dbo.AppUser(UserId,AccountKind)
);

create table dbo.Client(
ClientId int not null constraint PkClient primary key,
AccountKind as cast('member' as nvarchar(10)) persisted,
DisplayTitle nvarchar(80) null,
PaymentVerified bit not null constraint DfClient_PaymentVerified default 0,
TotalSpent decimal(12,2) not null constraint DfClient_TotalSpent default 0 constraint CkClient_TotalSpent check(TotalSpent>=0),
CreatedAt datetime2(0) not null constraint DfClient_CreatedAt default sysutcdatetime(),
constraint FkClient_AppUser foreign key(ClientId,AccountKind) references dbo.AppUser(UserId,AccountKind)
);

create table dbo.Organization(
OrganizationId int identity(1,1) not null constraint PkOrganization primary key,
LegalName nvarchar(120) not null constraint UqOrganization_LegalName unique,
WebsiteUrl nvarchar(200) null,
Industry nvarchar(60) not null,
TeamSpendLimit decimal(12,2) null constraint CkOrganization_TeamSpendLimit check(TeamSpendLimit>=0),
CreatedAt datetime2(0) not null constraint DfOrganization_CreatedAt default sysutcdatetime()
);

create table dbo.OrgMember(
OrganizationId int not null constraint FkOrgMember_Organization foreign key references dbo.Organization(OrganizationId),
ClientId int not null constraint FkOrgMember_Client foreign key references dbo.Client(ClientId),
OrgRole nvarchar(10) not null constraint CkOrgMember_OrgRole check(OrgRole in('owner','buyer','viewer')),
SpendLimit decimal(12,2) null constraint CkOrgMember_SpendLimit check(SpendLimit>=0),
JoinedAt datetime2(0) not null constraint DfOrgMember_JoinedAt default sysutcdatetime(),
constraint PkOrgMember primary key(OrganizationId,ClientId)
);

create table dbo.Pouncer(
PouncerId int not null constraint PkPouncer primary key,
AccountKind as cast('member' as nvarchar(10)) persisted,
Headline nvarchar(120) not null,
Bio nvarchar(1500) null,
GithubUrl nvarchar(200) null constraint CkPouncer_GithubUrl check(GithubUrl like 'https://github.com/%'),
HuggingfaceUrl nvarchar(200) null constraint CkPouncer_HuggingfaceUrl check(HuggingfaceUrl like 'https://huggingface.co/%'),
ComputeTier nvarchar(15) not null constraint CkPouncer_ComputeTier check(ComputeTier in('none','consumer_gpu','cloud_gpu','cluster')),
RankId tinyint not null constraint DfPouncer_RankId default 1 constraint FkPouncer_MeritRank foreign key references dbo.MeritRank(RankId),
BayesianRating decimal(3,2) not null constraint DfPouncer_BayesianRating default 4.20 constraint CkPouncer_BayesianRating check(BayesianRating between 0 and 5),
ReviewCount int not null constraint DfPouncer_ReviewCount default 0 constraint CkPouncer_ReviewCount check(ReviewCount>=0),
CompletedCount int not null constraint DfPouncer_CompletedCount default 0 constraint CkPouncer_CompletedCount check(CompletedCount>=0),
TotalEarnings decimal(12,2) not null constraint DfPouncer_TotalEarnings default 0 constraint CkPouncer_TotalEarnings check(TotalEarnings>=0),
OnTimeRate decimal(4,3) null constraint CkPouncer_OnTimeRate check(OnTimeRate between 0 and 1),
AvailableForHire bit not null constraint DfPouncer_AvailableForHire default 1,
VerifiedAt datetime2(0) null,
VerifiedByAdminId int null constraint FkPouncer_AdminStaff foreign key references dbo.AdminStaff(AdminId),
constraint FkPouncer_AppUser foreign key(PouncerId,AccountKind) references dbo.AppUser(UserId,AccountKind)
);

create table dbo.PouncerSkill(
PouncerId int not null constraint FkPouncerSkill_Pouncer foreign key references dbo.Pouncer(PouncerId),
SkillId int not null constraint FkPouncerSkill_AiSkill foreign key references dbo.AiSkill(SkillId),
Proficiency tinyint not null constraint CkPouncerSkill_Proficiency check(Proficiency between 1 and 5),
YearsExperience decimal(3,1) not null constraint CkPouncerSkill_YearsExperience check(YearsExperience>=0),
IsPrimary bit not null constraint DfPouncerSkill_IsPrimary default 0,
constraint PkPouncerSkill primary key(PouncerId,SkillId)
);

create table dbo.Claw(
ClawId int identity(1,1) not null constraint PkClaw primary key,
PouncerId int not null constraint FkClaw_Pouncer foreign key references dbo.Pouncer(PouncerId),
CategoryId int not null constraint FkClaw_AiCategory foreign key references dbo.AiCategory(CategoryId),
Title nvarchar(120) not null,
Description nvarchar(2000) not null,
Status nvarchar(14) not null constraint DfClaw_Status default 'draft' constraint CkClaw_Status check(Status in('draft','pending_review','active','paused','delisted')),
CoverFileId int null constraint FkClaw_FileAsset foreign key references dbo.FileAsset(FileId),
AvgRating decimal(3,2) null constraint CkClaw_AvgRating check(AvgRating between 0 and 5),
OrdersCompleted int not null constraint DfClaw_OrdersCompleted default 0 constraint CkClaw_OrdersCompleted check(OrdersCompleted>=0),
CreatedAt datetime2(0) not null constraint DfClaw_CreatedAt default sysutcdatetime(),
PublishedAt datetime2(0) null,
constraint CkClaw_PublishedAt check(Status in('draft','pending_review') or PublishedAt is not null)
);

create table dbo.ClawPackage(
ClawId int not null constraint FkClawPackage_Claw foreign key references dbo.Claw(ClawId),
Tier nvarchar(10) not null constraint CkClawPackage_Tier check(Tier in('basic','standard','premium')),
PackageName nvarchar(80) not null,
Description nvarchar(500) not null,
Price decimal(12,2) not null constraint CkClawPackage_Price check(Price>0),
IncludedComputeAllowance decimal(12,2) not null constraint DfClawPackage_IncludedComputeAllowance default 0 constraint CkClawPackage_IncludedComputeAllowance check(IncludedComputeAllowance>=0),
DeliveryDays int not null constraint CkClawPackage_DeliveryDays check(DeliveryDays>0),
RevisionsIncluded tinyint not null constraint CkClawPackage_RevisionsIncluded check(RevisionsIncluded>=0),
LatencyTargetMs int null constraint CkClawPackage_LatencyTargetMs check(LatencyTargetMs>0),
AccuracyTarget decimal(5,2) null constraint CkClawPackage_AccuracyTarget check(AccuracyTarget between 0 and 100),
constraint PkClawPackage primary key(ClawId,Tier)
);

create table dbo.ClawSkill(
ClawId int not null constraint FkClawSkill_Claw foreign key references dbo.Claw(ClawId),
SkillId int not null constraint FkClawSkill_AiSkill foreign key references dbo.AiSkill(SkillId),
constraint PkClawSkill primary key(ClawId,SkillId)
);

create table dbo.Project(
ProjectId int identity(1,1) not null constraint PkProject primary key,
ClientId int not null constraint FkProject_Client foreign key references dbo.Client(ClientId),
OrganizationId int null constraint FkProject_Organization foreign key references dbo.Organization(OrganizationId),
CategoryId int not null constraint FkProject_AiCategory foreign key references dbo.AiCategory(CategoryId),
Title nvarchar(150) not null,
Description nvarchar(3000) not null,
Status nvarchar(12) not null constraint DfProject_Status default 'draft' constraint CkProject_Status check(Status in('draft','open','in_progress','completed','cancelled')),
DataSensitivity nvarchar(16) not null constraint DfProject_DataSensitivity default 'public' constraint CkProject_DataSensitivity check(DataSensitivity in('public','internal','confidential_nda','regulated')),
NdaRequired bit not null constraint DfProject_NdaRequired default 0,
BudgetLabor decimal(12,2) not null constraint CkProject_BudgetLabor check(BudgetLabor>0),
CloudComputeBudget decimal(12,2) not null constraint DfProject_CloudComputeBudget default 0 constraint CkProject_CloudComputeBudget check(CloudComputeBudget>=0),
PositionsNeeded tinyint not null constraint DfProject_PositionsNeeded default 1 constraint CkProject_PositionsNeeded check(PositionsNeeded>=1),
DeadlineDate date not null,
AiSpecRef char(24) null,
PostedAt datetime2(0) null,
CreatedAt datetime2(0) not null constraint DfProject_CreatedAt default sysutcdatetime(),
constraint CkProject_SensitiveNda check(DataSensitivity not in('confidential_nda','regulated') or NdaRequired=1),
constraint CkProject_PostedAt check(Status in('draft','cancelled') or PostedAt is not null)
);

create table dbo.ProjectRequirement(
ProjectId int not null constraint FkProjectRequirement_Project foreign key references dbo.Project(ProjectId),
ReqNo int not null constraint CkProjectRequirement_ReqNo check(ReqNo>0),
RequirementText nvarchar(500) not null,
IsMandatory bit not null constraint DfProjectRequirement_IsMandatory default 1,
AcceptanceMetric nvarchar(120) null,
constraint PkProjectRequirement primary key(ProjectId,ReqNo)
);

create table dbo.ProjectSkill(
ProjectId int not null constraint FkProjectSkill_Project foreign key references dbo.Project(ProjectId),
SkillId int not null constraint FkProjectSkill_AiSkill foreign key references dbo.AiSkill(SkillId),
Importance nvarchar(10) not null constraint CkProjectSkill_Importance check(Importance in('required','preferred')),
constraint PkProjectSkill primary key(ProjectId,SkillId)
);

create table dbo.ProjectAttachment(
AttachmentId int identity(1,1) not null constraint PkProjectAttachment primary key,
ProjectId int not null constraint FkProjectAttachment_Project foreign key references dbo.Project(ProjectId),
FileId int not null constraint FkProjectAttachment_FileAsset foreign key references dbo.FileAsset(FileId),
AttachmentKind nvarchar(18) not null constraint CkProjectAttachment_AttachmentKind check(AttachmentKind in('brief','sample_dataset','schema_spec','production_dataset')),
UploadedAt datetime2(0) not null constraint DfProjectAttachment_UploadedAt default sysutcdatetime(),
constraint UqProjectAttachment_ProjectFile unique(ProjectId,FileId)
);

create table dbo.Proposal(
ProposalId int identity(1,1) not null constraint PkProposal primary key,
ProjectId int not null constraint FkProposal_Project foreign key references dbo.Project(ProjectId),
PouncerId int not null constraint FkProposal_Pouncer foreign key references dbo.Pouncer(PouncerId),
Status nvarchar(12) not null constraint DfProposal_Status default 'submitted' constraint CkProposal_Status check(Status in('submitted','shortlisted','accepted','rejected','withdrawn')),
CoverLetter nvarchar(2000) not null,
ProposedLabor decimal(12,2) not null constraint CkProposal_ProposedLabor check(ProposedLabor>0),
EstimatedComputeCost decimal(12,2) not null constraint DfProposal_EstimatedComputeCost default 0 constraint CkProposal_EstimatedComputeCost check(EstimatedComputeCost>=0),
DeliveryDays int not null constraint CkProposal_DeliveryDays check(DeliveryDays>0),
SubmittedAt datetime2(0) not null constraint DfProposal_SubmittedAt default sysutcdatetime(),
DecidedAt datetime2(0) null,
constraint UqProposal_ProjectPouncer unique(ProjectId,PouncerId),
constraint CkProposal_DecidedPair check((Status in('submitted','shortlisted') and DecidedAt is null) or (Status not in('submitted','shortlisted') and DecidedAt is not null)),
constraint CkProposal_DecidedAfterSubmit check(DecidedAt is null or DecidedAt>=SubmittedAt)
);

create table dbo.Engagement(
EngagementId int identity(1,1) not null constraint PkEngagement primary key,
Source nvarchar(10) not null constraint CkEngagement_Source check(Source in('claw','project')),
ClientId int not null constraint FkEngagement_Client foreign key references dbo.Client(ClientId),
PouncerId int not null constraint FkEngagement_Pouncer foreign key references dbo.Pouncer(PouncerId),
Status nvarchar(22) not null constraint DfEngagement_Status default 'pending_requirements' constraint CkEngagement_Status check(Status in('pending_requirements','active','completed','disputed','cancelled')),
AgreedLabor decimal(12,2) not null constraint CkEngagement_AgreedLabor check(AgreedLabor>0),
ComputeAmount decimal(12,2) not null constraint DfEngagement_ComputeAmount default 0 constraint CkEngagement_ComputeAmount check(ComputeAmount>=0),
StartedAt datetime2(0) null,
DueAt datetime2(0) null,
CompletedAt datetime2(0) null,
IsLate bit not null constraint DfEngagement_IsLate default 0,
CreatedAt datetime2(0) not null constraint DfEngagement_CreatedAt default sysutcdatetime(),
constraint UqEngagement_IdSource unique(EngagementId,Source),
constraint CkEngagement_DistinctParties check(ClientId<>PouncerId),
constraint CkEngagement_CompletedAfterStart check(CompletedAt is null or (StartedAt is not null and CompletedAt>=StartedAt)),
constraint CkEngagement_StartedAt check(Status in('pending_requirements','cancelled') or StartedAt is not null)
);

create table dbo.ClawOrder(
EngagementId int not null constraint PkClawOrder primary key,
Source as cast('claw' as nvarchar(10)) persisted,
ClawId int not null,
Tier nvarchar(10) not null,
IntakeNotes nvarchar(1000) null,
PriceSnapshot decimal(12,2) not null constraint CkClawOrder_PriceSnapshot check(PriceSnapshot>0),
constraint FkClawOrder_Engagement foreign key(EngagementId,Source) references dbo.Engagement(EngagementId,Source),
constraint FkClawOrder_ClawPackage foreign key(ClawId,Tier) references dbo.ClawPackage(ClawId,Tier)
);

create table dbo.ProjectAssignment(
EngagementId int not null constraint PkProjectAssignment primary key,
Source as cast('project' as nvarchar(10)) persisted,
ProposalId int not null constraint UqProjectAssignment_ProposalId unique constraint FkProjectAssignment_Proposal foreign key references dbo.Proposal(ProposalId),
AssignedAt datetime2(0) not null constraint DfProjectAssignment_AssignedAt default sysutcdatetime(),
constraint FkProjectAssignment_Engagement foreign key(EngagementId,Source) references dbo.Engagement(EngagementId,Source)
);

create table dbo.Milestone(
EngagementId int not null constraint FkMilestone_Engagement foreign key references dbo.Engagement(EngagementId),
MilestoneNo int not null constraint CkMilestone_MilestoneNo check(MilestoneNo>0),
Title nvarchar(120) not null,
Amount decimal(12,2) not null constraint CkMilestone_Amount check(Amount>0),
ComputeShare decimal(12,2) not null constraint DfMilestone_ComputeShare default 0 constraint CkMilestone_ComputeShare check(ComputeShare>=0),
DueDate date null,
Status nvarchar(10) not null constraint DfMilestone_Status default 'pending' constraint CkMilestone_Status check(Status in('pending','submitted','approved')),
ApprovedAt datetime2(0) null,
constraint PkMilestone primary key(EngagementId,MilestoneNo),
constraint CkMilestone_ApprovedPair check((Status='approved' and ApprovedAt is not null) or (Status<>'approved' and ApprovedAt is null))
);

create table dbo.Delivery(
DeliveryId int identity(1,1) not null constraint PkDelivery primary key,
EngagementId int not null,
MilestoneNo int not null,
Status nvarchar(18) not null constraint DfDelivery_Status default 'submitted' constraint CkDelivery_Status check(Status in('submitted','accepted','revision_requested')),
Notes nvarchar(1500) null,
SubmittedAt datetime2(0) not null constraint DfDelivery_SubmittedAt default sysutcdatetime(),
RespondedAt datetime2(0) null,
AcceptedBy nvarchar(10) null constraint CkDelivery_AcceptedBy check(AcceptedBy in('client','system')),
RevisionNote nvarchar(500) null,
constraint FkDelivery_Milestone foreign key(EngagementId,MilestoneNo) references dbo.Milestone(EngagementId,MilestoneNo),
constraint CkDelivery_AcceptedPair check((Status='accepted' and AcceptedBy is not null) or (Status<>'accepted' and AcceptedBy is null)),
constraint CkDelivery_RevisionNote check(Status<>'revision_requested' or RevisionNote is not null)
);

create table dbo.DeliveryFile(
DeliveryId int not null constraint FkDeliveryFile_Delivery foreign key references dbo.Delivery(DeliveryId),
FileId int not null constraint FkDeliveryFile_FileAsset foreign key references dbo.FileAsset(FileId),
constraint PkDeliveryFile primary key(DeliveryId,FileId)
);

create table dbo.EngagementAgreement(
AgreementId int identity(1,1) not null constraint PkEngagementAgreement primary key,
EngagementId int not null constraint FkEngagementAgreement_Engagement foreign key references dbo.Engagement(EngagementId),
AgreementType nvarchar(14) not null constraint CkEngagementAgreement_AgreementType check(AgreementType in('nda','ip_assignment','sow')),
SignedByClientAt datetime2(0) null,
SignedByPouncerAt datetime2(0) null,
DocumentFileId int null constraint FkEngagementAgreement_FileAsset foreign key references dbo.FileAsset(FileId),
CreatedAt datetime2(0) not null constraint DfEngagementAgreement_CreatedAt default sysutcdatetime(),
constraint UqEngagementAgreement_EngagementType unique(EngagementId,AgreementType)
);

create table dbo.Wallet(
WalletId int identity(1,1) not null constraint PkWallet primary key,
WalletKind nvarchar(18) not null constraint CkWallet_WalletKind check(WalletKind in('member','escrow','gateway_clearing','platform_revenue')),
OwnerUserId int null constraint FkWallet_AppUser foreign key references dbo.AppUser(UserId),
AvailableBalance decimal(14,2) not null constraint DfWallet_AvailableBalance default 0,
PendingBalance decimal(14,2) not null constraint DfWallet_PendingBalance default 0,
UpdatedAt datetime2(0) not null constraint DfWallet_UpdatedAt default sysutcdatetime(),
constraint CkWallet_OwnerPair check((WalletKind='member' and OwnerUserId is not null) or (WalletKind<>'member' and OwnerUserId is null)),
constraint CkWallet_MemberBalance check(WalletKind<>'member' or (AvailableBalance>=0 and PendingBalance>=0))
);

create table dbo.Payment(
PaymentId int identity(1,1) not null constraint PkPayment primary key,
EngagementId int not null constraint FkPayment_Engagement foreign key references dbo.Engagement(EngagementId),
Status nvarchar(22) not null constraint DfPayment_Status default 'initiated' constraint CkPayment_Status check(Status in('initiated','escrowed','partially_released','released','frozen_under_dispute','partially_refunded','refunded','failed')),
ClientFeeRate decimal(4,3) not null constraint CkPayment_ClientFeeRate check(ClientFeeRate between 0 and 0.500),
CommissionRate decimal(4,3) not null constraint CkPayment_CommissionRate check(CommissionRate between 0 and 0.500),
GatewayRef nvarchar(80) null,
IdempotencyKey nvarchar(64) not null constraint UqPayment_IdempotencyKey unique,
CreatedAt datetime2(0) not null constraint DfPayment_CreatedAt default sysutcdatetime(),
EscrowedAt datetime2(0) null,
ClosedAt datetime2(0) null
);

create table dbo.Payout(
PayoutId int identity(1,1) not null constraint PkPayout primary key,
WalletId int not null constraint FkPayout_Wallet foreign key references dbo.Wallet(WalletId),
Amount decimal(12,2) not null constraint CkPayout_Amount check(Amount>0),
Status nvarchar(10) not null constraint DfPayout_Status default 'requested' constraint CkPayout_Status check(Status in('requested','approved','paid','rejected')),
DestinationRef nvarchar(100) not null,
RequestedAt datetime2(0) not null constraint DfPayout_RequestedAt default sysutcdatetime(),
ApprovedByUserId int null constraint FkPayout_AppUser foreign key references dbo.AppUser(UserId),
ApprovedAt datetime2(0) null,
PaidAt datetime2(0) null,
constraint CkPayout_ApprovedAt check(Status='requested' or ApprovedAt is not null),
constraint CkPayout_PaidAt check(Status<>'paid' or PaidAt is not null)
);

create table dbo.LedgerTxn(
TxnId bigint identity(1,1) not null constraint PkLedgerTxn primary key,
TxnType nvarchar(20) not null constraint CkLedgerTxn_TxnType check(TxnType in('escrow_funding','milestone_release','clearing','refund','payout')),
EngagementId int null constraint FkLedgerTxn_Engagement foreign key references dbo.Engagement(EngagementId),
MilestoneNo int null,
PayoutId int null constraint FkLedgerTxn_Payout foreign key references dbo.Payout(PayoutId),
Description nvarchar(200) null,
PostedAt datetime2(0) not null constraint DfLedgerTxn_PostedAt default sysutcdatetime(),
constraint FkLedgerTxn_Milestone foreign key(EngagementId,MilestoneNo) references dbo.Milestone(EngagementId,MilestoneNo),
constraint CkLedgerTxn_MilestoneNeedsEngagement check(MilestoneNo is null or EngagementId is not null),
constraint CkLedgerTxn_PayoutPair check((TxnType='payout' and PayoutId is not null) or (TxnType<>'payout' and PayoutId is null))
);

create table dbo.LedgerEntry(
EntryId bigint identity(1,1) not null constraint PkLedgerEntry primary key,
TxnId bigint not null constraint FkLedgerEntry_LedgerTxn foreign key references dbo.LedgerTxn(TxnId),
WalletId int not null constraint FkLedgerEntry_Wallet foreign key references dbo.Wallet(WalletId),
Direction nvarchar(6) not null constraint CkLedgerEntry_Direction check(Direction in('debit','credit')),
Bucket nvarchar(10) not null constraint DfLedgerEntry_Bucket default 'available' constraint CkLedgerEntry_Bucket check(Bucket in('available','pending')),
Amount decimal(12,2) not null constraint CkLedgerEntry_Amount check(Amount>0)
);

create table dbo.Review(
ReviewId int identity(1,1) not null constraint PkReview primary key,
EngagementId int not null constraint FkReview_Engagement foreign key references dbo.Engagement(EngagementId),
Direction nvarchar(18) not null constraint CkReview_Direction check(Direction in('client_to_pouncer','pouncer_to_client')),
Rating tinyint not null constraint CkReview_Rating check(Rating between 1 and 5),
Comment nvarchar(1500) null,
IsVisible bit not null constraint DfReview_IsVisible default 1,
CreatedAt datetime2(0) not null constraint DfReview_CreatedAt default sysutcdatetime(),
constraint UqReview_EngagementDirection unique(EngagementId,Direction)
);

create table dbo.Dispute(
DisputeId int identity(1,1) not null constraint PkDispute primary key,
EngagementId int not null constraint FkDispute_Engagement foreign key references dbo.Engagement(EngagementId),
OpenedByUserId int not null constraint FkDispute_AppUser foreign key references dbo.AppUser(UserId),
Reason nvarchar(1000) not null,
Status nvarchar(12) not null constraint DfDispute_Status default 'open' constraint CkDispute_Status check(Status in('open','under_review','resolved')),
Resolution nvarchar(18) null constraint CkDispute_Resolution check(Resolution in('full_refund','release_to_pouncer','split')),
RefundAmount decimal(12,2) null constraint CkDispute_RefundAmount check(RefundAmount>=0),
AssignedAdminId int null constraint FkDispute_AdminStaff foreign key references dbo.AdminStaff(AdminId),
ResolutionNote nvarchar(1000) null,
OpenedAt datetime2(0) not null constraint DfDispute_OpenedAt default sysutcdatetime(),
ResolvedAt datetime2(0) null,
constraint CkDispute_SplitRefund check(Resolution<>'split' or RefundAmount is not null),
constraint CkDispute_ResolvedPair check((Status='resolved' and Resolution is not null and ResolvedAt is not null) or (Status<>'resolved' and ResolvedAt is null))
);

create table dbo.DlpIncident(
IncidentId int identity(1,1) not null constraint PkDlpIncident primary key,
SenderUserId int not null constraint FkDlpIncident_AppUser foreign key references dbo.AppUser(UserId),
ProposalId int null constraint FkDlpIncident_Proposal foreign key references dbo.Proposal(ProposalId),
EngagementId int null constraint FkDlpIncident_Engagement foreign key references dbo.Engagement(EngagementId),
MongoMessageId char(24) not null constraint UqDlpIncident_MongoMessageId unique,
Category nvarchar(22) not null constraint CkDlpIncident_Category check(Category in('contact_identifier','social_handle','obfuscated_contact','off_platform_payment')),
RiskScore tinyint not null constraint CkDlpIncident_RiskScore check(RiskScore between 0 and 100),
Snippet nvarchar(200) not null,
Status nvarchar(24) not null constraint DfDlpIncident_Status default 'open' constraint CkDlpIncident_Status check(Status in('open','cleared_false_positive','confirmed')),
ReviewedByAdminId int null constraint FkDlpIncident_AdminStaff foreign key references dbo.AdminStaff(AdminId),
DetectedAt datetime2(0) not null constraint DfDlpIncident_DetectedAt default sysutcdatetime(),
ReviewedAt datetime2(0) null,
constraint CkDlpIncident_OneContext check((ProposalId is not null and EngagementId is null) or (ProposalId is null and EngagementId is not null)),
constraint CkDlpIncident_ReviewedPair check((Status='open' and ReviewedAt is null) or (Status<>'open' and ReviewedAt is not null))
);

create table dbo.AccountSanction(
SanctionId int identity(1,1) not null constraint PkAccountSanction primary key,
UserId int not null constraint FkAccountSanction_AppUser foreign key references dbo.AppUser(UserId),
IncidentId int not null constraint UqAccountSanction_IncidentId unique constraint FkAccountSanction_DlpIncident foreign key references dbo.DlpIncident(IncidentId),
StrikeNo tinyint not null constraint CkAccountSanction_StrikeNo check(StrikeNo between 1 and 3),
SanctionType nvarchar(14) not null constraint CkAccountSanction_SanctionType check(SanctionType in('warning_freeze','suspension','ban')),
StartsAt datetime2(0) not null,
EndsAt datetime2(0) null,
AppliedByAdminId int not null constraint FkAccountSanction_AdminStaff foreign key references dbo.AdminStaff(AdminId),
RankDropped bit not null constraint DfAccountSanction_RankDropped default 0,
constraint CkAccountSanction_EndsAfterStart check(EndsAt is null or EndsAt>StartsAt),
constraint CkAccountSanction_BanOpenEnded check(SanctionType<>'ban' or EndsAt is null)
);

create table dbo.DataAuditLog(
AuditId bigint identity(1,1) not null constraint PkDataAuditLog primary key,
TableName nvarchar(60) not null,
RowPk nvarchar(100) not null,
Action nvarchar(12) not null constraint CkDataAuditLog_Action check(Action in('INSERT','UPDATE','DELETE','STATE_CHANGE')),
OldValue nvarchar(max) null constraint CkDataAuditLog_OldValue check(isjson(OldValue)=1),
NewValue nvarchar(max) null constraint CkDataAuditLog_NewValue check(isjson(NewValue)=1),
ActorUserId int null constraint FkDataAuditLog_AppUser foreign key references dbo.AppUser(UserId),
ChangedAt datetime2(0) not null constraint DfDataAuditLog_ChangedAt default sysutcdatetime()
);

create table dbo.HuntTrophy(
EngagementId int not null constraint PkHuntTrophy primary key constraint FkHuntTrophy_Engagement foreign key references dbo.Engagement(EngagementId),
ShareToken char(32) not null constraint UqHuntTrophy_ShareToken unique,
Headline nvarchar(160) not null,
MetricLabel nvarchar(60) not null,
MetricValue nvarchar(40) not null,
IsPublic bit not null constraint DfHuntTrophy_IsPublic default 1,
CreatedAt datetime2(0) not null constraint DfHuntTrophy_CreatedAt default sysutcdatetime()
);

create unique index UxOrgMember_Owner on dbo.OrgMember(OrganizationId) where OrgRole='owner';
create unique index UxWallet_Owner on dbo.Wallet(OwnerUserId) where OwnerUserId is not null;
create unique index UxWallet_SystemKind on dbo.Wallet(WalletKind) where WalletKind<>'member';
create unique index UxPayment_Live on dbo.Payment(EngagementId) where Status<>'failed';
create unique index UxLedgerTxn_Funding on dbo.LedgerTxn(EngagementId) where TxnType='escrow_funding';
create unique index UxLedgerTxn_Release on dbo.LedgerTxn(EngagementId,MilestoneNo) where TxnType='milestone_release' and MilestoneNo is not null;
create unique index UxDispute_Open on dbo.Dispute(EngagementId) where Status<>'resolved';

create index IxAiSkill_CategoryId on dbo.AiSkill(CategoryId);
create index IxFileAsset_OwnerUserId on dbo.FileAsset(OwnerUserId);
create index IxOrgMember_ClientId on dbo.OrgMember(ClientId);
create index IxPouncer_RankId on dbo.Pouncer(RankId);
create index IxPouncer_VerifiedByAdminId on dbo.Pouncer(VerifiedByAdminId);
create index IxPouncerSkill_SkillId on dbo.PouncerSkill(SkillId);
create index IxClaw_PouncerId on dbo.Claw(PouncerId);
create index IxClaw_CategoryIdStatus on dbo.Claw(CategoryId,Status);
create index IxClaw_CoverFileId on dbo.Claw(CoverFileId);
create index IxClawSkill_SkillId on dbo.ClawSkill(SkillId);
create index IxProject_ClientId on dbo.Project(ClientId);
create index IxProject_OrganizationId on dbo.Project(OrganizationId);
create index IxProject_CategoryIdStatus on dbo.Project(CategoryId,Status);
create index IxProjectSkill_SkillId on dbo.ProjectSkill(SkillId);
create index IxProjectAttachment_FileId on dbo.ProjectAttachment(FileId);
create index IxProposal_PouncerId on dbo.Proposal(PouncerId);
create index IxProposal_ProjectIdStatus on dbo.Proposal(ProjectId,Status);
create index IxEngagement_ClientId on dbo.Engagement(ClientId);
create index IxEngagement_PouncerId on dbo.Engagement(PouncerId);
create index IxEngagement_Status on dbo.Engagement(Status);
create index IxClawOrder_ClawIdTier on dbo.ClawOrder(ClawId,Tier);
create index IxDelivery_EngagementIdMilestoneNo on dbo.Delivery(EngagementId,MilestoneNo);
create index IxDeliveryFile_FileId on dbo.DeliveryFile(FileId);
create index IxEngagementAgreement_DocumentFileId on dbo.EngagementAgreement(DocumentFileId);
create index IxPayment_EngagementId on dbo.Payment(EngagementId);
create index IxPayout_WalletId on dbo.Payout(WalletId);
create index IxPayout_ApprovedByUserId on dbo.Payout(ApprovedByUserId);
create index IxLedgerTxn_EngagementIdMilestoneNo on dbo.LedgerTxn(EngagementId,MilestoneNo);
create index IxLedgerTxn_PayoutId on dbo.LedgerTxn(PayoutId);
create index IxLedgerEntry_TxnId on dbo.LedgerEntry(TxnId);
create index IxLedgerEntry_WalletId on dbo.LedgerEntry(WalletId);
create index IxDispute_EngagementId on dbo.Dispute(EngagementId);
create index IxDispute_OpenedByUserId on dbo.Dispute(OpenedByUserId);
create index IxDispute_AssignedAdminId on dbo.Dispute(AssignedAdminId);
create index IxDlpIncident_SenderUserId on dbo.DlpIncident(SenderUserId);
create index IxDlpIncident_Status on dbo.DlpIncident(Status);
create index IxDlpIncident_ProposalId on dbo.DlpIncident(ProposalId);
create index IxDlpIncident_EngagementId on dbo.DlpIncident(EngagementId);
create index IxDlpIncident_ReviewedByAdminId on dbo.DlpIncident(ReviewedByAdminId);
create index IxAccountSanction_UserId on dbo.AccountSanction(UserId);
create index IxAccountSanction_AppliedByAdminId on dbo.AccountSanction(AppliedByAdminId);
create index IxDataAuditLog_ActorUserId on dbo.DataAuditLog(ActorUserId);

insert into dbo.MeritRank(RankId,RankName,RankOrder,MinCompleted,MinBayesian,MinEarnings,MinOnTimeRate,CommissionRate,ClearingDays,MaxActiveClaws) values
(1,N'Scout',1,0,0.00,0,null,0.100,7,5),
(2,N'Stalker',2,3,4.50,1500,null,0.100,5,12),
(3,N'Apex Pouncer',3,10,4.70,10000,0.950,0.080,3,null);

insert into dbo.PlatformConfig(ConfigKey,ConfigValue,ValueType,Description) values
(N'ClientFeeRate',N'0.050',N'decimal',N'Client trust fee rate on labor'),
(N'BayesianC',N'5',N'int',N'Bayesian prior weight in reviews'),
(N'BayesianM',N'4.20',N'decimal',N'Bayesian prior mean rating'),
(N'AutoAcceptHours',N'72',N'int',N'Hours before a delivery is accepted by the system'),
(N'StrikeWindowDays',N'180',N'int',N'Days a sanction counts toward the strike ladder'),
(N'DlpRiskThreshold',N'70',N'int',N'Risk score that quarantines a message'),
(N'MaxRevisionsHunt',N'2',N'int',N'Revision cap per Hunt milestone'),
(N'PayoutMinAmount',N'20.00',N'decimal',N'Minimum payout amount in USD'),
(N'DisputeWindowDays',N'14',N'int',N'Days after completion a dispute can be opened'),
(N'LateGraceHours',N'24',N'int',N'Grace hours before an Engagement is flagged late');

commit;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
go
go

use PouncersDB;
go
create or alter function dbo.FnBayesianRating(@PouncerId int)
returns decimal(3,2)
as
begin
declare @PriorWeight decimal(5,2)=(select cast(ConfigValue as decimal(5,2)) from dbo.PlatformConfig where ConfigKey=N'BayesianC');
declare @PriorMean decimal(3,2)=(select cast(ConfigValue as decimal(3,2)) from dbo.PlatformConfig where ConfigKey=N'BayesianM');
declare @ReviewTally int;
declare @RatingSum decimal(10,2);
select @ReviewTally=count(*),@RatingSum=coalesce(sum(cast(r.Rating as decimal(10,2))),0)
from dbo.Review r
join dbo.Engagement e on e.EngagementId=r.EngagementId
where e.PouncerId=@PouncerId and r.Direction='client_to_pouncer';
return cast(round(((coalesce(@PriorWeight,5.00)*coalesce(@PriorMean,4.20))+@RatingSum)/(coalesce(@PriorWeight,5.00)+@ReviewTally),2) as decimal(3,2));
end
go
create or alter function dbo.FnCalcFeeSplit(@Labor decimal(12,2),@Compute decimal(12,2),@ClientFeeRate decimal(4,3),@CommissionRate decimal(4,3))
returns table
as
return(
select
f.Labor,
f.ComputeAmount,
f.ClientFee,
cast(f.Labor+f.ComputeAmount+f.ClientFee as decimal(12,2)) as EscrowTotal,
f.Commission,
cast(f.Labor-f.Commission+f.ComputeAmount as decimal(12,2)) as PouncerNet,
cast(f.ClientFee+f.Commission as decimal(12,2)) as PlatformRevenue
from(select
@Labor as Labor,
@Compute as ComputeAmount,
cast(round(@Labor*@ClientFeeRate,2) as decimal(12,2)) as ClientFee,
cast(round(@Labor*@CommissionRate,2) as decimal(12,2)) as Commission
) f
);
go
create or alter function dbo.FnOnTimeRate(@PouncerId int)
returns decimal(4,3)
as
begin
declare @TotalCompleted int;
declare @OnTimeTally int;
select @TotalCompleted=count(*),@OnTimeTally=coalesce(sum(case when DueAt is null or CompletedAt<=DueAt then 1 else 0 end),0)
from dbo.Engagement
where PouncerId=@PouncerId and Status='completed';
if @TotalCompleted=0 return null;
return cast(round(cast(@OnTimeTally as decimal(10,4))/@TotalCompleted,3) as decimal(4,3));
end
go
create or alter function dbo.FnMeritRankFor(@CompletedTally int,@BayesianScore decimal(3,2),@Earnings decimal(12,2),@OnTimeRate decimal(4,3))
returns tinyint
as
begin
declare @ChosenRankId tinyint;
select top 1 @ChosenRankId=RankId
from dbo.MeritRank
where MinCompleted<=@CompletedTally and MinBayesian<=@BayesianScore and MinEarnings<=@Earnings and (MinOnTimeRate is null or MinOnTimeRate<=@OnTimeRate)
order by RankOrder desc;
if @ChosenRankId is null select top 1 @ChosenRankId=RankId from dbo.MeritRank order by RankOrder asc;
return @ChosenRankId;
end
go
create or alter function dbo.FnEscrowBalance(@EngagementId int)
returns decimal(14,2)
as
begin
declare @HeldBalance decimal(14,2);
select @HeldBalance=coalesce(sum(case when le.Direction='credit' then le.Amount else -le.Amount end),0.00)
from dbo.LedgerEntry le
join dbo.LedgerTxn lt on lt.TxnId=le.TxnId
join dbo.Wallet w on w.WalletId=le.WalletId
where lt.EngagementId=@EngagementId and w.WalletKind='escrow';
return @HeldBalance;
end
go
go

use PouncersDB;
go
create or alter view dbo.VwPouncerSummary
as
select
au.UserId as PouncerId,
au.DisplayName,
au.Email,
au.CountryCode,
au.Status as AccountStatus,
mr.RankName,
mr.CommissionRate,
mr.ClearingDays,
mr.MaxActiveClaws,
p.Headline,
p.ComputeTier,
p.AvailableForHire,
p.VerifiedAt,
p.ReviewCount,
dbo.FnBayesianRating(au.UserId) as BayesianRating,
dbo.FnOnTimeRate(au.UserId) as OnTimeRate,
(select count(*) from dbo.Claw c where c.PouncerId=au.UserId and c.Status='active') as ActiveClawsTally,
(select count(*) from dbo.Engagement e where e.PouncerId=au.UserId and e.Status='completed') as CompletedEngagementsTally,
p.TotalEarnings
from dbo.AppUser au
join dbo.Pouncer p on p.PouncerId=au.UserId
join dbo.MeritRank mr on mr.RankId=p.RankId;
go
create or alter view dbo.VwClientProjectTracker
as
select
p.ProjectId,
p.ClientId,
au.DisplayName as ClientName,
p.OrganizationId,
c.Name as CategoryName,
p.Title,
p.BudgetLabor,
p.CloudComputeBudget,
p.PositionsNeeded,
(select count(*) from dbo.Proposal pr where pr.ProjectId=p.ProjectId and pr.Status='accepted') as PositionsFilled,
p.DataSensitivity,
p.NdaRequired,
p.Status,
p.DeadlineDate,
p.PostedAt,
p.CreatedAt,
cr.ClientRating,
cr.ClientReviewCount,
(select count(*) from dbo.Proposal pr where pr.ProjectId=p.ProjectId) as ProposalTally,
(select count(*) from dbo.Proposal pr join dbo.ProjectAssignment pa on pa.ProposalId=pr.ProposalId join dbo.Engagement e on e.EngagementId=pa.EngagementId where pr.ProjectId=p.ProjectId and e.Status in('pending_requirements','active','disputed')) as ActiveEngagementTally
from dbo.Project p
join dbo.AppUser au on au.UserId=p.ClientId
join dbo.AiCategory c on c.CategoryId=p.CategoryId
outer apply(select cast(avg(cast(r.Rating as decimal(5,2))) as decimal(3,2)) as ClientRating,count(r.ReviewId) as ClientReviewCount from dbo.Review r join dbo.Engagement e on e.EngagementId=r.EngagementId where e.ClientId=p.ClientId and r.Direction='pouncer_to_client' and r.IsVisible=1) cr;
go
create or alter view dbo.VwPaymentEscrowSummary
as
select
e.EngagementId,
e.Source,
e.Status as EngagementStatus,
cu.DisplayName as ClientName,
pu.DisplayName as PouncerName,
pay.PaymentId,
pay.Status as PaymentStatus,
e.AgreedLabor,
e.ComputeAmount,
pay.ClientFeeRate,
pay.CommissionRate,
fs.ClientFee,
fs.EscrowTotal,
fs.Commission,
fs.PouncerNet,
fs.PlatformRevenue,
coalesce((select sum(le.Amount) from dbo.LedgerTxn lt join dbo.LedgerEntry le on le.TxnId=lt.TxnId where lt.EngagementId=e.EngagementId and lt.TxnType='escrow_funding' and le.Direction='debit'),0.00) as TotalFunded,
dbo.FnEscrowBalance(e.EngagementId) as RemainingEscrow,
e.DueAt,
e.CompletedAt
from dbo.Engagement e
join dbo.AppUser cu on cu.UserId=e.ClientId
join dbo.AppUser pu on pu.UserId=e.PouncerId
outer apply(select top 1 py.PaymentId,py.Status,py.ClientFeeRate,py.CommissionRate from dbo.Payment py where py.EngagementId=e.EngagementId order by case when py.Status='failed' then 1 else 0 end,py.PaymentId desc) pay
outer apply dbo.FnCalcFeeSplit(e.AgreedLabor,e.ComputeAmount,pay.ClientFeeRate,pay.CommissionRate) fs;
go
create or alter view dbo.VwPlatformRevenueMonthly
as
select
year(lt.PostedAt) as RevenueYear,
month(lt.PostedAt) as RevenueMonth,
count(distinct lt.EngagementId) as EngagementTally,
coalesce(sum(case when lt.TxnType='escrow_funding' and w.WalletKind='escrow' and le.Direction='credit' then le.Amount else 0 end),0.00) as GrossEscrowVolume,
coalesce(sum(case when w.WalletKind='platform_revenue' then case when le.Direction='credit' then le.Amount else -le.Amount end else 0 end),0.00) as NetFeeRevenue,
coalesce(sum(case when lt.TxnType='payout' and w.WalletKind='gateway_clearing' and le.Direction='credit' then le.Amount else 0 end),0.00) as TotalPayouts
from dbo.LedgerTxn lt
join dbo.LedgerEntry le on le.TxnId=lt.TxnId
join dbo.Wallet w on w.WalletId=le.WalletId
group by year(lt.PostedAt),month(lt.PostedAt);
go
create or alter view dbo.VwHuntFunnel
as
select
c.CategoryId,
c.Name as CategoryName,
c.Depth,
count(p.ProjectId) as TotalHuntsTally,
coalesce(sum(case when p.Status='open' then 1 else 0 end),0) as OpenHuntsTally,
coalesce(sum(case when p.Status='in_progress' then 1 else 0 end),0) as InProgressHuntsTally,
coalesce(sum(case when p.Status='completed' then 1 else 0 end),0) as CompletedHuntsTally,
coalesce(sum(pr.ProposalTally),0) as TotalProposalsTally,
coalesce(avg(p.BudgetLabor),0.00) as AvgBudgetLabor
from dbo.AiCategory c
left join dbo.Project p on p.CategoryId=c.CategoryId
outer apply(select count(*) as ProposalTally from dbo.Proposal x where x.ProjectId=p.ProjectId) pr
group by c.CategoryId,c.Name,c.Depth;
go
create or alter view dbo.VwDlpAdminQueue
as
select
di.IncidentId,
di.SenderUserId,
au.DisplayName as SenderName,
au.Email as SenderEmail,
au.Status as SenderStatus,
case when di.ProposalId is not null then 'proposal' else 'engagement' end as ContextType,
di.ProposalId,
di.EngagementId,
di.MongoMessageId,
di.Category,
di.RiskScore,
di.Snippet,
di.Status,
di.DetectedAt,
di.ReviewedAt,
st.DisplayName as ReviewedByName,
(select count(*) from dbo.AccountSanction s where s.UserId=di.SenderUserId and s.StartsAt>=dateadd(day,-(select cast(ConfigValue as int) from dbo.PlatformConfig where ConfigKey=N'StrikeWindowDays'),sysutcdatetime())) as SenderActiveStrikes
from dbo.DlpIncident di
join dbo.AppUser au on au.UserId=di.SenderUserId
left join dbo.AppUser st on st.UserId=di.ReviewedByAdminId;
go
create or alter view dbo.VwMarketplaceClaws
as
select
c.ClawId,
c.PouncerId,
ps.DisplayName as PouncerName,
ps.CountryCode as PouncerCountry,
ps.AccountStatus as PouncerStatus,
ps.RankName,
ps.BayesianRating,
ps.ReviewCount,
ps.OnTimeRate,
c.CategoryId,
cat.Name as CategoryName,
c.Title,
c.Description,
c.Status as ClawStatus,
c.CoverFileId,
c.AvgRating,
c.OrdersCompleted,
c.CreatedAt,
c.PublishedAt,
min(cp.Price) over(partition by c.ClawId) as StartingPrice,
cp.Tier,
cp.PackageName,
cp.Description as PackageDescription,
cp.Price,
cp.IncludedComputeAllowance,
cp.DeliveryDays,
cp.RevisionsIncluded,
cp.LatencyTargetMs,
cp.AccuracyTarget
from dbo.Claw c
join dbo.VwPouncerSummary ps on ps.PouncerId=c.PouncerId
join dbo.AiCategory cat on cat.CategoryId=c.CategoryId
join dbo.ClawPackage cp on cp.ClawId=c.ClawId;
go
create or alter view dbo.VwEngagementFinancials
as
select
e.EngagementId,
e.Source,
e.ClientId,
cu.DisplayName as ClientName,
e.PouncerId,
pu.DisplayName as PouncerName,
e.Status as EngagementStatus,
e.AgreedLabor,
e.ComputeAmount,
e.IsLate,
e.CreatedAt,
e.StartedAt,
e.DueAt,
e.CompletedAt,
co.ClawId,
co.Tier as ClawTier,
co.PriceSnapshot,
pa.ProposalId,
pr.ProjectId,
pay.PaymentId,
pay.Status as PaymentStatus,
pay.EscrowedAt,
cast(case when nda.AgreementId is null then 0 else 1 end as bit) as NdaRequired,
nda.SignedByClientAt as NdaSignedByClientAt,
nda.SignedByPouncerAt as NdaSignedByPouncerAt,
(select count(*) from dbo.EngagementAgreement ea where ea.EngagementId=e.EngagementId and (ea.SignedByClientAt is null or ea.SignedByPouncerAt is null)) as UnsignedAgreementTally,
(select top 1 d.DisputeId from dbo.Dispute d where d.EngagementId=e.EngagementId and d.Status<>'resolved' order by d.DisputeId desc) as OpenDisputeId,
cast(case when exists(select 1 from dbo.Review r where r.EngagementId=e.EngagementId and r.Direction='client_to_pouncer') then 1 else 0 end as bit) as ClientReviewed,
cast(case when exists(select 1 from dbo.Review r where r.EngagementId=e.EngagementId and r.Direction='pouncer_to_client') then 1 else 0 end as bit) as PouncerReviewed,
m.MilestoneNo,
m.Title as MilestoneTitle,
m.Amount as MilestoneAmount,
m.ComputeShare as MilestoneComputeShare,
m.DueDate as MilestoneDueDate,
m.Status as MilestoneStatus,
m.ApprovedAt as MilestoneApprovedAt,
dl.DeliveryId as LatestDeliveryId,
dl.Status as LatestDeliveryStatus,
dl.SubmittedAt as LatestDeliverySubmittedAt,
dl.AcceptedBy as LatestDeliveryAcceptedBy,
dl.FileTally as LatestDeliveryFileTally
from dbo.Engagement e
join dbo.AppUser cu on cu.UserId=e.ClientId
join dbo.AppUser pu on pu.UserId=e.PouncerId
left join dbo.ClawOrder co on co.EngagementId=e.EngagementId
left join dbo.ProjectAssignment pa on pa.EngagementId=e.EngagementId
left join dbo.Proposal pr on pr.ProposalId=pa.ProposalId
left join dbo.EngagementAgreement nda on nda.EngagementId=e.EngagementId and nda.AgreementType='nda'
outer apply(select top 1 py.PaymentId,py.Status,py.EscrowedAt from dbo.Payment py where py.EngagementId=e.EngagementId order by case when py.Status='failed' then 1 else 0 end,py.PaymentId desc) pay
left join dbo.Milestone m on m.EngagementId=e.EngagementId
outer apply(select top 1 d.DeliveryId,d.Status,d.SubmittedAt,d.AcceptedBy,(select count(*) from dbo.DeliveryFile df where df.DeliveryId=d.DeliveryId) as FileTally from dbo.Delivery d where d.EngagementId=m.EngagementId and d.MilestoneNo=m.MilestoneNo order by d.DeliveryId desc) dl;
go
create or alter view dbo.VwUserWalletActivity
as
select
w.OwnerUserId as UserId,
w.WalletId,
lt.TxnId,
le.EntryId,
lt.TxnType,
lt.EngagementId,
lt.MilestoneNo,
lt.PayoutId,
lt.Description,
lt.PostedAt,
le.Direction,
le.Bucket,
le.Amount,
case when le.Direction='credit' then le.Amount else -le.Amount end as SignedAmount,
po.Status as PayoutStatus,
po.Amount as PayoutAmount,
iif(po.PayoutId is null,null,concat(N'****',right(po.DestinationRef,4))) as DestinationRefMasked,
po.RequestedAt as PayoutRequestedAt,
po.ApprovedAt as PayoutApprovedAt,
po.PaidAt as PayoutPaidAt
from dbo.Wallet w
join dbo.LedgerEntry le on le.WalletId=w.WalletId
join dbo.LedgerTxn lt on lt.TxnId=le.TxnId
left join dbo.Payout po on po.PayoutId=lt.PayoutId
where w.WalletKind='member';
go
create or alter view dbo.VwHuntProposals
as
select
pr.ProposalId,
pr.ProjectId,
p.Title as HuntTitle,
p.Status as HuntStatus,
p.ClientId,
cu.DisplayName as ClientName,
pr.PouncerId,
pu.DisplayName as PouncerName,
pr.Status as ProposalStatus,
pr.ProposedLabor,
pr.EstimatedComputeCost,
pr.DeliveryDays,
pr.SubmittedAt,
pr.DecidedAt,
pa.EngagementId as AwardedEngagementId
from dbo.Proposal pr
join dbo.Project p on p.ProjectId=pr.ProjectId
join dbo.AppUser cu on cu.UserId=p.ClientId
join dbo.AppUser pu on pu.UserId=pr.PouncerId
left join dbo.ProjectAssignment pa on pa.ProposalId=pr.ProposalId;
go
create or alter view dbo.VwFileAccess
as
select
fa.FileId,
case when fa.StorageKey like N'uploads/%' then stuff(fa.StorageKey,1,8,N'') else fa.StorageKey end as StoredName,
fa.OwnerUserId as UploadedBy,
lk.EngagementId,
e.ClientId,
e.PouncerId,
cast(case when cl.CoverFileId is null then 0 else 1 end as bit) as IsPublicCover,
cast(case when pat.FileId is null then 0 else 1 end as bit) as IsHuntAttachment
from dbo.FileAsset fa
left join(select distinct c.CoverFileId from dbo.Claw c where c.Status='active' and c.CoverFileId is not null) cl on cl.CoverFileId=fa.FileId
left join(select distinct pa.FileId from dbo.ProjectAttachment pa where pa.AttachmentKind<>'production_dataset') pat on pat.FileId=fa.FileId
left join(
select df.FileId,d.EngagementId from dbo.DeliveryFile df join dbo.Delivery d on d.DeliveryId=df.DeliveryId
union
select ea.DocumentFileId,ea.EngagementId from dbo.EngagementAgreement ea where ea.DocumentFileId is not null
) lk on lk.FileId=fa.FileId
left join dbo.Engagement e on e.EngagementId=lk.EngagementId;
go
create or alter view dbo.VwAiTaxonomy
as
select
c.CategoryId,
c.ParentCategoryId,
coalesce(gp.CategoryId,p.CategoryId,c.CategoryId) as RootCategoryId,
c.Depth,
cast(coalesce(dc.Code,upper(replace(c.Slug,N'-',N'_'))) as nvarchar(80)) as Code,
c.Name,
c.Slug,
cast(row_number() over(partition by c.ParentCategoryId order by c.CategoryId) as int) as SortOrder,
c.IsActive
from dbo.AiCategory c
left join dbo.AiCategory p on p.CategoryId=c.ParentCategoryId
left join dbo.AiCategory gp on gp.CategoryId=p.ParentCategoryId
left join(values
(N'machine-learning',N'ML'),(N'deep-learning',N'DL'),(N'nlp',N'NLP'),(N'computer-vision',N'CV'),(N'generative-ai',N'GENAI'),(N'data-analytics',N'DA'),
(N'mlops',N'MLOPS'),(N'speech-audio',N'AUDIO'),(N'robotics-edge',N'ROBOTICS'),(N'ai-safety',N'SAFETY'),(N'autonomous-agents',N'AGENTS'),(N'ai-strategy',N'STRATEGY')
) dc(Slug,Code) on dc.Slug=c.Slug and c.Depth=1;
go
create or alter view dbo.VwPlatformStats
as
select
(select count(*) from dbo.Pouncer p join dbo.AppUser au on au.UserId=p.PouncerId where p.VerifiedAt is not null and au.Status=N'active' and au.IsDeleted=0) as VerifiedPouncers,
(select count(*) from dbo.Claw c where c.Status=N'active') as LiveClaws,
(select count(*) from dbo.Project pr where pr.Status=N'completed') as HuntsDelivered,
(select cast(avg(cast(r.Rating as decimal(5,2))) as decimal(3,2)) from dbo.Review r where r.Direction=N'client_to_pouncer' and r.IsVisible=1) as AvgClientRating
go
go

set ansi_nulls on;
set quoted_identifier on;
go
use PouncersDB;
go
drop procedure if exists dbo.UspCreateClawEngagement,dbo.UspSignNda;
go
create or alter procedure dbo.UspPostLedgerTxn
@TxnType nvarchar(20),
@EngagementId int=null,
@MilestoneNo int=null,
@PayoutId int=null,
@Description nvarchar(200)=null,
@EntriesJson nvarchar(max),
@TxnId bigint=null output
as
begin
set nocount on;
set xact_abort on;
declare @OwnTran bit=iif(@@trancount=0,1,0);
begin try
if @OwnTran=1 begin tran;
if isjson(@EntriesJson)<>1 throw 50023,'Ledger entries must be a valid JSON array.',1;
declare @Lines table(LineId int identity(1,1) primary key,WalletId int null,Direction nvarchar(6) null,Bucket nvarchar(10) null,Amount decimal(12,2) null);
insert into @Lines(WalletId,Direction,Bucket,Amount)
select coalesce(j.WalletId,w.WalletId),j.Direction,coalesce(j.Bucket,N'available'),j.Amount
from openjson(@EntriesJson) with(WalletId int,WalletKind nvarchar(18),Direction nvarchar(6),Bucket nvarchar(10),Amount decimal(12,2)) j
left join dbo.Wallet w on j.WalletId is null and w.WalletKind=j.WalletKind and w.WalletKind<>N'member';
if (select count(*) from @Lines)<2 throw 50023,'A ledger transaction needs at least two entries.',1;
if exists(select 1 from @Lines l left join dbo.Wallet w on w.WalletId=l.WalletId where w.WalletId is null) throw 50025,'Ledger wallet not found.',1;
if exists(select 1 from @Lines where Direction is null or Direction not in(N'debit',N'credit') or Bucket not in(N'available',N'pending') or Amount is null or Amount<=0) throw 50023,'Ledger entries need a debit or credit direction, a valid bucket and a positive amount.',1;
declare @DebitSum decimal(14,2),@CreditSum decimal(14,2);
select @DebitSum=coalesce(sum(case when Direction=N'debit' then Amount end),0),@CreditSum=coalesce(sum(case when Direction=N'credit' then Amount end),0) from @Lines;
if @DebitSum=0 or @DebitSum<>@CreditSum
begin
declare @Msg nvarchar(200)=concat(N'Ledger transaction is unbalanced: debits ',@DebitSum,N' vs credits ',@CreditSum,N'.');
throw 50024,@Msg,1;
end
insert into dbo.LedgerTxn(TxnType,EngagementId,MilestoneNo,PayoutId,Description) values(@TxnType,@EngagementId,@MilestoneNo,@PayoutId,@Description);
set @TxnId=scope_identity();
insert into dbo.LedgerEntry(TxnId,WalletId,Direction,Bucket,Amount) select @TxnId,WalletId,Direction,Bucket,Amount from @Lines order by LineId;
update w set AvailableBalance=w.AvailableBalance+d.AvailDelta,PendingBalance=w.PendingBalance+d.PendDelta,UpdatedAt=sysutcdatetime()
from dbo.Wallet w
join(select l.WalletId,sum(case when l.Bucket=N'available' then x.Signed else 0 end) as AvailDelta,sum(case when l.Bucket=N'pending' then x.Signed else 0 end) as PendDelta
from @Lines l
join dbo.Wallet k on k.WalletId=l.WalletId
cross apply(select case when (l.Direction=N'credit' and k.WalletKind<>N'gateway_clearing') or (l.Direction=N'debit' and k.WalletKind=N'gateway_clearing') then l.Amount else -l.Amount end as Signed) x
group by l.WalletId) d on d.WalletId=w.WalletId;
if @TxnType in(N'escrow_funding',N'refund') and @EngagementId is not null
begin
declare @SpendDelta decimal(14,2);
select @SpendDelta=coalesce(sum(case when l.Direction=N'debit' then l.Amount else -l.Amount end),0) from @Lines l join dbo.Wallet k on k.WalletId=l.WalletId where k.WalletKind=N'gateway_clearing';
update c set TotalSpent=iif(c.TotalSpent+@SpendDelta<0,0,c.TotalSpent+@SpendDelta) from dbo.Client c join dbo.Engagement e on e.ClientId=c.ClientId where e.EngagementId=@EngagementId;
end
if @OwnTran=1 commit;
if @@nestlevel=1 select lt.TxnId,lt.TxnType,lt.EngagementId,lt.MilestoneNo,lt.PayoutId,lt.Description,lt.PostedAt,le.EntryId,le.WalletId,le.Direction,le.Bucket,le.Amount from dbo.LedgerTxn lt join dbo.LedgerEntry le on le.TxnId=lt.TxnId where lt.TxnId=@TxnId order by le.EntryId;
end try
begin catch
if @OwnTran=1 and @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspEvaluateMeritRank
@PouncerId int
as
begin
set nocount on;
set xact_abort on;
declare @OwnTran bit=iif(@@trancount=0,1,0);
begin try
if @OwnTran=1 begin tran;
if not exists(select 1 from dbo.Pouncer with(updlock,holdlock) where PouncerId=@PouncerId) throw 50010,'Pouncer not found.',1;
declare @CompletedTally int=(select count(*) from dbo.Engagement where PouncerId=@PouncerId and Status=N'completed');
declare @Rating decimal(3,2)=dbo.FnBayesianRating(@PouncerId);
declare @OnTime decimal(4,3)=dbo.FnOnTimeRate(@PouncerId);
declare @Earnings decimal(12,2)=coalesce((select sum(le.Amount) from dbo.LedgerEntry le join dbo.LedgerTxn lt on lt.TxnId=le.TxnId join dbo.Wallet w on w.WalletId=le.WalletId where w.OwnerUserId=@PouncerId and lt.TxnType=N'milestone_release' and le.Direction=N'credit'),0);
declare @TargetRankId tinyint=dbo.FnMeritRankFor(@CompletedTally,@Rating,@Earnings,@OnTime);
declare @WindowDays int=(select cast(ConfigValue as int) from dbo.PlatformConfig where ConfigKey=N'StrikeWindowDays');
if exists(select 1 from dbo.AccountSanction where UserId=@PouncerId and StartsAt>=dateadd(day,-coalesce(@WindowDays,180),sysutcdatetime()))
select @TargetRankId=iif(t.RankOrder>c.RankOrder,c.RankId,t.RankId) from dbo.Pouncer p join dbo.MeritRank c on c.RankId=p.RankId join dbo.MeritRank t on t.RankId=@TargetRankId where p.PouncerId=@PouncerId;
update dbo.Pouncer set RankId=@TargetRankId,CompletedCount=@CompletedTally,TotalEarnings=@Earnings,OnTimeRate=@OnTime where PouncerId=@PouncerId;
if @OwnTran=1 commit;
end try
begin catch
if @OwnTran=1 and @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspTryActivateEngagement
@EngagementId int,
@Activated bit=0 output
as
begin
set nocount on;
set xact_abort on;
declare @OwnTran bit=iif(@@trancount=0,1,0);
begin try
if @OwnTran=1 begin tran;
set @Activated=0;
if exists(select 1 from dbo.Engagement with(updlock,holdlock) where EngagementId=@EngagementId and Status=N'pending_requirements')
and exists(select 1 from dbo.Payment where EngagementId=@EngagementId and Status=N'escrowed')
and not exists(select 1 from dbo.EngagementAgreement where EngagementId=@EngagementId and AgreementType=N'nda' and (SignedByClientAt is null or SignedByPouncerAt is null))
and not exists(select 1 from dbo.ProjectAssignment pa join dbo.Proposal pr on pr.ProposalId=pa.ProposalId join dbo.Project p on p.ProjectId=pr.ProjectId where pa.EngagementId=@EngagementId and p.NdaRequired=1 and not exists(select 1 from dbo.EngagementAgreement ea where ea.EngagementId=@EngagementId and ea.AgreementType=N'nda'))
and exists(select 1 from dbo.Engagement e where e.EngagementId=@EngagementId and e.AgreedLabor=(select coalesce(sum(m.Amount),0) from dbo.Milestone m where m.EngagementId=e.EngagementId) and e.ComputeAmount=(select coalesce(sum(m.ComputeShare),0) from dbo.Milestone m where m.EngagementId=e.EngagementId))
begin
update dbo.Engagement set Status=N'active',StartedAt=sysutcdatetime() where EngagementId=@EngagementId;
set @Activated=1;
end
if @OwnTran=1 commit;
end try
begin catch
if @OwnTran=1 and @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspRegisterUser
@Email nvarchar(254),
@PasswordHash nvarchar(255),
@DisplayName nvarchar(80),
@CountryCode char(2)='US',
@AnalyticsConsent bit=0,
@MarketingConsent bit=0,
@PolicyVersion nvarchar(10)=N'v3'
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if exists(select 1 from dbo.AppUser with(updlock,holdlock) where Email=@Email) throw 50001,'Email is already registered.',1;
declare @NewUserId int;
declare @Now datetime2(0)=sysutcdatetime();
insert into dbo.AppUser(Email,PasswordHash,DisplayName,CountryCode,AccountKind) values(@Email,@PasswordHash,@DisplayName,upper(@CountryCode),N'member');
set @NewUserId=scope_identity();
insert into dbo.UserConsent(UserId,ConsentType,IsGranted,GrantedAt,PolicyVersion)
values(@NewUserId,N'terms',1,@Now,@PolicyVersion),(@NewUserId,N'privacy',1,@Now,@PolicyVersion),(@NewUserId,N'analytics',@AnalyticsConsent,@Now,@PolicyVersion),(@NewUserId,N'marketing',@MarketingConsent,@Now,@PolicyVersion);
commit;
select UserId,Email,DisplayName,CountryCode,AccountKind,Status,CreatedAt from dbo.AppUser where UserId=@NewUserId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspActivatePouncer
@UserId int,
@AdminId int,
@Headline nvarchar(120),
@Bio nvarchar(1500)=null,
@ComputeTier nvarchar(15)=N'none',
@GithubUrl nvarchar(200)=null,
@HuggingfaceUrl nvarchar(200)=null
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.AdminStaff where AdminId=@AdminId) throw 50003,'Only admin staff can verify a Pouncer.',1;
if not exists(select 1 from dbo.AppUser where UserId=@UserId and AccountKind=N'member' and IsDeleted=0 and Status=N'active') throw 50002,'Active member account not found.',1;
declare @StarterRankId tinyint=(select top 1 RankId from dbo.MeritRank order by RankOrder);
if exists(select 1 from dbo.Pouncer with(updlock,holdlock) where PouncerId=@UserId)
update dbo.Pouncer set Headline=@Headline,Bio=@Bio,ComputeTier=@ComputeTier,GithubUrl=@GithubUrl,HuggingfaceUrl=@HuggingfaceUrl,VerifiedAt=coalesce(VerifiedAt,sysutcdatetime()),VerifiedByAdminId=coalesce(VerifiedByAdminId,@AdminId) where PouncerId=@UserId;
else
insert into dbo.Pouncer(PouncerId,Headline,Bio,GithubUrl,HuggingfaceUrl,ComputeTier,RankId,VerifiedAt,VerifiedByAdminId) values(@UserId,@Headline,@Bio,@GithubUrl,@HuggingfaceUrl,@ComputeTier,@StarterRankId,sysutcdatetime(),@AdminId);
if not exists(select 1 from dbo.Wallet where OwnerUserId=@UserId) insert into dbo.Wallet(WalletKind,OwnerUserId) values(N'member',@UserId);
commit;
select * from dbo.VwPouncerSummary where PouncerId=@UserId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspPublishProject
@ClientId int,
@OrganizationId int=null,
@CategoryId int,
@Title nvarchar(150),
@Description nvarchar(3000),
@DataSensitivity nvarchar(16)=N'public',
@NdaRequired bit=0,
@BudgetLabor decimal(12,2),
@CloudComputeBudget decimal(12,2)=0,
@PositionsNeeded tinyint=1,
@DeadlineDate date,
@AiSpecRef char(24)=null,
@RequirementsJson nvarchar(max),
@SkillsJson nvarchar(max)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.AppUser where UserId=@ClientId and AccountKind=N'member' and IsDeleted=0 and Status=N'active') throw 50002,'Active member account not found.',1;
if not exists(select 1 from dbo.AiCategory where CategoryId=@CategoryId and IsActive=1) throw 50005,'Category not found or inactive.',1;
if @DeadlineDate<cast(sysutcdatetime() as date) throw 50007,'Hunt deadline cannot be in the past.',1;
if isjson(@RequirementsJson)<>1 or isjson(@SkillsJson)<>1 throw 50007,'Requirements and skills must be valid JSON arrays.',1;
if @OrganizationId is not null and not exists(select 1 from dbo.OrgMember where OrganizationId=@OrganizationId and ClientId=@ClientId and OrgRole in(N'owner',N'buyer')) throw 50006,'Client cannot post Hunts for this organization.',1;
if not exists(select 1 from dbo.Client where ClientId=@ClientId) insert into dbo.Client(ClientId) values(@ClientId);
declare @NewProjectId int;
insert into dbo.Project(ClientId,OrganizationId,CategoryId,Title,Description,Status,DataSensitivity,NdaRequired,BudgetLabor,CloudComputeBudget,PositionsNeeded,DeadlineDate,AiSpecRef)
values(@ClientId,@OrganizationId,@CategoryId,@Title,@Description,N'draft',@DataSensitivity,iif(@DataSensitivity in(N'confidential_nda',N'regulated'),1,@NdaRequired),@BudgetLabor,@CloudComputeBudget,@PositionsNeeded,@DeadlineDate,@AiSpecRef);
set @NewProjectId=scope_identity();
insert into dbo.ProjectRequirement(ProjectId,ReqNo,RequirementText,IsMandatory,AcceptanceMetric)
select @NewProjectId,row_number() over(order by cast(r.[key] as int)),j.RequirementText,coalesce(j.IsMandatory,1),j.AcceptanceMetric
from openjson(@RequirementsJson) r
cross apply openjson(r.value) with(RequirementText nvarchar(500),IsMandatory bit,AcceptanceMetric nvarchar(120)) j
where j.RequirementText is not null;
if @@rowcount=0 throw 50007,'A Hunt needs at least one requirement before it opens.',1;
insert into dbo.ProjectSkill(ProjectId,SkillId,Importance)
select @NewProjectId,j.SkillId,max(coalesce(j.Importance,N'required'))
from openjson(@SkillsJson) with(SkillId int,Importance nvarchar(10)) j
join dbo.AiSkill s on s.SkillId=j.SkillId and s.IsActive=1
group by j.SkillId;
if @@rowcount=0 throw 50007,'A Hunt needs at least one active skill before it opens.',1;
update dbo.Project set Status=N'open',PostedAt=sysutcdatetime() where ProjectId=@NewProjectId;
commit;
select * from dbo.VwClientProjectTracker where ProjectId=@NewProjectId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspSubmitProposal
@ProjectId int,
@PouncerId int,
@CoverLetter nvarchar(2000),
@ProposedLabor decimal(12,2),
@EstimatedComputeCost decimal(12,2)=0,
@DeliveryDays int
as
begin
set nocount on;
set xact_abort on;
begin try
declare @HuntClientId int;
select @HuntClientId=ClientId from dbo.Project where ProjectId=@ProjectId and Status=N'open';
if @HuntClientId is null throw 50008,'Hunt is not open for proposals.',1;
if @HuntClientId=@PouncerId throw 50009,'Pouncers cannot bid on their own Hunt.',1;
if not exists(select 1 from dbo.Pouncer p join dbo.AppUser au on au.UserId=p.PouncerId where p.PouncerId=@PouncerId and p.VerifiedAt is not null and au.Status=N'active') throw 50010,'Only verified, active Pouncers can submit proposals.',1;
if exists(select 1 from dbo.Proposal where ProjectId=@ProjectId and PouncerId=@PouncerId) throw 50011,'A proposal for this Hunt already exists.',1;
declare @NewProposalId int;
insert into dbo.Proposal(ProjectId,PouncerId,CoverLetter,ProposedLabor,EstimatedComputeCost,DeliveryDays) values(@ProjectId,@PouncerId,@CoverLetter,@ProposedLabor,@EstimatedComputeCost,@DeliveryDays);
set @NewProposalId=scope_identity();
select * from dbo.Proposal where ProposalId=@NewProposalId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspAcceptProposal
@ProposalId int,
@ClientId int
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @ProjectId int,@PouncerId int,@Labor decimal(12,2),@Compute decimal(12,2),@DeliveryDays int,@NdaRequired bit,@PositionsNeeded tinyint,@AcceptedTally int;
select @ProjectId=ProjectId from dbo.Proposal where ProposalId=@ProposalId;
select @PositionsNeeded=PositionsNeeded,@NdaRequired=NdaRequired from dbo.Project with(updlock,holdlock) where ProjectId=@ProjectId and ClientId=@ClientId and Status=N'open';
if @PositionsNeeded is null throw 50011,'Proposal not found, unauthorized, or Hunt not open.',1;
select @PouncerId=PouncerId,@Labor=ProposedLabor,@Compute=EstimatedComputeCost,@DeliveryDays=DeliveryDays from dbo.Proposal with(updlock,holdlock) where ProposalId=@ProposalId and Status in(N'submitted',N'shortlisted');
if @PouncerId is null throw 50011,'Proposal is no longer open for acceptance.',1;
select @AcceptedTally=count(*) from dbo.Proposal with(updlock,holdlock) where ProjectId=@ProjectId and Status=N'accepted';
if @AcceptedTally>=@PositionsNeeded throw 50012,'All Hunt positions are already filled.',1;
declare @ClientFeeRate decimal(4,3)=(select cast(ConfigValue as decimal(4,3)) from dbo.PlatformConfig where ConfigKey=N'ClientFeeRate');
declare @CommissionRate decimal(4,3)=(select mr.CommissionRate from dbo.Pouncer p join dbo.MeritRank mr on mr.RankId=p.RankId where p.PouncerId=@PouncerId);
if @ClientFeeRate is null or @CommissionRate is null throw 50017,'Fee configuration is missing.',1;
declare @Now datetime2(0)=sysutcdatetime();
declare @DueAt datetime2(0)=dateadd(day,@DeliveryDays,@Now);
declare @NewEngagementId int;
insert into dbo.Engagement(Source,ClientId,PouncerId,Status,AgreedLabor,ComputeAmount,DueAt) values(N'project',@ClientId,@PouncerId,N'pending_requirements',@Labor,@Compute,@DueAt);
set @NewEngagementId=scope_identity();
insert into dbo.ProjectAssignment(EngagementId,ProposalId) values(@NewEngagementId,@ProposalId);
insert into dbo.Milestone(EngagementId,MilestoneNo,Title,Amount,ComputeShare,DueDate) values(@NewEngagementId,1,N'Full Hunt Deliverable',@Labor,@Compute,cast(@DueAt as date));
if @NdaRequired=1 insert into dbo.EngagementAgreement(EngagementId,AgreementType) values(@NewEngagementId,N'nda');
update dbo.Proposal set Status=N'accepted',DecidedAt=@Now where ProposalId=@ProposalId;
if @AcceptedTally+1>=@PositionsNeeded
begin
update dbo.Proposal set Status=N'rejected',DecidedAt=@Now where ProjectId=@ProjectId and Status in(N'submitted',N'shortlisted');
update dbo.Project set Status=N'in_progress' where ProjectId=@ProjectId;
end
commit;
select e.*,fs.ClientFee,fs.EscrowTotal,fs.Commission,fs.PouncerNet,fs.PlatformRevenue from dbo.Engagement e cross apply dbo.FnCalcFeeSplit(e.AgreedLabor,e.ComputeAmount,@ClientFeeRate,@CommissionRate) fs where e.EngagementId=@NewEngagementId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspOrderClaw
@ClawId int,
@Tier nvarchar(10),
@ClientId int,
@IntakeNotes nvarchar(1000)=null
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @PouncerId int,@Price decimal(12,2),@Compute decimal(12,2),@DeliveryDays int,@PackageName nvarchar(80);
select @PouncerId=c.PouncerId,@Price=cp.Price,@Compute=cp.IncludedComputeAllowance,@DeliveryDays=cp.DeliveryDays,@PackageName=cp.PackageName
from dbo.ClawPackage cp
join dbo.Claw c on c.ClawId=cp.ClawId
join dbo.AppUser au on au.UserId=c.PouncerId
where cp.ClawId=@ClawId and cp.Tier=@Tier and c.Status=N'active' and au.Status=N'active';
if @PouncerId is null throw 50013,'Claw package is unavailable.',1;
if @PouncerId=@ClientId throw 50009,'Clients cannot order their own Claw.',1;
if not exists(select 1 from dbo.AppUser where UserId=@ClientId and AccountKind=N'member' and IsDeleted=0 and Status=N'active') throw 50002,'Active member account not found.',1;
if not exists(select 1 from dbo.Client where ClientId=@ClientId) insert into dbo.Client(ClientId) values(@ClientId);
declare @ClientFeeRate decimal(4,3)=(select cast(ConfigValue as decimal(4,3)) from dbo.PlatformConfig where ConfigKey=N'ClientFeeRate');
declare @CommissionRate decimal(4,3)=(select mr.CommissionRate from dbo.Pouncer p join dbo.MeritRank mr on mr.RankId=p.RankId where p.PouncerId=@PouncerId);
if @ClientFeeRate is null or @CommissionRate is null throw 50017,'Fee configuration is missing.',1;
declare @DueAt datetime2(0)=dateadd(day,@DeliveryDays,sysutcdatetime());
declare @NewEngagementId int;
insert into dbo.Engagement(Source,ClientId,PouncerId,Status,AgreedLabor,ComputeAmount,DueAt) values(N'claw',@ClientId,@PouncerId,N'pending_requirements',@Price,@Compute,@DueAt);
set @NewEngagementId=scope_identity();
insert into dbo.ClawOrder(EngagementId,ClawId,Tier,IntakeNotes,PriceSnapshot) values(@NewEngagementId,@ClawId,@Tier,@IntakeNotes,@Price);
insert into dbo.Milestone(EngagementId,MilestoneNo,Title,Amount,ComputeShare,DueDate) values(@NewEngagementId,1,@PackageName,@Price,@Compute,cast(@DueAt as date));
commit;
select e.*,fs.ClientFee,fs.EscrowTotal,fs.Commission,fs.PouncerNet,fs.PlatformRevenue from dbo.Engagement e cross apply dbo.FnCalcFeeSplit(e.AgreedLabor,e.ComputeAmount,@ClientFeeRate,@CommissionRate) fs where e.EngagementId=@NewEngagementId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspFundEscrow
@EngagementId int,
@ClientId int,
@IdempotencyKey nvarchar(64),
@GatewayRef nvarchar(80)=null
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @ExistingEngagementId int;
select @ExistingEngagementId=EngagementId from dbo.Payment with(updlock,holdlock) where IdempotencyKey=@IdempotencyKey;
if @ExistingEngagementId is not null
begin
if @ExistingEngagementId<>@EngagementId throw 50016,'Idempotency key belongs to another Engagement.',1;
commit;
select * from dbo.VwPaymentEscrowSummary where EngagementId=@EngagementId;
return;
end
declare @Status nvarchar(22),@PouncerId int,@Labor decimal(12,2),@Compute decimal(12,2);
select @Status=Status,@PouncerId=PouncerId,@Labor=AgreedLabor,@Compute=ComputeAmount from dbo.Engagement with(updlock,holdlock) where EngagementId=@EngagementId and ClientId=@ClientId;
if @Status is null throw 50014,'Engagement not found or unauthorized.',1;
if @Status<>N'pending_requirements' throw 50015,'Engagement is not awaiting escrow funding.',1;
if exists(select 1 from dbo.Payment with(updlock,holdlock) where EngagementId=@EngagementId and Status<>N'failed') throw 50016,'Escrow is already funded for this Engagement.',1;
declare @ClientFeeRate decimal(4,3)=(select cast(ConfigValue as decimal(4,3)) from dbo.PlatformConfig where ConfigKey=N'ClientFeeRate');
declare @CommissionRate decimal(4,3)=(select mr.CommissionRate from dbo.Pouncer p join dbo.MeritRank mr on mr.RankId=p.RankId where p.PouncerId=@PouncerId);
if @ClientFeeRate is null or @CommissionRate is null throw 50017,'Fee configuration is missing.',1;
declare @ClientFee decimal(12,2),@EscrowTotal decimal(12,2);
select @ClientFee=ClientFee,@EscrowTotal=EscrowTotal from dbo.FnCalcFeeSplit(@Labor,@Compute,@ClientFeeRate,@CommissionRate);
declare @PaymentId int;
insert into dbo.Payment(EngagementId,Status,ClientFeeRate,CommissionRate,GatewayRef,IdempotencyKey) values(@EngagementId,N'initiated',@ClientFeeRate,@CommissionRate,@GatewayRef,@IdempotencyKey);
set @PaymentId=scope_identity();
declare @Entries nvarchar(max)=(select v.WalletKind,v.Direction,v.Amount from(values(N'gateway_clearing',N'debit',@EscrowTotal),(N'escrow',N'credit',@Labor+@Compute),(N'platform_revenue',N'credit',@ClientFee)) v(WalletKind,Direction,Amount) where v.Amount>0 for json path);
exec dbo.UspPostLedgerTxn @TxnType=N'escrow_funding',@EngagementId=@EngagementId,@Description=N'Client funds held in escrow',@EntriesJson=@Entries;
update dbo.Payment set Status=N'escrowed',EscrowedAt=sysutcdatetime() where PaymentId=@PaymentId;
update dbo.Client set PaymentVerified=1 where ClientId=@ClientId and PaymentVerified=0;
exec dbo.UspTryActivateEngagement @EngagementId=@EngagementId;
commit;
select * from dbo.VwPaymentEscrowSummary where EngagementId=@EngagementId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspSignAgreement
@EngagementId int,
@UserId int,
@AgreementType nvarchar(14)=N'nda'
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @ClientId int,@PouncerId int;
select @ClientId=ClientId,@PouncerId=PouncerId from dbo.Engagement with(updlock,holdlock) where EngagementId=@EngagementId and Status in(N'pending_requirements',N'active');
if @ClientId is null or @UserId not in(@ClientId,@PouncerId) throw 50014,'Engagement not found or unauthorized.',1;
update dbo.EngagementAgreement
set SignedByClientAt=iif(@UserId=@ClientId,coalesce(SignedByClientAt,sysutcdatetime()),SignedByClientAt),SignedByPouncerAt=iif(@UserId=@PouncerId,coalesce(SignedByPouncerAt,sysutcdatetime()),SignedByPouncerAt)
where EngagementId=@EngagementId and AgreementType=@AgreementType;
if @@rowcount=0 throw 50018,'Agreement not found for this Engagement.',1;
exec dbo.UspTryActivateEngagement @EngagementId=@EngagementId;
commit;
select * from dbo.EngagementAgreement where EngagementId=@EngagementId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspSubmitDelivery
@EngagementId int,
@MilestoneNo int,
@PouncerId int,
@Notes nvarchar(1500)=null,
@FileIdsJson nvarchar(max)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.Engagement with(updlock,holdlock) where EngagementId=@EngagementId and PouncerId=@PouncerId and Status=N'active') throw 50014,'Active Engagement not found for Pouncer.',1;
if not exists(select 1 from dbo.Milestone with(updlock,holdlock) where EngagementId=@EngagementId and MilestoneNo=@MilestoneNo and Status=N'pending') throw 50019,'Milestone is not open for delivery.',1;
if isjson(@FileIdsJson)<>1 throw 50020,'Delivery files must be a JSON array of FileIds.',1;
declare @Files table(FileId int primary key);
insert into @Files(FileId) select distinct cast(value as int) from openjson(@FileIdsJson);
if not exists(select 1 from @Files) throw 50020,'A delivery needs at least one file.',1;
if exists(select 1 from @Files f left join dbo.FileAsset fa on fa.FileId=f.FileId and fa.OwnerUserId=@PouncerId and fa.ScanStatus=N'clean' where fa.FileId is null) throw 50020,'Only clean files owned by the Pouncer can be delivered.',1;
declare @NewDeliveryId int;
insert into dbo.Delivery(EngagementId,MilestoneNo,Notes) values(@EngagementId,@MilestoneNo,@Notes);
set @NewDeliveryId=scope_identity();
insert into dbo.DeliveryFile(DeliveryId,FileId) select @NewDeliveryId,FileId from @Files;
update dbo.Milestone set Status=N'submitted' where EngagementId=@EngagementId and MilestoneNo=@MilestoneNo;
commit;
select * from dbo.Delivery where DeliveryId=@NewDeliveryId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspReleaseMilestone
@EngagementId int,
@MilestoneNo int,
@ClientId int=null,
@AcceptedBy nvarchar(10)=N'client'
as
begin
set nocount on;
set xact_abort on;
declare @OwnTran bit=iif(@@trancount=0,1,0);
begin try
if @OwnTran=1 begin tran;
if @AcceptedBy not in(N'client',N'system') throw 50021,'Release must be accepted by client or system.',1;
declare @PouncerId int,@Labor decimal(12,2),@Compute decimal(12,2),@PaymentId int,@ClientFeeRate decimal(4,3),@CommissionRate decimal(4,3);
select @PouncerId=PouncerId,@Labor=AgreedLabor,@Compute=ComputeAmount from dbo.Engagement with(updlock,holdlock) where EngagementId=@EngagementId and Status=N'active' and (@AcceptedBy=N'system' or ClientId=@ClientId);
if @PouncerId is null throw 50014,'Active Engagement not found or unauthorized.',1;
if exists(select 1 from dbo.Dispute where EngagementId=@EngagementId and Status<>N'resolved') throw 50022,'An open dispute blocks this release.',1;
select @PaymentId=PaymentId,@ClientFeeRate=ClientFeeRate,@CommissionRate=CommissionRate from dbo.Payment with(updlock,holdlock) where EngagementId=@EngagementId and Status in(N'escrowed',N'partially_released');
if @PaymentId is null throw 50015,'Escrow is not funded for this Engagement.',1;
declare @Amount decimal(12,2),@ComputeShare decimal(12,2);
select @Amount=Amount,@ComputeShare=ComputeShare from dbo.Milestone with(updlock,holdlock) where EngagementId=@EngagementId and MilestoneNo=@MilestoneNo and Status=N'submitted';
if @Amount is null throw 50021,'Submitted milestone not found.',1;
if exists(select 1 from dbo.Delivery d join dbo.DeliveryFile df on df.DeliveryId=d.DeliveryId join dbo.FileAsset fa on fa.FileId=df.FileId where d.EngagementId=@EngagementId and d.MilestoneNo=@MilestoneNo and d.Status=N'submitted' and fa.ScanStatus<>N'clean') throw 50037,'A delivery with a file that is not clean cannot be accepted.',1;
declare @PouncerWalletId int=(select WalletId from dbo.Wallet where OwnerUserId=@PouncerId and WalletKind=N'member');
if @PouncerWalletId is null throw 50033,'Pouncer wallet not found.',1;
declare @IsLast bit=iif(exists(select 1 from dbo.Milestone where EngagementId=@EngagementId and MilestoneNo<>@MilestoneNo and Status<>N'approved'),0,1);
declare @Commission decimal(12,2);
if @IsLast=1
select @Commission=fs.Commission-coalesce((select sum(le.Amount) from dbo.LedgerEntry le join dbo.LedgerTxn lt on lt.TxnId=le.TxnId join dbo.Wallet w on w.WalletId=le.WalletId where lt.EngagementId=@EngagementId and lt.TxnType=N'milestone_release' and w.WalletKind=N'platform_revenue' and le.Direction=N'credit'),0) from dbo.FnCalcFeeSplit(@Labor,@Compute,@ClientFeeRate,@CommissionRate) fs;
else
select @Commission=Commission from dbo.FnCalcFeeSplit(@Amount,@ComputeShare,@ClientFeeRate,@CommissionRate);
if @Commission<0 set @Commission=0;
if @Commission>@Amount set @Commission=@Amount;
declare @Entries nvarchar(max)=(select v.WalletId,v.WalletKind,v.Direction,v.Bucket,v.Amount from(values(null,N'escrow',N'debit',N'available',@Amount+@ComputeShare),(@PouncerWalletId,null,N'credit',N'pending',@Amount-@Commission+@ComputeShare),(null,N'platform_revenue',N'credit',N'available',@Commission)) v(WalletId,WalletKind,Direction,Bucket,Amount) where v.Amount>0 for json path);
exec dbo.UspPostLedgerTxn @TxnType=N'milestone_release',@EngagementId=@EngagementId,@MilestoneNo=@MilestoneNo,@Description=N'Milestone approved and released from escrow',@EntriesJson=@Entries;
declare @Now datetime2(0)=sysutcdatetime();
update dbo.Milestone set Status=N'approved',ApprovedAt=@Now where EngagementId=@EngagementId and MilestoneNo=@MilestoneNo;
update dbo.Delivery set Status=N'accepted',AcceptedBy=@AcceptedBy,RespondedAt=@Now where EngagementId=@EngagementId and MilestoneNo=@MilestoneNo and Status=N'submitted';
if @IsLast=1
begin
update dbo.Payment set Status=N'released',ClosedAt=@Now where PaymentId=@PaymentId;
update dbo.Engagement set Status=N'completed',CompletedAt=@Now where EngagementId=@EngagementId;
update p set Status=N'completed'
from dbo.Project p
join dbo.Proposal pr on pr.ProjectId=p.ProjectId
join dbo.ProjectAssignment pa on pa.ProposalId=pr.ProposalId
where pa.EngagementId=@EngagementId and p.Status=N'in_progress'
and not exists(select 1 from dbo.Proposal x join dbo.ProjectAssignment y on y.ProposalId=x.ProposalId join dbo.Engagement z on z.EngagementId=y.EngagementId where x.ProjectId=p.ProjectId and z.Status not in(N'completed',N'cancelled'));
exec dbo.UspEvaluateMeritRank @PouncerId=@PouncerId;
end
else update dbo.Payment set Status=N'partially_released' where PaymentId=@PaymentId and Status=N'escrowed';
if @OwnTran=1 commit;
if @@nestlevel=1 select * from dbo.VwPaymentEscrowSummary where EngagementId=@EngagementId;
end try
begin catch
if @OwnTran=1 and @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspOpenDispute
@EngagementId int,
@OpenedByUserId int,
@Reason nvarchar(1000)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @Status nvarchar(22);
select @Status=Status from dbo.Engagement with(updlock,holdlock) where EngagementId=@EngagementId and @OpenedByUserId in(ClientId,PouncerId);
if @Status is null throw 50014,'Only Engagement parties may open a dispute.',1;
if @Status<>N'active' throw 50026,'Only active Engagements can be disputed.',1;
if exists(select 1 from dbo.Dispute with(updlock,holdlock) where EngagementId=@EngagementId and Status<>N'resolved') throw 50026,'An unresolved dispute already exists for this Engagement.',1;
declare @NewDisputeId int;
insert into dbo.Dispute(EngagementId,OpenedByUserId,Reason) values(@EngagementId,@OpenedByUserId,@Reason);
set @NewDisputeId=scope_identity();
update dbo.Engagement set Status=N'disputed' where EngagementId=@EngagementId;
update dbo.Payment set Status=N'frozen_under_dispute' where EngagementId=@EngagementId and Status in(N'escrowed',N'partially_released');
commit;
select * from dbo.Dispute where DisputeId=@NewDisputeId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspResolveDispute
@DisputeId int,
@AdminId int,
@Resolution nvarchar(18),
@ResolutionNote nvarchar(1000),
@RefundAmount decimal(12,2)=null
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.AdminStaff where AdminId=@AdminId and ModerationScope in(N'all',N'trust_safety')) throw 50003,'Unauthorized dispute resolution.',1;
if @Resolution is null or @Resolution not in(N'full_refund',N'release_to_pouncer',N'split') throw 50028,'Resolution must be full_refund, release_to_pouncer or split.',1;
declare @EngagementId int,@PouncerId int,@Labor decimal(12,2),@Compute decimal(12,2);
select @EngagementId=EngagementId from dbo.Dispute with(updlock,holdlock) where DisputeId=@DisputeId and Status in(N'open',N'under_review');
if @EngagementId is null throw 50027,'Open dispute not found.',1;
select @PouncerId=PouncerId,@Labor=AgreedLabor,@Compute=ComputeAmount from dbo.Engagement with(updlock,holdlock) where EngagementId=@EngagementId and Status=N'disputed';
if @PouncerId is null throw 50027,'Disputed Engagement not found.',1;
declare @PaymentId int,@ClientFeeRate decimal(4,3),@CommissionRate decimal(4,3);
select @PaymentId=PaymentId,@ClientFeeRate=ClientFeeRate,@CommissionRate=CommissionRate from dbo.Payment with(updlock,holdlock) where EngagementId=@EngagementId and Status=N'frozen_under_dispute';
if @PaymentId is null throw 50027,'Frozen escrow payment not found.',1;
declare @Held decimal(12,2)=dbo.FnEscrowBalance(@EngagementId);
declare @ClientFee decimal(12,2),@TotalCommission decimal(12,2);
select @ClientFee=ClientFee,@TotalCommission=Commission from dbo.FnCalcFeeSplit(@Labor,@Compute,@ClientFeeRate,@CommissionRate);
declare @PriorCommission decimal(12,2)=coalesce((select sum(le.Amount) from dbo.LedgerEntry le join dbo.LedgerTxn lt on lt.TxnId=le.TxnId join dbo.Wallet w on w.WalletId=le.WalletId where lt.EngagementId=@EngagementId and lt.TxnType=N'milestone_release' and w.WalletKind=N'platform_revenue' and le.Direction=N'credit'),0);
declare @CommissionLeft decimal(12,2)=iif(@TotalCommission-@PriorCommission<0,0,@TotalCommission-@PriorCommission);
if @Resolution=N'split' and (@RefundAmount is null or @RefundAmount<0 or @RefundAmount>@Held) throw 50028,'Split refund must be between zero and the escrow still held.',1;
declare @Refund decimal(12,2)=case @Resolution when N'full_refund' then @Held when N'release_to_pouncer' then 0 else @RefundAmount end;
declare @FeeRefund decimal(12,2)=iif(@Resolution=N'full_refund',@ClientFee,0);
declare @Release decimal(12,2)=@Held-@Refund;
declare @ReleaseCommission decimal(12,2)=case when @Release<=0 then 0 when @Refund=0 then @CommissionLeft else round(@CommissionLeft*@Release/@Held,2) end;
if @ReleaseCommission>@Release set @ReleaseCommission=@Release;
declare @Entries nvarchar(max);
if @Refund+@FeeRefund>0
begin
set @Entries=(select v.WalletKind,v.Direction,v.Amount from(values(N'escrow',N'debit',@Refund),(N'platform_revenue',N'debit',@FeeRefund),(N'gateway_clearing',N'credit',@Refund+@FeeRefund)) v(WalletKind,Direction,Amount) where v.Amount>0 for json path);
exec dbo.UspPostLedgerTxn @TxnType=N'refund',@EngagementId=@EngagementId,@Description=N'Dispute settlement refunded to Client',@EntriesJson=@Entries;
end
if @Release>0
begin
declare @PouncerWalletId int=(select WalletId from dbo.Wallet where OwnerUserId=@PouncerId and WalletKind=N'member');
if @PouncerWalletId is null throw 50033,'Pouncer wallet not found.',1;
set @Entries=(select v.WalletId,v.WalletKind,v.Direction,v.Bucket,v.Amount from(values(null,N'escrow',N'debit',N'available',@Release),(@PouncerWalletId,null,N'credit',N'pending',@Release-@ReleaseCommission),(null,N'platform_revenue',N'credit',N'available',@ReleaseCommission)) v(WalletId,WalletKind,Direction,Bucket,Amount) where v.Amount>0 for json path);
exec dbo.UspPostLedgerTxn @TxnType=N'milestone_release',@EngagementId=@EngagementId,@Description=N'Dispute settlement released to Pouncer',@EntriesJson=@Entries;
end
declare @Now datetime2(0)=sysutcdatetime();
if @Resolution=N'release_to_pouncer'
begin
update dbo.Milestone set Status=N'approved',ApprovedAt=@Now where EngagementId=@EngagementId and Status<>N'approved';
update dbo.Delivery set Status=N'accepted',AcceptedBy=N'system',RespondedAt=@Now where EngagementId=@EngagementId and Status=N'submitted';
end
update dbo.Payment set Status=case when @Refund=0 then N'released' when @Release=0 then N'refunded' else N'partially_refunded' end,ClosedAt=@Now where PaymentId=@PaymentId;
update dbo.Dispute set Status=N'resolved',Resolution=@Resolution,RefundAmount=@Refund,AssignedAdminId=@AdminId,ResolutionNote=@ResolutionNote,ResolvedAt=@Now where DisputeId=@DisputeId;
update dbo.Engagement set Status=iif(@Resolution=N'release_to_pouncer',N'completed',N'cancelled'),CompletedAt=iif(@Resolution=N'release_to_pouncer',@Now,CompletedAt) where EngagementId=@EngagementId;
update p set Status=iif(exists(select 1 from dbo.Proposal x join dbo.ProjectAssignment y on y.ProposalId=x.ProposalId join dbo.Engagement z on z.EngagementId=y.EngagementId where x.ProjectId=p.ProjectId and z.Status=N'completed'),N'completed',N'cancelled')
from dbo.Project p
join dbo.Proposal pr on pr.ProjectId=p.ProjectId
join dbo.ProjectAssignment pa on pa.ProposalId=pr.ProposalId
where pa.EngagementId=@EngagementId and p.Status=N'in_progress'
and not exists(select 1 from dbo.Proposal x join dbo.ProjectAssignment y on y.ProposalId=x.ProposalId join dbo.Engagement z on z.EngagementId=y.EngagementId where x.ProjectId=p.ProjectId and z.Status not in(N'completed',N'cancelled'));
if @Resolution=N'release_to_pouncer' exec dbo.UspEvaluateMeritRank @PouncerId=@PouncerId;
commit;
select * from dbo.Dispute where DisputeId=@DisputeId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspQuarantineDlpMessage
@SenderUserId int,
@ContextType nvarchar(10),
@ContextId int,
@MongoMessageId char(24),
@Category nvarchar(22),
@RiskScore tinyint,
@Snippet nvarchar(200)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @Threshold int=(select cast(ConfigValue as int) from dbo.PlatformConfig where ConfigKey=N'DlpRiskThreshold');
if @RiskScore<coalesce(@Threshold,70) throw 50029,'Risk score is below the quarantine threshold.',1;
if @ContextType is null or @ContextType not in(N'proposal',N'engagement') throw 50030,'Context must be proposal or engagement.',1;
if @ContextType=N'proposal' and not exists(select 1 from dbo.Proposal pr join dbo.Project p on p.ProjectId=pr.ProjectId where pr.ProposalId=@ContextId and @SenderUserId in(pr.PouncerId,p.ClientId)) throw 50030,'Sender is not a party to this chat thread.',1;
if @ContextType=N'engagement' and not exists(select 1 from dbo.Engagement where EngagementId=@ContextId and @SenderUserId in(ClientId,PouncerId)) throw 50030,'Sender is not a party to this chat thread.',1;
declare @IncidentId int=(select IncidentId from dbo.DlpIncident with(updlock,holdlock) where MongoMessageId=@MongoMessageId);
if @IncidentId is null
begin
insert into dbo.DlpIncident(SenderUserId,ProposalId,EngagementId,MongoMessageId,Category,RiskScore,Snippet)
values(@SenderUserId,iif(@ContextType=N'proposal',@ContextId,null),iif(@ContextType=N'engagement',@ContextId,null),@MongoMessageId,@Category,@RiskScore,@Snippet);
set @IncidentId=scope_identity();
update dbo.AppUser set Status=N'restricted' where UserId=@SenderUserId and Status=N'active';
end
commit;
select * from dbo.VwDlpAdminQueue where IncidentId=@IncidentId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspResolveDlpIncident
@IncidentId int,
@AdminId int,
@Decision nvarchar(24)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.AdminStaff where AdminId=@AdminId and ModerationScope in(N'all',N'trust_safety')) throw 50003,'Unauthorized DLP review.',1;
if @Decision is null or @Decision not in(N'cleared_false_positive',N'confirmed') throw 50031,'Decision must be cleared_false_positive or confirmed.',1;
declare @SenderUserId int;
select @SenderUserId=SenderUserId from dbo.DlpIncident with(updlock,holdlock) where IncidentId=@IncidentId and Status=N'open';
if @SenderUserId is null throw 50031,'Open DLP incident not found.',1;
declare @Now datetime2(0)=sysutcdatetime();
update dbo.DlpIncident set Status=@Decision,ReviewedByAdminId=@AdminId,ReviewedAt=@Now where IncidentId=@IncidentId;
if @Decision=N'cleared_false_positive'
update dbo.AppUser set Status=N'active'
where UserId=@SenderUserId and Status=N'restricted'
and not exists(select 1 from dbo.DlpIncident where SenderUserId=@SenderUserId and Status=N'open')
and not exists(select 1 from dbo.AccountSanction where UserId=@SenderUserId and StartsAt<=@Now and (EndsAt is null or EndsAt>@Now));
else
begin
declare @WindowDays int=(select cast(ConfigValue as int) from dbo.PlatformConfig where ConfigKey=N'StrikeWindowDays');
declare @StrikeNo tinyint=(select iif(count(*)>=3,3,count(*)+1) from dbo.AccountSanction where UserId=@SenderUserId and StartsAt>=dateadd(day,-coalesce(@WindowDays,180),@Now));
declare @SanctionType nvarchar(14)=case @StrikeNo when 1 then N'warning_freeze' when 2 then N'suspension' else N'ban' end;
declare @EndsAt datetime2(0)=case @StrikeNo when 1 then dateadd(hour,24,@Now) when 2 then dateadd(day,7,@Now) end;
declare @RankDropped bit=0;
if @StrikeNo=2 and exists(select 1 from dbo.Pouncer p join dbo.MeritRank mr on mr.RankId=p.RankId where p.PouncerId=@SenderUserId and mr.RankOrder>1)
begin
update p set RankId=dn.RankId from dbo.Pouncer p join dbo.MeritRank mr on mr.RankId=p.RankId cross apply(select top 1 x.RankId from dbo.MeritRank x where x.RankOrder<mr.RankOrder order by x.RankOrder desc) dn where p.PouncerId=@SenderUserId;
set @RankDropped=1;
end
if @StrikeNo=3 update dbo.Claw set Status=N'delisted',PublishedAt=coalesce(PublishedAt,@Now) where PouncerId=@SenderUserId and Status<>N'delisted';
update dbo.AppUser set Status=case @StrikeNo when 1 then N'restricted' when 2 then N'suspended' else N'banned' end where UserId=@SenderUserId and Status<>N'banned';
insert into dbo.AccountSanction(UserId,IncidentId,StrikeNo,SanctionType,StartsAt,EndsAt,AppliedByAdminId,RankDropped) values(@SenderUserId,@IncidentId,@StrikeNo,@SanctionType,@Now,@EndsAt,@AdminId,@RankDropped);
end
commit;
select * from dbo.VwDlpAdminQueue where IncidentId=@IncidentId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspRequestPayout
@PouncerId int,
@Amount decimal(12,2),
@DestinationRef nvarchar(100)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.AppUser au join dbo.Pouncer p on p.PouncerId=au.UserId where au.UserId=@PouncerId and au.Status=N'active') throw 50035,'Only active Pouncers can request payouts.',1;
declare @MinAmount decimal(12,2)=(select cast(ConfigValue as decimal(12,2)) from dbo.PlatformConfig where ConfigKey=N'PayoutMinAmount');
if @Amount is null or @Amount<coalesce(@MinAmount,20)
begin
declare @Msg nvarchar(200)=concat(N'Minimum payout is ',coalesce(@MinAmount,20),N' USD.');
throw 50032,@Msg,1;
end
declare @WalletId int,@Avail decimal(14,2);
select @WalletId=WalletId,@Avail=AvailableBalance from dbo.Wallet with(updlock,holdlock) where OwnerUserId=@PouncerId and WalletKind=N'member';
if @WalletId is null throw 50033,'Pouncer wallet not found.',1;
if @Avail<@Amount throw 50032,'Insufficient available balance for payout.',1;
declare @NewPayoutId int;
insert into dbo.Payout(WalletId,Amount,DestinationRef) values(@WalletId,@Amount,@DestinationRef);
set @NewPayoutId=scope_identity();
declare @Entries nvarchar(max)=(select v.WalletId,v.WalletKind,v.Direction,v.Amount from(values(@WalletId,null,N'debit',@Amount),(null,N'gateway_clearing',N'credit',@Amount)) v(WalletId,WalletKind,Direction,Amount) for json path);
exec dbo.UspPostLedgerTxn @TxnType=N'payout',@PayoutId=@NewPayoutId,@Description=N'Pouncer payout requested',@EntriesJson=@Entries;
commit;
select * from dbo.Payout where PayoutId=@NewPayoutId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspFindPouncersBySkills
@CategoryId int=null,
@SkillId int=null,
@MinRating decimal(3,2)=0.00,
@OnlyAvailable bit=1
as
begin
set nocount on;
set xact_abort on;
begin try
;with CategoryTree as(
select CategoryId from dbo.AiCategory where CategoryId=@CategoryId
union all
select c.CategoryId from dbo.AiCategory c join CategoryTree t on c.ParentCategoryId=t.CategoryId
)
select
vs.PouncerId,
vs.DisplayName,
vs.CountryCode,
vs.RankName,
vs.CommissionRate,
vs.Headline,
vs.ComputeTier,
vs.AvailableForHire,
vs.BayesianRating,
vs.ReviewCount,
vs.OnTimeRate,
vs.CompletedEngagementsTally,
vs.ActiveClawsTally,
(select count(*) from dbo.PouncerSkill ps join dbo.AiSkill sk on sk.SkillId=ps.SkillId where ps.PouncerId=vs.PouncerId and (@SkillId is null or ps.SkillId=@SkillId) and (@CategoryId is null or sk.CategoryId in(select CategoryId from CategoryTree))) as MatchedSkillTally
from dbo.VwPouncerSummary vs
where vs.AccountStatus=N'active' and vs.VerifiedAt is not null
and vs.BayesianRating>=@MinRating
and (@OnlyAvailable=0 or vs.AvailableForHire=1)
and (@SkillId is null or exists(select 1 from dbo.PouncerSkill ps where ps.PouncerId=vs.PouncerId and ps.SkillId=@SkillId))
and (@CategoryId is null or exists(select 1 from dbo.PouncerSkill ps join dbo.AiSkill sk on sk.SkillId=ps.SkillId join CategoryTree t on t.CategoryId=sk.CategoryId where ps.PouncerId=vs.PouncerId))
order by vs.BayesianRating desc,vs.CompletedEngagementsTally desc
option(maxrecursion 10);
end try
begin catch
throw;
end catch
end
go
create or alter procedure dbo.UspJobClearBalances
as
begin
set nocount on;
set xact_abort on;
begin try
declare @FailTally int=0,@DoneTally int=0,@WalletId int,@EngagementId int,@MilestoneNo int,@Amount decimal(12,2),@Entries nvarchar(max);
declare ReleaseCursor cursor local fast_forward for
select le.WalletId,lt.EngagementId,lt.MilestoneNo,le.Amount
from dbo.LedgerTxn lt
join dbo.LedgerEntry le on le.TxnId=lt.TxnId and le.Direction=N'credit' and le.Bucket=N'pending'
join dbo.Wallet w on w.WalletId=le.WalletId and w.WalletKind=N'member'
join dbo.Pouncer p on p.PouncerId=w.OwnerUserId
join dbo.MeritRank mr on mr.RankId=p.RankId
where lt.TxnType=N'milestone_release' and lt.PostedAt<=dateadd(day,-mr.ClearingDays,sysutcdatetime())
and not exists(select 1 from dbo.Dispute d where d.EngagementId=lt.EngagementId and d.Status<>N'resolved')
and not exists(select 1 from dbo.LedgerTxn c where c.TxnType=N'clearing' and c.EngagementId=lt.EngagementId and (c.MilestoneNo=lt.MilestoneNo or (c.MilestoneNo is null and lt.MilestoneNo is null)));
open ReleaseCursor;
fetch next from ReleaseCursor into @WalletId,@EngagementId,@MilestoneNo,@Amount;
while @@fetch_status=0
begin
begin try
set @Entries=(select v.WalletId,v.Direction,v.Bucket,v.Amount from(values(@WalletId,N'debit',N'pending',@Amount),(@WalletId,N'credit',N'available',@Amount)) v(WalletId,Direction,Bucket,Amount) for json path);
exec dbo.UspPostLedgerTxn @TxnType=N'clearing',@EngagementId=@EngagementId,@MilestoneNo=@MilestoneNo,@Description=N'Pouncer earnings cleared to available',@EntriesJson=@Entries;
set @DoneTally+=1;
end try
begin catch
if @@trancount>0 rollback;
set @FailTally+=1;
end catch
fetch next from ReleaseCursor into @WalletId,@EngagementId,@MilestoneNo,@Amount;
end
close ReleaseCursor;
deallocate ReleaseCursor;
if @FailTally>0
begin
declare @Msg nvarchar(200)=concat(N'Balance clearing finished with ',@FailTally,N' failed and ',@DoneTally,N' cleared entries.');
throw 50034,@Msg,1;
end
select @DoneTally as ClearedTally;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspJobAutoAcceptDeliveries
as
begin
set nocount on;
set xact_abort on;
begin try
declare @AutoHours int=(select cast(ConfigValue as int) from dbo.PlatformConfig where ConfigKey=N'AutoAcceptHours');
declare @FailTally int=0,@DoneTally int=0,@EngagementId int,@MilestoneNo int;
declare MilestoneCursor cursor local fast_forward for
select distinct d.EngagementId,d.MilestoneNo
from dbo.Delivery d
join dbo.Milestone m on m.EngagementId=d.EngagementId and m.MilestoneNo=d.MilestoneNo and m.Status=N'submitted'
join dbo.Engagement e on e.EngagementId=d.EngagementId and e.Status=N'active'
where d.Status=N'submitted' and d.SubmittedAt<=dateadd(hour,-coalesce(@AutoHours,72),sysutcdatetime());
open MilestoneCursor;
fetch next from MilestoneCursor into @EngagementId,@MilestoneNo;
while @@fetch_status=0
begin
begin try
exec dbo.UspReleaseMilestone @EngagementId=@EngagementId,@MilestoneNo=@MilestoneNo,@AcceptedBy=N'system';
set @DoneTally+=1;
end try
begin catch
if @@trancount>0 rollback;
set @FailTally+=1;
end catch
fetch next from MilestoneCursor into @EngagementId,@MilestoneNo;
end
close MilestoneCursor;
deallocate MilestoneCursor;
if @FailTally>0
begin
declare @Msg nvarchar(200)=concat(N'Auto-accept finished with ',@FailTally,N' failed and ',@DoneTally,N' released milestones.');
throw 50034,@Msg,1;
end
select @DoneTally as ReleasedTally;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspJobFlagLateEngagements
as
begin
set nocount on;
set xact_abort on;
begin try
declare @GraceHours int=(select cast(ConfigValue as int) from dbo.PlatformConfig where ConfigKey=N'LateGraceHours');
declare @Flagged table(EngagementId int,ClientId int,PouncerId int,Status nvarchar(22),DueAt datetime2(0));
update dbo.Engagement set IsLate=1
output inserted.EngagementId,inserted.ClientId,inserted.PouncerId,inserted.Status,inserted.DueAt into @Flagged
where Status=N'active' and IsLate=0 and DueAt<dateadd(hour,-coalesce(@GraceHours,24),sysutcdatetime());
select EngagementId,ClientId,PouncerId,Status,DueAt from @Flagged;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
go

use PouncersDB;
go
create or alter trigger dbo.TrgProposalSelfDealingGuard
on dbo.Proposal
after insert,update
as
begin
set nocount on;
set xact_abort on;
if not(update(ProjectId) or update(PouncerId)) return;
begin try
if exists(select 1 from inserted i join dbo.Project p on p.ProjectId=i.ProjectId where p.ClientId=i.PouncerId)
or exists(select 1 from inserted i join dbo.Project p on p.ProjectId=i.ProjectId join dbo.OrgMember om on om.OrganizationId=p.OrganizationId and om.ClientId=i.PouncerId)
throw 51001,'A Pouncer cannot submit a Proposal to their own or their organization''s Hunt.',1;
end try
begin catch
throw;
end catch
end
go
create or alter trigger dbo.TrgProposalStatusGuard
on dbo.Proposal
after insert,update
as
begin
set nocount on;
set xact_abort on;
if not update(Status) return;
begin try
if exists(select 1 from inserted i where not exists(select 1 from deleted d where d.ProposalId=i.ProposalId) and i.Status<>N'submitted')
throw 51002,'A new Proposal must start as submitted.',1;
if exists(select 1 from inserted i join deleted d on d.ProposalId=i.ProposalId where i.Status<>d.Status
and not exists(select 1 from(values(N'submitted',N'shortlisted'),(N'submitted',N'accepted'),(N'submitted',N'rejected'),(N'submitted',N'withdrawn'),(N'shortlisted',N'accepted'),(N'shortlisted',N'rejected'),(N'shortlisted',N'withdrawn')) t(FromStatus,ToStatus) where t.FromStatus=d.Status and t.ToStatus=i.Status))
throw 51003,'Illegal Proposal status transition.',1;
end try
begin catch
throw;
end catch
end
go
create or alter trigger dbo.TrgProposalCapacityGuard
on dbo.Proposal
after insert,update
as
begin
set nocount on;
set xact_abort on;
if not(update(Status) or update(ProjectId)) return;
begin try
if exists(select 1 from inserted i left join deleted d on d.ProposalId=i.ProposalId join dbo.Project p on p.ProjectId=i.ProjectId
where i.Status=N'accepted' and (d.ProposalId is null or d.Status<>N'accepted' or d.ProjectId<>i.ProjectId) and p.Status<>N'open')
throw 51004,'Proposals can only be accepted while the Hunt is open.',1;
if exists(select 1 from dbo.Project p join dbo.Proposal pr on pr.ProjectId=p.ProjectId and pr.Status=N'accepted'
where p.ProjectId in(select ProjectId from inserted where Status=N'accepted')
group by p.ProjectId,p.PositionsNeeded
having count(*)>p.PositionsNeeded)
throw 51005,'Accepted Proposals cannot exceed the positions the Hunt needs.',1;
end try
begin catch
throw;
end catch
end
go
create or alter trigger dbo.TrgProjectStatusGuard
on dbo.Project
after insert,update
as
begin
set nocount on;
set xact_abort on;
if not update(Status) return;
begin try
if exists(select 1 from inserted i where not exists(select 1 from deleted d where d.ProjectId=i.ProjectId) and i.Status<>N'draft')
throw 51010,'A new Hunt must start as draft.',1;
if exists(select 1 from inserted i join deleted d on d.ProjectId=i.ProjectId where i.Status<>d.Status
and not exists(select 1 from(values(N'draft',N'open'),(N'open',N'in_progress'),(N'in_progress',N'completed'),(N'draft',N'cancelled'),(N'open',N'cancelled'),(N'in_progress',N'cancelled')) t(FromStatus,ToStatus) where t.FromStatus=d.Status and t.ToStatus=i.Status))
throw 51011,'Illegal Hunt status transition.',1;
if exists(select 1 from inserted i join deleted d on d.ProjectId=i.ProjectId where i.Status=N'open' and d.Status=N'draft'
and (not exists(select 1 from dbo.ProjectRequirement r where r.ProjectId=i.ProjectId) or not exists(select 1 from dbo.ProjectSkill s where s.ProjectId=i.ProjectId)))
throw 51012,'A Hunt needs at least one requirement and one skill before it opens.',1;
if exists(select 1 from inserted i join deleted d on d.ProjectId=i.ProjectId where i.Status=N'in_progress' and d.Status=N'open'
and (select count(*) from dbo.Proposal pr where pr.ProjectId=i.ProjectId and pr.Status=N'accepted')<>i.PositionsNeeded)
throw 51013,'A Hunt moves to in progress only when every position is filled.',1;
if exists(select 1 from inserted i join deleted d on d.ProjectId=i.ProjectId where i.Status=N'cancelled' and d.Status in(N'draft',N'open')
and exists(select 1 from dbo.Proposal pr where pr.ProjectId=i.ProjectId and pr.Status=N'accepted'))
throw 51014,'A Hunt with an accepted Proposal cannot be cancelled before work starts.',1;
if exists(select 1 from inserted i join deleted d on d.ProjectId=i.ProjectId where i.Status in(N'completed',N'cancelled') and d.Status=N'in_progress'
and exists(select 1 from dbo.Proposal pr join dbo.ProjectAssignment pa on pa.ProposalId=pr.ProposalId join dbo.Engagement e on e.EngagementId=pa.EngagementId where pr.ProjectId=i.ProjectId and e.Status not in(N'completed',N'cancelled')))
throw 51015,'Every Engagement on the Hunt must be closed first.',1;
if exists(select 1 from inserted i join deleted d on d.ProjectId=i.ProjectId where i.Status=N'completed' and d.Status=N'in_progress'
and not exists(select 1 from dbo.Proposal pr join dbo.ProjectAssignment pa on pa.ProposalId=pr.ProposalId join dbo.Engagement e on e.EngagementId=pa.EngagementId where pr.ProjectId=i.ProjectId and e.Status=N'completed'))
throw 51016,'A Hunt needs at least one completed Engagement to complete.',1;
if exists(select 1 from inserted i join deleted d on d.ProjectId=i.ProjectId where i.Status=N'cancelled' and d.Status=N'in_progress'
and (exists(select 1 from dbo.Proposal pr join dbo.ProjectAssignment pa on pa.ProposalId=pr.ProposalId join dbo.Dispute ds on ds.EngagementId=pa.EngagementId where pr.ProjectId=i.ProjectId and ds.Status<>N'resolved')
or exists(select 1 from dbo.Proposal pr join dbo.ProjectAssignment pa on pa.ProposalId=pr.ProposalId join dbo.Payment pm on pm.EngagementId=pa.EngagementId where pr.ProjectId=i.ProjectId and pm.Status in(N'escrowed',N'partially_released',N'frozen_under_dispute'))))
throw 51017,'A Hunt in progress can be cancelled only after disputes are resolved and escrow is settled.',1;
end try
begin catch
throw;
end catch
end
go
create or alter trigger dbo.TrgProjectAuditLog
on dbo.Project
after update
as
begin
set nocount on;
set xact_abort on;
if not(update(Status) or update(BudgetLabor) or update(PositionsNeeded)) return;
begin try
insert into dbo.DataAuditLog(TableName,RowPk,Action,OldValue,NewValue)
select N'Project',cast(i.ProjectId as nvarchar(100)),N'STATE_CHANGE',
(select d.Status,d.BudgetLabor,d.PositionsNeeded for json path,without_array_wrapper),
(select i.Status,i.BudgetLabor,i.PositionsNeeded for json path,without_array_wrapper)
from inserted i
join deleted d on d.ProjectId=i.ProjectId
where i.Status<>d.Status or i.BudgetLabor<>d.BudgetLabor or i.PositionsNeeded<>d.PositionsNeeded;
end try
begin catch
throw;
end catch
end
go
create or alter trigger dbo.TrgEngagementStatusGuard
on dbo.Engagement
after insert,update
as
begin
set nocount on;
set xact_abort on;
if not update(Status) return;
begin try
if exists(select 1 from inserted i where not exists(select 1 from deleted d where d.EngagementId=i.EngagementId) and i.Status<>N'pending_requirements')
throw 51020,'A new Engagement must start as pending requirements.',1;
if exists(select 1 from inserted i join deleted d on d.EngagementId=i.EngagementId where i.Status<>d.Status
and not exists(select 1 from(values(N'pending_requirements',N'active'),(N'pending_requirements',N'cancelled'),(N'active',N'completed'),(N'active',N'disputed'),(N'disputed',N'completed'),(N'disputed',N'cancelled')) t(FromStatus,ToStatus) where t.FromStatus=d.Status and t.ToStatus=i.Status))
throw 51021,'Illegal Engagement status transition.',1;
if exists(select 1 from inserted i join deleted d on d.EngagementId=i.EngagementId where i.Status=N'completed' and d.Status<>N'completed'
and (not exists(select 1 from dbo.Milestone m where m.EngagementId=i.EngagementId) or exists(select 1 from dbo.Milestone m where m.EngagementId=i.EngagementId and m.Status<>N'approved')))
throw 51022,'An Engagement completes only when every milestone is approved.',1;
if exists(select 1 from inserted i join deleted d on d.EngagementId=i.EngagementId where i.Status in(N'completed',N'cancelled') and d.Status in(N'active',N'disputed')
and exists(select 1 from dbo.Dispute ds where ds.EngagementId=i.EngagementId and ds.Status<>N'resolved'))
throw 51023,'An Engagement with an open dispute cannot be closed.',1;
end try
begin catch
throw;
end catch
end
go
create or alter trigger dbo.TrgEngagementActivationGate
on dbo.Engagement
after update
as
begin
set nocount on;
set xact_abort on;
if not update(Status) return;
begin try
if exists(select 1 from inserted i join deleted d on d.EngagementId=i.EngagementId where i.Status=N'active' and d.Status<>N'active'
and not exists(select 1 from dbo.ClawOrder co where co.EngagementId=i.EngagementId and i.Source=N'claw')
and not exists(select 1 from dbo.ProjectAssignment pa where pa.EngagementId=i.EngagementId and i.Source=N'project'))
throw 51030,'Engagement has no Claw order or Hunt assignment.',1;
if exists(select 1 from inserted i join deleted d on d.EngagementId=i.EngagementId where i.Status=N'active' and d.Status<>N'active'
and not exists(select 1 from dbo.Payment pm where pm.EngagementId=i.EngagementId and pm.Status=N'escrowed'))
throw 51031,'Funds must be held in escrow before an Engagement activates.',1;
if exists(select 1 from inserted i join deleted d on d.EngagementId=i.EngagementId
outer apply(select coalesce(sum(m.Amount),0) as LaborSum,coalesce(sum(m.ComputeShare),0) as ComputeSum from dbo.Milestone m where m.EngagementId=i.EngagementId) ms
where i.Status=N'active' and d.Status<>N'active' and (ms.LaborSum<>i.AgreedLabor or ms.ComputeSum<>i.ComputeAmount))
throw 51032,'Milestone amounts must match agreed labor and compute before activation.',1;
if exists(select 1 from inserted i join deleted d on d.EngagementId=i.EngagementId where i.Status=N'active' and d.Status<>N'active'
and (exists(select 1 from dbo.ProjectAssignment pa join dbo.Proposal pr on pr.ProposalId=pa.ProposalId join dbo.Project p on p.ProjectId=pr.ProjectId where pa.EngagementId=i.EngagementId and p.NdaRequired=1)
or exists(select 1 from dbo.EngagementAgreement ea where ea.EngagementId=i.EngagementId and ea.AgreementType=N'nda'))
and not exists(select 1 from dbo.EngagementAgreement ea where ea.EngagementId=i.EngagementId and ea.AgreementType=N'nda' and ea.SignedByClientAt is not null and ea.SignedByPouncerAt is not null))
throw 51033,'The NDA must be signed by both parties before activation.',1;
end try
begin catch
throw;
end catch
end
go
create or alter trigger dbo.TrgPaymentStatusGuard
on dbo.Payment
after insert,update
as
begin
set nocount on;
set xact_abort on;
if not update(Status) return;
begin try
if exists(select 1 from inserted i where not exists(select 1 from deleted d where d.PaymentId=i.PaymentId) and i.Status<>N'initiated')
throw 51040,'A new Payment must start as initiated.',1;
if exists(select 1 from inserted i join deleted d on d.PaymentId=i.PaymentId where i.Status<>d.Status
and not exists(select 1 from(values(N'initiated',N'escrowed'),(N'initiated',N'failed'),(N'escrowed',N'partially_released'),(N'escrowed',N'released'),(N'escrowed',N'frozen_under_dispute'),(N'partially_released',N'released'),(N'partially_released',N'frozen_under_dispute'),(N'frozen_under_dispute',N'refunded'),(N'frozen_under_dispute',N'partially_refunded'),(N'frozen_under_dispute',N'released')) t(FromStatus,ToStatus) where t.FromStatus=d.Status and t.ToStatus=i.Status))
throw 51041,'Illegal Payment status transition.',1;
end try
begin catch
throw;
end catch
end
go
create or alter trigger dbo.TrgDeliveryOpenGate
on dbo.Delivery
after insert,update
as
begin
set nocount on;
set xact_abort on;
if not(update(EngagementId) or update(MilestoneNo)) return;
begin try
if exists(select 1 from inserted i join dbo.Engagement e on e.EngagementId=i.EngagementId where e.Status<>N'active')
throw 51050,'Deliveries can only be submitted on an active Engagement.',1;
if exists(select 1 from inserted i join dbo.Milestone m on m.EngagementId=i.EngagementId and m.MilestoneNo=i.MilestoneNo where m.Status=N'approved' and i.Status=N'submitted')
throw 51051,'Deliveries cannot be submitted against an approved milestone.',1;
end try
begin catch
throw;
end catch
end
go
create or alter trigger dbo.TrgDeliveryScanGate
on dbo.DeliveryFile
after insert,update
as
begin
set nocount on;
set xact_abort on;
begin try
if exists(select 1 from inserted i join dbo.FileAsset fa on fa.FileId=i.FileId where fa.ScanStatus<>N'clean')
throw 51052,'Only files with a clean malware scan can be delivered.',1;
end try
begin catch
throw;
end catch
end
go
create or alter trigger dbo.TrgReviewPartyGate
on dbo.Review
after insert,update
as
begin
set nocount on;
set xact_abort on;
if not(update(EngagementId) or update(Direction)) return;
begin try
if exists(select 1 from inserted i join dbo.Engagement e on e.EngagementId=i.EngagementId where e.Status<>N'completed')
throw 51060,'Reviews can only be left after the Engagement is completed.',1;
if exists(select 1 from inserted i join deleted d on d.ReviewId=i.ReviewId where i.EngagementId<>d.EngagementId or i.Direction<>d.Direction)
throw 51061,'A Review cannot be moved to another Engagement or direction.',1;
end try
begin catch
throw;
end catch
end
go
create or alter trigger dbo.TrgLedgerEntryBalanceGuard
on dbo.LedgerEntry
after insert,update,delete
as
begin
set nocount on;
set xact_abort on;
begin try
if exists(select 1 from deleted)
throw 51070,'The ledger is append-only; post a reversing transaction instead.',1;
if exists(select le.TxnId from dbo.LedgerEntry le
where le.TxnId in(select TxnId from inserted)
group by le.TxnId
having count(*)<2 or sum(case when le.Direction=N'debit' then le.Amount else 0 end)<>sum(case when le.Direction=N'credit' then le.Amount else 0 end))
throw 51071,'Ledger transaction is unbalanced or has fewer than two entries.',1;
end try
begin catch
throw;
end catch
end
go
go

use PouncersDB;
go
set xact_abort on;
begin try
begin tran;
revoke select on schema::dbo from ApiRuntime;
revoke select on schema::dbo from ReportReader;
grant execute on schema::dbo to ApiRuntime;
if object_id(N'dbo.UspSetClawCover',N'P') is not null grant execute on dbo.UspSetClawCover to ApiRuntime;
if object_id(N'dbo.UspAttachProjectFile',N'P') is not null grant execute on dbo.UspAttachProjectFile to ApiRuntime;
grant select on dbo.VwPouncerSummary to ApiRuntime;
grant select on dbo.VwClientProjectTracker to ApiRuntime;
grant select on dbo.VwPaymentEscrowSummary to ApiRuntime;
grant select on dbo.VwPlatformRevenueMonthly to ApiRuntime;
grant select on dbo.VwHuntFunnel to ApiRuntime;
grant select on dbo.VwDlpAdminQueue to ApiRuntime;
grant select on dbo.VwMarketplaceClaws to ApiRuntime;
grant select on dbo.VwEngagementFinancials to ApiRuntime;
grant select on dbo.VwUserWalletActivity to ApiRuntime;
grant select on dbo.VwHuntProposals to ApiRuntime;
grant select on dbo.VwFileAccess to ApiRuntime;
grant select on dbo.VwAiTaxonomy to ApiRuntime;
grant select on dbo.VwPlatformStats to ApiRuntime;
deny insert,update,delete on schema::dbo to ApiRuntime;
grant select on dbo.VwPouncerSummary to ReportReader;
grant select on dbo.VwClientProjectTracker to ReportReader;
grant select on dbo.VwPaymentEscrowSummary to ReportReader;
grant select on dbo.VwPlatformRevenueMonthly to ReportReader;
grant select on dbo.VwHuntFunnel to ReportReader;
grant select on dbo.VwDlpAdminQueue to ReportReader;
deny insert,update,delete,execute on schema::dbo to ReportReader;
commit;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
go
go

use PouncersDB;
go
set nocount on;
set xact_abort on;
begin try
begin tran;
if exists(select 1 from dbo.AppUser) or exists(select 1 from dbo.AiCategory) throw 50090,'Seed expects an empty schema. Run 01_schema.sql first.',1;
declare @SeedHash nvarchar(255)=N'$2a$10$y0PNwiZ8bcvI.ccWRreQ5eZ20cUn3uFWIkGf47IieqgcQwNgL61ve';
declare @Shift int=-21;
declare @i int,@n int,@b int,@Email nvarchar(254),@Name nvarchar(80),@Country char(2),@Kind varchar(8),@UserId int,@AdminId int,@Headline nvarchar(120),@Bio nvarchar(1500),@Tier nvarchar(15),@Github nvarchar(200),@Hf nvarchar(200);
declare @ClientId int,@PouncerId int,@OrgId int,@CatId int,@Title nvarchar(150),@Brief nvarchar(3000),@Sens nvarchar(16),@Budget decimal(12,2),@ComputeBudget decimal(12,2),@Deadline date,@Reqs nvarchar(max),@SkillCsv nvarchar(400),@Skills nvarchar(max),@HuntPlan varchar(10),@AttachName nvarchar(200),@AttachKind nvarchar(18),@SpecRef char(24),@ProjectId int,@ProposalId int;
declare @Labor decimal(12,2),@Compute decimal(12,2),@Days int,@Letter nvarchar(2000),@Outcome varchar(12),@ClawId int,@PkgTier nvarchar(10),@Intake nvarchar(1000),@WorkKey varchar(6);
declare @Eng int,@Route varchar(10),@Deliverable nvarchar(200),@Note nvarchar(1500),@Opener varchar(8),@OpenedBy int,@Reason nvarchar(1000),@Resolution nvarchar(18),@Ruling nvarchar(1000),@FileKey nvarchar(300),@FileId int,@Json nvarchar(max),@DisputeId int,@Refund decimal(12,2),@AgType nvarchar(14),@IdemKey nvarchar(64),@GwRef nvarchar(80);
declare @Amount decimal(12,2),@Dest nvarchar(100),@CtxType nvarchar(10),@CtxKey varchar(6),@CtxId int,@MongoId char(24),@Category nvarchar(22),@Risk tinyint,@Snippet nvarchar(200),@Decision nvarchar(24),@IncidentId bigint;

insert into dbo.AiCategory(ParentCategoryId,Depth,Name,Slug) values
(null,1,N'Machine Learning',N'machine-learning'),(null,1,N'Deep Learning',N'deep-learning'),(null,1,N'Natural Language Processing',N'nlp'),
(null,1,N'Computer Vision',N'computer-vision'),(null,1,N'Generative AI',N'generative-ai'),(null,1,N'Data Analytics',N'data-analytics');
insert into dbo.AiCategory(ParentCategoryId,Depth,Name,Slug)
select p.CategoryId,2,v.Name,v.Slug
from(values
(N'machine-learning',N'Predictive Scoring & Churn',N'ml-predictive-scoring'),(N'machine-learning',N'Time-Series Forecasting',N'ml-time-series'),
(N'deep-learning',N'Model Optimization & Quantization',N'dl-model-optimization'),(N'deep-learning',N'Graph Neural Networks',N'dl-graph-networks'),
(N'nlp',N'RAG & Enterprise Search',N'nlp-rag-search'),(N'nlp',N'Entity Extraction',N'nlp-entity-extraction'),
(N'computer-vision',N'Industrial Defect Inspection',N'cv-defect-inspection'),(N'computer-vision',N'Document OCR & Layout',N'cv-document-ocr'),
(N'generative-ai',N'Autonomous Agents',N'genai-agents'),(N'generative-ai',N'LoRA Fine-Tuning & Alignment',N'genai-lora-tuning'),
(N'data-analytics',N'Revenue & Cohort Analytics',N'da-revenue-cohorts'),(N'data-analytics',N'Causal Inference & Experiments',N'da-causal-experiments')
) v(ParentSlug,Name,Slug)
join dbo.AiCategory p on p.Slug=v.ParentSlug;

insert into dbo.AiSkill(CategoryId,SkillName,SkillType)
select c.CategoryId,v.SkillName,v.SkillType
from(values
(N'ml-predictive-scoring',N'XGBoost',N'library'),(N'ml-predictive-scoring',N'scikit-learn',N'library'),
(N'ml-time-series',N'Prophet',N'library'),(N'ml-time-series',N'LightGBM',N'library'),
(N'dl-model-optimization',N'PyTorch',N'framework'),(N'dl-model-optimization',N'ONNX Runtime',N'tool'),(N'dl-model-optimization',N'TensorRT',N'tool'),
(N'dl-graph-networks',N'PyTorch Geometric',N'library'),
(N'nlp-rag-search',N'LangChain',N'framework'),(N'nlp-rag-search',N'Qdrant',N'tool'),
(N'nlp-entity-extraction',N'spaCy',N'library'),(N'nlp-entity-extraction',N'Hugging Face Transformers',N'library'),
(N'cv-defect-inspection',N'YOLOv8',N'model_family'),(N'cv-defect-inspection',N'OpenCV',N'library'),
(N'cv-document-ocr',N'PaddleOCR',N'tool'),
(N'genai-agents',N'LlamaIndex',N'framework'),(N'genai-agents',N'vLLM',N'tool'),
(N'genai-lora-tuning',N'PEFT LoRA',N'technique'),(N'genai-lora-tuning',N'Llama 3',N'model_family'),
(N'da-revenue-cohorts',N'dbt',N'tool'),(N'da-revenue-cohorts',N'SQL',N'language'),
(N'da-causal-experiments',N'DoWhy',N'library')
) v(Slug,SkillName,SkillType)
join dbo.AiCategory c on c.Slug=v.Slug;

declare @People table(RowNo int identity(1,1) primary key,Handle varchar(20) not null unique,Kind varchar(8) not null,Email nvarchar(254) not null,DisplayName nvarchar(80) not null,CountryCode char(2) not null,Title nvarchar(80) null,UserId int null);
insert into @People(Handle,Kind,Email,DisplayName,CountryCode,Title) values
('turing','pouncer',N'alan.turing@pouncer.test',N'Alan Turing','GB',null),
('hinton','pouncer',N'geoffrey.hinton@pouncer.test',N'Geoffrey Hinton','CA',null),
('lecun','pouncer',N'yann.lecun@pouncer.test',N'Yann LeCun','FR',null),
('ng','pouncer',N'andrew.ng@pouncer.test',N'Andrew Ng','US',null),
('knuth','pouncer',N'donald.knuth@pouncer.test',N'Donald Knuth','US',null),
('mccarthy','pouncer',N'john.mccarthy@pouncer.test',N'John McCarthy','US',null),
('shannon','pouncer',N'claude.shannon@pouncer.test',N'Claude Shannon','US',null),
('dijkstra','pouncer',N'edsger.dijkstra@pouncer.test',N'Edsger Dijkstra','NL',null),
('bernerslee','pouncer',N'tim.bernerslee@pouncer.test',N'Tim Berners-Lee','GB',null),
('torvalds','pouncer',N'linus.torvalds@pouncer.test',N'Linus Torvalds','FI',null),
('feynman','pouncer',N'richard.feynman@pouncer.test',N'Richard Feynman','US',null),
('ritchie','pouncer',N'dennis.ritchie@pouncer.test',N'Dennis Ritchie','US',null),
('mitnick','pouncer',N'kevin.mitnick@pouncer.test',N'Kevin Mitnick','US',null),
('armstrong','client',N'neil.armstrong@client.test',N'Neil Armstrong','US',N'Founder, Tranquility Robotics'),
('aldrin','client',N'buzz.aldrin@client.test',N'Buzz Aldrin','US',N'CTO, Eagle Orbital Analytics'),
('gagarin','client',N'yuri.gagarin@client.test',N'Yuri Gagarin','RU',N'COO, Vostok Freight Logistics'),
('glenn','client',N'john.glenn@client.test',N'John Glenn','US',N'Chief Medical Officer, Friendship Health'),
('jobs','client',N'steve.jobs@client.test',N'Steve Jobs','US',N'CEO, Cupertino Retail Labs'),
('gates','client',N'bill.gates@client.test',N'Bill Gates','US',N'Chair, Redmond Legal Cloud'),
('buffett','client',N'warren.buffett@client.test',N'Warren Buffett','US',N'Managing Partner, Omaha Risk Partners'),
('ford','client',N'henry.ford@client.test',N'Henry Ford','US',N'Plant Director, River Rouge Motor Works'),
('picasso','client',N'pablo.picasso@client.test',N'Pablo Picasso','ES',N'Creative Director, Guernica Media Studio'),
('davinci','client',N'leonardo.davinci@client.test',N'Leonardo da Vinci','IT',N'Head of Research, Vitruvian BioDesign'),
('newton','client',N'isaac.newton@client.test',N'Isaac Newton','GB',N'CIO, Principia Capital Group'),
('tesla','client',N'nikola.tesla@client.test',N'Nikola Tesla','RS',N'Grid Director, Wardenclyffe Energy'),
('iamnova','admin',N'nh@staff.pouncers.test',N'Nova Hirushan','GB',null),
('vonneumann','admin',N'john.vonneumann@staff.pouncers.test',N'John von Neumann','US',null),
('pascal','admin',N'blaise.pascal@staff.pouncers.test',N'Blaise Pascal','FR',null),
('leibniz','admin',N'gottfried.leibniz@staff.pouncers.test',N'Gottfried Leibniz','DE',null),
('galileo','admin',N'galileo.galilei@staff.pouncers.test',N'Galileo Galilei','IT',null),
('sagan','admin',N'carl.sagan@staff.pouncers.test',N'Carl Sagan','US',null),
('bohr','admin',N'niels.bohr@staff.pouncers.test',N'Niels Bohr','DK',null),
('planck','admin',N'max.planck@staff.pouncers.test',N'Max Planck','DE',null),
('faraday','admin',N'michael.faraday@staff.pouncers.test',N'Michael Faraday','GB',null),
('maxwell','admin',N'james.maxwell@staff.pouncers.test',N'James Clerk Maxwell','GB',null),
('carnegie','manager',N'andrew.carnegie@staff.pouncers.test',N'Andrew Carnegie','US',null),
('rockefeller','manager',N'john.rockefeller@staff.pouncers.test',N'John D. Rockefeller','US',null),
('disney','manager',N'walt.disney@staff.pouncers.test',N'Walt Disney','US',null),
('morita','manager',N'akio.morita@staff.pouncers.test',N'Akio Morita','JP',null),
('honda','manager',N'soichiro.honda@staff.pouncers.test',N'Soichiro Honda','JP',null),
('walton','manager',N'sam.walton@staff.pouncers.test',N'Sam Walton','US',null),
('kroc','manager',N'ray.kroc@staff.pouncers.test',N'Ray Kroc','US',null),
('iacocca','manager',N'lee.iacocca@staff.pouncers.test',N'Lee Iacocca','US',null),
('welch','manager',N'jack.welch@staff.pouncers.test',N'Jack Welch','US',null),
('edison','manager',N'thomas.edison@staff.pouncers.test',N'Thomas Edison','US',null);

set @i=1;
select @n=max(RowNo) from @People;
while @i<=@n
begin
select @Email=Email,@Name=DisplayName,@Country=CountryCode,@Kind=Kind from @People where RowNo=@i;
if @Kind in('pouncer','client')
begin
declare @Analytics bit=iif(@i%3=0,0,1),@Marketing bit=iif(@Kind='client',1,0);
exec dbo.UspRegisterUser @Email=@Email,@PasswordHash=@SeedHash,@DisplayName=@Name,@CountryCode=@Country,@AnalyticsConsent=@Analytics,@MarketingConsent=@Marketing;
end
set @i+=1;
end

insert into dbo.AppUser(Email,PasswordHash,DisplayName,CountryCode,AccountKind,MfaEnabled,LastLoginAt)
select Email,@SeedHash,DisplayName,CountryCode,Kind,1,sysutcdatetime() from @People where Kind in('admin','manager') order by RowNo;
update p set UserId=u.UserId from @People p join dbo.AppUser u on u.Email=p.Email;
insert into dbo.UserConsent(UserId,ConsentType,IsGranted,GrantedAt,PolicyVersion)
select p.UserId,t.ConsentType,1,sysutcdatetime(),N'v3' from @People p cross join(values(N'terms'),(N'privacy')) t(ConsentType) where p.Kind in('admin','manager');

insert into dbo.AdminStaff(AdminId,ModerationScope,EmployeeCode,HiredAt)
select p.UserId,v.Scope,v.Code,v.Hired
from(values
('iamnova',N'all',N'ADM-1001','2021-02-01'),('vonneumann',N'trust_safety',N'ADM-1002','2021-06-14'),('pascal',N'finance',N'ADM-1003','2021-09-01'),
('leibniz',N'trust_safety',N'ADM-1004','2022-01-10'),('galileo',N'all',N'ADM-1005','2022-03-21'),('sagan',N'trust_safety',N'ADM-1006','2022-08-08'),
('bohr',N'finance',N'ADM-1007','2023-01-16'),('planck',N'all',N'ADM-1008','2023-05-02'),('faraday',N'trust_safety',N'ADM-1009','2024-02-12'),
('maxwell',N'finance',N'ADM-1010','2024-07-29')
) v(Handle,Scope,Code,Hired)
join @People p on p.Handle=v.Handle;

insert into dbo.Manager(ManagerId,ApprovalLimit,Department)
select p.UserId,v.Limit,v.Dept
from(values
('carnegie',250000.00,N'Finance Operations'),('rockefeller',200000.00,N'Revenue Strategy'),('disney',50000.00,N'Marketplace Growth'),
('morita',75000.00,N'Enterprise Accounts'),('honda',40000.00,N'Client Success'),('walton',40000.00,N'Pouncer Success'),
('kroc',30000.00,N'Support Operations'),('iacocca',60000.00,N'Partnerships'),('welch',100000.00,N'Executive Analytics'),
('edison',25000.00,N'Trust Programs')
) v(Handle,Limit,Dept)
join @People p on p.Handle=v.Handle;

insert into dbo.Client(ClientId,DisplayTitle) select UserId,Title from @People where Kind='client';

insert into dbo.Organization(LegalName,WebsiteUrl,Industry,TeamSpendLimit) values
(N'Tranquility Robotics Inc.',N'https://tranquility-robotics.test',N'Industrial Robotics',60000.00),
(N'Eagle Orbital Analytics LLC',N'https://eagle-orbital.test',N'Aerospace',45000.00),
(N'Vostok Freight Logistics',N'https://vostok-freight.test',N'Supply Chain',30000.00),
(N'Friendship Health Systems',N'https://friendship-health.test',N'HealthTech',50000.00),
(N'Cupertino Retail Labs',N'https://cupertino-retail.test',N'E-Commerce',40000.00),
(N'Redmond Legal Cloud',N'https://redmond-legal.test',N'LegalTech',80000.00),
(N'Omaha Risk Partners',N'https://omaha-risk.test',N'FinTech',70000.00),
(N'River Rouge Motor Works',N'https://river-rouge.test',N'Automotive',90000.00),
(N'Guernica Media Studio',N'https://guernica-media.test',N'Media',15000.00),
(N'Vitruvian BioDesign',N'https://vitruvian-bio.test',N'BioTech',35000.00),
(N'Principia Capital Group',N'https://principia-capital.test',N'Asset Management',120000.00),
(N'Wardenclyffe Energy Grid',N'https://wardenclyffe-energy.test',N'Energy',55000.00);

insert into dbo.OrgMember(OrganizationId,ClientId,OrgRole,SpendLimit)
select o.OrganizationId,p.UserId,v.OrgRole,v.SpendLimit
from(values
(N'Tranquility Robotics Inc.','armstrong',N'owner',null),(N'Eagle Orbital Analytics LLC','aldrin',N'owner',null),
(N'Vostok Freight Logistics','gagarin',N'owner',null),(N'Friendship Health Systems','glenn',N'owner',null),
(N'Cupertino Retail Labs','jobs',N'owner',null),(N'Redmond Legal Cloud','gates',N'owner',null),
(N'Omaha Risk Partners','buffett',N'owner',null),(N'River Rouge Motor Works','ford',N'owner',null),
(N'Guernica Media Studio','picasso',N'owner',null),(N'Vitruvian BioDesign','davinci',N'owner',null),
(N'Principia Capital Group','newton',N'owner',null),(N'Wardenclyffe Energy Grid','tesla',N'owner',null),
(N'Tranquility Robotics Inc.','aldrin',N'buyer',12000.00),(N'Omaha Risk Partners','newton',N'buyer',20000.00),
(N'Redmond Legal Cloud','jobs',N'viewer',null),(N'Wardenclyffe Energy Grid','ford',N'buyer',8000.00)
) v(LegalName,Handle,OrgRole,SpendLimit)
join dbo.Organization o on o.LegalName=v.LegalName
join @People p on p.Handle=v.Handle;

declare @PouncerSeed table(RowNo int identity(1,1) primary key,Handle varchar(20),Headline nvarchar(120),Bio nvarchar(1500),ComputeTier nvarchar(15),GithubUrl nvarchar(200),HuggingfaceUrl nvarchar(200),AdminKey varchar(20));
insert into @PouncerSeed(Handle,Headline,Bio,ComputeTier,GithubUrl,HuggingfaceUrl,AdminKey) values
('turing',N'Enterprise RAG and Search Architect',N'Builds citation-grounded retrieval systems for legal and research archives.',N'cloud_gpu',N'https://github.com/aturing-rag',N'https://huggingface.co/aturing','iamnova'),
('hinton',N'Graph Neural Network Researcher',N'Designs graph models for fraud rings, telemetry and molecule data.',N'cluster',N'https://github.com/ghinton-gnn',null,'iamnova'),
('lecun',N'Computer Vision and Edge Inference Engineer',N'Ships defect detection models to factory cameras and Jetson devices.',N'cloud_gpu',N'https://github.com/ylecun-vision',N'https://huggingface.co/ylecun','galileo'),
('ng',N'Tabular ML and Credit Risk Lead',N'Gradient boosted scoring with SHAP explainability and drift monitors.',N'consumer_gpu',N'https://github.com/andrewng-ml',null,'galileo'),
('knuth',N'Revenue BI and Analytics Engineer',N'dbt warehouses and executive dashboards that refresh in minutes.',N'none',N'https://github.com/dknuth-bi',null,'planck'),
('mccarthy',N'Multi-Agent Workflow Engineer',N'Tool-calling agents with structured outputs, guardrails and eval harnesses.',N'cloud_gpu',null,N'https://huggingface.co/jmccarthy','planck'),
('shannon',N'Legal and Clinical NER Specialist',N'Entity extraction pipelines for contracts, trials and clinical notes.',N'consumer_gpu',N'https://github.com/cshannon-ner',null,'iamnova'),
('dijkstra',N'Time-Series Forecasting Scientist',N'Hierarchical demand and load forecasts with calibrated intervals.',N'consumer_gpu',N'https://github.com/edijkstra-ts',null,'galileo'),
('bernerslee',N'Document OCR and Layout Engineer',N'Invoice, table and lab notebook parsing into validated JSON.',N'cloud_gpu',N'https://github.com/tbl-ocr',null,'planck'),
('torvalds',N'Model Quantization and Latency Expert',N'PyTorch to TensorRT and ONNX INT8 builds without accuracy loss.',N'cluster',N'https://github.com/ltorvalds-int8',N'https://huggingface.co/ltorvalds','iamnova'),
('feynman',N'Causal Inference and Experimentation Analyst',N'Uplift models and A/B readouts that hold up in the boardroom.',N'none',null,null,'galileo'),
('ritchie',N'LLM Fine-Tuning and Alignment Engineer',N'LoRA and DPO adapters for finance and legal language.',N'cluster',N'https://github.com/dritchie-lora',N'https://huggingface.co/dritchie','planck'),
('mitnick',N'Browser Automation Agent Builder',N'Headless browser agents for data entry and research tasks.',N'consumer_gpu',N'https://github.com/kmitnick-agents',null,'iamnova');

set @i=1;
select @n=max(RowNo) from @PouncerSeed;
while @i<=@n
begin
select @UserId=p.UserId,@AdminId=a.UserId,@Headline=s.Headline,@Bio=s.Bio,@Tier=s.ComputeTier,@Github=s.GithubUrl,@Hf=s.HuggingfaceUrl
from @PouncerSeed s join @People p on p.Handle=s.Handle join @People a on a.Handle=s.AdminKey where s.RowNo=@i;
exec dbo.UspActivatePouncer @UserId=@UserId,@AdminId=@AdminId,@Headline=@Headline,@Bio=@Bio,@ComputeTier=@Tier,@GithubUrl=@Github,@HuggingfaceUrl=@Hf;
set @i+=1;
end

insert into dbo.PouncerSkill(PouncerId,SkillId,Proficiency,YearsExperience,IsPrimary)
select p.UserId,s.SkillId,v.Proficiency,v.Years,v.IsPrimary
from(values
('turing',N'LangChain',5,6.0,1),('turing',N'Qdrant',5,4.0,0),('turing',N'Hugging Face Transformers',4,5.0,0),
('hinton',N'PyTorch Geometric',5,7.0,1),('hinton',N'PyTorch',5,9.0,0),
('lecun',N'YOLOv8',5,5.0,1),('lecun',N'OpenCV',5,10.0,0),('lecun',N'PyTorch',4,7.0,0),
('ng',N'XGBoost',5,8.0,1),('ng',N'scikit-learn',5,9.0,0),
('knuth',N'dbt',5,5.0,1),('knuth',N'SQL',5,12.0,0),
('mccarthy',N'LlamaIndex',5,3.5,1),('mccarthy',N'vLLM',4,2.5,0),
('shannon',N'spaCy',5,6.0,1),('shannon',N'Hugging Face Transformers',4,4.0,0),
('dijkstra',N'Prophet',5,6.0,1),('dijkstra',N'LightGBM',4,5.0,0),
('bernerslee',N'PaddleOCR',5,4.5,1),('bernerslee',N'OpenCV',4,6.0,0),
('torvalds',N'TensorRT',5,6.0,1),('torvalds',N'ONNX Runtime',5,5.5,0),('torvalds',N'PyTorch',4,7.0,0),
('feynman',N'DoWhy',5,4.0,1),('feynman',N'SQL',4,8.0,0),
('ritchie',N'PEFT LoRA',5,3.0,1),('ritchie',N'Llama 3',4,2.0,0),('ritchie',N'Hugging Face Transformers',5,5.0,0),
('mitnick',N'LlamaIndex',3,1.5,1)
) v(Handle,SkillName,Proficiency,Years,IsPrimary)
join @People p on p.Handle=v.Handle
join dbo.AiSkill s on s.SkillName=v.SkillName;

declare @ClawSeed table(ClawKey varchar(12) primary key,PouncerKey varchar(20),CatSlug nvarchar(80),Title nvarchar(120),Description nvarchar(2000),Status nvarchar(14),BasePrice decimal(12,2),Skills nvarchar(200),ClawId int null);
insert into @ClawSeed(ClawKey,PouncerKey,CatSlug,Title,Description,Status,BasePrice,Skills) values
('rag','turing',N'nlp-rag-search',N'Production RAG Pipeline with Hybrid Reranking',N'Ingestion, chunking, Qdrant indexing and a cited answer API with an evaluation report.',N'active',900,N'LangChain,Qdrant'),
('gnn','hinton',N'dl-graph-networks',N'Graph Neural Network Fraud Ring Detection',N'Node and link models over your transaction graph with an investigator feed.',N'active',1100,N'PyTorch Geometric,PyTorch'),
('defect','lecun',N'cv-defect-inspection',N'Edge Defect Detection Model with ONNX Export',N'YOLOv8 trained on your annotated images and exported for line cameras.',N'active',1000,N'YOLOv8,OpenCV'),
('churn','ng',N'ml-predictive-scoring',N'Churn and Credit Risk Scoring Pipeline',N'Feature engineering, XGBoost scoring, SHAP reports and a FastAPI endpoint.',N'active',700,N'XGBoost,scikit-learn'),
('bi','knuth',N'da-revenue-cohorts',N'Executive Revenue BI Warehouse',N'dbt models, cohort tables and metric drift alerts on your warehouse.',N'active',600,N'dbt,SQL'),
('agent','mccarthy',N'genai-agents',N'Tool-Calling Agent Workflow with Guardrails',N'Deterministic agent graph with JSON outputs, fallbacks and an eval harness.',N'active',950,N'LlamaIndex,vLLM'),
('ner','shannon',N'nlp-entity-extraction',N'Legal and Clinical Entity Extraction API',N'High-F1 extraction from PDFs and notes with a reviewer queue.',N'active',800,N'spaCy,Hugging Face Transformers'),
('forecast','dijkstra',N'ml-time-series',N'Multi-Horizon Demand Forecasting',N'Prophet and LightGBM forecasts with calibrated intervals and backtests.',N'active',750,N'Prophet,LightGBM'),
('ocr','bernerslee',N'cv-document-ocr',N'Invoice and Table OCR Extraction Service',N'PaddleOCR layout parsing that outputs schema-validated JSON.',N'active',650,N'PaddleOCR,OpenCV'),
('int8','torvalds',N'dl-model-optimization',N'PyTorch to TensorRT INT8 Latency Cut',N'Calibrated INT8 builds that cut GPU inference cost, with a regression report.',N'active',1200,N'TensorRT,ONNX Runtime'),
('uplift','feynman',N'da-causal-experiments',N'Uplift Modeling and A/B Test Readout',N'Causal effect estimates and a decision memo your board can audit.',N'active',550,N'DoWhy,SQL'),
('lora','ritchie',N'genai-lora-tuning',N'Domain LoRA Fine-Tune with Eval Suite',N'Supervised fine-tuning plus DPO alignment on your corpus with reproducible weights.',N'active',1300,N'PEFT LoRA,Llama 3'),
('browser','mitnick',N'genai-agents',N'Autonomous Browser Agent Builds',N'Headless browser agents for repetitive web data entry.',N'active',500,N'LlamaIndex'),
('audit','turing',N'nlp-rag-search',N'Semantic Search Relevance Audit',N'Judged query set, nDCG baseline and a ranked fix list.',N'draft',400,N'Qdrant'),
('features','ng',N'ml-predictive-scoring',N'Feature Store Setup for Tabular Models',N'Point-in-time correct feature tables with backfills.',N'pending_review',500,N'scikit-learn'),
('clause','shannon',N'nlp-entity-extraction',N'Contract Clause Classifier',N'Clause type tagging for MSAs and NDAs with confidence scores.',N'paused',450,N'spaCy');

insert into dbo.FileAsset(OwnerUserId,OriginalName,MimeType,SizeBytes,StorageKey,Sha256,ScanStatus,ScannedAt)
select p.UserId,concat(c.ClawKey,N'-cover.png'),N'image/png',180000+len(c.Title)*1000,concat(N'claws/',c.ClawKey,N'/cover.png'),convert(char(64),hashbytes('SHA2_256',concat(N'claws/',c.ClawKey,N'/cover.png')),2),N'clean',sysutcdatetime()
from @ClawSeed c join @People p on p.Handle=c.PouncerKey where c.Status<>N'draft';
declare @ClawMap table(ClawId int,Title nvarchar(120));
insert into dbo.Claw(PouncerId,CategoryId,Title,Description,Status,CoverFileId,PublishedAt)
output inserted.ClawId,inserted.Title into @ClawMap(ClawId,Title)
select p.UserId,cat.CategoryId,c.Title,c.Description,c.Status,f.FileId,iif(c.Status in(N'draft',N'pending_review'),null,sysutcdatetime())
from @ClawSeed c
join @People p on p.Handle=c.PouncerKey
join dbo.AiCategory cat on cat.Slug=c.CatSlug
left join dbo.FileAsset f on f.StorageKey=concat(N'claws/',c.ClawKey,N'/cover.png');
update c set ClawId=m.ClawId from @ClawSeed c join @ClawMap m on m.Title=c.Title;

insert into dbo.ClawPackage(ClawId,Tier,PackageName,Description,Price,IncludedComputeAllowance,DeliveryDays,RevisionsIncluded,LatencyTargetMs,AccuracyTarget)
select c.ClawId,t.Tier,t.PackageName,t.Description,round(c.BasePrice*t.PriceFactor,0),round(c.BasePrice*t.ComputeFactor,0),t.Days,t.Revisions,t.LatencyMs,t.Accuracy
from @ClawSeed c
cross join(values
(N'basic',N'Prototype',N'Baseline model, evaluation report and a Docker inference script.',1.0,0.05,7,1,250,88.00),
(N'standard',N'Production',N'Tuned model, REST API, unit tests and monitoring hooks.',2.0,0.10,14,2,120,93.50),
(N'premium',N'Enterprise',N'Distributed training, quantized artifacts, CI/CD and 30 days of tuning.',4.0,0.20,21,4,45,97.00)
) t(Tier,PackageName,Description,PriceFactor,ComputeFactor,Days,Revisions,LatencyMs,Accuracy);

insert into dbo.ClawSkill(ClawId,SkillId)
select c.ClawId,s.SkillId from @ClawSeed c cross apply string_split(c.Skills,N',') x join dbo.AiSkill s on s.SkillName=trim(x.value);

insert into dbo.Wallet(WalletKind) values(N'escrow'),(N'gateway_clearing'),(N'platform_revenue');

declare @Hunt table(HuntNo int primary key,ClientKey varchar(20),CatSlug nvarchar(80),Title nvarchar(150),Brief nvarchar(3000),Sensitivity nvarchar(16),Budget decimal(12,2),ComputeBudget decimal(12,2),DeadlineDays int,Reqs nvarchar(max),Skills nvarchar(400),Route varchar(10),AttachName nvarchar(200),AttachKind nvarchar(18),ProjectId int null);
insert into @Hunt(HuntNo,ClientKey,CatSlug,Title,Brief,Sensitivity,Budget,ComputeBudget,DeadlineDays,Reqs,Skills,Route,AttachName,AttachKind) values
(1,'gates',N'nlp-rag-search',N'Contract Clause Retrieval for Litigation Teams',N'Redmond Legal Cloud needs cited answers over 1.2M contract clauses so associates can find precedent in seconds. Data stays under NDA.',N'confidential_nda',4800,600,60,
N'[{"RequirementText":"Index 1.2M clauses with hybrid vector and keyword search","AcceptanceMetric":"Recall@5 >= 95%"},{"RequirementText":"Answer API returns clause citations","AcceptanceMetric":"p95 latency <= 300 ms"}]',N'LangChain,Qdrant,~Hugging Face Transformers','award',N'clause-corpus-schema.pdf',N'schema_spec'),
(2,'glenn',N'nlp-entity-extraction',N'Clinical Note Entity Extraction',N'Friendship Health Systems wants medications, dosages and adverse events pulled from de-identified clinical notes for pharmacovigilance.',N'confidential_nda',3600,300,60,
N'[{"RequirementText":"Extract nine clinical entity types","AcceptanceMetric":"Entity F1 >= 0.93"},{"RequirementText":"Run on-premise with no data egress","AcceptanceMetric":"Offline inference only"}]',N'spaCy,Hugging Face Transformers','award',N'annotation-guidelines.pdf',N'brief'),
(3,'buffett',N'ml-predictive-scoring',N'Small Business Credit Default Model',N'Omaha Risk Partners needs a 12-month default score for small business loans with reason codes regulators accept.',N'confidential_nda',3000,200,60,
N'[{"RequirementText":"Score the 2025 holdout loan book","AcceptanceMetric":"AUC-ROC >= 0.95"},{"RequirementText":"Reason codes for every decline","AcceptanceMetric":"SHAP top 3 per score"}]',N'XGBoost,scikit-learn','award',N'loan-book-sample.csv',N'sample_dataset'),
(4,'ford',N'cv-defect-inspection',N'Paint Defect Inspection on the Assembly Line',N'River Rouge Motor Works wants paint runs, dust nibs and orange peel caught at line speed from six existing cameras.',N'internal',4200,700,75,
N'[{"RequirementText":"Detect five paint defect classes","AcceptanceMetric":"mAP50 >= 97%"},{"RequirementText":"Inference at line speed on Jetson Orin","AcceptanceMetric":"<= 15 ms per frame"}]',N'YOLOv8,OpenCV,~PyTorch','award',N'camera-layout.pdf',N'brief'),
(5,'gagarin',N'ml-time-series',N'Port Container Demand Forecast',N'Vostok Freight Logistics needs weekly container demand by port for 26 weeks to plan empty repositioning.',N'internal',2600,150,60,
N'[{"RequirementText":"Weekly forecasts for 40 ports","AcceptanceMetric":"MAPE <= 8%"},{"RequirementText":"80% and 95% prediction intervals","AcceptanceMetric":"Calibration within 3 pts"}]',N'Prophet,LightGBM','award',N'port-volume-history.csv',N'sample_dataset'),
(6,'jobs',N'da-revenue-cohorts',N'Store Cohort Revenue Dashboard',N'Cupertino Retail Labs wants daily cohort revenue and repeat purchase rates by store, built on its own warehouse.',N'public',1800,50,45,
N'[{"RequirementText":"dbt models for orders and cohorts","AcceptanceMetric":"All tests pass in CI"},{"RequirementText":"Dashboard refresh under five minutes","AcceptanceMetric":"Refresh <= 5 min"}]',N'dbt,SQL','award',N'kpi-definitions.pdf',N'brief'),
(7,'newton',N'genai-lora-tuning',N'Earnings Call Analyst LoRA Adapter',N'Principia Capital Group wants an adapter that answers numeric questions about earnings call transcripts with cited figures.',N'internal',5200,900,75,
N'[{"RequirementText":"Improve FinQA over the base model","AcceptanceMetric":"+10 pts or more"},{"RequirementText":"Deliver weights and the training recipe","AcceptanceMetric":"Reproducible within 1 pt"}]',N'PEFT LoRA,Llama 3,~Hugging Face Transformers','award',N'transcript-sample.pdf',N'sample_dataset'),
(8,'aldrin',N'dl-graph-networks',N'Satellite Telemetry Anomaly Graph',N'Eagle Orbital Analytics wants to predict failing links between subsystems from telemetry graphs before alarms fire.',N'public',3900,500,60,
N'[{"RequirementText":"Link prediction on the subsystem graph","AcceptanceMetric":"AUC >= 0.90"},{"RequirementText":"Alert lead time over six hours","AcceptanceMetric":"Median lead >= 6 h"}]',N'PyTorch Geometric,PyTorch','award',N'telemetry-schema.pdf',N'schema_spec'),
(9,'armstrong',N'dl-model-optimization',N'Robot Arm Vision Model Quantization',N'Tranquility Robotics needs its grasp detection model cut to INT8 for Jetson cell controllers without losing grasp success.',N'internal',6000,800,90,
N'[{"RequirementText":"INT8 accuracy within 1 pt of FP32","AcceptanceMetric":"Delta <= 1.0 pt"},{"RequirementText":"Latency under 10 ms on the cell controller","AcceptanceMetric":"<= 10 ms"}]',N'TensorRT,ONNX Runtime,PyTorch','award',N'grasp-model-card.pdf',N'brief'),
(10,'davinci',N'cv-document-ocr',N'Lab Notebook OCR and Table Parsing',N'Vitruvian BioDesign wants handwritten lab notebook tables turned into structured records for its regulated assay archive.',N'regulated',2800,200,60,
N'[{"RequirementText":"Parse tables from scanned notebook pages","AcceptanceMetric":"Cell accuracy >= 97%"},{"RequirementText":"Process all data inside the client VPC","AcceptanceMetric":"No data egress"}]',N'PaddleOCR,OpenCV','award',N'notebook-scans-sample.pdf',N'sample_dataset'),
(11,'tesla',N'genai-agents',N'Grid Outage Triage Agent',N'Wardenclyffe Energy Grid wants an agent that reads outage tickets, checks SCADA status and drafts crew dispatches.',N'public',3400,400,45,
N'[{"RequirementText":"Assign the correct triage category","AcceptanceMetric":"Accuracy >= 90%"},{"RequirementText":"Log every action with its tool calls","AcceptanceMetric":"100% traceable"}]',N'LlamaIndex,vLLM','award',N'ticket-taxonomy.pdf',N'brief'),
(12,'picasso',N'nlp-rag-search',N'Art Archive Semantic Search',N'Guernica Media Studio wants curators to search 200k artwork records by style, period and description.',N'public',2200,200,45,
N'[{"RequirementText":"Search by natural language description","AcceptanceMetric":"nDCG@10 >= 0.85"},{"RequirementText":"Filters for period and medium","AcceptanceMetric":"Facet accuracy 100%"}]',N'Qdrant,LangChain','award',N'archive-fields.pdf',N'schema_spec'),
(13,'buffett',N'da-causal-experiments',N'Pricing Experiment Uplift Study',N'Omaha Risk Partners wants the causal effect of a fee change measured from a staggered rollout.',N'public',1600,0,45,
N'[{"RequirementText":"Effect estimate with a confidence interval","AcceptanceMetric":"95% CI reported"},{"RequirementText":"Decision memo for the pricing committee","AcceptanceMetric":"Memo delivered"}]',N'DoWhy,SQL','award',N'rollout-calendar.csv',N'sample_dataset'),
(14,'tesla',N'ml-time-series',N'Substation Load Forecast',N'Wardenclyffe Energy Grid wants 15-minute load forecasts for 120 substations for the next seven days.',N'internal',2400,150,45,
N'[{"RequirementText":"Forecast load for 120 substations","AcceptanceMetric":"MAPE <= 5%"},{"RequirementText":"Document the retraining job","AcceptanceMetric":"Runbook delivered"}]',N'Prophet,LightGBM','award',N'substation-list.csv',N'sample_dataset'),
(15,'armstrong',N'cv-defect-inspection',N'Weld Seam Inspection Model',N'Tranquility Robotics needs weld porosity and undercut detection on its robot cells.',N'public',3800,400,60,
N'[{"RequirementText":"Detect porosity and undercut","AcceptanceMetric":"Recall >= 95%"},{"RequirementText":"Run on existing cell cameras","AcceptanceMetric":"<= 20 ms per frame"}]',N'YOLOv8,OpenCV','open',N'weld-defect-examples.pdf',N'sample_dataset'),
(16,'jobs',N'genai-agents',N'Customer Returns Support Agent',N'Cupertino Retail Labs wants an agent that handles return requests end to end with order lookups and label creation.',N'public',2900,300,60,
N'[{"RequirementText":"Resolve returns without human handoff","AcceptanceMetric":"Containment >= 70%"},{"RequirementText":"Never refund beyond policy limits","AcceptanceMetric":"0 policy breaches in eval"}]',N'LlamaIndex,vLLM','open',N'returns-policy.pdf',N'brief'),
(17,'newton',N'da-causal-experiments',N'Portfolio Rebalancing Causal Study',N'Principia Capital Group wanted to test whether advisor nudges change client rebalancing behavior.',N'public',2000,0,45,
N'[{"RequirementText":"Effect of nudges on rebalancing rate","AcceptanceMetric":"95% CI reported"}]',N'DoWhy','cancel',N'study-outline.pdf',N'brief'),
(18,'aldrin',N'nlp-entity-extraction',N'Mission Log Entity Tagging',N'Eagle Orbital Analytics is scoping entity tagging for 30 years of mission logs.',N'internal',2500,100,90,
N'[{"RequirementText":"Tag spacecraft, subsystems and anomalies","AcceptanceMetric":"F1 >= 0.90"}]',N'spaCy,~Hugging Face Transformers','draft',N'log-excerpt.pdf',N'sample_dataset'),
(19,'gates',N'ml-predictive-scoring',N'Cloud Subscription Churn Score',N'Redmond Legal Cloud wants a monthly churn score for 60k firm accounts so its success team calls the right customers first.',N'internal',2700,150,60,
N'[{"RequirementText":"Score every active account monthly","AcceptanceMetric":"AUC-ROC >= 0.88"},{"RequirementText":"Top three drivers per account","AcceptanceMetric":"SHAP reasons on 100% of scores"}]',N'XGBoost,~scikit-learn','open',N'account-fields.pdf',N'schema_spec'),
(20,'tesla',N'ml-time-series',N'Wind Farm Output Forecast',N'Wardenclyffe Energy Grid needs hourly output forecasts for 14 wind farms three days ahead to plan reserve capacity.',N'internal',3100,250,75,
N'[{"RequirementText":"Hourly forecasts 72 hours ahead","AcceptanceMetric":"MAPE <= 9%"},{"RequirementText":"Retrain nightly from SCADA history","AcceptanceMetric":"Job runs under 30 min"}]',N'LightGBM,~Prophet','open',N'turbine-history.csv',N'sample_dataset'),
(21,'glenn',N'nlp-rag-search',N'Clinical Guideline Answer Desk',N'Friendship Health Systems wants nurses to ask questions over 8k internal care guidelines and get cited answers.',N'confidential_nda',3900,350,60,
N'[{"RequirementText":"Cited answers over all guideline PDFs","AcceptanceMetric":"Recall@5 >= 93%"},{"RequirementText":"Refuse when no guideline applies","AcceptanceMetric":"0 uncited answers in eval"}]',N'LangChain,Qdrant','open',N'guideline-index.pdf',N'brief'),
(22,'buffett',N'nlp-entity-extraction',N'Loan Covenant Extraction',N'Omaha Risk Partners wants covenant terms, thresholds and dates pulled from 25k commercial loan agreements.',N'confidential_nda',3300,200,60,
N'[{"RequirementText":"Extract twelve covenant fields","AcceptanceMetric":"Field F1 >= 0.92"},{"RequirementText":"Link every value to its source page","AcceptanceMetric":"100% traceable"}]',N'spaCy,Hugging Face Transformers','open',N'covenant-glossary.pdf',N'brief'),
(23,'armstrong',N'dl-model-optimization',N'Pick and Place Model Distillation',N'Tranquility Robotics wants its pick and place vision model distilled to run on older cell controllers.',N'internal',4400,600,75,
N'[{"RequirementText":"Distilled model within 1.5 pts of the teacher","AcceptanceMetric":"Delta <= 1.5 pts"},{"RequirementText":"Run on the legacy controller","AcceptanceMetric":"<= 25 ms per frame"}]',N'PyTorch,ONNX Runtime,~TensorRT','open',N'controller-spec.pdf',N'brief'),
(24,'gagarin',N'dl-graph-networks',N'Shipping Route Delay Graph',N'Vostok Freight Logistics wants to predict which port to port legs will run late from its route network.',N'public',3600,400,60,
N'[{"RequirementText":"Predict delay risk per route leg","AcceptanceMetric":"AUC >= 0.87"},{"RequirementText":"Daily refresh before the planning call","AcceptanceMetric":"Ready by 06:00 UTC"}]',N'PyTorch Geometric,PyTorch','open',N'route-graph-sample.csv',N'sample_dataset'),
(25,'picasso',N'da-revenue-cohorts',N'Gallery Collector Cohorts',N'Guernica Media Studio wants repeat purchase and lifetime value by collector cohort across its three galleries.',N'public',1700,40,45,
N'[{"RequirementText":"Cohort marts for sales and collectors","AcceptanceMetric":"All dbt tests pass"},{"RequirementText":"Monthly lifetime value by cohort","AcceptanceMetric":"Matches finance within 1%"}]',N'dbt,SQL','open',N'sales-export.csv',N'sample_dataset'),
(26,'davinci',N'da-causal-experiments',N'Lab Kit Pricing Experiment',N'Vitruvian BioDesign wants the causal effect of bundle pricing on reorder rates from a regional rollout.',N'public',1900,0,45,
N'[{"RequirementText":"Effect estimate with a confidence interval","AcceptanceMetric":"95% CI reported"},{"RequirementText":"Refutation tests on the estimate","AcceptanceMetric":"Three tests passed"}]',N'DoWhy,~SQL','open',N'rollout-regions.csv',N'sample_dataset'),
(27,'newton',N'genai-lora-tuning',N'Research Note Style Adapter',N'Principia Capital Group wants an adapter that drafts research notes in its house style with every figure cited.',N'internal',4600,700,75,
N'[{"RequirementText":"Match house style in blind review","AcceptanceMetric":"Analysts prefer it 70%+"},{"RequirementText":"Deliver weights and the training recipe","AcceptanceMetric":"Reproducible within 1 pt"}]',N'PEFT LoRA,Llama 3','open',N'style-guide.pdf',N'brief'),
(28,'ford',N'cv-document-ocr',N'Supplier Invoice OCR',N'River Rouge Motor Works wants line items read from 40k scanned supplier invoices a month.',N'internal',2600,150,60,
N'[{"RequirementText":"Extract header and line item fields","AcceptanceMetric":"Field accuracy >= 98%"},{"RequirementText":"Flag low confidence pages for review","AcceptanceMetric":"Precision >= 95%"}]',N'PaddleOCR,OpenCV','open',N'invoice-samples.pdf',N'sample_dataset');

declare @Bid table(BidNo int identity(1,1) primary key,HuntNo int,PouncerKey varchar(20),Labor decimal(12,2),ComputeCost decimal(12,2),Days int,Letter nvarchar(2000),Outcome varchar(12));
insert into @Bid(HuntNo,PouncerKey,Labor,ComputeCost,Days,Letter,Outcome) values
(1,'turing',4500,500,21,N'I built a 1.2M clause legal RAG engine with 96% Recall@5. I will reuse its hybrid reranker and build the eval set with your associates.','win'),
(1,'shannon',4700,450,24,N'My NER pipeline can tag clause types before indexing, which sharpens retrieval on long contracts.','lose'),
(2,'shannon',3400,250,18,N'I shipped a clinical trial entity extractor at 0.946 F1 and can run it fully on your servers.','win'),
(2,'turing',3500,300,20,N'I can pair retrieval with extraction so reviewers see the source sentence for every entity.','lose'),
(3,'ng',2900,150,14,N'My fraud ensemble scores at 0.978 AUC in production. I will map SHAP reason codes to your adverse action notices.','win'),
(3,'feynman',3000,100,16,N'I would add a causal check so the score does not lean on proxies for protected classes.','lose'),
(4,'lecun',4000,650,24,N'My PCB solder detector runs at 98.1% mAP50 in 11 ms on Orin. Same pipeline, your defect classes.','win'),
(4,'bernerslee',3900,600,26,N'I can add VIN plate OCR so every defect is tied to the right body.','lose'),
(5,'dijkstra',2500,120,14,N'Hierarchical Prophet plus LightGBM, reconciled across ports. My last SKU forecaster hit 6.8% MAPE.','win'),
(5,'ng',2600,100,15,N'Gradient boosted model with port features and weather covariates.','lose'),
(6,'knuth',1750,40,10,N'Your KPI sheet maps cleanly to four dbt marts with tests on every cohort metric.','win'),
(6,'feynman',1800,30,12,N'I can add holdout stores so the dashboard shows causal lift, not just trends.','lose'),
(7,'ritchie',5000,850,25,N'My finance LoRA adapter gained 14 points on FinQA. I will ship the recipe so your team can retrain each quarter.','win'),
(7,'mccarthy',4900,700,22,N'An agent with a calculator tool may beat fine-tuning on numeric questions; I can test both.','lose'),
(8,'hinton',3700,450,20,N'Temporal graph networks fit this well; I have shipped link prediction over similar relational graphs.','win'),
(8,'torvalds',3800,400,21,N'I can make the model run on the ground station CPU with INT8.','lose'),
(9,'torvalds',5600,700,45,N'I cut ViT latency 4x with INT8 calibration. Two milestones: calibration report, then the TensorRT build.','win'),
(10,'bernerslee',2700,180,30,N'My invoice parser reaches 99.1% field accuracy; handwriting needs a tuned recognizer, which is in my plan.','win'),
(11,'mccarthy',3200,350,16,N'My SQL analyst swarm reaches 91.5% execution accuracy with full tool logs. Same guardrail pattern here.','win'),
(12,'turing',2100,150,12,N'Hybrid search with style embeddings; I will build the judged query set with your curators.','win'),
(13,'feynman',1500,0,10,N'Staggered difference-in-differences with DoWhy refutation tests and a two-page memo.','win'),
(14,'dijkstra',2300,120,14,N'LightGBM with weather and calendar features, backtested on two summers of load.','win'),
(15,'lecun',3600,350,20,N'Same pipeline as the River Rouge paint line, retrained on weld imagery.','submitted'),
(15,'bernerslee',3500,300,22,N'I can pair seam detection with plate ID OCR for full traceability.','shortlisted'),
(15,'mitnick',2900,200,10,N'Fast turnaround with a browser agent that labels your images for you.','submitted'),
(16,'mccarthy',2800,250,18,N'Guardrailed agent with order and label tools plus a full eval harness.','withdrawn'),
(16,'ritchie',3100,300,20,N'A small model tuned on your past tickets keeps answers inside policy.','submitted'),
(16,'mitnick',2400,150,8,N'Browser agent clicks through your admin panel, so no API work is needed.','submitted');

declare @Work table(RowNo int identity(1,1) primary key,WorkKey varchar(6) unique,Route varchar(10),Extra nvarchar(14),Deliverable nvarchar(200),DeliveryNote nvarchar(1500),Opener varchar(8),Reason nvarchar(1000),Resolution nvarchar(18),AdminKey varchar(20),RulingNote nvarchar(1000),PouncerStars tinyint,PouncerReview nvarchar(1500),ClientStars tinyint,ClientReview nvarchar(1500),TrophyHeadline nvarchar(160),MetricLabel nvarchar(60),MetricValue nvarchar(40),EngagementId int,ClientId int,PouncerId int);
insert into @Work(WorkKey,Route,Extra,Deliverable,DeliveryNote,Opener,Reason,Resolution,AdminKey,RulingNote,PouncerStars,PouncerReview,ClientStars,ClientReview,TrophyHeadline,MetricLabel,MetricValue) values
('H1','complete',null,N'clause-search-api.zip',N'Hybrid index, reranker and cited answer API. Recall@5 96.4% on held-out associate queries.',null,null,null,null,null,5,N'Associates find precedent in seconds and the citations are always right.',5,N'Clear evaluation queries and quick sign-off.',N'Cited contract search across 1.2M clauses',N'Recall@5',N'96.4%'),
('H2','complete',null,N'clinical-ner-model.zip',N'Nine entity types at 0.946 F1 on the gold set; runs offline on CPU.',null,null,null,null,null,5,N'Precise, careful with PHI, and documented every label decision.',5,N'Gold annotations were excellent.',N'Clinical entity extraction at 0.946 F1',N'Entity F1',N'0.946'),
('H3','complete',null,N'credit-default-xgb.zip',N'Holdout AUC 0.978 with SHAP reason codes and a model risk memo.',null,null,null,null,null,5,N'Passed our model risk review on the first pass.',4,N'Fast decisions, though the data dictionary had gaps early on.',N'Credit default scoring at 0.978 AUC',N'AUC-ROC',N'0.978'),
('H4','complete',N'ip_assignment',N'paint-defect-yolov8.onnx',N'mAP50 98.1% at 11 ms per frame on Orin across all six cameras.',null,null,null,null,null,5,N'Caught defects our inspectors missed on night shift.',5,N'Line access was well organized.',N'Paint defect inspection at line speed',N'mAP50 at 11 ms',N'98.1%'),
('H5','complete',N'ip_assignment',N'port-forecast-pipeline.zip',N'26-week forecasts for 40 ports, MAPE 6.8% on the last two quarters.',null,null,null,null,null,5,N'Repositioning costs dropped in the first month.',5,N'Clean history files and quick answers.',N'Port demand forecast at 6.8% MAPE',N'MAPE',N'6.8%'),
('H6','complete',N'ip_assignment',N'cohort-dbt-project.zip',N'Four marts, 62 dbt tests, dashboard refresh in 4 minutes.',null,null,null,null,null,4,N'Solid models; the first refresh ran long until indexes were added.',5,N'Clear KPI definitions.',N'Store cohort dashboard refreshed in 4 minutes',N'Refresh time',N'4 min'),
('H7','complete',N'ip_assignment',N'earnings-lora-adapter.zip',N'Adapter gains 14.2 points on FinQA; the recipe reproduces within 0.4 points.',null,null,null,null,null,5,N'Analysts trust the cited figures and the recipe reran cleanly.',5,N'Well curated transcripts.',N'Earnings call adapter with +14.2 FinQA',N'FinQA gain',N'+14.2 pts'),
('H8','complete',N'ip_assignment',N'telemetry-gnn.zip',N'Link prediction AUC 0.931 with a median 9-hour alert lead.',null,null,null,null,null,5,N'We caught two reaction wheel faults early.',4,N'Telemetry access took a week to arrange.',N'Telemetry fault prediction at 0.931 AUC',N'Link AUC',N'0.931'),
('H9','partial',null,N'int8-calibration-report.pdf',N'INT8 calibration on 5k grasp frames; accuracy delta 0.6 pts.',null,null,null,null,null,null,null,null,null,null,null,null),
('H10','dispute',null,N'notebook-parser-v1.zip',N'Parser v1 with handwriting recognizer; 95.2% cell accuracy on the sample.','client',N'Cell accuracy is 95.2%, below the 97% agreed in the Hunt requirements.',null,null,null,null,null,null,null,null,null,null),
('H11','dispute',null,N'outage-triage-agent.zip',N'Agent triages at 91.5% on 400 historical tickets with a full tool log.','pouncer',N'Delivery was submitted 12 days ago with all acceptance tests passing and the Client has not responded.',N'release_to_pouncer','vonneumann',N'Acceptance tests in the delivery match the Hunt requirements. The Client did not respond within the review window.',4,N'The agent works well; we were slow to review.',3,N'Went quiet after delivery.',N'Outage triage agent at 91.5% accuracy',N'Triage accuracy',N'91.5%'),
('H12','complete',null,N'art-archive-search.zip',N'Hybrid search over 200k records, nDCG@10 0.88 on curator queries.',null,null,null,null,null,5,N'Curators use it every day.',5,N'Great curator involvement.',N'Art archive search at 0.88 nDCG',N'nDCG@10',N'0.88'),
('H13','dispute',null,null,null,'client',N'No delivery or status update was received by the agreed due date.',N'full_refund','sagan',N'No delivery was submitted before the due date. Full refund including the trust fee.',null,null,null,null,null,null,null),
('H14','dispute',null,N'substation-forecast.zip',N'Forecasts for 120 substations; MAPE 6.1% overall.','client',N'MAPE is 6.1% against the 5% agreed. The runbook is complete.',N'split','faraday',N'Runbook and pipeline delivered; accuracy target missed. 40% of escrow refunded, balance released.',null,null,null,null,null,null,null),
('CO1','complete',N'sow',N'customs-rag-pipeline.zip',N'Qdrant index over 400k documents with cited answers; Recall@5 95.1%.',null,null,null,null,null,5,N'Our ops desk answers customs questions in minutes.',5,N'Clear scope and fast feedback.',null,null,null),
('CO2','complete',N'sow',N'advisory-churn-model.zip',N'XGBoost churn model, AUC 0.91, SHAP report and FastAPI endpoint.',null,null,null,null,null,5,N'The retention team prioritizes calls with it daily.',5,N'Good data access.',null,null,null),
('CO3','complete',N'sow',N'maintenance-ticket-agent.zip',N'Agent files tickets from cell logs with JSON outputs and fallbacks.',null,null,null,null,null,5,N'Saves our technicians an hour a shift.',null,null,null,null,null),
('CO4','complete',N'sow',N'court-filing-ocr.zip',N'Layout parser at 99.1% field accuracy on 500 sampled filings.',null,null,null,null,null,4,N'Accurate; a few rotated scans needed a second pass.',5,N'Well organized sample set.',null,null,null),
('CO5','dispute',null,N'insulator-crack-detector.onnx',N'mAP50 96.3% on 2k drone frames.','pouncer',N'The model meets the package accuracy target and the Client has not reviewed the delivery in 10 days.',N'release_to_pouncer','leibniz',N'The delivery meets the Standard package targets. Released to the Pouncer.',4,N'Good model; we were slow to review.',null,null,null,null,null),
('CO6','dispute',null,null,null,'client',N'The Pouncer did not start work after funds were held in escrow.',N'full_refund','vonneumann',N'No work was delivered. Full refund including the trust fee.',null,null,null,null,null,null,null),
('CO7','dispute',null,null,null,'client',N'The decision memo was never delivered and the due date passed.',N'full_refund','sagan',N'No delivery on record. Full refund including the trust fee.',null,null,null,null,null,null,null),
('CO8','dispute',null,N'manual-part-ner.zip',N'Part number extraction at 0.89 F1 on 300 manual pages.','client',N'F1 is 0.89 against the 0.935 package target.',N'split','faraday',N'Most of the scope was delivered; accuracy is short of target. 40% of escrow refunded.',null,null,null,null,null,null,null),
('CO9','review',null,N'paint-model-int8.engine',N'INT8 engine at 7.9 ms; accuracy delta 1.4 pts.','client',N'Accuracy dropped 1.4 points; the Premium package allows 0.5.',null,'galileo',null,null,null,null,null,null,null,null),
('CO12','dispute',null,N'icu-bed-forecast.zip',N'Weekly forecasts for 14 hospitals, MAPE 7.2%, intervals calibrated.','pouncer',N'All package deliverables were submitted and the Client has not responded for 9 days.',N'release_to_pouncer','iamnova',N'Deliverables match the Standard package. Released to the Pouncer.',4,N'Useful forecasts; the review delay was on our side.',4,N'Slow to respond, but fair.',null,null,null);

set @i=1;
select @n=max(HuntNo) from @Hunt;
while @i<=@n
begin
select @ClientId=p.UserId,@CatId=c.CategoryId,@Title=h.Title,@Brief=h.Brief,@Sens=h.Sensitivity,@Budget=h.Budget,@ComputeBudget=h.ComputeBudget,@Deadline=dateadd(day,h.DeadlineDays,cast(sysutcdatetime() as date)),@Reqs=h.Reqs,@SkillCsv=h.Skills,@HuntPlan=h.Route,@AttachName=h.AttachName,@AttachKind=h.AttachKind
from @Hunt h join @People p on p.Handle=h.ClientKey join dbo.AiCategory c on c.Slug=h.CatSlug where h.HuntNo=@i;
set @OrgId=(select OrganizationId from dbo.OrgMember where ClientId=@ClientId and OrgRole=N'owner');
set @Skills=(select s.SkillId,iif(left(trim(x.value),1)=N'~',N'preferred',N'required') as Importance from string_split(@SkillCsv,N',') x join dbo.AiSkill s on s.SkillName=replace(trim(x.value),N'~',N'') for json path);
set @SpecRef=concat('675c2a9e4b1f0a',right(concat('0000000000',@i),10));
if @HuntPlan='draft'
begin
insert into dbo.Project(ClientId,OrganizationId,CategoryId,Title,Description,DataSensitivity,NdaRequired,BudgetLabor,CloudComputeBudget,DeadlineDate,AiSpecRef)
values(@ClientId,@OrgId,@CatId,@Title,@Brief,@Sens,iif(@Sens in(N'confidential_nda',N'regulated'),1,0),@Budget,@ComputeBudget,@Deadline,@SpecRef);
set @ProjectId=scope_identity();
insert into dbo.ProjectRequirement(ProjectId,ReqNo,RequirementText,IsMandatory,AcceptanceMetric)
select @ProjectId,row_number() over(order by cast(r.[key] as int)),j.RequirementText,coalesce(j.IsMandatory,1),j.AcceptanceMetric
from openjson(@Reqs) r cross apply openjson(r.value) with(RequirementText nvarchar(500),IsMandatory bit,AcceptanceMetric nvarchar(120)) j;
insert into dbo.ProjectSkill(ProjectId,SkillId,Importance) select @ProjectId,SkillId,Importance from openjson(@Skills) with(SkillId int,Importance nvarchar(10));
end
else
begin
exec dbo.UspPublishProject @ClientId=@ClientId,@OrganizationId=@OrgId,@CategoryId=@CatId,@Title=@Title,@Description=@Brief,@DataSensitivity=@Sens,@NdaRequired=0,@BudgetLabor=@Budget,@CloudComputeBudget=@ComputeBudget,@PositionsNeeded=1,@DeadlineDate=@Deadline,@AiSpecRef=@SpecRef,@RequirementsJson=@Reqs,@SkillsJson=@Skills;
set @ProjectId=(select max(ProjectId) from dbo.Project where ClientId=@ClientId);
end
update @Hunt set ProjectId=@ProjectId where HuntNo=@i;
set @FileKey=concat(N'hunts/p',@ProjectId,N'/',@AttachName);
insert into dbo.FileAsset(OwnerUserId,OriginalName,MimeType,SizeBytes,StorageKey,Sha256,ScanStatus,ScannedAt)
values(@ClientId,@AttachName,iif(@AttachName like N'%.csv',N'text/csv',N'application/pdf'),65536+abs(checksum(@FileKey))%4194304,@FileKey,convert(char(64),hashbytes('SHA2_256',@FileKey),2),N'clean',sysutcdatetime());
insert into dbo.ProjectAttachment(ProjectId,FileId,AttachmentKind) values(@ProjectId,scope_identity(),@AttachKind);
set @b=(select min(BidNo) from @Bid where HuntNo=@i);
while @b is not null
begin
select @PouncerId=p.UserId,@Labor=b.Labor,@Compute=b.ComputeCost,@Days=b.Days,@Letter=b.Letter,@Outcome=b.Outcome from @Bid b join @People p on p.Handle=b.PouncerKey where b.BidNo=@b;
exec dbo.UspSubmitProposal @ProjectId=@ProjectId,@PouncerId=@PouncerId,@CoverLetter=@Letter,@ProposedLabor=@Labor,@EstimatedComputeCost=@Compute,@DeliveryDays=@Days;
if @Outcome in('shortlisted','withdrawn') update dbo.Proposal set Status=@Outcome,DecidedAt=iif(@Outcome='withdrawn',sysutcdatetime(),null) where ProjectId=@ProjectId and PouncerId=@PouncerId;
set @b=(select min(BidNo) from @Bid where HuntNo=@i and BidNo>@b);
end
set @ProposalId=(select pr.ProposalId from @Bid b join @People p on p.Handle=b.PouncerKey join dbo.Proposal pr on pr.ProjectId=@ProjectId and pr.PouncerId=p.UserId where b.HuntNo=@i and b.Outcome='win');
if @ProposalId is not null
begin
exec dbo.UspAcceptProposal @ProposalId=@ProposalId,@ClientId=@ClientId;
update w set EngagementId=e.EngagementId,ClientId=e.ClientId,PouncerId=e.PouncerId
from @Work w join dbo.ProjectAssignment pa on pa.ProposalId=@ProposalId join dbo.Engagement e on e.EngagementId=pa.EngagementId
where w.WorkKey=concat('H',@i);
end
if @HuntPlan='cancel' update dbo.Project set Status=N'cancelled' where ProjectId=@ProjectId;
set @i+=1;
end

declare @Order table(OrderNo int identity(1,1) primary key,WorkKey varchar(6),ClawKey varchar(12),Tier nvarchar(10),ClientKey varchar(20),Intake nvarchar(1000));
insert into @Order(WorkKey,ClawKey,Tier,ClientKey,Intake) values
('CO1','rag',N'premium','gagarin',N'Index 400k shipping contracts and customs rulings for our ops desk.'),
('CO2','churn',N'standard','newton',N'Score churn risk for 80k advisory accounts.'),
('CO3','agent',N'basic','armstrong',N'Agent that files maintenance tickets from robot cell logs.'),
('CO4','ocr',N'standard','gates',N'Extract tables from 20k court filings.'),
('CO5','defect',N'standard','tesla',N'Detect insulator cracks from drone imagery.'),
('CO6','bi',N'basic','picasso',N'Sales dashboard for gallery shows.'),
('CO7','uplift',N'basic','davinci',N'Measure the uplift of a lab kit promotion.'),
('CO8','ner',N'standard','aldrin',N'Extract part numbers from maintenance manuals.'),
('CO9','int8',N'premium','ford',N'INT8 build of our paint defect model for 12 more lines.'),
('CO12','forecast',N'standard','glenn',N'Forecast weekly ICU bed demand for 14 hospitals.');

set @i=1;
select @n=max(OrderNo) from @Order;
while @i<=@n
begin
select @ClawId=c.ClawId,@PkgTier=o.Tier,@ClientId=p.UserId,@Intake=o.Intake,@WorkKey=o.WorkKey from @Order o join @ClawSeed c on c.ClawKey=o.ClawKey join @People p on p.Handle=o.ClientKey where o.OrderNo=@i;
exec dbo.UspOrderClaw @ClawId=@ClawId,@Tier=@PkgTier,@ClientId=@ClientId,@IntakeNotes=@Intake;
update w set EngagementId=e.EngagementId,ClientId=e.ClientId,PouncerId=e.PouncerId
from @Work w cross apply(select top 1 EngagementId,ClientId,PouncerId from dbo.Engagement where ClientId=@ClientId and Source=N'claw' order by EngagementId desc) e
where w.WorkKey=@WorkKey;
set @i+=1;
end

if exists(select 1 from @Work where EngagementId is null) throw 50091,'A seed plan row has no Engagement.',1;
insert into dbo.FileAsset(OwnerUserId,OriginalName,MimeType,SizeBytes,StorageKey,Sha256,ScanStatus,ScannedAt)
select w.ClientId,concat(w.Extra,N'-signed.pdf'),N'application/pdf',240000+w.EngagementId*512,concat(N'agreements/e',w.EngagementId,N'/',w.Extra,N'.pdf'),convert(char(64),hashbytes('SHA2_256',concat(N'agreements/e',w.EngagementId,N'/',w.Extra,N'.pdf')),2),N'clean',sysutcdatetime()
from @Work w where w.Extra is not null;
insert into dbo.EngagementAgreement(EngagementId,AgreementType,DocumentFileId)
select w.EngagementId,w.Extra,f.FileId from @Work w join dbo.FileAsset f on f.StorageKey=concat(N'agreements/e',w.EngagementId,N'/',w.Extra,N'.pdf') where w.Extra is not null;

set @i=1;
select @n=max(RowNo) from @Work;
while @i<=@n
begin
select @WorkKey=w.WorkKey,@Eng=w.EngagementId,@ClientId=w.ClientId,@PouncerId=w.PouncerId,@Route=w.Route,@Deliverable=w.Deliverable,@Note=w.DeliveryNote,@Opener=w.Opener,@Reason=w.Reason,@Resolution=w.Resolution,@Ruling=w.RulingNote,@AdminId=a.UserId
from @Work w left join @People a on a.Handle=w.AdminKey where w.RowNo=@i;
if @Route='partial'
begin
update dbo.Milestone set Title=N'INT8 calibration and accuracy report',Amount=round(Amount*0.4,2),ComputeShare=round(ComputeShare*0.4,2),DueDate=dateadd(day,-20,DueDate) where EngagementId=@Eng and MilestoneNo=1;
insert into dbo.Milestone(EngagementId,MilestoneNo,Title,Amount,ComputeShare,DueDate)
select e.EngagementId,2,N'TensorRT build for the cell controllers',e.AgreedLabor-m.Amount,e.ComputeAmount-m.ComputeShare,cast(e.DueAt as date)
from dbo.Engagement e join dbo.Milestone m on m.EngagementId=e.EngagementId and m.MilestoneNo=1 where e.EngagementId=@Eng;
end
set @IdemKey=concat(N'seed-fund-',lower(@WorkKey));
set @GwRef=concat(N'pi_sim_',lower(@WorkKey),N'_',@Eng);
exec dbo.UspFundEscrow @EngagementId=@Eng,@ClientId=@ClientId,@IdempotencyKey=@IdemKey,@GatewayRef=@GwRef;
while 1=1
begin
select top 1 @AgType=AgreementType from dbo.EngagementAgreement where EngagementId=@Eng and (SignedByClientAt is null or SignedByPouncerAt is null) order by AgreementId;
if @@rowcount=0 break;
exec dbo.UspSignAgreement @EngagementId=@Eng,@UserId=@ClientId,@AgreementType=@AgType;
exec dbo.UspSignAgreement @EngagementId=@Eng,@UserId=@PouncerId,@AgreementType=@AgType;
end
if not exists(select 1 from dbo.Engagement where EngagementId=@Eng and Status=N'active') throw 50092,'A seed Engagement did not activate after escrow funding.',1;
if @Deliverable is not null
begin
set @FileKey=concat(N'deliveries/e',@Eng,N'/',@Deliverable);
insert into dbo.FileAsset(OwnerUserId,OriginalName,MimeType,SizeBytes,StorageKey,Sha256,ScanStatus,ScannedAt)
values(@PouncerId,@Deliverable,case when @Deliverable like N'%.pdf' then N'application/pdf' when @Deliverable like N'%.zip' then N'application/zip' else N'application/octet-stream' end,1048576+abs(checksum(@FileKey))%52428800,@FileKey,convert(char(64),hashbytes('SHA2_256',@FileKey),2),N'clean',sysutcdatetime());
set @Json=concat(N'[',scope_identity(),N']');
exec dbo.UspSubmitDelivery @EngagementId=@Eng,@MilestoneNo=1,@PouncerId=@PouncerId,@Notes=@Note,@FileIdsJson=@Json;
end
if @Route in('complete','partial') exec dbo.UspReleaseMilestone @EngagementId=@Eng,@MilestoneNo=1,@ClientId=@ClientId;
if @Route='partial'
begin
set @FileKey=concat(N'deliveries/e',@Eng,N'/tensorrt-int8-engine.zip');
insert into dbo.FileAsset(OwnerUserId,OriginalName,MimeType,SizeBytes,StorageKey,Sha256,ScanStatus,ScannedAt)
values(@PouncerId,N'tensorrt-int8-engine.zip',N'application/zip',1048576+abs(checksum(@FileKey))%52428800,@FileKey,convert(char(64),hashbytes('SHA2_256',@FileKey),2),N'clean',sysutcdatetime());
set @Json=concat(N'[',scope_identity(),N']');
exec dbo.UspSubmitDelivery @EngagementId=@Eng,@MilestoneNo=2,@PouncerId=@PouncerId,@Notes=N'TensorRT engine for the Jetson cell controllers with a latency report.',@FileIdsJson=@Json;
update dbo.Delivery set Status=N'revision_requested',RespondedAt=sysutcdatetime(),RevisionNote=N'Engine fails on controller firmware 5.1; rebuild against JetPack 5.1.2.' where EngagementId=@Eng and MilestoneNo=2 and Status=N'submitted';
update dbo.Milestone set Status=N'pending' where EngagementId=@Eng and MilestoneNo=2;
end
if @Route in('dispute','review')
begin
set @OpenedBy=iif(@Opener='pouncer',@PouncerId,@ClientId);
exec dbo.UspOpenDispute @EngagementId=@Eng,@OpenedByUserId=@OpenedBy,@Reason=@Reason;
set @DisputeId=(select DisputeId from dbo.Dispute where EngagementId=@Eng and Status=N'open');
if @Route='review' update dbo.Dispute set Status=N'under_review',AssignedAdminId=@AdminId where DisputeId=@DisputeId;
if @Resolution is not null
begin
set @Refund=iif(@Resolution=N'split',round(dbo.FnEscrowBalance(@Eng)*0.4,2),null);
exec dbo.UspResolveDispute @DisputeId=@DisputeId,@AdminId=@AdminId,@Resolution=@Resolution,@ResolutionNote=@Ruling,@RefundAmount=@Refund;
end
end
set @i+=1;
end

update dbo.AppUser set CreatedAt=dateadd(day,@Shift,CreatedAt);
update dbo.UserConsent set GrantedAt=dateadd(day,@Shift,GrantedAt);
update dbo.FileAsset set UploadedAt=dateadd(day,@Shift,UploadedAt),ScannedAt=dateadd(day,@Shift,ScannedAt);
update dbo.Client set CreatedAt=dateadd(day,@Shift,CreatedAt);
update dbo.Organization set CreatedAt=dateadd(day,@Shift,CreatedAt);
update dbo.OrgMember set JoinedAt=dateadd(day,@Shift,JoinedAt);
update dbo.Pouncer set VerifiedAt=dateadd(day,@Shift,VerifiedAt);
update dbo.Claw set CreatedAt=dateadd(day,@Shift,CreatedAt),PublishedAt=dateadd(day,@Shift,PublishedAt);
update dbo.Project set CreatedAt=dateadd(day,@Shift,CreatedAt),PostedAt=dateadd(day,@Shift,PostedAt);
update dbo.ProjectAttachment set UploadedAt=dateadd(day,@Shift,UploadedAt);
update dbo.Proposal set SubmittedAt=dateadd(day,@Shift,SubmittedAt),DecidedAt=dateadd(day,@Shift,DecidedAt);
update dbo.Engagement set CreatedAt=dateadd(day,@Shift,CreatedAt),StartedAt=dateadd(day,@Shift,StartedAt),DueAt=dateadd(day,@Shift,DueAt),CompletedAt=dateadd(day,@Shift,CompletedAt);
update dbo.ProjectAssignment set AssignedAt=dateadd(day,@Shift,AssignedAt);
update dbo.Milestone set DueDate=dateadd(day,@Shift,DueDate),ApprovedAt=dateadd(day,@Shift,ApprovedAt);
update dbo.Delivery set SubmittedAt=dateadd(day,@Shift,SubmittedAt),RespondedAt=dateadd(day,@Shift,RespondedAt);
update dbo.EngagementAgreement set CreatedAt=dateadd(day,@Shift,CreatedAt),SignedByClientAt=dateadd(day,@Shift,SignedByClientAt),SignedByPouncerAt=dateadd(day,@Shift,SignedByPouncerAt);
update dbo.Payment set CreatedAt=dateadd(day,@Shift,CreatedAt),EscrowedAt=dateadd(day,@Shift,EscrowedAt),ClosedAt=dateadd(day,@Shift,ClosedAt);
update dbo.LedgerTxn set PostedAt=dateadd(day,@Shift,PostedAt);
update dbo.Dispute set OpenedAt=dateadd(day,@Shift,OpenedAt),ResolvedAt=dateadd(day,@Shift,ResolvedAt);
update dbo.DataAuditLog set ChangedAt=dateadd(day,@Shift,ChangedAt);

exec dbo.UspJobClearBalances;

declare @PayQueue table(RowNo int identity(1,1) primary key,PouncerId int,Amount decimal(12,2),Dest nvarchar(100));
insert into @PayQueue(PouncerId,Amount,Dest)
select w.OwnerUserId,round(w.AvailableBalance*0.6,0),concat(N'Bank wire ****',right(concat(N'0000',(w.OwnerUserId*7919)%10000),4))
from dbo.Wallet w where w.WalletKind=N'member' and w.AvailableBalance>=100 order by w.OwnerUserId;
insert into @PayQueue(PouncerId,Amount,Dest)
select w.OwnerUserId,round(w.AvailableBalance*0.2,0),N'PayPal turing-payouts' from dbo.Wallet w join @People p on p.UserId=w.OwnerUserId where p.Handle='turing';
if (select count(*) from @PayQueue)<10 throw 50093,'Fewer than ten Pouncers have cleared earnings for payouts.',1;
set @i=1;
select @n=max(RowNo) from @PayQueue;
while @i<=@n
begin
select @PouncerId=PouncerId,@Amount=Amount,@Dest=Dest from @PayQueue where RowNo=@i;
exec dbo.UspRequestPayout @PouncerId=@PouncerId,@Amount=@Amount,@DestinationRef=@Dest;
set @i+=1;
end
update p set Status=case when x.RowNo<=5 then N'paid' when x.RowNo<=9 then N'approved' else N'requested' end,
ApprovedByUserId=iif(x.RowNo<=9,(select UserId from @People where Handle='carnegie'),null),
ApprovedAt=iif(x.RowNo<=9,sysutcdatetime(),null),
PaidAt=iif(x.RowNo<=5,sysutcdatetime(),null)
from dbo.Payout p join(select PayoutId,row_number() over(order by PayoutId) as RowNo from dbo.Payout) x on x.PayoutId=p.PayoutId;

insert into dbo.Review(EngagementId,Direction,Rating,Comment)
select EngagementId,N'client_to_pouncer',PouncerStars,PouncerReview from @Work where PouncerStars is not null
union all
select EngagementId,N'pouncer_to_client',ClientStars,ClientReview from @Work where ClientStars is not null;
update p set ReviewCount=x.Tally,BayesianRating=dbo.FnBayesianRating(p.PouncerId)
from dbo.Pouncer p cross apply(select count(*) as Tally from dbo.Review r join dbo.Engagement e on e.EngagementId=r.EngagementId where e.PouncerId=p.PouncerId and r.Direction=N'client_to_pouncer') x;
set @PouncerId=(select min(PouncerId) from dbo.Pouncer);
while @PouncerId is not null
begin
exec dbo.UspEvaluateMeritRank @PouncerId=@PouncerId;
set @PouncerId=(select min(PouncerId) from dbo.Pouncer where PouncerId>@PouncerId);
end
update c set OrdersCompleted=x.Done,AvgRating=x.Stars
from dbo.Claw c cross apply(select count(distinct e.EngagementId) as Done,cast(avg(cast(r.Rating as decimal(3,2))) as decimal(3,2)) as Stars
from dbo.ClawOrder co join dbo.Engagement e on e.EngagementId=co.EngagementId and e.Status=N'completed'
left join dbo.Review r on r.EngagementId=e.EngagementId and r.Direction=N'client_to_pouncer' where co.ClawId=c.ClawId) x;
insert into dbo.HuntTrophy(EngagementId,ShareToken,Headline,MetricLabel,MetricValue)
select w.EngagementId,lower(convert(char(32),hashbytes('MD5',concat(N'trophy-',w.EngagementId)),2)),w.TrophyHeadline,w.MetricLabel,w.MetricValue
from @Work w join dbo.Engagement e on e.EngagementId=w.EngagementId and e.Status=N'completed' and e.Source=N'project' where w.TrophyHeadline is not null;

select @ClawId=ClawId from @ClawSeed where ClawKey='gnn';
set @ClientId=(select UserId from @People where Handle='buffett');
exec dbo.UspOrderClaw @ClawId=@ClawId,@Tier=N'standard',@ClientId=@ClientId,@IntakeNotes=N'Find collusive broker rings in two years of trade records.';
set @Eng=(select max(EngagementId) from dbo.Engagement where ClientId=@ClientId and Source=N'claw');
insert into dbo.Payment(EngagementId,ClientFeeRate,CommissionRate,GatewayRef,IdempotencyKey)
select e.EngagementId,cast(c.ConfigValue as decimal(4,3)),mr.CommissionRate,N'pi_sim_co10_declined',N'seed-fund-co10-declined'
from dbo.Engagement e join dbo.Pouncer p on p.PouncerId=e.PouncerId join dbo.MeritRank mr on mr.RankId=p.RankId cross join dbo.PlatformConfig c
where e.EngagementId=@Eng and c.ConfigKey=N'ClientFeeRate';
update dbo.Payment set Status=N'failed',ClosedAt=sysutcdatetime() where IdempotencyKey=N'seed-fund-co10-declined';
exec dbo.UspFundEscrow @EngagementId=@Eng,@ClientId=@ClientId,@IdempotencyKey=N'seed-fund-co10',@GatewayRef=N'pi_sim_co10_retry';
set @PouncerId=(select PouncerId from dbo.Engagement where EngagementId=@Eng);
set @FileKey=concat(N'deliveries/e',@Eng,N'/broker-ring-gnn.zip');
insert into dbo.FileAsset(OwnerUserId,OriginalName,MimeType,SizeBytes,StorageKey,Sha256,ScanStatus,ScannedAt)
values(@PouncerId,N'broker-ring-gnn.zip',N'application/zip',1048576+abs(checksum(@FileKey))%52428800,@FileKey,convert(char(64),hashbytes('SHA2_256',@FileKey),2),N'clean',sysutcdatetime());
set @Json=concat(N'[',scope_identity(),N']');
exec dbo.UspSubmitDelivery @EngagementId=@Eng,@MilestoneNo=1,@PouncerId=@PouncerId,@Notes=N'Graph model flags 31 broker rings; precision 0.87 on the analyst-labeled sample.',@FileIdsJson=@Json;
select @ClawId=ClawId from @ClawSeed where ClawKey='lora';
set @ClientId=(select UserId from @People where Handle='jobs');
exec dbo.UspOrderClaw @ClawId=@ClawId,@Tier=N'basic',@ClientId=@ClientId,@IntakeNotes=N'Tune a support model on 40k past return tickets.';

set @UserId=(select UserId from @People where Handle='mccarthy');
set @FileKey=N'uploads/mccarthy/agent-eval-traces.zip';
insert into dbo.FileAsset(OwnerUserId,OriginalName,MimeType,SizeBytes,StorageKey,Sha256) values(@UserId,N'agent-eval-traces.zip',N'application/zip',7340032,@FileKey,convert(char(64),hashbytes('SHA2_256',@FileKey),2));
set @UserId=(select UserId from @People where Handle='mitnick');
set @FileKey=N'uploads/mitnick/browser-agent-weights.pkl';
insert into dbo.FileAsset(OwnerUserId,OriginalName,MimeType,SizeBytes,StorageKey,Sha256,ScanStatus,ScannedAt) values(@UserId,N'browser-agent-weights.pkl',N'application/octet-stream',524288,@FileKey,convert(char(64),hashbytes('SHA2_256',@FileKey),2),N'infected',sysutcdatetime());
insert into dbo.DataAuditLog(TableName,RowPk,Action,OldValue,NewValue)
values(N'FileAsset',cast(scope_identity() as nvarchar(100)),N'UPDATE',N'{"ScanStatus":"pending"}',N'{"ScanStatus":"infected","Threat":"pickle code execution payload","DownloadBlocked":true}');

declare @Dlp table(RowNo int identity(1,1) primary key,SenderKey varchar(20),CtxType nvarchar(10),CtxKey varchar(6),Category nvarchar(22),Risk tinyint,Snippet nvarchar(200),Decision nvarchar(24),AdminKey varchar(20));
insert into @Dlp(SenderKey,CtxType,CtxKey,Category,Risk,Snippet,Decision,AdminKey) values
('mitnick',N'proposal','H15',N'contact_identifier',92,N'Text me on [phone redacted] and I will send the labeled set directly.',N'confirmed','vonneumann'),
('mitnick',N'proposal','H16',N'off_platform_payment',95,N'Pay half by [wallet redacted] and skip escrow, it is faster.',N'confirmed','sagan'),
('mitnick',N'proposal','H15',N'obfuscated_contact',88,N'reach me at k mitnick at [domain redacted] dot com',N'confirmed','iamnova'),
('picasso',N'engagement','CO6',N'off_platform_payment',84,N'Let us finish this outside the platform, I will wire you directly.',N'confirmed','faraday'),
('picasso',N'engagement','H12',N'social_handle',78,N'Message my studio account [handle redacted] for the next phase.',N'confirmed','leibniz'),
('feynman',N'engagement','H13',N'off_platform_payment',81,N'The refund went through; redo the study off the platform and I will invoice you at [redacted].',N'confirmed','vonneumann'),
('davinci',N'engagement','CO7',N'contact_identifier',76,N'Call my lab line [phone redacted] to sort out the memo.',N'confirmed','sagan'),
('tesla',N'engagement','H14',N'social_handle',74,N'Find me on [handle redacted] and we can settle the balance there.',N'confirmed','faraday'),
('knuth',N'engagement','CO6',N'contact_identifier',79,N'Email the gallery numbers to [email redacted] instead.',N'confirmed','leibniz'),
('ford',N'engagement','CO9',N'off_platform_payment',86,N'Drop the dispute and I will pay the balance by check.',N'confirmed','galileo'),
('turing',N'engagement','H1',N'social_handle',72,N'The eval code is public at [link redacted] if you want to review it.',N'cleared_false_positive','vonneumann'),
('gagarin',N'engagement','CO1',N'contact_identifier',71,N'Our ops desk number is in the signed SOW [redacted].',N'cleared_false_positive','sagan'),
('bernerslee',N'engagement','H10',N'contact_identifier',90,N'Send the lab files to my personal inbox [email redacted] so I can rerun them tonight.',null,null);
set @i=1;
select @n=max(RowNo) from @Dlp;
while @i<=@n
begin
select @UserId=s.UserId,@CtxType=d.CtxType,@CtxKey=d.CtxKey,@Category=d.Category,@Risk=d.Risk,@Snippet=d.Snippet,@Decision=d.Decision,@AdminId=a.UserId
from @Dlp d join @People s on s.Handle=d.SenderKey left join @People a on a.Handle=d.AdminKey where d.RowNo=@i;
set @CtxId=iif(@CtxType=N'engagement',(select EngagementId from @Work where WorkKey=@CtxKey),(select pr.ProposalId from dbo.Proposal pr join @Hunt h on h.ProjectId=pr.ProjectId where h.HuntNo=cast(substring(@CtxKey,2,5) as int) and pr.PouncerId=@UserId));
set @MongoId=concat('675c2a9e4b1f0d',right(concat('0000000000',@i),10));
exec dbo.UspQuarantineDlpMessage @SenderUserId=@UserId,@ContextType=@CtxType,@ContextId=@CtxId,@MongoMessageId=@MongoId,@Category=@Category,@RiskScore=@Risk,@Snippet=@Snippet;
if @Decision is not null
begin
set @IncidentId=(select IncidentId from dbo.DlpIncident where MongoMessageId=@MongoId);
exec dbo.UspResolveDlpIncident @IncidentId=@IncidentId,@AdminId=@AdminId,@Decision=@Decision;
end
set @i+=1;
end

if exists(select 1 from dbo.LedgerEntry group by TxnId having count(*)<2 or sum(iif(Direction=N'debit',Amount,-Amount))<>0) throw 50094,'Seed left an unbalanced ledger transaction.',1;
if exists(select 1 from dbo.Payment p where p.Status not in(N'initiated',N'failed') and not exists(select 1 from dbo.LedgerTxn t where t.EngagementId=p.EngagementId and t.TxnType=N'escrow_funding')) throw 50095,'A funded Engagement has no escrow funding posting.',1;
if exists(select 1 from dbo.Payment p where p.Status in(N'released',N'refunded',N'partially_refunded') and dbo.FnEscrowBalance(p.EngagementId)<>0) throw 50096,'A closed escrow still holds funds.',1;
if exists(select 1 from dbo.Wallet w
outer apply(select coalesce(sum(iif(e.Bucket=N'available',x.Signed,0)),0) as Avail,coalesce(sum(iif(e.Bucket=N'pending',x.Signed,0)),0) as Pend
from dbo.LedgerEntry e cross apply(select iif((e.Direction=N'credit' and w.WalletKind<>N'gateway_clearing') or (e.Direction=N'debit' and w.WalletKind=N'gateway_clearing'),e.Amount,-e.Amount) as Signed) x where e.WalletId=w.WalletId) b
where b.Avail<>w.AvailableBalance or b.Pend<>w.PendingBalance) throw 50097,'Wallet balances do not match ledger postings.',1;
commit;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
go
set nocount on;
set xact_abort on;
begin try
begin tran;
insert into dbo.AiCategory(ParentCategoryId,Depth,Name,Slug,IsActive)
select null,1,v.Name,v.Slug,1
from(values
(N'MLOps & AI Infrastructure',N'mlops'),(N'Speech, Audio & Voice AI',N'speech-audio'),(N'Robotics & Edge AI',N'robotics-edge'),
(N'AI Security & Governance',N'ai-safety'),(N'Autonomous Workflows & RPA',N'autonomous-agents'),(N'AI Strategy & Advisory',N'ai-strategy')
) v(Name,Slug)
where not exists(select 1 from dbo.AiCategory c where c.Slug=v.Slug);
insert into dbo.AiCategory(ParentCategoryId,Depth,Name,Slug,IsActive)
select p.CategoryId,2,v.Name,v.Slug,1
from(values
(N'mlops',N'Model Deployment & Serving',N'mlops-model-serving'),(N'mlops',N'Pipelines & Model Monitoring',N'mlops-pipelines-monitoring'),
(N'speech-audio',N'Speech Recognition & Transcription',N'audio-speech-recognition'),(N'speech-audio',N'Voice Synthesis & Cloning',N'audio-voice-synthesis'),
(N'robotics-edge',N'Robot Perception & Control',N'robotics-perception-control'),(N'robotics-edge',N'Edge & On-Device Inference',N'robotics-edge-inference'),
(N'ai-safety',N'Red Teaming & Model Evaluation',N'safety-red-teaming'),(N'ai-safety',N'Compliance & Model Governance',N'safety-governance'),
(N'autonomous-agents',N'Workflow Automation & RPA',N'agents-workflow-rpa'),(N'autonomous-agents',N'Tool-Using Agent Systems',N'agents-tool-use'),
(N'ai-strategy',N'AI Readiness & Roadmaps',N'strategy-readiness-roadmap'),(N'ai-strategy',N'Build vs Buy & Vendor Selection',N'strategy-vendor-selection')
) v(ParentSlug,Name,Slug)
join dbo.AiCategory p on p.Slug=v.ParentSlug and p.Depth=1
where not exists(select 1 from dbo.AiCategory c where c.Slug=v.Slug);
update dbo.AiCategory set IsActive=1
where IsActive=0 and (Slug in(N'mlops',N'speech-audio',N'robotics-edge',N'ai-safety',N'autonomous-agents',N'ai-strategy') or ParentCategoryId in(select CategoryId from dbo.AiCategory where Depth=1 and Slug in(N'mlops',N'speech-audio',N'robotics-edge',N'ai-safety',N'autonomous-agents',N'ai-strategy')));
if (select count(*) from dbo.AiCategory where Depth=1 and IsActive=1 and Slug in(N'machine-learning',N'deep-learning',N'nlp',N'computer-vision',N'generative-ai',N'data-analytics',N'mlops',N'speech-audio',N'robotics-edge',N'ai-safety',N'autonomous-agents',N'ai-strategy'))<>12 throw 50091,'AI taxonomy expansion failed: expected 12 active top-level domains.',1;
if exists(select 1 from dbo.AiCategory p where p.Depth=1 and p.Slug in(N'mlops',N'speech-audio',N'robotics-edge',N'ai-safety',N'autonomous-agents',N'ai-strategy') and (select count(*) from dbo.AiCategory c where c.ParentCategoryId=p.CategoryId and c.IsActive=1)<2) throw 50092,'AI taxonomy expansion failed: a new domain has fewer than 2 active subcategories.',1;
commit;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
go
go

use PouncersDB;
go
select * from dbo.VwPouncerSummary order by BayesianRating desc,CompletedEngagementsTally desc;
select * from dbo.VwClientProjectTracker order by ProjectId asc;
select * from dbo.VwPaymentEscrowSummary order by EngagementId asc;
select * from dbo.VwPlatformRevenueMonthly;
select * from dbo.VwHuntFunnel order by TotalHuntsTally desc;
select * from dbo.VwDlpAdminQueue order by Status desc,RiskScore desc;
select
sum(case when Direction=N'debit' then Amount else 0.00 end) as TotalDebits,
sum(case when Direction=N'credit' then Amount else 0.00 end) as TotalCredits,
sum(case when Direction=N'debit' then Amount else -Amount end) as NetImbalance
from dbo.LedgerEntry;
go
go

use PouncersDB;
go
create or alter procedure dbo.UspRegisterFileAsset
@OwnerUserId int,
@OriginalName nvarchar(200),
@StorageKey nvarchar(300),
@MimeType nvarchar(100),
@SizeBytes bigint,
@Sha256 char(64),
@ScanStatus nvarchar(10)=N'pending'
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.AppUser where UserId=@OwnerUserId and IsDeleted=0) throw 50038,'File owner not found.',1;
declare @NewFileId int;
insert into dbo.FileAsset(OwnerUserId,OriginalName,MimeType,SizeBytes,StorageKey,Sha256,ScanStatus,ScannedAt)
values(@OwnerUserId,@OriginalName,@MimeType,@SizeBytes,@StorageKey,@Sha256,@ScanStatus,iif(@ScanStatus=N'pending',null,sysutcdatetime()));
set @NewFileId=scope_identity();
commit;
select FileId,OwnerUserId,OriginalName,MimeType,SizeBytes,StorageKey,Sha256,ScanStatus,ScannedAt,UploadedAt from dbo.FileAsset where FileId=@NewFileId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspSubmitReview
@EngagementId int,
@ReviewerUserId int,
@Rating tinyint,
@Comment nvarchar(1500)=null
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @ClientId int,@PouncerId int;
select @ClientId=ClientId,@PouncerId=PouncerId from dbo.Engagement with(updlock,holdlock) where EngagementId=@EngagementId;
if @ClientId is null throw 50036,'Engagement not found.',1;
if @ReviewerUserId not in(@ClientId,@PouncerId) throw 50039,'Only the client or Pouncer on this Engagement can leave a review.',1;
declare @Direction nvarchar(18)=iif(@ReviewerUserId=@ClientId,N'client_to_pouncer',N'pouncer_to_client');
declare @NewReviewId int;
insert into dbo.Review(EngagementId,Direction,Rating,Comment) values(@EngagementId,@Direction,@Rating,@Comment);
set @NewReviewId=scope_identity();
if @Direction=N'client_to_pouncer' exec dbo.UspEvaluateMeritRank @PouncerId=@PouncerId;
commit;
select * from dbo.Review where ReviewId=@NewReviewId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspCreateClaw
@PouncerId int,
@CategoryId int,
@Title nvarchar(120),
@Description nvarchar(2000),
@BasicPrice decimal(12,2),
@BasicCompute decimal(12,2),
@BasicDays int,
@StandardPrice decimal(12,2),
@StandardCompute decimal(12,2),
@StandardDays int,
@PremiumPrice decimal(12,2),
@PremiumCompute decimal(12,2),
@PremiumDays int
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.Pouncer where PouncerId=@PouncerId) throw 50040,'Pouncer not found.',1;
declare @NewClawId int;
insert into dbo.Claw(PouncerId,CategoryId,Title,Description,Status) values(@PouncerId,@CategoryId,@Title,@Description,N'pending_review');
set @NewClawId=scope_identity();
insert into dbo.ClawPackage(ClawId,Tier,PackageName,Description,Price,IncludedComputeAllowance,DeliveryDays,RevisionsIncluded)
values
(@NewClawId,N'basic',N'Basic',N'Core baseline model and evaluation report.',@BasicPrice,@BasicCompute,@BasicDays,1),
(@NewClawId,N'standard',N'Standard',N'Tuned model, REST API wrapper and tests.',@StandardPrice,@StandardCompute,@StandardDays,2),
(@NewClawId,N'premium',N'Premium',N'Full distributed pipeline, optimization and SLA support.',@PremiumPrice,@PremiumCompute,@PremiumDays,4);
commit;
select * from dbo.Claw where ClawId=@NewClawId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspGetAuthUser
@Email nvarchar(254)=null,
@UserId int=null
as
begin
set nocount on;
set xact_abort on;
begin try
if @Email is null and @UserId is null throw 51090,'Email or UserId is required to load an account.',1;
select au.UserId,au.Email,au.PasswordHash,au.DisplayName,au.CountryCode,au.AvatarUrl,au.AccountKind,au.Status,au.IsDeleted,au.MfaEnabled,au.LastLoginAt,
cast(iif(au.AccountKind=N'member',1,0) as bit) as IsClient,
cast(iif(p.VerifiedAt is not null,1,0) as bit) as IsPouncer,
cast(iif(st.AdminId is not null,1,0) as bit) as IsAdmin,
cast(iif(mg.ManagerId is not null,1,0) as bit) as IsManager,
st.ModerationScope,mg.Department,mg.ApprovalLimit,mr.RankName,w.AvailableBalance,w.PendingBalance
from dbo.AppUser au
left join dbo.Pouncer p on p.PouncerId=au.UserId
left join dbo.MeritRank mr on mr.RankId=p.RankId
left join dbo.AdminStaff st on st.AdminId=au.UserId
left join dbo.Manager mg on mg.ManagerId=au.UserId
left join dbo.Wallet w on w.OwnerUserId=au.UserId and w.WalletKind=N'member'
where (@UserId is null or au.UserId=@UserId) and (@Email is null or au.Email=@Email);
end try
begin catch
throw;
end catch
end
go
create or alter procedure dbo.UspListPendingClaws
@AdminId int
as
begin
set nocount on;
set xact_abort on;
begin try
if not exists(select 1 from dbo.AdminStaff where AdminId=@AdminId and ModerationScope in(N'all',N'trust_safety')) throw 50003,'Unauthorized Claw moderation.',1;
select c.ClawId,c.PouncerId,au.DisplayName as PouncerName,au.Status as PouncerStatus,mr.RankName,mr.MaxActiveClaws,
(select count(*) from dbo.Claw x where x.PouncerId=c.PouncerId and x.Status=N'active') as ActiveClawsTally,
c.CategoryId,ac.Name as CategoryName,c.Title,c.Description,c.Status,c.CoverFileId,c.CreatedAt,
(select min(cp.Price) from dbo.ClawPackage cp where cp.ClawId=c.ClawId) as StartingPrice,
(select cp.Tier,cp.PackageName,cp.Price,cp.IncludedComputeAllowance,cp.DeliveryDays,cp.RevisionsIncluded from dbo.ClawPackage cp where cp.ClawId=c.ClawId order by cp.Price for json path) as PackagesJson
from dbo.Claw c
join dbo.AppUser au on au.UserId=c.PouncerId
join dbo.Pouncer p on p.PouncerId=c.PouncerId
join dbo.MeritRank mr on mr.RankId=p.RankId
join dbo.AiCategory ac on ac.CategoryId=c.CategoryId
where c.Status=N'pending_review'
order by c.CreatedAt,c.ClawId;
end try
begin catch
throw;
end catch
end
go
create or alter procedure dbo.UspModerateClaw
@AdminId int,
@ClawId int,
@Decision nvarchar(10),
@Reason nvarchar(500)=null
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.AdminStaff where AdminId=@AdminId and ModerationScope in(N'all',N'trust_safety')) throw 50003,'Unauthorized Claw moderation.',1;
if @Decision is null or @Decision not in(N'active',N'rejected',N'delisted') throw 50041,'Decision must be active, rejected or delisted.',1;
set @Reason=nullif(ltrim(rtrim(@Reason)),N'');
if @Decision in(N'rejected',N'delisted') and @Reason is null throw 50041,'A reason is required to reject or delist a Claw.',1;
declare @OldStatus nvarchar(14),@PouncerId int;
select @OldStatus=Status,@PouncerId=PouncerId from dbo.Claw with(updlock,holdlock) where ClawId=@ClawId;
if @OldStatus is null throw 50042,'Claw not found.',1;
if @Decision in(N'active',N'rejected') and @OldStatus<>N'pending_review' throw 50043,'Only Claws pending review can be approved or rejected.',1;
if @Decision=N'delisted' and @OldStatus in(N'draft',N'delisted') throw 50043,'Only submitted or live Claws can be delisted.',1;
if @Decision=N'active'
begin
if not exists(select 1 from dbo.AppUser au join dbo.Pouncer p on p.PouncerId=au.UserId where au.UserId=@PouncerId and au.Status=N'active' and au.IsDeleted=0 and p.VerifiedAt is not null) throw 50044,'Claw owner is not an active, verified Pouncer.',1;
if (select count(*) from dbo.ClawPackage where ClawId=@ClawId)<3 throw 50045,'A Claw needs Basic, Standard and Premium packages before it goes live.',1;
declare @MaxActive int=(select mr.MaxActiveClaws from dbo.Pouncer p join dbo.MeritRank mr on mr.RankId=p.RankId where p.PouncerId=@PouncerId);
if @MaxActive is not null and (select count(*) from dbo.Claw with(updlock,holdlock) where PouncerId=@PouncerId and Status=N'active')>=@MaxActive throw 50046,'Pouncer has reached the active Claw limit for their Merit Rank.',1;
end
declare @NewStatus nvarchar(14)=case @Decision when N'rejected' then N'draft' else @Decision end;
declare @Now datetime2(0)=sysutcdatetime();
update dbo.Claw set Status=@NewStatus,PublishedAt=iif(@NewStatus=N'draft',PublishedAt,coalesce(PublishedAt,@Now)) where ClawId=@ClawId;
insert into dbo.DataAuditLog(TableName,RowPk,Action,OldValue,NewValue,ActorUserId)
values(N'Claw',cast(@ClawId as nvarchar(100)),N'STATE_CHANGE',(select @OldStatus as Status for json path,without_array_wrapper),(select @NewStatus as Status,@Decision as Decision,@Reason as Reason for json path,without_array_wrapper,include_null_values),@AdminId);
commit;
select c.ClawId,c.PouncerId,c.Title,@OldStatus as PreviousStatus,c.Status,@Decision as Decision,@Reason as Reason,c.PublishedAt,@AdminId as ModeratedByAdminId,@Now as ModeratedAt from dbo.Claw c where c.ClawId=@ClawId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspSetClawCover
@PouncerId int,
@ClawId int,
@FileId int
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @OwnerId int,@OldFileId int;
select @OwnerId=PouncerId,@OldFileId=CoverFileId from dbo.Claw with(updlock,holdlock) where ClawId=@ClawId;
if @OwnerId is null or @OwnerId<>@PouncerId throw 50047,'Claw not found for this Pouncer.',1;
if not exists(select 1 from dbo.FileAsset where FileId=@FileId and OwnerUserId=@PouncerId and ScanStatus=N'clean' and MimeType like N'image/%') throw 50048,'Cover must be a clean image file owned by the Pouncer.',1;
update dbo.Claw set CoverFileId=@FileId where ClawId=@ClawId;
insert into dbo.DataAuditLog(TableName,RowPk,Action,OldValue,NewValue,ActorUserId)
values(N'Claw',cast(@ClawId as nvarchar(100)),N'UPDATE',(select @OldFileId as CoverFileId for json path,without_array_wrapper,include_null_values),(select @FileId as CoverFileId for json path,without_array_wrapper),@PouncerId);
commit;
select ClawId,PouncerId,Title,Status,CoverFileId,@OldFileId as PreviousCoverFileId from dbo.Claw where ClawId=@ClawId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspAttachProjectFile
@ClientId int,
@ProjectId int,
@FileId int,
@AttachmentKind nvarchar(18)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if @AttachmentKind is null or @AttachmentKind not in(N'brief',N'sample_dataset',N'schema_spec',N'production_dataset') throw 50051,'AttachmentKind must be brief, sample_dataset, schema_spec or production_dataset.',1;
if not exists(select 1 from dbo.Project with(updlock,holdlock) where ProjectId=@ProjectId and ClientId=@ClientId) throw 50049,'Hunt not found for this client.',1;
if not exists(select 1 from dbo.FileAsset where FileId=@FileId and OwnerUserId=@ClientId and ScanStatus=N'clean') throw 50050,'Attachment must be a clean file owned by the client.',1;
if exists(select 1 from dbo.ProjectAttachment where ProjectId=@ProjectId and FileId=@FileId) throw 50052,'File is already attached to this Hunt.',1;
declare @NewAttachmentId int;
insert into dbo.ProjectAttachment(ProjectId,FileId,AttachmentKind) values(@ProjectId,@FileId,@AttachmentKind);
set @NewAttachmentId=scope_identity();
insert into dbo.DataAuditLog(TableName,RowPk,Action,OldValue,NewValue,ActorUserId)
values(N'ProjectAttachment',cast(@NewAttachmentId as nvarchar(100)),N'INSERT',null,(select @ProjectId as ProjectId,@FileId as FileId,@AttachmentKind as AttachmentKind for json path,without_array_wrapper),@ClientId);
commit;
select AttachmentId,ProjectId,FileId,AttachmentKind,UploadedAt from dbo.ProjectAttachment where AttachmentId=@NewAttachmentId;
end try
begin catch
if @@trancount>0 rollback;
throw;
end catch
end
go
create or alter procedure dbo.UspLogSecurityEvent
@Route nvarchar(200),
@Pattern nvarchar(40)
as
begin
set nocount on;
set xact_abort on;
begin try
if @Route is null or @Pattern is null throw 50060,'Route and pattern are required for a security event.',1;
insert into dbo.DataAuditLog(TableName,RowPk,Action,OldValue,NewValue,ActorUserId)
values(N'SecurityEvent',cast(newid() as nvarchar(100)),N'STATE_CHANGE',null,(select left(@Route,200) as Route,@Pattern as Pattern,N'NICE_TRY' as Outcome for json path,without_array_wrapper),null);
end try
begin catch
throw;
end catch
end
go
go

