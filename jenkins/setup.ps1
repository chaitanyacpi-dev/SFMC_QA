# Installs Jenkins LTS for the current Windows user. No admin rights needed. Safe to run again: it adds what is missing.
param([string]$Root = "$env:USERPROFILE\Jenkins")
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = 'Tls12'
$jenkinsHome = "$Root\home"
New-Item -ItemType Directory -Force "$jenkinsHome\init.groovy.d", "$jenkinsHome\plugins" | Out-Null

function Get-VerifiedFile($Url, $Sha256, $Path) {
  Invoke-WebRequest $Url -OutFile "$Path.part" -UseBasicParsing
  if ((Get-FileHash "$Path.part" -Algorithm SHA256).Hash -ne $Sha256) {
    Remove-Item "$Path.part"
    throw "Checksum mismatch: $Url"
  }
  Move-Item "$Path.part" $Path -Force
}

if (-not (Test-Path "$Root\jre\bin\java.exe")) {
  Write-Output 'Downloading Java 25 (Eclipse Temurin JRE)...'
  $jre = (Invoke-RestMethod 'https://api.adoptium.net/v3/assets/latest/25/hotspot?os=windows&architecture=x64&image_type=jre')[0].binary.package
  Get-VerifiedFile $jre.link $jre.checksum "$Root\jre.zip"
  Expand-Archive "$Root\jre.zip" "$Root\jre-unzip" -Force
  Move-Item (Get-ChildItem "$Root\jre-unzip" -Directory)[0].FullName "$Root\jre"
  Remove-Item "$Root\jre.zip", "$Root\jre-unzip" -Recurse -Force
}

if (-not (Test-Path "$Root\jenkins.war")) {
  $version = "$(Invoke-RestMethod 'https://updates.jenkins.io/stable/latestCore.txt')".Trim()
  Write-Output "Downloading Jenkins LTS $version..."
  $url = "https://get.jenkins.io/war-stable/$version/jenkins.war"
  $sha = [regex]::Match("$(Invoke-RestMethod "$url.sha256")", '[0-9a-fA-F]{64}').Value
  Get-VerifiedFile $url $sha "$Root\jenkins.war"
}

if (-not (Get-ChildItem "$jenkinsHome\plugins" -Filter *.jpi)) {
  Write-Output 'Downloading plugins...'
  $asset = (Invoke-RestMethod 'https://api.github.com/repos/jenkinsci/plugin-installation-manager-tool/releases/latest').assets |
    Where-Object name -like 'jenkins-plugin-manager-*.jar' | Select-Object -First 1
  Get-VerifiedFile $asset.browser_download_url ($asset.digest -replace '^sha256:') "$Root\plugin-manager.jar"
  & "$Root\jre\bin\java.exe" -jar "$Root\plugin-manager.jar" --war "$Root\jenkins.war" --plugin-download-directory "$jenkinsHome\plugins" --plugin-file "$PSScriptRoot\plugins.txt"
  if ($LASTEXITCODE -ne 0) { throw 'Plugin download failed.' }
}

if (-not (Test-Path "$jenkinsHome\admin-password.txt")) {
  $bytes = New-Object byte[] 18
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  [IO.File]::WriteAllText("$jenkinsHome\admin-password.txt", [Convert]::ToBase64String($bytes))
}
Copy-Item "$PSScriptRoot\setup.groovy" "$jenkinsHome\init.groovy.d\setup.groovy" -Force
Write-Output "Installed in $Root. Start it with jenkins\start.ps1"
