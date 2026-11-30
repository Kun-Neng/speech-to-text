// 業務邏輯：把 WAV 片段組成 Gemma 4 的多模態訊息並取回轉錄文字
import type { VllmClient } from '../clients/vllm.client.js';
import { asrPrompt } from '../prompts/asr.prompt.js';

export class TranscriptionService {
  constructor(private readonly vllm: VllmClient) {}

  async transcribe(wav: Buffer, lang: string): Promise<string> {
    const text = await this.vllm.chat({
      temperature: 0,
      max_tokens: 512,
      // 關閉 Gemma 4 思考模式：轉錄不需要推理，實測 E2B 每段快約 6 倍、也不會被思考內容吃光 max_tokens
      chat_template_kwargs: { enable_thinking: false },
      messages: [
        {
          role: 'user',
          content: [
            // 音訊放在文字前面（Gemma 4 建議）
            { type: 'input_audio', input_audio: { data: wav.toString('base64'), format: 'wav' } },
            { type: 'text', text: asrPrompt(lang) },
          ],
        },
      ],
    });
    return text.trim();
  }
}
