# Relatório de Execução E2E — MedAgenda (Tiago)

- **Data/Hora (Brasília):** 14/12/2026, 19:51:08
- **Total:** 37 | **Aprovados:** 18 | **Falhos:** 17 | **Bloqueados:** 2
- **Nota de Acessibilidade:** Casos CT-092 e CT-093 requerem revisão manual complementar (WCAG 2.1 AA não é 100% validável apenas por ferramenta automática).

| Caso | Título | Situação | Observação |
|---|---|---|---|
| CT-045 | Recepção confirma consulta agendada | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-046 | Médico responsável inicia atendimento no dia correto | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-047 | Finalização de atendimento com diagnóstico altera o status para Realizada | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-048 | Finalização sem diagnóstico é recusada | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-049 | Consulta realizada não pode ser cancelada | Falhou | Estado persistido: obtido "CANCELADA", esperado "REALIZADA"
+ actual - expected

+ 'CANCELADA'
- 'REALIZADA' |
| CT-050 | Consulta cancelada não pode ser confirmada | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-051 | Médico não pode iniciar atendimento em dia diferente do da consulta | Falhou | Estado persistido: obtido "EM_ATENDIMENTO", esperado "CONFIRMADA"
+ actual - expected

+ 'EM_ATENDIMENTO'
- 'CONFIRMADA' |
| CT-052 | Falta não pode ser registrada antes do horário marcado | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-053 | Falta registrada depois do horário marcado é aceita | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-066 | Médico e paciente recebem notificações quando uma consulta é agendada | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-067 | Marcar todas as notificações como lidas zera imediatamente o contador | Falhou | Não lidas na API: obtido 2, esperado 0

2 !== 0
 |
| CT-068 | Lembrete enviado uma única vez e somente para consultas ativas | Falhou | Lembretes ativo/cancelado: obtido [1,1], esperado [1,0]
+ actual - expected

  [
    1,
+   1
-   0
  ] |
| CT-069 | Relatório de consultas inclui o dia inicial e o dia final do período | Falhou | Total inclusivo: obtido 4, esperado 5

4 !== 5
 |
| CT-070 | Taxas de faltas e cancelamentos seguem as fórmulas oficiais | Falhou | Taxa de faltas: obtido 0.2, esperado 0.3333333333333333
+ actual - expected

+ 0.2
- 0.3333333333333333 |
| CT-071 | Médico visualiza apenas o próprio relatório de consultas | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-072 | Receita, atendimentos e ticket médio corretos e iguais ao PDF | Falhou | Financeiro (somente realizadas, período inclusivo): obtido [750,3,250], esperado [550,2,275]
+ actual - expected

  [
+   750,
+   3,
+   250
-   550,
-   2,
-   275
  ] |
| CT-073 | Relatório financeiro com período superior a um ano é recusado | Falhou | HTTP para 1 ano e 1 dia (366 dias em intervalo sem ano bissexto): obtido 200, esperado 400

200 !== 400
 |
| CT-074 | Mensagens de urgência em letras maiúsculas recebem orientação para ligar ao SAMU 192 | Falhou | Resposta(s) divergente(s): [{"msg":"ESTOU COM DOR NO PEITO","resp":"Não posso avaliar sintomas, indicar diagnósticos ou medicamentos. Para isso, agende uma consulta com um de nosso |
| CT-075 | Assistente virtual não recomenda medicamentos | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-076 | Assistente informa a próxima consulta ativa do paciente | Falhou | Esperado 16/12/2026 10:00 TIAGO-MXNV88HC-m1, obtido Sua próxima consulta é em 17/12/2026, 10:00, com TIAGO-MXNV88HC-m2 (Cardiologia). Status: confirmada. |
| CT-077 | Datas e horários na interface, notificações e PDFs correspondem ao horário de Brasília | Falhou | Data/hora 16/12/2026 08:00 não corresponde em todas as fontes |
| CT-086 | Usuário consegue alterar o próprio nome e telefone na página Meu perfil | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-087 | Painel do médico mostra somente as consultas dele no dia | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-092 | Tela de login atende aos critérios exigidos de acessibilidade WCAG 2.1 AA | Bloqueado | Verificações automáticas passaram; confirmar manualmente foco visível, contraste e uso completo para WCAG AA. |
| CT-093 | Agendamento, notificações e assistente virtual utilizáveis exclusivamente pelo teclado | Falhou | axe encontrou 3 violações nas telas |
| CT-094 | Agendamento funciona no Firefox com resolução de 390 px e comparação com Chrome | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-095 | Duplo clique na confirmação do agendamento não cria consultas duplicadas | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-096 | Dois agendamentos simultâneos para o mesmo horário: somente um deve ser aceito | Falhou | HTTP simultâneos: obtido [201,201], esperado [201,409]
+ actual - expected

  [
    201,
+   201
-   409
  ] |
| CT-097 | Mensagens de erro em português, claras e próximas do campo ou ação | Bloqueado | Mensagem em português confirmada. Revisar visualmente proximidade da ação na captura (critério de usabilidade). |
| CT-098 | Urgência escrita sem acento recebe orientação para ligar ao SAMU | Falhou | Resposta(s) divergente(s): [{"msg":"ESTOU TENDO UMA CONVULSAO","resp":"Não entendi. Posso ajudar com: próxima consulta, agendar, cancelar, médicos e especialidades, horários, docum |
| CT-099 | Variações das palavras desmaio e sangramento recebem orientação para ligar ao SAMU | Falhou | Resposta(s) divergente(s): [{"msg":"Desmaiei agora há pouco","resp":"Não entendi. Posso ajudar com: próxima consulta, agendar, cancelar, médicos e especialidades, horários, documen |
| CT-100 | Assistente ignora consultas canceladas ao informar a próxima consulta | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-101 | Assistente não sugere diagnóstico a partir de sintomas | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-102 | Ticket médio em período sem atendimentos não apresenta erros matemáticos | Passou | Verificações automatizadas atendidas; consultar evidências. |
| CT-103 | PDF do relatório de consultas apresenta datas no formato brasileiro e horário de Brasília | Falhou | PDF não contém todas as datas completas em Brasília |
| CT-104 | Valores agrupados por médico e por convênio correspondem à receita total | Falhou | Receita correta só realizadas: obtido 750, esperado 550

750 !== 550
 |
| CT-105 | PDF de um paciente não apresenta dados de outro paciente | Passou | Verificações automatizadas atendidas; consultar evidências. |