import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const baseDir = path.join(rootDir, "automacao", "resultados-se02");

if (!fs.existsSync(baseDir)) {
  console.log("Nenhum diretorio automacao/resultados-se02 encontrado.");
  process.exit(0);
}

const runs = fs.readdirSync(baseDir).filter((d) => fs.statSync(path.join(baseDir, d)).isDirectory()).sort();
if (!runs.length) {
  console.log("Nenhuma execucao encontrada em automacao/resultados-se02.");
  process.exit(0);
}

const latestDir = path.join(baseDir, runs[runs.length - 1]);
const jsonPath = path.join(latestDir, "resultados-se02.json");
if (!fs.existsSync(jsonPath)) {
  console.log("resultados-se02.json nao encontrado em", latestDir);
  process.exit(0);
}

const dados = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
const lista = dados.resultados || [];

const agoraBr = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "medium"
}).format(new Date());

// 1. Ambiente
const envTxt = [
  `Sessao: ${dados.sessao}`,
  `Inicio (America/Sao_Paulo): ${dados.inicioBrasilia}`,
  `Fim (America/Sao_Paulo): ${dados.fimBrasilia}`,
  `Duracao automatizada: ${dados.duracaoSegundos}s`,
  `Geracao do relatorio: ${agoraBr}`,
  `SO Runner: ${os.type()} ${os.release()} (${os.arch()})`,
  `Node.js: ${process.version}`,
  `Commit SHA: ${process.env.GITHUB_SHA || "local"}`,
  `Banco isolado: ${dados.bancoIsolado}`
].join("\n");
fs.writeFileSync(path.join(latestDir, "ambiente-se02.txt"), envTxt, "utf8");

// 2. Relatorio Markdown
const md = [
  "# Relatório Automatizado de Apoio à SE-02 — Relatórios e PDFs",
  "",
  `- **Início (Brasília):** ${dados.inicioBrasilia} | **Fim:** ${dados.fimBrasilia} | **Duração automatizada:** ${dados.duracaoSegundos}s`,
  `- **Commit SHA:** ${process.env.GITHUB_SHA || "local"} | **Banco:** ${dados.bancoIsolado}`,
  `- **Aviso Metodológico:** ${dados.avisoMetodologico}`,
  "",
  "| Verificação | Descrição | Status | Defeito | Esperado | Obtido | Evidências |",
  "|---|---|---|---|---|---|---|",
  ...lista.map((r) => `| ${r.id} | ${r.titulo} | ${r.status} | ${r.defeito} | ${r.esperado.replace(/\|/g, "/")} | ${r.obtido.replace(/\|/g, "/")} | ${r.evidencias.join(", ")} |`)
];
fs.writeFileSync(path.join(latestDir, "relatorio-se02.md"), md.join("\n"), "utf8");

// 3. Confirmacao de Defeitos SE-02
const alvos = [
  ["DEF-005", "SE02-03", "Contabilização incorreta de consultas (exclui último dia)"],
  ["DEF-006", "SE02-08", "Cálculo incorreto da taxa de faltas"],
  ["DEF-007", "SE02-09", "Cálculo incorreto da receita financeira"],
  ["DEF-008", "SE02-13", "Aceitação de período superior a um ano (366 dias)"],
  ["DEF-011", "SE02-16", "Inconsistência de datas/horários e ano ausente no PDF de consultas"]
];
const defMd = [
  "# Confirmação de Defeitos da SE-02",
  "",
  "| Defeito | Verificação | Descrição | Status na Execução | Classificação |",
  "|---|---|---|---|---|"
];
for (const [defId, verPrefix, desc] of alvos) {
  const item = lista.find(x => x.defeito === defId && /falh/i.test(x.status)) || lista.find(x => x.id.includes(verPrefix));
  const st = item ? item.status : "Não executado";
  const cls = item?.defeito === defId && /falh/i.test(st) ? "Confirmado nesta verificação" : (/^Passou$/.test(st) ? "Não reproduzido nesta amostra" : "Pendente / inconclusivo");
  defMd.push(`| ${defId} | ${verPrefix} | ${desc} | ${st} | ${cls} |`);
}
fs.writeFileSync(path.join(latestDir, "defeitos-se02.md"), defMd.join("\n"), "utf8");

// 4. Checklist de verificacoes manuais restantes
const manualMd = [
  "# Verificações que Ainda Exigem Avaliação Humana",
  "",
  "1. **Sessão Exploratória SE-02 (complemento até 60 min):** A execução automatizada é separada da duração humana; o testador deve abrir os PDFs gerados visualmente, testar cenários livres adicionais no Codespaces/navegador e registrar observações humanas até completar a sessão.",
  "2. **CT-092 (Acessibilidade Login - WCAG 2.1 AA):** O `axe-core` cobre regras automáticas (nomes, contraste básico, atributos ARIA). É obrigatória revisão manual com leitor de tela (NVDA/VoiceOver) e inspeção visual de foco.",
  "3. **CT-093 (Navegação por Teclado):** A automação verificou ordem de Tab em Relatórios. É obrigatória validação humana completa em Agendamento, Notificações e Assistente Virtual (Tab, Shift+Tab, Enter, Esc, armadilhas de foco).",
  "4. **CT-097 (Mensagens de Erro - Usabilidade):** A automação capturou a tela de erro; cabe ao testador confirmar legibilidade, clareza da redação em português e proximidade visual ao campo."
];
fs.writeFileSync(path.join(latestDir, "checklist-acessibilidade-manual.md"), manualMd.join("\n"), "utf8");

// 5. HTML Report
const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório SE-02 MedAgenda - Tiago</title>
<style>body{font-family:system-ui,sans-serif;max-width:1180px;margin:2rem auto;padding:0 1rem;color:#1a202c}
h1{color:#1b365d}table{border-collapse:collapse;width:100%;margin-top:1rem}
th,td{border:1px solid #cbd5e0;padding:.5rem .65rem;text-align:left;font-size:.88rem;vertical-align:top}
th{background:#1b365d;color:#fff}.ok{background:#e6fffa}.fail{background:#fff5f5}.blk{background:#fffaf0}</style></head>
<body><h1>Relatório SE-02 — Relatórios, PDFs e Apoio Manual (Tiago)</h1>
<p><strong>Início (Brasília):</strong> ${dados.inicioBrasilia} | <strong>Fim:</strong> ${dados.fimBrasilia} | <strong>Duração automatizada:</strong> ${dados.duracaoSegundos}s | <strong>Commit:</strong> ${process.env.GITHUB_SHA || "local"}</p>
<p><em>${dados.avisoMetodologico}</em></p>
<table><thead><tr><th>ID</th><th>Verificação</th><th>Status</th><th>Defeito</th><th>Esperado</th><th>Obtido</th><th>Evidências</th></tr></thead><tbody>
${lista.map((r) => {
  const cls = /falh/i.test(r.status) ? "fail" : (/bloq/i.test(r.status) ? "blk" : "ok");
  return `<tr class="${cls}"><td>${r.id}</td><td>${r.titulo}</td><td>${r.status}</td><td>${r.defeito}</td><td>${r.esperado}</td><td>${r.obtido}</td><td>${r.evidencias.join("<br>")}</td></tr>`;
}).join("")}
</tbody></table></body></html>`;
fs.writeFileSync(path.join(latestDir, "relatorio-se02.html"), html, "utf8");
console.log("Relatorios da SE-02 gerados em", latestDir);
