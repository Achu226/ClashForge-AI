# Builds the War Room agent models (coc-<agent>) from <agent>.Modelfile + examples in data\<agent>.jsonl.
# Prereq: base models pulled (ollama pull qwen3.5:4b qwen3:4b llama3.2:3b gemma3:4b phi4-mini).
# Re-run after editing a Modelfile or running make_dataset.py.
$ErrorActionPreference = 'Stop'
foreach ($mf in Get-ChildItem "$PSScriptRoot\*.Modelfile") {
  $a = $mf.BaseName
  $text = Get-Content $mf.FullName -Raw
  $base = ([regex]::Match($text, '(?m)^FROM\s+(\S+)')).Groups[1].Value
  ollama show $base *> $null
  if ($LASTEXITCODE) { Write-Host "skip coc-$a (base model $base not pulled; optional)"; continue }
  $data = "$PSScriptRoot\data\$a.jsonl"
  if (-not (Test-Path $data)) { $data = "$PSScriptRoot\data\$($a.Split('-')[0]).jsonl" }  # critic-phi4 -> critic
  if (Test-Path $data) {
    foreach ($line in Get-Content $data -Encoding utf8 | Where-Object { $_.Trim() }) {
      foreach ($m in ($line | ConvertFrom-Json).messages) {
        $text += "`nMESSAGE $($m.role) `"`"`"$($m.content)`"`"`""
      }
    }
  }
  $tmp = Join-Path $env:TEMP "coc-$a.Modelfile"
  Set-Content $tmp $text -Encoding utf8NoBOM
  ollama create "coc-$a" -f $tmp
  if ($LASTEXITCODE) { throw "build failed: coc-$a" }
}
ollama list | Select-String 'coc-'
