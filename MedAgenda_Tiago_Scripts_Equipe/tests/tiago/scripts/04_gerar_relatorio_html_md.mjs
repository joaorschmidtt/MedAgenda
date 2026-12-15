import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const resBase = path.join(rootDir, "automacao", "resultados");

if (!fs.existsSync(resBase)) {
  console.log("Nenhum diretorio automacao/resultados encontrado.");
  process.exit(0);
}

const runs = fs.readdirSync(resBase).filter((d) => fs.statSync(path.join(resBase, d)).isDirectory()).sort();
if (!runs.length) {
  console.log("Nenhuma execucao encontrada em automacao/resultados.");
  process.exit(0);
}

const latestDir = path.join(resBase, runs[runs.length - 1]);
const jsonPath = path.join(latestDir, "resultados.json");
if (!fs.existsSync(jsonPath)) {
  console.log("resultados.json nao encontrado em", latestDir);
  process.exit(0);
}

const dados = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
const lista = Array.isArray(dados) ? dados : (dados.resultados || dados.casos || []);
const agoraBr = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "medium"
}).format(new Date());

// 1. Ambiente
const envTxt = [
  `Data/Hora (America/Sao_Paulo): ${agoraBr}`,
  `SO: ${os.type()} ${os.release()} (${os.arch()})`,
  `Node.js: ${process.version}`,
  `Commit SHA: ${process.env.GITHUB_SHA || "local"}`,
  `Banco isolado: ${process.env.MONGO_DB || "medagenda_tiago_ci"}`,
  `Web URL: ${process.env.WEB_URL || "http://127.0.0.1:8080"}`,
  `API URL: ${process.env.API_URL || "http://127.0.0.1:3000/api"}`
].join("\n");
fs.writeFileSync(path.join(latestDir, "ambiente-execucao.txt"), envTxt, "utf8");

// 2. Markdown
const total = lista.length;
const ok = lista.filter((c) => /pass/i.test(c.status || c.situacao || "")).length;
const fail = lista.filter((c) => /falh|fail/i.test(c.status || c.situacao || "")).length;
const blk = lista.filter((c) => /bloq|skip/i.test(c.status || c.situacao || "")).length;

const mdLines = [
  "# Relatório de Execução E2E — MedAgenda (Tiago)",
  "",
  `- **Data/Hora (Brasília):** ${agoraBr}`,
  `- **Total:** ${total} | **Aprovados:** ${ok} | **Falhos:** ${fail} | **Bloqueados:** ${blk}`,
  `- **Nota de Acessibilidade:** Casos CT-092 e CT-093 requerem revisão manual complementar (WCAG 2.1 AA não é 100% validável apenas por ferramenta automática).`,
  "",
  "| Caso | Título | Situação | Observação |",
  "|---|---|---|---|",
  ...lista.map((c) => `| ${c.id || c.caso || ""} | ${(c.titulo || "").replace(/\|/g, "/")} | ${c.status || c.situacao || ""} | ${(c.resultado || c.observacao || c.erro || "").replace(/\|/g, "/").slice(0, 180)} |`)
];
fs.writeFileSync(path.join(latestDir, "relatorio-execucao.md"), mdLines.join("\n"), "utf8");

// 3. Confirmacao de Defeitos DEF-001..DEF-012
const defMap = [
  ["DEF-001", "CT-049", "Cancelar consulta realizada (RN11)"],
  ["DEF-002", "CT-051", "Iniciar atendimento em dia diferente (RN11)"],
  ["DEF-003", "CT-067", "Marcar todas como lidas com >10 notificacoes (RN15)"],
  ["DEF-004", "CT-068", "Lembrete enviado para consulta cancelada (RF12/RN15)"],
  ["DEF-005", "CT-069", "Relatorio exclui ultimo dia do periodo (RN16)"],
  ["DEF-006", "CT-070", "Taxa de faltas sobre total geral (RN16)"],
  ["DEF-007", "CT-072", "Financeiro inclui consultas nao realizadas (RN17)"],
  ["DEF-008", "CT-073", "Periodo financeiro aceita 366 dias (RN17)"],
  ["DEF-009", "CT-074", "Urgencia em maiusculas falha no assistente (RN18)"],
  ["DEF-010", "CT-076", "Proxima consulta retorna a mais distante (RN18)"],
  ["DEF-011", "CT-077 / CT-103", "PDF de consultas em UTC sem ano (RN19)"],
  ["DEF-012", "CT-099", "Flexoes desmaiei/sangrando falham (RN18)"]
];
const byId = new Map(lista.map((c) => [String(c.id || c.caso || "").toUpperCase(), c]));
const defLines = [
  "# Confirmação de Defeitos após Execução E2E",
  "",
  "| Defeito | Caso(s) | Descrição | Resultado E2E | Classificação |",
  "|---|---|---|---|---|"
];
for (const [defId, cts, desc] of defMap) {
  const firstCt = defId === "DEF-011" ? "CT-103" : cts.split("/")[0].trim();
  const item = byId.get(firstCt);
  const st = item ? (item.status || item.situacao || "Desconhecido") : "Não encontrado";
  const cls = /falh|fail/i.test(st) ? "Falha no caso — conferir evidência e causa" : (/pass/i.test(st) ? "Não reproduzido neste teste — revisar hipótese" : "Pendente / Bloqueado");
  defLines.push(`| ${defId} | ${cts} | ${desc} | ${st} | ${cls} |`);
}
fs.writeFileSync(path.join(latestDir, "confirmacao-defeitos.md"), defLines.join("\n"), "utf8");

// 4. HTML Report
const escapeHtml = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Relatorio E2E MedAgenda - Tiago</title>
<style>body{font-family:system-ui,sans-serif;max-width:1100px;margin:2rem auto;padding:0 1rem;color:#1a202c}
h1{color:#1b365d}table{border-collapse:collapse;width:100%;margin-top:1rem}
th,td{border:1px solid #cbd5e0;padding:.5rem .7rem;text-align:left;font-size:.9rem}
th{background:#1b365d;color:#fff}.ok{background:#e6fffa}.fail{background:#fff5f5}</style></head>
<body><h1>Relatório E2E MedAgenda — Tiago</h1>
<p><strong>Execução (Brasília):</strong> ${agoraBr} | <strong>Total:</strong> ${total} | <strong>Aprovados:</strong> ${ok} | <strong>Falhos:</strong> ${fail} | <strong>Bloqueados:</strong> ${blk}</p>
<p><em>Observação: CT-092 e CT-093 requerem revisão manual complementar para aprovação plena de acessibilidade WCAG 2.1 AA.</em></p>
<table><thead><tr><th>Caso</th><th>Título</th><th>Situação</th><th>Observação</th></tr></thead><tbody>
${lista.map((c) => {
  const st = c.status || c.situacao || "";
  const cls = /falh|fail/i.test(st) ? "fail" : (/pass/i.test(st) ? "ok" : "");
  return `<tr class="${cls}"><td>${escapeHtml(c.id || c.caso || "")}</td><td>${escapeHtml(c.titulo || "")}</td><td>${escapeHtml(st)}</td><td>${escapeHtml(c.resultado || c.observacao || c.erro || "")}</td></tr>`;
}).join("")}
</tbody></table></body></html>`;
fs.writeFileSync(path.join(latestDir, "relatorio-execucao.html"), html, "utf8");
console.log("Relatorios HTML, MD e confirmacao-defeitos.md gerados em", latestDir);
