// vLLM（OpenAI 相容 API）的薄封裝：只處理 HTTP 細節，不含業務邏輯
import { config } from '../config/env.js';
import { HttpError } from '../errors/http-error.js';

export type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'input_audio'; input_audio: { data: string; format: 'wav' | 'mp3' } };

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | ContentPart[];
}

export interface ChatCompletionRequest {
  messages: ChatMessage[];
  temperature?: number;
  max_tokens?: number;
  /** 傳給 chat template 的參數（vLLM 與 llama.cpp 皆支援），例如 { enable_thinking: false } */
  chat_template_kwargs?: Record<string, unknown>;
}

interface ChatCompletionResponse {
  choices?: { message?: { content?: string | null } }[];
}

export class VllmClient {
  constructor(private readonly opts = config.vllm) {}

  private headers(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.opts.apiKey) {
      headers['Authorization'] = `Bearer ${this.opts.apiKey}`;
    }
    return headers;
  }

  async chat(req: ChatCompletionRequest): Promise<string> {
    let response: Response;

    try {
      response = await fetch(`${this.opts.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ model: this.opts.model, ...req }),
        signal: AbortSignal.timeout(this.opts.timeoutMs),
      });
    } catch (e) {
      throw new HttpError(502, `vLLM unreachable: ${e instanceof Error ? e.message : String(e)}`);
    }

    if (!response.ok) {
      throw new HttpError(502, `vLLM ${response.status}: ${await response.text()}`);
    }

    const json = (await response.json()) as ChatCompletionResponse;

    return json.choices?.[0]?.message?.content ?? '';
  }

  /** vLLM 內建 /health（位於 base URL 的上一層，不在 /v1 底下） */
  async health(): Promise<boolean> {
    try {
      const root = this.opts.baseUrl.replace(/\/v1$/, '');
      const response = await fetch(`${root}/health`, { signal: AbortSignal.timeout(3000) });
      return response.ok;
    } catch {
      return false;
    }
  }
}
