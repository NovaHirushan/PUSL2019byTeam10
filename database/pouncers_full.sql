use master;
go
begin try
if db_id(N'PouncersDB') is null create database PouncersDB;
if not exists(select 1 from sys.server_principals where name=N'ApiRuntime') create login ApiRuntime with password=N'GeniusNH@2027',check_policy=off;
else alter login ApiRuntime with password=N'GeniusNH@2027';
if not exists(select 1 from sys.server_principals where name=N'ReportReader') create login ReportReader with password=N'ReportReaderPass!2026',check_policy=off;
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

set quoted_identifier on;
go
use PouncersDB;
go
begin try
create table dbo.UserAccount(
UserId int identity(1,1) not null constraint PkUserAccount primary key,
Email nvarchar(255) not null constraint UqUserAccountEmail unique,
PasswordHash nvarchar(255) not null,
DisplayName nvarchar(120) not null,
CountryCode char(2) not null default 'US',
AvatarUrl nvarchar(500) null,
AccountStatus varchar(20) not null default 'active' constraint CkUserAccountStatus check(AccountStatus in('active','suspended','banned','pending')),
IsClient bit not null default 1,
IsPouncer bit not null default 0,
CreatedAt datetime2 not null default sysutcdatetime()
);

create table dbo.AdminStaff(
StaffId int not null constraint PkAdminStaff primary key constraint FkAdminStaffUser foreign key references dbo.UserAccount(UserId),
StaffRole varchar(20) not null constraint CkAdminStaffRole check(StaffRole in('admin','manager','mediator')),
Department nvarchar(80) not null,
HiredAt datetime2 not null default sysutcdatetime()
);

create table dbo.UserConsent(
ConsentId int identity(1,1) not null constraint PkUserConsent primary key,
UserId int not null constraint FkUserConsentUser foreign key references dbo.UserAccount(UserId),
ConsentType varchar(30) not null constraint CkUserConsentType check(ConsentType in('terms','privacy','behavior_analytics','marketing')),
IsGranted bit not null default 0,
GrantedAt datetime2 not null default sysutcdatetime(),
RevokedAt datetime2 null,
constraint UqUserConsentUserType unique(UserId,ConsentType)
);

create table dbo.Organization(
OrgId int identity(1,1) not null constraint PkOrganization primary key,
OwnerUserId int not null constraint FkOrganizationOwner foreign key references dbo.UserAccount(UserId),
OrgName nvarchar(160) not null,
TaxId varchar(60) null,
Industry nvarchar(80) not null,
BillingEmail nvarchar(255) not null,
VerifiedStatus varchar(20) not null default 'unverified' constraint CkOrganizationVerified check(VerifiedStatus in('unverified','pending','verified')),
CreatedAt datetime2 not null default sysutcdatetime()
);

create table dbo.OrgMember(
OrgId int not null constraint FkOrgMemberOrg foreign key references dbo.Organization(OrgId),
UserId int not null constraint FkOrgMemberUser foreign key references dbo.UserAccount(UserId),
MemberRole varchar(20) not null constraint CkOrgMemberRole check(MemberRole in('owner','billing','poster','viewer')),
JoinedAt datetime2 not null default sysutcdatetime(),
constraint PkOrgMember primary key(OrgId,UserId)
);

create table dbo.DataAuditLog(
AuditId bigint identity(1,1) not null constraint PkDataAuditLog primary key,
TableName sysname not null,
RecordKey nvarchar(100) not null,
ActionType varchar(10) not null constraint CkDataAuditAction check(ActionType in('insert','update','delete')),
ChangedByUserId int null,
OldValuesJson nvarchar(max) null,
NewValuesJson nvarchar(max) null,
ChangedAt datetime2 not null default sysutcdatetime()
);

create table dbo.AiDomain(
DomainId int identity(1,1) not null constraint PkAiDomain primary key,
DomainCode varchar(20) not null constraint UqAiDomainCode unique,
DomainName nvarchar(100) not null constraint UqAiDomainName unique,
Description nvarchar(400) not null,
IconSlug varchar(60) not null
);

create table dbo.AiSpecialty(
SpecialtyId int identity(1,1) not null constraint PkAiSpecialty primary key,
DomainId int not null constraint FkAiSpecialtyDomain foreign key references dbo.AiDomain(DomainId),
SpecialtyName nvarchar(120) not null,
Slug varchar(120) not null constraint UqAiSpecialtySlug unique,
Description nvarchar(400) not null,
constraint UqAiSpecialtyDomainName unique(DomainId,SpecialtyName)
);

create table dbo.AiSkill(
SkillId int identity(1,1) not null constraint PkAiSkill primary key,
SpecialtyId int not null constraint FkAiSkillSpecialty foreign key references dbo.AiSpecialty(SpecialtyId),
SkillName nvarchar(100) not null constraint UqAiSkillName unique,
SkillCategory varchar(30) not null constraint CkAiSkillCategory check(SkillCategory in('framework','model','cloud','language','mlops','math'))
);

create table dbo.MeritRank(
RankId int identity(1,1) not null constraint PkMeritRank primary key,
RankCode varchar(20) not null constraint UqMeritRankCode unique,
RankTitle nvarchar(60) not null constraint UqMeritRankTitle unique,
MinCompletedEngagements int not null constraint CkMeritRankMinEng check(MinCompletedEngagements>=0),
MinBayesianRating decimal(3,2) not null constraint CkMeritRankMinRating check(MinBayesianRating between 0.00 and 5.00),
MinOnTimePct decimal(5,2) not null constraint CkMeritRankMinOnTime check(MinOnTimePct between 0.00 and 100.00),
PlatformFeePct decimal(4,2) not null constraint CkMeritRankFeePct check(PlatformFeePct between 0.00 and 30.00),
MaxActiveCapacity int not null constraint CkMeritRankCapacity check(MaxActiveCapacity between 1 and 20)
);

create table dbo.PouncerProfile(
PouncerId int not null constraint PkPouncerProfile primary key constraint FkPouncerProfileUser foreign key references dbo.UserAccount(UserId),
RankId int not null constraint FkPouncerProfileRank foreign key references dbo.MeritRank(RankId),
Headline nvarchar(180) not null,
Bio nvarchar(2000) not null,
HourlyRateUsd decimal(10,2) not null constraint CkPouncerHourlyRate check(HourlyRateUsd>0),
MaxConcurrentEngagements int not null default 3 constraint CkPouncerMaxConcurrent check(MaxConcurrentEngagements between 1 and 10),
ActiveEngagementsCount int not null default 0 constraint CkPouncerActiveCount check(ActiveEngagementsCount>=0),
AvailabilityStatus varchar(20) not null default 'available' constraint CkPouncerAvailability check(AvailabilityStatus in('available','busy','unavailable')),
GitHubUrl nvarchar(300) null,
HuggingFaceUrl nvarchar(300) null,
KycStatus varchar(20) not null default 'unverified' constraint CkPouncerKyc check(KycStatus in('unverified','pending','verified','rejected')),
UpdatedAt datetime2 not null default sysutcdatetime(),
constraint CkPouncerCapacityCeiling check(ActiveEngagementsCount<=MaxConcurrentEngagements)
);

create table dbo.PouncerSkill(
PouncerId int not null constraint FkPouncerSkillPouncer foreign key references dbo.PouncerProfile(PouncerId),
SkillId int not null constraint FkPouncerSkillSkill foreign key references dbo.AiSkill(SkillId),
ProficiencyLevel varchar(20) not null constraint CkPouncerSkillLevel check(ProficiencyLevel in('intermediate','advanced','expert')),
YearsExperience decimal(4,1) not null constraint CkPouncerSkillYears check(YearsExperience>=0),
IsVerified bit not null default 0,
constraint PkPouncerSkill primary key(PouncerId,SkillId)
);

create table dbo.PouncerPortfolio(
PortfolioId int identity(1,1) not null constraint PkPouncerPortfolio primary key,
PouncerId int not null constraint FkPouncerPortfolioPouncer foreign key references dbo.PouncerProfile(PouncerId),
SpecialtyId int not null constraint FkPouncerPortfolioSpecialty foreign key references dbo.AiSpecialty(SpecialtyId),
Title nvarchar(160) not null,
Summary nvarchar(1000) not null,
RepoOrDemoUrl nvarchar(400) null,
BenchmarkMetric nvarchar(160) null,
CreatedAt datetime2 not null default sysutcdatetime()
);

create table dbo.ClientProfile(
ClientId int not null constraint PkClientProfile primary key constraint FkClientProfileUser foreign key references dbo.UserAccount(UserId),
DefaultOrgId int null constraint FkClientProfileOrg foreign key references dbo.Organization(OrgId),
CompanyName nvarchar(160) null,
ClientType varchar(20) not null default 'individual' constraint CkClientProfileType check(ClientType in('individual','startup','enterprise','research')),
TotalSpentUsd decimal(14,2) not null default 0 constraint CkClientTotalSpent check(TotalSpentUsd>=0),
PaymentVerified bit not null default 0,
CreatedAt datetime2 not null default sysutcdatetime()
);

create table dbo.Claw(
ClawId int identity(1,1) not null constraint PkClaw primary key,
PouncerId int not null constraint FkClawPouncer foreign key references dbo.PouncerProfile(PouncerId),
SpecialtyId int not null constraint FkClawSpecialty foreign key references dbo.AiSpecialty(SpecialtyId),
Title nvarchar(180) not null,
Slug varchar(200) not null constraint UqClawSlug unique,
Summary nvarchar(2000) not null,
CoverImageUrl nvarchar(500) null,
ClawStatus varchar(20) not null default 'pending_review' constraint CkClawStatus check(ClawStatus in('draft','pending_review','active','paused','rejected','archived')),
ApprovedByStaffId int null constraint FkClawApprovedBy foreign key references dbo.AdminStaff(StaffId),
CreatedAt datetime2 not null default sysutcdatetime(),
UpdatedAt datetime2 not null default sysutcdatetime()
);

create table dbo.ClawPackageTier(
TierId int identity(1,1) not null constraint PkClawPackageTier primary key,
ClawId int not null constraint FkClawTierClaw foreign key references dbo.Claw(ClawId),
TierCode varchar(15) not null constraint CkClawTierCode check(TierCode in('basic','standard','premium')),
TierTitle nvarchar(100) not null,
DeliverableSummary nvarchar(800) not null,
LaborPriceUsd decimal(12,2) not null constraint CkClawTierLabor check(LaborPriceUsd>0),
EstimatedComputeUsd decimal(12,2) not null default 0 constraint CkClawTierCompute check(EstimatedComputeUsd>=0),
DeliveryDays int not null constraint CkClawTierDays check(DeliveryDays between 1 and 180),
RevisionsIncluded int not null default 1 constraint CkClawTierRevisions check(RevisionsIncluded>=0),
TargetAccuracyPct decimal(5,2) null constraint CkClawTierAccuracy check(TargetAccuracyPct between 0.00 and 100.00),
MaxLatencyMs int null constraint CkClawTierLatency check(MaxLatencyMs>0),
constraint UqClawTierClawCode unique(ClawId,TierCode)
);

create table dbo.ClawAddon(
AddonId int identity(1,1) not null constraint PkClawAddon primary key,
ClawId int not null constraint FkClawAddonClaw foreign key references dbo.Claw(ClawId),
AddonTitle nvarchar(140) not null,
AddonPriceUsd decimal(10,2) not null constraint CkClawAddonPrice check(AddonPriceUsd>0),
ExtraDays int not null default 0 constraint CkClawAddonDays check(ExtraDays>=0)
);

create table dbo.ClawFaq(
FaqId int identity(1,1) not null constraint PkClawFaq primary key,
ClawId int not null constraint FkClawFaqClaw foreign key references dbo.Claw(ClawId),
Question nvarchar(300) not null,
Answer nvarchar(1200) not null,
SortOrder int not null default 1
);

create table dbo.FileAsset(
FileId int identity(1,1) not null constraint PkFileAsset primary key,
UploaderUserId int not null constraint FkFileAssetUploader foreign key references dbo.UserAccount(UserId),
OriginalFileName nvarchar(255) not null,
StoredFileName nvarchar(255) not null constraint UqFileAssetStored unique,
MimeType varchar(120) not null,
FileSizeBytes bigint not null constraint CkFileAssetSize check(FileSizeBytes>0),
Sha256Hash char(64) not null,
AssetPurpose varchar(30) not null constraint CkFileAssetPurpose check(AssetPurpose in('sandbox_sample','full_dataset','proposal_doc','deliverable','evidence','avatar')),
ScanStatus varchar(20) not null default 'pending' constraint CkFileAssetScan check(ScanStatus in('pending','scanning','clean','infected','quarantined')),
ScannedAt datetime2 null,
UploadedAt datetime2 not null default sysutcdatetime()
);

create table dbo.Project(
ProjectId int identity(1,1) not null constraint PkProject primary key,
ClientId int not null constraint FkProjectClient foreign key references dbo.ClientProfile(ClientId),
OrgId int null constraint FkProjectOrg foreign key references dbo.Organization(OrgId),
SpecialtyId int not null constraint FkProjectSpecialty foreign key references dbo.AiSpecialty(SpecialtyId),
Title nvarchar(200) not null,
Summary nvarchar(3000) not null,
MongoSpecObjectId char(24) null,
BudgetMinUsd decimal(12,2) not null constraint CkProjectBudgetMin check(BudgetMinUsd>0),
BudgetMaxUsd decimal(12,2) not null,
ComputeBudgetUsd decimal(12,2) not null default 0 constraint CkProjectCompute check(ComputeBudgetUsd>=0),
PositionsAvailable int not null default 1 constraint CkProjectPositionsAvail check(PositionsAvailable between 1 and 20),
PositionsFilled int not null default 0 constraint CkProjectPositionsFilled check(PositionsFilled>=0),
IsConfidential bit not null default 0,
RequiresNda bit not null default 0,
ProjectStatus varchar(25) not null default 'open' constraint CkProjectStatus check(ProjectStatus in('draft','open','in_progress','completed','cancelled','disputed')),
DeadlineAt datetime2 not null,
CreatedAt datetime2 not null default sysutcdatetime(),
constraint CkProjectBudgetRange check(BudgetMaxUsd>=BudgetMinUsd),
constraint CkProjectPositionsCeiling check(PositionsFilled<=PositionsAvailable)
);

create table dbo.ProjectRequiredSkill(
ProjectId int not null constraint FkProjectReqSkillProject foreign key references dbo.Project(ProjectId),
SkillId int not null constraint FkProjectReqSkillSkill foreign key references dbo.AiSkill(SkillId),
IsMandatory bit not null default 1,
constraint PkProjectRequiredSkill primary key(ProjectId,SkillId)
);

create table dbo.ProjectAttachment(
ProjectId int not null constraint FkProjectAttachProject foreign key references dbo.Project(ProjectId),
FileId int not null constraint FkProjectAttachFile foreign key references dbo.FileAsset(FileId),
SandboxStage varchar(20) not null constraint CkProjectAttachStage check(SandboxStage in('public_sample','post_nda_full')),
Note nvarchar(300) null,
constraint PkProjectAttachment primary key(ProjectId,FileId)
);

create table dbo.Proposal(
ProposalId int identity(1,1) not null constraint PkProposal primary key,
ProjectId int not null constraint FkProposalProject foreign key references dbo.Project(ProjectId),
PouncerId int not null constraint FkProposalPouncer foreign key references dbo.PouncerProfile(PouncerId),
CoverPitch nvarchar(2500) not null,
ProposedLaborUsd decimal(12,2) not null constraint CkProposalLabor check(ProposedLaborUsd>0),
ProposedComputeUsd decimal(12,2) not null default 0 constraint CkProposalCompute check(ProposedComputeUsd>=0),
ProposedDays int not null constraint CkProposalDays check(ProposedDays between 1 and 365),
ProposalStatus varchar(20) not null default 'submitted' constraint CkProposalStatus check(ProposalStatus in('submitted','shortlisted','accepted','rejected','withdrawn')),
SubmittedAt datetime2 not null default sysutcdatetime(),
constraint UqProposalProjectPouncer unique(ProjectId,PouncerId)
);

create table dbo.ProposalMilestonePlan(
PlanId int identity(1,1) not null constraint PkProposalMilestonePlan primary key,
ProposalId int not null constraint FkProposalPlanProposal foreign key references dbo.Proposal(ProposalId),
SequenceNo int not null constraint CkProposalPlanSeq check(SequenceNo>=1),
Title nvarchar(160) not null,
DeliverableSpec nvarchar(800) not null,
AmountUsd decimal(12,2) not null constraint CkProposalPlanAmount check(AmountUsd>0),
DueOffsetDays int not null constraint CkProposalPlanOffset check(DueOffsetDays>=1),
constraint UqProposalPlanSeq unique(ProposalId,SequenceNo)
);

create table dbo.HuntTrophy(
TrophyId int identity(1,1) not null constraint PkHuntTrophy primary key,
ProjectId int not null constraint UqHuntTrophyProject unique constraint FkHuntTrophyProject foreign key references dbo.Project(ProjectId),
WinnerPouncerId int not null constraint FkHuntTrophyPouncer foreign key references dbo.PouncerProfile(PouncerId),
BenchmarkAchieved nvarchar(200) not null,
ShowcaseBlurb nvarchar(1000) not null,
IsPublic bit not null default 1,
AwardedAt datetime2 not null default sysutcdatetime()
);

create table dbo.Engagement(
EngagementId int identity(1,1) not null constraint PkEngagement primary key,
SourceType varchar(15) not null constraint CkEngagementSource check(SourceType in('claw','project')),
ClawTierId int null constraint FkEngagementClawTier foreign key references dbo.ClawPackageTier(TierId),
ProjectId int null constraint FkEngagementProject foreign key references dbo.Project(ProjectId),
ProposalId int null constraint UqEngagementProposal unique constraint FkEngagementProposal foreign key references dbo.Proposal(ProposalId),
ClientId int not null constraint FkEngagementClient foreign key references dbo.ClientProfile(ClientId),
PouncerId int not null constraint FkEngagementPouncer foreign key references dbo.PouncerProfile(PouncerId),
AgreedLaborUsd decimal(12,2) not null constraint CkEngagementLabor check(AgreedLaborUsd>0),
ComputeAmountUsd decimal(12,2) not null default 0 constraint CkEngagementCompute check(ComputeAmountUsd>=0),
PlatformFeePct decimal(4,2) not null constraint CkEngagementFeePct check(PlatformFeePct between 0.00 and 30.00),
PlatformFeeUsd decimal(12,2) not null constraint CkEngagementFeeUsd check(PlatformFeeUsd>=0),
PouncerNetUsd decimal(12,2) not null constraint CkEngagementNetUsd check(PouncerNetUsd>0),
EngagementStatus varchar(25) not null default 'awaiting_escrow' constraint CkEngagementStatus check(EngagementStatus in('awaiting_escrow','awaiting_nda','active','in_review','completed','disputed','cancelled')),
DueAt datetime2 not null,
StartedAt datetime2 null,
CompletedAt datetime2 null,
constraint CkEngagementSourceLink check((SourceType='claw' and ClawTierId is not null and ProjectId is null and ProposalId is null) or (SourceType='project' and ProjectId is not null and ProposalId is not null and ClawTierId is null)),
constraint CkEngagementDistinctParties check(ClientId<>PouncerId)
);

create table dbo.NdaAgreement(
NdaId int identity(1,1) not null constraint PkNdaAgreement primary key,
EngagementId int not null constraint UqNdaEngagement unique constraint FkNdaEngagement foreign key references dbo.Engagement(EngagementId),
TemplateVersion varchar(20) not null default 'v1.0',
ClientSignedAt datetime2 not null default sysutcdatetime(),
PouncerSignedAt datetime2 null,
PouncerIpHash char(64) null,
Status varchar(20) not null default 'pending' constraint CkNdaStatus check(Status in('pending','signed','voided'))
);

create table dbo.EngagementMilestone(
MilestoneId int identity(1,1) not null constraint PkEngagementMilestone primary key,
EngagementId int not null constraint FkMilestoneEngagement foreign key references dbo.Engagement(EngagementId),
SequenceNo int not null constraint CkMilestoneSeq check(SequenceNo>=1),
Title nvarchar(160) not null,
Description nvarchar(1000) not null,
AmountUsd decimal(12,2) not null constraint CkMilestoneAmount check(AmountUsd>0),
MilestoneStatus varchar(25) not null default 'pending' constraint CkMilestoneStatus check(MilestoneStatus in('pending','funded','submitted','approved','disputed','refunded')),
DueAt datetime2 not null,
ApprovedAt datetime2 null,
constraint UqMilestoneEngagementSeq unique(EngagementId,SequenceNo)
);

create table dbo.DeliverySubmission(
DeliveryId int identity(1,1) not null constraint PkDeliverySubmission primary key,
MilestoneId int not null constraint FkDeliveryMilestone foreign key references dbo.EngagementMilestone(MilestoneId),
PouncerId int not null constraint FkDeliveryPouncer foreign key references dbo.PouncerProfile(PouncerId),
PrimaryFileId int not null constraint FkDeliveryFile foreign key references dbo.FileAsset(FileId),
ReleaseNotes nvarchar(2000) not null,
MetricsJson nvarchar(1000) null,
DeliveryStatus varchar(20) not null default 'submitted' constraint CkDeliveryStatus check(DeliveryStatus in('submitted','revision_requested','accepted','auto_accepted')),
SubmittedAt datetime2 not null default sysutcdatetime(),
ReviewedAt datetime2 null
);

create table dbo.Review(
ReviewId int identity(1,1) not null constraint PkReview primary key,
EngagementId int not null constraint FkReviewEngagement foreign key references dbo.Engagement(EngagementId),
ReviewerUserId int not null constraint FkReviewReviewer foreign key references dbo.UserAccount(UserId),
RevieweeUserId int not null constraint FkReviewReviewee foreign key references dbo.UserAccount(UserId),
ReviewerRole varchar(15) not null constraint CkReviewRole check(ReviewerRole in('client','pouncer')),
OverallRating tinyint not null constraint CkReviewOverall check(OverallRating between 1 and 5),
TechnicalQuality tinyint not null constraint CkReviewTech check(TechnicalQuality between 1 and 5),
Communication tinyint not null constraint CkReviewComm check(Communication between 1 and 5),
Timeliness tinyint not null constraint CkReviewTime check(Timeliness between 1 and 5),
Comment nvarchar(1500) not null,
CreatedAt datetime2 not null default sysutcdatetime(),
constraint UqReviewEngagementReviewer unique(EngagementId,ReviewerUserId),
constraint CkReviewDistinctUsers check(ReviewerUserId<>RevieweeUserId)
);

create table dbo.ReviewReply(
ReplyId int identity(1,1) not null constraint PkReviewReply primary key,
ReviewId int not null constraint UqReviewReplyReview unique constraint FkReviewReplyReview foreign key references dbo.Review(ReviewId),
AuthorUserId int not null constraint FkReviewReplyAuthor foreign key references dbo.UserAccount(UserId),
ReplyText nvarchar(1000) not null,
CreatedAt datetime2 not null default sysutcdatetime()
);

create table dbo.WalletAccount(
WalletId int identity(1,1) not null constraint PkWalletAccount primary key,
UserId int not null constraint UqWalletAccountUser unique constraint FkWalletAccountUser foreign key references dbo.UserAccount(UserId),
CurrencyCode char(3) not null default 'USD',
AvailableBalanceUsd decimal(14,2) not null default 0 constraint CkWalletAvail check(AvailableBalanceUsd>=0),
PendingClearanceUsd decimal(14,2) not null default 0 constraint CkWalletPending check(PendingClearanceUsd>=0),
EscrowLockedUsd decimal(14,2) not null default 0 constraint CkWalletEscrow check(EscrowLockedUsd>=0),
UpdatedAt datetime2 not null default sysutcdatetime()
);

create table dbo.EscrowFunding(
FundingId int identity(1,1) not null constraint PkEscrowFunding primary key,
EngagementId int not null constraint FkEscrowFundingEngagement foreign key references dbo.Engagement(EngagementId),
ClientId int not null constraint FkEscrowFundingClient foreign key references dbo.ClientProfile(ClientId),
GrossAmountUsd decimal(12,2) not null constraint CkEscrowFundingGross check(GrossAmountUsd>0),
PaymentMethod varchar(25) not null constraint CkEscrowFundingMethod check(PaymentMethod in('card_sim','wire_sim','wallet_balance')),
ExternalRef varchar(100) not null constraint UqEscrowFundingRef unique,
FundingStatus varchar(20) not null default 'captured' constraint CkEscrowFundingStatus check(FundingStatus in('authorized','captured','refunded','chargeback')),
FundedAt datetime2 not null default sysutcdatetime()
);

create table dbo.LedgerTransaction(
TxnId bigint identity(1,1) not null constraint PkLedgerTransaction primary key,
TxnType varchar(30) not null constraint CkLedgerTxnType check(TxnType in('escrow_fund','milestone_release','platform_fee','compute_reimburse','refund','payout','adjustment')),
EngagementId int null constraint FkLedgerTxnEngagement foreign key references dbo.Engagement(EngagementId),
ReferenceCode varchar(80) not null constraint UqLedgerTxnRef unique,
Description nvarchar(300) not null,
CreatedByUserId int not null constraint FkLedgerTxnCreator foreign key references dbo.UserAccount(UserId),
CreatedAt datetime2 not null default sysutcdatetime()
);

create table dbo.LedgerEntry(
EntryId bigint identity(1,1) not null constraint PkLedgerEntry primary key,
TxnId bigint not null constraint FkLedgerEntryTxn foreign key references dbo.LedgerTransaction(TxnId),
WalletId int null constraint FkLedgerEntryWallet foreign key references dbo.WalletAccount(WalletId),
AccountBucket varchar(30) not null constraint CkLedgerEntryBucket check(AccountBucket in('client_funding','escrow_pool','pouncer_pending','pouncer_available','platform_revenue','payout_clearing')),
Direction char(2) not null constraint CkLedgerEntryDir check(Direction in('DR','CR')),
AmountUsd decimal(14,2) not null constraint CkLedgerEntryAmount check(AmountUsd>0),
CreatedAt datetime2 not null default sysutcdatetime()
);

create table dbo.PayoutMethod(
MethodId int identity(1,1) not null constraint PkPayoutMethod primary key,
UserId int not null constraint FkPayoutMethodUser foreign key references dbo.UserAccount(UserId),
MethodType varchar(25) not null constraint CkPayoutMethodType check(MethodType in('bank_wire','payoneer','wise')),
AccountHolderName nvarchar(160) not null,
AccountMask varchar(40) not null,
IsDefault bit not null default 1,
CreatedAt datetime2 not null default sysutcdatetime()
);

create table dbo.PayoutRequest(
PayoutId int identity(1,1) not null constraint PkPayoutRequest primary key,
PouncerId int not null constraint FkPayoutRequestPouncer foreign key references dbo.PouncerProfile(PouncerId),
WalletId int not null constraint FkPayoutRequestWallet foreign key references dbo.WalletAccount(WalletId),
MethodId int not null constraint FkPayoutRequestMethod foreign key references dbo.PayoutMethod(MethodId),
AmountUsd decimal(12,2) not null constraint CkPayoutRequestAmount check(AmountUsd>=10.00),
PayoutStatus varchar(20) not null default 'requested' constraint CkPayoutRequestStatus check(PayoutStatus in('requested','approved','paid','rejected')),
ReviewedByStaffId int null constraint FkPayoutRequestStaff foreign key references dbo.AdminStaff(StaffId),
RequestedAt datetime2 not null default sysutcdatetime(),
ProcessedAt datetime2 null
);

create table dbo.Dispute(
DisputeId int identity(1,1) not null constraint PkDispute primary key,
EngagementId int not null constraint FkDisputeEngagement foreign key references dbo.Engagement(EngagementId),
MilestoneId int null constraint FkDisputeMilestone foreign key references dbo.EngagementMilestone(MilestoneId),
OpenedByUserId int not null constraint FkDisputeOpener foreign key references dbo.UserAccount(UserId),
ReasonCode varchar(30) not null constraint CkDisputeReason check(ReasonCode in('missed_deadline','quality_mismatch','scope_creep','ip_breach','unresponsive')),
Description nvarchar(2000) not null,
DisputeStatus varchar(20) not null default 'open' constraint CkDisputeStatus check(DisputeStatus in('open','under_review','resolved_client','resolved_pouncer','split_settled')),
AssignedStaffId int null constraint FkDisputeStaff foreign key references dbo.AdminStaff(StaffId),
ResolutionNotes nvarchar(1500) null,
OpenedAt datetime2 not null default sysutcdatetime(),
ResolvedAt datetime2 null
);

create table dbo.DlpIncident(
IncidentId int identity(1,1) not null constraint PkDlpIncident primary key,
SenderUserId int not null constraint FkDlpIncidentSender foreign key references dbo.UserAccount(UserId),
ContextType varchar(20) not null constraint CkDlpContextType check(ContextType in('project','engagement','direct')),
ContextId int not null,
MongoMessageObjectId char(24) not null constraint UqDlpMongoId unique,
MatchedCategory varchar(30) not null constraint CkDlpCategory check(MatchedCategory in('phone','email','off_platform_chat','direct_payment')),
RiskScore tinyint not null constraint CkDlpRiskScore check(RiskScore between 1 and 100),
SnippetRedacted nvarchar(300) not null,
IncidentStatus varchar(20) not null default 'quarantined' constraint CkDlpStatus check(IncidentStatus in('quarantined','cleared_false_positive','confirmed_violation')),
ReviewedByStaffId int null constraint FkDlpStaff foreign key references dbo.AdminStaff(StaffId),
DetectedAt datetime2 not null default sysutcdatetime(),
ReviewedAt datetime2 null
);

create table dbo.PolicyStrike(
StrikeId int identity(1,1) not null constraint PkPolicyStrike primary key,
UserId int not null constraint FkPolicyStrikeUser foreign key references dbo.UserAccount(UserId),
DlpIncidentId int null constraint FkPolicyStrikeDlp foreign key references dbo.DlpIncident(IncidentId),
DisputeId int null constraint FkPolicyStrikeDispute foreign key references dbo.Dispute(DisputeId),
IssuedByStaffId int not null constraint FkPolicyStrikeStaff foreign key references dbo.AdminStaff(StaffId),
SeverityPoints tinyint not null constraint CkPolicyStrikePoints check(SeverityPoints between 1 and 5),
Reason nvarchar(500) not null,
IssuedAt datetime2 not null default sysutcdatetime()
);

create index IxClawActiveSpecialty on dbo.Claw(SpecialtyId,PouncerId) where ClawStatus='active';
create index IxProjectOpenSpecialty on dbo.Project(SpecialtyId,DeadlineAt) where ProjectStatus='open';
create index IxProposalProjectStatus on dbo.Proposal(ProjectId,ProposalStatus);
create index IxEngagementActiveParties on dbo.Engagement(PouncerId,ClientId,EngagementStatus) where EngagementStatus in('awaiting_escrow','awaiting_nda','active','in_review');
create index IxFileAssetPendingScan on dbo.FileAsset(ScanStatus,UploadedAt) where ScanStatus in('pending','scanning');
create index IxLedgerEntryTxnWallet on dbo.LedgerEntry(TxnId,WalletId);
create index IxDlpIncidentQuarantined on dbo.DlpIncident(IncidentStatus,DetectedAt) where IncidentStatus='quarantined';
end try
begin catch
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
declare @ReviewTally int;
declare @RatingSum decimal(10,2);
declare @PriorWeight decimal(5,2)=5.00;
declare @PriorMean decimal(3,2)=4.20;
select @ReviewTally=count(*),@RatingSum=coalesce(sum(cast(OverallRating as decimal(10,2))),0)
from dbo.Review
where RevieweeUserId=@PouncerId and ReviewerRole='client';
return cast(((@PriorWeight*@PriorMean)+@RatingSum)/(@PriorWeight+@ReviewTally) as decimal(3,2));
end
go
create or alter function dbo.FnCalcFeeSplit(@LaborUsd decimal(12,2),@ComputeUsd decimal(12,2),@FeePct decimal(4,2))
returns table
as
return(
select
cast(@LaborUsd+@ComputeUsd as decimal(12,2)) as GrossUsd,
cast(round(@LaborUsd*(@FeePct/100.0),2) as decimal(12,2)) as PlatformFeeUsd,
cast((@LaborUsd-round(@LaborUsd*(@FeePct/100.0),2))+@ComputeUsd as decimal(12,2)) as PouncerNetUsd
);
go
create or alter function dbo.FnOnTimeRate(@PouncerId int)
returns decimal(5,2)
as
begin
declare @TotalCompleted int;
declare @OnTimeTally int;
select @TotalCompleted=count(*),@OnTimeTally=coalesce(sum(case when CompletedAt<=DueAt then 1 else 0 end),0)
from dbo.Engagement
where PouncerId=@PouncerId and EngagementStatus='completed';
if @TotalCompleted=0 return 100.00;
return cast((cast(@OnTimeTally as decimal(10,2))/@TotalCompleted)*100.00 as decimal(5,2));
end
go
create or alter function dbo.FnMeritRankFor(@CompletedTally int,@BayesianScore decimal(3,2),@OnTimePct decimal(5,2))
returns int
as
begin
declare @ChosenRankId int;
select top 1 @ChosenRankId=RankId
from dbo.MeritRank
where MinCompletedEngagements<=@CompletedTally and MinBayesianRating<=@BayesianScore and MinOnTimePct<=@OnTimePct
order by MinCompletedEngagements desc,MinBayesianRating desc;
if @ChosenRankId is null select top 1 @ChosenRankId=RankId from dbo.MeritRank order by MinCompletedEngagements asc;
return @ChosenRankId;
end
go
create or alter function dbo.FnEscrowBalance(@EngagementId int)
returns decimal(14,2)
as
begin
declare @HeldBalance decimal(14,2);
select @HeldBalance=coalesce(sum(case when le.Direction='CR' then le.AmountUsd else -le.AmountUsd end),0.00)
from dbo.LedgerEntry le
join dbo.LedgerTransaction lt on lt.TxnId=le.TxnId
where lt.EngagementId=@EngagementId and le.AccountBucket='escrow_pool';
return @HeldBalance;
end
go
go

use PouncersDB;
go
create or alter view dbo.VwPouncerSummary
as
select
ua.UserId as PouncerId,
ua.DisplayName,
ua.Email,
ua.CountryCode,
mr.RankCode,
mr.RankTitle,
mr.PlatformFeePct,
pp.Headline,
pp.HourlyRateUsd,
pp.AvailabilityStatus,
pp.KycStatus,
pp.ActiveEngagementsCount,
pp.MaxConcurrentEngagements,
dbo.FnBayesianRating(ua.UserId) as BayesianRating,
dbo.FnOnTimeRate(ua.UserId) as OnTimePct,
(select count(*) from dbo.Claw c where c.PouncerId=ua.UserId and c.ClawStatus='active') as ActiveClawsTally,
(select count(*) from dbo.Engagement e where e.PouncerId=ua.UserId and e.EngagementStatus='completed') as CompletedEngagementsTally,
coalesce((select sum(e.PouncerNetUsd) from dbo.Engagement e where e.PouncerId=ua.UserId and e.EngagementStatus='completed'),0.00) as LifetimeNetEarningsUsd
from dbo.UserAccount ua
join dbo.PouncerProfile pp on pp.PouncerId=ua.UserId
join dbo.MeritRank mr on mr.RankId=pp.RankId;
go
create or alter view dbo.VwClientProjectTracker
as
select
p.ProjectId,
p.ClientId,
ua.DisplayName as ClientName,
d.DomainName,
s.SpecialtyName,
p.Title,
p.BudgetMinUsd,
p.BudgetMaxUsd,
p.ComputeBudgetUsd,
p.PositionsAvailable,
p.PositionsFilled,
p.IsConfidential,
p.RequiresNda,
p.ProjectStatus,
p.DeadlineAt,
p.CreatedAt,
(select count(*) from dbo.Proposal pr where pr.ProjectId=p.ProjectId) as ProposalTally,
(select count(*) from dbo.Engagement e where e.ProjectId=p.ProjectId and e.EngagementStatus in('awaiting_escrow','awaiting_nda','active','in_review')) as ActiveEngagementTally
from dbo.Project p
join dbo.UserAccount ua on ua.UserId=p.ClientId
join dbo.AiSpecialty s on s.SpecialtyId=p.SpecialtyId
join dbo.AiDomain d on d.DomainId=s.DomainId;
go
create or alter view dbo.VwPaymentEscrowSummary
as
select
e.EngagementId,
e.SourceType,
e.EngagementStatus,
cu.DisplayName as ClientName,
pu.DisplayName as PouncerName,
e.AgreedLaborUsd,
e.ComputeAmountUsd,
e.PlatformFeePct,
e.PlatformFeeUsd,
e.PouncerNetUsd,
coalesce((select sum(ef.GrossAmountUsd) from dbo.EscrowFunding ef where ef.EngagementId=e.EngagementId and ef.FundingStatus='captured'),0.00) as TotalFundedUsd,
dbo.FnEscrowBalance(e.EngagementId) as RemainingEscrowUsd,
e.DueAt,
e.CompletedAt
from dbo.Engagement e
join dbo.UserAccount cu on cu.UserId=e.ClientId
join dbo.UserAccount pu on pu.UserId=e.PouncerId;
go
create or alter view dbo.VwPlatformRevenueMonthly
as
select
year(lt.CreatedAt) as RevenueYear,
month(lt.CreatedAt) as RevenueMonth,
count(distinct lt.EngagementId) as ActiveEngagementsTally,
coalesce(sum(case when lt.TxnType='escrow_fund' and le.AccountBucket='escrow_pool' and le.Direction='CR' then le.AmountUsd else 0 end),0.00) as GrossEscrowVolumeUsd,
coalesce(sum(case when le.AccountBucket='platform_revenue' and le.Direction='CR' then le.AmountUsd else 0 end),0.00) as RecognizedFeeRevenueUsd,
coalesce(sum(case when lt.TxnType='payout' and le.AccountBucket='payout_clearing' and le.Direction='CR' then le.AmountUsd else 0 end),0.00) as TotalPayoutsUsd
from dbo.LedgerTransaction lt
join dbo.LedgerEntry le on le.TxnId=lt.TxnId
group by year(lt.CreatedAt),month(lt.CreatedAt);
go
create or alter view dbo.VwHuntFunnel
as
select
d.DomainCode,
d.DomainName,
s.SpecialtyName,
count(distinct p.ProjectId) as TotalHuntsTally,
sum(case when p.ProjectStatus='open' then 1 else 0 end) as OpenHuntsTally,
sum(case when p.ProjectStatus='in_progress' then 1 else 0 end) as InProgressHuntsTally,
sum(case when p.ProjectStatus='completed' then 1 else 0 end) as CompletedHuntsTally,
count(distinct pr.ProposalId) as TotalProposalsTally,
coalesce(avg(p.BudgetMaxUsd),0.00) as AvgMaxBudgetUsd
from dbo.AiDomain d
join dbo.AiSpecialty s on s.DomainId=d.DomainId
left join dbo.Project p on p.SpecialtyId=s.SpecialtyId
left join dbo.Proposal pr on pr.ProjectId=p.ProjectId
group by d.DomainCode,d.DomainName,s.SpecialtyName;
go
create or alter view dbo.VwDlpAdminQueue
as
select
di.IncidentId,
di.SenderUserId,
ua.DisplayName as SenderName,
ua.Email as SenderEmail,
di.ContextType,
di.ContextId,
di.MongoMessageObjectId,
di.MatchedCategory,
di.RiskScore,
di.SnippetRedacted,
di.IncidentStatus,
di.DetectedAt,
di.ReviewedAt,
st.DisplayName as ReviewedByName,
coalesce((select sum(ps.SeverityPoints) from dbo.PolicyStrike ps where ps.UserId=di.SenderUserId),0) as SenderTotalStrikePoints
from dbo.DlpIncident di
join dbo.UserAccount ua on ua.UserId=di.SenderUserId
left join dbo.UserAccount st on st.UserId=di.ReviewedByStaffId;
go
go

use PouncersDB;
go
create or alter trigger dbo.TrgAdminStaffDisjointGuard
on dbo.AdminStaff
after insert,update
as
begin
set nocount on;
if exists(select 1 from inserted i join dbo.UserAccount ua on ua.UserId=i.StaffId where ua.IsPouncer=1)
or exists(select 1 from inserted i join dbo.PouncerProfile pp on pp.PouncerId=i.StaffId)
begin
throw 50001,'Staff members cannot hold active Pouncer accounts.',1;
end
end
go
create or alter trigger dbo.TrgProposalSelfDealingGuard
on dbo.Proposal
after insert,update
as
begin
set nocount on;
if exists(select 1 from inserted i join dbo.Project p on p.ProjectId=i.ProjectId where p.ClientId=i.PouncerId)
or exists(select 1 from inserted i join dbo.Project p on p.ProjectId=i.ProjectId join dbo.OrgMember om on om.OrgId=p.OrgId and om.UserId=i.PouncerId)
begin
throw 50002,'Pouncer cannot submit a proposal to their own or affiliated organization Hunt.',1;
end
end
go
create or alter trigger dbo.TrgProposalAcceptanceGuard
on dbo.Proposal
after update
as
begin
set nocount on;
if not update(ProposalStatus) return;
if exists(
select 1 from inserted i
join deleted d on d.ProposalId=i.ProposalId
join dbo.Project p on p.ProjectId=i.ProjectId
where i.ProposalStatus='accepted' and d.ProposalStatus<>'accepted'
and (p.ProjectStatus not in('open','in_progress') or p.PositionsFilled>=p.PositionsAvailable)
)
begin
throw 50003,'Hunt has no open positions available for proposal acceptance.',1;
end
if exists(
select 1 from inserted i
join deleted d on d.ProposalId=i.ProposalId
join dbo.PouncerProfile pp on pp.PouncerId=i.PouncerId
where i.ProposalStatus='accepted' and d.ProposalStatus<>'accepted'
and pp.ActiveEngagementsCount>=pp.MaxConcurrentEngagements
)
begin
throw 50004,'Pouncer has reached maximum concurrent engagement capacity.',1;
end
end
go
create or alter trigger dbo.TrgEngagementActivationGuard
on dbo.Engagement
after update
as
begin
set nocount on;
if not update(EngagementStatus) return;
if exists(
select 1 from inserted i
join deleted d on d.EngagementId=i.EngagementId
where i.EngagementStatus='active' and d.EngagementStatus<>'active'
and not exists(select 1 from dbo.EscrowFunding ef where ef.EngagementId=i.EngagementId and ef.FundingStatus='captured')
)
begin
throw 50005,'Engagement cannot activate before escrow funding is captured.',1;
end
if exists(
select 1 from inserted i
join deleted d on d.EngagementId=i.EngagementId
left join dbo.Project p on p.ProjectId=i.ProjectId
where i.EngagementStatus='active' and d.EngagementStatus<>'active'
and (coalesce(p.RequiresNda,0)=1 or exists(select 1 from dbo.NdaAgreement na where na.EngagementId=i.EngagementId))
and not exists(select 1 from dbo.NdaAgreement na where na.EngagementId=i.EngagementId and na.Status='signed')
)
begin
throw 50006,'Confidential engagement requires a signed NDA before activation.',1;
end
end
go
create or alter trigger dbo.TrgEngagementCapacitySync
on dbo.Engagement
after insert,update
as
begin
set nocount on;
update pp
set
pp.ActiveEngagementsCount=(select count(*) from dbo.Engagement e where e.PouncerId=pp.PouncerId and e.EngagementStatus in('awaiting_escrow','awaiting_nda','active','in_review')),
pp.AvailabilityStatus=case
when (select count(*) from dbo.Engagement e where e.PouncerId=pp.PouncerId and e.EngagementStatus in('awaiting_escrow','awaiting_nda','active','in_review'))>=pp.MaxConcurrentEngagements then 'busy'
when pp.AvailabilityStatus='busy' then 'available'
else pp.AvailabilityStatus
end,
pp.UpdatedAt=sysutcdatetime()
from dbo.PouncerProfile pp
where pp.PouncerId in(select PouncerId from inserted union select PouncerId from deleted);
end
go
create or alter trigger dbo.TrgDeliveryScanGate
on dbo.DeliverySubmission
after insert,update
as
begin
set nocount on;
if exists(
select 1 from inserted i
join dbo.FileAsset fa on fa.FileId=i.PrimaryFileId
where fa.ScanStatus<>'clean'
)
begin
throw 50007,'Deliverable file must pass malware scan with clean status before submission.',1;
end
if not exists(select 1 from deleted) and exists(
select 1 from inserted i
join dbo.EngagementMilestone em on em.MilestoneId=i.MilestoneId
where em.MilestoneStatus not in('funded','submitted')
)
begin
throw 50008,'Deliveries can only be submitted against funded milestones.',1;
end
end
go
create or alter trigger dbo.TrgReviewPartyGate
on dbo.Review
after insert
as
begin
set nocount on;
if exists(
select 1 from inserted i
join dbo.Engagement e on e.EngagementId=i.EngagementId
where e.EngagementStatus<>'completed'
)
begin
throw 50009,'Reviews can only be submitted after engagement completion.',1;
end
if exists(
select 1 from inserted i
join dbo.Engagement e on e.EngagementId=i.EngagementId
where not(
(i.ReviewerRole='client' and i.ReviewerUserId=e.ClientId and i.RevieweeUserId=e.PouncerId)
or
(i.ReviewerRole='pouncer' and i.ReviewerUserId=e.PouncerId and i.RevieweeUserId=e.ClientId)
)
)
begin
throw 50010,'Reviewer and reviewee must be opposing parties on the engagement.',1;
end
end
go
create or alter trigger dbo.TrgLedgerEntryBalanceGuard
on dbo.LedgerEntry
after insert,update,delete
as
begin
set nocount on;
if exists(
select le.TxnId
from dbo.LedgerEntry le
where le.TxnId in(select TxnId from inserted union select TxnId from deleted)
group by le.TxnId
having count(*)<2
or sum(case when le.Direction='DR' then le.AmountUsd else 0.00 end)<>sum(case when le.Direction='CR' then le.AmountUsd else 0.00 end)
)
begin
throw 50011,'Double-entry ledger transaction is unbalanced or incomplete.',1;
end
end
go
create or alter trigger dbo.TrgDlpAutoStrike
on dbo.DlpIncident
after update
as
begin
set nocount on;
if not update(IncidentStatus) return;
insert into dbo.PolicyStrike(UserId,DlpIncidentId,IssuedByStaffId,SeverityPoints,Reason)
select
i.SenderUserId,
i.IncidentId,
coalesce(i.ReviewedByStaffId,(select top 1 StaffId from dbo.AdminStaff)),
case when i.RiskScore>=85 then 3 else 1 end,
concat('Confirmed DLP policy violation (',i.MatchedCategory,')')
from inserted i
join deleted d on d.IncidentId=i.IncidentId
where i.IncidentStatus='confirmed_violation'
and d.IncidentStatus<>'confirmed_violation'
and not exists(select 1 from dbo.PolicyStrike ps where ps.DlpIncidentId=i.IncidentId);
end
go
create or alter trigger dbo.TrgProjectAuditLog
on dbo.Project
after update
as
begin
set nocount on;
if not(update(ProjectStatus) or update(BudgetMaxUsd) or update(PositionsFilled)) return;
insert into dbo.DataAuditLog(TableName,RecordKey,ActionType,ChangedByUserId,OldValuesJson,NewValuesJson)
select
'Project',
cast(i.ProjectId as nvarchar(100)),
'update',
i.ClientId,
(select d.ProjectStatus,d.BudgetMaxUsd,d.PositionsFilled for json path,without_array_wrapper),
(select i.ProjectStatus,i.BudgetMaxUsd,i.PositionsFilled for json path,without_array_wrapper)
from inserted i
join deleted d on d.ProjectId=i.ProjectId;
end
go
go

use PouncersDB;
go
create or alter procedure dbo.UspRegisterUser
@Email nvarchar(255),
@PasswordHash nvarchar(255),
@DisplayName nvarchar(120),
@CountryCode char(2)='US',
@IsClient bit=1,
@IsPouncer bit=0,
@AnalyticsConsent bit=0
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if exists(select 1 from dbo.UserAccount where Email=@Email) throw 50020,'Email is already registered.',1;
declare @NewUserId int;
insert into dbo.UserAccount(Email,PasswordHash,DisplayName,CountryCode,IsClient,IsPouncer)
values(@Email,@PasswordHash,@DisplayName,@CountryCode,@IsClient,@IsPouncer);
set @NewUserId=scope_identity();
insert into dbo.WalletAccount(UserId) values(@NewUserId);
if @IsClient=1 insert into dbo.ClientProfile(ClientId) values(@NewUserId);
if @IsPouncer=1
begin
declare @StarterRankId int;
select top 1 @StarterRankId=RankId from dbo.MeritRank order by MinCompletedEngagements asc;
insert into dbo.PouncerProfile(PouncerId,RankId,Headline,Bio,HourlyRateUsd)
values(@NewUserId,@StarterRankId,concat(@DisplayName,' - AI Specialist'),'AI engineer ready for specialized engagements.',45.00);
end
insert into dbo.UserConsent(UserId,ConsentType,IsGranted)
values(@NewUserId,'terms',1),(@NewUserId,'privacy',1),(@NewUserId,'behavior_analytics',@AnalyticsConsent);
commit tran;
select UserId,Email,DisplayName,CountryCode,AccountStatus,IsClient,IsPouncer,CreatedAt from dbo.UserAccount where UserId=@NewUserId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspActivatePouncer
@UserId int,
@Headline nvarchar(180),
@Bio nvarchar(2000),
@HourlyRateUsd decimal(10,2),
@GitHubUrl nvarchar(300)=null,
@HuggingFaceUrl nvarchar(300)=null
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if exists(select 1 from dbo.AdminStaff where StaffId=@UserId) throw 50001,'Staff members cannot activate Pouncer profiles.',1;
update dbo.UserAccount set IsPouncer=1 where UserId=@UserId;
if exists(select 1 from dbo.PouncerProfile where PouncerId=@UserId)
begin
update dbo.PouncerProfile
set Headline=@Headline,Bio=@Bio,HourlyRateUsd=@HourlyRateUsd,GitHubUrl=@GitHubUrl,HuggingFaceUrl=@HuggingFaceUrl,UpdatedAt=sysutcdatetime()
where PouncerId=@UserId;
end
else
begin
declare @StarterRankId int;
select top 1 @StarterRankId=RankId from dbo.MeritRank order by MinCompletedEngagements asc;
insert into dbo.PouncerProfile(PouncerId,RankId,Headline,Bio,HourlyRateUsd,GitHubUrl,HuggingFaceUrl)
values(@UserId,@StarterRankId,@Headline,@Bio,@HourlyRateUsd,@GitHubUrl,@HuggingFaceUrl);
end
commit tran;
select * from dbo.VwPouncerSummary where PouncerId=@UserId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspPublishProject
@ClientId int,
@OrgId int=null,
@SpecialtyId int,
@Title nvarchar(200),
@Summary nvarchar(3000),
@MongoSpecObjectId char(24)=null,
@BudgetMinUsd decimal(12,2),
@BudgetMaxUsd decimal(12,2),
@ComputeBudgetUsd decimal(12,2)=0,
@PositionsAvailable int=1,
@IsConfidential bit=0,
@RequiresNda bit=0,
@DeadlineAt datetime2
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.ClientProfile where ClientId=@ClientId) insert into dbo.ClientProfile(ClientId) values(@ClientId);
declare @NewProjectId int;
insert into dbo.Project(ClientId,OrgId,SpecialtyId,Title,Summary,MongoSpecObjectId,BudgetMinUsd,BudgetMaxUsd,ComputeBudgetUsd,PositionsAvailable,IsConfidential,RequiresNda,ProjectStatus,DeadlineAt)
values(@ClientId,@OrgId,@SpecialtyId,@Title,@Summary,@MongoSpecObjectId,@BudgetMinUsd,@BudgetMaxUsd,@ComputeBudgetUsd,@PositionsAvailable,@IsConfidential,@RequiresNda,'open',@DeadlineAt);
set @NewProjectId=scope_identity();
commit tran;
select * from dbo.VwClientProjectTracker where ProjectId=@NewProjectId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspSubmitProposal
@ProjectId int,
@PouncerId int,
@CoverPitch nvarchar(2500),
@ProposedLaborUsd decimal(12,2),
@ProposedComputeUsd decimal(12,2)=0,
@ProposedDays int
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.Project where ProjectId=@ProjectId and ProjectStatus in('open','in_progress')) throw 50021,'Hunt is not open for proposals.',1;
declare @NewProposalId int;
insert into dbo.Proposal(ProjectId,PouncerId,CoverPitch,ProposedLaborUsd,ProposedComputeUsd,ProposedDays)
values(@ProjectId,@PouncerId,@CoverPitch,@ProposedLaborUsd,@ProposedComputeUsd,@ProposedDays);
set @NewProposalId=scope_identity();
commit tran;
select * from dbo.Proposal where ProposalId=@NewProposalId;
end try
begin catch
if @@trancount>0 rollback tran;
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
declare @ProjectId int;
declare @PouncerId int;
declare @LaborUsd decimal(12,2);
declare @ComputeUsd decimal(12,2);
declare @ProposedDays int;
declare @RequiresNda bit;
declare @IsConfidential bit;
declare @PositionsAvail int;
declare @PositionsFilled int;
select
@ProjectId=pr.ProjectId,
@PouncerId=pr.PouncerId,
@LaborUsd=pr.ProposedLaborUsd,
@ComputeUsd=pr.ProposedComputeUsd,
@ProposedDays=pr.ProposedDays,
@RequiresNda=p.RequiresNda,
@IsConfidential=p.IsConfidential,
@PositionsAvail=p.PositionsAvailable,
@PositionsFilled=p.PositionsFilled
from dbo.Proposal pr
join dbo.Project p on p.ProjectId=pr.ProjectId
where pr.ProposalId=@ProposalId and p.ClientId=@ClientId and pr.ProposalStatus in('submitted','shortlisted');
if @ProjectId is null throw 50022,'Proposal not found or unauthorized.',1;
declare @FeePct decimal(4,2);
select @FeePct=mr.PlatformFeePct
from dbo.PouncerProfile pp
join dbo.MeritRank mr on mr.RankId=pp.RankId
where pp.PouncerId=@PouncerId;
declare @FeeUsd decimal(12,2);
declare @NetUsd decimal(12,2);
declare @GrossUsd decimal(12,2);
select @GrossUsd=GrossUsd,@FeeUsd=PlatformFeeUsd,@NetUsd=PouncerNetUsd from dbo.FnCalcFeeSplit(@LaborUsd,@ComputeUsd,@FeePct);
update dbo.Proposal set ProposalStatus='accepted' where ProposalId=@ProposalId;
update dbo.Project
set PositionsFilled=PositionsFilled+1,ProjectStatus='in_progress'
where ProjectId=@ProjectId;
if (@PositionsFilled+1)>=@PositionsAvail
begin
update dbo.Proposal set ProposalStatus='rejected' where ProjectId=@ProjectId and ProposalStatus in('submitted','shortlisted');
end
declare @NewEngagementId int;
declare @DueAt datetime2=dateadd(day,@ProposedDays,sysutcdatetime());
insert into dbo.Engagement(SourceType,ProjectId,ProposalId,ClientId,PouncerId,AgreedLaborUsd,ComputeAmountUsd,PlatformFeePct,PlatformFeeUsd,PouncerNetUsd,EngagementStatus,DueAt)
values('project',@ProjectId,@ProposalId,@ClientId,@PouncerId,@LaborUsd,@ComputeUsd,@FeePct,@FeeUsd,@NetUsd,'awaiting_escrow',@DueAt);
set @NewEngagementId=scope_identity();
if @RequiresNda=1 or @IsConfidential=1
begin
insert into dbo.NdaAgreement(EngagementId,Status) values(@NewEngagementId,'pending');
end
if exists(select 1 from dbo.ProposalMilestonePlan where ProposalId=@ProposalId)
begin
insert into dbo.EngagementMilestone(EngagementId,SequenceNo,Title,Description,AmountUsd,MilestoneStatus,DueAt)
select @NewEngagementId,SequenceNo,Title,DeliverableSpec,AmountUsd,'pending',dateadd(day,DueOffsetDays,sysutcdatetime())
from dbo.ProposalMilestonePlan
where ProposalId=@ProposalId;
end
else
begin
insert into dbo.EngagementMilestone(EngagementId,SequenceNo,Title,Description,AmountUsd,MilestoneStatus,DueAt)
values(@NewEngagementId,1,'Full Hunt Deliverable','Complete AI solution per Hunt specifications.',@GrossUsd,'pending',@DueAt);
end
commit tran;
select * from dbo.Engagement where EngagementId=@NewEngagementId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspCreateClawEngagement
@ClawTierId int,
@ClientId int
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @PouncerId int;
declare @LaborUsd decimal(12,2);
declare @ComputeUsd decimal(12,2);
declare @DeliveryDays int;
declare @TierTitle nvarchar(100);
declare @DeliverableSummary nvarchar(800);
select
@PouncerId=c.PouncerId,
@LaborUsd=t.LaborPriceUsd,
@ComputeUsd=t.EstimatedComputeUsd,
@DeliveryDays=t.DeliveryDays,
@TierTitle=t.TierTitle,
@DeliverableSummary=t.DeliverableSummary
from dbo.ClawPackageTier t
join dbo.Claw c on c.ClawId=t.ClawId
where t.TierId=@ClawTierId and c.ClawStatus='active';
if @PouncerId is null throw 50023,'Claw package tier is unavailable.',1;
if @PouncerId=@ClientId throw 50024,'Client cannot purchase their own Claw.',1;
if not exists(select 1 from dbo.ClientProfile where ClientId=@ClientId) insert into dbo.ClientProfile(ClientId) values(@ClientId);
declare @FeePct decimal(4,2);
select @FeePct=mr.PlatformFeePct
from dbo.PouncerProfile pp
join dbo.MeritRank mr on mr.RankId=pp.RankId
where pp.PouncerId=@PouncerId;
declare @FeeUsd decimal(12,2);
declare @NetUsd decimal(12,2);
declare @GrossUsd decimal(12,2);
select @GrossUsd=GrossUsd,@FeeUsd=PlatformFeeUsd,@NetUsd=PouncerNetUsd from dbo.FnCalcFeeSplit(@LaborUsd,@ComputeUsd,@FeePct);
declare @NewEngagementId int;
declare @DueAt datetime2=dateadd(day,@DeliveryDays,sysutcdatetime());
insert into dbo.Engagement(SourceType,ClawTierId,ClientId,PouncerId,AgreedLaborUsd,ComputeAmountUsd,PlatformFeePct,PlatformFeeUsd,PouncerNetUsd,EngagementStatus,DueAt)
values('claw',@ClawTierId,@ClientId,@PouncerId,@LaborUsd,@ComputeUsd,@FeePct,@FeeUsd,@NetUsd,'awaiting_escrow',@DueAt);
set @NewEngagementId=scope_identity();
insert into dbo.EngagementMilestone(EngagementId,SequenceNo,Title,Description,AmountUsd,MilestoneStatus,DueAt)
values(@NewEngagementId,1,@TierTitle,@DeliverableSummary,@GrossUsd,'pending',@DueAt);
commit tran;
select * from dbo.Engagement where EngagementId=@NewEngagementId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspFundEscrow
@EngagementId int,
@ClientId int,
@PaymentMethod varchar(25)='card_sim',
@ExternalRef varchar(100)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @GrossAmount decimal(12,2);
declare @CurrentStatus varchar(25);
select @GrossAmount=AgreedLaborUsd+ComputeAmountUsd,@CurrentStatus=EngagementStatus
from dbo.Engagement
where EngagementId=@EngagementId and ClientId=@ClientId;
if @GrossAmount is null throw 50025,'Engagement not found or unauthorized.',1;
if @CurrentStatus<>'awaiting_escrow' throw 50026,'Engagement is not awaiting escrow funding.',1;
insert into dbo.EscrowFunding(EngagementId,ClientId,GrossAmountUsd,PaymentMethod,ExternalRef,FundingStatus)
values(@EngagementId,@ClientId,@GrossAmount,@PaymentMethod,@ExternalRef,'captured');
declare @ClientWalletId int;
select @ClientWalletId=WalletId from dbo.WalletAccount where UserId=@ClientId;
declare @TxnId bigint;
insert into dbo.LedgerTransaction(TxnType,EngagementId,ReferenceCode,Description,CreatedByUserId)
values('escrow_fund',@EngagementId,concat('ESC-',@EngagementId,'-',@ExternalRef),'Client escrow deposit captured',@ClientId);
set @TxnId=scope_identity();
insert into dbo.LedgerEntry(TxnId,WalletId,AccountBucket,Direction,AmountUsd)
values
(@TxnId,@ClientWalletId,'client_funding','DR',@GrossAmount),
(@TxnId,null,'escrow_pool','CR',@GrossAmount);
update dbo.WalletAccount
set EscrowLockedUsd=EscrowLockedUsd+@GrossAmount,UpdatedAt=sysutcdatetime()
where WalletId=@ClientWalletId;
update dbo.EngagementMilestone
set MilestoneStatus='funded'
where EngagementId=@EngagementId and MilestoneStatus='pending';
if exists(select 1 from dbo.NdaAgreement where EngagementId=@EngagementId and Status='pending')
begin
update dbo.Engagement set EngagementStatus='awaiting_nda' where EngagementId=@EngagementId;
end
else
begin
update dbo.Engagement set EngagementStatus='active',StartedAt=sysutcdatetime() where EngagementId=@EngagementId;
end
commit tran;
select * from dbo.VwPaymentEscrowSummary where EngagementId=@EngagementId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspSignNda
@EngagementId int,
@PouncerId int,
@PouncerIpHash char(64)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.Engagement where EngagementId=@EngagementId and PouncerId=@PouncerId) throw 50027,'Unauthorized NDA signature attempt.',1;
update dbo.NdaAgreement
set PouncerSignedAt=sysutcdatetime(),PouncerIpHash=@PouncerIpHash,Status='signed'
where EngagementId=@EngagementId and Status='pending';
if exists(select 1 from dbo.Engagement where EngagementId=@EngagementId and EngagementStatus='awaiting_nda')
and exists(select 1 from dbo.EscrowFunding where EngagementId=@EngagementId and FundingStatus='captured')
begin
update dbo.Engagement
set EngagementStatus='active',StartedAt=sysutcdatetime()
where EngagementId=@EngagementId;
end
commit tran;
select * from dbo.NdaAgreement where EngagementId=@EngagementId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspSubmitDelivery
@MilestoneId int,
@PouncerId int,
@PrimaryFileId int,
@ReleaseNotes nvarchar(2000),
@MetricsJson nvarchar(1000)=null
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @EngagementId int;
select @EngagementId=em.EngagementId
from dbo.EngagementMilestone em
join dbo.Engagement e on e.EngagementId=em.EngagementId
where em.MilestoneId=@MilestoneId and e.PouncerId=@PouncerId and e.EngagementStatus in('active','in_review');
if @EngagementId is null throw 50028,'Active milestone not found for Pouncer.',1;
declare @NewDeliveryId int;
insert into dbo.DeliverySubmission(MilestoneId,PouncerId,PrimaryFileId,ReleaseNotes,MetricsJson,DeliveryStatus)
values(@MilestoneId,@PouncerId,@PrimaryFileId,@ReleaseNotes,@MetricsJson,'submitted');
set @NewDeliveryId=scope_identity();
update dbo.EngagementMilestone set MilestoneStatus='submitted' where MilestoneId=@MilestoneId;
update dbo.Engagement set EngagementStatus='in_review' where EngagementId=@EngagementId;
commit tran;
select * from dbo.DeliverySubmission where DeliveryId=@NewDeliveryId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspReleaseMilestone
@MilestoneId int,
@ClientId int
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @EngagementId int;
declare @PouncerId int;
declare @ProjectId int;
declare @SourceType varchar(15);
declare @MilestoneAmount decimal(12,2);
declare @TotalGross decimal(12,2);
declare @TotalFee decimal(12,2);
select
@EngagementId=e.EngagementId,
@PouncerId=e.PouncerId,
@ProjectId=e.ProjectId,
@SourceType=e.SourceType,
@MilestoneAmount=em.AmountUsd,
@TotalGross=e.AgreedLaborUsd+e.ComputeAmountUsd,
@TotalFee=e.PlatformFeeUsd
from dbo.EngagementMilestone em
join dbo.Engagement e on e.EngagementId=em.EngagementId
where em.MilestoneId=@MilestoneId and e.ClientId=@ClientId and em.MilestoneStatus='submitted';
if @EngagementId is null throw 50029,'Submitted milestone not found or unauthorized.',1;
declare @FeeSlice decimal(12,2)=round(@TotalFee*(@MilestoneAmount/@TotalGross),2);
declare @NetSlice decimal(12,2)=@MilestoneAmount-@FeeSlice;
declare @PouncerWalletId int;
declare @ClientWalletId int;
select @PouncerWalletId=WalletId from dbo.WalletAccount where UserId=@PouncerId;
select @ClientWalletId=WalletId from dbo.WalletAccount where UserId=@ClientId;
update dbo.EngagementMilestone set MilestoneStatus='approved',ApprovedAt=sysutcdatetime() where MilestoneId=@MilestoneId;
update dbo.DeliverySubmission set DeliveryStatus='accepted',ReviewedAt=sysutcdatetime() where MilestoneId=@MilestoneId and DeliveryStatus='submitted';
declare @TxnId bigint;
insert into dbo.LedgerTransaction(TxnType,EngagementId,ReferenceCode,Description,CreatedByUserId)
values('milestone_release',@EngagementId,concat('REL-M',@MilestoneId,'-',format(sysutcdatetime(),'yyyyMMddHHmmss')),'Milestone approved and released from escrow',@ClientId);
set @TxnId=scope_identity();
if @FeeSlice>0
begin
insert into dbo.LedgerEntry(TxnId,WalletId,AccountBucket,Direction,AmountUsd)
values
(@TxnId,null,'escrow_pool','DR',@MilestoneAmount),
(@TxnId,@PouncerWalletId,'pouncer_pending','CR',@NetSlice),
(@TxnId,null,'platform_revenue','CR',@FeeSlice);
end
else
begin
insert into dbo.LedgerEntry(TxnId,WalletId,AccountBucket,Direction,AmountUsd)
values
(@TxnId,null,'escrow_pool','DR',@MilestoneAmount),
(@TxnId,@PouncerWalletId,'pouncer_pending','CR',@NetSlice);
end
update dbo.WalletAccount set PendingClearanceUsd=PendingClearanceUsd+@NetSlice,UpdatedAt=sysutcdatetime() where WalletId=@PouncerWalletId;
update dbo.WalletAccount set EscrowLockedUsd=case when EscrowLockedUsd>=@MilestoneAmount then EscrowLockedUsd-@MilestoneAmount else 0 end,UpdatedAt=sysutcdatetime() where WalletId=@ClientWalletId;
update dbo.ClientProfile set TotalSpentUsd=TotalSpentUsd+@MilestoneAmount where ClientId=@ClientId;
if not exists(select 1 from dbo.EngagementMilestone where EngagementId=@EngagementId and MilestoneStatus<>'approved')
begin
update dbo.Engagement set EngagementStatus='completed',CompletedAt=sysutcdatetime() where EngagementId=@EngagementId;
if @SourceType='project' and @ProjectId is not null
and not exists(select 1 from dbo.Engagement where ProjectId=@ProjectId and EngagementStatus not in('completed','cancelled'))
begin
update dbo.Project set ProjectStatus='completed' where ProjectId=@ProjectId;
end
exec dbo.UspEvaluateMeritRank @PouncerId=@PouncerId;
end
else
begin
update dbo.Engagement set EngagementStatus='active' where EngagementId=@EngagementId;
end
commit tran;
select * from dbo.VwPaymentEscrowSummary where EngagementId=@EngagementId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspPostLedgerTxn
@TxnType varchar(30),
@EngagementId int=null,
@ReferenceCode varchar(80),
@Description nvarchar(300),
@CreatedByUserId int,
@DebitWalletId int=null,
@DebitBucket varchar(30),
@CreditWalletId int=null,
@CreditBucket varchar(30),
@AmountUsd decimal(14,2)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @TxnId bigint;
insert into dbo.LedgerTransaction(TxnType,EngagementId,ReferenceCode,Description,CreatedByUserId)
values(@TxnType,@EngagementId,@ReferenceCode,@Description,@CreatedByUserId);
set @TxnId=scope_identity();
insert into dbo.LedgerEntry(TxnId,WalletId,AccountBucket,Direction,AmountUsd)
values
(@TxnId,@DebitWalletId,@DebitBucket,'DR',@AmountUsd),
(@TxnId,@CreditWalletId,@CreditBucket,'CR',@AmountUsd);
commit tran;
select * from dbo.LedgerTransaction where TxnId=@TxnId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspOpenDispute
@EngagementId int,
@MilestoneId int=null,
@OpenedByUserId int,
@ReasonCode varchar(30),
@Description nvarchar(2000)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.Engagement where EngagementId=@EngagementId and (@OpenedByUserId=ClientId or @OpenedByUserId=PouncerId))
throw 50030,'Only engagement parties may open a dispute.',1;
declare @NewDisputeId int;
insert into dbo.Dispute(EngagementId,MilestoneId,OpenedByUserId,ReasonCode,Description,DisputeStatus)
values(@EngagementId,@MilestoneId,@OpenedByUserId,@ReasonCode,@Description,'open');
set @NewDisputeId=scope_identity();
update dbo.Engagement set EngagementStatus='disputed' where EngagementId=@EngagementId;
if @MilestoneId is not null update dbo.EngagementMilestone set MilestoneStatus='disputed' where MilestoneId=@MilestoneId;
commit tran;
select * from dbo.Dispute where DisputeId=@NewDisputeId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspResolveDispute
@DisputeId int,
@StaffId int,
@ResolutionOutcome varchar(25),
@ResolutionNotes nvarchar(1500)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.AdminStaff where StaffId=@StaffId) throw 50031,'Unauthorized staff dispute resolution.',1;
declare @EngagementId int;
declare @ClientId int;
declare @PouncerId int;
declare @HeldEscrow decimal(14,2);
select @EngagementId=d.EngagementId,@ClientId=e.ClientId,@PouncerId=e.PouncerId
from dbo.Dispute d
join dbo.Engagement e on e.EngagementId=d.EngagementId
where d.DisputeId=@DisputeId and d.DisputeStatus in('open','under_review');
if @EngagementId is null throw 50032,'Open dispute not found.',1;
set @HeldEscrow=dbo.FnEscrowBalance(@EngagementId);
declare @ClientWalletId int;
declare @PouncerWalletId int;
select @ClientWalletId=WalletId from dbo.WalletAccount where UserId=@ClientId;
select @PouncerWalletId=WalletId from dbo.WalletAccount where UserId=@PouncerId;
update dbo.Dispute
set DisputeStatus=@ResolutionOutcome,AssignedStaffId=@StaffId,ResolutionNotes=@ResolutionNotes,ResolvedAt=sysutcdatetime()
where DisputeId=@DisputeId;
if @HeldEscrow>0
begin
declare @TxnId bigint;
if @ResolutionOutcome='resolved_client'
begin
insert into dbo.LedgerTransaction(TxnType,EngagementId,ReferenceCode,Description,CreatedByUserId)
values('refund',@EngagementId,concat('DSP-REF-',@DisputeId),'Dispute resolved in favor of Client - escrow refunded',@StaffId);
set @TxnId=scope_identity();
insert into dbo.LedgerEntry(TxnId,WalletId,AccountBucket,Direction,AmountUsd)
values(@TxnId,null,'escrow_pool','DR',@HeldEscrow),(@TxnId,@ClientWalletId,'client_funding','CR',@HeldEscrow);
update dbo.WalletAccount set EscrowLockedUsd=case when EscrowLockedUsd>=@HeldEscrow then EscrowLockedUsd-@HeldEscrow else 0 end where WalletId=@ClientWalletId;
end
else if @ResolutionOutcome='resolved_pouncer'
begin
insert into dbo.LedgerTransaction(TxnType,EngagementId,ReferenceCode,Description,CreatedByUserId)
values('milestone_release',@EngagementId,concat('DSP-REL-',@DisputeId),'Dispute resolved in favor of Pouncer - escrow released',@StaffId);
set @TxnId=scope_identity();
insert into dbo.LedgerEntry(TxnId,WalletId,AccountBucket,Direction,AmountUsd)
values(@TxnId,null,'escrow_pool','DR',@HeldEscrow),(@TxnId,@PouncerWalletId,'pouncer_available','CR',@HeldEscrow);
update dbo.WalletAccount set AvailableBalanceUsd=AvailableBalanceUsd+@HeldEscrow where WalletId=@PouncerWalletId;
update dbo.WalletAccount set EscrowLockedUsd=case when EscrowLockedUsd>=@HeldEscrow then EscrowLockedUsd-@HeldEscrow else 0 end where WalletId=@ClientWalletId;
end
else
begin
declare @HalfShare decimal(14,2)=round(@HeldEscrow/2.0,2);
declare @ClientShare decimal(14,2)=@HeldEscrow-@HalfShare;
insert into dbo.LedgerTransaction(TxnType,EngagementId,ReferenceCode,Description,CreatedByUserId)
values('adjustment',@EngagementId,concat('DSP-SPL-',@DisputeId),'Dispute split settlement between parties',@StaffId);
set @TxnId=scope_identity();
insert into dbo.LedgerEntry(TxnId,WalletId,AccountBucket,Direction,AmountUsd)
values
(@TxnId,null,'escrow_pool','DR',@HeldEscrow),
(@TxnId,@PouncerWalletId,'pouncer_available','CR',@HalfShare),
(@TxnId,@ClientWalletId,'client_funding','CR',@ClientShare);
update dbo.WalletAccount set AvailableBalanceUsd=AvailableBalanceUsd+@HalfShare where WalletId=@PouncerWalletId;
update dbo.WalletAccount set EscrowLockedUsd=case when EscrowLockedUsd>=@HeldEscrow then EscrowLockedUsd-@HeldEscrow else 0 end where WalletId=@ClientWalletId;
end
end
update dbo.Engagement set EngagementStatus='cancelled',CompletedAt=sysutcdatetime() where EngagementId=@EngagementId;
commit tran;
select * from dbo.Dispute where DisputeId=@DisputeId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspQuarantineDlpMessage
@SenderUserId int,
@ContextType varchar(20),
@ContextId int,
@MongoMessageObjectId char(24),
@MatchedCategory varchar(30),
@RiskScore tinyint,
@SnippetRedacted nvarchar(300)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @NewIncidentId int;
insert into dbo.DlpIncident(SenderUserId,ContextType,ContextId,MongoMessageObjectId,MatchedCategory,RiskScore,SnippetRedacted,IncidentStatus)
values(@SenderUserId,@ContextType,@ContextId,@MongoMessageObjectId,@MatchedCategory,@RiskScore,@SnippetRedacted,'quarantined');
set @NewIncidentId=scope_identity();
commit tran;
select * from dbo.DlpIncident where IncidentId=@NewIncidentId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspResolveDlpIncident
@IncidentId int,
@StaffId int,
@Decision varchar(30)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
if not exists(select 1 from dbo.AdminStaff where StaffId=@StaffId) throw 50033,'Unauthorized DLP review.',1;
update dbo.DlpIncident
set IncidentStatus=@Decision,ReviewedByStaffId=@StaffId,ReviewedAt=sysutcdatetime()
where IncidentId=@IncidentId;
commit tran;
select * from dbo.VwDlpAdminQueue where IncidentId=@IncidentId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspRequestPayout
@PouncerId int,
@MethodId int,
@AmountUsd decimal(12,2)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @WalletId int;
declare @AvailUsd decimal(14,2);
select @WalletId=WalletId,@AvailUsd=AvailableBalanceUsd from dbo.WalletAccount where UserId=@PouncerId;
if @WalletId is null or @AvailUsd<@AmountUsd throw 50034,'Insufficient available balance for payout.',1;
if not exists(select 1 from dbo.PayoutMethod where MethodId=@MethodId and UserId=@PouncerId) throw 50035,'Invalid payout method.',1;
update dbo.WalletAccount set AvailableBalanceUsd=AvailableBalanceUsd-@AmountUsd,UpdatedAt=sysutcdatetime() where WalletId=@WalletId;
declare @NewPayoutId int;
insert into dbo.PayoutRequest(PouncerId,WalletId,MethodId,AmountUsd,PayoutStatus)
values(@PouncerId,@WalletId,@MethodId,@AmountUsd,'requested');
set @NewPayoutId=scope_identity();
declare @TxnId bigint;
insert into dbo.LedgerTransaction(TxnType,ReferenceCode,Description,CreatedByUserId)
values('payout',concat('PAYOUT-',@NewPayoutId),'Pouncer withdrawal initiated',@PouncerId);
set @TxnId=scope_identity();
insert into dbo.LedgerEntry(TxnId,WalletId,AccountBucket,Direction,AmountUsd)
values
(@TxnId,@WalletId,'pouncer_available','DR',@AmountUsd),
(@TxnId,null,'payout_clearing','CR',@AmountUsd);
commit tran;
select * from dbo.PayoutRequest where PayoutId=@NewPayoutId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspFindPouncersBySkills
@DomainCode varchar(20)=null,
@SkillId int=null,
@MinRating decimal(3,2)=0.00,
@OnlyAvailable bit=1
as
begin
set nocount on;
select distinct
vs.PouncerId,
vs.DisplayName,
vs.CountryCode,
vs.RankCode,
vs.RankTitle,
vs.PlatformFeePct,
vs.Headline,
vs.HourlyRateUsd,
vs.AvailabilityStatus,
vs.BayesianRating,
vs.OnTimePct,
vs.CompletedEngagementsTally
from dbo.VwPouncerSummary vs
left join dbo.PouncerSkill ps on ps.PouncerId=vs.PouncerId
left join dbo.AiSkill sk on sk.SkillId=ps.SkillId
left join dbo.AiSpecialty sp on sp.SpecialtyId=sk.SpecialtyId
left join dbo.AiDomain dm on dm.DomainId=sp.DomainId
where (@DomainCode is null or dm.DomainCode=@DomainCode)
and (@SkillId is null or ps.SkillId=@SkillId)
and vs.BayesianRating>=@MinRating
and (@OnlyAvailable=0 or vs.AvailabilityStatus='available')
order by vs.BayesianRating desc,vs.CompletedEngagementsTally desc;
end
go
create or alter procedure dbo.UspEvaluateMeritRank
@PouncerId int
as
begin
set nocount on;
declare @CompletedTally int;
declare @Rating decimal(3,2)=dbo.FnBayesianRating(@PouncerId);
declare @OnTime decimal(5,2)=dbo.FnOnTimeRate(@PouncerId);
select @CompletedTally=count(*) from dbo.Engagement where PouncerId=@PouncerId and EngagementStatus='completed';
declare @TargetRankId int=dbo.FnMeritRankFor(@CompletedTally,@Rating,@OnTime);
declare @NewMaxCap int;
select @NewMaxCap=MaxActiveCapacity from dbo.MeritRank where RankId=@TargetRankId;
update dbo.PouncerProfile
set RankId=@TargetRankId,MaxConcurrentEngagements=@NewMaxCap,UpdatedAt=sysutcdatetime()
where PouncerId=@PouncerId;
end
go
create or alter procedure dbo.UspJobClearBalances
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
update dbo.WalletAccount
set
AvailableBalanceUsd=AvailableBalanceUsd+PendingClearanceUsd,
PendingClearanceUsd=0.00,
UpdatedAt=sysutcdatetime()
where PendingClearanceUsd>0;
commit tran;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspJobAutoAcceptDeliveries
as
begin
set nocount on;
declare @CutoffUtc datetime2=dateadd(hour,-72,sysutcdatetime());
declare @TargetMilestoneId int;
declare @TargetClientId int;
declare MilestoneCursor cursor local fast_forward for
select em.MilestoneId,e.ClientId
from dbo.EngagementMilestone em
join dbo.Engagement e on e.EngagementId=em.EngagementId
join dbo.DeliverySubmission ds on ds.MilestoneId=em.MilestoneId and ds.DeliveryStatus='submitted'
where em.MilestoneStatus='submitted' and ds.SubmittedAt<=@CutoffUtc;
open MilestoneCursor;
fetch next from MilestoneCursor into @TargetMilestoneId,@TargetClientId;
while @@fetch_status=0
begin
exec dbo.UspReleaseMilestone @MilestoneId=@TargetMilestoneId,@ClientId=@TargetClientId;
fetch next from MilestoneCursor into @TargetMilestoneId,@TargetClientId;
end
close MilestoneCursor;
deallocate MilestoneCursor;
end
go
create or alter procedure dbo.UspJobFlagLateEngagements
as
begin
set nocount on;
select
e.EngagementId,
e.ClientId,
e.PouncerId,
e.EngagementStatus,
e.DueAt
from dbo.Engagement e
where e.EngagementStatus in('active','in_review') and e.DueAt<sysutcdatetime();
end
go
go

use PouncersDB;
go
begin try
grant execute on schema::dbo to ApiRuntime;
grant select on schema::dbo to ApiRuntime;
deny insert,update,delete on schema::dbo to ApiRuntime;
grant select on dbo.VwPouncerSummary to ReportReader;
grant select on dbo.VwClientProjectTracker to ReportReader;
grant select on dbo.VwPaymentEscrowSummary to ReportReader;
grant select on dbo.VwPlatformRevenueMonthly to ReportReader;
grant select on dbo.VwHuntFunnel to ReportReader;
grant select on dbo.VwDlpAdminQueue to ReportReader;
deny insert,update,delete,execute on schema::dbo to ReportReader;
end try
begin catch
throw;
end catch
go
go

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
go

use PouncersDB;
go
set nocount on;
declare @PassTally int=0;

begin try
insert into dbo.MeritRank(RankCode,RankTitle,MinCompletedEngagements,MinBayesianRating,MinOnTimePct,PlatformFeePct,MaxActiveCapacity)
values('invalid_tier','Invalid Tier',50,4.90,99.00,45.00,12);
raiserror('FAIL: Test 1 allowed invalid PlatformFeePct > 30%%',16,1);
end try
begin catch
set @PassTally=@PassTally+1;
print concat('[PASS] Test 1 (Invalid Fee Rate): ',error_message());
end catch

begin try
update dbo.Proposal set ProposalStatus='accepted' where ProposalId=12;
raiserror('FAIL: Test 2 allowed duplicate award on 1-position Hunt',16,1);
end try
begin catch
set @PassTally=@PassTally+1;
print concat('[PASS] Test 2 (Duplicate Hunt Award): ',error_message());
end catch

begin try
delete from dbo.AiSkill where SkillId=1;
raiserror('FAIL: Test 3 allowed deleting referenced AiSkill',16,1);
end try
begin catch
set @PassTally=@PassTally+1;
print concat('[PASS] Test 3 (Delete Referenced Skill): ',error_message());
end catch

begin try
begin tran;
insert into dbo.LedgerTransaction(TxnType,ReferenceCode,Description,CreatedByUserId)
values('adjustment','UNBALANCED-TEST-999','Deliberate single-sided entry test',21);
declare @BadTxnId bigint=scope_identity();
insert into dbo.LedgerEntry(TxnId,AccountBucket,Direction,AmountUsd)
values(@BadTxnId,'escrow_pool','DR',500.00);
commit tran;
raiserror('FAIL: Test 4 allowed unbalanced double-entry ledger transaction',16,1);
end try
begin catch
if @@trancount>0 rollback tran;
set @PassTally=@PassTally+1;
print concat('[PASS] Test 4 (Unbalanced Ledger Entry): ',error_message());
end catch

begin try
update dbo.Engagement set EngagementStatus='active' where EngagementId=12;
raiserror('FAIL: Test 5 allowed confidential engagement activation without signed NDA',16,1);
end try
begin catch
set @PassTally=@PassTally+1;
print concat('[PASS] Test 5 (Confidential Engagement Without NDA): ',error_message());
end catch

begin try
exec dbo.UspSubmitDelivery @MilestoneId=11,@PouncerId=1,@PrimaryFileId=25,@ReleaseNotes=N'Attempting infected model upload';
raiserror('FAIL: Test 6 allowed submitting infected FileAsset',16,1);
end try
begin catch
set @PassTally=@PassTally+1;
print concat('[PASS] Test 6 (Infected File Delivery Gate): ',error_message());
end catch

begin try
insert into dbo.Review(EngagementId,ReviewerUserId,RevieweeUserId,ReviewerRole,OverallRating,TechnicalQuality,Communication,Timeliness,Comment)
values(1,1,1,'pouncer',5,5,5,5,N'Self-rating attempt');
raiserror('FAIL: Test 7 allowed self-review',16,1);
end try
begin catch
set @PassTally=@PassTally+1;
print concat('[PASS] Test 7 (Self-Review Gate): ',error_message());
end catch

print concat('Negative Test Suite Complete: ',@PassTally,' / 7 invariants enforced.');
go
go

use PouncersDB;
go
select * from dbo.VwPouncerSummary order by BayesianRating desc,CompletedEngagementsTally desc;
select * from dbo.VwClientProjectTracker order by ProjectId asc;
select * from dbo.VwPaymentEscrowSummary order by EngagementId asc;
select * from dbo.VwPlatformRevenueMonthly;
select * from dbo.VwHuntFunnel order by TotalHuntsTally desc;
select * from dbo.VwDlpAdminQueue order by IncidentStatus desc,RiskScore desc;
select
sum(case when Direction='DR' then AmountUsd else 0.00 end) as TotalDebitsUsd,
sum(case when Direction='CR' then AmountUsd else 0.00 end) as TotalCreditsUsd,
sum(case when Direction='DR' then AmountUsd else -AmountUsd end) as NetLedgerImbalanceUsd
from dbo.LedgerEntry;
go
go

