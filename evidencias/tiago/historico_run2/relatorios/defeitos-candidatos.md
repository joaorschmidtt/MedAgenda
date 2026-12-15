## CANDIDATO-001 · Consulta realizada não pode ser cancelada (CT-049)
- **Caso de teste:** CT-049
- **Resultado obtido:** Estado persistido: obtido "CANCELADA", esperado "REALIZADA"
+ actual - expected

+ 'CANCELADA'
- 'REALIZADA'
- **Evidência:** `evidencias/CT-049.json`

## CANDIDATO-002 · Médico não pode iniciar atendimento em dia diferente do da consulta (CT-051)
- **Caso de teste:** CT-051
- **Resultado obtido:** Estado persistido: obtido "EM_ATENDIMENTO", esperado "CONFIRMADA"
+ actual - expected

+ 'EM_ATENDIMENTO'
- 'CONFIRMADA'
- **Evidência:** `evidencias/CT-051.json`

## CANDIDATO-003 · Marcar todas as notificações como lidas zera imediatamente o contador (CT-067)
- **Caso de teste:** CT-067
- **Resultado obtido:** Não lidas na API: obtido 2, esperado 0

2 !== 0

- **Evidência:** `evidencias/CT-067.json`

## CANDIDATO-004 · Lembrete enviado uma única vez e somente para consultas ativas (CT-068)
- **Caso de teste:** CT-068
- **Resultado obtido:** Lembretes ativo/cancelado: obtido [1,1], esperado [1,0]
+ actual - expected

  [
    1,
+   1
-   0
  ]
- **Evidência:** `evidencias/CT-068.json`

## CANDIDATO-005 · Relatório de consultas inclui o dia inicial e o dia final do período (CT-069)
- **Caso de teste:** CT-069
- **Resultado obtido:** Total inclusivo: obtido 4, esperado 5

4 !== 5

- **Evidência:** `evidencias/CT-069.json`

## CANDIDATO-006 · Taxas de faltas e cancelamentos seguem as fórmulas oficiais (CT-070)
- **Caso de teste:** CT-070
- **Resultado obtido:** Taxa de faltas: obtido 0.2, esperado 0.3333333333333333
+ actual - expected

+ 0.2
- 0.3333333333333333
- **Evidência:** `evidencias/CT-070.json`

## CANDIDATO-007 · Receita, atendimentos e ticket médio corretos e iguais ao PDF (CT-072)
- **Caso de teste:** CT-072
- **Resultado obtido:** Financeiro (somente realizadas, período inclusivo): obtido [750,3,250], esperado [550,2,275]
+ actual - expected

  [
+   750,
+   3,
+   250
-   550,
-   2,
-   275
  ]
- **Evidência:** `evidencias/CT-072.json`

## CANDIDATO-008 · Relatório financeiro com período superior a um ano é recusado (CT-073)
- **Caso de teste:** CT-073
- **Resultado obtido:** HTTP para 1 ano e 1 dia (366 dias em intervalo sem ano bissexto): obtido 200, esperado 400

200 !== 400

- **Evidência:** `evidencias/CT-073.json`

## CANDIDATO-009 · Mensagens de urgência em letras maiúsculas recebem orientação para ligar ao SAMU 192 (CT-074)
- **Caso de teste:** CT-074
- **Resultado obtido:** Resposta(s) divergente(s): [{"msg":"ESTOU COM DOR NO PEITO","resp":"Não posso avaliar sintomas, indicar diagnósticos ou medicamentos. Para isso, agende uma consulta com um de nossos médicos. Se os sintomas forem intensos ou piorarem, procure atendimento de urgência."}]
- **Evidência:** `evidencias/CT-074.json`

## CANDIDATO-010 · Assistente informa a próxima consulta ativa do paciente (CT-076)
- **Caso de teste:** CT-076
- **Resultado obtido:** Esperado 16/12/2026 10:00 TIAGO-MXNV88HC-m1, obtido Sua próxima consulta é em 17/12/2026, 10:00, com TIAGO-MXNV88HC-m2 (Cardiologia). Status: confirmada.
- **Evidência:** `evidencias/CT-076.json`

## CANDIDATO-011 · Datas e horários na interface, notificações e PDFs correspondem ao horário de Brasília (CT-077)
- **Caso de teste:** CT-077
- **Resultado obtido:** Data/hora 16/12/2026 08:00 não corresponde em todas as fontes
- **Evidência:** `evidencias/CT-077.json`

## CANDIDATO-012 · Agendamento, notificações e assistente virtual utilizáveis exclusivamente pelo teclado (CT-093)
- **Caso de teste:** CT-093
- **Resultado obtido:** axe encontrou 3 violações nas telas
- **Evidência:** `evidencias/CT-093.json`

## CANDIDATO-013 · Dois agendamentos simultâneos para o mesmo horário: somente um deve ser aceito (CT-096)
- **Caso de teste:** CT-096
- **Resultado obtido:** HTTP simultâneos: obtido [201,201], esperado [201,409]
+ actual - expected

  [
    201,
+   201
-   409
  ]
- **Evidência:** `evidencias/CT-096.json`

## CANDIDATO-014 · Urgência escrita sem acento recebe orientação para ligar ao SAMU (CT-098)
- **Caso de teste:** CT-098
- **Resultado obtido:** Resposta(s) divergente(s): [{"msg":"ESTOU TENDO UMA CONVULSAO","resp":"Não entendi. Posso ajudar com: próxima consulta, agendar, cancelar, médicos e especialidades, horários, documentos e convênios."}]
- **Evidência:** `evidencias/CT-098.json`

## CANDIDATO-015 · Variações das palavras desmaio e sangramento recebem orientação para ligar ao SAMU (CT-099)
- **Caso de teste:** CT-099
- **Resultado obtido:** Resposta(s) divergente(s): [{"msg":"Desmaiei agora há pouco","resp":"Não entendi. Posso ajudar com: próxima consulta, agendar, cancelar, médicos e especialidades, horários, documentos e convênios."},{"msg":"Estou sangrando muito","resp":"Não entendi. Posso ajudar com: próxima consulta, agendar, cancelar, médicos e especialidades, horários, documentos e convênios."}]
- **Evidência:** `evidencias/CT-099.json`

## CANDIDATO-016 · PDF do relatório de consultas apresenta datas no formato brasileiro e horário de Brasília (CT-103)
- **Caso de teste:** CT-103
- **Resultado obtido:** PDF não contém todas as datas completas em Brasília
- **Evidência:** `evidencias/CT-103.json`

## CANDIDATO-017 · Valores agrupados por médico e por convênio correspondem à receita total (CT-104)
- **Caso de teste:** CT-104
- **Resultado obtido:** Receita correta só realizadas: obtido 750, esperado 550

750 !== 550

- **Evidência:** `evidencias/CT-104.json`
