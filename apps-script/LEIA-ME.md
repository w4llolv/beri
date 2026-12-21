# Beri Finanças 2.16.0 - o que fazer

Este zip traz **todos** os arquivos do Apps Script. Mudaram nesta versão: Code.gs, Automacao.gs, Importacao.gs, Index.html, Styles.html, Scripts.html e Icones.html. Não mudou: appsscript.json.

1. No Apps Script, substitua o conteúdo de cada arquivo pelo do zip (o VERSAO.txt diz se cada um é Script ou HTML; HTML se cria com + > HTML).
2. Salve e publique: **Implantar > Gerenciar implantações > lápis > Versão: Nova versão > Implantar**.
3. Na planilha, recarregue a página e rode **Beri > Ajustes da versão 2.16.0 (rodar uma vez)**. Ele:
   - apaga as 3 compras repetidas da fatura (marcadas como possível duplicado) sem deixar a automação trazer de volta;
   - cria as contas de cartões de outras pessoas em Contas e cartões;
   - cria a coluna V "Detalhes" em Lançamentos e as linhas dos grupos na aba Config;
   - liga sozinho os estornos que já voltaram às compras originais.
4. Em **Contas e cartões**, confira o dia de fechamento e de vencimento dos cartões de outras pessoas que o ajuste criou.
5. Compras feitas no cartão de outra pessoa: lance pelo app com a conta desse cartão e forma Crédito.
6. Para dividir uma compra já lançada, abra a compra e toque em **Dividir**.

Na página de instalação (GitHub), a versão aparece sozinha. Se o celular ainda mostrar a antiga, feche e abra o app uma vez.
