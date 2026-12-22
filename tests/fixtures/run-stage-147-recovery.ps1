param([string]$PgBin='C:\Program Files\PostgreSQL\18\bin',[int]$Port=56139,[switch]$KeepArtifacts)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new()
$repo=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$local=Join-Path $repo '.local'
if(-not (Test-Path -LiteralPath $local)){New-Item -ItemType Directory -Path $local|Out-Null}
$local=(Resolve-Path -LiteralPath $local).Path
if((Get-Item -LiteralPath $local).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Refuse linked fixture root'}
if(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue){throw 'Fixture port is occupied'}
$tag=[Guid]::NewGuid().ToString('N').Substring(0,8)
$run=Join-Path $local ('stage147-recovery-'+$tag)
if(Test-Path -LiteralPath $run){throw 'Fixture dir already exists'}
$sourcePg=Join-Path $run 'source-pg'; $basePg=Join-Path $run 'base-pg'; $restorePg=Join-Path $run 'restore-pg'
$archive=Join-Path $run 'archive-wal'; $sourceObjects=Join-Path $run 'source-objects'
$backupObjects=Join-Path $run 'backup-objects'; $restoreObjects=Join-Path $run 'restored-objects'
$db='stage147_'+$tag+'_test'; $point='stage147_'+$tag
New-Item -ItemType Directory -Path $run,$archive,$sourceObjects|Out-Null
$env:TEST_DATABASE_URL='postgresql://stage147_fixture@127.0.0.1:'+$Port+'/'+$db
$env:STAGE147_TOKEN=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)).ToLowerInvariant()
$base=@('-h','127.0.0.1','-p',"$Port",'-U','stage147_fixture')
$running=$null; $success=$false
function Pg([string]$task,[array]$arguments){
  & (Join-Path $PgBin ($task+'.exe')) @arguments
  if($LASTEXITCODE){throw "$task failed ($LASTEXITCODE)"}
}
function Query([string]$statement){
  Pg 'psql' ($base+@('--no-psqlrc','-qAt','-v','ON_ERROR_STOP=1','-d',$db,'-c',$statement))
}
function StartFixturePg([string]$cluster,[string]$label){
  $script:running=$cluster
  Pg 'pg_ctl' @('-D',$cluster,'-l',(Join-Path $run ($label+'.log')),'-o',"-h 127.0.0.1 -p $Port",'-w','start')
}
function StopFixturePg {
  if($script:running){
    Pg 'pg_ctl' @('-D',$script:running,'-m','fast','-w','stop')
    $script:running=$null
  }
}
function Phase([string]$mode,[string]$objects){
  Push-Location (Join-Path $repo 'apps\server')
  try{
    & node --import tsx (Join-Path $repo 'tests\fixtures\stage-147-recovery.mjs') $mode $run $objects
    if($LASTEXITCODE){throw "Fixture $mode failed"}
  }finally{Pop-Location}
}
try {
  Pg 'initdb' @('-D',$sourcePg,'-U','stage147_fixture','-A','trust','-E','UTF8','--locale-provider=icu','--icu-locale=vi')
  $escapedArchive=$archive -replace '\\','\\'
  @("archive_mode = on","wal_level = replica",('archive_command = ''copy /Y "%p" "'+$escapedArchive+'\\%f" > NUL''')) |
    Add-Content -LiteralPath (Join-Path $sourcePg 'postgresql.conf') -Encoding utf8
  StartFixturePg $sourcePg 'primary'
  Pg 'createdb' ($base+@($db))
  Phase 'foundation' $sourceObjects
  $watch=[Diagnostics.Stopwatch]::StartNew()
  Pg 'pg_basebackup' ($base+@('-D',$basePg,'--wal-method=stream','--checkpoint=fast','--no-password'))
  $backupSeconds=[Math]::Round($watch.Elapsed.TotalSeconds,3)
  Phase 'post' $sourceObjects
  # Quiesced fixture at target; backup only the objects referenced by this DB point.
  Copy-Item -LiteralPath $sourceObjects -Destination $backupObjects -Recurse
  $targetUtc=(Get-Date).ToUniversalTime().ToString('o')
  $segment=Query "select pg_walfile_name(pg_create_restore_point('$point'));"
  if($segment -notmatch '^[0-9A-F]{24}$'){throw 'Unexpected WAL filename'}
  Phase 'after' $sourceObjects
  if((Get-ChildItem -LiteralPath $sourceObjects -File).Count -le (Get-ChildItem -LiteralPath $backupObjects -File).Count){throw 'Post-target PDF missing'}
  Query 'select pg_switch_wal();' | Out-Null
  $wal=Join-Path $archive $segment
  for($i=0;$i -lt 60 -and -not(Test-Path -LiteralPath $wal -PathType Leaf);$i++){Start-Sleep -Seconds 1}
  if(-not(Test-Path -LiteralPath $wal -PathType Leaf) -or (Get-Item -LiteralPath $wal).Length -ne 16777216){throw 'Target WAL archive missing or incomplete'}
  $incidentUtc=(Get-Date).ToUniversalTime().ToString('o')
  $rto=[Diagnostics.Stopwatch]::StartNew()
  StopFixturePg
  Copy-Item -LiteralPath $basePg -Destination $restorePg -Recurse
  Copy-Item -LiteralPath $backupObjects -Destination $restoreObjects -Recurse
  @("archive_mode = off",('restore_command = ''copy /Y "'+$escapedArchive+'\\%f" "%p" > NUL'''),
    ("recovery_target_name = '"+$point+"'"),"recovery_target_action = 'promote'") |
    Add-Content -LiteralPath (Join-Path $restorePg 'postgresql.conf') -Encoding utf8
  New-Item -ItemType File -Path (Join-Path $restorePg 'recovery.signal')|Out-Null
  StartFixturePg $restorePg 'recovered'
  $promoted='f'
  for($i=0;$i -lt 60;$i++){
    try{$promoted=Query 'select not pg_is_in_recovery();'}catch{$promoted='f'}
    if($promoted -ceq 't'){break}; Start-Sleep -Milliseconds 250
  }
  if($promoted -cne 't'){throw 'Recovery did not promote'}
  Phase 'verify' $restoreObjects
  $rto.Stop()
  $result=[ordered]@{mode='synthetic local physical PITR + copied fixture objects';targetUtc=$targetUtc;incidentUtc=$incidentUtc;backupSeconds=$backupSeconds;restoreAndVerificationSeconds=[Math]::Round($rto.Elapsed.TotalSeconds,3);within30Minutes=($rto.Elapsed.TotalSeconds -lt 1800);promoted=$true;afterTargetAbsent=$true;sourceObjects=(Get-ChildItem -LiteralPath $sourceObjects -File).Count;restoredObjects=(Get-ChildItem -LiteralPath $restoreObjects -File).Count}
  if(-not $result.within30Minutes){throw 'Local rehearsal exceeded 30 minutes'}
  Write-Output ('ST147_RTO '+($result|ConvertTo-Json -Compress))
  $success=$true
}finally{
  if($running){StopFixturePg}
  Remove-Item Env:STAGE147_TOKEN -ErrorAction SilentlyContinue
  Remove-Item Env:TEST_DATABASE_URL -ErrorAction SilentlyContinue
  if($success -and -not $KeepArtifacts){
    $resolved=(Resolve-Path -LiteralPath $run).Path
    if($resolved -ne $run -or (Split-Path -Parent $resolved) -ne $local -or (Get-Item -LiteralPath $resolved).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Refuse unexpected cleanup target'}
    if(Get-ChildItem -LiteralPath $resolved -Recurse -Force -Attributes ReparsePoint -ErrorAction Stop){throw 'Refuse linked fixture children'}
    Remove-Item -LiteralPath $resolved -Recurse -Force
    Write-Output 'ST147_TEMP_REMOVED true'
  }else{Write-Output ('ST147_ARTIFACT_DIR '+$run)}
}
