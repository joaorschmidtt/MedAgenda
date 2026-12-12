# Testes de carga e stress do MedAgenda (JMeter)

Parte D da Entrega 2 · Teste de Software 2026.2 · UNIFACISA
Responsável: Kleidson Almeida Santos

Os testes seguem o guia da seção 3.6 do documento da disciplina e verificam o **RNF03**:
a consulta de horários livres e a agenda do dia devem ter **p95 abaixo de 800 ms** e
**menos de 1% de erros** com 50 usuários simultâneos.

## Conteúdo da pasta

```
jmeter/
├── usuarios.csv              contas usadas pelos usuários virtuais (8 contas, sem admin e sem pedro)
├── teste-1usuario.jmx        teste de fumaça: o mesmo roteiro com 1 usuário por 20 s (passo 6)
├── carga.jmx                 teste de carga: 50 usuários, ramp-up 60 s, 5 min, pausa de 1 a 3 s
├── stress.jmx                teste de stress: degraus de 2 min 50 → 100 → 200 → 400 → 600 → ... → 2000 e 3 min de recuperação com 50
├── stress-ate-800.jmx        primeira rodada de stress: 50 → 800 e recuperação (não houve ruptura, por isso o stress.jmx continua subindo)
├── resumo_jtl.py             gera as tabelas de resultados a partir dos .jtl
├── resultados/
│   ├── teste-1usuario.jtl    passo 6 (1 usuário, 20 s)
│   ├── carga.jtl             passo 7
│   ├── stress.jtl            passo 10 (até 2000 usuários)
│   ├── stress-ate-800.jtl    primeira rodada de stress (até 800 usuários)
│   ├── resumo-carga.md       saída do resumo_jtl.py (uma linha por requisição)
│   ├── resumo-stress.md      saída do resumo_jtl.py --degraus (uma linha por degrau)
│   ├── resumo-stress-ate-800.md
│   ├── docker-stats-stress.log         CPU e memória dos contêineres durante o stress (amostra a cada 5 s)
│   └── docker-stats-stress-ate-800.log
├── relatorios/
│   ├── carga/index.html      relatório HTML do teste de carga
│   ├── stress/index.html     relatório HTML do teste de stress
│   └── stress-ate-800/index.html
└── prints/                   figuras usadas no documento (árvore do plano, Statistics, gráficos, docker stats)
```

## Resultados (12/12/2026, máquina de teste: 8 vCPU Intel Xeon, 15 GiB de RAM, Debian 13)

| Teste | Usuários | Resultado |
|---|---|---|
| 1 usuário (passo 6) | 1 | 10 amostras, 0% de erros, todas as requisições com código 200 |
| Carga (RNF03) | 50 | 6.733 amostras, 0% de erros; p95 de 6 ms (05 Horários livres) e 5 ms (06 Agenda do dia): RNF03 atendido |
| Stress | 50 → 2000 | RNF03 atendido até 1.000 usuários; a 1.200 o p95 passa de 800 ms; ruptura a 1.400 usuários (p95 > 5 s) e erros acima de 5% a partir de 1.600 |
| Recuperação | 50 | p95 de 6 ms e 0% de erros logo após a retirada da carga |

Gargalo observado no `docker stats`: o contêiner da API fica em 100% a 116% de CPU (um núcleo, o limite de um processo Node.js)
a partir de 800 usuários, enquanto o MongoDB fica abaixo de 40% de CPU em média. O login (bcrypt) é a requisição mais afetada.

Prints em `prints/`: `arvore-plano-*.png`, `carga-statistics.png`, `stress-1` a `stress-5` (gráficos do passo 11),
`stress-statistics.png`, `stress-errors.png` e `stress-docker-stats-pico.png` (amostra das 11:25:31, 1.800 usuários).

## Roteiro de cada usuário virtual

| # | Requisição | Método e rota |
|---|---|---|
| 01 | Login (uma vez por usuário) | POST /api/auth/login |
| 02 | Painel inicial | GET /api/dashboard |
| 03 | Notificações não lidas | GET /api/notificacoes/contagem |
| 04 | Médicos ativos | GET /api/medicos (sorteia um médico) |
| 05 | Horários livres (RNF03) | GET /api/medicos/{medicoId}/horarios?data=amanhã |
| 06 | Agenda do dia (RNF03) | GET /api/consultas?data=hoje |

Pausa de 1 a 3 s antes de cada requisição (Uniform Random Timer) e asserção de código 200 em todas.

## Como executar

Pré-requisitos: Docker, Java 21 e Apache JMeter 5.6.3.

1. Na pasta do MedAgenda, suba o sistema: `docker compose up --build`
   e confira `http://localhost:3000/api/medicos` → `{"erro":"Faça login para continuar"}`.
2. Antes de cada execução, restaure os dados: `docker compose exec api npm run seed`.
3. Teste de carga (dentro desta pasta):

   ```
   jmeter -n -t carga.jmx -l resultados/carga.jtl -f -e -o relatorios/carga -Jjmeter.reportgenerator.overall_granularity=5000
   ```

4. Teste de stress (deixe `docker stats` aberto em outro terminal):

   ```
   jmeter -n -t stress.jmx -l resultados/stress.jtl -f -e -o relatorios/stress -Jjmeter.reportgenerator.overall_granularity=10000
   ```

5. Tabelas de resultados:

   ```
   python3 resumo_jtl.py resultados/carga.jtl
   python3 resumo_jtl.py resultados/stress.jtl --degraus
   python3 resumo_jtl.py resultados/stress-ate-800.jtl --degraus --ate-800
   ```

6. Abra `relatorios/carga/index.html` e `relatorios/stress/index.html` no navegador.

Critérios usados: RNF03 atendido quando p95 < 800 ms e erros < 1% nas requisições 05 e 06;
ponto de ruptura quando os erros passam de 5% ou o p95 passa de 5 s.
