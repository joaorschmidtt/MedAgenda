# Casos de teste de API, permissões e segurança

Parte A da Entrega 2 · Teste de Software 2026.2 · UNIFACISA
Responsável: Kleidson Almeida Santos

Casos executados direto na API do MedAgenda (http://localhost:3000/api):

| Casos | Tema |
|---|---|
| CT-001 a CT-014 | Login, contas e senhas (RF01, RF02, RF14, RN01 a RN04) |
| CT-054 | Médico iniciando atendimento de outro médico (RN11, RN13) |
| CT-055 a CT-058 | Cancelamento: prazo de 24 h e motivo (RN12, RF07) |
| CT-062 | Secretária e prontuário (matriz 1.3.1, RNF02) |
| CT-078 a CT-085 | Matriz de permissões (seção 1.3.1) |
| CT-088 a CT-090 | Códigos de erro, JSON malformado e hash de senha (RNF01, RNF02) |
| CT-091 | Desempenho (RNF03), executado com o JMeter (pasta jmeter/) |

## Como executar

Pré-requisitos: Node.js 20 ou superior e o MedAgenda rodando com Docker Compose.

```
MEDAGENDA_DIR=/caminho/do/medagenda node executar_casos.js
```

- `MEDAGENDA_DIR`: pasta do MedAgenda (onde está o docker-compose.yml). O script roda o
  `npm run seed` antes de começar e usa o `mongosh` do contêiner para preparar dados e
  conferir o banco (por exemplo, o hash da senha no CT-090).
- `DOCKER`: comando do Docker, se precisar de sudo (`DOCKER="sudo docker"`).
- Os casos de cancelamento (CT-055, CT-056 e CT-058) ajustam o horário de consultas da
  paciente Ana no banco para criar os valores limite (24h05, 23h55 e 5 h antes).

O resultado de cada chamada (método, rota, código, tempo e corpo da resposta) fica em
`resultados-casos.json`, que é a evidência citada nos casos do documento.
