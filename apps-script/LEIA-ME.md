# Beri Finanças 2.19.0 - o que fazer

Este zip traz **todos** os arquivos do Apps Script. Mudaram nesta versão: Code.gs, Automacao.gs, Index.html, Styles.html e Scripts.html. Não mudaram: Importacao.gs, Icones.html e appsscript.json.

1. No Apps Script, substitua o conteúdo de cada arquivo pelo do zip (o VERSAO.txt diz se cada um é Script ou HTML). O Automacao.gs deste zip já inclui a mudança do Notifica Compras: use este, não o do outro link.
2. Publique: **Implantar > Gerenciar implantações > lápis na implantação que já existe > Versão: Nova versão > Implantar**. Não use "Nova implantação".
3. Esta versão não precisa rodar os Ajustes na planilha (se rodar, não muda nada).
4. Abra o app e confira em ⋯ > Sobre se aparece "versão 2.19.0".

O que muda:
- Onde você mais compra: botões Valor e Quantidade.
- Barras de essenciais, não essenciais e investimento: mostram quanto da meta já foi usado. Passou da meta, fica cheia e vermelha (no investimento passar é bom, fica verde).
- Quem te deve: toque na pessoa para ver as compras que formam o valor, o que ela já pagou e o que ainda vem. Aparece também "Você deve": compras suas no cartão de outra pessoa, com as parcelas que faltam. Se ela manda repasse, a parcela continua saindo do repasse todo mês e não conta duas vezes.
- Sobre no padrão do Dragão Guerreiro. Novidades (no menu, antes do Sobre) abre o histórico só do Beri.
- Automação lê os e-mails do Notifica Compras ("Notifica Compras - Notificação" ou "- Nova movimentação"); os assuntos antigos continuam valendo.
