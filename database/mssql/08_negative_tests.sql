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