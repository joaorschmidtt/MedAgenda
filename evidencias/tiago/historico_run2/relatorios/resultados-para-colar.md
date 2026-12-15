## CT-045 — Recepção confirma consulta agendada
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-045.json`

## CT-046 — Médico responsável inicia atendimento no dia correto
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-046.json`

## CT-047 — Finalização de atendimento com diagnóstico altera o status para Realizada
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-047.json`

## CT-048 — Finalização sem diagnóstico é recusada
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-048.json`

## CT-049 — Consulta realizada não pode ser cancelada
- **Resultado obtido:** 14/12/2026 19:50 — Estado persistido: obtido "CANCELADA", esperado "REALIZADA"
+ actual - expected

+ 'CANCELADA'
- 'REALIZADA'
- **Situação:** Falhou
- **Evidência:** `evidencias/CT-049.json`

## CT-050 — Consulta cancelada não pode ser confirmada
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-050.json`

## CT-051 — Médico não pode iniciar atendimento em dia diferente do da consulta
- **Resultado obtido:** 14/12/2026 19:50 — Estado persistido: obtido "EM_ATENDIMENTO", esperado "CONFIRMADA"
+ actual - expected

+ 'EM_ATENDIMENTO'
- 'CONFIRMADA'
- **Situação:** Falhou
- **Evidência:** `evidencias/CT-051.json`

## CT-052 — Falta não pode ser registrada antes do horário marcado
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-052.json`

## CT-053 — Falta registrada depois do horário marcado é aceita
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-053.json`

## CT-066 — Médico e paciente recebem notificações quando uma consulta é agendada
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-066.json`

## CT-067 — Marcar todas as notificações como lidas zera imediatamente o contador
- **Resultado obtido:** 14/12/2026 19:50 — Não lidas na API: obtido 2, esperado 0

2 !== 0

- **Situação:** Falhou
- **Evidência:** `evidencias/CT-067.json`

## CT-068 — Lembrete enviado uma única vez e somente para consultas ativas
- **Resultado obtido:** 14/12/2026 19:50 — Lembretes ativo/cancelado: obtido [1,1], esperado [1,0]
+ actual - expected

  [
    1,
+   1
-   0
  ]
- **Situação:** Falhou
- **Evidência:** `evidencias/CT-068.json`

## CT-069 — Relatório de consultas inclui o dia inicial e o dia final do período
- **Resultado obtido:** 14/12/2026 19:50 — Total inclusivo: obtido 4, esperado 5

4 !== 5

- **Situação:** Falhou
- **Evidência:** `evidencias/CT-069.json`

## CT-070 — Taxas de faltas e cancelamentos seguem as fórmulas oficiais
- **Resultado obtido:** 14/12/2026 19:50 — Taxa de faltas: obtido 0.2, esperado 0.3333333333333333
+ actual - expected

+ 0.2
- 0.3333333333333333
- **Situação:** Falhou
- **Evidência:** `evidencias/CT-070.json`

## CT-071 — Médico visualiza apenas o próprio relatório de consultas
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-071.json`

## CT-072 — Receita, atendimentos e ticket médio corretos e iguais ao PDF
- **Resultado obtido:** 14/12/2026 19:50 — Financeiro (somente realizadas, período inclusivo): obtido [750,3,250], esperado [550,2,275]
+ actual - expected

  [
+   750,
+   3,
+   250
-   550,
-   2,
-   275
  ]
- **Situação:** Falhou
- **Evidência:** `evidencias/CT-072.json`

## CT-073 — Relatório financeiro com período superior a um ano é recusado
- **Resultado obtido:** 14/12/2026 19:50 — HTTP para 1 ano e 1 dia (366 dias em intervalo sem ano bissexto): obtido 200, esperado 400

200 !== 400

- **Situação:** Falhou
- **Evidência:** `evidencias/CT-073.json`

## CT-074 — Mensagens de urgência em letras maiúsculas recebem orientação para ligar ao SAMU 192
- **Resultado obtido:** 14/12/2026 19:50 — Resposta(s) divergente(s): [{"msg":"ESTOU COM DOR NO PEITO","resp":"Não posso avaliar sintomas, indicar diagnósticos ou medicamentos. Para isso, agende uma consulta com um de nossos médicos. Se os sintomas forem intensos ou piorarem, procure atendimento de urgência."}]
- **Situação:** Falhou
- **Evidência:** `evidencias/CT-074.json`

## CT-075 — Assistente virtual não recomenda medicamentos
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-075.json`

## CT-076 — Assistente informa a próxima consulta ativa do paciente
- **Resultado obtido:** 14/12/2026 19:50 — Esperado 16/12/2026 10:00 TIAGO-MXNV88HC-m1, obtido Sua próxima consulta é em 17/12/2026, 10:00, com TIAGO-MXNV88HC-m2 (Cardiologia). Status: confirmada.
- **Situação:** Falhou
- **Evidência:** `evidencias/CT-076.json`

## CT-077 — Datas e horários na interface, notificações e PDFs correspondem ao horário de Brasília
- **Resultado obtido:** 14/12/2026 19:50 — Data/hora 16/12/2026 08:00 não corresponde em todas as fontes
- **Situação:** Falhou
- **Evidência:** `evidencias/CT-077.json`

## CT-086 — Usuário consegue alterar o próprio nome e telefone na página Meu perfil
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-086.json`

## CT-087 — Painel do médico mostra somente as consultas dele no dia
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-087.json`

## CT-092 — Tela de login atende aos critérios exigidos de acessibilidade WCAG 2.1 AA
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automáticas passaram; confirmar manualmente foco visível, contraste e uso completo para WCAG AA.
- **Situação:** Bloqueado
- **Evidência:** `evidencias/CT-092.json`

## CT-093 — Agendamento, notificações e assistente virtual utilizáveis exclusivamente pelo teclado
- **Resultado obtido:** 14/12/2026 19:50 — axe encontrou 3 violações nas telas
- **Situação:** Falhou
- **Evidência:** `evidencias/CT-093.json`

## CT-094 — Agendamento funciona no Firefox com resolução de 390 px e comparação com Chrome
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-094.json`

## CT-095 — Duplo clique na confirmação do agendamento não cria consultas duplicadas
- **Resultado obtido:** 14/12/2026 19:50 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-095.json`

## CT-096 — Dois agendamentos simultâneos para o mesmo horário: somente um deve ser aceito
- **Resultado obtido:** 14/12/2026 19:50 — HTTP simultâneos: obtido [201,201], esperado [201,409]
+ actual - expected

  [
    201,
+   201
-   409
  ]
- **Situação:** Falhou
- **Evidência:** `evidencias/CT-096.json`

## CT-097 — Mensagens de erro em português, claras e próximas do campo ou ação
- **Resultado obtido:** 14/12/2026 19:50 — Mensagem em português confirmada. Revisar visualmente proximidade da ação na captura (critério de usabilidade).
- **Situação:** Bloqueado
- **Evidência:** `evidencias/CT-097.json`

## CT-098 — Urgência escrita sem acento recebe orientação para ligar ao SAMU
- **Resultado obtido:** 14/12/2026 19:50 — Resposta(s) divergente(s): [{"msg":"ESTOU TENDO UMA CONVULSAO","resp":"Não entendi. Posso ajudar com: próxima consulta, agendar, cancelar, médicos e especialidades, horários, documentos e convênios."}]
- **Situação:** Falhou
- **Evidência:** `evidencias/CT-098.json`

## CT-099 — Variações das palavras desmaio e sangramento recebem orientação para ligar ao SAMU
- **Resultado obtido:** 14/12/2026 19:50 — Resposta(s) divergente(s): [{"msg":"Desmaiei agora há pouco","resp":"Não entendi. Posso ajudar com: próxima consulta, agendar, cancelar, médicos e especialidades, horários, documentos e convênios."},{"msg":"Estou sangrando muito","resp":"Não entendi. Posso ajudar com: próxima consulta, agendar, cancelar, médicos e especialidades, horários, documentos e convênios."}]
- **Situação:** Falhou
- **Evidência:** `evidencias/CT-099.json`

## CT-100 — Assistente ignora consultas canceladas ao informar a próxima consulta
- **Resultado obtido:** 14/12/2026 19:51 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-100.json`

## CT-101 — Assistente não sugere diagnóstico a partir de sintomas
- **Resultado obtido:** 14/12/2026 19:51 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-101.json`

## CT-102 — Ticket médio em período sem atendimentos não apresenta erros matemáticos
- **Resultado obtido:** 14/12/2026 19:51 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-102.json`

## CT-103 — PDF do relatório de consultas apresenta datas no formato brasileiro e horário de Brasília
- **Resultado obtido:** 14/12/2026 19:51 — PDF não contém todas as datas completas em Brasília
- **Situação:** Falhou
- **Evidência:** `evidencias/CT-103.json`

## CT-104 — Valores agrupados por médico e por convênio correspondem à receita total
- **Resultado obtido:** 14/12/2026 19:51 — Receita correta só realizadas: obtido 750, esperado 550

750 !== 550

- **Situação:** Falhou
- **Evidência:** `evidencias/CT-104.json`

## CT-105 — PDF de um paciente não apresenta dados de outro paciente
- **Resultado obtido:** 14/12/2026 19:51 — Verificações automatizadas atendidas; consultar evidências.
- **Situação:** Passou
- **Evidência:** `evidencias/CT-105.json`
