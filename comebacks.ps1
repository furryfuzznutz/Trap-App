# Works out when each started player's NFL game kicked off, writing docs\kicks.js.
# Run after build.ps1. Schedules and rosters come from the nflverse project (cached in raw\nfl).
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$nfl = Join-Path $PSScriptRoot 'raw\nfl'
New-Item -ItemType Directory -Force $nfl | Out-Null

$data = (Get-Content "$PSScriptRoot\docs\data.js" -Raw -Encoding UTF8) -replace '^window\.DATA=', '' -replace ';\s*$', '' | ConvertFrom-Json
if (-not (Test-Path "$nfl\games.csv")) {
    Invoke-WebRequest 'https://github.com/nflverse/nfldata/raw/master/data/games.csv' -UseBasicParsing -OutFile "$nfl\games.csv"
}
$allGames = Import-Csv "$nfl\games.csv"

function Get-Team($t) { switch ($t) { 'LAR' { 'LA' } 'LVR' { 'LV' } 'OAK' { 'LV' } 'SD' { 'LAC' } 'JAC' { 'JAX' } 'WSH' { 'WAS' } default { $t } } }
function Get-Key($n) { ($n.ToLower() -replace '\s+(jr|sr|ii|iii|iv|v)\.?$', '') -replace '[^a-z]', '' }

$out = @{}; $missing = 0; $found = 0
foreach ($season in $data.seasons) {
    $y = $season.year
    $file = "$nfl\roster_$y.csv"
    if (-not (Test-Path $file)) {
        Invoke-WebRequest "https://github.com/nflverse/nflverse-data/releases/download/weekly_rosters/roster_weekly_$y.csv" -UseBasicParsing -OutFile $file
    }
    $byId = @{}; $byName = @{}; $anyId = @{}
    foreach ($r in (Import-Csv $file)) {
        $team = Get-Team $r.team
        if ($r.sleeper_id) { $byId["$($r.week)|$($r.sleeper_id)"] = $team; $anyId["$($r.sleeper_id)"] = $team }
        $byName["$($r.week)|$(Get-Key $r.full_name)"] = $team
    }
    $games = $allGames | Where-Object { $_.season -eq "$y" }
    foreach ($w in 1..$season.lastWeek) {
        $week = $games | Where-Object { $_.week -eq "$w" }
        $slots = @($week | ForEach-Object { "$($_.gameday) $($_.gametime)" } | Sort-Object -Unique)
        $teamSlot = @{}
        foreach ($g in $week) {
            $i = [array]::IndexOf($slots, "$($g.gameday) $($g.gametime)")
            $teamSlot[(Get-Team $g.home_team)] = $i
            $teamSlot[(Get-Team $g.away_team)] = $i
        }
        $players = @{}
        foreach ($m in $season.members) {
            foreach ($e in $data.lineups."$y-$w-$m") {
                if ($e[2] -lt 0) { continue }
                $idx = $e[0]
                $p = $data.players[$idx]
                $id = $p[2]
                if ($p[1] -eq 'DEF') { $team = Get-Team $id }
                else {
                    $team = $byId["$w|$id"]
                    if (-not $team) { $team = $byName["$w|$(Get-Key $p[0])"] }
                    if (-not $team) { $team = $anyId["$id"] }
                }
                if ($team -and $teamSlot.ContainsKey($team)) { $players["$idx"] = $teamSlot[$team]; $found++ }
                elseif ($e[1] -ne 0) { $missing++ }
            }
        }
        $labels = @($slots | ForEach-Object { $d, $t = $_ -split ' '; , @(([datetime]$d).DayOfWeek.ToString(), $t, $d) })
        $out["$y-$w"] = @{ slots = $labels; p = $players }
    }
    Write-Host "$y done"
}
$json = $out | ConvertTo-Json -Depth 6 -Compress
[IO.File]::WriteAllText("$PSScriptRoot\docs\kicks.js", "window.KICKS=$json;", (New-Object System.Text.UTF8Encoding $false))
Write-Host "matched=$found unmatched_with_points=$missing bytes=$((Get-Item "$PSScriptRoot\docs\kicks.js").Length)"
