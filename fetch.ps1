# Downloads every season of a Sleeper league into .\raw, following previous_league_id.
# Usage: powershell -File fetch.ps1 [-LeagueId <newest season's league id>]
param([string]$LeagueId = '1326979143543304192')

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$base = 'https://api.sleeper.app/v1'
$raw = Join-Path $PSScriptRoot 'raw'
New-Item -ItemType Directory -Force $raw | Out-Null

function Save-Url($url, $path) {
    Invoke-WebRequest -Uri $url -UseBasicParsing -OutFile $path
}
function Read-Saved($path) {
    Get-Content $path -Raw -Encoding UTF8 | ConvertFrom-Json
}

$id = $LeagueId
while ($id -and $id -ne '0') {
    Save-Url "$base/league/$id" "$raw\_league.json"
    $league = Read-Saved "$raw\_league.json"
    $dir = Join-Path $raw $league.season
    New-Item -ItemType Directory -Force $dir | Out-Null
    Move-Item -Force "$raw\_league.json" "$dir\league.json"
    Write-Host "$($league.season) $($league.name)"

    foreach ($n in 'users', 'rosters', 'winners_bracket', 'losers_bracket', 'drafts') {
        Save-Url "$base/league/$id/$n" "$dir\$n.json"
    }
    foreach ($w in 1..18) {
        Save-Url "$base/league/$id/matchups/$w" "$dir\matchups_$w.json"
        Save-Url "$base/league/$id/transactions/$w" "$dir\transactions_$w.json"
    }
    $drafts = Read-Saved "$dir\drafts.json"
    foreach ($d in $drafts) {
        Save-Url "$base/draft/$($d.draft_id)" "$dir\draft_$($d.draft_id).json"
        Save-Url "$base/draft/$($d.draft_id)/picks" "$dir\picks_$($d.draft_id).json"
    }
    $id = $league.previous_league_id
}

New-Item -ItemType Directory -Force "$raw\avatars" | Out-Null
foreach ($file in (Get-ChildItem "$raw\*\users.json")) {
    $users = Read-Saved $file.FullName
    foreach ($u in $users) {
        if ($u.avatar) { Save-Url "https://sleepercdn.com/avatars/thumbs/$($u.avatar)" "$raw\avatars\$($u.user_id)" }
    }
}

Save-Url "$base/players/nfl" "$raw\players.json"
Write-Host 'done'
