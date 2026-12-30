# Beri Finanças 2.20.0 - o que fazer

Este zip traz **todos** os arquivos do Apps Script. Mudaram nesta versão: Code.gs, Automacao.gs, Importacao.gs, Styles.html, Scripts.html e Icones.html. Não mudaram: Index.html e appsscript.json.

1. No Apps Script, substitua o conteúdo de cada arquivo pelo do zip (o VERSAO.txt diz se cada um é Script ou HTML).
2. Publique: **Implantar > Gerenciar implantações > lápis na implantação que já existe > Versão: Nova versão > Implantar**. Não use "Nova implantação".
3. Na planilha, rode **Beri > Ajustes da versão 2.20.0 (rodar uma vez)**. Ele cria a aba Faturas com os fechamentos já conferidos e limpa as linhas repetidas encontradas na conferência. Pode rodar de novo sem duplicar.
4. Abra o app e confira em ⋯ > Sobre se aparece "versão 2.20.0".

O que muda:
- A fatura fecha na data real que o banco avisa por e-mail (o dia fixo virou previsão). Compras depois do fechamento vão para a fatura e o valor livre do mês seguinte.
- Fatura fechada mostra a conferência: total do banco x total do Beri.
- Compra que chegou duas vezes aparece riscada ("repetida?") e não soma até você revisar (toque nela para manter ou descartar).
- Compra parcelada: as próximas parcelas já entram nos meses seguintes.
- Início: quanto do valor livre do mês seguinte já está usado.
- Aviso de boleto, de fatura fechada ou de vencimento não vira gasto.

Todo fim de mês, quando a fatura fechar: abra a aba Fatura, veja a conferência e revise as compras marcadas. Se o banco mudar o total ou a data, corrija na aba Faturas da planilha.
