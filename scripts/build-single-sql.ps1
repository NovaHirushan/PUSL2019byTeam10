$ErrorActionPreference="Stop"
try{
$RootDir=Split-Path -Parent $PSScriptRoot
$OrderedFiles=@(
"database\mssql\00_db_logins.sql",
"database\mssql\01_schema.sql",
"database\mssql\02_functions.sql",
"database\mssql\03_views.sql",
"database\mssql\05_triggers.sql",
"database\mssql\04_procedures.sql",
"database\mssql\06_security.sql",
"database\mssql\07_seed.sql",
"database\mssql\08_negative_tests.sql",
"database\mssql\09_reports.sql"
)
$OutPath=Join-Path $RootDir "database\pouncers_full.sql"
if(Test-Path $OutPath){Remove-Item $OutPath -Force}
foreach($SqlFile in $OrderedFiles){
$FullPath=Join-Path $RootDir $SqlFile
$RawText=Get-Content -Path $FullPath -Raw
Add-Content -Path $OutPath -Value ($RawText.Trim()+"`r`ngo`r`n")
}
Write-Host "Built $OutPath successfully."
}catch{
Write-Error $_.Exception.Message
exit 1
}
