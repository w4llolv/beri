# Berry Finanças 2.9.0 - o que fazer

Este zip já inclui tudo da 2.8.0: se você não colou a 2.8.0, pode pular ela.

1. No Apps Script, substitua o conteúdo destes arquivos pelo do zip:
   - Script: `Código` (Code.gs), `Importacao` e `Automacao`
   - HTML: `Index`, `Styles`, `Icones` e `Scripts`
2. Salve e publique: **Implantar > Gerenciar implantações > lápis > Versão: Nova versão > Implantar**.
3. Recarregue a planilha e rode **Berry > Ajustes da versão 2.9.0 (rodar uma vez)**. Ele cria a aba **Orçamento**.

## Novo
- Da 2.8.0: olho que esconde os valores (sempre abre escondido), Entrou/Meus gastos abrem a lista, tocar num lançamento corrige a categoria (e os parecidos).
- **Aba Orçamento (planilha):** cada linha é uma média ou o valor livre. Mude valores, categorias ou meses especiais ali (ex.: `11=3000;12=3000`).
- **Valor livre (tela inicial):** de salário a salário, com uma barra e as semanas (segunda a domingo), cada semana com a sua parte por igual. Toque no quadro para ver os gastos de cada semana.
- **Médias do mês:** almoço, combustível, cuidado pessoal e pets, com quanto já foi e quanto sobra.
- **Análise:** começa com "Como o dinheiro se dividiu" (essenciais, não essenciais e investimentos, contra a meta 50/40/10).
- **Assinaturas (aba Contas):** separadas em mensais e anuais.
