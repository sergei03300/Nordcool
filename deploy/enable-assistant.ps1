# Turns on the chat assistant on the preview server from the owner's Windows PC (PowerShell).
# Run in PowerShell:
#   irm https://raw.githubusercontent.com/sergei03300/Nordcool/catalog-validation-admin/deploy/enable-assistant.ps1 | iex
# It asks for the Anthropic API key (hidden), then over SSH (your own key) updates test.briholm.pl,
# saves the key on the server (only the assistant container reads it), starts the assistant and sends a test message.
# The key goes only from this window to the server over SSH; it is not saved on this PC.

$ErrorActionPreference = 'Stop'
$Server = if ($env:BRIHOLM_SSH) { $env:BRIHOLM_SSH } else { 'ubuntu@51.178.85.21' }

Write-Host ''
Write-Host 'Briholm: turning on the chat assistant on test.briholm.pl' -ForegroundColor Cyan
$secure = Read-Host 'Paste the Anthropic API key (sk-ant-...) and press Enter' -AsSecureString
$key = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)).Trim()
if (-not $key.StartsWith('sk-ant-')) { Write-Host 'That does not look like an Anthropic key (it starts with sk-ant-). Nothing was changed.' -ForegroundColor Red; return }

Write-Host "Connecting to $Server. Updating the site takes a few minutes..." -ForegroundColor Cyan
$remote = 'sudo briholm-update </dev/null && sudo briholm-assistant on && sudo briholm-assistant test'
$key | ssh -o StrictHostKeyChecking=accept-new $Server $remote
$code = $LASTEXITCODE
$key = $null
if ($code -eq 0) {
  Write-Host ''
  Write-Host 'Done: the chat button is on https://test.briholm.pl (bottom right).' -ForegroundColor Green
} else {
  Write-Host ''
  Write-Host "Something went wrong (code $code). Copy the text above (it contains no key) and send it to Claude." -ForegroundColor Red
  Write-Host 'If SSH asked for a password or refused: the server user may differ. Run again after:  $env:BRIHOLM_SSH = "user@51.178.85.21"' -ForegroundColor Yellow
}
