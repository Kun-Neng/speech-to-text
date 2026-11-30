import { createApp } from './app.js';
import { config } from './config/env.js';

createApp().listen(config.port, () => {
  const target = config.mockLlm ? 'MOCK（假推論服務）' : `${config.vllm.baseUrl} (${config.vllm.model})`;
  console.log(`STT API on :${config.port} → ${target}`);
});
