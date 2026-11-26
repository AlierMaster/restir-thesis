
param([string]$Repo)
$ErrorActionPreference='Stop'
$env:GIT_LFS_SKIP_SMUDGE='1'
$git=(where.exe git | Select-Object -Last 1)
function Run-Git([string[]]$a) {
  & $git -c core.fsmonitor=false -c http.lowSpeedLimit=1 -c http.lowSpeedTime=20 @a
  if ($LASTEXITCODE) { throw ('Git failed: ' + ($a -join ' ')) }
}
function Fetch-Modules([string]$dir) {
  $f=Join-Path $dir '.gitmodules'
  if (!(Test-Path -LiteralPath $f)) { return }
  $entries=Run-Git @('config','-f',$f,'--get-regexp','^submodule\..*\.path$')
  foreach($entry in $entries) {
    $key,$rel=$entry -split '\s+',2
    $uri=Run-Git @('config','-f',$f,'--get',($key -replace '\.path$','.url'))
    if ($uri -notmatch '^https://') { throw "Unsupported submodule URL: $uri" }
    $row=Run-Git @('-C',$dir,'ls-tree','HEAD','--',$rel)
    $sha=($row -split '\s+')[2]
    if ($sha -notmatch '^[0-9a-f]{40}$') { throw "Missing gitlink for $rel" }
    $dest=Join-Path $dir $rel
    Write-Host "Fetching $rel"
    if (!(Test-Path (Join-Path $dest '.git'))) { Run-Git @('init','-q',$dest) }
    Run-Git @('-C',$dest,'fetch','-q','--depth=1',$uri,$sha)
    Run-Git @('-C',$dest,'checkout','-q','--detach','FETCH_HEAD')
    Fetch-Modules $dest
  }
}
Fetch-Modules (Get-Item -LiteralPath $Repo).FullName
