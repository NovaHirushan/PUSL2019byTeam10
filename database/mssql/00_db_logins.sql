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