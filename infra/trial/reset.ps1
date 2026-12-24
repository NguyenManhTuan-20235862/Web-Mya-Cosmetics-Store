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
# The database name comes from the running container, so TRIAL_DB_NAME is honoured.
$marker=Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'reset-state.sql') | & docker @base exec -T postgres sh -c 'psql -X -v ON_ERROR_STOP=1 -U trial -d $POSTGRES_DB -tA'
if($LASTEXITCODE -ne 0){throw 'Refusing reset: sample state not verified; start postgres first'}
if("$marker".Trim() -cnotmatch '^mya_[a-z0-9_]+_(trial|test):(READY|SEEDING|EMPTY)$'){throw 'Refusing reset: database is not a marked sample or an empty trial'}
& docker @base down -v --remove-orphans
if($LASTEXITCODE -ne 0){throw 'Trial cleanup failed; inspect only the named project'}
Write-Output 'Only named sample trial project reset; run setup again.'
