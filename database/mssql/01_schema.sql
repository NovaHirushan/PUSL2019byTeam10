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