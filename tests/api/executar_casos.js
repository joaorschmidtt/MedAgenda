const { execSync, execFileSync } = require("child_process");
const fs = require("fs");
const API = "http://localhost:3000/api";
// Pasta do MedAgenda (onde fica o docker-compose.yml) e prefixo do docker (ex.: DOCKER="sudo docker")
const MEDAGENDA_DIR = process.env.MEDAGENDA_DIR || "../medagenda";
const DOCKER = process.env.DOCKER || "docker";
const DC = "cd " + MEDAGENDA_DIR + " && " + DOCKER + " compose";
const mongo = js => execFileSync("sh", ["-c", DC + " exec -T mongo mongosh medagenda --quiet --eval \"$0\"", js], { encoding: "utf8" }).trim();
const results = [];
let cur = null;
async function call(method, path, { token, body, raw } = {}) {
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (body !== undefined || raw !== undefined) headers["Content-Type"] = "application/json";
  const t0 = Date.now();
  const r = await fetch(API + path, { method, headers, body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined });
  const ct = r.headers.get("content-type") || "";
  let data = null;
  if (ct.includes("json")) data = await r.json(); else { const b = await r.arrayBuffer(); data = "<" + ct + " " + b.byteLength + " bytes>"; }
  const rec = { method, path, status: r.status, ms: Date.now() - t0, req: raw !== undefined ? raw : body, res: data };
  if (cur) cur.calls.push(rec);
  return rec;
}
const login = async (email, senha) => (await call("POST", "/auth/login", { body: { email, senha } })).res.token;
function tc(id, titulo) { cur = { id, titulo, inicio: new Date().toISOString(), calls: [], checks: [] }; results.push(cur); }
function check(desc, ok, obtido) { cur.checks.push({ desc, ok: !!ok, obtido }); }
const short = o => JSON.stringify(o).slice(0, 160);

(async () => {
  execSync(DC + " exec -T api npm run seed", { stdio: "ignore" });
  const S = {};
  cur = null;
  S.admin = await login("admin@medagenda.dev", "Admin@2026");
  S.sec = await login("joana.lima@medagenda.dev", "Secretaria@2026");
  S.helena = await login("helena.costa@medagenda.dev", "Medico@2026");
  S.ricardo = await login("ricardo.alves@medagenda.dev", "Medico@2026");
  S.ana = await login("ana.souza@email.dev", "Paciente@2026");
  S.carlos = await login("carlos.lima@email.dev", "Paciente@2026");
  const users = (await call("GET", "/usuarios", { token: S.admin })).res;
  const uid = e => users.find(u => u.email === e)._id;
  const pacientes = (await call("GET", "/pacientes", { token: S.admin })).res;
  const pid = n => pacientes.find(p => p.nome.startsWith(n))._id;
  const adminId = uid("admin@medagenda.dev");
  const consultas = (await call("GET", "/consultas?ordem=desc", { token: S.admin })).res;
  const anaPid = pid("Ana");

  // CT-001
  tc("CT-001", "Login com credenciais válidas retorna token JWT");
  let r = await call("POST", "/auth/login", { body: { email: "joana.lima@medagenda.dev", senha: "Secretaria@2026" } });
  check("200 + token + usuario sem senhaHash", r.status === 200 && r.res.token && !("senhaHash" in r.res.usuario), r.status + " perfil=" + (r.res.usuario||{}).perfil + " senhaHash? " + ("senhaHash" in (r.res.usuario||{})));
  // CT-002
  tc("CT-002", "Login com senha incorreta é recusado");
  r = await call("POST", "/auth/login", { body: { email: "joana.lima@medagenda.dev", senha: "Errada@2026" } });
  check("401 E-mail ou senha inválidos", r.status === 401, r.status + " " + short(r.res));
  // CT-003
  tc("CT-003", "Login com e-mail em maiúsculas (RN02)");
  r = await call("POST", "/auth/login", { body: { email: "JOANA.LIMA@MEDAGENDA.DEV", senha: "Secretaria@2026" } });
  check("200 com token", r.status === 200 && !!r.res.token, r.status);
  // CT-004
  tc("CT-004", "Login sem e-mail ou sem senha");
  r = await call("POST", "/auth/login", { body: { email: "", senha: "" } });
  check("vazio → 400", r.status === 400, r.status + " " + short(r.res));
  r = await call("POST", "/auth/login", { body: { email: "joana.lima@medagenda.dev" } });
  check("sem senha → 400", r.status === 400, r.status + " " + short(r.res));
  // CT-005
  tc("CT-005", "Conta desativada (pedro.santos) não consegue entrar (RN04)");
  r = await call("POST", "/auth/login", { body: { email: "pedro.santos@medagenda.dev", senha: "Secretaria@2026" } });
  check("login recusado (401/403), sem token", r.status !== 200 && !r.res.token, r.status + " token? " + !!r.res.token);
  if (r.res.token) { const r2 = await call("GET", "/pacientes", { token: r.res.token }); check("token da conta desativada não acessa a API", r2.status === 401 || r2.status === 403, "GET /pacientes → " + r2.status + " (" + (Array.isArray(r2.res) ? r2.res.length + " fichas" : short(r2.res)) + ")"); }
  // CT-006
  tc("CT-006", "Administrador não pode desativar a própria conta (RN04)");
  r = await call("PATCH", "/usuarios/" + adminId + "/ativo", { token: S.admin, body: { ativo: false } });
  check("422", r.status === 422, r.status + " " + short(r.res));
  // CT-007
  tc("CT-007", "Admin cria conta de secretária válida (RF02/RN01)");
  r = await call("POST", "/usuarios", { token: S.admin, body: { nome: "Bruna Teste", email: "bruna.teste@medagenda.dev", senha: "Teste@2026", perfil: "SECRETARIA" } });
  check("201 sem senhaHash", r.status === 201 && !("senhaHash" in r.res), r.status + " id=" + r.res._id);
  const brunaId = r.res._id;
  r = await call("POST", "/auth/login", { body: { email: "bruna.teste@medagenda.dev", senha: "Teste@2026" } });
  check("nova conta consegue logar", r.status === 200, r.status);
  // CT-008
  tc("CT-008", "Não é possível criar outro administrador (RN01)");
  r = await call("POST", "/usuarios", { token: S.admin, body: { nome: "Outro Admin", email: "admin2@medagenda.dev", senha: "Admin@2027", perfil: "ADMIN" } });
  check("recusado (400/422), nenhuma conta criada", (r.status === 400 || r.status === 422), r.status + " " + short(r.res));
  check("banco: só 1 ADMIN", mongo("db.usuarios.countDocuments({perfil:'ADMIN'})") === "1", "ADMINs=" + mongo("db.usuarios.countDocuments({perfil:'ADMIN'})"));
  // CT-009
  tc("CT-009", "E-mail já cadastrado com letras maiúsculas é recusado (RN02)");
  r = await call("POST", "/usuarios", { token: S.admin, body: { nome: "Joana Dup", email: "Joana.Lima@MedAgenda.dev", senha: "Teste@2026", perfil: "SECRETARIA" } });
  check("409", r.status === 409, r.status + " " + short(r.res));
  // CT-010
  tc("CT-010", "Senha na criação: valor limite 7 x 8 caracteres (RN03)");
  r = await call("POST", "/usuarios", { token: S.admin, body: { nome: "Limite Sete", email: "limite7@medagenda.dev", senha: "Abcdef1", perfil: "SECRETARIA" } });
  check("7 caracteres (Abcdef1) → 400", r.status === 400, r.status + " " + short(r.res));
  r = await call("POST", "/usuarios", { token: S.admin, body: { nome: "Limite Oito", email: "limite8@medagenda.dev", senha: "Abcdef12", perfil: "SECRETARIA" } });
  check("8 caracteres (Abcdef12) → 201", r.status === 201, r.status);
  // CT-011
  tc("CT-011", "Senha sem maiúscula, sem minúscula ou sem número (RN03)");
  for (const s of ["abcdefg1", "ABCDEFG1", "Abcdefgh"]) {
    r = await call("POST", "/usuarios", { token: S.admin, body: { nome: "Classe Senha", email: "classe." + s.toLowerCase() + "@medagenda.dev", senha: s, perfil: "SECRETARIA" } });
    check(s + " → 400", r.status === 400, r.status);
  }
  // CT-012
  tc("CT-012", "Redefinição de senha pelo administrador (RN03)");
  r = await call("POST", "/usuarios/" + brunaId + "/senha", { token: S.admin, body: { novaSenha: "fraca" } });
  check("senha fraca → 400", r.status === 400, r.status + " " + short(r.res));
  r = await call("POST", "/usuarios/" + brunaId + "/senha", { token: S.admin, body: { novaSenha: "NovaSenha1" } });
  check("senha forte → 204", r.status === 204, r.status);
  r = await call("POST", "/auth/login", { body: { email: "bruna.teste@medagenda.dev", senha: "NovaSenha1" } });
  check("login com a nova senha → 200", r.status === 200, r.status);
  // CT-013
  tc("CT-013", "Troca da própria senha exige a senha atual correta (RN03)");
  const tokB = r.res.token;
  r = await call("PUT", "/perfil/senha", { token: tokB, body: { senhaAtual: "Errada123", novaSenha: "Outra@2026" } });
  check("senha atual errada → 400 'Senha atual incorreta'", r.status === 400, r.status + " " + short(r.res));
  // CT-014
  tc("CT-014", "Troca da própria senha com nova senha fraca (RN03)");
  r = await call("PUT", "/perfil/senha", { token: tokB, body: { senhaAtual: "NovaSenha1", novaSenha: "abc" } });
  check("nova senha 'abc' recusada (400)", r.status === 400, r.status + " " + short(r.res));
  r = await call("POST", "/auth/login", { body: { email: "bruna.teste@medagenda.dev", senha: "abc" } });
  check("login com 'abc' NÃO deve funcionar", r.status !== 200, "login com 'abc' → " + r.status);

  // CT-054
  tc("CT-054", "Médico tenta iniciar atendimento de consulta de outro médico (RN11/RN13)");
  const hid = uid("helena.costa@medagenda.dev");
  const cHel = consultas.find(c => c.medico._id === hid && ["AGENDADA","CONFIRMADA"].includes(c.status));
  mongo("db.consultas.updateOne({_id:ObjectId('" + cHel._id + "')},{$set:{status:'CONFIRMADA'}})");
  r = await call("PATCH", "/consultas/" + cHel._id + "/iniciar", { token: S.ricardo });
  check("403 e status continua CONFIRMADA", r.status === 403, r.status + " " + short(r.res));
  check("banco: status inalterado", mongo("db.consultas.findOne({_id:ObjectId('" + cHel._id + "')}).status") === "CONFIRMADA", mongo("db.consultas.findOne({_id:ObjectId('" + cHel._id + "')}).status"));

  // preparar consultas da Ana para cancelamento (ajuste de data no banco: dado de teste)
  const anaFut = consultas.filter(c => c.paciente._id === anaPid && ["AGENDADA","CONFIRMADA"].includes(c.status) && new Date(c.inicio) > new Date());
  const setInicio = (id, ms) => { const d = new Date(Date.now() + ms); mongo("db.consultas.updateOne({_id:ObjectId('" + id + "')},{$set:{inicio:new Date('" + d.toISOString() + "'),fim:new Date('" + new Date(d.getTime()+30*60000).toISOString() + "')}})"); return d; };
  const H = 3600000, M = 60000;
  // CT-055
  tc("CT-055", "Paciente cancela a própria consulta com 24h05 de antecedência, com motivo (RN12/RF07)");
  let d = setInicio(anaFut[0]._id, 24*H + 5*M);
  r = await call("PATCH", "/consultas/" + anaFut[0]._id + "/cancelar", { token: S.ana, body: { motivo: "Viagem de trabalho" } });
  check("200, status CANCELADA, motivo salvo", r.status === 200 && r.res.status === "CANCELADA" && r.res.motivoCancelamento === "Viagem de trabalho", r.status + " status=" + r.res.status + " motivo=" + r.res.motivoCancelamento + " (consulta em " + d.toISOString() + ")");
  // CT-056
  tc("CT-056", "Paciente tenta cancelar com 23h55 de antecedência (RN12, valor limite)");
  d = setInicio(anaFut[1]._id, 23*H + 55*M);
  r = await call("PATCH", "/consultas/" + anaFut[1]._id + "/cancelar", { token: S.ana, body: { motivo: "Imprevisto" } });
  check("422 e status inalterado", r.status === 422, r.status + " status=" + (r.res.status||"") + " " + short(r.res.erro||""));
  // CT-057
  tc("CT-057", "Cancelamento sem informar o motivo (RF07)");
  const cSec = consultas.find(c => c.paciente._id !== anaPid && ["AGENDADA","CONFIRMADA"].includes(c.status) && new Date(c.inicio) > new Date(Date.now()+48*H));
  r = await call("PATCH", "/consultas/" + cSec._id + "/cancelar", { token: S.sec, body: {} });
  check("recusado (400) por falta de motivo", r.status === 400, r.status + " status=" + (r.res.status||"") + " motivo='" + (r.res.motivoCancelamento||"") + "'");
  // CT-058
  tc("CT-058", "Recepção cancela consulta a menos de 24h, com motivo (RN12)");
  d = setInicio(anaFut[2]._id, 5*H);
  r = await call("PATCH", "/consultas/" + anaFut[2]._id + "/cancelar", { token: S.sec, body: { motivo: "Paciente ligou avisando" } });
  check("200 CANCELADA", r.status === 200 && r.res.status === "CANCELADA", r.status + " status=" + r.res.status);

  // CT-062
  tc("CT-062", "Secretária não pode ver prontuário (matriz 1.3.1 / RNF02)");
  const cReal = consultas.find(c => c.status === "REALIZADA");
  r = await call("GET", "/consultas/" + cReal._id, { token: S.sec });
  const pr = r.res && r.res.prontuario;
  check("403 ou resposta sem prontuário", r.status === 403 || !pr, r.status + " prontuario=" + (pr ? "PRESENTE (diagnostico: " + pr.diagnostico + ")" : "ausente"));
  r = await call("GET", "/consultas/" + cReal._id + "/receita.pdf", { token: S.sec });
  check("receita.pdf → 403", r.status === 403, r.status);

  // CT-078
  tc("CT-078", "Matriz: criar contas é exclusivo do administrador (RN01)");
  r = await call("POST", "/usuarios", { token: S.sec, body: { nome: "Med Novo", email: "med.novo@medagenda.dev", senha: "Medico@2027", perfil: "MEDICO", crm: "CRM/PB 12345", especialidade: "Dermatologia", valorConsulta: 300, duracaoConsulta: 30, agenda: [{ diaSemana: 1, inicio: "08:00", fim: "12:00" }] } });
  check("secretária cria médico → 403", r.status === 403, r.status);
  r = await call("POST", "/usuarios", { token: S.helena, body: { nome: "X Y Z", email: "xyz@medagenda.dev", senha: "Teste@2026", perfil: "SECRETARIA" } });
  check("médico cria secretária → 403", r.status === 403, r.status);
  r = await call("POST", "/usuarios", { token: S.ana, body: { nome: "X Y Z", email: "xyz2@medagenda.dev", senha: "Teste@2026", perfil: "SECRETARIA" } });
  check("paciente cria secretária → 403", r.status === 403, r.status);
  r = await call("POST", "/usuarios", { token: S.sec, body: { nome: "Miguel Conta", email: "miguel.conta@email.dev", senha: "Paciente@2027", perfil: "PACIENTE", pacienteId: pid("Miguel") } });
  check("secretária cria conta de PACIENTE → 403", r.status === 403, r.status + " " + short(r.res.erro || r.res.email));
  // CT-079
  tc("CT-079", "Matriz: editar, ativar/desativar e redefinir senha de contas só pelo admin");
  const joanaId = uid("joana.lima@medagenda.dev");
  r = await call("PUT", "/usuarios/" + uid("ricardo.alves@medagenda.dev"), { token: S.sec, body: { valorConsulta: 1 } }); check("secretária edita médico → 403", r.status === 403, r.status);
  r = await call("PATCH", "/usuarios/" + uid("pedro.santos@medagenda.dev") + "/ativo", { token: S.sec, body: { ativo: true } }); check("secretária reativa pedro → 403", r.status === 403, r.status);
  r = await call("POST", "/usuarios/" + joanaId + "/senha", { token: S.helena, body: { novaSenha: "Hack@2026x" } }); check("médico redefine senha → 403", r.status === 403, r.status);
  r = await call("GET", "/usuarios", { token: S.ana }); check("paciente lista contas → 403", r.status === 403, r.status);
  // CT-080
  tc("CT-080", "Matriz: cadastrar/editar ficha de paciente (admin e secretária sim; médico e paciente não)");
  const ficha = { nome: "Paciente Matriz", cpf: "529.982.247-25", dataNascimento: "1990-05-10", telefone: "(83) 99999-1234" };
  r = await call("POST", "/pacientes", { token: S.helena, body: ficha }); check("médico → 403", r.status === 403, r.status);
  r = await call("POST", "/pacientes", { token: S.ana, body: ficha }); check("paciente → 403", r.status === 403, r.status);
  r = await call("PUT", "/pacientes/" + anaPid, { token: S.helena, body: { telefone: "(83) 90000-0000" } }); check("médico edita ficha → 403", r.status === 403, r.status);
  r = await call("POST", "/pacientes", { token: S.sec, body: ficha }); check("secretária → 201", r.status === 201, r.status);
  // CT-081
  tc("CT-081", "Matriz: ver fichas (médico só dos seus pacientes; paciente só a própria)");
  const rid = uid("ricardo.alves@medagenda.dev");
  const pacRic = new Set(consultas.filter(c => c.medico._id === rid).map(c => c.paciente._id));
  const semRic = pacientes.find(p => !pacRic.has(p._id));
  r = await call("GET", "/pacientes/" + semRic._id, { token: S.ricardo }); check("Dr. Ricardo abre ficha de " + semRic.nome + " (sem consulta com ele) → 403", r.status === 403, r.status);
  r = await call("GET", "/pacientes", { token: S.ricardo }); check("lista do médico só com pacientes dele", Array.isArray(r.res) && r.res.every(p => pacRic.has(p._id)), r.status + " " + (Array.isArray(r.res) ? r.res.length : "?") + " fichas");
  r = await call("GET", "/pacientes", { token: S.ana }); check("paciente lista fichas → 403", r.status === 403, r.status);
  r = await call("GET", "/pacientes/eu", { token: S.ana }); check("/pacientes/eu → própria ficha", r.status === 200 && r.res._id === anaPid, r.status + " " + r.res.nome);
  // CT-082
  tc("CT-082", "Matriz: paciente só vê as próprias consultas");
  const carlosPid = pid("Carlos");
  const cCarlos = consultas.find(c => c.paciente._id === carlosPid);
  r = await call("GET", "/consultas/" + cCarlos._id, { token: S.ana }); check("Ana abre consulta do Carlos → 403", r.status === 403, r.status);
  r = await call("GET", "/consultas?pacienteId=" + carlosPid, { token: S.ana });
  check("Ana lista consultas com ?pacienteId=<Carlos> → só as dela ou 403", r.status === 403 || (Array.isArray(r.res) && r.res.every(c => c.paciente._id === anaPid)), r.status + " " + (Array.isArray(r.res) ? r.res.length + " consultas, de: " + [...new Set(r.res.map(c => c.paciente.nome))].join(", ") : ""));
  r = await call("GET", "/consultas?medicoId=" + hid, { token: S.ricardo });
  check("Dr. Ricardo lista com ?medicoId=<Helena> → só as dele", Array.isArray(r.res) && r.res.every(c => c.medico._id === rid), r.status + " " + (Array.isArray(r.res) ? r.res.length : "?") + " consultas");
  // CT-083
  tc("CT-083", "Matriz: médico não agenda consulta; paciente agenda só para si");
  const prox = new Date(); prox.setDate(prox.getDate() + ((1 + 7 - prox.getDay()) % 7 || 7)); prox.setHours(9, 0, 0, 0);
  r = await call("POST", "/consultas", { token: S.helena, body: { pacienteId: anaPid, medicoId: hid, inicio: prox.toISOString() } }); check("médico agenda → 403", r.status === 403, r.status);
  r = await call("POST", "/consultas", { token: S.carlos, body: { pacienteId: anaPid, medicoId: hid, inicio: new Date(prox.getTime() + 30*M).toISOString() } });
  check("Carlos envia pacienteId da Ana → consulta criada para o próprio Carlos (ou recusada)", r.status !== 201 || r.res.paciente._id === carlosPid, r.status + " paciente=" + (r.res.paciente ? r.res.paciente.nome : short(r.res)));
  // CT-084
  tc("CT-084", "Matriz: confirmar consulta e registrar falta (só admin e secretária)");
  const cAg = consultas.find(c => c.status === "AGENDADA" && new Date(c.inicio) > new Date() && c.medico._id === hid && c._id !== cHel._id);
  r = await call("PATCH", "/consultas/" + cAg._id + "/confirmar", { token: S.helena }); check("médico confirma → 403", r.status === 403, r.status);
  const cAna = consultas.find(c => c.paciente._id === anaPid && c.status === "AGENDADA");
  if (cAna) { r = await call("PATCH", "/consultas/" + cAna._id + "/confirmar", { token: S.ana }); check("paciente confirma a própria → 403", r.status === 403, r.status); }
  r = await call("PATCH", "/consultas/" + cAg._id + "/falta", { token: S.helena }); check("médico registra falta → 403", r.status === 403, r.status);
  r = await call("PATCH", "/consultas/" + cAg._id + "/confirmar", { token: S.sec }); check("secretária confirma → 200", r.status === 200 && r.res.status === "CONFIRMADA", r.status + " " + r.res.status);
  // CT-085
  tc("CT-085", "Matriz: relatórios (financeiro só admin; consultas sem paciente; médico só o próprio)");
  const per = "inicio=2026-10-01&fim=2026-12-31";
  r = await call("GET", "/relatorios/financeiro?" + per, { token: S.sec }); check("secretária financeiro → 403", r.status === 403, r.status);
  r = await call("GET", "/relatorios/financeiro?" + per, { token: S.helena }); check("médico financeiro → 403", r.status === 403, r.status);
  r = await call("GET", "/relatorios/consultas?" + per, { token: S.ana }); check("paciente relatório de consultas → 403", r.status === 403, r.status);
  r = await call("GET", "/relatorios/financeiro?" + per, { token: S.admin }); check("admin financeiro → 200", r.status === 200, r.status);
  r = await call("GET", "/relatorios/consultas?" + per + "&medicoId=" + rid, { token: S.helena }); const rHelAdm = await call("GET", "/relatorios/consultas?" + per + "&medicoId=" + hid, { token: S.admin });
  const rRicAdm = await call("GET", "/relatorios/consultas?" + per + "&medicoId=" + rid, { token: S.admin });
  check("Dra. Helena pede relatório do Dr. Ricardo → recebe só os dados dela (ou 403)", r.status === 403 || (r.res.total === rHelAdm.res.total && r.res.total !== rRicAdm.res.total), r.status + " total=" + r.res.total + " (Helena=" + rHelAdm.res.total + ", Ricardo=" + rRicAdm.res.total + ")");

  // CT-088
  tc("CT-088", "Padrão de códigos de erro da API (RNF01)");
  r = await call("GET", "/consultas"); check("sem token → 401", r.status === 401, r.status + " " + short(r.res));
  r = await call("GET", "/consultas", { token: "abc.def.ghi" }); check("token inválido → 401", r.status === 401, r.status + " " + short(r.res));
  const expirado = execSync(DC + " exec -T api node -e \"console.log(require('jsonwebtoken').sign({sub:'x',perfil:'ADMIN'},'" + (process.env.JWT_SECRET || "troque-este-segredo") + "',{expiresIn:-10}))\"", { encoding: "utf8" }).trim();
  r = await call("GET", "/consultas", { token: expirado }); check("token expirado → 401 'Sessão expirada'", r.status === 401, r.status + " " + short(r.res));
  r = await call("GET", "/consultas/123", { token: S.admin }); check("id malformado → 404", r.status === 404, r.status + " " + short(r.res));
  r = await call("GET", "/consultas/6b18aaaaaaaaaaaaaaaaaaaa", { token: S.admin }); check("id inexistente → 404", r.status === 404, r.status);
  r = await call("GET", "/rota-que-nao-existe", { token: S.admin }); check("rota inexistente → 404", r.status === 404, r.status);
  r = await call("POST", "/usuarios", { token: S.admin, body: { nome: "Bruna Dup", email: "bruna.teste@medagenda.dev", senha: "Teste@2026", perfil: "SECRETARIA" } }); check("e-mail repetido → 409", r.status === 409, r.status);
  // CT-089
  tc("CT-089", "JSON malformado no corpo é recusado sem expor detalhes internos (RNF01/RNF02)");
  r = await call("POST", "/auth/login", { raw: '{"email":"joana.lima@medagenda.dev","senha":' });
  check("400 'JSON inválido' sem stack trace", r.status === 400 && !JSON.stringify(r.res).match(/at |stack|SyntaxError|node_modules/), r.status + " " + short(r.res));
  r = await call("POST", "/pacientes", { token: S.sec, raw: "{nome: 'sem aspas'}" });
  check("POST /pacientes com JSON quebrado → 400", r.status === 400, r.status + " " + short(r.res));
  // CT-090
  tc("CT-090", "Senha guardada só como hash e nunca retornada; token expira em 8h (RNF02)");
  const doc = mongo("const u=db.usuarios.findOne({email:'joana.lima@medagenda.dev'}); print(JSON.stringify({campos:Object.keys(u),hash:u.senhaHash.slice(0,7)+'…',len:u.senhaHash.length}))");
  const dj = JSON.parse(doc);
  check("banco: senhaHash bcrypt ($2a$10$/$2b$10$, 60 chars) e sem campo 'senha'", /^\$2[aby]\$10\$/.test(dj.hash) && dj.len === 60 && !dj.campos.includes("senha"), doc);
  const comTexto = mongo("db.usuarios.countDocuments({senhaHash:{$in:['Secretaria@2026','Medico@2026','Paciente@2026','Admin@2026']}})");
  check("nenhuma senha em texto puro no banco", comTexto === "0", "contas com senha em texto puro: " + comTexto);
  r = await call("GET", "/usuarios", { token: S.admin }); check("GET /usuarios sem senhaHash", r.res.every(u => !("senhaHash" in u)), r.res.length + " contas, alguma com senhaHash? " + r.res.some(u => "senhaHash" in u));
  r = await call("GET", "/perfil", { token: S.sec }); check("GET /perfil sem senhaHash", !("senhaHash" in r.res), "campos: " + Object.keys(r.res).join(","));
  const pl = JSON.parse(Buffer.from(S.sec.split(".")[1], "base64url").toString());
  check("exp - iat = 28800 s (8 h)", pl.exp - pl.iat === 28800, "exp-iat=" + (pl.exp - pl.iat) + " s");

  cur = null;
  fs.writeFileSync("resultados-casos.json", JSON.stringify(results, null, 1));
  for (const t of results) { const ok = t.checks.every(c => c.ok); console.log((ok ? "PASSOU " : "FALHOU ") + t.id + " " + t.titulo); for (const c of t.checks) console.log("   " + (c.ok ? "ok " : "XX ") + c.desc + " :: " + c.obtido); }
})().catch(e => { console.error("ERRO", e); process.exit(1); });

