# Veklom Endpoint Bouncer — read-only Windows metadata exporter
# Compatible target: Windows PowerShell 5.1 or PowerShell 7 on Windows.
# This script does not install services, change settings, access document
# contents, read credentials, contact remote hosts, or establish persistence.
# Review the script before running it. It writes JSON only to standard output.

Set-StrictMode -Version 2.0
$ErrorActionPreference = "SilentlyContinue"

$confirmation = Read-Host "Export local Windows system metadata to standard output? This includes process paths, account names, and network endpoints. Review the output before sharing. [y/N]"
if ($confirmation -notmatch "^(y|yes)$") {
  Write-Error "Export cancelled."
  exit 2
}

$warnings = [System.Collections.Generic.List[string]]::new()
$signatureCache = @{}

function Get-ExecutablePath {
  param([AllowNull()][string]$Command)

  if ([string]::IsNullOrWhiteSpace($Command)) { return $null }
  $candidate = $Command.Trim()

  if ($candidate -match '^"([^"]+\.exe)"') { return $Matches[1] }
  if ($candidate -match '^(.+?\.exe)(?:\s|$)') { return $Matches[1].Trim() }
  if ($candidate -match '^"([^"]+)"') { return $Matches[1] }
  return $null
}

function Get-SignerStatus {
  param([AllowNull()][string]$Path)

  if ([string]::IsNullOrWhiteSpace($Path)) { return "Unknown" }
  if ($script:signatureCache.ContainsKey($Path)) {
    return $script:signatureCache[$Path]
  }

  $status = "Unknown"
  if (Test-Path -LiteralPath $Path -PathType Leaf) {
    $signature = Get-AuthenticodeSignature -LiteralPath $Path
    if ($signature) {
      $status = switch ($signature.Status.ToString()) {
        "Valid" { "Valid" }
        "NotSigned" { "NotSigned" }
        "HashMismatch" { "Invalid" }
        "NotTrusted" { "Invalid" }
        "UnknownError" { "Unknown" }
        default { "Unknown" }
      }
    }
  }

  $script:signatureCache[$Path] = $status
  return $status
}

$os = Get-CimInstance -ClassName Win32_OperatingSystem -ErrorAction Stop
if (-not $os) {
  $warnings.Add("Operating system metadata could not be read.")
}
$operatingSystemName = if ($os) { [string]$os.Caption } else { "Unknown" }

$processes = @()
foreach ($process in @(Get-CimInstance -ClassName Win32_Process -ErrorAction Stop)) {
  $owner = $null
  try {
    $ownerResult = Invoke-CimMethod -InputObject $process -MethodName GetOwner
    if ($ownerResult -and $ownerResult.ReturnValue -eq 0) {
      $owner = if ($ownerResult.Domain) {
        "$($ownerResult.Domain)\$($ownerResult.User)"
      } else {
        $ownerResult.User
      }
    }
  } catch {
    $owner = $null
  }

  $processPath = $process.ExecutablePath
  $processes += [pscustomobject]@{
    pid            = [int]$process.ProcessId
    parentPid      = [int]$process.ParentProcessId
    name           = [string]$process.Name
    executablePath = $processPath
    user           = $owner
    privilege      = "Unknown"
    signerStatus   = Get-SignerStatus -Path $processPath
  }
}
if (-not $processes) {
  $warnings.Add("Process inventory could not be read.")
}

$services = @()
foreach ($service in @(Get-CimInstance -ClassName Win32_Service -ErrorAction Stop)) {
  $servicePath = Get-ExecutablePath -Command $service.PathName
  $services += [pscustomobject]@{
    name           = [string]$service.Name
    displayName    = [string]$service.DisplayName
    state          = [string]$service.State
    startType      = [string]$service.StartMode
    account        = [string]$service.StartName
    executablePath = $servicePath
    signerStatus   = Get-SignerStatus -Path $servicePath
  }
}
if (-not $services) {
  $warnings.Add("Service inventory could not be read.")
}

$scheduledTasks = @()
try {
  foreach ($task in @(Get-ScheduledTask -ErrorAction Stop)) {
    $taskExecutable = $null
    if ($task.Actions -and $task.Actions.Count -gt 0) {
      $taskExecutable = Get-ExecutablePath -Command $task.Actions[0].Execute
    }

    $taskState = [string]$task.State
    try {
      $taskInfo = Get-ScheduledTaskInfo -TaskName $task.TaskName -TaskPath $task.TaskPath
      if ($taskInfo -and $taskInfo.LastTaskResult -ne 0) {
        $taskState = "$taskState (last result: $($taskInfo.LastTaskResult))"
      }
    } catch {}

    $principal = $null
    if ($task.Principal) {
      $principal = [string]$task.Principal.UserId
      if ([string]::IsNullOrWhiteSpace($principal)) {
        $principal = [string]$task.Principal.GroupId
      }
    }

    $scheduledTasks += [pscustomobject]@{
      name           = [string]$task.TaskName
      taskPath       = [string]$task.TaskPath
      state          = $taskState
      principal      = $principal
      executablePath = $taskExecutable
    }
  }
} catch {
  $warnings.Add("Scheduled task inventory could not be read.")
}

$startupEntries = @()
try {
  foreach ($entry in @(Get-CimInstance -ClassName Win32_StartupCommand -ErrorAction Stop)) {
    $startupEntries += [pscustomobject]@{
      name           = [string]$entry.Name
      source         = [string]$entry.Location
      executablePath = Get-ExecutablePath -Command $entry.Command
    }
  }
} catch {
  $warnings.Add("Startup entry inventory could not be read.")
}

$networkEndpoints = @()
try {
  foreach ($connection in @(Get-NetTCPConnection -ErrorAction Stop)) {
    $processName = $null
    if ($connection.OwningProcess) {
      $ownerProcess = Get-Process -Id $connection.OwningProcess
      if ($ownerProcess) { $processName = [string]$ownerProcess.ProcessName }
    }
    $networkEndpoints += [pscustomobject]@{
      protocol      = "TCP"
      localAddress  = [string]$connection.LocalAddress
      localPort     = [int]$connection.LocalPort
      remoteAddress = [string]$connection.RemoteAddress
      remotePort    = [int]$connection.RemotePort
      state         = [string]$connection.State
      pid           = [int]$connection.OwningProcess
      processName   = $processName
    }
  }
} catch {
  $warnings.Add("TCP connection inventory is unavailable; this can require a supported Windows networking module.")
}
try {
  foreach ($endpoint in @(Get-NetUDPEndpoint -ErrorAction Stop)) {
    $processName = $null
    if ($endpoint.OwningProcess) {
      $ownerProcess = Get-Process -Id $endpoint.OwningProcess
      if ($ownerProcess) { $processName = [string]$ownerProcess.ProcessName }
    }
    $networkEndpoints += [pscustomobject]@{
      protocol      = "UDP"
      localAddress  = [string]$endpoint.LocalAddress
      localPort     = [int]$endpoint.LocalPort
      remoteAddress = $null
      remotePort    = $null
      state         = $null
      pid           = [int]$endpoint.OwningProcess
      processName   = $processName
    }
  }
} catch {
  $warnings.Add("UDP endpoint inventory is unavailable; this can require a supported Windows networking module.")
}

$adminMembers = @()
try {
  $adminMembers = @(Get-LocalGroupMember -SID "S-1-5-32-544" -ErrorAction Stop | ForEach-Object {
    [string]$_.Name
  })
} catch {
  $warnings.Add("Administrator group membership could not be read.")
}

$localAccounts = @()
try {
  foreach ($account in @(Get-LocalUser -ErrorAction Stop)) {
    $accountGroups = @()
    if ($adminMembers -contains [string]$account.Name -or
        $adminMembers -contains "$env:COMPUTERNAME\$($account.Name)") {
      $accountGroups = @("Administrators")
    }
    $localAccounts += [pscustomobject]@{
      name    = [string]$account.Name
      enabled = [bool]$account.Enabled
      groups  = $accountGroups
    }
  }
} catch {
  $warnings.Add("Local account inventory could not be read.")
}

$snapshot = [ordered]@{
  schemaVersion  = 1
  collectedAt    = [DateTime]::UtcNow.ToString("o")
  deviceName     = [string]$env:COMPUTERNAME
  operatingSystem = $operatingSystemName
  collector       = "Veklom Endpoint Bouncer metadata exporter"
  collectionWarnings = @($warnings)
  processes       = @($processes)
  services        = @($services)
  scheduledTasks  = @($scheduledTasks)
  startupEntries  = @($startupEntries)
  networkEndpoints = @($networkEndpoints)
  localAccounts   = @($localAccounts)
}

$snapshot | ConvertTo-Json -Depth 8
