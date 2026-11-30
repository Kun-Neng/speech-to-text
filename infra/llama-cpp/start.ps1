<#
.SYNOPSIS
  用 llama.cpp 在本機啟動 Gemma 4（Google 官方 QAT Q4_0 GGUF + 音訊 mmproj），提供 OpenAI 相容 API。

.DESCRIPTION
  適用 VRAM 不足以跑 vLLM BF16 的機器（例如 8GB 顯卡）。
  第一次執行會把模型下載到 infra/llama-cpp/models/（已加入 .gitignore）。
    E4B（預設）：主模型 5.15GB + mmproj 0.99GB，實測占約 4.3GB VRAM + 3.5GB RAM，8GB 顯卡可整個放進 GPU
    E2B：主模型 3.35GB + mmproj 0.99GB，實測占約 2.7GB VRAM，準確度較低，VRAM 吃緊時使用

  需先安裝 llama.cpp：winget install llama.cpp

.EXAMPLE
  .\infra\llama-cpp\start.ps1
.EXAMPLE
  .\infra\llama-cpp\start.ps1 -Model E2B
.EXAMPLE
  .\infra\llama-cpp\start.ps1 -GpuLayers 30   # VRAM 不夠載入時，部分層放 CPU（較慢）
.EXAMPLE
  .\infra\llama-cpp\start.ps1 -SleepIdleSeconds 600   # 閒置 10 分鐘自動卸載模型
#>
param(
  [ValidateSet('E2B', 'E4B')]
  [string]$Model = 'E4B',
  [int]$Port = 8000,
  [int]$ContextSize = 8192,
  # 放到 GPU 的層數；99 代表全部。VRAM 不夠時調低
  [int]$GpuLayers = 99,
  # 閒置幾秒後進入睡眠、卸載模型釋放 VRAM / RAM；下一個請求會自動重新載入（會慢幾秒）。-1 = 不睡眠
  [int]$SleepIdleSeconds = -1
)

$ErrorActionPreference = 'Stop'

# 舊版提供 llama-server.exe；新版（0.9+）整合為 llama.exe 的 serve 子指令
$serverCmd = Get-Command llama-server -ErrorAction SilentlyContinue
$llamaCmd = Get-Command llama -CommandType Application -ErrorAction SilentlyContinue
if ($serverCmd) {
  $exe = $serverCmd.Source; $subCommand = @()
} elseif ($llamaCmd) {
  $exe = $llamaCmd.Source; $subCommand = @('serve')
} else {
  Write-Host '找不到 llama.cpp（llama-server / llama），請先執行：winget install llama.cpp（裝完需重開 VS Code / 終端機）' -ForegroundColor Red
  exit 1
}

$repo = "google/gemma-4-$Model-it-qat-q4_0-gguf"
$modelFile = "gemma-4-$($Model)_q4_0-it.gguf"
$mmprojFile = "gemma-4-$Model-it-mmproj.gguf"
$modelsDir = Join-Path $PSScriptRoot 'models'
New-Item -ItemType Directory -Force -Path $modelsDir | Out-Null

foreach ($file in @($modelFile, $mmprojFile)) {
  $dest = Join-Path $modelsDir $file
  if (Test-Path $dest) { continue }
  Write-Host "下載 $repo/$file ..." -ForegroundColor Cyan
  # curl.exe 為 Windows 內建；-C - 支援中斷後續傳
  & curl.exe -L --fail -C - -o "$dest.part" "https://huggingface.co/$repo/resolve/main/$file"
  if ($LASTEXITCODE -ne 0) { throw "下載失敗：$file" }
  Move-Item -Force "$dest.part" $dest
}

$alias = "gemma-4-$Model-it"
Write-Host "啟動 $([IO.Path]::GetFileName($exe)) $subCommand：http://127.0.0.1:$Port/v1（model = $alias）" -ForegroundColor Green
Write-Host "backend/.env 請設定 VLLM_BASE_URL=http://localhost:$Port/v1、VLLM_MODEL=$alias"

# llama.cpp 把一般 log 寫到 stderr；PS 5.1 在 Stop 模式下若輸出被重導，會把 stderr 當錯誤而中止
$ErrorActionPreference = 'Continue'
& $exe @subCommand `
  -m (Join-Path $modelsDir $modelFile) `
  --mmproj (Join-Path $modelsDir $mmprojFile) `
  -c $ContextSize `
  -ngl $GpuLayers `
  --host 127.0.0.1 `
  --port $Port `
  --alias $alias `
  --sleep-idle-seconds $SleepIdleSeconds
exit $LASTEXITCODE
