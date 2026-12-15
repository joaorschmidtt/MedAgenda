// Configuracao de referencia do Playwright para o projeto MedAgenda (Tiago)
module.exports = {
  timeout: 45000,
  use: {
    baseURL: process.env.WEB_URL || process.env.BASE_URL || "http://127.0.0.1:8080",
    timezoneId: "America/Sao_Paulo",
    locale: "pt-BR",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    viewport: { width: 1280, height: 800 }
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } }
  ]
};
