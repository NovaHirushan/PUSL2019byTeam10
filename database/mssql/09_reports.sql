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