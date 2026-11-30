/** 可帶 HTTP 狀態碼的錯誤，由 error-handler middleware 統一轉成 JSON 回應 */
export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'HttpError';
  }
}
