import { HttpErrorResponse } from '@angular/common/http';

import { toErrorMessage } from './api-error';

describe('toErrorMessage', () => {
  it('後端回傳 { error } 時顯示後端訊息', () => {
    const e = new HttpErrorResponse({ status: 400, error: { error: 'missing audio' } });
    expect(toErrorMessage(e)).toBe('後端錯誤（400）：missing audio');
  });

  it('後端未啟動（dev proxy 回 5xx、非 JSON）時提示啟動後端', () => {
    const e = new HttpErrorResponse({ status: 500, error: 'Internal Server Error' });
    expect(toErrorMessage(e)).toBe('無法連線到後端服務，請確認後端已啟動。');
  });

  it('瀏覽器連線失敗（status 0）', () => {
    expect(toErrorMessage(new HttpErrorResponse({ status: 0 }))).toContain('無法連線到後端');
  });

  it('麥克風權限被拒', () => {
    expect(toErrorMessage(new DOMException('denied', 'NotAllowedError'))).toBe('未取得麥克風權限。');
  });

  it('麥克風裝置無法啟動（Could not start audio source）', () => {
    const e = new DOMException('Could not start audio source', 'NotReadableError');
    expect(toErrorMessage(e)).toContain('無法啟動麥克風');
  });

  it('一般 Error 與其他值', () => {
    expect(toErrorMessage(new Error('boom'))).toBe('boom');
    expect(toErrorMessage('x')).toBe('x');
  });
});
