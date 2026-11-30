// 正式環境：預設前後端同網域（由反向代理把 /api 轉到後端）；若分開部署，改成完整 URL
export const environment = {
  production: true,
  apiBaseUrl: '/api',
};
