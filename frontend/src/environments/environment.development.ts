// 開發環境：ng serve 透過 proxy.conf.json 把 /api 轉到 http://localhost:3000，免處理 CORS
export const environment = {
  production: false,
  apiBaseUrl: '/api',
};
