# Starts Jenkins in the background as the current user, reachable from this PC only: http://localhost:8080
param([string]$Root = "$env:USERPROFILE\Jenkins")
$ErrorActionPreference = 'Stop'
if (Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue) {
  Write-Output 'Port 8080 is already in use: Jenkins is probably running. Open http://localhost:8080'
  exit 0
}
$env:JENKINS_HOME = "$Root\home"
$env:QA_PROJECT_DIR = Split-Path $PSScriptRoot
$javaArgs = '-Xmx768m', '-Djenkins.install.runSetupWizard=false', '-jar', "`"$Root\jenkins.war`"",
  '--httpListenAddress=127.0.0.1', '--httpPort=8080'
Start-Process "$Root\jre\bin\java.exe" $javaArgs -WindowStyle Hidden -WorkingDirectory $Root `
  -RedirectStandardOutput "$Root\jenkins.out.log" -RedirectStandardError "$Root\jenkins.err.log"
foreach ($i in 1..90) {
  Start-Sleep 2
  try {
    if ((Invoke-WebRequest 'http://localhost:8080/login' -UseBasicParsing -TimeoutSec 5).StatusCode -eq 200) {
      Write-Output 'Jenkins is running: http://localhost:8080'
      exit 0
    }
  } catch { }
}
throw "Jenkins did not start within 3 minutes. See $Root\jenkins.err.log"
