$appJson = Get-Content "app.json" | ConvertFrom-Json
$versionActual = $appJson.expo.version

Write-Host ""
Write-Host "  Fortachones - Deploy" -ForegroundColor Cyan
Write-Host "  Version actual: $versionActual" -ForegroundColor Yellow
Write-Host ""
$nuevaVersion = Read-Host "  Nueva version"

if (-not $nuevaVersion) {
    Write-Host "  Cancelado." -ForegroundColor Red
    exit 1
}

# Actualizar app.json
$appJson.expo.version = $nuevaVersion
$appJson | ConvertTo-Json -Depth 10 | Set-Content "app.json" -Encoding utf8

# Actualizar version.json
$versionJson = Get-Content "version.json" | ConvertFrom-Json
$versionJson.version = $nuevaVersion
$versionJson.downloadUrl = "https://github.com/katarro/Fortachones/releases/download/v$nuevaVersion/fortachones.apk"
$versionJson | ConvertTo-Json | Set-Content "version.json" -Encoding utf8

# Commit y tag
git add app.json version.json
git commit -m "chore: bump to v$nuevaVersion"
git push
git tag "v$nuevaVersion"
git push origin "v$nuevaVersion"

Write-Host ""
Write-Host "  v$nuevaVersion lanzado. GitHub Actions compilara el APK." -ForegroundColor Green
Write-Host ""
