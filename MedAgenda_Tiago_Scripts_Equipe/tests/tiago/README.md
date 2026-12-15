# MedAgenda — contribuição de automação de Tiago Cassiano Oliveira do Carmo

Código das duas automações utilizadas na contribuição individual: execução dos 37 casos (Run 2) e complemento SE-02 (Run 1). Os resultados históricos, evidências e limitações estão no pacote MedAgenda_Tiago_Entrega_Consolidada.zip.

## Organização
- `automacao/`: scripts Playwright, mapa dos casos e dependências.
- `scripts/`: instalação, inicialização, execução e geração de relatórios.
- `workflows/`: modelos dos workflows usados no repositório individual, mantidos fora de `.github/workflows/` para não ativar pipelines incompatíveis na equipe. O runner do primeiro modelo foi ajustado para ubuntu-24.04, conforme a correção usada na segunda execução individual.

## Reprodução
Repositório individual: https://github.com/TiagoCassiano/medagenda-tiago-testes

Os scripts pressupõem que `automacao/`, `scripts/` e `medagenda/` (com `api/` e `web/`) estejam no mesmo diretório de trabalho, como no repositório individual. Os workflows pressupõem essa estrutura na raiz e a existência da aplicação de teste; não são automaticamente executáveis dentro de `tests/tiago/`. Para ativá-los no repositório coletivo, o responsável pela integração deve revisar a estrutura atual, os caminhos, os artefatos e a estratégia de CI, e validar em uma branch isolada antes de instalar em `.github/workflows/`. A cópia aqui não altera o código original nem os pipelines da equipe.

Não foi realizada nova execução neste repositório coletivo. A terceira automação proposta para acessibilidade não foi executada e não integra este pacote. As verificações humanas complementares, incluindo limitações, estão no relatório consolidado.
