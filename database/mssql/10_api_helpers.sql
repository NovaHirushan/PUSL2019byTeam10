use PouncersDB;
go
update dbo.UserAccount set PasswordHash=N'$2a$10$wT0r7M4pX2vK9nL1qR8sOeJ5hG6fD3cB2aZ9yX8wV7uT6sR5qP4oN';
go
create or alter procedure dbo.UspRegisterFileAsset
@UploaderUserId int,
@OriginalFileName nvarchar(255),
@StoredFileName varchar(255),
@MimeType varchar(120),
@FileSizeBytes bigint,
@Sha256Hash char(64),
@AssetPurpose varchar(25),
@ScanStatus varchar(20)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @NewFileId int;
insert into dbo.FileAsset(UploaderUserId,OriginalFileName,StoredFileName,MimeType,FileSizeBytes,Sha256Hash,AssetPurpose,ScanStatus,ScannedAt)
values(@UploaderUserId,@OriginalFileName,@StoredFileName,@MimeType,@FileSizeBytes,@Sha256Hash,@AssetPurpose,@ScanStatus,sysutcdatetime());
set @NewFileId=scope_identity();
commit tran;
select FileId,OriginalFileName,StoredFileName,MimeType,FileSizeBytes,Sha256Hash,AssetPurpose,ScanStatus from dbo.FileAsset where FileId=@NewFileId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspSubmitReview
@EngagementId int,
@ReviewerUserId int,
@OverallRating tinyint,
@TechnicalQuality tinyint,
@Communication tinyint,
@Timeliness tinyint,
@Comment nvarchar(1500)
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @ClientId int;
declare @PouncerId int;
select @ClientId=ClientId,@PouncerId=PouncerId from dbo.Engagement where EngagementId=@EngagementId;
if @ClientId is null throw 50036,'Engagement not found.',1;
declare @ReviewerRole varchar(15)=case when @ReviewerUserId=@ClientId then 'client' else 'pouncer' end;
declare @RevieweeUserId int=case when @ReviewerUserId=@ClientId then @PouncerId else @ClientId end;
declare @NewReviewId int;
insert into dbo.Review(EngagementId,ReviewerUserId,RevieweeUserId,ReviewerRole,OverallRating,TechnicalQuality,Communication,Timeliness,Comment)
values(@EngagementId,@ReviewerUserId,@RevieweeUserId,@ReviewerRole,@OverallRating,@TechnicalQuality,@Communication,@Timeliness,@Comment);
set @NewReviewId=scope_identity();
if @ReviewerRole='client' exec dbo.UspEvaluateMeritRank @PouncerId=@PouncerId;
commit tran;
select * from dbo.Review where ReviewId=@NewReviewId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go
create or alter procedure dbo.UspCreateClaw
@PouncerId int,
@SpecialtyId int,
@Title nvarchar(180),
@Slug varchar(200),
@Summary nvarchar(2500),
@BasicPriceUsd decimal(10,2),
@BasicComputeUsd decimal(10,2),
@BasicDays int,
@StandardPriceUsd decimal(10,2),
@StandardComputeUsd decimal(10,2),
@StandardDays int,
@PremiumPriceUsd decimal(10,2),
@PremiumComputeUsd decimal(10,2),
@PremiumDays int
as
begin
set nocount on;
set xact_abort on;
begin try
begin tran;
declare @NewClawId int;
insert into dbo.Claw(PouncerId,SpecialtyId,Title,Slug,Summary,ClawStatus)
values(@PouncerId,@SpecialtyId,@Title,@Slug,@Summary,'active');
set @NewClawId=scope_identity();
insert into dbo.ClawPackageTier(ClawId,TierCode,TierTitle,DeliverableSummary,LaborPriceUsd,EstimatedComputeUsd,DeliveryDays,RevisionsIncluded)
values
(@NewClawId,'basic',N'Starter Prototype',N'Core baseline model and evaluation report.',@BasicPriceUsd,@BasicComputeUsd,@BasicDays,1),
(@NewClawId,'standard',N'Production Pipeline',N'Tuned model, REST API wrapper, and tests.',@StandardPriceUsd,@StandardComputeUsd,@StandardDays,2),
(@NewClawId,'premium',N'Enterprise SLA Suite',N'Full distributed pipeline, optimization, and SLA support.',@PremiumPriceUsd,@PremiumComputeUsd,@PremiumDays,4);
commit tran;
select * from dbo.Claw where ClawId=@NewClawId;
end try
begin catch
if @@trancount>0 rollback tran;
throw;
end catch
end
go