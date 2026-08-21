$ErrorActionPreference = 'Stop'

$json = Get-Content "public/banco/Financeiro/financeiro.json" -Raw | ConvertFrom-Json
$rows = @($json.datasets.contasReceberOperacional.items)

function Parse-Num($v) {
  if ($null -eq $v) { return 0.0 }
  if ($v -is [double] -or $v -is [int] -or $v -is [decimal] -or $v -is [long]) { return [double]$v }
  $s = [string]$v
  if ([string]::IsNullOrWhiteSpace($s)) { return 0.0 }
  $n = $s -replace '\.', '' -replace ',', '.' -replace '[^0-9\.-]', ''
  $out = 0.0
  [void][double]::TryParse($n, [ref]$out)
  return $out
}

function Norm($v) {
  if ($null -eq $v) { return '' }
  $text = [string]$v
  $normalized = $text.Normalize([Text.NormalizationForm]::FormD)
  return ($normalized -replace '[\u0300-\u036f]', '').Trim().ToUpper()
}

function Get-IssueDate($r) {
  foreach ($k in @('issueDate', 'emissionDate', 'invoiceDate', 'documentIssueDate', 'date', 'movementDate', 'accountingDate', 'createdAt')) {
    $v = $r.$k
    if ($null -ne $v -and -not [string]::IsNullOrWhiteSpace([string]$v)) {
      try { return Get-Date $v } catch {}
    }
  }
  return $null
}

function Get-Company($r) {
  foreach ($k in @('companyName', 'customerName', 'clientName', 'partnerName')) {
    $v = [string]$r.$k
    if (-not [string]::IsNullOrWhiteSpace($v)) { return $v.Trim() }
  }
  return 'NAO INFORMADO'
}

function Pick-Num($r, $keys) {
  foreach ($k in $keys) {
    $n = Parse-Num($r.$k)
    if ($n -ne 0) { return $n }
  }
  return 0.0
}

function Is-OperationalValid($r) {
  $selectionType = Norm $r.selectionType
  if ($selectionType -ne '' -and $selectionType -ne 'I') { return $false }

  $originCandidates = @()
  foreach ($k in @('originsIds', 'originsId', 'originId')) {
    $val = $r.$k
    if ($null -eq $val) { continue }
    if ($val -is [System.Collections.IEnumerable] -and -not ($val -is [string])) {
      foreach ($x in $val) { $originCandidates += (Norm $x) }
    } else {
      $originCandidates += (([string]$val).Split(',') | ForEach-Object { (Norm $_) } | Where-Object { $_ -ne '' })
    }
  }

  if ($originCandidates.Count -gt 0 -and -not ($originCandidates -contains 'CR')) { return $false }

  $typeTag = Norm $r.type
  if ([string]::IsNullOrWhiteSpace($typeTag)) { $typeTag = Norm $r.statementType }
  if ([string]::IsNullOrWhiteSpace($typeTag)) { $typeTag = Norm $r.entryType }
  if ([string]::IsNullOrWhiteSpace($typeTag)) { $typeTag = Norm $r.movementType }

  $isOutflow = $typeTag -match 'DESPESA|SA[IÍ]DA|DEBIT|D[EÉ]BITO|EXPENSE'
  $isInflow = $typeTag -match 'ENTRADA|RECEITA|INCOME|CREDIT|CR[EÉ]DITO'
  $isOperationalInflow = ([string]::IsNullOrWhiteSpace($typeTag)) -or ($isInflow -and -not $isOutflow)
  if (-not $isOperationalInflow) { return $false }

  $movementTag = Norm ((@($r.documentNumber, $r.documentId, $r.title, $r.description, $r.history, $r.notes, $r.invoiceNumber, $r.nfNumber, $r.nfeNumber, $r.statementTypeNotes) | ForEach-Object { [string]$_ }) -join ' ')
  if ($movementTag -match 'TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE|SALDO\s*INICIAL|ENTRADA\s*DE\s*CAIXA|CTR\s*1356') { return $false }

  return $true
}

$agg = @{}
$monthAgg = @{}

foreach ($r in $rows) {
  if (-not (Is-OperationalValid $r)) { continue }
  $dt = Get-IssueDate $r
  if ($null -eq $dt) { continue }

  $month = $dt.ToString('yyyy-MM')
  $company = Get-Company $r
  $key = "$month|$company"

  if (-not $agg.ContainsKey($key)) {
    $agg[$key] = [PSCustomObject]@{
      month = $month
      company = $company
      records = 0
      gross = 0.0
      net = 0.0
      diff = 0.0
      equalRows = 0
      netMissingRows = 0
    }
  }

  if (-not $monthAgg.ContainsKey($month)) {
    $monthAgg[$month] = [PSCustomObject]@{
      month = $month
      records = 0
      gross = 0.0
      net = 0.0
      diff = 0.0
      netMissingRows = 0
    }
  }

  $gross = [Math]::Abs((Pick-Num $r @('value', 'amount', 'totalAmount', 'originalAmount', 'expectedAmount', 'forecastAmount', 'openAmount', 'remainingAmount', 'outstandingAmount', 'netAmount', 'netValue')))
  $netStrict = [Math]::Abs((Pick-Num $r @('netValue', 'netAmount')))
  $netFallback = if ($netStrict -ne 0) { $netStrict } else { [Math]::Abs((Pick-Num $r @('value', 'amount', 'totalAmount', 'expectedAmount'))) }

  $item = $agg[$key]
  $item.records += 1
  $item.gross += $gross
  $item.net += $netFallback
  if ([Math]::Abs($gross - $netFallback) -lt 0.0001) { $item.equalRows += 1 }
  if ($netStrict -eq 0) { $item.netMissingRows += 1 }

  $m = $monthAgg[$month]
  $m.records += 1
  $m.gross += $gross
  $m.net += $netFallback
  if ($netStrict -eq 0) { $m.netMissingRows += 1 }
}

$result = $agg.Values | Sort-Object month, company | ForEach-Object {
  [PSCustomObject]@{
    month = $_.month
    company = $_.company
    records = $_.records
    gross = [Math]::Round($_.gross, 2)
    net = [Math]::Round($_.net, 2)
    diff = [Math]::Round($_.gross - $_.net, 2)
    pctEqualRows = if ($_.records -eq 0) { 0 } else { [Math]::Round(($_.equalRows * 100.0) / $_.records, 1) }
    pctNetMissing = if ($_.records -eq 0) { 0 } else { [Math]::Round(($_.netMissingRows * 100.0) / $_.records, 1) }
  }
}

$months = $monthAgg.Values | Sort-Object month | ForEach-Object {
  [PSCustomObject]@{
    month = $_.month
    records = $_.records
    gross = [Math]::Round($_.gross, 2)
    net = [Math]::Round($_.net, 2)
    diff = [Math]::Round($_.gross - $_.net, 2)
    pctNetMissing = if ($_.records -eq 0) { 0 } else { [Math]::Round(($_.netMissingRows * 100.0) / $_.records, 1) }
  }
}

$reportDir = "banco/Relatorio"
if (-not (Test-Path $reportDir)) { New-Item -Path $reportDir -ItemType Directory | Out-Null }

$result | ConvertTo-Json -Depth 4 | Set-Content "$reportDir/auditoria-receita-operacional-por-empresa-mes.json" -Encoding UTF8
$months | ConvertTo-Json -Depth 4 | Set-Content "$reportDir/auditoria-receita-operacional-por-mes.json" -Encoding UTF8

Write-Output "EmpresasMeses: $($result.Count)"
Write-Output "Meses: $($months.Count)"
Write-Output "ArquivoEmpresaMes: $reportDir/auditoria-receita-operacional-por-empresa-mes.json"
Write-Output "ArquivoMes: $reportDir/auditoria-receita-operacional-por-mes.json"
$months | Format-Table -AutoSize | Out-String -Width 220 | Write-Output
