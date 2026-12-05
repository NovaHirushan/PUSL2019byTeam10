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