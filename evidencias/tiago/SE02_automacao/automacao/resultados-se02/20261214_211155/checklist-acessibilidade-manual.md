# Verificações que Ainda Exigem Avaliação Humana

1. **Sessão Exploratória SE-02 (complemento até 60 min):** A execução automatizada é separada da duração humana; o testador deve abrir os PDFs gerados visualmente, testar cenários livres adicionais no Codespaces/navegador e registrar observações humanas até completar a sessão.
2. **CT-092 (Acessibilidade Login - WCAG 2.1 AA):** O `axe-core` cobre regras automáticas (nomes, contraste básico, atributos ARIA). É obrigatória revisão manual com leitor de tela (NVDA/VoiceOver) e inspeção visual de foco.
3. **CT-093 (Navegação por Teclado):** A automação verificou ordem de Tab em Relatórios. É obrigatória validação humana completa em Agendamento, Notificações e Assistente Virtual (Tab, Shift+Tab, Enter, Esc, armadilhas de foco).
4. **CT-097 (Mensagens de Erro - Usabilidade):** A automação capturou a tela de erro; cabe ao testador confirmar legibilidade, clareza da redação em português e proximidade visual ao campo.