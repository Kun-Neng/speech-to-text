// 集中讀取環境變數；其他模組一律從這裡拿設定，不直接碰 process.env
import { existsSync } from 'node:fs';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const str = (key: string, fallback: string): string => process.env[key]?.trim() || fallback;
const num = (key: string, fallback: number): number => {
  const v = Number(process.env[key]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

export const config = {
  port: num('PORT', 3000),
  corsOrigins: str('CORS_ORIGINS', 'http://localhost:4200')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  maxUploadBytes: num('MAX_UPLOAD_BYTES', 5 * 1024 * 1024),
  defaultLang: str('DEFAULT_LANG', 'Traditional Chinese'),
  /** true 時改用假推論服務，不連 vLLM / llama.cpp */
  mockLlm: process.env['MOCK_LLM']?.trim().toLowerCase() === 'true',
  vllm: {
    baseUrl: str('VLLM_BASE_URL', 'http://localhost:8000/v1').replace(/\/+$/, ''),
    model: str('VLLM_MODEL', 'google/gemma-4-E4B-it'),
    apiKey: process.env['VLLM_API_KEY']?.trim() || undefined,
    timeoutMs: num('VLLM_TIMEOUT_MS', 60_000),
  },
} as const;

export type AppConfig = typeof config;
