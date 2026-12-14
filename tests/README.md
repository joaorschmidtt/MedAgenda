# Testes automatizados de API

`testes-joao.js` executa os casos de teste do João (CT-015 a CT-044, CT-059 a CT-061 e CT-063 a CT-065) contra a API do MedAgenda e grava as evidências em `evidencias/joao/`.

O script restaura o seed no início, chama a API como cada perfil faria e confere o banco quando o caso pede. Não altera o código do sistema.

## Como rodar (Docker Compose do MedAgenda)

Na pasta do sistema (a que tem o `docker-compose.yml`):

```
docker compose up -d
docker compose cp <caminho>/tests/testes-joao.js api:/tmp/testes-joao.js
docker compose exec api node /tmp/testes-joao.js
docker compose cp api:/tmp/evidencias-joao ./evidencias-joao
```

CT-034, CT-035 e CT-036 dependem de a Dra. Helena atender no dia (segunda a sexta) e de haver horário livre nas próximas 2 horas.

## Execução registrada

14/12/2026 às 09:06: 36 casos, 23 passaram e 13 falharam. Código da API entregue pelo professor (sem alterações) em Node.js 22 com o banco FerretDB 1.24, compatível com MongoDB. Resultados em `evidencias/joao/RESULTADOS.md`; defeitos registrados nas issues DEF-001 a DEF-013.
