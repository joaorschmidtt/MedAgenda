# Resultados dos casos de teste do João

Execução: 14/12/2026 09:06 (segunda), horário de Brasília. Ambiente: código da API do MedAgenda (zip do professor) executado em Node.js 22 no ambiente de nuvem do Claude, com banco FerretDB 1.24 compatível com MongoDB (não o MongoDB 7 do Docker), seed restaurado no início; casos executados via API (http://localhost:3000/api) pelo script testes-joao.js, com conferência no banco.

Resumo: 36 casos · 23 passaram · 13 falharam · 0 bloqueados.

## CT-015 · CPF com dígitos verificadores errados é recusado

- Resultado obtido: 14/12/2026 09:06 · API respondeu 201; 1 ficha(s) criada(s) no banco. Esperado: 400 e nenhuma ficha.
- Situação: Falhou
- Evidência: evidencias-joao/CT-015.txt

## CT-016 · CPF já cadastrado é recusado

- Resultado obtido: 14/12/2026 09:06 · API respondeu 201 em vez de 409. Depois da tentativa, existem 2 fichas com o CPF 123.456.700-88 no banco: o CPF foi duplicado. CPF usado: 123.456.700-88 (ficha de Ana Beatriz Souza).
- Situação: Falhou
- Evidência: evidencias-joao/CT-016.txt

## CT-017 · Nome com 2 caracteres é recusado

- Resultado obtido: 14/12/2026 09:06 · Recusado com 400 ("nome: de 3 a 120 caracteres").
- Situação: Passou
- Evidência: evidencias-joao/CT-017.txt

## CT-018 · Nome com 3 caracteres é aceito

- Resultado obtido: 14/12/2026 09:06 · Ficha criada com 201; convênio gravado como "Particular" (padrão).
- Situação: Passou
- Evidência: evidencias-joao/CT-018.txt

## CT-019 · Nome com 120 caracteres é aceito

- Resultado obtido: 14/12/2026 09:06 · Ficha criada com 201; nome gravado com 120 caracteres no banco.
- Situação: Passou
- Evidência: evidencias-joao/CT-019.txt

## CT-020 · Nome com 121 caracteres é recusado

- Resultado obtido: 14/12/2026 09:06 · Recusado com 400 ("nome: de 3 a 120 caracteres").
- Situação: Passou
- Evidência: evidencias-joao/CT-020.txt

## CT-021 · Data de nascimento posterior a hoje é recusada

- Resultado obtido: 14/12/2026 09:06 · Nascimento em 15/12/2026 (amanhã): API respondeu 201 e a ficha foi criada com data futura. Nascimento hoje: 201. Esperado: 400 para amanhã e 201 para hoje.
- Situação: Falhou
- Evidência: evidencias-joao/CT-021.txt

## CT-022 · Telefone fora do formato (83) 99999-9999 é recusado

- Resultado obtido: 14/12/2026 09:06 · Telefone "83999990004" aceito: API respondeu 201 e a ficha foi criada com telefone "83999990004". Esperado: 400 (formato (83) 99999-9999).
- Situação: Falhou
- Evidência: evidencias-joao/CT-022.txt

## CT-023 · Busca de paciente por nome e por CPF

- Resultado obtido: 14/12/2026 09:06 · Nome: ok; CPF: 0 resultado(s); vazio: ok.
- Situação: Falhou
- Evidência: evidencias-joao/CT-023.txt

## CT-024 · Duração de consulta fora do conjunto 15/20/30/40/60 é recusada

- Resultado obtido: 14/12/2026 09:06 · Edição recusada com 400 ("duracaoConsulta: 15, 20, 30, 40 ou 60 minutos"); duração do Dr. Ricardo continua 40 minutos. A tela de edição oferece só 15, 20, 30, 40 e 60 minutos (lista de seleção); o valor 25 foi enviado direto pela API.
- Situação: Passou
- Evidência: evidencias-joao/CT-024.txt

## CT-025 · Valor da consulta igual a zero é recusado

- Resultado obtido: 14/12/2026 09:06 · Valor 0,00 recusado com 400 ("valorConsulta: maior que zero"); 0,01 aceito com 200; valor restaurado para R$ 250,00.
- Situação: Passou
- Evidência: evidencias-joao/CT-025.txt

## CT-026 · CRM fora do formato CRM/UF 12345 é recusado

- Resultado obtido: 14/12/2026 09:06 · Edição recusada com 400 ("crm: formato CRM/UF 12345"); CRM continua "CRM/PB 10234".
- Situação: Passou
- Evidência: evidencias-joao/CT-026.txt

## CT-027 · Horários livres da pediatra respeitam agenda e duração

- Resultado obtido: 14/12/2026 09:06 · Lista com 14 horários de 13:00 a 17:40, de 20 em 20 minutos, sem os ocupados (13:40). Data consultada: 16/12/2026 (quarta-feira). Ocupados nesse dia: 13:40.
- Situação: Passou
- Evidência: evidencias-joao/CT-027.txt

## CT-028 · Agendamento em dia em que o médico não atende é recusado

- Resultado obtido: 14/12/2026 09:06 · Recusado com 422 e mensagem "Horário fora da agenda do médico" (segunda 21/12/2026, 09:00, Dr. Ricardo atende ter e qui).
- Situação: Passou
- Evidência: evidencias-joao/CT-028.txt

## CT-029 · Encaixe que termina exatamente no fim do bloco é aceito

- Resultado obtido: 14/12/2026 09:06 · Consulta criada com 201 em 15/12/2026, das 11:30 às 12:00, status AGENDADA.
- Situação: Passou
- Evidência: evidencias-joao/CT-029.txt

## CT-030 · Encaixe que ultrapassa o fim do bloco em 1 minuto é recusado

- Resultado obtido: 14/12/2026 09:06 · Encaixe às 11:31 de 16/12/2026 aceito com 201: a consulta foi criada das 11:31 às 12:01, 1 minuto além do bloco das 08:00–12:00. Esperado: 422.
- Situação: Falhou
- Evidência: evidencias-joao/CT-030.txt

## CT-031 · Encaixe que se sobrepõe parcialmente a outra consulta é recusado

- Resultado obtido: 14/12/2026 09:06 · Primeira consulta 09:00 → 201; encaixe 09:15 → 201. Ficaram 2 consultas ativas da Dra. Helena sobrepostas entre 09:00 e 09:45 de 17/12/2026. Esperado: 409 no encaixe.
- Situação: Falhou
- Evidência: evidencias-joao/CT-031.txt

## CT-032 · Horário cancelado volta a ficar livre

- Resultado obtido: 14/12/2026 09:06 · José agendado às 15:00 de 21/12/2026 (201), cancelado (200); 15:00 voltou à lista de horários livres; Miguel agendado no mesmo horário (201).
- Situação: Passou
- Evidência: evidencias-joao/CT-032.txt

## CT-033 · Agendamento em data passada é recusado

- Resultado obtido: 14/12/2026 09:06 · Agendamento para 11/12/2026 09:00 (data passada) aceito com 201: a consulta foi criada com status AGENDADA. Esperado: 422 (data e hora futuras).
- Situação: Falhou
- Evidência: evidencias-joao/CT-033.txt

## CT-034 · Paciente não agenda pelo portal com 1h59 de antecedência

- Resultado obtido: 14/12/2026 09:06 · Paciente carlos.lima agendou pelo portal com 1h23 de antecedência e a API aceitou (201). Esperado: 422 (mínimo de 2 horas). Horário escolhido: 14/12/2026 10:30, antecedência de 1h23.
- Situação: Falhou
- Evidência: evidencias-joao/CT-034.txt

## CT-035 · Paciente agenda pelo portal com 2h00 de antecedência

- Resultado obtido: 14/12/2026 09:06 · Consulta criada com 201 com 2h23 de antecedência. Horário escolhido: 14/12/2026 11:30, antecedência de 2h23 (o mais perto possível de 2h00).
- Situação: Passou
- Evidência: evidencias-joao/CT-035.txt

## CT-036 · Recepção agenda com menos de 2 horas de antecedência

- Resultado obtido: 14/12/2026 09:06 · Recepção agendou com 53 minutos de antecedência: 201. Horário: 14/12/2026 10:00 (53 minutos de antecedência).
- Situação: Passou
- Evidência: evidencias-joao/CT-036.txt

## CT-037 · Terceira consulta futura ativa do paciente é aceita

- Resultado obtido: 14/12/2026 09:06 · 3ª consulta futura (Dra. Marina, 16/12/2026 13:00) criada com 201; Luíza passou a ter 3 consultas futuras ativas. Luíza ficou com 2 consultas futuras ativas antes do teste.
- Situação: Passou
- Evidência: evidencias-joao/CT-037.txt

## CT-038 · Quarta consulta futura ativa é recusada, mesmo agendada pela recepção

- Resultado obtido: 14/12/2026 09:06 · 4ª consulta aceita com 201: a Ana passou a ter 4 consultas futuras ativas (agendadas + confirmadas). Esperado: 422 (limite de 3). Observação: entre as 3 anteriores havia 1 CONFIRMADA(s), que o sistema parece não contar no limite. Antes do teste, a Ana tinha 3 consultas futuras ativas: 17/12/2026 10:00 (AGENDADA); 22/12/2026 09:20 (CONFIRMADA); 28/12/2026 14:30 (AGENDADA).
- Situação: Falhou
- Evidência: evidencias-joao/CT-038.txt

## CT-039 · Primeira consulta cobra o valor do médico

- Resultado obtido: 14/12/2026 09:06 · Consulta criada com 201 (Dr. Ricardo, 15/12/2026 10:00), tipo Primeira consulta, valor R$ 350,00. No seed, Miguel é do convênio "Plano Saúde Vida"; para o caso de paciente Particular foi usado Thiago Barbosa (Particular).
- Situação: Passou
- Evidência: evidencias-joao/CT-039.txt

## CT-040 · Retorno com consulta realizada com o mesmo médico há 30 dias ou menos é gratuito

- Resultado obtido: 14/12/2026 09:06 · Retorno criado com 201 em 25/12/2026 10:00, tipo RETORNO, valor R$ 0,00. Paciente: Fernanda Rocha Alves. Consulta REALIZADA com Dra. Helena Costa em 26/11/2026 10:00. Retorno marcado para 25/12/2026 10:00, 29 dias depois (dia de atendimento do médico mais perto do 30º dia, sem passar dele).
- Situação: Passou
- Evidência: evidencias-joao/CT-040.txt

## CT-041 · Retorno 31 dias após a consulta realizada é recusado

- Resultado obtido: 14/12/2026 09:06 · Recusado com 422 ("Retorno exige consulta realizada com o mesmo médico nos últimos 30 dias"). Paciente: Fernanda Rocha Alves. Consulta REALIZADA com Dr. Ricardo Alves em 10/12/2026 12:00. Retorno tentado em 12/01/2027 12:00, 33 dias depois (primeiro dia de atendimento do médico a partir do 31º dia). Consultas do paciente com esse médico nos 30 dias anteriores ao retorno: nenhuma.
- Situação: Passou
- Evidência: evidencias-joao/CT-041.txt

## CT-042 · Retorno com médico diferente do da consulta realizada é recusado

- Resultado obtido: 14/12/2026 09:06 · Recusado com 422 ("Retorno exige consulta realizada com o mesmo médico nos últimos 30 dias"). Paciente: Patrícia Gomes. Consulta realizada com Dra. Helena Costa em 14/12/2026 08:00; retorno tentado com Dr. Ricardo Alves em 29/12/2026 10:00 (dentro dos 30 dias). O paciente não tem nenhuma consulta com Dr. Ricardo Alves nos 30 dias anteriores.
- Situação: Passou
- Evidência: evidencias-joao/CT-042.txt

## CT-043 · Retorno baseado em consulta com status Faltou é recusado

- Resultado obtido: 14/12/2026 09:06 · Retorno aceito com 201 e valor R$ 0, embora o paciente não tenha nenhuma consulta REALIZADA com Dra. Helena Costa nos 30 dias anteriores, só FALTOU, CONFIRMADA, CONFIRMADA, AGENDADA, AGENDADA. Esperado: 422 (retorno exige consulta realizada). Paciente: Carlos Eduardo Lima. Falta com Dra. Helena Costa em 08/12/2026 16:00. Retorno tentado em 04/01/2027 08:00. Consultas do paciente com esse médico nos 30 dias anteriores: 08/12/2026 16:00 FALTOU; 14/12/2026 16:00 CONFIRMADA; 14/12/2026 14:00 CONFIRMADA; 14/12/2026 10:30 AGENDADA; 14/12/2026 11:30 AGENDADA (nenhuma REALIZADA).
- Situação: Falhou
- Evidência: evidencias-joao/CT-043.txt

## CT-044 · Retorno de paciente sem nenhuma consulta realizada é recusado

- Resultado obtido: 14/12/2026 09:07 · Recusado com 422 ("Retorno exige consulta realizada com o mesmo médico nos últimos 30 dias"). Paciente: ficha "Ana" criada no CT-018, com 0 consultas no banco (José tem histórico no seed, por isso não foi usado).
- Situação: Passou
- Evidência: evidencias-joao/CT-044.txt

## CT-059 · Atestado com 16 dias é recusado

- Resultado obtido: 14/12/2026 09:07 · Prontuário recusado com 400 ("atestadoDias: de 0 a 15"); nada foi salvo. Consulta de apoio: Roberto Farias com a Dra. Helena em 14/12/2026 15:00; confirmada pela recepção (200) e iniciada pela médica (200).
- Situação: Passou
- Evidência: evidencias-joao/CT-059.txt

## CT-060 · Atestado com 15 dias é aceito

- Resultado obtido: 14/12/2026 09:07 · Prontuário salvo com 200 e 15 dias de atestado no banco. A consulta foi finalizada em seguida (200, status REALIZADA) para os casos de PDF.
- Situação: Passou
- Evidência: evidencias-joao/CT-060.txt

## CT-061 · Atestado com −1 dia é recusado

- Resultado obtido: 14/12/2026 09:07 · Prontuário com atestadoDias = -1 aceito com 200; no banco ficou gravado atestadoDias = -1. Esperado: 400 (RN13: inteiro de 0 a 15).
- Situação: Falhou
- Evidência: evidencias-joao/CT-061.txt

## CT-063 · Comprovante e receita trazem os dados exigidos

- Resultado obtido: 14/12/2026 09:07 · Comprovante 200, receita 200. Conferência: Comprovante · cabeçalho da clínica: presente; Comprovante · nome do paciente: presente; Comprovante · data 14/12/2026 15:00: presente; Receita · cabeçalho da clínica: presente; Receita · nome do paciente: presente; Receita · nome da médica: presente; Receita · CRM: presente; Receita · prescrição: presente; Receita · data 14/12/2026 15:00: presente. PDFs salvos em evidencias-joao/CT-063-comprovante.pdf e CT-063-receita.pdf. A data aparece nos PDFs como "14/12/2026, 15:00" (com vírgula), e não no formato "dd/mm/aaaa hh:mm" pedido pela RN19.
- Situação: Falhou
- Evidência: evidencias-joao/CT-063.txt

## CT-064 · Receita não é emitida para consulta sem prescrição

- Resultado obtido: 14/12/2026 09:07 · Consulta finalizada sem prescrição (200); pedido da receita recusado com 404 ("Consulta sem prescrição"); nenhum PDF gerado (interpretação I-04: 404 ou 422). Consulta de apoio: Patrícia Gomes com a Dra. Helena em 14/12/2026 15:00; confirmada pela recepção (200) e iniciada pela médica (200).
- Situação: Passou
- Evidência: evidencias-joao/CT-064.txt

## CT-065 · Atestado não é emitido para consulta ainda não realizada

- Resultado obtido: 14/12/2026 09:07 · Consulta da Ana em 17/12/2026 09:20 (AGENDADA): atestado recusado com 422 ("Documento disponível após a consulta"); comprovante baixado com 200 (application/pdf, 2220 bytes).
- Situação: Passou
- Evidência: evidencias-joao/CT-065.txt

