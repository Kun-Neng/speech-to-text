import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { MockVllmClient } from '../src/clients/mock-vllm.client.js';
import { VllmClient, type ChatCompletionRequest } from '../src/clients/vllm.client.js';
import { HttpError } from '../src/errors/http-error.js';

class FakeVllm extends VllmClient {
  last?: ChatCompletionRequest;
  constructor(private readonly reply: string | Error = '  你好世界  ') {
    super();
  }
  override async chat(req: ChatCompletionRequest): Promise<string> {
    this.last = req;
    if (this.reply instanceof Error) throw this.reply;
    return this.reply;
  }
  override async health(): Promise<boolean> {
    return true;
  }
}

const wav = Buffer.from('RIFF....WAVEfmt ');

describe('POST /api/transcribe', () => {
  it('回傳去除空白的轉錄文字，並把音訊放在 prompt 前面', async () => {
    const vllm = new FakeVllm();
    const res = await request(createApp({ vllm }))
      .post('/api/transcribe')
      .attach('audio', wav, 'a.wav')
      .field('lang', 'English');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ text: '你好世界' });
    const content = vllm.last?.messages[0]?.content;
    expect(Array.isArray(content) && content[0]?.type).toBe('input_audio');
    expect(JSON.stringify(content)).toContain('in English');
    expect(vllm.last?.chat_template_kwargs).toEqual({ enable_thinking: false });
  });

  it('缺少音訊時回 400', async () => {
    const res = await request(createApp({ vllm: new FakeVllm() })).post('/api/transcribe');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'missing audio' });
  });

  it('vLLM 失敗時回 502', async () => {
    const vllm = new FakeVllm(new HttpError(502, 'vLLM 500: boom'));
    const res = await request(createApp({ vllm })).post('/api/transcribe').attach('audio', wav, 'a.wav');
    expect(res.status).toBe(502);
  });
});

describe('MockVllmClient', () => {
  it('依 WAV 大小回報秒數', async () => {
    const oneSecondWav = Buffer.alloc(44 + 32_000);
    const res = await request(createApp({ vllm: new MockVllmClient() }))
      .post('/api/transcribe')
      .attach('audio', oneSecondWav, 'a.wav');
    expect(res.body).toEqual({ text: '[mock] 收到 1.0 秒音訊。' });
  });
});

describe('GET /api/health', () => {
  it('回報 vLLM 狀態', async () => {
    const res = await request(createApp({ vllm: new FakeVllm() })).get('/api/health');
    expect(res.body).toEqual({ api: 'ok', vllm: 'ok' });
  });
});
