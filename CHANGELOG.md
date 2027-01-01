# Versões

## 2.21.0 (01/01/2027)
- **Nome no banco e Meu nome**: cada lançamento guarda o nome como veio do banco (fixo, em cinza, para conferir com o app do banco) e o seu nome, que você edita e é o que aparece nas listas.
- **Local** (opcional) em qualquer categoria, como um shopping ou uma loja.
- **O Beri aprende pelo nome do banco**: ao revisar, "Usar sempre assim" faz as próximas compras com aquele nome entrarem direto com o seu nome, local e categoria, sem revisão. Desmarcado (lugar com vários usos), o Beri lembra só o local e pergunta o resto. Vários nomes do banco podem ter o mesmo nome seu. Pix e nomes genéricos ("Débito em conta") nunca viram regra. As regras ficam na nova aba **Nomes** da planilha.
- **Revisão só na dúvida**: lugar novo, possível repetida ou lugar com vários usos. A tela mostra o motivo e, nas compras parceladas, "parcela 1 de 2" com o total da compra.
- **Estorno** ligado à compra entra sem revisão e fica com a categoria da compra (se você corrigir a compra, o estorno acompanha).
- **Pit Stop**: todos os gastos do carro vão para lá com categoria (combustível, estacionamento, pedágio, manutenção, lava-rápido, documentos e seguro, e a categoria nova **Acessórios do carro**). Compra parcelada vai uma vez, com o total. O recibo do Shell Box tem preferência: a cobrança do Shell Box no banco não vira outro abastecimento. Abastecimento fora do Shell Box vai sem litros, para você completar. Correção ou exclusão no Beri atualiza o Pit Stop, sem apagar o que você preencheu lá.
- Nome do posto do Shell Box: o e-mail trazia um link no lugar do nome; corrigido.

## 2.20.0 (30/12/2026)
- **A fatura fecha quando o banco diz que fechou**: o dia fixo de fechamento virou só previsão. O Beri lê o e-mail de fatura fechada (Nubank, Itaú e PicPay, e o aviso do Notifica Compras) e usa a data real. Quem comprou depois do fechamento já vê a compra na fatura seguinte.
- **Conferência com o banco**: na fatura fechada aparece o total do banco ao lado do total do Beri. Se bate, mostra "confere"; se não bate, mostra a diferença para você conferir as compras. As datas e totais ficam na nova aba **Faturas** da planilha (pode corrigir à mão; linha com Origem "Manual" a automação não muda).
- **Compra repetida não soma**: quando a mesma compra chega por dois caminhos (notificação, Shell Box, fatura do banco), a cópia aparece riscada, com o selo "repetida?", e fica fora dos totais até você revisar.
- **Compra parcelada**: quando a parcela 1 chega na fatura do banco, o Beri já lança as próximas parcelas nos meses seguintes. Se a mesma compra tinha entrado pelo valor cheio, essa linha vira repetida.
- **Valor livre do mês seguinte**: no Início, embaixo do valor livre, aparece quanto do próximo mês já está usado (parcelas em aberto e compras feitas depois que a fatura fechou). Tocar leva ao mês seguinte.
- Avisos do banco que não são gasto (boleto gerado, fatura fechada, lembrete de vencimento) não entram mais como lançamento.

## 2.19.0 (28/12/2026)
- **Onde você mais compra**: escolha ordenar por **valor** gasto ou por **quantidade** de compras.
- **Essenciais, não essenciais e investimento**: a barra agora mostra quanto da meta você já usou. Se passar da meta nos gastos, a barra fica cheia e vermelha; no investimento, passar da meta é bom.
- **Quem te deve**: toque na pessoa para ver as compras que formam o valor, o que ela já pagou e o que ainda vai vir. A mesma tela mostra **o que você deve** (ex.: compra sua no cartão de outra pessoa, que já sai do repasse dela).
- **Sobre** no padrão dos apps do Wallace: logo, nome, versão, o que o app faz, créditos e onde ficam os dados.
- O Beri passa a ler os e-mails do app **Notifica Compras** ("Notifica Compras - Notificação" ou "Notifica Compras - Nova movimentação"). Os assuntos antigos continuam valendo, e nenhum e-mail entra duas vezes.

## 2.18.0 (24/12/2026)
- **Mês de cada gasto**: tudo o que é no crédito (à vista ou parcela) conta no mês da fatura em que está. A fatura paga no dia 5 é o gasto do mês anterior. Débito, Pix e boleto contam pela data. Estouro do valor livre não passa para o mês seguinte; só as parcelas que ainda correm ocupam os próximos meses.
- Semanas do valor livre: compra no crédito feita antes do ciclo (mas que está na fatura do mês) entra na primeira semana; depois do ciclo, na última.
- Valor livre também recebe: assinatura anual no mês da renovação (como uma compra) e o que você tirou do bolso para cobrir as contas de quem manda repasse.
- Detalhe de cada gasto nas reservas, no valor livre e na Análise: data da compra, fatura em que foi paga, parcela e valor cheio da compra, e quanto ficou na reserva e quanto foi para o livre.
- Divisão padrão nova: essenciais 50%, não essenciais 43,75%, investimento 6,25% (meta; na prática é o que sobrar).
- Ajustes da versão: combustível deixa de ser reserva (sai do valor livre), conta fixa do cartão de ônibus desligada (também sai do livre), reserva de mercado no cartão, novos valores de reservas e do valor livre.
- Automação reconhece mais um nome do salão como Cuidado pessoal.

## 2.17.0 (23/12/2026)
- **Reservas com regra e limite** (médias do mês): cada reserva tem um valor e, se quiser, uma regra do que entra (coluna H da aba Orçamento). O que bate com a regra conta até o valor reservado; o que passar ("excedente") e o que fugir da regra vão sozinhos para o valor livre (Itens gerais).
- **Essencial = o que é planejado**: contas fixas, moradia, mercado e o que ficou dentro das reservas. O que vai para o valor livre é não essencial.
- Médias do mês no Início: tocar abre as compras (na reserva e fora dela).
- **Busca**: lupa na aba Fatura (procura em todas as faturas do cartão) e no Extrato, por nome, loja, detalhes ou valor.
- "Onde você mais compra" mostra as 3 maiores lojas e o botão "Ver todas".
- **Saiu no mês** mostra só o que saiu das contas: Pix, débito, boleto e uma linha por fatura paga no mês (toque para abrir a fatura). Compras no cartão de outra pessoa não entram.
- **Categorias revisadas**: grupo Carro (Combustível, Estacionamento e pedágio, Manutenção, Lava-rápido, Documentos e seguro), somado na Análise e aberto por subcategoria; Transporte só para Uber, ônibus e cartão TOP; "Repasse de terceiros" para o dinheiro de outras pessoas; "Entre minhas contas" para transferências; "Outros" virou "Imprevistos".
- Ao escolher categoria, as mais usadas ficam em cima e o resto em ordem alfabética.
- Automação: desconto na fatura (ex.: antecipação de parcela) entra como crédito; Pix da mãe vira repasse e o Pix devolvido a ela vira "Devolução para a mãe".

## 2.16.0 (21/12/2026)
- A tela de abertura do app e a página de instalação mostram sempre a versão atual.
- Fatura: cada parcela mostra "parcela 3/10 · total R$ X" (o valor grande continua sendo a parcela). Estornos aparecem como crédito na fatura.
- Loja também em Presentes, e campo opcional "Detalhes" em qualquer lançamento.
- Valor livre: Presentes e Compras vão sempre para Itens gerais; parcelas também, no mês da fatura.
- "Onde você mais compra": escolha Este mês ou 12 meses e toque na loja para ver as compras, com parcelas pagas e quitadas.
- Novo grupo padrão do 50/40/10 (Saúde e Pets essenciais; carro e Esportes não essenciais) e tela **Ajustes** no menu para mudar o grupo de cada categoria.
- Tela **Assinaturas** no menu com liga e desliga. Se uma assinatura desligada aparecer numa fatura, o app pergunta se você voltou a assinar.
- Cobrança real de uma assinatura no cartão substitui a linha prevista (não duplica mais).
- Estornos: botão **Devolvi** (total ou parcial, à vista ou parcelado) e vínculo automático do dinheiro que volta com a compra original.
- Compras divididas: **Dividir com** no lançamento novo e em compras já lançadas; a parte da outra pessoa vai para "Te devem".
- Compras no cartão de outra pessoa: aparecem em "Você deve"; as do cartão da mãe são abatidas do repasse. Análise ganhou "Entre vocês" (saldo líquido com cada pessoa).
- Sobre: créditos.

## 2.15.0 (21/12/2026)
- Faturas futuras mostram as assinaturas e contas no cartão como "previstas" (mensais todo mês, anuais no mês da renovação), calculadas das Contas fixas, sem gravar na planilha. Quando a cobrança acontece, vira o lançamento de verdade. O total da fatura soma o previsto.
- Aba Fatura: a fatura do mês fica sempre como a primeira à esquerda, igual para todos os cartões; setas para ver as anteriores e as próximas (até 12 meses).
- Filtros de categoria mostram o valor em reais (ex.: "Assinaturas · R$ 121").
- No PC: os chips rolam com a roda do mouse, arrastando com o mouse ou pelas setas.
- Menu no padrão do Pit Stop: Abrir planilha, Atualizar dados, Instalar no celular, Novidades e Sobre.
- Automação: instalarAutomacao pede de novo as permissões que faltarem.

## 2.14.0 (19/12/2026)
- Fatura: as compras vêm junto com os dados do mês (antes a lista podia não aparecer). Se não carregar, o app avisa.
- Fatura do PicPay aparece sempre, com o aviso quando nada nela é seu.
- Cores dos bancos: Nubank roxo, Itaú azul, PicPay verde, XP cinza (reservada), Caixa laranja.
- Topo mais limpo: só o olho e o menu. O menu tem Novo lançamento, Atualizar dados, Dinheiro guardado, Metas e investimentos (em breve), Imposto de renda (em breve) e Abrir a planilha.
- Puxar a tela para baixo atualiza os dados.
- Análise: "Saldo do mês" (e do ano) conta todo o dinheiro que entrou e saiu, inclusive o de outras pessoas. O que você tirou do bolso para cobrir as contas da mãe aparece em "Para onde foi" como "Ajuda à mãe".
- Dinheiro guardado saiu da Análise e foi para o menu: mostra onde está, quanto rende, o da sua mãe à parte (só controle) e deixa anotar um saldo novo pelo app (coluna E "Rendimento" na aba Patrimônio).

## 2.13.0 (18/12/2026)
- Análise com Mês e Ano.
- Mês: sobra (entrou menos saiu das contas), 50/40/10 dos seus gastos do mês comparado ao salário líquido, para onde foi o dinheiro, parcelas futuras empilhadas por cartão (com filtro), conta da mãe, quem te deve e dinheiro guardado.
- Gastos do mês por competência: compra no dia em que foi feita, parcela no mês da fatura, pagamento de fatura fora. Faturas antigas sem detalhe contam no mês anterior.
- Ano: entrou, saiu e sobra do ano, barras mês a mês, 50/40/10 e categorias do ano, e quanto o dinheiro guardado cresceu.
- FGTS estimado: soma o valor de "FGTS por mês" (aba Config) a cada mês desde o último valor lançado.
- Nova aba Config (Salário líquido, FGTS por mês, Holerite lido).
- "Saldo nas contas" saiu da Análise.

## 2.12.0 (18/12/2026)
- 5 abas: Início, Fatura, Extrato, Contas, Análise. O + e o olho (menor) foram para o topo.
- Início: faturas em destaque (Nubank grande, os outros cartões menores), valor livre, médias e contas. A sobra do mês foi para a Análise.
- Aba Fatura: escolhe o cartão e a fatura (anteriores, atual e próximas), total, seu e de outras pessoas, compras por dia, filtro por categoria e edição com um toque.
- Extrato: só a movimentação das contas (as compras no crédito estão na aba Fatura).
- Automação: restaurante no crédito, segunda ou quinta, até R$ 120, vira Almoço trabalho para revisar.

## 2.11.0 (18/12/2026)
- "Fatura sem detalhe" virou "Faturas" (conta como gasto essencial). Pagar a fatura agora é "Pagamento de fatura" (não conta como gasto).
- Essenciais: o que não dá para cortar no mês. Transporte (pedágio, estacionamento) passou para não essenciais.
- Compras: campo "Onde comprou" (coluna U "Loja"), com sugestão pela descrição, e ranking "Onde você mais compra" (12 meses) na Análise.
- Contas: faturas dos cartões (a próxima e a seguinte, aberta ou fechada, com o total lançado).
- Análise: "Saldo nas contas" separado do "Dinheiro guardado", que mostra só o seu.
- Automação: datas do CSV do cartão Nubank voltam 1 dia; pagamento de fatura usa a categoria nova.

## Automacao.gs (18/12)
- Almoço do trabalho: restaurante no crédito, segunda ou quinta, até R$ 120, entra como "Almoço trabalho" para revisar (regra aprendida pelo nome vem antes).
- Pagamento de fatura no extrato entra com a categoria "Pagamento de fatura" (não conta como gasto; "Faturas" agora é a fatura sem detalhe).
- CSV da fatura Nubank: a data vem 1 dia depois da compra (UTC); a automação agora volta um dia. O ID dos lançamentos não muda (não duplica).
- Planilha: fechamento do Nubank cartão = 27 em Contas e cartões (compra no dia 28 já vai para a fatura seguinte).

## 2.10.1 (18/12/2026)
- Valor livre: valor e "de R$ 3.000" sem quebrar linha; legenda em linhas próprias.
- Lista do valor livre em seções recolhidas (itens gerais e cada semana); tocar numa semana abre direto nela.
- Essenciais / não essenciais / investimentos: nome inteiro, % embaixo e toque abre a lista por categoria.
- Conta da mãe: devolução conta como valor a menos recebido (1.300 - 200 = 1.100); contas dela pagas abrem a lista.
- Médias, reservas, cartões do topo e "Quem te deve" sem cortar texto.

## 2.10.0 (18/12/2026)
- Valor livre = tudo que não estava planejado, em qualquer categoria, dividido em dois blocos: semanas (rolês: lazer, comer fora, presentes) e itens gerais (o resto e as parcelas, cada uma no mês em que é paga).
- Cota da semana = (valor livre - itens gerais) proporcional aos dias da semana.
- Cada lançamento pode ser forçado para Semana, Itens gerais ou Fora do livre (coluna T "Valor livre").
- Categoria "Faturas" (pagamento de fatura não conta como gasto) e "Fatura sem detalhe" (conta como gasto, fora do livre).
- Quem te deve: mostra por pessoa quanto devia pagar e quanto pagou no mês.
- Análise: tocar numa categoria abre a lista para corrigir.

## 2.9.1 / casca 2.1.0 (18/12/2026)
- Nome novo: "Beri Finanças" (completo) e "Beri" (app instalado). Ícone e cores iguais.
- Página de instalação sem rolagem (ocupa só a altura da tela) e logo menor.

## 2.9.0 (18/12/2026)
- Aba "Orçamento": médias por categoria e valor livre (com valores diferentes por mês).
- Valor livre de salário a salário, semanas de segunda a domingo com cota proporcional aos dias, status De boa / Estourou e marcador de onde devia estar hoje.
- Análise: divisão essenciais / não essenciais / investimentos contra a meta 50/40/10.
- Assinaturas separadas em mensais e anuais. A "Reserva" da 2.6.0 passa para a aba Orçamento.

## 2.8.0 (18/12/2026)
- Olho para esconder valores; o app sempre abre com os valores escondidos.
- Entrou / Meus gastos abrem a lista do mês.
- Editar qualquer lançamento (categoria, descrição) tocando nele, com "mudar também os parecidos"; filtro "Sem categoria" no Extrato.
- Tela inicial sem "Últimos lançamentos".
- Inclui Automacao.gs do commit d4b7e3e.

## 2.7.0 (17/12/2026)
- Contas fixas: coluna M "Vem no boleto de". Conta de gás vem no boleto do Condomínio: ao pagar, informa o total e o gás; o app lança os dois separados.
- Reserva conta pela categoria (Almoço trabalho) ou pelas palavras. Categorias novas: Almoço trabalho e Cuidado pessoal (ícone tesoura).
- Inclui Automacao.gs com as regras de categoria de dezembro (commit 0495d07).

## Automacao.gs (entra na próxima versão)
- Novas regras de categoria aprendidas nos extratos de dezembro: almoço do trabalho (JMRC/July, categoria "Almoço trabalho"), posto Verona, cinema, estacionamento Aliansce, depósito de material, barbearia (categoria nova "Cuidado pessoal").
- Boleto do condomínio no extrato Nubank vira duas linhas, usando a coluna "Vem no boleto de": gás (valor de Contas fixas) e condomínio (total menos o gás), marcando as duas contas fixas. Só `Automacao.gs` mudou.

## 2.6.0 (17/12/2026)
- Contas fixas: Tipo "Reserva" (valor separado por mês para gasto variável) e coluna L "Palavras da reserva". Início mostra "Reservas do mês" com quanto já foi gasto.
- Menu de ajustes único (2.6.0) que inclui os da 2.4 e 2.5.

## 2.5.1 (17/12/2026)
- Corrige: assinatura desativada não vira mais lançamento "No cartão" (o ajuste apaga as que foram criadas).
- Contas fixas conferidas com os extratos de dezembro (Claude no Itaú virtual, Kung Fu em parcelas, internet no Nubank).
- Salário recebido a partir do dia 25 conta no resumo do mês seguinte.

## 2.5.0 / casca 2.0.0 (17/12/2026)
- Tema verde esmeralda no app, na tela de abertura (mar e barco) e no ícone (fruta verde com espirais).
- Casca do GitHub: ícones com nome novo (berry-verde-*.png) e cache v4, para o celular pegar o ícone novo.
- Gastos que voltam: opção "Vou receber de volta" no lançamento (dono "Reembolso saúde"); fora dos seus gastos, em "Te devem" até o reembolso.
- Menu: "Ajustes da versão 2.5.0" (inclui os da 2.4.0).
- Arquivos alterados: Code.gs, Importacao.gs (só no zip), Index.html, Styles.html, Icones.html, Scripts.html.

## 2.4.2 (17/12/2026)
- Automação: pagamento no extrato com o valor exato de uma conta fixa pendente marca a conta como paga (com revisão). Novas regras de categoria. Só `Automacao.gs` mudou.

## 2.4.1 (17/12/2026)
- Automação: cobrança da fatura igual a uma conta fixa no cartão (até 6 dias do vencimento) vira "possível duplicado". Só `Automacao.gs` mudou.

## 2.4.0 (17/12/2026)
- Contas fixas: novas colunas Tipo (Conta / Assinatura / Entrada), Periodicidade (Mensal / Anual) e Mês de renovação.
- Contas pagas com cartão de crédito viram compra automática na fatura (status "No cartão"); boleto/Pix continuam com o botão Paguei.
- Aba Contas: "Pagar (boleto ou Pix)", "A receber", "No cartão, automático" e lista de Assinaturas (mensais e anuais) com o custo por mês.
- Repasse fixo de terceiro (Mãe): sobra fica com você, falta sai do seu bolso; quadro "Conta da mãe" na Análise; fora de "Te devem".
- Menu: "Atualizar contas do mês" e "Ajustes da versão 2.4.0".
- Arquivos alterados: Code.gs, Importacao.gs (só no zip), Index.html, Scripts.html.

## 2.2.1 (17/12/2026)
- Automação: fatura Nubank em CSV com valores "43,00"; estorno cancela a compra; parcelas na fatura certa; regras de categoria ajustadas. Só `Automacao.gs` mudou.

## 2.3.0 (17/12/2026)
- Menu Berry: "Ligar automação (e-mails + Pit Stop)" e "Rodar automação agora".
- Início: quadro "Para revisar" com os lançamentos automáticos; tocar abre a revisão (corrigir, confirmar ou descartar), "Confirmar todos" e "Buscar". Possíveis duplicados aparecem em vermelho.
- Arquivos alterados: Code.gs, Index.html, Scripts.html.

## 2.2.0 (17/12/2026)
- Automação (arquivo novo `Automacao.gs`): lê e-mails do Shell Box, extratos/faturas CSV do Nubank e notificações do celular enviadas por e-mail com "[Berry]" no assunto, e cria lançamentos marcados "[REVISAR]", sem duplicar.
- Envia ao Pit Stop o que for Combustível, Manutenção carro ou pedágio.
- Configuração na aba "Automação" da planilha. Instalar: executar `instalarAutomacao` uma vez.

## 2.1.0 / casca 1.3.0 (17/12/2026)
- Ícone novo: fruta roxa com espirais e cabinho enrolado.
- Abertura: barco com velas e bandeira pirata própria (berry sobre ossos cruzados), mínimo de 10 segundos.
- Arquivos alterados: Code.gs (versão), Index.html, Icones.html, Scripts.html.

## 2.0.0 / casca 1.2.0 (17/12/2026)
- Nome completo Berry Finanças (abreviado Berry) e ícone novo: uma fruta berry roxa (o anterior lembrava Bitcoin).
- Tela refeita no padrão do Pit Stop e do Dragão Guerreiro: tema escuro, fonte Inter, ícones Lucide, mobile first.
- Tela de abertura animada (barquinho no mar) com frases enquanto os dados carregam.
- Barra inferior com botão + : Início, Extrato, Contas e Análise. Troca de mês no topo.
- Lançamento em folha deslizante, mostrando em que fatura a compra cai. Botão "Paguei" sem pop-up.
- Código dividido em Index, Styles, Icones e Scripts (como no Pit Stop).

## 1.4.0 (17/12/2026)
- Menu Berry > Registrar compras da amiga do PicPay: lança as compras parceladas antigas e os reembolsos já recebidos (fica no arquivo de importação, só no zip).

## 1.3.0 (17/12/2026)
- Importação única da planilha antiga (contas fixas, pré-pagos, saldos guardados) pelo menu Berry. O arquivo `Importacao.gs` tem dados pessoais e por isso fica só no zip, fora do GitHub.
- Nova aba Patrimônio (saldo guardado por mês) e card "Dinheiro guardado" na tela Mês.
- Categoria nova: Esportes.

## 1.2.0 / casca 1.1.0 (17/12/2026)
- Nome do app passa a ser Berry (era Tesouro). Novo ícone.
- O link da casca muda para https://w4llolv.github.io/berry/ depois que o repositório for renomeado para `berry`.

## 1.1.0 / casca 1.0.0 (17/12/2026)
- Nome Tesouro, cores e ícone.
- Casca instalável no GitHub Pages, igual ao Dragão Guerreiro.
- Versão aparece no topo do app; link `/exec?teste=1` confirma a implantação.
- Mensagem de erro visível quando a planilha não carrega; funciona também fora da planilha (abre pelo ID).

## 1.0.0 (17/12/2026)
- Lançar (com parcelas), Mês (resumo) e Contas fixas (status mensal, botão Paguei).
