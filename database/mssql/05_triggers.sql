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