// 開發用假推論服務（MOCK_LLM=true）：不需 GPU / 模型即可開發前後端
import { VllmClient, type ChatCompletionRequest } from './vllm.client.js';

export class MockVllmClient extends VllmClient {
  override async chat(req: ChatCompletionRequest): Promise<string> {
    const parts = req.messages.flatMap((m) => (Array.isArray(m.content) ? m.content : []));
    const audio = parts.find((p) => p.type === 'input_audio');
    const bytes = audio?.type === 'input_audio' ? Math.floor((audio.input_audio.data.length * 3) / 4) : 0;
    // 16kHz mono 16-bit WAV：每秒 32000 bytes（扣掉 44 bytes header）
    const seconds = Math.max(0, (bytes - 44) / 32_000);
    await new Promise((r) => setTimeout(r, 300)); // 模擬推論延遲
    return `[mock] 收到 ${seconds.toFixed(1)} 秒音訊。`;
  }

  override async health(): Promise<boolean> {
    return true;
  }
}
