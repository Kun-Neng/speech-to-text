# Speech to Text（Angular → Node/TS → Gemma 4 E4B）

## 架構

```mermaid
flowchart LR
    subgraph FE["Browser（Angular 21）"]
        direction TB
        F1["<b>AudioRecorder</b><br/>MediaRecorder 錄音（webm）"]
        F2["<b>wav.ts</b><br/>解碼 → 16kHz mono → ≤28s 切段"]
        F3["<b>TranscribeApi</b><br/>POST /api/transcribe（逐段）"]
        F4["<b>SpeechToText</b><br/>流程編排 + 狀態／進度（signals）"]
        F1 --> F2 --> F3
        F4 -.編排.- F3
    end

    subgraph BE["backend（Express 5 / TS）"]
        direction TB
        B1["<b>routes/transcribe</b><br/>multer 收檔"]
        B2["<b>services/transcription</b><br/>組 prompt"]
        B3["<b>clients/vllm</b><br/>/chat/completions"]
        B1 --> B2 --> B3
    end

    subgraph LLM["推論服務（llama.cpp 或 vLLM）"]
        direction TB
        L1["<b>Gemma 4 E4B</b><br/>OpenAI 相容 API<br/>:8000/v1/chat/completions"]
    end

    F3 -- "WAV" --> B1
    B3 -- "base64 音訊" --> L1
    L1 -- "轉寫結果" --> B3
    B1 -- "JSON { text }" --> F3
```

- **為什麼前端切段？** Gemma 4 單段音訊上限 30 秒，前端先轉成 16kHz mono WAV 並切成 ≤28 秒，後端只做轉送，保持無狀態。
- **為什麼要有後端？** 隱藏 vLLM 位置與 API key、統一錯誤格式、控制上傳大小，未來可加驗證／限流／記錄。
- 開發時 `ng serve` 透過 `proxy.conf.json` 把 `/api` 轉到 `:3000`，前端不寫死後端網址。
- **推論服務可替換**：後端只要求 OpenAI 相容的 `/chat/completions`（`input_audio`），vLLM 與 llama.cpp `llama-server` 都可以用，切換只需改 `backend/.env`。

## 推論服務怎麼選

| 方案 | 模型 | 需求 | 用途 |
|---|---|---|---|
| **llama.cpp E4B**（`start.ps1` / `start.sh`，預設） | Gemma 4 **E4B** 官方 QAT Q4_0 GGUF（5.15GB + mmproj 0.99GB） | 8GB VRAM 顯卡可整個放進 GPU | 本機開發（建議） |
| **llama.cpp E2B**（`-Model E2B` / `--model E2B`） | Gemma 4 **E2B** 官方 QAT Q4_0 GGUF（3.35GB + mmproj 0.99GB） | 約 4GB 可用 VRAM | VRAM 吃緊、同時要跑其他 GPU 程式時 |
| **vLLM**（`docker-compose.yml`） | Gemma 4 **E4B** BF16（約 18GB） | 約 24GB VRAM（L4 / A10 / 4090 等） | 正式環境、多人同時使用 |
| **Mock**（`MOCK_LLM=true`） | 無 | 無 | 只開發前後端介面 |

本機實測（RTX 3060 Ti 8GB、llama.cpp Vulkan、Windows TTS 繁中測試音檔 4 段，每段 6–8 秒）：

| | E2B | E4B |
|---|---|---|
| 平均 CER（字元錯誤率） | 3.3% | 1.2% |
| 每段耗時 | 約 0.3 秒 | 約 0.5 秒 |
| 模型占用 VRAM／RAM | 約 2.7GB／1.3GB | 約 4.3GB／3.5GB |

> - TTS 音檔比真人錄音乾淨，實際準確度請以自己的錄音為準；藍牙耳機麥克風（通話模式、窄頻）會明顯拉低準確度。
> - 桌面本身約占 2.4GB VRAM，E4B 載入後 8GB 卡約剩 1.4GB。若有其他程式占用 GPU 導致載入失敗，改用 `-Model E2B` 或調低 `-GpuLayers`。
> - 檔案大小為 Hugging Face 標示的十進位 GB；Windows 以 1024 進位顯示會小約 7%（例如 E4B 主模型 5.15GB 在檔案總管顯示為 5,034,123 KB、內容視窗顯示 4.80 GB）。
> - Gemma 4 最小的就是 E2B（2.3B effective / 5.1B 含 embeddings）。vLLM 版 QAT w4a16 的 E2B 仍有 8.32GB，放不進 8GB 顯卡，所以小顯卡用 llama.cpp。

## 目錄結構

```
speech-to-text/
├── docker-compose.yml          # vLLM 服務
├── .env.example                # HF_TOKEN、VLLM_MODEL（給 compose）
├── infra/
│   ├── vllm/Dockerfile         # vllm-openai:gemma4 + 音訊相依套件
│   └── llama-cpp/
│       ├── start.ps1           # Windows：下載 Gemma 4 QAT GGUF（E4B / E2B）並啟動 llama-server（模型存在 models/，不進版控）
│       └── start.sh            # Linux / macOS 版，參數相同
├── tools/
│   ├── make-test-audio.ps1     # Windows TTS 產生測試 WAV
│   ├── concat-audio.mjs        # 串接音檔（可重複），製作長音檔測試
│   └── eval-cer.mjs            # 轉錄準確度評估（CER）
├── samples/                    # 評估集：refs.tsv 為正確文字（進版控），WAV 放在 <語音>/ 子資料夾（不進版控）
│   ├── eval/refs.tsv           # 純中文 4 句
│   └── mixed/refs.tsv          # 中英夾雜 5 句（台灣常見用語）
├── backend/                    # Node + Express 5 + TypeScript（ESM）
│   ├── .env.example
│   ├── src/
│   │   ├── index.ts            # 進入點：listen
│   │   ├── app.ts              # createApp()：組裝 middleware / routes（可注入依賴，方便測試）
│   │   ├── config/env.ts       # 環境變數集中管理
│   │   ├── routes/             # transcribe.routes.ts、health.routes.ts
│   │   ├── services/           # transcription.service.ts（業務邏輯）
│   │   ├── clients/            # vllm.client.ts（OpenAI 相容 API 封裝）、mock-vllm.client.ts
│   │   ├── prompts/            # asr.prompt.ts（Gemma 4 ASR prompt）
│   │   ├── middleware/         # upload.ts（multer）、error-handler.ts
│   │   ├── errors/             # HttpError
│   │   └── types/              # API 契約
│   └── test/                   # vitest + supertest（以假 vLLM client 測試）
└── frontend/                   # Angular CLI 21（standalone、zoneless、signals）
    ├── proxy.conf.json         # /api → http://localhost:3000
    └── src/
        ├── environments/       # apiBaseUrl
        └── app/
            ├── app.config.ts   # provideHttpClient(withFetch())
            ├── app.routes.ts   # lazy load RecorderPage
            ├── core/
            │   ├── audio/      # audio-recorder.ts（MediaRecorder）、wav.ts（解碼/重取樣/WAV/切段）
            │   ├── api/        # transcribe-api.ts（HTTP）、transcribe.model.ts（契約）
            │   └── speech/     # speech-to-text.ts（流程編排、狀態 signals）
            └── features/
                └── recorder/   # recorder.page.*（UI）
```

## 啟動

**1. 推論服務（擇一）**

```powershell
# A) 本機 llama.cpp（8GB 顯卡）
winget install llama.cpp              # 只需一次，裝完重開終端機
.\infra\llama-cpp\start.ps1           # E4B；第一次會下載約 6.1GB 模型 → http://127.0.0.1:8000/v1
.\infra\llama-cpp\start.ps1 -Model E2B                # 較省 VRAM（約 4.3GB 下載）；backend/.env 的 VLLM_MODEL 要跟著改
.\infra\llama-cpp\start.ps1 -SleepIdleSeconds 600   # 閒置 10 分鐘自動卸載模型，下一個請求自動喚醒（約 4 秒）

# 停止：在執行中的終端機按 Ctrl+C，或從任何終端機執行
Stop-Process -Name llama-server, llama -ErrorAction SilentlyContinue
```

```bash
# A') 本機 llama.cpp（Linux / macOS）
# 安裝 llama.cpp（擇一，裝完確認 llama-server 或 llama 在 PATH 上）：
#   - NVIDIA：從原始碼編譯 CUDA 版
#       git clone https://github.com/ggml-org/llama.cpp && cd llama.cpp
#       cmake -B build -DGGML_CUDA=ON && cmake --build build --config Release -j
#       export PATH="$PWD/build/bin:$PATH"
#   - 免編譯：GitHub Releases 的 Ubuntu Vulkan / CPU 預編譯檔，解壓後加入 PATH
#   - macOS：brew install llama.cpp（Apple Silicon 走 Metal）
./infra/llama-cpp/start.sh                              # 參數同 start.ps1：--model E2B、--gpu-layers、--sleep-idle-seconds 600
./infra/llama-cpp/start.sh --host 0.0.0.0 --api-key <key>   # 後端在另一台機器時；backend/.env 填 VLLM_API_KEY=<key>
pkill -f 'llama-server|llama serve'                     # 停止
```

```bash
# B) vLLM（≥24GB VRAM 的 GPU 機器）
cp .env.example .env                  # 填 HF_TOKEN
docker compose up -d                  # 第一次會下載模型，等 http://localhost:8000/health 回 200
```

C) 不跑模型：`backend/.env` 設 `MOCK_LLM=true`。

**2. 後端 / 3. 前端**

兩者都會持續執行，請各開一個終端機，從專案根目錄開始：

```bash
# 終端機 1：後端
cd backend
cp .env.example .env          # 預設接 llama.cpp E4B；用 E2B 或 vLLM 時改 VLLM_BASE_URL / VLLM_MODEL
npm install
npm run dev                   # http://localhost:3000，GET /api/health 可檢查推論服務狀態
```

```bash
# 終端機 2：前端
cd frontend
npm install
npm start                     # http://localhost:4200
```

## API

| Method | Path              | 說明 |
|--------|-------------------|------|
| POST   | `/api/transcribe` | multipart：`audio`＝16kHz mono WAV（≤30 秒），`lang`＝語言名稱（如 `Traditional Chinese`）→ `{ "text": "..." }` |
| GET    | `/api/health`     | `{ "api": "ok", "vllm": "ok" \| "down" }`（vLLM 掛掉時回 503） |

**`lang` 決定輸出的語言**（prompt 為「把 `<lang>` 語音轉寫成 `<lang>` 文字」）：

- 中英夾雜：選 `Traditional Chinese` 即可，英文單字會保留成英文；但英文後面的中文偶爾會變成簡體字（例如「链接我会贴」），目前沒有自動轉換。
- 選的語言和語音不同時（例如中文語音選 `English`），模型會**翻譯**成選的語言而不是逐字轉寫，且不會報錯，翻譯品質也不穩定。

錯誤一律回 `{ "error": "..." }`：400 缺檔或上傳格式錯誤（例如欄位名稱不是 `audio`、超過一個檔案）、413 檔案過大、502 推論服務失敗（連不上或回應錯誤）、500 其他未預期錯誤。

## 測試

**產生測試音訊**（僅 Windows：使用內建 TTS，繁中可用 Yating／Zhiwei／Hanhan，輸出 16kHz mono WAV。Linux 上可直接用 Windows 產生的 WAV，或自行錄音）：

```powershell
.\tools\make-test-audio.ps1 -List                                            # 列出可用語音
.\tools\make-test-audio.ps1 -Text '下午三點開會' -Voice Yating -Out .\samples\a.wav
.\tools\make-test-audio.ps1 -TextFile .\samples\script.txt -Voice Zhiwei      # 每行一個 WAV
.\tools\make-test-audio.ps1 -Voice Hanhan                                    # 依 samples\eval\refs.tsv 產生 samples\eval\hanhan\01.wav …
.\tools\make-test-audio.ps1 -RefsFile .\samples\my-set\refs.tsv -Voice Zhiwei # 其他評估集，輸出到 samples\my-set\zhiwei\
.\tools\make-test-audio.ps1 -ExportText .\script.txt                         # 只把 refs.tsv 的正確文字輸出成每行一句
```

產生的 WAV 可在網頁按「上傳音訊檔」送出。

**準確度評估（CER）**：`samples/eval/refs.tsv` 每行「檔名<Tab>正確文字」（數字寫阿拉伯數字；`refs.tsv` 進版控，WAV 不進版控）。TTS 音檔放在 `<語音>/` 子資料夾（`make-test-audio.ps1 -Voice` 產生的位置），用 `--voice` 指定。程式會逐檔轉錄並計算字元錯誤率：

```bash
node tools/eval-cer.mjs --voice hanhan                     # 直接打推論服務 :8000/v1
node tools/eval-cer.mjs --voice hanhan --mode backend      # 經過後端 :3000/api/transcribe
node tools/eval-cer.mjs --set samples/my-voice             # 其他評估集（WAV 與 refs.tsv 放在同一個資料夾，例如真人錄音）
node tools/eval-cer.mjs --set samples/my-set/devfest.tsv --voice zhiwei   # 正確文字檔不叫 refs.tsv 時直接指定檔案
node tools/eval-cer.mjs --set samples/long --audio samples/eval           # 音檔在其他位置時用 --audio
```

每個音檔都是整段送出，後端也不會切段，所以評估集的音檔要在 30 秒以內。

目前的評估集與 E4B 基準（Windows TTS 音檔，音檔先用 `make-test-audio.ps1 -RefsFile <refs.tsv> -Voice <語音>` 產生）：

| 評估集 | 內容 | 指令 | 平均 CER |
|---|---|---|---|
| `samples/eval` | 純中文 4 句 | `--voice hanhan` | 1.2% |
| `samples/mixed` | 中英夾雜 5 句（meeting、bug、GitHub、Node.js…） | `--set samples/mixed --voice yating`／`zhiwei` | 1.5%／4.0% |

**串接長音檔**（需要 ffmpeg）：把多個音檔依序接成一個 16kHz mono WAV，`--repeat` 可重複數次，用來測試超過 30 秒、需要前端切段的情況。輸入可以是檔案或資料夾（依檔名排序，不含子資料夾），格式不同也可以：

```bash
node tools/concat-audio.mjs samples/eval/hanhan --repeat 3                            # 4 段 × 3 次，約 81 秒，輸出 samples/eval/hanhan-x3.wav
node tools/concat-audio.mjs samples/eval/hanhan --repeat 3 --refs samples/eval/refs.tsv   # 另外輸出 samples/eval/hanhan-x3.tsv（正確文字）
node tools/concat-audio.mjs a.wav b.mp3 --out samples/combined.wav
```

沒有給 `--out` 時，只給一個資料夾就輸出到它旁邊的 `<資料夾名>-x<次數>.wav`（不放進資料夾裡，否則下次串接時會把長音檔也串進去）。長音檔請在網頁按「上傳音訊檔」測試，再與 `--refs` 產生的正確文字對照；`eval-cer.mjs` 和後端都不會切段，不能直接評估長音檔。產生的 `.tsv` 不在 `.gitignore` 裡，不想進版控請自行排除。

**單元測試**：

```bash
# 從專案根目錄執行
(cd backend  && npm test)      # vitest + supertest
(cd frontend && npm test)      # Angular unit-test (vitest)
```
