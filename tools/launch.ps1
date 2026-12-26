# Bat game chay ngam roi mo trinh duyet. Dung boi ChoiDaoMay.cmd va TatDaoMay.cmd.
param([switch]$Stop, [switch]$NoBrowser)
$root = Split-Path $PSScriptRoot -Parent; $url = 'http://localhost:8800'
function Test-Game { $r = & "$env:SystemRoot\System32\curl.exe" -s -m 2 http://127.0.0.1:8800/healthz; "$r" -like '*"ok":true*' }
if ($Stop) {
  # Chi tat dung tien trinh node cua game nay, khong dung toi chuong trinh khac.
  $c = Get-NetTCPConnection -LocalPort 8800 -State Listen -ErrorAction Ignore | Select-Object -First 1
  if ($c) { $p = Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)"; if ($p.Name -eq 'node.exe' -and $p.CommandLine -like '*server/src/main.ts*') { Stop-Process -Id $p.ProcessId -Force; 'Da tat game.' } else { 'Cong 8800 dang do chuong trinh khac dung.' } } else { 'Game dang tat.' }
  return
}
if (-not (Test-Game)) {
  if (-not (Test-Path "$root\dist\index.html")) { Push-Location $root; npm run build; Pop-Location }
  # Tao tien trinh doc lap, an cua so, khong dinh vao cua so lenh dang mo.
  $node = (Get-Command node).Source; $si = New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = [uint16]0 }
  Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = "`"$node`" server/src/main.ts"; CurrentDirectory = $root; ProcessStartupInformation = $si } | Out-Null
  for ($i = 0; $i -lt 60 -and -not (Test-Game); $i++) { Start-Sleep -Milliseconds 500 }
}
if (Test-Game) { 'Game dang chay.'; if (-not $NoBrowser) { Start-Process $url } } else { 'Khong bat duoc game. Mo cua so lenh va chay: npm start'; Start-Sleep 8 }
