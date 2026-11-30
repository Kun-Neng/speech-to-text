// 與後端 backend/src/types/transcribe.ts 保持一致的 API 契約

export interface TranscribeResponse {
  text: string;
}

export interface ApiError {
  error: string;
}
