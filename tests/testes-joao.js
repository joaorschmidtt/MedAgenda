// Execução automatizada dos casos de teste do João (CT-015 a CT-044, CT-059 a CT-061, CT-063 a CT-065)
// Roda DENTRO do contêiner da API do MedAgenda:
//   docker compose cp testes-joao.js api:/tmp/testes-joao.js
//   docker compose exec api node /tmp/testes-joao.js
//   docker compose cp api:/tmp/evidencias-joao ./evidencias-joao
// O script restaura o seed no início, chama a API em http://localhost:3000/api como cada perfil faria
// e confere o banco quando o caso pede. Não altera o código do sistema.

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const APP = process.env.APP_DIR || "/app";
const mongoose = require(path.join(APP, "node_modules/mongoose"));
const { Usuario, Paciente, Consulta } = require(path.join(APP, "src/models"));
const { popular, gerarCpf } = require(path.join(APP, "src/seed"));

const BASE = "http://localhost:3000/api";
const SAIDA = process.env.SAIDA || "/tmp/evidencias-joao";
const MIN = 60 * 1000, HORA = 60 * MIN, DIA = 24 * HORA;
fs.mkdirSync(SAIDA, { recursive: true });

// ---------- utilitários ----------
const pad = n => String(n).padStart(2, "0");
const fmt = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmtDia = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hojeZero = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const em = (dia, hh, mm) => new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), hh, mm);
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const ehDiaUtil = d => d.getDay() >= 1 && d.getDay() <= 5;

let cpfBase = 700000000;
const novoCpf = () => gerarCpf(cpfBase += 7919);

const log = [];      // requisições do caso atual
async function api(metodo, rota, token, corpo, opcoes = {}) {
  const t0 = Date.now();
  const r = await fetch(BASE + rota, {
    method: metodo,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(corpo !== undefined ? { "Content-Type": "application/json" } : {}) },
    body: corpo !== undefined ? (typeof corpo === "string" ? corpo : JSON.stringify(corpo)) : undefined,
  });
  const tipo = r.headers.get("content-type") || "";
  let dados, bin;
  if (tipo.includes("application/pdf")) { bin = Buffer.from(await r.arrayBuffer()); dados = `[PDF ${bin.length} bytes]`; }
  else { const txt = await r.text(); try { dados = JSON.parse(txt); } catch { dados = txt; } }
  const resumoCorpo = corpo !== undefined ? (typeof corpo === "string" ? corpo : JSON.stringify(corpo)) : "";
  let resumoResp = typeof dados === "string" ? dados : JSON.stringify(dados);
  if (resumoResp.length > 300) resumoResp = resumoResp.slice(0, 300) + "…";
  if (!opcoes.silencioso) log.push(`${metodo} ${rota}${resumoCorpo ? " " + (resumoCorpo.length > 200 ? resumoCorpo.slice(0, 200) + "…" : resumoCorpo) : ""} → ${r.status} ${resumoResp} (${Date.now() - t0} ms)`);
  return { status: r.status, dados, bin, tipo };
}
async function login(email, senha) {
  const r = await api("POST", "/auth/login", null, { email, senha }, { silencioso: true });
  if (r.status !== 200) throw new Error(`login de ${email} falhou: ${r.status}`);
  return r.dados.token;
}

const resultados = [];
async function caso(id, titulo, fn) {
  log.length = 0;
  const inicio = new Date();
  let obtido, situacao, notas = [];
  try {
    const r = await fn({ nota: t => notas.push(t) });
    obtido = r.obtido; situacao = r.situacao;
  } catch (e) {
    obtido = `Erro na execução do script: ${e.message}`; situacao = "Bloqueado";
  }
  const reg = { id, titulo, data: fmt(inicio), situacao, obtido, notas: [...notas], requisicoes: [...log] };
  resultados.push(reg);
  fs.writeFileSync(path.join(SAIDA, `${id}.txt`),
    `${id} · ${titulo}\nExecutado em: ${reg.data} (horário de Brasília)\nSituação: ${situacao}\n\nResultado obtido:\n${obtido}\n` +
    (notas.length ? `\nObservações:\n- ${notas.join("\n- ")}\n` : "") +
    `\nRequisições à API (método, rota, corpo → código, resposta, tempo):\n${log.map((l, i) => `${i + 1}. ${l}`).join("\n")}\n`);
  console.log(`${id}  ${situacao.padEnd(9)}  ${titulo}`);
}
const passouSe = (cond, textoOk, textoFalha) => cond ? { situacao: "Passou", obtido: textoOk } : { situacao: "Falhou", obtido: textoFalha };

// próximo dia (a partir de amanhã) com o dia da semana pedido
function proximo(diaSemana, aPartirDe = 1) {
  let d = new Date(hojeZero().getTime() + aPartirDe * DIA);
  while (d.getDay() !== diaSemana) d = new Date(d.getTime() + DIA);
  return d;
}
function proximoUtil(aPartirDe = 1) {
  let d = new Date(hojeZero().getTime() + aPartirDe * DIA);
  while (!ehDiaUtil(d)) d = new Date(d.getTime() + DIA);
  return d;
}
async function livre(medicoId, inicio, duracaoMin) {
  const fim = new Date(inicio.getTime() + duracaoMin * MIN);
  return !(await Consulta.exists({ medico: medicoId, status: { $in: ["AGENDADA", "CONFIRMADA", "EM_ATENDIMENTO"] }, inicio: { $lt: fim }, fim: { $gt: inicio } }));
}
// primeiro dia útil (a partir de 'aPartirDe') em que o horário hh:mm está livre para o médico
async function diaComHorarioLivre(medico, hh, mm, aPartirDe = 1, dias = [1, 2, 3, 4, 5], ignorar = new Set()) {
  for (let k = aPartirDe; k < aPartirDe + 40; k++) {
    const d = new Date(hojeZero().getTime() + k * DIA);
    if (!dias.includes(d.getDay()) || ignorar.has(iso(d))) continue;
    if (await livre(medico._id, em(d, hh, mm), medico.duracaoConsulta)) return d;
  }
  throw new Error("nenhum dia livre encontrado");
}

// extrai o texto de um PDF gerado pelo pdfkit (fontes padrão, texto em hexadecimal)
function textoDoPdf(buf) {
  const bruto = buf.toString("latin1");
  let texto = "";
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(bruto))) {
    const ini = m.index + m[0].length;
    const fim = bruto.indexOf("endstream", ini);
    if (fim < 0) break;
    const pedaco = buf.subarray(ini, fim);
    let conteudo;
    try { conteudo = zlib.inflateSync(pedaco).toString("latin1"); } catch { conteudo = pedaco.toString("latin1"); }
    const linhas = [];
    const reTJ = /\[((?:[^\]\\]|\\.)*)\]\s*TJ|<([0-9a-fA-F]+)>\s*Tj/g;
    let t;
    while ((t = reTJ.exec(conteudo))) {
      const hexes = t[1] !== undefined ? [...t[1].matchAll(/<([0-9a-fA-F]+)>/g)].map(x => x[1]) : [t[2]];
      linhas.push(hexes.map(h => Buffer.from(h, "hex").toString("latin1")).join(""));
    }
    if (linhas.length) texto += linhas.join("\n") + "\n";
  }
  return texto;
}

// ---------- execução ----------
(async () => {
  await mongoose.connect(process.env.MONGO_URL || "mongodb://mongo:27017/medagenda");
  console.log("Restaurando o seed...");
  await popular();
  const execucao = new Date();
  console.log(`Execução iniciada em ${fmt(execucao)} (${DIAS[execucao.getDay()]})\n`);

  const tkSec = await login("joana.lima@medagenda.dev", "Secretaria@2026");
  const tkAdmin = await login("admin@medagenda.dev", "Admin@2026");
  const tkMed = await login("helena.costa@medagenda.dev", "Medico@2026");
  const tkCarlos = await login("carlos.lima@email.dev", "Paciente@2026");

  const helena = await Usuario.findOne({ email: "helena.costa@medagenda.dev" });
  const ricardo = await Usuario.findOne({ email: "ricardo.alves@medagenda.dev" });
  const marina = await Usuario.findOne({ email: "marina.duarte@medagenda.dev" });
  const pac = async prefixo => Paciente.findOne({ nome: new RegExp("^" + prefixo) });
  const [ana, carlos, fernanda, luiza, miguel, roberto, patricia, thiago, jose] =
    await Promise.all(["Ana Beatriz", "Carlos", "Fernanda", "Luíza", "Miguel", "Roberto", "Patrícia", "Thiago", "José"].map(pac));
  const agendar = (tk, corpo) => api("POST", "/consultas", tk, corpo);
  const corpoConsulta = (p, m, inicio, tipo = "PRIMEIRA") => ({ pacienteId: String(p._id), medicoId: String(m._id), inicio: inicio.toISOString(), tipo, motivo: "teste" });
  let fichaSemHistorico = null;

  // ===== Fichas de paciente (RN05, RF03) =====
  await caso("CT-015", "CPF com dígitos verificadores errados é recusado", async () => {
    const r = await api("POST", "/pacientes", tkSec, { nome: "Paciente Teste", cpf: "123.456.789-00", dataNascimento: "1990-05-10", telefone: "(83) 99999-0001" });
    const n = await Paciente.countDocuments({ nome: "Paciente Teste" });
    return passouSe(r.status === 400 && n === 0,
      `Cadastro recusado pela API com ${r.status} e mensagem "${(r.dados.detalhes || []).join("; ") || r.dados.erro}". Nenhuma ficha criada (0 fichas "Paciente Teste" no banco).`,
      `API respondeu ${r.status}${n ? `; ${n} ficha(s) criada(s) no banco` : ""}. Esperado: 400 e nenhuma ficha.`);
  });
  await caso("CT-016", "CPF já cadastrado é recusado", async ({ nota }) => {
    const r = await api("POST", "/pacientes", tkSec, { nome: "Duplicado Teste", cpf: ana.cpf, dataNascimento: "1990-05-10", telefone: "(83) 99999-0001" });
    const n = await Paciente.countDocuments({ cpf: ana.cpf });
    nota(`CPF usado: ${ana.cpf} (ficha de ${ana.nome}).`);
    return passouSe(r.status === 409 && n === 1,
      `Cadastro recusado com 409 ("${r.dados.erro}"). Continua existindo 1 ficha com esse CPF.`,
      `API respondeu ${r.status} em vez de 409. Depois da tentativa, existem ${n} fichas com o CPF ${ana.cpf} no banco${n > 1 ? ": o CPF foi duplicado" : ""}.`);
  });
  await caso("CT-017", "Nome com 2 caracteres é recusado", async () => {
    const r = await api("POST", "/pacientes", tkSec, { nome: "Al", cpf: "529.982.247-25", dataNascimento: "2000-01-01", telefone: "(83) 99999-0002" });
    return passouSe(r.status === 400, `Recusado com 400 ("${(r.dados.detalhes || []).join("; ")}").`, `API respondeu ${r.status}. Esperado: 400.`);
  });
  await caso("CT-018", "Nome com 3 caracteres é aceito", async () => {
    const r = await api("POST", "/pacientes", tkSec, { nome: "Ana", cpf: "529.982.247-25", dataNascimento: "2000-01-01", telefone: "(83) 99999-0002" });
    if (r.status === 201) fichaSemHistorico = r.dados;
    return passouSe(r.status === 201 && r.dados.convenio === "Particular",
      `Ficha criada com 201; convênio gravado como "${r.dados.convenio}" (padrão).`,
      `API respondeu ${r.status}; convênio "${r.dados && r.dados.convenio}". Esperado: 201 e Particular.`);
  });
  await caso("CT-019", "Nome com 120 caracteres é aceito", async () => {
    const nome = "Maria " + "a".repeat(114);
    const r = await api("POST", "/pacientes", tkSec, { nome, cpf: "111.444.777-35", dataNascimento: "1980-01-01", telefone: "(83) 99999-0003" });
    const p = r.status === 201 ? await Paciente.findById(r.dados._id) : null;
    return passouSe(r.status === 201 && p && p.nome.length === 120,
      `Ficha criada com 201; nome gravado com ${p && p.nome.length} caracteres no banco.`,
      `API respondeu ${r.status}${p ? `; nome gravado com ${p.nome.length} caracteres` : ""}. Esperado: 201 com 120 caracteres.`);
  });
  await caso("CT-020", "Nome com 121 caracteres é recusado", async () => {
    const r = await api("POST", "/pacientes", tkSec, { nome: "Maria " + "a".repeat(115), cpf: "390.533.447-05", dataNascimento: "1980-01-01", telefone: "(83) 99999-0004" });
    return passouSe(r.status === 400, `Recusado com 400 ("${(r.dados.detalhes || []).join("; ")}").`, `API respondeu ${r.status}. Esperado: 400.`);
  });
  await caso("CT-021", "Data de nascimento posterior a hoje é recusada", async () => {
    const amanha = new Date(hojeZero().getTime() + DIA), hoje = hojeZero();
    const r1 = await api("POST", "/pacientes", tkSec, { nome: "Nascimento Futuro", cpf: novoCpf(), dataNascimento: iso(amanha), telefone: "(83) 99999-0005" });
    const r2 = await api("POST", "/pacientes", tkSec, { nome: "Nascimento Hoje", cpf: novoCpf(), dataNascimento: iso(hoje), telefone: "(83) 99999-0006" });
    return passouSe(r1.status === 400 && r2.status === 201,
      `Nascimento em ${fmtDia(amanha)} recusado com 400; nascimento hoje (${fmtDia(hoje)}) aceito com 201.`,
      `Nascimento em ${fmtDia(amanha)} (amanhã): API respondeu ${r1.status}${r1.status === 201 ? " e a ficha foi criada com data futura" : ""}. Nascimento hoje: ${r2.status}. Esperado: 400 para amanhã e 201 para hoje.`);
  });
  await caso("CT-022", "Telefone fora do formato (83) 99999-9999 é recusado", async () => {
    const r = await api("POST", "/pacientes", tkSec, { nome: "Telefone Sem Mascara", cpf: novoCpf(), dataNascimento: "1990-01-01", telefone: "83999990004" });
    return passouSe(r.status === 400, `Recusado com 400 ("${(r.dados.detalhes || []).join("; ")}").`,
      `Telefone "83999990004" aceito: API respondeu ${r.status} e a ficha foi criada${r.dados && r.dados.telefone ? ` com telefone "${r.dados.telefone}"` : ""}. Esperado: 400 (formato (83) 99999-9999).`);
  });
  await caso("CT-023", "Busca de paciente por nome e por CPF", async () => {
    const r1 = await api("GET", "/pacientes?busca=Roberto", tkSec);
    const r2 = await api("GET", `/pacientes?busca=${encodeURIComponent(ana.cpf.replace(/\D/g, ""))}`, tkSec);
    const r3 = await api("GET", "/pacientes?busca=zzzz", tkSec);
    const okNome = r1.status === 200 && r1.dados.some(p => p.nome.startsWith("Roberto"));
    const okCpf = r2.status === 200 && r2.dados.length === 1 && r2.dados[0].nome === ana.nome;
    const okVazio = r3.status === 200 && Array.isArray(r3.dados) && r3.dados.length === 0;
    return passouSe(okNome && okCpf && okVazio,
      `"Roberto" retornou ${r1.dados.length} ficha(s), incluindo Roberto Farias; busca pelo CPF da Ana retornou só "${ana.nome}"; "zzzz" retornou lista vazia (200).`,
      `Nome: ${okNome ? "ok" : "falhou"}; CPF: ${r2.dados.length} resultado(s); vazio: ${okVazio ? "ok" : `status ${r3.status}`}.`);
  });

  // ===== Médico (RN06) =====
  await caso("CT-024", "Duração de consulta fora do conjunto 15/20/30/40/60 é recusada", async ({ nota }) => {
    const r = await api("PUT", `/usuarios/${ricardo._id}`, tkAdmin, { duracaoConsulta: 25 });
    const depois = await Usuario.findById(ricardo._id);
    nota("A tela de edição oferece só 15, 20, 30, 40 e 60 minutos (lista de seleção); o valor 25 foi enviado direto pela API.");
    return passouSe(r.status === 400 && depois.duracaoConsulta === 40,
      `Edição recusada com 400 ("${(r.dados.detalhes || []).join("; ")}"); duração do Dr. Ricardo continua ${depois.duracaoConsulta} minutos.`,
      `API respondeu ${r.status}; duração gravada: ${depois.duracaoConsulta} min. Esperado: 400 e 40 min.`);
  });
  await caso("CT-025", "Valor da consulta igual a zero é recusado", async () => {
    const r0 = await api("PUT", `/usuarios/${marina._id}`, tkAdmin, { valorConsulta: 0 });
    const r1 = await api("PUT", `/usuarios/${marina._id}`, tkAdmin, { valorConsulta: 0.01 });
    const r2 = await api("PUT", `/usuarios/${marina._id}`, tkAdmin, { valorConsulta: 250 });
    const final = (await Usuario.findById(marina._id)).valorConsulta;
    return passouSe(r0.status === 400 && r1.status === 200 && final === 250,
      `Valor 0,00 recusado com 400 ("${(r0.dados.detalhes || []).join("; ")}"); 0,01 aceito com 200; valor restaurado para R$ 250,00.`,
      `0,00 → ${r0.status}; 0,01 → ${r1.status}; valor final R$ ${final}. Esperado: 400, 200 e R$ 250,00.`);
  });
  await caso("CT-026", "CRM fora do formato CRM/UF 12345 é recusado", async () => {
    const r = await api("PUT", `/usuarios/${helena._id}`, tkAdmin, { crm: "12345-PB" });
    const crm = (await Usuario.findById(helena._id)).crm;
    return passouSe(r.status === 400 && crm === "CRM/PB 10234",
      `Edição recusada com 400 ("${(r.dados.detalhes || []).join("; ")}"); CRM continua "${crm}".`,
      `API respondeu ${r.status}; CRM gravado "${crm}". Esperado: 400 e CRM inalterado.`);
  });

  // ===== Agendamento (RN07–RN10) =====
  await caso("CT-027", "Horários livres da pediatra respeitam agenda e duração", async ({ nota }) => {
    const dia = proximo(3);
    const r = await api("GET", `/medicos/${marina._id}/horarios?data=${iso(dia)}`, tkSec);
    const hs = r.dados.horarios.map(h => new Date(h));
    const txt = hs.map(h => `${pad(h.getHours())}:${pad(h.getMinutes())}`);
    const todos = []; for (let m = 13 * 60; m + 20 <= 18 * 60; m += 20) todos.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
    const ocupadas = (await Consulta.find({ medico: marina._id, status: { $in: ["AGENDADA", "CONFIRMADA", "EM_ATENDIMENTO"] }, inicio: { $gte: dia, $lt: new Date(dia.getTime() + DIA) } }))
      .map(c => `${pad(c.inicio.getHours())}:${pad(c.inicio.getMinutes())}`);
    const esperado = todos.filter(t => !ocupadas.includes(t));
    nota(`Data consultada: ${fmtDia(dia)} (quarta-feira). Ocupados nesse dia: ${ocupadas.join(", ") || "nenhum"}.`);
    const ok = r.status === 200 && JSON.stringify(txt) === JSON.stringify(esperado);
    return passouSe(ok,
      `Lista com ${txt.length} horários de ${txt[0]} a ${txt[txt.length - 1]}, de 20 em 20 minutos, sem os ocupados (${ocupadas.join(", ") || "nenhum"}).`,
      `Lista retornada: ${txt.join(", ")}. Esperado: ${esperado.join(", ")}.`);
  });
  await caso("CT-028", "Agendamento em dia em que o médico não atende é recusado", async () => {
    const dia = proximo(1);
    const r = await agendar(tkSec, corpoConsulta(roberto, ricardo, em(dia, 9, 0)));
    return passouSe(r.status === 422 && /fora da agenda/i.test(r.dados.erro || ""),
      `Recusado com 422 e mensagem "${r.dados.erro}" (segunda ${fmtDia(dia)}, 09:00, Dr. Ricardo atende ter e qui).`,
      `API respondeu ${r.status} ("${r.dados.erro || ""}"). Esperado: 422 "Horário fora da agenda do médico".`);
  });
  await caso("CT-029", "Encaixe que termina exatamente no fim do bloco é aceito", async () => {
    const dia = await diaComHorarioLivre(helena, 11, 30);
    const r = await agendar(tkSec, corpoConsulta(thiago, helena, em(dia, 11, 30)));
    const fim = r.dados.fim ? new Date(r.dados.fim) : null;
    return passouSe(r.status === 201 && fim && fim.getHours() === 12 && fim.getMinutes() === 0,
      `Consulta criada com 201 em ${fmtDia(dia)}, das 11:30 às ${fim && `${pad(fim.getHours())}:${pad(fim.getMinutes())}`}, status ${r.dados.status}.`,
      `API respondeu ${r.status} ("${r.dados.erro || ""}"). Esperado: 201, 11:30–12:00.`);
  });
  await caso("CT-030", "Encaixe que ultrapassa o fim do bloco em 1 minuto é recusado", async () => {
    const dia = await diaComHorarioLivre(helena, 11, 31, 2);
    const r = await agendar(tkSec, corpoConsulta(thiago, helena, em(dia, 11, 31)));
    return passouSe(r.status === 422,
      `Recusado com 422 ("${r.dados.erro}").`,
      `Encaixe às 11:31 de ${fmtDia(dia)} aceito com ${r.status}: a consulta foi criada das 11:31 às 12:01, 1 minuto além do bloco das 08:00–12:00. Esperado: 422.`);
  });
  await caso("CT-031", "Encaixe que se sobrepõe parcialmente a outra consulta é recusado", async () => {
    const dia = await diaComHorarioLivre(helena, 9, 0, 3);
    const r1 = await agendar(tkSec, corpoConsulta(roberto, helena, em(dia, 9, 0)));
    const r2 = await agendar(tkSec, corpoConsulta(patricia, helena, em(dia, 9, 15)));
    const ativas = await Consulta.countDocuments({ medico: helena._id, status: { $in: ["AGENDADA", "CONFIRMADA"] }, inicio: { $lt: em(dia, 9, 45) }, fim: { $gt: em(dia, 9, 0) } });
    return passouSe(r1.status === 201 && r2.status === 409,
      `Primeira consulta (09:00) criada com 201; encaixe às 09:15 recusado com 409 ("${r2.dados.erro}").`,
      `Primeira consulta 09:00 → ${r1.status}; encaixe 09:15 → ${r2.status}. Ficaram ${ativas} consultas ativas da Dra. Helena sobrepostas entre 09:00 e 09:45 de ${fmtDia(dia)}. Esperado: 409 no encaixe.`);
  });
  await caso("CT-032", "Horário cancelado volta a ficar livre", async () => {
    const dia = await diaComHorarioLivre(helena, 15, 0, 4);
    const r1 = await agendar(tkSec, corpoConsulta(jose, helena, em(dia, 15, 0)));
    const r2 = await api("PATCH", `/consultas/${r1.dados._id}/cancelar`, tkSec, { motivo: "teste" });
    const r3 = await api("GET", `/medicos/${helena._id}/horarios?data=${iso(dia)}`, tkSec);
    const voltou = r3.dados.horarios.some(h => new Date(h).getTime() === em(dia, 15, 0).getTime());
    const r4 = await agendar(tkSec, corpoConsulta(miguel, helena, em(dia, 15, 0)));
    return passouSe(r1.status === 201 && r2.status === 200 && voltou && r4.status === 201,
      `José agendado às 15:00 de ${fmtDia(dia)} (201), cancelado (200); 15:00 voltou à lista de horários livres; Miguel agendado no mesmo horário (201).`,
      `Agendar ${r1.status}; cancelar ${r2.status}; 15:00 na lista: ${voltou ? "sim" : "não"}; novo agendamento ${r4.status}.`);
  });
  await caso("CT-033", "Agendamento em data passada é recusado", async () => {
    let d = new Date(hojeZero().getTime() - DIA); while (!ehDiaUtil(d)) d = new Date(d.getTime() - DIA);
    const r = await agendar(tkSec, corpoConsulta(roberto, helena, em(d, 9, 0)));
    return passouSe(r.status === 422,
      `Recusado com 422 ("${r.dados.erro}").`,
      `Agendamento para ${fmtDia(d)} 09:00 (data passada) aceito com ${r.status}: a consulta foi criada com status ${r.dados.status}. Esperado: 422 (data e hora futuras).`);
  });

  // RN08: dependem de a Dra. Helena atender hoje
  const hoje = hojeZero();
  const slotsHoje = [];
  if (ehDiaUtil(hoje)) for (const [a, b] of [[8 * 60, 12 * 60], [14 * 60, 18 * 60]]) for (let m = a; m + 30 <= b; m += 30) slotsHoje.push(em(hoje, Math.floor(m / 60), m % 60));
  const livreHoje = async (filtro, doFim = false) => { for (const s of (doFim ? [...slotsHoje].reverse() : slotsHoje)) if (filtro(s.getTime() - Date.now()) && await livre(helena._id, s, 30)) return s; return null; };
  const motivoDiaUtil = `Não executado: hoje (${fmtDia(hoje)}) é ${DIAS[hoje.getDay()]} e a Dra. Helena só atende de segunda a sexta. Executar em dia útil.`;

  await caso("CT-034", "Paciente não agenda pelo portal com 1h59 de antecedência", async ({ nota }) => {
    if (!slotsHoje.length) return { situacao: "Bloqueado", obtido: motivoDiaUtil };
    const s = await livreHoje(ant => ant > 5 * MIN && ant < 2 * HORA, true); // o mais perto de 2h, por baixo
    if (!s) return { situacao: "Bloqueado", obtido: "Não executado: não há horário livre da Dra. Helena entre 5 minutos e 2 horas a partir de agora." };
    const ant = Math.round((s.getTime() - Date.now()) / MIN);
    nota(`Horário escolhido: ${fmt(s)}, antecedência de ${Math.floor(ant / 60)}h${pad(ant % 60)}.`);
    const r = await agendar(tkCarlos, { medicoId: String(helena._id), inicio: s.toISOString(), tipo: "PRIMEIRA", motivo: "teste" });
    return passouSe(r.status === 422,
      `Recusado com 422 ("${r.dados.erro}") com ${Math.floor(ant / 60)}h${pad(ant % 60)} de antecedência.`,
      `Paciente carlos.lima agendou pelo portal com ${Math.floor(ant / 60)}h${pad(ant % 60)} de antecedência e a API aceitou (${r.status}). Esperado: 422 (mínimo de 2 horas).`);
  });
  await caso("CT-035", "Paciente agenda pelo portal com 2h00 de antecedência", async ({ nota }) => {
    if (!slotsHoje.length) return { situacao: "Bloqueado", obtido: motivoDiaUtil };
    const s = await livreHoje(ant => ant >= 2 * HORA && ant <= 2 * HORA + 30 * MIN);
    if (!s) return { situacao: "Bloqueado", obtido: "Não executado: não há horário livre da Dra. Helena entre 2h00 e 2h30 a partir de agora." };
    const ant = Math.round((s.getTime() - Date.now()) / MIN);
    nota(`Horário escolhido: ${fmt(s)}, antecedência de ${Math.floor(ant / 60)}h${pad(ant % 60)} (o mais perto possível de 2h00).`);
    const r = await agendar(tkCarlos, { medicoId: String(helena._id), inicio: s.toISOString(), tipo: "PRIMEIRA", motivo: "teste" });
    return passouSe(r.status === 201, `Consulta criada com 201 com ${Math.floor(ant / 60)}h${pad(ant % 60)} de antecedência.`, `API respondeu ${r.status} ("${r.dados.erro || ""}").`);
  });
  await caso("CT-036", "Recepção agenda com menos de 2 horas de antecedência", async ({ nota }) => {
    if (!slotsHoje.length) return { situacao: "Bloqueado", obtido: motivoDiaUtil };
    const s = await livreHoje(ant => ant > 5 * MIN && ant < 2 * HORA);
    if (!s) return { situacao: "Bloqueado", obtido: "Não executado: não há horário livre da Dra. Helena nas próximas 2 horas." };
    const ant = Math.round((s.getTime() - Date.now()) / MIN);
    const r = await agendar(tkSec, corpoConsulta(jose, helena, s));
    nota(`Horário: ${fmt(s)} (${ant} minutos de antecedência).`);
    return passouSe(r.status === 201, `Recepção agendou com ${ant} minutos de antecedência: 201.`, `API respondeu ${r.status} ("${r.dados.erro || ""}"). Esperado: 201.`);
  });

  await caso("CT-037", "Terceira consulta futura ativa do paciente é aceita", async ({ nota }) => {
    const ativasFuturas = () => Consulta.countDocuments({ paciente: luiza._id, status: { $in: ["AGENDADA", "CONFIRMADA"] }, inicio: { $gt: new Date() } });
    let n = await ativasFuturas();
    const usados = new Set();
    while (n < 2) {
      const d = await diaComHorarioLivre(helena, 10, 0, 2, [1, 2, 3, 4, 5], usados); usados.add(iso(d));
      await agendar(tkSec, corpoConsulta(luiza, helena, em(d, 10, 0)));
      n = await ativasFuturas();
    }
    nota(`Luíza ficou com ${n} consultas futuras ativas antes do teste.`);
    const d = await diaComHorarioLivre(marina, 13, 0, 2, [1, 3, 5]);
    const r = await agendar(tkSec, corpoConsulta(luiza, marina, em(d, 13, 0)));
    return passouSe(r.status === 201 && (await ativasFuturas()) === 3,
      `3ª consulta futura (Dra. Marina, ${fmtDia(d)} 13:00) criada com 201; Luíza passou a ter 3 consultas futuras ativas.`,
      `API respondeu ${r.status} ("${r.dados.erro || ""}").`);
  });
  await caso("CT-038", "Quarta consulta futura ativa é recusada, mesmo agendada pela recepção", async ({ nota }) => {
    const futuras = await Consulta.find({ paciente: ana._id, status: { $in: ["AGENDADA", "CONFIRMADA"] }, inicio: { $gt: new Date() } });
    nota(`Antes do teste, a Ana tinha ${futuras.length} consultas futuras ativas: ${futuras.map(c => `${fmt(c.inicio)} (${c.status})`).join("; ")}.`);
    const d = await diaComHorarioLivre(ricardo, 9, 20, 1, [4]);
    const r = await agendar(tkSec, corpoConsulta(ana, ricardo, em(d, 9, 20)));
    const depois = await Consulta.countDocuments({ paciente: ana._id, status: { $in: ["AGENDADA", "CONFIRMADA"] }, inicio: { $gt: new Date() } });
    return passouSe(r.status === 422,
      `Recusado com 422 ("${r.dados.erro}"); a Ana continua com ${depois} consultas futuras ativas.`,
      `4ª consulta aceita com ${r.status}: a Ana passou a ter ${depois} consultas futuras ativas (agendadas + confirmadas). Esperado: 422 (limite de 3). Observação: entre as 3 anteriores havia ${futuras.filter(c => c.status === "CONFIRMADA").length} CONFIRMADA(s), que o sistema parece não contar no limite.`);
  });
  await caso("CT-039", "Primeira consulta cobra o valor do médico", async ({ nota }) => {
    nota(`No seed, Miguel é do convênio "${miguel.convenio}"; para o caso de paciente Particular foi usado Thiago Barbosa (${thiago.convenio}).`);
    const d = await diaComHorarioLivre(ricardo, 10, 0, 1, [2, 4]);
    const r = await agendar(tkSec, corpoConsulta(thiago, ricardo, em(d, 10, 0)));
    return passouSe(r.status === 201 && r.dados.valor === 350,
      `Consulta criada com 201 (Dr. Ricardo, ${fmtDia(d)} 10:00), tipo Primeira consulta, valor R$ ${Number(r.dados.valor || 0).toFixed(2).replace(".", ",")}.`,
      `API respondeu ${r.status}; valor ${r.dados && r.dados.valor}. Esperado: 201 e R$ 350,00.`);
  });

  // ===== Retorno (RN10) =====
  const agendaDe = m => m.agenda.map(b => b.diaSemana);
  // Base do CT-040: consulta REALIZADA e o dia de atendimento do mesmo médico mais perto de D0+30 (sem passar de 30 dias)
  // Base do CT-041: consulta REALIZADA e o primeiro dia de atendimento a partir de D0+31, sem outra REALIZADA com o médico nos 30 dias anteriores
  const pacientesAdultos = [carlos, ana, fernanda, luiza, roberto, patricia, thiago, jose];
  const medDe = c => [helena, ricardo, marina].find(x => String(x._id) === String(c.medico));
  let base40 = null, base41 = null;
  for (const pr of pacientesAdultos) {
    const futuras = await Consulta.countDocuments({ paciente: pr._id, status: "AGENDADA", inicio: { $gt: new Date() } });
    if (futuras >= 2) continue;
    const realizadas = await Consulta.find({ paciente: pr._id, status: "REALIZADA", inicio: { $lt: new Date(), $gt: new Date(Date.now() - 30 * DIA) } }).sort({ inicio: 1 });
    for (const c of realizadas) {
      const m = medDe(c);
      const hh = c.inicio.getHours(), mm = c.inicio.getMinutes();
      if (!base40) {
        for (let k = 30; k >= 25; k--) {
          const d = new Date(c.inicio.getTime() + k * DIA); const s0 = em(d, hh, mm);
          if (s0.getTime() <= Date.now() || !agendaDe(m).includes(d.getDay())) continue;
          if (await livre(m._id, s0, m.duracaoConsulta)) { base40 = { p: pr, c, m, alvo: s0, dias: k }; break; }
        }
      }
      if (!base41 || !base41.limpo || base41.dias > 31) {
        for (let k = 31; k <= 35; k++) {
          const d = new Date(c.inicio.getTime() + k * DIA); const s0 = em(d, hh, mm);
          if (s0.getTime() <= Date.now() || !agendaDe(m).includes(d.getDay())) continue;
          if (!(await livre(m._id, s0, m.duracaoConsulta))) continue;
          const noPrazo = await Consulta.find({ paciente: pr._id, medico: m._id, inicio: { $gte: new Date(s0.getTime() - 30 * DIA), $lt: s0 } });
          if (noPrazo.some(x => x.status === "REALIZADA")) continue;
          const cand = { p: pr, c, m, alvo: s0, dias: k, limpo: noPrazo.length === 0 };
          if (!base41 || (cand.limpo && !base41.limpo) || (cand.limpo === base41.limpo && cand.dias < base41.dias)) base41 = cand;
          break;
        }
      }
    }
  }
  const semBase = "Não executado: o seed desta data não tem uma consulta realizada que sirva de base (com horário livre do mesmo médico perto do 30º/31º dia). Rodar de novo outro dia (o seed muda com a data).";
  await caso("CT-041", "Retorno 31 dias após a consulta realizada é recusado", async ({ nota }) => {
    if (!base41) return { situacao: "Bloqueado", obtido: semBase };
    const b = base41;
    const noIntervalo = await Consulta.find({ paciente: b.p._id, medico: b.m._id, inicio: { $gte: new Date(b.alvo.getTime() - 30 * DIA), $lt: b.alvo } });
    nota(`Paciente: ${b.p.nome}. Consulta REALIZADA com ${b.m.nome} em ${fmt(b.c.inicio)}. Retorno tentado em ${fmt(b.alvo)}, ${b.dias} dias depois${b.dias > 31 ? ` (primeiro dia de atendimento do médico a partir do 31º dia)` : ""}. Consultas do paciente com esse médico nos 30 dias anteriores ao retorno: ${noIntervalo.map(c => `${fmt(c.inicio)} ${c.status}`).join("; ") || "nenhuma"}.`);
    const r = await agendar(tkSec, corpoConsulta(b.p, b.m, b.alvo, "RETORNO"));
    return passouSe(r.status === 422 && /retorno/i.test(r.dados.erro || ""),
      `Recusado com 422 ("${r.dados.erro}").`,
      `Retorno ${b.dias} dias depois da consulta realizada aceito com ${r.status}, valor R$ ${r.dados && r.dados.valor}. Esperado: 422 (prazo de 30 dias).${noIntervalo.length ? " O sistema parece ter usado como base uma consulta não realizada do período." : ""}`);
  });
  await caso("CT-040", "Retorno com consulta realizada com o mesmo médico há 30 dias ou menos é gratuito", async ({ nota }) => {
    if (!base40) return { situacao: "Bloqueado", obtido: semBase };
    const b = base40;
    nota(`Paciente: ${b.p.nome}. Consulta REALIZADA com ${b.m.nome} em ${fmt(b.c.inicio)}. Retorno marcado para ${fmt(b.alvo)}, ${b.dias} dias depois${b.dias < 30 ? " (dia de atendimento do médico mais perto do 30º dia, sem passar dele)" : " (exatamente 30 dias)"}.`);
    const r = await agendar(tkSec, corpoConsulta(b.p, b.m, b.alvo, "RETORNO"));
    return passouSe(r.status === 201 && r.dados.valor === 0,
      `Retorno criado com 201 em ${fmt(b.alvo)}, tipo ${r.dados.tipo}, valor R$ 0,00.`,
      `API respondeu ${r.status} ("${r.dados.erro || ""}"), valor ${r.dados && r.dados.valor}. Esperado: 201 e R$ 0,00.`);
  });
  await caso("CT-042", "Retorno com médico diferente do da consulta realizada é recusado", async ({ nota }) => {
    const meds = [helena, ricardo, marina];
    for (const pr of [carlos, ana, fernanda, luiza, roberto, patricia, thiago, jose]) {
      const futuras = await Consulta.countDocuments({ paciente: pr._id, status: "AGENDADA", inicio: { $gt: new Date() } });
      if (futuras >= 2) continue;
      const realizadas = await Consulta.find({ paciente: pr._id, status: "REALIZADA", inicio: { $lt: new Date(), $gt: new Date(Date.now() - 25 * DIA) } }).sort({ inicio: -1 });
      for (const c of realizadas) {
        const m = meds.find(x => String(x._id) === String(c.medico));
        for (const outro of meds.filter(x => x !== m && x !== marina)) {
          for (let k = 1; k <= 30; k++) {
            const d = new Date(hojeZero().getTime() + k * DIA);
            if (!agendaDe(outro).includes(d.getDay())) continue;
            const s0 = em(d, 10, 0);
            if (s0.getTime() > c.inicio.getTime() + 30 * DIA) break;
            if (!(await livre(outro._id, s0, outro.duracaoConsulta))) continue;
            const comOutro = await Consulta.exists({ paciente: pr._id, medico: outro._id, inicio: { $gte: new Date(s0.getTime() - 30 * DIA), $lt: s0 } });
            if (comOutro) continue;
            nota(`Paciente: ${pr.nome}. Consulta realizada com ${m.nome} em ${fmt(c.inicio)}; retorno tentado com ${outro.nome} em ${fmt(s0)} (dentro dos 30 dias). O paciente não tem nenhuma consulta com ${outro.nome} nos 30 dias anteriores.`);
            const r = await agendar(tkSec, corpoConsulta(pr, outro, s0, "RETORNO"));
            return passouSe(r.status === 422, `Recusado com 422 ("${r.dados.erro}").`, `API respondeu ${r.status} ("${r.dados.erro || ""}"). Esperado: 422.`);
          }
        }
      }
    }
    return { situacao: "Bloqueado", obtido: "Não executado: nenhum paciente do seed tem um cenário limpo (consulta realizada recente com um médico e nenhuma consulta com outro médico nos 30 dias)." };
  });
  await caso("CT-043", "Retorno baseado em consulta com status Faltou é recusado", async ({ nota }) => {
    const meds = [helena, ricardo, marina];
    const faltas = await Consulta.find({ status: "FALTOU", inicio: { $lt: new Date(), $gt: new Date(Date.now() - 28 * DIA) } }).sort({ inicio: -1 });
    const ordem = f => String(f.paciente) === String(fernanda._id) ? 0 : 1; // a Fernanda primeiro, como no caso
    faltas.sort((a, b) => ordem(a) - ordem(b));
    for (const falta of faltas) {
      const m = meds.find(x => String(x._id) === String(falta.medico));
      const pr = await Paciente.findById(falta.paciente);
      const futuras = await Consulta.countDocuments({ paciente: pr._id, status: "AGENDADA", inicio: { $gt: new Date() } });
      if (futuras >= 3) continue;
      for (let k = 1; k <= 30; k++) {
        const d = new Date(hojeZero().getTime() + k * DIA);
        if (!agendaDe(m).includes(d.getDay())) continue;
        const bloco = m.agenda.find(b => b.diaSemana === d.getDay());
        const [hh, mm] = bloco.inicio.split(":").map(Number);
        const s0 = em(d, hh, mm);
        if (s0.getTime() - falta.inicio.getTime() > 30 * DIA) break;
        if (s0.getTime() <= Date.now()) continue;
        if (!(await livre(m._id, s0, m.duracaoConsulta))) continue;
        const anteriores = await Consulta.find({ paciente: pr._id, medico: m._id, inicio: { $gte: new Date(s0.getTime() - 30 * DIA), $lt: s0 } });
        if (anteriores.some(c => c.status === "REALIZADA")) continue;
        nota(`Paciente: ${pr.nome}. Falta com ${m.nome} em ${fmt(falta.inicio)}. Retorno tentado em ${fmt(s0)}. Consultas do paciente com esse médico nos 30 dias anteriores: ${anteriores.map(c => `${fmt(c.inicio)} ${c.status}`).join("; ")} (nenhuma REALIZADA).`);
        const r = await agendar(tkSec, corpoConsulta(pr, m, s0, "RETORNO"));
        return passouSe(r.status === 422, `Recusado com 422 ("${r.dados.erro}").`,
          `Retorno aceito com ${r.status} e valor R$ ${r.dados && r.dados.valor}, embora o paciente não tenha nenhuma consulta REALIZADA com ${m.nome} nos 30 dias anteriores, só ${anteriores.map(c => c.status).join(", ")}. Esperado: 422 (retorno exige consulta realizada).`);
      }
    }
    return { situacao: "Bloqueado", obtido: "Não executado: nenhuma falta do seed tem um cenário limpo (sem consulta realizada com o mesmo médico no período)." };
  });
  await caso("CT-044", "Retorno de paciente sem nenhuma consulta realizada é recusado", async ({ nota }) => {
    const p = fichaSemHistorico ? await Paciente.findById(fichaSemHistorico._id) : null;
    if (!p) return { situacao: "Bloqueado", obtido: "Não executado: a ficha sem histórico (criada no CT-018) não existe." };
    const n = await Consulta.countDocuments({ paciente: p._id });
    nota(`Paciente: ficha "${p.nome}" criada no CT-018, com ${n} consultas no banco (José tem histórico no seed, por isso não foi usado).`);
    const d = await diaComHorarioLivre(helena, 16, 30);
    const r = await agendar(tkSec, corpoConsulta(p, helena, em(d, 16, 30), "RETORNO"));
    return passouSe(r.status === 422, `Recusado com 422 ("${r.dados.erro}").`, `API respondeu ${r.status}. Esperado: 422.`);
  });

  // ===== Atendimento, atestado e PDFs (RN13, RN14) =====
  const prepararAtendimento = async (paciente, nota) => {
    let s = null;
    if (ehDiaUtil(hoje)) s = await livreHoje(ant => ant > 10 * MIN);
    if (!s) { const d = await diaComHorarioLivre(helena, 17, 0); s = em(d, 17, 0); }
    const r1 = await agendar(tkSec, corpoConsulta(paciente, helena, s));
    if (r1.status !== 201) throw new Error(`não foi possível agendar a consulta de apoio (${r1.status})`);
    const r2 = await api("PATCH", `/consultas/${r1.dados._id}/confirmar`, tkSec);
    const r3 = await api("PATCH", `/consultas/${r1.dados._id}/iniciar`, tkMed);
    if (r3.status !== 200) throw new Error(`não foi possível iniciar o atendimento (${r3.status} ${r3.dados.erro})`);
    nota(`Consulta de apoio: ${paciente.nome} com a Dra. Helena em ${fmt(s)}${s.getTime() > hojeZero().getTime() + DIA ? " (dia futuro: o sistema permitiu iniciar o atendimento fora do dia da consulta, o que contraria a RN11 — ver CT-051)" : ""}; confirmada pela recepção (${r2.status}) e iniciada pela médica (${r3.status}).`);
    return r1.dados._id;
  };
  let consultaA = null;
  const pacA = roberto, pacB = patricia; // pacientes com menos de 3 consultas futuras neste ponto
  await caso("CT-059", "Atestado com 16 dias é recusado", async ({ nota }) => {
    consultaA = await prepararAtendimento(pacA, nota);
    const r = await api("PUT", `/consultas/${consultaA}/prontuario`, tkMed, { queixa: "tosse", diagnostico: "Resfriado comum", conduta: "repouso", atestadoDias: 16 });
    const c = await Consulta.findById(consultaA);
    return passouSe(r.status === 400 && !c.prontuario,
      `Prontuário recusado com 400 ("${r.dados.erro}"); nada foi salvo.`,
      `API respondeu ${r.status}; prontuário gravado: ${c.prontuario ? "sim" : "não"}. Esperado: 400 e nada salvo.`);
  });
  await caso("CT-061", "Atestado com −1 dia é recusado", async () => {
    if (!consultaA) return { situacao: "Bloqueado", obtido: "Não executado: sem consulta em atendimento (falha no CT-059)." };
    const r = await api("PUT", `/consultas/${consultaA}/prontuario`, tkMed, { queixa: "tosse", diagnostico: "Resfriado comum", conduta: "repouso", atestadoDias: -1 });
    const c = await Consulta.findById(consultaA);
    return passouSe(r.status === 400,
      `Prontuário recusado com 400 ("${r.dados.erro}").`,
      `Prontuário com atestadoDias = -1 aceito com ${r.status}; no banco ficou gravado atestadoDias = ${c.prontuario && c.prontuario.atestadoDias}. Esperado: 400 (RN13: inteiro de 0 a 15).`);
  });
  await caso("CT-060", "Atestado com 15 dias é aceito", async () => {
    if (!consultaA) return { situacao: "Bloqueado", obtido: "Não executado: sem consulta em atendimento (falha no CT-059)." };
    const r = await api("PUT", `/consultas/${consultaA}/prontuario`, tkMed, { queixa: "tosse", anamnese: "tosse há 3 dias", diagnostico: "Resfriado comum", conduta: "repouso", atestadoDias: 15,
      prescricao: [{ medicamento: "Paracetamol 750 mg", posologia: "1 comprimido de 6/6 h por 3 dias" }] });
    const c = await Consulta.findById(consultaA);
    const f = await api("PATCH", `/consultas/${consultaA}/finalizar`, tkMed);
    return passouSe(r.status === 200 && c.prontuario.atestadoDias === 15,
      `Prontuário salvo com 200 e 15 dias de atestado no banco. A consulta foi finalizada em seguida (${f.status}, status ${f.dados.status}) para os casos de PDF.`,
      `API respondeu ${r.status}; atestado gravado: ${c.prontuario && c.prontuario.atestadoDias}. Esperado: 200 e 15.`);
  });
  await caso("CT-063", "Comprovante e receita trazem os dados exigidos", async ({ nota }) => {
    if (!consultaA) return { situacao: "Bloqueado", obtido: "Não executado: consulta realizada não disponível." };
    const c = await Consulta.findById(consultaA);
    const rc = await api("GET", `/consultas/${consultaA}/comprovante.pdf`, tkMed);
    const rr = await api("GET", `/consultas/${consultaA}/receita.pdf`, tkMed);
    if (rc.bin) fs.writeFileSync(path.join(SAIDA, "CT-063-comprovante.pdf"), rc.bin);
    if (rr.bin) fs.writeFileSync(path.join(SAIDA, "CT-063-receita.pdf"), rr.bin);
    const tc = rc.bin ? textoDoPdf(rc.bin) : "", tr = rr.bin ? textoDoPdf(rr.bin) : "";
    const dataEsperada = fmt(c.inicio);
    const [dEsp, hEsp] = dataEsperada.split(" ");
    const comVirgula = `${dEsp}, ${hEsp}`;
    const temData = t => t.includes(dataEsperada) || t.includes(comVirgula);
    const checar = (t, rotulo, itens) => itens.map(([nome, ok]) => `${rotulo} · ${nome}: ${ok(t) ? "presente" : "AUSENTE"}`);
    const itens = [
      ...checar(tc, "Comprovante", [["cabeçalho da clínica", t => t.includes("Clínica MedAgenda")], ["nome do paciente", t => t.includes(pacA.nome)], [`data ${dataEsperada}`, t => temData(t)]]),
      ...checar(tr, "Receita", [["cabeçalho da clínica", t => t.includes("Clínica MedAgenda")], ["nome do paciente", t => t.includes(pacA.nome)], ["nome da médica", t => t.includes("Helena Costa")], ["CRM", t => t.includes("CRM/PB 10234")], ["prescrição", t => t.includes("Paracetamol 750 mg")], [`data ${dataEsperada}`, t => temData(t)]]),
    ];
    if (!tc && !tr) nota("Não foi possível extrair o texto dos PDFs; confira os arquivos visualmente.");
    nota("PDFs salvos em evidencias-joao/CT-063-comprovante.pdf e CT-063-receita.pdf.");
    const soVirgula = (tc + tr).includes(comVirgula) && !(tc + tr).includes(dataEsperada);
    if (soVirgula) nota(`A data aparece nos PDFs como "${comVirgula}" (com vírgula), e não no formato "dd/mm/aaaa hh:mm" pedido pela RN19.`);
    const ok = rc.status === 200 && rr.status === 200 && itens.every(i => i.endsWith("presente")) && !soVirgula;
    return passouSe(ok,
      `Comprovante (200) e receita (200) gerados em PDF. Conferência do texto: ${itens.join("; ")}.`,
      `Comprovante ${rc.status}, receita ${rr.status}. Conferência: ${itens.join("; ")}.`);
  });
  await caso("CT-064", "Receita não é emitida para consulta sem prescrição", async ({ nota }) => {
    const idB = await prepararAtendimento(pacB, nota);
    await api("PUT", `/consultas/${idB}/prontuario`, tkMed, { queixa: "check-up", diagnostico: "Paciente hígido", conduta: "exames de rotina", atestadoDias: 0 });
    const f = await api("PATCH", `/consultas/${idB}/finalizar`, tkMed);
    const r = await api("GET", `/consultas/${idB}/receita.pdf`, tkMed);
    return passouSe(f.status === 200 && (r.status === 422 || r.status === 404) && !r.bin,
      `Consulta finalizada sem prescrição (${f.status}); pedido da receita recusado com ${r.status} ("${r.dados.erro}"); nenhum PDF gerado (interpretação I-04: 404 ou 422).`,
      `Finalizar ${f.status}; receita ${r.status}${r.bin ? " (PDF gerado)" : ""}. Esperado: 422 ou 404 sem PDF.`);
  });
  await caso("CT-065", "Atestado não é emitido para consulta ainda não realizada", async () => {
    const c = await Consulta.findOne({ paciente: ana._id, status: "AGENDADA", inicio: { $gt: new Date() } }).sort({ inicio: 1 });
    const ra = await api("GET", `/consultas/${c._id}/atestado.pdf`, tkAdmin);
    const rc = await api("GET", `/consultas/${c._id}/comprovante.pdf`, tkAdmin);
    if (rc.bin) fs.writeFileSync(path.join(SAIDA, "CT-065-comprovante.pdf"), rc.bin);
    return passouSe((ra.status === 422 || ra.status === 404) && !ra.bin && rc.status === 200 && rc.tipo.includes("pdf"),
      `Consulta da Ana em ${fmt(c.inicio)} (AGENDADA): atestado recusado com ${ra.status} ("${ra.dados.erro}"); comprovante baixado com 200 (application/pdf, ${rc.bin ? rc.bin.length : 0} bytes).`,
      `Atestado ${ra.status}; comprovante ${rc.status}. Esperado: atestado 422/404 e comprovante 200.`);
  });

  // ---------- relatório ----------
  const ordem = r => Number(r.id.slice(3));
  resultados.sort((a, b) => ordem(a) - ordem(b));
  const cont = s => resultados.filter(r => r.situacao === s).length;
  let md = `# Resultados dos casos de teste do João\n\nExecução: ${fmt(execucao)} (${DIAS[execucao.getDay()]}), horário de Brasília. Ambiente: ${process.env.AMBIENTE || "MedAgenda em Docker (zip do professor)"}, seed restaurado no início; casos executados via API (http://localhost:3000/api) pelo script testes-joao.js, com conferência no banco.\n\n`;
  md += `Resumo: ${resultados.length} casos · ${cont("Passou")} passaram · ${cont("Falhou")} falharam · ${cont("Bloqueado")} bloqueados.\n\n`;
  for (const r of resultados) {
    md += `## ${r.id} · ${r.titulo}\n\n- Resultado obtido: ${r.data} · ${r.obtido}${r.notas.length ? " " + r.notas.join(" ") : ""}\n- Situação: ${r.situacao}\n- Evidência: evidencias-joao/${r.id}.txt\n\n`;
  }
  fs.writeFileSync(path.join(SAIDA, "RESULTADOS.md"), md);
  fs.writeFileSync(path.join(SAIDA, "resultados.json"), JSON.stringify({ execucao: execucao.toISOString(), resultados }, null, 2));
  console.log(`\nResumo: ${resultados.length} casos · ${cont("Passou")} passaram · ${cont("Falhou")} falharam · ${cont("Bloqueado")} bloqueados`);
  console.log(`Relatório: ${SAIDA}/RESULTADOS.md`);
  await mongoose.disconnect();
})().catch(async e => { console.error("Erro geral:", e); try { await mongoose.disconnect(); } catch {} process.exit(1); });
