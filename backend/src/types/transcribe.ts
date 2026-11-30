// API 契約；前端對應檔案：frontend/src/app/core/api/transcribe.model.ts

export interface TranscribeResponse {
  text: string;
}

export interface ApiError {
  error: string;
}
