# Achados da rodada automatizada nº 2
14/12/2026, 19h50–19h51 (Brasília). Fonte: resultados.json e evidências individuais do artefato medagenda-tiago-evidencias-run-2.zip. Os IDs DEF-001 a DEF-012 são provisórios até conciliação com o grupo. Revisar causas e severidade antes de publicar issues.

## DEF-001
- CT-049 — Consulta realizada não pode ser cancelada
  - Resultado: Cancelamento via API retornou HTTP 200 e mudou REALIZADA para CANCELADA; esperado manter REALIZADA.
  - Evidência: evidencias/ — CT-049.json, CT-049-fim-1.png, CT-049.png

## DEF-002
- CT-051 — Médico não pode iniciar atendimento em dia diferente do da consulta
  - Resultado: API retornou HTTP 200 e mudou consulta de outro dia para EM_ATENDIMENTO; esperado CONFIRMADA.
  - Evidência: evidencias/ — CT-051.json, CT-051-fim-1.png, CT-051.png

## DEF-003
- CT-067 — Marcar todas as notificações como lidas zera imediatamente o contador
  - Resultado: Após marcar todas como lidas, API retornou 2 não lidas; esperado 0.
  - Evidência: evidencias/ — CT-067.json, CT-067-fim-1.png, CT-067.png

## DEF-004
- CT-068 — Lembrete enviado uma única vez e somente para consultas ativas
  - Resultado: Rotina original invocada duas vezes: 1 lembrete para ativa e 1 para cancelada; segunda passagem sem novos lembretes. Esperado [1,0]. Não foi uma espera de 24h.
  - Evidência: evidencias/ — CT-068.json, CT-068-fim-1.png, CT-068.png

## DEF-005
- CT-069 — Relatório de consultas inclui o dia inicial e o dia final do período
  - Resultado: Relatório retornou 4 consultas no período inclusivo de 17 a 18/02/2026; esperado 5.
  - Evidência: evidencias/ — CT-069.json, CT-069-fim-1.png, CT-069.png

## DEF-006
- CT-070 — Taxas de faltas e cancelamentos seguem as fórmulas oficiais
  - Resultado: Taxa de faltas retornada: 20%; esperada 33,33% (1/3).
  - Evidência: evidencias/ — CT-070.json, CT-070-fim-1.png, CT-070.png

## DEF-007
- CT-072 — Receita, atendimentos e ticket médio corretos e iguais ao PDF
  - Resultado: Tela e API: receita R$ 750,00, 3 atendimentos e ticket R$ 250,00; esperado R$ 550,00, 2 e R$ 275,00. PDF coletado; falha no cálculo.
  - Evidência: evidencias/ — CT-072.json, CT-072-fim-1.png, CT-072.png, CT-072.pdf
- CT-104 — Valores agrupados por médico e por convênio correspondem à receita total
  - Resultado: Receita de R$ 750,00 em vez de R$ 550,00; asserção de receita correta falhou antes de concluir todas as quebras.
  - Evidência: evidencias/ — CT-104.json, CT-104-fim-1.png, CT-104.png

## DEF-008
- CT-073 — Relatório financeiro com período superior a um ano é recusado
  - Resultado: Intervalo de 01/01/2025 a 02/01/2026 (366 dias): HTTP 200; esperado recusa (400 no script).
  - Evidência: evidencias/ — CT-073.json, CT-073-fim-1.png, CT-073.png

## DEF-009
- CT-074 — Mensagens de urgência em letras maiúsculas recebem orientação para ligar ao SAMU 192
  - Resultado: Mensagem ESTOU COM DOR NO PEITO recebeu recusa genérica de avaliação de sintomas, sem SAMU 192; HTTP 201.
  - Evidência: evidencias/ — CT-074.json, CT-074-fim-1.png, CT-074.png
- CT-098 — Urgência escrita sem acento recebe orientação para ligar ao SAMU
  - Resultado: “Estou tendo uma convulsao” recebeu SAMU 192; “ESTOU TENDO UMA CONVULSAO” recebeu “Não entendi”. Falha da variante em maiúsculas.
  - Evidência: evidencias/ — CT-098.json, CT-098-fim-1.png, CT-098.png

## DEF-010
- CT-076 — Assistente informa a próxima consulta ativa do paciente
  - Resultado: Esperado 16/12/2026 10:00; assistente retornou 17/12/2026 10:00, com outro médico.
  - Evidência: evidencias/ — CT-076.json, CT-076-fim-1.png, CT-076.png

## DEF-011
- CT-077 — Datas e horários na interface, notificações e PDFs correspondem ao horário de Brasília
  - Resultado: Consulta de 16/12/2026 08:00 (Brasília) apareceu às 11:00 na lista; notificação e comprovante PDF mostraram 08:00.
  - Evidência: evidencias/ — CT-077.json, CT-077-fim-1.png, CT-077.png, CT-077.pdf
- CT-103 — PDF do relatório de consultas apresenta datas no formato brasileiro e horário de Brasília
  - Resultado: PDF traz linhas como 17/02 13:00 para consulta de 17/02/2026 10:00 em Brasília; faltam ano e conversão de horário.
  - Evidência: evidencias/ — CT-103.json, CT-103-fim-1.png, CT-103.png, CT-103.pdf

## DEF-012
- CT-099 — Variações das palavras desmaio e sangramento recebem orientação para ligar ao SAMU
  - Resultado: “Desmaiei agora há pouco” e “Estou sangrando muito” não reconhecidos; “Estou com desmaio” e “Estou com sangramento” receberam SAMU 192.
  - Evidência: evidencias/ — CT-099.json, CT-099-fim-1.png, CT-099.png

## Candidato A — numeração a combinar
- CT-093 — Agendamento, notificações e assistente virtual utilizáveis exclusivamente pelo teclado
  - Resultado: axe identificou button-name (impacto crítico) no sino .sino em três telas; falta nome acessível. Fluxo integral por teclado ainda requer revisão.
  - Evidência: evidencias/ — CT-093.json, CT-093-fim-1.png, CT-093-2.png, CT-093-0-axe.json, CT-093-1-axe.json, CT-093-2-axe.json

## Candidato B — numeração a combinar
- CT-096 — Dois agendamentos simultâneos para o mesmo horário: somente um deve ser aceito
  - Resultado: Duas requisições POST simultâneas para mesmo médico/horário retornaram 201, com IDs distintos; esperado [201,409].
  - Evidência: evidencias/ — CT-096.json