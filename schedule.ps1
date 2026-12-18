<#
Makes one reel automatically on chosen days, from the next unused line of topics.txt.

  Make only (you review, then post):  powershell -ExecutionPolicy Bypass -File schedule.ps1
  Make AND post:                      powershell -ExecutionPolicy Bypass -File schedule.ps1 -Post
  Other days or time:                 powershell -ExecutionPolicy Bypass -File schedule.ps1 -Days Monday,Friday -Time 18:30
  Stop:                               powershell -ExecutionPolicy Bypass -File schedule.ps1 -Remove

It is one Windows task, ReelAutopilot, under your own account (no admin, no stored password). It runs while you are
logged in; if the PC was off, it runs when it is back on. Each run is logged in logs\.
#>
param(
    [string[]]$Days = @("Monday", "Wednesday", "Friday"),
    [string]$Time = "17:00",
    [switch]$Post,
    [switch]$Remove
)
$ErrorActionPreference = "Stop"
$Name = "ReelAutopilot"
if ($Remove) {
    Unregister-ScheduledTask -TaskName $Name -Confirm:$false
    "Removed the scheduled task $Name."
    return
}
$Days = $Days | ForEach-Object { $_ -split "," }   # -File passes "Monday,Friday" as one string
$logs = Join-Path $PSScriptRoot "logs"
New-Item -ItemType Directory -Force -Path $logs | Out-Null
$flags = if ($Post) { "--next --post" } else { "--next" }
$command = "python make.py $flags >> logs\autopilot.log 2>&1"
$action = New-ScheduledTaskAction -Execute "cmd.exe" -Argument "/c $command" -WorkingDirectory $PSScriptRoot
$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek $Days -At $Time
# Retry every hour until 6 hours later (asleep, no Wi-Fi, Instagram down). make.py stops once the day's reel is done.
$trigger.Repetition = (New-ScheduledTaskTrigger -Once -At $Time -RepetitionInterval (New-TimeSpan -Hours 1) -RepetitionDuration (New-TimeSpan -Hours 6)).Repetition
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew -WakeToRun
Register-ScheduledTask -TaskName $Name -Action $action -Trigger $trigger -Settings $settings `
    -Description "Makes the next Instagram reel from topics.txt." -Force | Out-Null
"Scheduled $Name. Next run: $((Get-ScheduledTaskInfo -TaskName $Name).NextRunTime). Posts automatically: $([bool]$Post)"
