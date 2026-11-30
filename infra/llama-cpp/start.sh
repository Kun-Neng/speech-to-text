#!/usr/bin/env bash
# 用 llama.cpp 在 Linux / macOS 啟動 Gemma 4（Google 官方 QAT Q4_0 GGUF + 音訊 mmproj），提供 OpenAI 相容 API。
# 與 start.ps1 相同行為；第一次執行會把模型下載到 infra/llama-cpp/models/。
#
# 用法：
#   ./infra/llama-cpp/start.sh                          # E4B，只聽 127.0.0.1:8000
#   ./infra/llama-cpp/start.sh --model E2B
#   ./infra/llama-cpp/start.sh --host 0.0.0.0 --api-key <key>   # 讓其他機器的後端連線（務必設 key）
#   ./infra/llama-cpp/start.sh --sleep-idle-seconds 600 # 閒置 10 分鐘自動卸載模型
#
# 需先安裝 llama.cpp（提供 llama-server 或 llama）：見 README「Linux」段落。
set -euo pipefail

MODEL=E4B
HOST=127.0.0.1
PORT=8000
CTX=8192
GPU_LAYERS=99          # 放到 GPU 的層數；99 代表全部。VRAM 不夠時調低
SLEEP_IDLE_SECONDS=-1  # 閒置幾秒後卸載模型；-1 = 不睡眠
API_KEY=""

usage() { sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'; exit "${1:-0}"; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --model) MODEL="$2"; shift 2 ;;
    --host) HOST="$2"; shift 2 ;;
    --port) PORT="$2"; shift 2 ;;
    --ctx-size) CTX="$2"; shift 2 ;;
    --gpu-layers) GPU_LAYERS="$2"; shift 2 ;;
    --sleep-idle-seconds) SLEEP_IDLE_SECONDS="$2"; shift 2 ;;
    --api-key) API_KEY="$2"; shift 2 ;;
    -h|--help) usage 0 ;;
    *) echo "未知參數：$1" >&2; usage 1 ;;
  esac
done

case "$MODEL" in
  E2B|E4B) ;;
  *) echo "--model 只能是 E2B 或 E4B" >&2; exit 1 ;;
esac

# 舊版提供 llama-server；新版（0.9+）整合為 llama 的 serve 子指令
if command -v llama-server >/dev/null 2>&1; then
  cmd=(llama-server)
elif command -v llama >/dev/null 2>&1; then
  cmd=(llama serve)
else
  echo "找不到 llama.cpp（llama-server / llama），安裝方式見 README「Linux」段落" >&2
  exit 1
fi

repo="google/gemma-4-${MODEL}-it-qat-q4_0-gguf"
model_file="gemma-4-${MODEL}_q4_0-it.gguf"
mmproj_file="gemma-4-${MODEL}-it-mmproj.gguf"
models_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/models"
mkdir -p "$models_dir"

for file in "$model_file" "$mmproj_file"; do
  dest="$models_dir/$file"
  [[ -f "$dest" ]] && continue
  echo "下載 $repo/$file ..."
  # -C - 支援中斷後續傳
  curl -L --fail -C - -o "$dest.part" "https://huggingface.co/$repo/resolve/main/$file"
  mv -f "$dest.part" "$dest"
done

alias_name="gemma-4-${MODEL}-it"
echo "啟動 ${cmd[*]}：http://$HOST:$PORT/v1（model = $alias_name）"
echo "backend/.env 請設定 VLLM_BASE_URL=http://<這台主機>:$PORT/v1、VLLM_MODEL=$alias_name"

extra=()
[[ -n "$API_KEY" ]] && extra+=(--api-key "$API_KEY")
if [[ "$HOST" != "127.0.0.1" && "$HOST" != "localhost" && -z "$API_KEY" ]]; then
  echo "警告：對外開放 $HOST 但未設定 --api-key，任何連得到這台機器的人都能使用模型" >&2
fi

exec "${cmd[@]}" \
  -m "$models_dir/$model_file" \
  --mmproj "$models_dir/$mmproj_file" \
  -c "$CTX" \
  -ngl "$GPU_LAYERS" \
  --host "$HOST" \
  --port "$PORT" \
  --alias "$alias_name" \
  --sleep-idle-seconds "$SLEEP_IDLE_SECONDS" \
  ${extra[@]+"${extra[@]}"}  # 空陣列在 bash < 4.4 + set -u 會報錯，用這個寫法展開
