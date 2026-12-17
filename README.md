# Berry Finanças

App pessoal de finanças. Casca (PWA) publicada no GitHub Pages:
https://w4llolv.github.io/berry/

O app em si roda no **Google Apps Script**, dentro da planilha "Finanças - núcleo (2027)".
A pasta `apps-script/` guarda uma cópia do código como backup (não roda daqui).

## Arquivos

| Caminho | Para que serve |
|---|---|
| `index.html` | Página de abertura com o botão "Abrir aplicativo" (link `/exec` do Apps Script). |
| `manifest.json` | Configuração de instalação do PWA (nome, cores, ícones). |
| `service-worker.js` | Guarda a página de abertura em cache. O app continua precisando de internet. |
| `icons/` | Ícones 192 e 512 px (as versões *maskable* têm margem para o Android). |
| `apps-script/` | Backup do código do Apps Script (`Code.gs`, `Index.html`, `appsscript.json`). |
| `CHANGELOG.md` | O que mudou em cada versão. |
| `.nojekyll` | Faz o GitHub Pages publicar os arquivos como estão. |

## Se a implantação do Apps Script mudar de endereço
Atualize o `href` do botão em `index.html`. Ao mudar arquivos da casca, suba o número em
`CACHE_NAME` no `service-worker.js` para os celulares baixarem a versão nova.
