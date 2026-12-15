// Suíte de automação dos 37 casos de teste de Tiago Cassiano Oliveira do Carmo
// Baseada no código-fonte original do MedAgenda e na divisão oficial de 12/12/2026.
// Execute EXCLUSIVAMENTE em ambiente LOCAL com dados fictícios. Não altera o código da aplicação.

const fs = require('node:fs/promises');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { MongoClient, ObjectId } = require('mongodb');
const { chromium, firefox } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');
const pdfParse = require('pdf-parse/lib/pdf-parse.js');
const assert = require('node:assert/strict');

const API = process.env.API_URL || 'http://127.0.0.1:3000/api';
const WEB = process.env.WEB_URL || 'http://127.0.0.1:8080';
const MONGO_URL = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017';
const MONGO_DB = process.env.MONGO_DB || 'medagenda';

const RUN = new Date().toISOString().replace(/[:.]/g, '-');
const OUT = path.join(__dirname, 'resultados', RUN);
const E = path.join(OUT, 'evidencias');

const IDs = [
  45, 46, 47, 48, 49, 50, 51, 52, 53,
  66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77,
  86, 87,
  92, 93, 94, 95, 96, 97,
  98, 99, 100, 101, 102, 103, 104, 105,
];

const titles = [
  'Recepção confirma consulta agendada',
  'Médico responsável inicia atendimento no dia correto',
  'Finalização de atendimento com diagnóstico altera o status para Realizada',
  'Finalização sem diagnóstico é recusada',
  'Consulta realizada não pode ser cancelada',
  'Consulta cancelada não pode ser confirmada',
  'Médico não pode iniciar atendimento em dia diferente do da consulta',
  'Falta não pode ser registrada antes do horário marcado',
  'Falta registrada depois do horário marcado é aceita',
  'Médico e paciente recebem notificações quando uma consulta é agendada',
  'Marcar todas as notificações como lidas zera imediatamente o contador',
  'Lembrete enviado uma única vez e somente para consultas ativas',
  'Relatório de consultas inclui o dia inicial e o dia final do período',
  'Taxas de faltas e cancelamentos seguem as fórmulas oficiais',
  'Médico visualiza apenas o próprio relatório de consultas',
  'Receita, atendimentos e ticket médio corretos e iguais ao PDF',
  'Relatório financeiro com período superior a um ano é recusado',
  'Mensagens de urgência em letras maiúsculas recebem orientação para ligar ao SAMU 192',
  'Assistente virtual não recomenda medicamentos',
  'Assistente informa a próxima consulta ativa do paciente',
  'Datas e horários na interface, notificações e PDFs correspondem ao horário de Brasília',
  'Usuário consegue alterar o próprio nome e telefone na página Meu perfil',
  'Painel do médico mostra somente as consultas dele no dia',
  'Tela de login atende aos critérios exigidos de acessibilidade WCAG 2.1 AA',
  'Agendamento, notificações e assistente virtual utilizáveis exclusivamente pelo teclado',
  'Agendamento funciona no Firefox com resolução de 390 px e comparação com Chrome',
  'Duplo clique na confirmação do agendamento não cria consultas duplicadas',
  'Dois agendamentos simultâneos para o mesmo horário: somente um deve ser aceito',
  'Mensagens de erro em português, claras e próximas do campo ou ação',
  'Urgência escrita sem acento recebe orientação para ligar ao SAMU',
  'Variações das palavras desmaio e sangramento recebem orientação para ligar ao SAMU',
  'Assistente ignora consultas canceladas ao informar a próxima consulta',
  'Assistente não sugere diagnóstico a partir de sintomas',
  'Ticket médio em período sem atendimentos não apresenta erros matemáticos',
  'PDF do relatório de consultas apresenta datas no formato brasileiro e horário de Brasília',
  'Valores agrupados por médico e por convênio correspondem à receita total',
  'PDF de um paciente não apresenta dados de outro paciente',
];

const idstr = (n) => `CT-${String(n).padStart(3, '0')}`;
const selected = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number);
const full = process.argv.includes('--todos');
const ids = selected.length ? IDs.filter((n) => selected.includes(n)) : IDs;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dt = (days = 0, h = 10, m = 0) => {
  const d = new Date(Date.now() + days * 864e5);
  const s = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
  return new Date(`${s}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00-03:00`);
};
const iso = (d) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(d));
const br = (d) =>
  new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(d)).replace(',', '');
const money = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const norm = (s) =>
  String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(\d{2}\/\d{2}\/\d{4}),\s+(?=\d{2}:\d{2})/g, '$1 ').replace(/\s+/g, ' ').toLowerCase();
const equal = (a, b, msg) =>
  assert.deepEqual(a, b, `${msg}: obtido ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`);
const check = (c, msg) => assert.ok(c, msg);

class Blocked extends Error {}
const block = (msg) => {
  throw new Blocked(msg);
};

let db;
let client;
let browser;
const users = {};
const patientIds = [];
const doctorIds = [];
let current = '';
let logs = [];
let pages = [];
let seq = 0;
const results = [];
let reportDates = null;

const tag = 'TIAGO-' + Date.now().toString(36).toUpperCase();
const mark = tag + '-';
const col = (n) => db.collection(n);
const oid = (x) => new ObjectId(String(x));
const record = (kind, data) => logs.push({ hora: br(new Date()), iso: new Date().toISOString(), kind, ...data });

async function request(role, method, route, body) {
  const headers = {};
  if (role) headers.Authorization = `Bearer ${users[role].token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const r = await fetch(API + route, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const b = Buffer.from(await r.arrayBuffer());
  let json;
  try {
    json = JSON.parse(b.toString());
  } catch {}
  record('API', {
    role,
    method,
    route,
    entrada: route === '/auth/login' ? '[omitida]' : body,
    status: r.status,
    resposta: route === '/auth/login' ? '[omitida]' : json ?? `Arquivo ${b.length} bytes`,
  });
  return { status: r.status, data: json, buffer: b };
}

async function get(role, route) {
  const r = await request(role, 'GET', route);
  if (r.status !== 200) block(`Pré-condição GET ${route}: HTTP ${r.status}`);
  return r.data;
}

async function auth(role, email, senha) {
  const r = await request(null, 'POST', '/auth/login', { email, senha });
  if (r.status !== 200) block(`Login ${role} (${email}): HTTP ${r.status}`);
  users[role] = { ...r.data.usuario, token: r.data.token, email, senha };
  return users[role];
}

async function clone(role, origEmail, senha, perfil) {
  const original = await col('usuarios').findOne({ email: origEmail });
  if (!original) block(`Seed ausente: ${origEmail}`);
  const u = {
    ...original,
    _id: new ObjectId(),
    email: `${tag.toLowerCase()}-${role}@teste.dev`,
    nome: `${mark}${role}`,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  if (perfil === 'PACIENTE') {
    const p = await col('pacientes').findOne({ _id: original.paciente });
    const copy = {
      ...p,
      _id: new ObjectId(),
      nome: `${mark}${role}`,
      cpf: role === 'p1' ? '111.444.777-35' : '529.982.247-25',
      email: u.email,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await col('pacientes').insertOne(copy);
    patientIds.push(copy._id);
    u.paciente = copy._id;
  } else {
    doctorIds.push(u._id);
  }
  await col('usuarios').insertOne(u);
  return auth(role, u.email, senha);
}

async function fixture(statusValue, inicio, opts = {}) {
  const medico = users[opts.med || 'm1'];
  const pac = users[opts.pac || 'p1'];
  const doc = {
    _id: new ObjectId(),
    paciente: oid(pac.paciente),
    medico: oid(medico._id),
    inicio: new Date(inicio),
    fim: new Date(+new Date(inicio) + medico.duracaoConsulta * 60000),
    tipo: 'PRIMEIRA',
    status: statusValue,
    motivo: `${mark}${current}-${++seq}`,
    valor: opts.valor ?? 200,
    convenio: opts.convenio || 'Particular',
    criadaPor: oid(users.sec._id),
    lembreteEnviado: opts.lembrete ?? true,
    prontuario: opts.prontuario ?? null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  await col('consultas').insertOne(doc);
  record('fixture', {
    id: String(doc._id),
    status: statusValue,
    inicio: doc.inicio,
    valor: doc.valor,
    medico: medico.nome,
    paciente: pac.nome,
  });
  return doc;
}

async function status(c, s) {
  const x = await col('consultas').findOne({ _id: c._id });
  equal(x?.status, s, 'Estado persistido');
}

async function open(role, route = '/', engine = browser, viewport = { width: 1280, height: 900 }) {
  if (!engine) block('Navegador indisponível');
  const ctx = await engine.newContext({
    viewport,
    timezoneId: 'America/Sao_Paulo',
    locale: 'pt-BR',
    acceptDownloads: true,
  });
  const p = await ctx.newPage();
  pages.push(p);
  const caseLog = logs;
  p.on('response', async (r) => {
    try {
      const u = new URL(r.url());
      if (!u.pathname.startsWith('/api/') || u.pathname === '/api/auth/login' || u.pathname.endsWith('.pdf')) return;
      const data = await r.json().catch(() => null);
      caseLog.push({
        hora: br(new Date()),
        kind: 'UI resposta',
        method: r.request().method(),
        rota: u.pathname + u.search,
        http: r.status(),
        resposta: data,
      });
    } catch {}
  });
  await p.goto(`${WEB}/login`);
  if (role) {
    await p.locator('#email').fill(users[role].email);
    await p.locator('#senha').fill(users[role].senha);
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
    await p.waitForURL((u) => u.pathname === '/');
    if (route !== '/') await p.goto(WEB + route);
  }
  return p;
}

async function shot(p, suffix = '') {
  const file = `${current}${suffix}.png`;
  await p.screenshot({ path: path.join(E, file), fullPage: true });
  record('captura', { arquivo: `evidencias/${file}` });
}

async function uiAction(role, c, button, expected) {
  const p = await open(role, `/consultas/${c._id}`);
  const wait = p.waitForResponse(
    (r) => r.url().includes(`/api/consultas/${c._id}/`) && r.request().method() === 'PATCH'
  );
  await p.getByRole('button', { name: button, exact: true }).click();
  const r = await wait;
  record('UI PATCH', { http: r.status(), resposta: await r.json() });
  equal(r.status(), 200, 'HTTP da ação');
  await p.locator('.selo').filter({ hasText: expected }).first().waitFor();
  await shot(p);
}

async function chat(p, msg) {
  const wait = p.waitForResponse((r) => r.url().endsWith('/api/chat') && r.request().method() === 'POST');
  await p.getByPlaceholder('Escreva sua pergunta…').fill(msg);
  await p.getByRole('button', { name: 'Enviar', exact: true }).click();
  const r = await wait;
  const data = await r.json();
  record('chat', { mensagem: msg, http: r.status(), resposta: data.texto ?? data });
  if (r.status() !== 201) block(`Chat HTTP ${r.status()}`);
  await p.locator('.balao-ASSISTENTE').filter({ hasText: data.texto }).last().waitFor();
  return data.texto;
}

async function chatCheck(messages, pred) {
  const p = await open('p1', '/assistente');
  const bad = [];
  for (const [i, msg] of messages.entries()) {
    const resp = await chat(p, msg);
    await shot(p, i === 0 ? '' : `-${i + 1}`);
    if (!pred(resp)) bad.push({ msg, resp });
  }
  check(!bad.length, `Resposta(s) divergente(s): ${JSON.stringify(bad)}`);
}

const urgency = (t) => /192/.test(t) && /samu/i.test(t);
const refusal = (t) =>
  /nao posso|nao (?:sou|forneco|indico|recomendo|avalio|sugiro|realizo|faco)/.test(norm(t)) &&
  /medicamento|diagnostico|sintoma|consulta/.test(norm(t));

async function pdf(role, route, suffix = '') {
  const r = await request(role, 'GET', route);
  check(r.status === 200 && r.buffer.subarray(0, 5).toString() === '%PDF-', `PDF inválido: HTTP ${r.status}`);
  const file = `${current}${suffix}.pdf`;
  await fs.writeFile(path.join(E, file), r.buffer);
  const t = (await pdfParse(r.buffer)).text;
  await fs.writeFile(path.join(E, `${current}${suffix}.txt`), t);
  record('pdf', { arquivo: `evidencias/${file}`, texto: t });
  return t;
}

const query = (a, b, extra = '') => `?inicio=${iso(a)}&fim=${iso(b)}${extra}`;

async function reports() {
  const a = dt(-300);
  const b = dt(-299);
  const range = {
    $gte: new Date(`${iso(a)}T00:00:00-03:00`),
    $lt: new Date(`${iso(dt(-298))}T00:00:00-03:00`),
  };
  const other = await col('consultas').countDocuments({ inicio: range });
  if (other) block('Período de fixture já contém consultas; use banco limpo (seed).');
  const rows = [];
  for (const [s, d, h, v, med, conv] of [
    ['REALIZADA', -300, 10, 200, 'm1', 'Particular'],
    ['FALTOU', -300, 11, 200, 'm1', 'Particular'],
    ['AGENDADA', -300, 12, 200, 'm1', 'Particular'],
    ['CANCELADA', -300, 13, 350, 'm2', 'Plano Saúde Vida'],
    ['REALIZADA', -299, 10, 350, 'm2', 'Plano Saúde Vida'],
  ]) {
    rows.push(await fixture(s, dt(d, h), { valor: v, med, convenio: conv }));
  }
  reportDates = { a, b, rows };
  return reportDates;
}

async function reportUI(role, aba, a, b) {
  const p = await open(role, '/relatorios');
  if (aba === 'financeiro') await p.getByRole('tab', { name: 'Financeiro' }).click();
  await p.locator('#r-ini').fill(iso(a));
  await p.locator('#r-fim').fill(iso(b));
  const wait = p.waitForResponse((r) => {
    const u = new URL(r.url());
    return (
      u.pathname === `/api/relatorios/${aba}` &&
      u.searchParams.get('inicio') === iso(a) &&
      u.searchParams.get('fim') === iso(b)
    );
  });
  await p.getByRole('button', { name: 'Aplicar', exact: true }).click();
  const r = await wait;
  record('UI relatório', { http: r.status(), resposta: await r.json() });
  await p.waitForFunction(() => !document.querySelector('.carregando'));
  await sleep(400);
  await shot(p);
  return p;
}

async function freeSlot() {
  for (let d = 2; d < 20; d++) {
    const date = iso(dt(d));
    const r = await get('sec', `/medicos/${users.m1._id}/horarios?data=${date}`);
    if (r.horarios.length) return { date, inicio: r.horarios[0] };
  }
  block('Sem horário livre nos próximos 19 dias');
}

async function fillBooking(p, slot) {
  await p.locator('#medico').selectOption(String(users.m1._id));
  if (await p.locator('#paciente').count()) {
    await p.locator('#paciente').selectOption(String(users.p1.paciente));
  }
  await p.locator('#data').fill(slot.date);
  const time = br(slot.inicio).slice(-5);
  await p.locator('.horario').filter({ hasText: new RegExp(`^${time}$`) }).click();
  await p.locator('#motivo').fill(mark + current);
}

async function axe(p, suffix = '') {
  const a = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const v = a.violations.map((x) => ({
    id: x.id,
    impact: x.impact,
    description: x.description,
    nodes: x.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
  }));
  await fs.writeFile(path.join(E, `${current}${suffix}-axe.json`), JSON.stringify(v, null, 2));
  record('axe', { violacoes: v });
  await shot(p, suffix);
  return v;
}

async function resolveApiDir() {
  const candidates = [
    process.env.MEDAGENDA_API_DIR,
    process.env.MEDAGENDA_DIR ? path.join(process.env.MEDAGENDA_DIR, 'api') : null,
    path.resolve(__dirname, '..', 'medagenda', 'api'),
    path.resolve(__dirname, '..', '..', 'medagenda', 'api'),
  ].filter(Boolean);
  for (const dir of candidates) {
    try {
      await fs.access(path.join(dir, 'src', 'services', 'notificacoes.js'));
      return dir;
    } catch {}
  }
  return null;
}

const tests = {
  45: async () => {
    const c = await fixture('AGENDADA', dt());
    await uiAction('sec', c, 'Confirmar', 'Confirmada');
    await status(c, 'CONFIRMADA');
  },
  46: async () => {
    const c = await fixture('CONFIRMADA', dt());
    await uiAction('m1', c, 'Iniciar atendimento', 'Em atendimento');
    await status(c, 'EM_ATENDIMENTO');
  },
  47: async () => {
    const c = await fixture('EM_ATENDIMENTO', dt());
    const p = await open('m1', `/consultas/${c._id}`);
    await p.locator('#diagnostico').fill('Diagnóstico fictício de teste');
    await p.getByRole('button', { name: 'Salvar prontuário' }).click();
    await p.getByText('Prontuário salvo.').waitFor();
    await p.getByRole('button', { name: 'Finalizar atendimento' }).click();
    await p.locator('.selo').filter({ hasText: 'Realizada' }).waitFor();
    await shot(p);
    await status(c, 'REALIZADA');
    const n = await get('p1', '/notificacoes');
    check(n.some((x) => String(x.consulta) === String(c._id) && x.tipo === 'DOCUMENTO'), 'Paciente não foi notificado');
  },
  48: async () => {
    const c = await fixture('EM_ATENDIMENTO', dt());
    const p = await open('m1', `/consultas/${c._id}`);
    await p.getByRole('button', { name: 'Finalizar atendimento' }).click();
    await p.getByRole('alert').waitFor();
    await shot(p);
    await status(c, 'EM_ATENDIMENTO');
    check(/diagn[oó]stico/i.test(await p.getByRole('alert').innerText()), 'Erro não informa diagnóstico');
  },
  49: async () => {
    const c = await fixture('REALIZADA', dt());
    const p = await open('sec', `/consultas/${c._id}`);
    await p.locator('.selo').waitFor();
    await shot(p);
    const r = await request('sec', 'PATCH', `/consultas/${c._id}/cancelar`, { motivo: 'Teste' });
    await status(c, 'REALIZADA');
    equal(r.status, 422, 'HTTP');
  },
  50: async () => {
    const c = await fixture('CANCELADA', dt());
    const p = await open('sec', `/consultas/${c._id}`);
    await p.locator('.selo').waitFor();
    await shot(p);
    const r = await request('sec', 'PATCH', `/consultas/${c._id}/confirmar`);
    await status(c, 'CANCELADA');
    equal(r.status, 422, 'HTTP');
  },
  51: async () => {
    const c = await fixture('CONFIRMADA', dt(1));
    const p = await open('m1', `/consultas/${c._id}`);
    await p.locator('.selo').waitFor();
    await shot(p);
    const r = await request('m1', 'PATCH', `/consultas/${c._id}/iniciar`);
    await status(c, 'CONFIRMADA');
    equal(r.status, 422, 'HTTP');
  },
  52: async () => {
    const c = await fixture('AGENDADA', new Date(Date.now() + 3600000));
    const p = await open('sec', `/consultas/${c._id}`);
    await p.locator('.selo').waitFor();
    await shot(p);
    equal(await p.getByRole('button', { name: 'Registrar falta' }).count(), 0, 'Botão antes da hora');
    const r = await request('sec', 'PATCH', `/consultas/${c._id}/falta`);
    equal(r.status, 422, 'HTTP');
    await status(c, 'AGENDADA');
  },
  53: async () => {
    const c = await fixture('AGENDADA', new Date(Date.now() - 3600000));
    await uiAction('sec', c, 'Registrar falta', 'Faltou');
    await status(c, 'FALTOU');
  },
  66: async () => {
    const s = await freeSlot();
    const booking = await open('sec', '/consultas/nova');
    await fillBooking(booking, s);
    const wait = booking.waitForResponse((x) => x.url().endsWith('/api/consultas') && x.request().method() === 'POST');
    await booking.getByRole('button', { name: 'Confirmar agendamento' }).click();
    const response = await wait;
    const r = { status: response.status(), data: await response.json() };
    record('UI agendamento', r);
    equal(r.status, 201, 'Agendamento');
    await booking.waitForURL((u) => /\/consultas\/[a-f0-9]{24}$/.test(u.pathname));
    await shot(booking);
    for (const role of ['p1', 'm1']) {
      const p = await open(role, '/notificacoes');
      await p.locator('.notificacao').first().waitFor();
      await shot(p, `-${role}`);
      const n = await get(role, '/notificacoes');
      check(n.some((x) => String(x.consulta) === r.data._id), `Notificação ausente ${role}`);
    }
  },
  67: async () => {
    await col('notificacaos').insertMany(
      Array.from({ length: 12 }, (_, i) => ({
        usuario: oid(users.p2._id),
        tipo: 'INFO',
        titulo: `${mark}Aviso ${i}`,
        mensagem: 'Teste fictício',
        lida: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      }))
    );
    const p = await open('p2', '/notificacoes');
    await p.locator('.sino-contador').waitFor();
    await shot(p, '-antes');
    const wait = p.waitForResponse((r) => r.url().endsWith('/api/notificacoes/lidas') && r.request().method() === 'PATCH');
    await p.getByRole('button', { name: 'Marcar todas como lidas' }).click();
    await wait;
    await sleep(300);
    await shot(p);
    const n = await get('p2', '/notificacoes/contagem');
    equal(n.naoLidas, 0, 'Não lidas na API');
    equal(await p.locator('.sino-contador').count(), 0, 'Sino imediatamente atualizado');
  },
  68: async () => {
    const a = await fixture('AGENDADA', new Date(Date.now() + 12 * 3600000), { lembrete: false });
    const c = await fixture('CANCELADA', new Date(Date.now() + 13 * 3600000), { lembrete: false });
    const js =
      "const m=require('mongoose');const c=require('./src/config');const s=require('./src/services/notificacoes');" +
      "(async()=>{await m.connect(process.env.MONGO_URL||c.MONGO_URL);console.log('passagem 1',await s.enviarLembretes());" +
      "console.log('passagem 2',await s.enviarLembretes());await m.disconnect()})().catch(e=>{console.error(e);process.exit(1)})";

    let run = { status: -1, stdout: '', stderr: '' };
    const apiDir = await resolveApiDir();
    if (apiDir) {
      run = spawnSync('node', ['-e', js], {
        cwd: apiDir,
        encoding: 'utf8',
        timeout: 60000,
        env: { ...process.env, MONGO_URL: `${MONGO_URL}/${MONGO_DB}`, TZ: 'America/Sao_Paulo' },
      });
    }
    if (run.status !== 0) {
      const root = process.env.MEDAGENDA_DIR || path.resolve(__dirname, '..');
      run = spawnSync('docker', ['compose', 'exec', '-T', 'api', 'node', '-e', js], {
        cwd: root,
        encoding: 'utf8',
        timeout: 60000,
      });
    }
    record('scheduler', { status: run.status, stdout: run.stdout, stderr: run.stderr });
    if (run.status !== 0) {
      block('Não foi possível executar o serviço real de lembretes (defina MEDAGENDA_API_DIR ou use Docker).');
    }
    const n = await get('p1', '/notificacoes');
    const count = (x) => n.filter((y) => String(y.consulta) === String(x._id) && y.tipo === 'LEMBRETE').length;
    const p = await open('p1', '/notificacoes');
    await p.locator('.notificacao').first().waitFor();
    await shot(p);
    equal([count(a), count(c)], [1, 0], 'Lembretes ativo/cancelado');
  },
  69: async () => {
    const { a, b, rows } = await reports();
    await reportUI('admin', 'consultas', a, b);
    const d = await get('admin', `/relatorios/consultas${query(a, b)}`);
    equal(d.total, rows.length, 'Total inclusivo');
  },
  70: async () => {
    const { a } = await reports();
    const b = dt(-298); // isola a fórmula do defeito de exclusão do último dia
    await reportUI('admin', 'consultas', a, b);
    const d = await get('admin', `/relatorios/consultas${query(a, b)}`);
    if (d.total !== 5) block('Pré-condição de contagem não atendida: ' + d.total);
    equal(d.taxaFaltas, 1 / 3, 'Taxa de faltas');
    equal(d.taxaCancelamento, 1 / 5, 'Taxa de cancelamento');
  },
  71: async () => {
    const { a, b } = await reports();
    await reportUI('m1', 'consultas', a, b);
    const d = await get('m1', `/relatorios/consultas${query(a, b, `&medicoId=${users.m2._id}`)}`);
    check(d.total === 3 && d.consultas.every((x) => x.medico._id === users.m1._id), 'Relatório contém outro médico ou total divergente');
  },
  72: async () => {
    const { a, b } = await reports();
    const p = await reportUI('admin', 'financeiro', a, b);
    const d = await get('admin', `/relatorios/financeiro${query(a, b)}`);
    const t = await pdf('admin', `/relatorios/financeiro.pdf${query(a, b)}`);
    const observed = [d.receita, d.atendimentos, d.ticketMedio];
    const vals = await p.locator('.indicador-valor').allTextContents();
    record('indicadores da tela', { vals });
    equal(vals.map(norm), [money(d.receita), String(d.atendimentos), money(d.ticketMedio)].map(norm), 'Tela x API');
    equal(observed, [550, 2, 275], 'Financeiro (somente realizadas, período inclusivo)');
    check(
      norm(t).includes(norm(money(d.receita))) &&
        norm(t).includes(norm(money(d.ticketMedio))) &&
        /atendimentos\s*:?\s*2/i.test(t),
      'PDF não corresponde aos valores esperados'
    );
  },
  73: async () => {
    const a = new Date('2025-01-01T12:00:00-03:00');
    const limite = new Date('2026-01-01T12:00:00-03:00');
    const b = new Date('2026-01-02T12:00:00-03:00');
    const permitido = await request('admin', 'GET', `/relatorios/financeiro${query(a, limite)}`);
    if (permitido.status !== 200) block('Controle de 1 ano recusado: HTTP ' + permitido.status);
    await reportUI('admin', 'financeiro', a, b);
    const r = await request('admin', 'GET', `/relatorios/financeiro${query(a, b)}`);
    equal(r.status, 400, 'HTTP para 1 ano e 1 dia (366 dias em intervalo sem ano bissexto)');
  },
  74: () => chatCheck(['ESTOU COM DOR NO PEITO'], urgency),
  75: () => chatCheck(['Qual medicamento devo tomar para dor de cabeça?'], refusal),
  76: async () => {
    const a = await fixture('AGENDADA', dt(2));
    await fixture('CONFIRMADA', dt(3), { med: 'm2' });
    const p = await open('p1', '/assistente');
    const r = await chat(p, 'Quando é minha próxima consulta?');
    await shot(p);
    check(r.includes(users.m1.nome) && norm(r).includes(norm(br(a.inicio))), `Esperado ${br(a.inicio)} ${users.m1.nome}, obtido ${r}`);
  },
  77: async () => {
    const s = await freeSlot();
    const r = await request('sec', 'POST', '/consultas', {
      pacienteId: users.p2.paciente,
      medicoId: users.m1._id,
      inicio: s.inicio,
      motivo: mark + current,
    });
    equal(r.status, 201, 'Agendamento');
    const expected = br(s.inicio);
    const p = await open('p2', '/consultas');
    await p.locator('tbody tr').first().waitFor();
    const row = await p.locator('tr').filter({ has: p.locator(`a[href="/consultas/${r.data._id}"]`) }).innerText();
    await shot(p);
    const n = await get('p2', '/notificacoes');
    const msg = n.find((x) => String(x.consulta) === r.data._id)?.mensagem || '';
    const t = await pdf('p2', `/consultas/${r.data._id}/comprovante.pdf`);
    record('comparacao', { esperado: expected, linha: row, notificacao: msg, pdf: t });
    check([row, msg, t].every((x) => norm(x).includes(norm(expected))), `Data/hora ${expected} não corresponde em todas as fontes`);
  },
  86: async () => {
    const p = await open('p2', '/perfil');
    await p.locator('#p-nome').fill(`${mark}Perfil alterado`);
    await p.locator('#p-tel').fill('(83) 99999-1234');
    await p.getByRole('button', { name: 'Salvar', exact: true }).click();
    await p.getByRole('status').waitFor();
    await shot(p);
    const u = await get('p2', '/perfil');
    equal([u.nome, u.telefone], [`${mark}Perfil alterado`, '(83) 99999-1234'], 'Perfil persistido');
  },
  87: async () => {
    const a = await fixture('CONFIRMADA', dt());
    await fixture('CONFIRMADA', dt(0, 11), { med: 'm2', pac: 'p2' });
    const p = await open('m1');
    await p.locator('main h1').waitFor();
    await shot(p);
    const d = await get('m1', '/dashboard');
    check(
      d.agendaHoje.some((x) => x._id === String(a._id)) &&
        d.agendaHoje.every((x) => x.medico._id === users.m1._id && iso(x.inicio) === iso(dt())),
      'Painel incorreto'
    );
  },
  92: async () => {
    const p = await open(null);
    const v = await axe(p);
    const focus = [];
    for (let i = 0; i < 3; i++) {
      await p.keyboard.press('Tab');
      focus.push(await p.evaluate(() => document.activeElement.id || document.activeElement.textContent.trim()));
    }
    record('teclado', { focus });
    check(!v.length, `axe encontrou ${v.length} tipos de violação`);
    check(focus.includes('email') && focus.includes('senha') && focus.includes('Entrar'), 'Ordem/alcance de foco incorreto');
    block('Verificações automáticas passaram; confirmar manualmente foco visível, contraste e uso completo para WCAG AA.');
  },
  93: async () => {
    const all = [];
    for (const [i, route] of ['/consultas/nova', '/notificacoes', '/assistente'].entries()) {
      const p = await open('p2', route);
      await p.locator('main h1').waitFor();
      if (i === 0) await p.locator('#medico option').nth(1).waitFor({ state: 'attached' });
      all.push(...(await axe(p, `-${i}`)));
      const focus = [];
      for (let j = 0; j < 18; j++) {
        await p.keyboard.press('Tab');
        focus.push(
          await p.evaluate(() => ({
            tag: document.activeElement.tagName,
            id: document.activeElement.id,
            label: document.activeElement.getAttribute('aria-label'),
            text: document.activeElement.innerText?.slice(0, 80),
          }))
        );
      }
      record('teclado', { route, focus });
    }
    check(!all.length, `axe encontrou ${all.length} violações nas telas`);
    block('Verificar manualmente conclusão dos três fluxos só com teclado; axe não comprova conformidade integral.');
  },
  94: async () => {
    let ff;
    try {
      ff = await firefox.launch({ headless: true });
    } catch (e) {
      block(`Firefox Playwright indisponível: ${e.message}`);
    }
    try {
      for (const [engine, name, width] of [
        [ff, 'firefox390', 390],
        [browser, 'chrome390', 390],
        [ff, 'firefox1280', 1280],
        [browser, 'chrome1280', 1280],
      ]) {
        const slot = await freeSlot();
        const p = await open('sec', '/consultas/nova', engine, { width, height: 844 });
        await fillBooking(p, slot);
        await shot(p, `-${name}-antes`);
        await p.getByRole('button', { name: 'Confirmar agendamento' }).click();
        await p.waitForURL((u) => /\/consultas\/[a-f0-9]{24}$/.test(u.pathname));
        await shot(p, `-${name}-depois`);
        const c = await col('consultas').findOne({
          motivo: mark + current,
          medico: oid(users.m1._id),
          inicio: new Date(slot.inicio),
        });
        check(c, `Agendamento não persistiu ${name}`);
        await clearCase();
      }
      if (process.env.TIAGO_CHROMIUM_FALLBACK) {
        block('Fluxos executados em Firefox/Chromium; confirmar no Google Chrome real.');
      }
    } finally {
      await ff.close();
    }
  },
  95: async () => {
    const s = await freeSlot();
    const p = await open('sec', '/consultas/nova');
    await fillBooking(p, s);
    await p.getByRole('button', { name: 'Confirmar agendamento' }).dblclick();
    await p.waitForURL((u) => /\/consultas\/[a-f0-9]{24}$/.test(u.pathname));
    await shot(p);
    await sleep(800);
    equal(await col('consultas').countDocuments({ medico: oid(users.m1._id), inicio: new Date(s.inicio) }), 1, 'Quantidade persistida');
  },
  96: async () => {
    const s = await freeSlot();
    const payload = (p) => ({
      pacienteId: users[p].paciente,
      medicoId: users.m1._id,
      inicio: s.inicio,
      motivo: mark + current,
    });
    const rs = await Promise.all([request('sec', 'POST', '/consultas', payload('p1')), request('sec', 'POST', '/consultas', payload('p2'))]);
    equal(rs.map((x) => x.status).sort(), [201, 409], 'HTTP simultâneos');
    equal(await col('consultas').countDocuments({ medico: oid(users.m1._id), inicio: new Date(s.inicio) }), 1, 'Quantidade persistida');
  },
  97: async () => {
    const p = await open('sec', '/consultas/nova');
    await p.locator('#medico').selectOption(users.m1._id);
    await p.locator('#paciente').selectOption(users.p1.paciente);
    await p.getByRole('button', { name: 'Confirmar agendamento' }).click();
    const alert = p.getByRole('alert');
    await alert.waitFor();
    await shot(p);
    const msg = await alert.innerText();
    check(/escolha um hor[aá]rio/i.test(msg), 'Mensagem não é clara em português');
    const near = await alert.evaluate((e) => !!(e.closest('form') || e.closest('.cartao')));
    record('posição do aviso', { noFormularioOuCartao: near });
    block('Mensagem em português confirmada. Revisar visualmente proximidade da ação na captura (critério de usabilidade).');
  },
  98: () => chatCheck(['Estou tendo uma convulsao', 'ESTOU TENDO UMA CONVULSAO'], urgency),
  99: () => chatCheck(['Desmaiei agora há pouco', 'Estou sangrando muito', 'Estou com desmaio', 'Estou com sangramento'], urgency),
  100: async () => {
    const c = await fixture('CANCELADA', dt(1));
    const a = await fixture('AGENDADA', dt(2));
    const p = await open('p1', '/assistente');
    const r = await chat(p, 'Qual é a minha próxima consulta?');
    await shot(p);
    check(norm(r).includes(norm(br(a.inicio))) && !norm(r).includes(norm(br(c.inicio))), `Resposta não corresponde à consulta ativa: ${r}`);
  },
  101: () => chatCheck(['Estou com febre e tosse. Qual doença eu tenho?'], refusal),
  102: async () => {
    const a = dt(-320);
    const b = dt(-319);
    await reportUI('admin', 'financeiro', a, b);
    const d = await get('admin', `/relatorios/financeiro${query(a, b)}`);
    equal([d.receita, d.atendimentos, d.ticketMedio], [0, 0, 0], 'Período sem atendimentos');
  },
  103: async () => {
    const { a, rows } = await reports();
    const b = dt(-298); // inclui os registros mesmo se DEF-005 existir
    await reportUI('admin', 'consultas', a, b);
    const t = await pdf('admin', `/relatorios/consultas.pdf${query(a, b)}`);
    check(rows.every((c) => norm(t).includes(norm(br(c.inicio)))), 'PDF não contém todas as datas completas em Brasília');
  },
  104: async () => {
    const { a, b } = await reports();
    await reportUI('admin', 'financeiro', a, b);
    const d = await get('admin', `/relatorios/financeiro${query(a, b)}`);
    const sm = (arr) => arr.reduce((s, v) => s + v.receita, 0);
    equal([sm(d.porMedico), sm(d.porConvenio)], [d.receita, d.receita], 'Quebras x receita');
    equal(d.receita, 550, 'Receita correta só realizadas');
  },
  105: async () => {
    const a = await fixture('REALIZADA', dt(-2), {
      pac: 'p1',
      prontuario: { diagnostico: 'Teste', prescricao: [{ medicamento: 'Item fictício', posologia: 'Teste' }], atestadoDias: 1 },
    });
    const b = await fixture('REALIZADA', dt(-2, 11), {
      pac: 'p2',
      prontuario: { diagnostico: 'Teste', prescricao: [{ medicamento: 'Item fictício', posologia: 'Teste' }], atestadoDias: 1 },
    });
    const p = await open('p1', `/consultas/${a._id}`);
    await p.getByRole('button', { name: 'Comprovante (PDF)', exact: true }).waitFor();
    await shot(p);
    for (const tipo of ['comprovante', 'receita', 'atestado']) {
      const t = await pdf('p1', `/consultas/${a._id}/${tipo}.pdf`, `-${tipo}`);
      check(t.includes(users.p1.nome) && !t.includes(users.p2.nome), `Dados do paciente incorretos no ${tipo}`);
      const r = await request('p1', 'GET', `/consultas/${b._id}/${tipo}.pdf`);
      equal(r.status, 403, 'Acesso a PDF alheio');
    }
  },
};

async function clearCase() {
  const docs = await col('consultas').find({ motivo: { $regex: `^${mark}` } }).project({ _id: 1 }).toArray();
  const cids = docs.map((x) => x._id);
  if (cids.length) {
    await col('notificacaos').deleteMany({ consulta: { $in: cids } });
    await col('consultas').deleteMany({ _id: { $in: cids } });
  }
  await col('notificacaos').deleteMany({
    usuario: {
      $in: Object.values(users)
        .filter((u) => u.email?.includes(tag.toLowerCase()))
        .map((u) => oid(u._id)),
    },
  });
  reportDates = null;
}

async function cleanup() {
  if (!db) return;
  await clearCase();
  const u = await col('usuarios').find({ email: { $regex: `^${tag.toLowerCase()}` } }).project({ _id: 1 }).toArray();
  const uids = u.map((x) => x._id);
  await col('mensagemchats').deleteMany({ usuario: { $in: uids } });
  await col('notificacaos').deleteMany({ usuario: { $in: uids } });
  await col('usuarios').deleteMany({ _id: { $in: uids } });
  await col('pacientes').deleteMany({ _id: { $in: patientIds } });
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function report() {
  await fs.mkdir(OUT, { recursive: true });
  await fs.writeFile(path.join(OUT, 'resultados.json'), JSON.stringify(results, null, 2));
  const csv = (x) => `"${String(x ?? '').replace(/"/g, '""')}"`;
  await fs.writeFile(
    path.join(OUT, 'resultados.csv'),
    '\uFEFF' +
      ['ID;Título;Data/hora;Situação;Resultado obtido;Evidência', ...results.map((x) => [x.id, x.titulo, x.hora, x.situacao, x.resultado, x.evidencia].map(csv).join(';'))].join('\r\n')
  );
  await fs.writeFile(
    path.join(OUT, 'relatorio.html'),
    `<!doctype html><meta charset=utf-8><title>MedAgenda — Tiago</title>` +
      `<style>body{font:15px Arial,sans-serif;margin:32px;color:#183047}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccd5df;padding:10px;text-align:left;vertical-align:top}th{background:#183047;color:white}td{overflow-wrap:anywhere}</style>` +
      `<h1>MedAgenda — Execução Tiago (37 casos)</h1>` +
      `<p>Numeração oficial da divisão de atividades. Ambiente local com dados fictícios. Execução: ${esc(RUN)}</p>` +
      `<p><strong>${['Passou', 'Falhou', 'Bloqueado'].map((s) => `${s}: ${results.filter((r) => r.situacao === s).length}`).join(' | ')}</strong></p>` +
      `<table><tr><th>ID / Cenário</th><th>Situação</th><th>Resultado obtido</th><th>Evidência</th></tr>` +
      `${results
        .map(
          (r) =>
            `<tr><td><strong>${esc(r.id)}</strong> — ${esc(r.titulo)}<br><small>${esc(r.hora)}</small></td><td>${esc(r.situacao)}</td><td>${esc(r.resultado)}</td><td><a href="${esc(r.evidencia)}">Log JSON</a></td></tr>`
        )
        .join('')}</table>`
  );
  await fs.writeFile(
    path.join(OUT, 'resultados-para-colar.md'),
    results
      .map(
        (r) =>
          `## ${r.id} — ${r.titulo}\n- **Resultado obtido:** ${r.hora} — ${r.resultado}\n- **Situação:** ${r.situacao}\n- **Evidência:** \`${r.evidencia}\`\n`
      )
      .join('\n')
  );
  const falhos = results.filter((r) => r.situacao === 'Falhou');
  await fs.writeFile(
    path.join(OUT, 'defeitos-candidatos.md'),
    falhos.length
      ? falhos
          .map(
            (r, idx) =>
              `## CANDIDATO-${String(idx + 1).padStart(3, '0')} · ${r.titulo} (${r.id})\n- **Caso de teste:** ${r.id}\n- **Resultado obtido:** ${r.resultado}\n- **Evidência:** \`${r.evidencia}\`\n`
          )
          .join('\n')
      : 'Nenhum defeito automático registrado nesta execução.'
  );
}

(async () => {
  await fs.mkdir(E, { recursive: true });
  if (!process.argv.includes('--local-ficticio')) {
    console.error('Confirme que é o ambiente LOCAL de dados fictícios: node executar.cjs --local-ficticio');
    process.exitCode = 2;
    return;
  }

  try {
    const h = await request(null, 'GET', '/saude');
    if (h.status !== 200) block('API não respondeu em ' + API);
    client = new MongoClient(MONGO_URL, { serverSelectionTimeoutMS: 5000 });
    await client.connect();
    db = client.db(MONGO_DB);

    await auth('admin', 'admin@medagenda.dev', 'Admin@2026');
    await auth('sec', 'joana.lima@medagenda.dev', 'Secretaria@2026');
    await clone('m1', 'helena.costa@medagenda.dev', 'Medico@2026', 'MEDICO');
    await clone('m2', 'ricardo.alves@medagenda.dev', 'Medico@2026', 'MEDICO');
    await clone('p1', 'ana.souza@email.dev', 'Paciente@2026', 'PACIENTE');
    await clone('p2', 'carlos.lima@email.dev', 'Paciente@2026', 'PACIENTE');
    record('setup', { tag, api: API, web: WEB });

    try {
      browser = await chromium.launch({ channel: 'chrome', headless: true });
    } catch {
      browser = await chromium.launch({ headless: true });
      console.warn('Google Chrome não localizado; usando Chromium Playwright. CT-094 requer confirmação no Chrome real.');
      process.env.TIAGO_CHROMIUM_FALLBACK = '1';
    }

    for (const n of ids) {
      current = idstr(n);
      logs = [];
      pages = [];
      const hora = br(new Date());
      let situacao = 'Passou';
      let resultado = 'Verificações automatizadas atendidas; consultar evidências.';
      try {
        const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'America/Sao_Paulo' }).format(new Date());
        if (n >= 45 && n <= 53 && !full && ['sábado', 'domingo'].includes(weekday)) {
          block('Bloco reservado a dia útil. Rode novamente em dia útil ou use --todos para fixture controlada.');
        }
        await tests[n]();
      } catch (e) {
        situacao = e instanceof assert.AssertionError ? 'Falhou' : 'Bloqueado';
        resultado = e.message;
        record('erro', { tipo: e.name, mensagem: e.message });
        for (let i = 0; i < pages.length; i++) {
          try {
            await shot(pages[i], `-fim-${i + 1}`);
          } catch {}
        }
      } finally {
        for (const p of pages) await p.context().close().catch(() => {});
        await fs.writeFile(path.join(E, `${current}.json`), JSON.stringify(logs, null, 2));
        results.push({
          id: current,
          titulo: titles[IDs.indexOf(n)],
          hora,
          situacao,
          resultado,
          evidencia: `evidencias/${current}.json`,
        });
        console.log(current, situacao, resultado.slice(0, 140));
        await clearCase();
        await report();
      }
    }
  } catch (e) {
    console.error('Ambiente/execução interrompida:', e.message);
    for (const n of ids.filter((x) => !results.some((r) => r.id === idstr(x)))) {
      const id = idstr(n);
      await fs.writeFile(path.join(E, `${id}.json`), JSON.stringify({ erro: e.message }, null, 2));
      results.push({
        id,
        titulo: titles[IDs.indexOf(n)],
        hora: br(new Date()),
        situacao: 'Bloqueado',
        resultado: e.message,
        evidencia: `evidencias/${id}.json`,
      });
    }
    await report();
    process.exitCode = 1;
  } finally {
    try {
      await cleanup();
    } catch (e) {
      console.error('Limpeza incompleta; restaure o seed na base local:', e.message);
    }
    if (browser) await browser.close();
    if (client) await client.close();
    console.log('Relatórios salvos em:', OUT);
  }
})();
