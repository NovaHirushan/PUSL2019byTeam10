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