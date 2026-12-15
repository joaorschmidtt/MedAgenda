// Automacao da Sessao Exploratoria SE-02 (Relatorios e PDFs) + Apoio a CT-092, CT-093 e CT-097
// Executa contra o MedAgenda original sem alterar o codigo-fonte da aplicacao.
// Calcula valores esperados diretamente da base MongoDB real em execucao.

const fs = require("node:fs/promises");
const path = require("node:path");
const { MongoClient } = require("mongodb");
const { chromium } = require("playwright");
const { AxeBuilder } = require("@axe-core/playwright");
const pdfParse = require("pdf-parse/lib/pdf-parse.js");

const API = process.env.API_URL || "http://127.0.0.1:3000/api";
const WEB = process.env.WEB_URL || process.env.BASE_URL || "http://127.0.0.1:8080";
const MONGO_URL = process.env.MONGO_URL || "mongodb://127.0.0.1:27017";
const MONGO_DB = process.env.MONGO_DB || "medagenda_se02_ci";

const ADMIN_EMAIL = "admin@medagenda.dev";
const ADMIN_SENHA = "Admin@2026";

function stampBr() {
  const d = new Date();
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit"
  }).formatToParts(d);
  const g = (t) => parts.find((p) => p.type === t)?.value || "00";
  return `${g("year")}${g("month")}${g("day")}_${g("hour")}${g("minute")}${g("second")}`;
}

function fmtBr(d = new Date()) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "medium"
  }).format(d);
}

function isoLocal(d) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(d);
  const g = (t) => parts.find((p) => p.type === t)?.value;
  return `${g("year")}-${g("month")}-${g("day")}`;
}

const RUN_ID = stampBr();
const OUT_DIR = path.join(__dirname, "resultados-se02", RUN_ID);
const EV_DIR = path.join(OUT_DIR, "evidencias");
const PDF_DIR = path.join(OUT_DIR, "pdfs");

async function main() {
  const inicioExec = new Date();
  await fs.mkdir(EV_DIR, { recursive: true });
  await fs.mkdir(PDF_DIR, { recursive: true });

  const client = new MongoClient(MONGO_URL);
  await client.connect();
  const db = client.db(MONGO_DB);

  const resultados = [];
  const httpLogs = [];
  const dbSnapshot = {};
  let erroFatal = null;

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    timezoneId: "America/Sao_Paulo",
    locale: "pt-BR",
    acceptDownloads: true
  });
  const page = await context.newPage();

  page.on("response", async (res) => {
    const url = res.url();
    if (url.includes("/api/")) {
      let bodyPreview = "";
      try {
        const ct = res.headers()["content-type"] || "";
        if (ct.includes("application/json")) {
          bodyPreview = url.includes("/auth/login") ? "[resposta de autenticação omitida]" : (await res.text()).slice(0, 800);
        } else {
          bodyPreview = `[content-type: ${ct}]`;
        }
      } catch {}
      httpLogs.push({
        timestamp: fmtBr(),
        method: res.request().method(),
        url,
        status: res.status(),
        bodyPreview
      });
    }
  });

  async function snap(prefix, desc) {
    const file = `${prefix}_${stampBr()}.png`;
    await page.screenshot({ path: path.join(EV_DIR, file), fullPage: true });
    return file;
  }

  function registrar(id, titulo, esperado, obtido, status, defeito, evidencias) {
    resultados.push({
      id,
      titulo,
      horario: fmtBr(),
      esperado,
      obtido,
      status,
      defeito: defeito || "-",
      evidencias
    });
    console.log(`[${status}] ${id} - ${titulo}: ${obtido}`);
  }

  // Helper para consultar verdade no MongoDB (fuso America/Sao_Paulo)
  async function calcEsperadoConsultas(iniStr, fimStr, medicoIdStr) {
    const ini = new Date(`${iniStr}T00:00:00-03:00`);
    const fim = new Date(`${fimStr}T23:59:59.999-03:00`);
    const q = { inicio: { $gte: ini, $lte: fim } };
    if (medicoIdStr) {
      const { ObjectId } = require("mongodb");
      q.medico = new ObjectId(medicoIdStr);
    }
    const lista = await db.collection("consultas").find(q, {projection:{inicio:1,status:1,medico:1,valor:1,convenio:1,paciente:1}}).toArray();
    const porStatus = { AGENDADA: 0, CONFIRMADA: 0, EM_ATENDIMENTO: 0, REALIZADA: 0, CANCELADA: 0, FALTOU: 0 };
    for (const c of lista) {
      if (porStatus[c.status] !== undefined) porStatus[c.status]++;
    }
    const total = lista.length;
    const denomFalta = porStatus.REALIZADA + porStatus.FALTOU;
    const taxaFaltas = denomFalta > 0 ? (porStatus.FALTOU / denomFalta) * 100 : 0;
    const taxaCancelamento = total > 0 ? (porStatus.CANCELADA / total) * 100 : 0;
    const realizadas = lista.filter((c) => c.status === "REALIZADA");
    const receita = realizadas.reduce((s, c) => s + (Number(c.valor) || 0), 0);
    const atendimentos = realizadas.length;
    const ticketMedio = atendimentos > 0 ? receita / atendimentos : 0;
    return { total, porStatus, taxaFaltas, taxaCancelamento, receita, atendimentos, ticketMedio, lista };
  }

  let token = "";
  async function apiGet(ep) {
    const r = await fetch(`${API}${ep}`, { headers: { Authorization: `Bearer ${token}` } });
    const ct = r.headers.get("content-type") || "";
    const data = ct.includes("json") ? await r.json() : await r.arrayBuffer();
    return { status: r.status, data };
  }

  try {
    // --- VERIFICACAO COMPLEMENTAR CT-092 (Login Acessibilidade) + SE02-01 (Login Admin) ---
    await page.goto(`${WEB}/login`, { waitUntil: "networkidle" });
    const axeLogin = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    await fs.writeFile(path.join(EV_DIR, "CT092_axe_login.json"), JSON.stringify(axeLogin, null, 2), "utf8");
    const p092 = await snap("CT092_Acessibilidade_Login_Axe");
    registrar(
      "CT-092",
      "Acessibilidade da tela de login (axe-core complementar)",
      "0 violações críticas WCAG 2.1 AA; revisão manual obrigatória para confirmação integral",
      `axe-core encontrou ${axeLogin.violations.length} violação(ões). Revisão manual ainda obrigatória (contraste/leitor de tela).`,
      "Bloqueado (revisão manual complementar)",
      "-",
      [p092, "CT092_axe_login.json"]
    );

    // CT-097 erro de login (localização da mensagem)
    await page.fill("#email", ADMIN_EMAIL);
    await page.fill("#senha", "SenhaErrada123");
    await Promise.all([
      page.waitForResponse(r => r.url().includes("/api/auth/login")),
      page.click('form button.botao')
    ]);
    await page.locator('[role="alert"]').waitFor({timeout: 5000}).catch(() => {});
    const p097 = await snap("CT097_Mensagens_Erro_Localizacao");
    const erroLoginTexto = await page.locator(".aviso, [role='alert']").first().textContent({timeout: 3000}).catch(() => "");
    registrar(
      "CT-097",
      "Localização e apresentação das mensagens de erro (login inválido)",
      "Mensagem clara em português próxima ao formulário",
      `Mensagem exibida: "${(erroLoginTexto || "").trim()}" (avaliação visual complementar recomendada).`,
      erroLoginTexto ? "Bloqueado (revisão manual complementar)" : "Falhou",
      "-",
      [p097]
    );

    // SE02-01: Login Administrador
    await page.fill("#email", ADMIN_EMAIL);
    await page.fill("#senha", ADMIN_SENHA);
    const [loginRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/auth/login")),
      page.click('form button.botao')
    ]);
    const loginJson = await loginRes.json();
    token = loginJson.token;
    if (loginRes.status() === 200) await page.waitForURL(u => u.pathname === "/");
    await page.waitForLoadState("networkidle");
    const p01 = await snap("SE02-01_Login_Administrador");
    registrar("SE02-01", "Acessar o sistema como administrador", "Login HTTP 200 e painel carregado", `HTTP ${loginRes.status()} (${loginJson.usuario?.perfil})`, loginRes.status() === 200 && loginJson.usuario?.perfil === "ADMIN" ? "Passou" : "Falhou", "-", [p01]);
    if (!token || loginJson.usuario?.perfil !== "ADMIN") throw new Error("Login administrativo indisponível");

    // SE02-02: Abrir painel de relatórios
    await page.goto(`${WEB}/relatorios`, { waitUntil: "networkidle" });
    await page.waitForSelector("#r-ini");
    const p02 = await snap("SE02-02_Painel_Relatorios");
    registrar("SE02-02", "Abrir o painel de relatórios", "Página /relatorios carregada com filtros e abas", "Aba Consultas e filtros #r-ini, #r-fim, #r-med visíveis", "Passou", "-", [p02]);

    // SE02-03 a SE02-08: Relatório geral de consultas + período inclusivo + filtro médico + contagens + taxa de faltas
    const hoje = new Date();
    const trintaDiasAtras = new Date(hoje.getTime() - 30 * 24 * 3600 * 1000);
    const iniStr = isoLocal(trintaDiasAtras);
    const fimStr = isoLocal(hoje);

    await page.fill("#r-ini", iniStr);
    await page.fill("#r-fim", fimStr);
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/relatorios/consultas?")),
      page.click('button:has-text("Aplicar")')
    ]);
    await page.waitForTimeout(500);
    const p03 = await snap("SE02-03_Relatorio_Consultas");

    const apiCons = await apiGet(`/relatorios/consultas?inicio=${iniStr}&fim=${fimStr}`);
    const espCons = await calcEsperadoConsultas(iniStr, fimStr, "");
    dbSnapshot.periodoPadrao = { iniStr, fimStr, esperado: { total: espCons.total, porStatus: espCons.porStatus, taxaFaltas: espCons.taxaFaltas, taxaCancelamento: espCons.taxaCancelamento }, api: apiCons.data, registrosMongo: espCons.lista };

    const p04 = await snap("SE02-04_Filtro_Periodo");
    const indicadores = async () => Object.fromEntries(await page.locator(".indicador").evaluateAll(es => es.map(e => [e.querySelector(".indicador-rotulo")?.textContent, e.querySelector(".indicador-valor")?.textContent])));
    const uiCons = await indicadores();
    dbSnapshot.periodoPadrao.tela = uiCons;
    const diffTotal = apiCons.status !== 200 || apiCons.data.total !== espCons.total;
    const uiTotalOk = uiCons.Consultas === String(espCons.total);
    registrar(
      "SE02-03 / SE02-04 / SE02-06",
      "Relatório geral de consultas, filtro por período inclusivo e total",
      `Total inclusivo (${iniStr} a ${fimStr}): ${espCons.total} consultas`,
      `API retornou ${apiCons.data.total}; tela: ${uiCons.Consultas}; esperado: ${espCons.total}`,
      diffTotal || !uiTotalOk ? "Falhou" : "Passou",
      diffTotal && apiCons.status === 200 ? "DEF-005" : "-",
      [p03, p04]
    );

    // SE02-05: Filtro por médico
    const medOpts = await page.locator("#r-med option").all();
    let medId = "";
    let medNome = "";
    if (medOpts.length > 1) {
      medId = await medOpts[1].getAttribute("value");
      medNome = (await medOpts[1].textContent()).trim();
      await page.selectOption("#r-med", medId);
      await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/relatorios/consultas?")),
        page.click('button:has-text("Aplicar")')
      ]);
      await page.waitForTimeout(400);
    }
    if (!medId) throw new Error("Pré-condição ausente: lista de médicos vazia");
    const p05 = await snap("SE02-05_Filtro_Medico");
    const apiMed = await apiGet(`/relatorios/consultas?inicio=${iniStr}&fim=${fimStr}&medicoId=${medId}`);
    const espMed = await calcEsperadoConsultas(iniStr, fimStr, medId);
    const uiMed = await indicadores();
    dbSnapshot.medico = {id: medId, nome: medNome, esperado: espMed, api: apiMed.data, tela: uiMed};
    registrar(
      "SE02-05 / SE02-17",
      `Filtro combinado (período + médico: ${medNome})`,
      `Total esperado para ${medNome} (inclusivo): ${espMed.total}`,
      `API retornou ${apiMed.data.total}; tela: ${uiMed.Consultas}`,
      apiMed.data.total === espMed.total && uiMed.Consultas === String(espMed.total) ? "Passou" : "Falhou",
      apiMed.data.total !== espMed.total ? "DEF-005" : "-",
      [p05]
    );

    // Volta para Todos os médicos para SE02-07 e SE02-08
    await page.selectOption("#r-med", "");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/relatorios/consultas?")),
      page.click('button:has-text("Aplicar")')
    ]);
    await page.waitForTimeout(400);
    const p07 = await snap("SE02-07_Realizadas_Canceladas_Faltas");
    const uiStatus = await indicadores();
    registrar(
      "SE02-07",
      "Conferir realizadas, canceladas e faltas",
      `Realizadas=${espCons.porStatus.REALIZADA}, Canceladas=${espCons.porStatus.CANCELADA}, Faltas=${espCons.porStatus.FALTOU}`,
      `API/Tela: Realizadas=${apiCons.data.porStatus?.REALIZADA}, Canceladas=${apiCons.data.porStatus?.CANCELADA}, Faltas=${apiCons.data.porStatus?.FALTOU}`,
      (apiCons.data.porStatus?.REALIZADA === espCons.porStatus.REALIZADA && apiCons.data.porStatus?.FALTOU === espCons.porStatus.FALTOU && apiCons.data.porStatus?.CANCELADA === espCons.porStatus.CANCELADA) ? "Passou" : "Falhou",
      (["REALIZADA","FALTOU","CANCELADA"].some(k => apiCons.data.porStatus?.[k] !== espCons.porStatus[k])) ? "DEF-005" : "-",
      [p07]
    );

    const taxaObtidaPct = (Number(apiCons.data.taxaFaltas || 0) * 100).toFixed(2);
    const taxaEspPct = espCons.taxaFaltas.toFixed(2);
    const p08 = await snap("SE02-08_Taxa_Faltas");
    const cancPct = Number(apiCons.data.taxaCancelamento) * 100;
    const uiPct = v => `${v.toFixed(1).replace(".", ",")}%`;
    const taxasOk = Math.abs(Number(taxaObtidaPct)-Number(taxaEspPct)) < 0.05 && Number.isFinite(cancPct) && Math.abs(cancPct-espCons.taxaCancelamento)<0.05;
    const taxasTelaOk = uiStatus["Taxa de faltas"] === uiPct(espCons.taxaFaltas) && uiStatus.Cancelamentos === uiPct(espCons.taxaCancelamento);
    registrar(
      "SE02-08",
      "Verificar cálculo da taxa de faltas (RN16: faltas / (realizadas + faltas))",
      `Faltas ${taxaEspPct}%; cancelamentos ${espCons.taxaCancelamento.toFixed(2)}%`,
      `API faltas ${taxaObtidaPct}%; cancelamentos ${cancPct.toFixed(2)}%; tela ${uiStatus["Taxa de faltas"]} / ${uiStatus.Cancelamentos}`,
      taxasOk && taxasTelaOk ? "Passou" : "Falhou",
      !taxasOk && apiCons.status===200 ? "DEF-006" : "-",
      [p08]
    );

    // SE02-09 e SE02-10: Relatório Financeiro
    await Promise.all([
      page.waitForResponse(r => r.url().includes("/api/relatorios/financeiro?")),
      page.click('button[role="tab"]:has-text("Financeiro")')
    ]);
    await page.waitForTimeout(500);
    const p09 = await snap("SE02-09_Relatorio_Financeiro");
    const apiFin = await apiGet(`/relatorios/financeiro?inicio=${iniStr}&fim=${fimStr}`);
    dbSnapshot.financeiro = { esperado: { receita: espCons.receita, atendimentos: espCons.atendimentos, ticketMedio: espCons.ticketMedio }, api: apiFin.data };
    const p10 = await snap("SE02-10_Faturamento");
    const uiFin = await indicadores();
    dbSnapshot.financeiro.tela = uiFin;
    const money = v => Number(v).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}).replace(/\s/g,"");
    const norm = v => String(v ?? "").replace(/\s/g,"");
    const uiFinOk = norm(uiFin.Receita)===money(espCons.receita) && uiFin.Atendimentos===String(espCons.atendimentos) && norm(uiFin["Ticket médio"])===money(espCons.ticketMedio);
    const finFalhou = apiFin.status !== 200 || Math.abs(Number(apiFin.data.receita) - espCons.receita) > 0.01 || apiFin.data.atendimentos !== espCons.atendimentos || Math.abs(Number(apiFin.data.ticketMedio) - espCons.ticketMedio) > 0.01 || !Number.isFinite(apiFin.data.ticketMedio);
    registrar(
      "SE02-09 / SE02-10",
      "Relatório financeiro e conferência de faturamento (RN17: apenas REALIZADA)",
      `Receita R$ ${espCons.receita.toFixed(2)}, ${espCons.atendimentos} atendimentos, ticket R$ ${espCons.ticketMedio.toFixed(2)}`,
      `API/Tela: Receita R$ ${Number(apiFin.data.receita || 0).toFixed(2)}, ${apiFin.data.atendimentos} atendimentos, ticket R$ ${Number(apiFin.data.ticketMedio || 0).toFixed(2)}`,
      finFalhou || !uiFinOk ? "Falhou" : "Passou",
      finFalhou && apiFin.status===200 ? "DEF-007" : "-",
      [p09, p10]
    );

    // SE02-11: Período sem consultas
    await page.fill("#r-ini", "2024-01-01");
    await page.fill("#r-fim", "2024-01-05");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/relatorios/financeiro?")),
      page.click('button:has-text("Aplicar")')
    ]);
    await page.waitForTimeout(400);
    const p11 = await snap("SE02-11_Periodo_Sem_Consultas");
    const apiVazio = await apiGet("/relatorios/financeiro?inicio=2024-01-01&fim=2024-01-05");
    registrar(
      "SE02-11",
      "Comportamento em período sem consultas (ticket médio sem NaN)",
      "Receita 0, atendimentos 0, ticketMedio 0",
      `Receita=${apiVazio.data.receita}, atendimentos=${apiVazio.data.atendimentos}, ticketMedio=${apiVazio.data.ticketMedio}`,
      (apiVazio.status === 200 && apiVazio.data.ticketMedio === 0 && apiVazio.data.receita === 0 && apiVazio.data.atendimentos === 0) ? "Passou" : "Falhou",
      "-",
      [p11]
    );

    // SE02-12 e SE02-19: Data inicial posterior à data final
    await page.fill("#r-ini", "2026-12-20");
    await page.fill("#r-fim", "2026-12-10");
    const [resInv] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/relatorios/financeiro?")),
      page.click('button:has-text("Aplicar")')
    ]);
    await page.waitForTimeout(400);
    const p12 = await snap("SE02-12_Data_Inicial_Posterior_Final");
    const msgInv = await page.locator(".aviso, [role='alert']").first().textContent({timeout: 3000}).catch(() => "");
    registrar(
      "SE02-12 / SE02-19",
      "Datas iniciais posteriores às finais e comportamento da interface diante de erros",
      "Recusa HTTP 400 com mensagem clara em português na tela",
      `HTTP ${resInv.status()} | Mensagem na tela: "${(msgInv || "").trim()}"`,
      resInv.status() === 400 && (msgInv || "").includes("data final") ? "Passou" : "Falhou",
      "-",
      [p12]
    );

    // SE02-13: Período superior a 1 ano (366 dias em ano não bissexto)
    await page.fill("#r-ini", "2025-01-01");
    await page.fill("#r-fim", "2026-01-02");
    const [res366] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/relatorios/financeiro?")),
      page.click('button:has-text("Aplicar")')
    ]);
    await page.waitForTimeout(400);
    const p13 = await snap("SE02-13_Periodo_Superior_1_Ano");
    registrar(
      "SE02-13",
      "Período superior a 1 ano (366 dias: 01/01/2025 a 02/01/2026)",
      "Recusa HTTP 400 (máximo 365 dias)",
      `HTTP ${res366.status()}`,
      res366.status() === 400 ? "Passou" : res366.status() === 200 ? "Falhou" : "Inconclusivo",
      res366.status() === 200 ? "DEF-008" : "-",
      [p13]
    );

    // SE02-14, SE02-15, SE02-16, SE02-18: Exportar PDFs reais + comparar com tela + verificar fuso UTC/Brasília
    await page.fill("#r-ini", iniStr);
    await page.fill("#r-fim", fimStr);
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/relatorios/financeiro?")),
      page.click('button:has-text("Aplicar")')
    ]);
    await page.waitForTimeout(400);

    const [dlFin] = await Promise.all([
      page.waitForEvent("download"),
      page.click('button:has-text("Exportar PDF")')
    ]);
    const pdfFinPath = path.join(PDF_DIR, "SE02_relatorio_financeiro.pdf");
    await dlFin.saveAs(pdfFinPath);
    const pdfFinParsed = await pdfParse(await fs.readFile(pdfFinPath));

    await Promise.all([
      page.waitForResponse(r => r.url().includes("/api/relatorios/consultas?")),
      page.click('button[role="tab"]:has-text("Consultas")')
    ]);
    await page.waitForTimeout(400);
    const [dlCons] = await Promise.all([
      page.waitForEvent("download"),
      page.click('button:has-text("Exportar PDF")')
    ]);
    const pdfConsPath = path.join(PDF_DIR, "SE02_relatorio_consultas.pdf");
    await dlCons.saveAs(pdfConsPath);
    const pdfConsParsed = await pdfParse(await fs.readFile(pdfConsPath));
    const p14 = await snap("SE02-14_Exportacao_PDF");

    await fs.writeFile(path.join(EV_DIR, "SE02_pdfs_texto.txt"),
      `=== PDF CONSULTAS ===\n${pdfConsParsed.text}\n\n=== PDF FINANCEIRO ===\n${pdfFinParsed.text}`, "utf8");

    const normalizar = v => String(v).replace(/\s+/g, " ").trim();
    const txtFin = normalizar(pdfFinParsed.text);
    const txtCons = normalizar(pdfConsParsed.text);
    const uiFinanceiroValores = [uiFin.Receita, uiFin.Atendimentos, uiFin["Ticket médio"]];
    const pdfFinOk = uiFinanceiroValores.every(v => v != null && txtFin.includes(normalizar(v)));
    registrar("SE02-14", "Exportação dos PDFs originais", "Dois PDFs baixados e extraíveis", `${pdfConsParsed.numpages} páginas de consultas; ${pdfFinParsed.numpages} financeiras`, pdfConsParsed.numpages>0 && pdfFinParsed.numpages>0 ? "Passou":"Falhou", "-", [p14,"pdfs/SE02_relatorio_consultas.pdf","pdfs/SE02_relatorio_financeiro.pdf"]);
    registrar("SE02-15", "Comparação PDF financeiro com tela (verificação textual parcial)", "Receita, atendimentos e ticket da tela presentes no PDF", `Valores da tela ${uiFinanceiroValores.join(" / ")}: encontrados no texto = ${pdfFinOk}. Conferir associação aos rótulos e totais de consultas manualmente.`, pdfFinOk ? "Inconclusivo (revisão visual)" : "Falhou", "-", [p14,"SE02_pdfs_texto.txt"]);
    const fmt = d => new Date(d).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})+" "+new Date(d).toLocaleTimeString("pt-BR",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit"});
    const rows = apiCons.data.consultas || [];
    const faltantes = rows.filter(c => !txtCons.includes(fmt(c.inicio)));
    dbSnapshot.datasPDF = {amostra: rows.slice(0,10).map(c => ({id:c._id,esperado:fmt(c.inicio)})), faltantes: faltantes.length, total:rows.length};
    registrar("SE02-16", "Data e hora no PDF de consultas (RN19)", "Datas de todas as consultas retornadas pela API em dd/mm/aaaa hh:mm Brasília", `${faltantes.length} de ${rows.length} datas esperadas não localizadas no texto do PDF`, !rows.length ? "Inconclusivo" : faltantes.length ? "Falhou":"Passou", rows.length && faltantes.length ? "DEF-011":"-", [p14,"SE02_pdfs_texto.txt"]);
    registrar("SE02-18", "Legibilidade visual dos PDFs", "Inspeção visual de cabeçalhos, tabelas, paginação e conteúdo", "Extração de texto realizada; inspeção visual ainda não executada", "Inconclusivo (revisão manual)", "-", ["SE02_pdfs_texto.txt"]);
    const soma = a => Array.isArray(a) ? a.reduce((t,x)=>t+Number(x.receita),0) : NaN;
    const porMed = soma(apiFin.data.porMedico), porConv = soma(apiFin.data.porConvenio);
    registrar("CT-104", "Conferência das quebras financeiras (API)", "Somas por médico e convênio iguais à receita retornada; verificação visual/PDF complementar", `Médico ${porMed}; convênio ${porConv}; receita API ${apiFin.data.receita}; receita esperada ${espCons.receita}`, [porMed,porConv].every(n=>Number.isFinite(n)&&Math.abs(n-apiFin.data.receita)<0.01) ? "Inconclusivo (revisão tela/PDF)" : "Falhou", "-", [p09,"mongodb_conferencia.json"]);

    // CT-093: Navegação por teclado (Tab na tela de Relatórios)
    await page.focus("#r-ini");
    await page.keyboard.press("Tab");
    const foco1 = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
    await page.keyboard.press("Tab");
    const foco2 = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
    const p093 = await snap("CT093_Navegacao_Teclado");
    registrar(
      "CT-093",
      "Navegação por teclado em Relatórios (complementar)",
      "Foco sequencial lógico entre campos de filtro e botões",
      `Tab #1 -> ${foco1}; Tab #2 -> ${foco2}. Revisão humana integral nos fluxos de agendamento, notificações e assistente obrigatória.`,
      "Bloqueado (revisão manual complementar)",
      "-",
      [p093]
    );

    // SE02-20: Registro de encerramento e observações exploratórias adicionais
    const p20 = await snap("SE02-20_Resumo_Final_Tela");
    registrar(
      "SE02-20",
      "Investigação adicional automatizada (limites da automação vs exploração humana)",
      "Registrar necessidade de exploração humana complementar até completar 60 min",
      "Verificações automáticas concluídas. Exploração livre de PDFs em leitor visual e cenários ad-hoc permanecem com o testador.",
      "Inconclusivo (exploração humana pendente)",
      "-",
      [p20]
    );
  } catch (err) {
    erroFatal = String(err?.stack || err);
    console.error(erroFatal);
    const ev = await snap("INTERROMPIDO").catch(() => null);
    registrar("EXECUCAO-INTERROMPIDA", "Falha técnica", "Executar todos os cenários", erroFatal.split("\n")[0], "Inconclusivo", "-", ev ? [ev] : []);
  } finally {
    await browser.close().catch(() => {});
    await client.close().catch(() => {});
  }

  const fimExec = new Date();
  const duracaoSeg = Math.round((fimExec - inicioExec) / 1000);

  const resumo = {
    sessao: "SE-02 (Automação de Apoio + Verificações Complementares)",
    avisoMetodologico: "A execução automatizada levou menos de 1 hora e NÃO substitui integralmente a sessão exploratória humana de 60 minutos.",
    inicioBrasilia: fmtBr(inicioExec),
    fimBrasilia: fmtBr(fimExec),
    duracaoSegundos: duracaoSeg,
    bancoIsolado: MONGO_DB,
    erroFatal,
    resultados
  };

  await fs.writeFile(path.join(OUT_DIR, "resultados-se02.json"), JSON.stringify(resumo, null, 2), "utf8");
  await fs.writeFile(path.join(EV_DIR, "http_logs.json"), JSON.stringify(httpLogs, null, 2), "utf8");
  await fs.writeFile(path.join(EV_DIR, "mongodb_conferencia.json"), JSON.stringify(dbSnapshot, null, 2), "utf8");

  const csvLines = [
    "ID;Titulo;Horario_Brasilia;Status;Defeito;Esperado;Obtido;Evidencias",
    ...resultados.map((r) => [
      r.id, r.titulo, r.horario, r.status, r.defeito,
      r.esperado.replace(/;/g, ","), r.obtido.replace(/;/g, ","), r.evidencias.join(" | ")
    ].map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";"))
  ];
  await fs.writeFile(path.join(OUT_DIR, "resultados-se02.csv"), "\uFEFF" + csvLines.join("\n"), "utf8");
  console.log(`SE-02 encerrada em ${duracaoSeg}s. Saida em: ${OUT_DIR}`);
  if (erroFatal) process.exitCode = 1;
}

main().catch((err) => {
  console.error("Erro fatal na execucao SE-02:", err);
  process.exit(1);
});
