import { HttpErrorResponse } from '@angular/common/http';

import { ApiError } from './transcribe.model';

const isApiError = (body: unknown): body is ApiError =>
  typeof body === 'object' && body !== null && typeof (body as ApiError).error === 'string';

/** 把任何錯誤（HttpErrorResponse、Error、DOMException…）轉成給使用者看的訊息 */
export function toErrorMessage(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    // 後端有回應且符合 API 契約 { error }：直接顯示後端訊息
    if (isApiError(e.error)) {
      return `後端錯誤（${e.status}）：${e.error.error}`;
    }
    // status 0：瀏覽器層級連線失敗；5xx 且非 API 格式：多半是 dev proxy / 反向代理連不到後端
    if (e.status === 0 || e.status >= 500) {
      return '無法連線到後端服務，請確認後端已啟動。';
    }
    return `請求失敗（${e.status} ${e.statusText}）`;
  }
  if (e instanceof DOMException && e.name === 'NotAllowedError') {
    return '未取得麥克風權限。';
  }
  if (e instanceof DOMException && e.name === 'NotFoundError') {
    return '找不到麥克風裝置。';
  }
  // 權限已允許但裝置打不開：藍牙耳機未連線、被其他程式獨佔、驅動異常（Chrome 訊息為 "Could not start audio source"）
  if (e instanceof DOMException && e.name === 'NotReadableError') {
    return '無法啟動麥克風：請確認麥克風（如藍牙耳機）已連線，且未被其他程式占用。';
  }
  if (e instanceof DOMException && e.name === 'EncodingError') {
    return '無法解碼此音訊格式。';
  }
  if (e instanceof Error) {
    return e.message;
  }
  return String(e);
}
