# Berry Finanças - versão 2.3.0

## O que vai em cada lugar
- **Apps Script** (dentro da planilha "Finanças - núcleo (2027)"): `Code.gs`, `Importacao.gs`, `Index.html`, `Styles.html`, `Icones.html`, `Scripts.html`, `appsscript.json`. É o app de verdade.
- **GitHub** (repositório `berry`, com GitHub Pages): a casca instalável com ícone, igual ao Dragão Guerreiro. Ela só tem o botão "Abrir aplicativo".

## Instalar ou atualizar o Apps Script
1. Abra a planilha > **Extensões > Apps Script**.
2. `Código.gs`: apague tudo e cole o conteúdo de **Code.gs**.
3. Arquivo HTML: se ainda não existe, clique no **+** > **HTML** e digite só `Index` (o editor coloca o .html sozinho; se ficar `Index.html.html`, renomeie). Cole o conteúdo de **Index.html**.
3a. **Novo na 2.0.0:** crie mais 3 arquivos HTML (**+** > **HTML**) chamados `Styles`, `Icones` e `Scripts`, e cole o conteúdo de cada um. Substitua também o `Index`.
3b. Arquivo `Importacao`: se ainda não existe, clique no **+** > **Script** e digite `Importacao`. Cole o conteúdo de **Importacao.gs**.
4. Engrenagem > marque **Mostrar arquivo de manifesto "appsscript.json"** e cole o conteúdo de **appsscript.json**.
5. Salve (Ctrl+S).
6. Primeira vez: **Implantar > Nova implantação > App da Web**, executar como **Eu**, acesso **Somente eu**, e autorize.
   Atualização: **Implantar > Gerenciar implantações > lápis > Versão: Nova versão > Implantar** (o link continua o mesmo).
7. Teste: abra o link `/exec?teste=1`. Deve aparecer "Berry Finanças OK - versão 2.3.0".
8. Na planilha, recarregue e use o menu **Berry > Ligar geração automática** uma vez.
9. Uma vez só: menu **Berry > Importar dados da planilha antiga** (já feito) e **Berry > Registrar compras da amiga do PicPay** (novo na 1.4.0). Rodar de novo não duplica.

## Se a tela abrir em branco
- Mais de uma conta Google logada no navegador costuma causar isso em apps "Somente eu". Teste numa aba anônima, logado só na sua conta.
- Confira se o arquivo HTML se chama exatamente `Index`.
- Confira se você abriu o link que termina em `/exec` (não o arquivo Index.html baixado).
- Se aparecer uma faixa vermelha com "Erro", mande um print.

## Instalar no celular
Abra https://w4llolv.github.io/berry/ no Chrome do celular > menu > **Instalar app**.
