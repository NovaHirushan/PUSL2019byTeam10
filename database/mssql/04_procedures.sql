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