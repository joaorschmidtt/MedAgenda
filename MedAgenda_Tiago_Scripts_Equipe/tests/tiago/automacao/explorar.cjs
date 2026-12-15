// Ferramenta de apoio às sessões exploratórias reais (SE-01 e SE-02).
// Nenhuma ação ou achado é simulado: registra apenas interações reais, horários de Brasília, capturas e downloads.
const fs = require('node:fs/promises');
const path = require('node:path');
const readline = require('node:readline/promises');
const { chromium } = require('playwright');

const id = process.argv[2];
if (!['SE-01', 'SE-02'].includes(id)) {
  console.log('Uso: node explorar.cjs SE-01   ou   node explorar.cjs SE-02');
  process.exit(2);
}

const CHARTERS = {
  'SE-01':
    'Explorar o assistente virtual do MedAgenda utilizando mensagens administrativas, variações linguísticas, sinais de urgência e solicitações de orientação médica para descobrir problemas de interpretação, reconhecimento de urgências, encaminhamento ao atendimento emergencial e cumprimento das restrições relativas a diagnósticos e medicamentos.',
  'SE-02':
    'Explorar os relatórios de consultas, relatórios financeiros e documentos PDF do MedAgenda utilizando diferentes períodos, perfis e registros de atendimento para descobrir inconsistências matemáticas, divergências entre a interface e os documentos exportados, problemas de formatação e possíveis violações de privacidade.',
};

const WEB = process.env.WEB_URL || 'http://127.0.0.1:8080';

function horaBR(date = new Date()) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(date).replace(',', '');
}

function hhmmBR(date = new Date()) {
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const h = parts.find(p => p.type === 'hour')?.value || '00';
  const m = parts.find(p => p.type === 'minute')?.value || '00';
  return `${h}${m}`;
}

(async () => {
  let browser;
  let rl;
  let folder;
  let start;
  const events = [];
  const notes = [];
  const findings = [];
  const newcases = [];
  const hhmmCount = {};

  const log = (kind, data) => events.push({ hora: horaBR(), iso: new Date().toISOString(), kind, ...data });

  try {
    try {
      browser = await chromium.launch({ channel: 'chrome', headless: false });
    } catch {
      browser = await chromium.launch({ headless: false });
    }

    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: 'pt-BR',
      timezoneId: 'America/Sao_Paulo',
      acceptDownloads: true,
    });
    const page = await context.newPage();
    await page.goto(`${WEB}/login`);

    rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    console.log(`\n=== ${id} — SESSÃO EXPLORATÓRIA ===`);
    console.log(`Charter: ${CHARTERS[id]}`);
    console.log('\nFaça login no navegador com uma conta fictícia:');
    if (id === 'SE-01') {
      console.log('  Sugestão: ana.souza@email.dev / Paciente@2026');
    } else {
      console.log('  Sugestão: admin@medagenda.dev / Admin@2026 (também testar médico e paciente)');
    }
    await rl.question('\nDepois de logar no navegador, pressione Enter para iniciar o cronômetro: ');

    start = new Date();
    const runTag = start.toISOString().replace(/[:.]/g, '-');
    folder = path.join(__dirname, 'resultados', `${id}-${runTag}`);
    const evDir = path.join(folder, 'evidencias');
    await fs.mkdir(evDir, { recursive: true });

    context.on('response', async (r) => {
      try {
        const u = new URL(r.url());
        if (!u.pathname.startsWith('/api/') || u.pathname === '/api/auth/login') return;
        const method = r.request().method();
        if (!/chat|relatorios|consultas|notificacoes/.test(u.pathname)) return;
        let entrada;
        try { entrada = r.request().postDataJSON(); } catch {}
        const data = u.pathname.endsWith('.pdf') ? 'PDF' : await r.json().catch(() => null);
        log('API', { method, rota: u.pathname + u.search, http: r.status(), entrada, resposta: data });
      } catch {}
    });

    const attachDownload = (p) => p.on('download', async (d) => {
      try {
        const fname = `PDF-${hhmmBR()}-${path.basename(d.suggestedFilename())}`;
        await d.saveAs(path.join(evDir, fname));
        log('download', { arquivo: `evidencias/${fname}` });
      } catch (e) {
        log('erro_download', { erro: e.message });
      }
    });
    attachDownload(page);
    context.on('page', (newPage) => {
      log('nova_aba', { url: newPage.url() });
      attachDownload(newPage);
    });

    console.log('\nExplore livremente durante 45 a 60 minutos.');
    console.log('Comandos no terminal:');
    console.log('  <texto>        -> registra observação + captura de tela');
    console.log('  /achado <txt>  -> registra defeito/dúvida/risco + captura');
    console.log('  /caso <txt>    -> registra proposta de novo caso + captura');
    console.log('  /print         -> apenas captura de tela');
    console.log('  /fim           -> encerra a sessão e gera sessao.md\n');

    while (true) {
      const elapsed = Math.floor((Date.now() - start.getTime()) / 60000);
      const line = await rl.question(`[${elapsed} min] Observação: `);
      const trimmed = line.trim();
      if (trimmed === '/fim') break;
      if (!trimmed) continue;

      const now = new Date();
      const hhmm = hhmmBR(now);
      hhmmCount[hhmm] = (hhmmCount[hhmm] || 0) + 1;
      const suffix = hhmmCount[hhmm] > 1 ? `-${hhmmCount[hhmm]}` : '';
      let fileName = `${id}-${hhmm}${suffix}.png`;

      const activePage = context.pages().at(-1) || page;
      try {
        await activePage.screenshot({ path: path.join(evDir, fileName), fullPage: true });
      } catch {
        fileName = 'captura_indisponivel';
      }

      if (trimmed === '/print') {
        console.log(`  Captura salva: evidencias/${fileName}`);
        continue;
      }

      const obj = {
        hora: horaBR(now),
        texto: trimmed.replace(/^\/(achado|caso)\s*/i, ''),
        evidencia: `evidencias/${fileName}`,
        url: activePage.url(),
      };
      notes.push(obj);
      if (trimmed.startsWith('/achado ')) findings.push(obj);
      if (trimmed.startsWith('/caso ')) newcases.push(obj);

      await fs.writeFile(
        path.join(folder, 'registro-parcial.json'),
        JSON.stringify({ id, charter: CHARTERS[id], start: horaBR(start), notes, findings, newcases, events }, null, 2)
      );
    }
  } catch (e) {
    console.error('Erro na sessão:', e.message);
    process.exitCode = 1;
  } finally {
    if (start && folder) {
      const end = new Date();
      const minutes = (end.getTime() - start.getTime()) / 60000;
      const duration = minutes.toFixed(1);
      const valid = minutes >= 45 && minutes <= 60;

      const md = [
        `# ${id} — Sessão exploratória`,
        '',
        `**Charter:** ${CHARTERS[id]}`,
        `**Testador:** Tiago Cassiano Oliveira do Carmo`,
        `**Início:** ${horaBR(start)}`,
        `**Fim:** ${horaBR(end)}`,
        `**Duração real:** ${duration} minutos (${valid ? 'dentro do intervalo de 45–60 min' : 'fora do intervalo de 45–60 min — revisar'})`,
        `**Ambiente:** MedAgenda local (${WEB}), navegador Chrome/Chromium, dados fictícios.`,
        '',
        '## Anotações reais',
        notes.length ? notes.map(x => `- **${x.hora}** — ${x.texto} (\`${x.evidencia}\`)`).join('\n') : 'Nenhuma anotação registrada.',
        '',
        '## Achados',
        findings.length ? findings.map(x => `- ${x.texto} (\`${x.evidencia}\`)`).join('\n') : 'Nenhum achado marcado com /achado; revisar anotações e logs.',
        '',
        '## Novos casos propostos / ajustes',
        newcases.length ? newcases.map(x => `- ${x.texto} (\`${x.evidencia}\`)`).join('\n') : 'Nenhum novo caso marcado com /caso; conferir CT-098 a CT-105.',
        '',
        'Logs técnicos completos: `eventos.json`.',
      ].join('\n');

      await fs.writeFile(path.join(folder, 'sessao.md'), md);
      await fs.writeFile(path.join(folder, 'eventos.json'), JSON.stringify(events, null, 2));
      await fs.writeFile(path.join(folder, 'sessao.json'), JSON.stringify({
        id, charter: CHARTERS[id], start: horaBR(start), end: horaBR(end),
        durationMinutes: Number(duration), valid45to60: valid, notes, findings, newcases,
      }, null, 2));
      console.log(`\nSessão gravada em: ${folder}`);
    }
    if (rl) rl.close();
    if (browser) await browser.close();
  }
})();
