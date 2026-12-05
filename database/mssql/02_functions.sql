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