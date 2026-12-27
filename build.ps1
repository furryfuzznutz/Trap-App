# Turns the raw Sleeper downloads into docs\data.js. Run fetch.ps1 first.
$ErrorActionPreference = 'Stop'
$raw = Join-Path $PSScriptRoot 'raw'
$site = Join-Path $PSScriptRoot 'docs'
New-Item -ItemType Directory -Force $site | Out-Null

function Read-Doc($path) {
    $doc = Get-Content $path -Raw -Encoding UTF8 | ConvertFrom-Json
    return $doc
}

$allPlayers = Read-Doc "$raw\players.json"
$playerIndex = @{}
$players = New-Object System.Collections.ArrayList
function Get-PlayerIndex([string]$id) {
    if (-not $playerIndex.ContainsKey($id)) {
        $p = $allPlayers.$id
        if ($p) {
            $name = if ($p.full_name) { $p.full_name } else { "$($p.first_name) $($p.last_name)".Trim() }
            $pos = if ($p.fantasy_positions) { @($p.fantasy_positions)[0] } else { $p.position }
        } else { $name = "Player $id"; $pos = '?' }
        $playerIndex[$id] = $players.Add(@($name, $pos, $id))
    }
    return $playerIndex[$id]
}

$managerIndex = @{}
$managers = New-Object System.Collections.ArrayList
$seasons = @(); $games = New-Object System.Collections.ArrayList
$lineups = @{}; $drafts = New-Object System.Collections.ArrayList
$moves = New-Object System.Collections.ArrayList
$leagueName = ''

foreach ($dir in (Get-ChildItem $raw -Directory | Where-Object Name -match '^\d{4}$' | Sort-Object Name)) {
    $p = $dir.FullName
    $year = [int]$dir.Name
    $league = Read-Doc "$p\league.json"
    $users = Read-Doc "$p\users.json"
    $rosters = Read-Doc "$p\rosters.json"
    $bracket = Read-Doc "$p\winners_bracket.json"
    $leagueName = $league.name

    $byRoster = @{}
    foreach ($r in $rosters) {
        $key = if ($r.owner_id) { $r.owner_id } else { "orphan-$year-$($r.roster_id)" }
        $u = $users | Where-Object { $_.user_id -eq $r.owner_id }
        if (-not $managerIndex.ContainsKey($key)) {
            $managerIndex[$key] = $managers.Add(@{ name = 'Unknown'; teams = @{} })
        }
        $m = $managerIndex[$key]
        # Seasons run oldest to newest, so the latest display name wins.
        if ($u) {
            $managers[$m].name = $u.display_name
            $managers[$m].teams["$year"] = "$($u.metadata.team_name)".Trim()
        }
        $byRoster[[int]$r.roster_id] = $m
    }

    $start = [int]$league.settings.playoff_week_start
    $last = [int]$league.settings.last_scored_leg
    $slots = @($league.roster_positions | Where-Object { $_ -ne 'BN' })

    foreach ($week in 1..$last) {
        $rows = Read-Doc "$p\matchups_$week.json"
        foreach ($row in $rows) {
            $m = $byRoster[[int]$row.roster_id]
            $starters = @($row.starters)
            $entries = New-Object System.Collections.ArrayList
            for ($i = 0; $i -lt $starters.Count; $i++) {
                if ($starters[$i] -ne '0') {
                    [void]$entries.Add(@((Get-PlayerIndex $starters[$i]), [double]$row.players_points.($starters[$i]), $i))
                }
            }
            foreach ($id in $row.players) {
                if ($starters -notcontains $id) {
                    [void]$entries.Add(@((Get-PlayerIndex $id), [double]$row.players_points.$id, -1))
                }
            }
            $lineups["$year-$week-$m"] = $entries.ToArray()
        }

        foreach ($pair in ($rows | Where-Object { $_.matchup_id } | Group-Object matchup_id)) {
            if ($pair.Count -ne 2) { continue }
            $a = $pair.Group[0]; $b = $pair.Group[1]
            # 0 regular season, 1 playoff, 2 placement game, 3 consolation
            $type = 0
            if ($week -ge $start) {
                $round = $week - $start + 1
                $ids = @([int]$a.roster_id, [int]$b.roster_id)
                $hit = $bracket | Where-Object { $_.r -eq $round -and $ids -contains $_.t1 -and $ids -contains $_.t2 }
                $type = if (-not $hit) { 3 } elseif ($hit.p -and $hit.p -ne 1) { 2 } else { 1 }
            }
            [void]$games.Add(@($year, $week, $type, $byRoster[[int]$a.roster_id], [double]$a.points, $byRoster[[int]$b.roster_id], [double]$b.points))
        }
    }

    $final = $bracket | Where-Object { $_.p -eq 1 }
    $third = $bracket | Where-Object { $_.p -eq 3 }
    $playoffTeams = @($bracket | ForEach-Object { $_.t1; $_.t2 } | Where-Object { $_ -is [int] } | Sort-Object -Unique | ForEach-Object { $byRoster[[int]$_] })
    $season = @{
        year = $year; playoffStart = $start; lastWeek = $last; slots = $slots
        complete = ($league.status -eq 'complete')
        members = @($byRoster.Values | Sort-Object)
        playoffTeams = $playoffTeams
        champion = $null; runnerUp = $null; third = $null
    }
    if ($final.w) { $season.champion = $byRoster[[int]$final.w]; $season.runnerUp = $byRoster[[int]$final.l] }
    if ($third.w) { $season.third = $byRoster[[int]$third.w] }
    $seasons += $season

    $draftList = Read-Doc "$p\drafts.json"
    foreach ($d in $draftList) {
        $picks = Read-Doc "$p\picks_$($d.draft_id).json"
        # Which roster each draft slot originally belonged to, so traded picks can be followed.
        $slotMap = (Read-Doc "$p\draft_$($d.draft_id).json").slot_to_roster_id
        foreach ($pick in $picks) {
            $orig = $byRoster[[int]$slotMap."$($pick.draft_slot)"]
            [void]$drafts.Add(@($year, [int]$pick.pick_no, [int]$pick.round, $byRoster[[int]$pick.roster_id], (Get-PlayerIndex $pick.player_id), $orig))
        }
    }

    foreach ($week in 1..18) {
        $txs = Read-Doc "$p\transactions_$week.json"
        foreach ($t in $txs) {
            if ($t.status -ne 'complete') { continue }
            $adds = @(); $drops = @(); $picks = @(); $cash = @()
            if ($t.adds) { foreach ($x in $t.adds.PSObject.Properties) { $adds += , @((Get-PlayerIndex $x.Name), $byRoster[[int]$x.Value]) } }
            if ($t.drops) { foreach ($x in $t.drops.PSObject.Properties) { $drops += , @((Get-PlayerIndex $x.Name), $byRoster[[int]$x.Value]) } }
            foreach ($x in $t.draft_picks) { $picks += , @([int]$x.season, [int]$x.round, $byRoster[[int]$x.previous_owner_id], $byRoster[[int]$x.owner_id], $byRoster[[int]$x.roster_id]) }
            foreach ($x in $t.waiver_budget) { $cash += , @($byRoster[[int]$x.sender], $byRoster[[int]$x.receiver], [int]$x.amount) }
            [void]$moves.Add(@{
                y = $year; w = $week; t = $t.type; time = [long]$t.status_updated
                teams = @($t.roster_ids | ForEach-Object { $byRoster[[int]$_] })
                adds = $adds; drops = $drops; picks = $picks; cash = $cash
                bid = $t.settings.waiver_bid
            })
        }
    }
    Write-Host "$year processed"
}

foreach ($key in $managerIndex.Keys) {
    $file = "$raw\avatars\$key"
    if (Test-Path $file) {
        $bytes = [IO.File]::ReadAllBytes($file)
        $mime = if ($bytes[0] -eq 0x89) { 'image/png' } elseif ($bytes[0] -eq 0x47) { 'image/gif' } elseif ($bytes[0] -eq 0x52) { 'image/webp' } else { 'image/jpeg' }
        $managers[$managerIndex[$key]].img = "data:$mime;base64," + [Convert]::ToBase64String($bytes)
    }
}

$data = @{
    league = $leagueName
    built = (Get-Date -Format 'MMMM d, yyyy')
    managers = $managers.ToArray()
    players = $players.ToArray()
    seasons = $seasons
    games = $games.ToArray()
    lineups = $lineups
    drafts = $drafts.ToArray()
    moves = $moves.ToArray()
}
$json = $data | ConvertTo-Json -Depth 8 -Compress
[IO.File]::WriteAllText("$docs\data.js", "window.DATA=$json;", (New-Object System.Text.UTF8Encoding $false))
Write-Host "games=$($games.Count) players=$($players.Count) moves=$($moves.Count) picks=$($drafts.Count) bytes=$((Get-Item "$docs\data.js").Length)"
