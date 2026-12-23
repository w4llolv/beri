# Beri Finanças 2.17.0 - o que fazer

Este zip traz **todos** os arquivos do Apps Script. Mudaram nesta versão: Code.gs, Automacao.gs, Importacao.gs, Index.html, Styles.html, Scripts.html e Icones.html. Não mudou: appsscript.json.

1. No Apps Script, substitua o conteúdo de cada arquivo pelo do zip (o VERSAO.txt diz se cada um é Script ou HTML).
2. Publique: **Implantar > Gerenciar implantações > lápis na implantação que já existe > Versão: Nova versão > Implantar**. Não use "Nova implantação" (cria outro link e o app continua abrindo a versão antiga).
3. Na planilha, recarregue a página e rode **Beri > Ajustes da versão 2.17.0 (rodar uma vez)**. Ele:
   - revisa as categorias (grupo Carro, Repasse de terceiros, Entre minhas contas, Outros vira Imprevistos);
   - grava a regra das reservas na coluna H da aba Orçamento;
   - atualiza a lista de categorias essenciais na aba Config;
   - configura a automação para reconhecer o repasse da sua mãe.
4. Abra o app e confira em ⋯ > Sobre se aparece "versão 2.17.0".

Para mudar a regra de uma reserva, edite a coluna H da aba Orçamento (palavras separadas por ;). Vazio = a categoria toda entra na reserva.
