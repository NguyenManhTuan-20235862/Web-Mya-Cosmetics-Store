param([Parameter(Mandatory=$true)][string]$EnvFile,[Parameter(Mandatory=$true)][string]$ConfirmProject)
$ErrorActionPreference='Stop'
if($env:TRIAL_MODE -ne '1' -or $ConfirmProject -ne 'mya-store-trial'){throw 'Only explicit TRIAL_MODE=1 and mya-store-trial confirmation allowed'}
$compose=Join-Path $PSScriptRoot 'compose.yaml'
if(!(Test-Path -LiteralPath $EnvFile -PathType Leaf)){throw 'Dedicated trial env file required'}
$base=@('compose','--project-name','mya-store-trial','--env-file',(Resolve-Path -LiteralPath $EnvFile).Path,'-f',$compose)
$names=@(& docker volume ls --filter 'label=com.docker.compose.project=mya-store-trial' --format '{{.Name}}')
if($LASTEXITCODE -ne 0){throw 'Refusing reset: trial volume inventory unavailable'}
$allowed=@('mya-store-trial_db','mya-store-trial_identity','mya-store-trial_objects','mya-store-trial_tls','mya-store-trial_public_ca')
if($names.Count -ne $allowed.Count -or @($names|Where-Object {$_ -notin $allowed}).Count -or @($allowed|Where-Object {$_ -notin $names}).Count){throw 'Refusing reset: unexpected or missing trial-owned volumes'}
$marker=& docker @base exec -T postgres psql -U trial -d mya_store_trial -tAc "select current_database()||':'||state from trial_fixture_marker where singleton"
if($LASTEXITCODE -ne 0 -or $marker.Trim() -notin @('mya_store_trial:READY','mya_store_trial:SEEDING')){throw 'Refusing reset: sample marker not verified'}
& docker @base down -v --remove-orphans
if($LASTEXITCODE -ne 0){throw 'Trial cleanup failed; inspect only the named project'}
Write-Output 'Only named sample trial project reset; run setup again.'
