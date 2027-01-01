/**
 * Beri Finanças - Automação (novo na 2.1.0)
 *
 * Lê e-mails e cria lançamentos sozinho, marcados para revisão:
 *   1. Shell Box: "Pagamento feito com sucesso" (abastecimento). Também vai para o Pit Stop.
 *   2. Nubank: extrato da conta (CSV anexo) e fatura do cartão (CSV anexo), quando você pede pelo app.
 *   3. Notificações do celular: e-mails enviados pelo app Notifica Compras a cada notificação de compra/Pix dos
 *      bancos, com "Notifica Compras - Notificação" ou "- Nova movimentação" no assunto. Os assuntos antigos ("[Berry]", "[Beri]" e
 *      "Beri Finanças | Notificação") continuam valendo.
 * E manda para o Pit Stop os gastos de Combustível, Manutenção carro e pedágio lançados no Beri.
 *
 * Regras:
 *   - Todo lançamento automático tem ID começando com "AUTO-" e Observação começando com "[REVISAR]".
 *   - Nada duplica: cada e-mail/linha de extrato vira uma chave única (ID). Rodar de novo não repete.
 *   - Se já existir um lançamento parecido (mesma conta e valor, data a 1 dia), entra marcado
 *     "[REVISAR: possível duplicado ...]" para você decidir.
 *   - Configuração na aba "Automação" da planilha (criada sozinha).
 *
 * Instalar: no editor, escolha a função instalarAutomacao e clique em Executar (uma vez).
 */

const AUTO = {
  ABA: 'Automação',
  PIT_STOP_ID_PADRAO: '1r2lSuqpqIFoYYYtVQjjCM4EwOz0kRs9-X2iPtQxY_bw',
  MARCA: '[REVISAR]',
  ORIGEM_NOTIF: 'Notificação celular',
  ORIGEM_EXTRATO: 'Extrato por e-mail',
  ORIGEM_SHELL: 'Shellbox',
  MINUTOS: 30,
};

// Chave (coluna A da aba Automação) -> [valor padrão, explicação]
const AUTO_CHAVES = {
  'Ligado': ['Sim', 'Sim ou Não. Desliga tudo sem apagar o gatilho.'],
  'Ler e-mails desde': [null, 'Data (dd/mm/aaaa). E-mails mais antigos são ignorados. Volte a data para puxar compras antigas.'],
  'Conta do Shell Box': ['Nubank cartão', 'Conta/cartão que paga o Shell Box (igual à aba Contas e cartões).'],
  'Forma do Shell Box': ['Crédito', 'Crédito, Débito ou Pix.'],
  'Meu nome nos extratos': ['', 'Parte do seu nome como aparece nos Pix entre suas contas (vira Transferência, não despesa).'],
  'Quem paga pela amiga': ['', 'Nomes (separados por ;) de quem manda o Pix da parcela da amiga. Vira "Reembolso de terceiro", dono Amiga PicPay.'],
  'Quem manda o repasse da mãe': ['', 'Nomes (separados por ;) como aparecem no Pix da mãe. Pix recebido vira repasse (dono Mãe); Pix enviado a ela vira "Devolução para a mãe".'],
  'Pit Stop - planilha': [null, 'ID da planilha "App | Pit Stop". Vazio = não envia nada.'],
  'Enviar ao Pit Stop desde': [null, 'Só envia ao Pit Stop lançamentos com data a partir desta.'],
  'Última execução': ['', '(preenchido sozinho)'],
  'Resultado': ['', '(preenchido sozinho)'],
};

// Palavra na descrição -> categoria. Você pode acrescentar regras na aba Automação (colunas E e F).
const AUTO_REGRAS_PADRAO = [
  ['pagamento de fatura', 'Pagamento de fatura'], ['pagamento fatura', 'Pagamento de fatura'], ['fatura do cartao', 'Pagamento de fatura'],
  ['barbearia', 'Cuidado pessoal'], ['barbershop', 'Cuidado pessoal'], ['salao', 'Cuidado pessoal'],
  ['jmrc', 'Almoço trabalho'], ['july', 'Almoço trabalho'], ['verona', 'Combustível'],
  ['mercadocar', 'Manutenção carro'], ['mercado car', 'Manutenção carro'], ['funilaria', 'Manutenção carro'],
  ['autocenter', 'Manutenção carro'], ['lava rapido', 'Lava-rápido'], ['wash', 'Lava-rápido'], ['lava jato', 'Lava-rápido'],
  ['juniya', 'Cuidado pessoal'], ['junya', 'Cuidado pessoal'], ['shincheon', 'Cuidado pessoal'], ['lente de contato', 'Saúde'], ['lentes', 'Saúde'],
  ['shellbox', 'Combustível'], ['eventim', 'Lazer e rolês'], ['sympla', 'Lazer e rolês'], ['decolar', 'Lazer e rolês'],
  ['hirota', 'Mercado'], ['amazonprime', 'Compras'], ['ultragaz', 'Contas de casa'], ['liquigas', 'Contas de casa'],
  ['autopass', 'Transporte'], ['bilhete unico', 'Transporte'], ['magalupay', 'Compras'],
  ['shell', 'Combustível'], ['posto', 'Combustível'], ['ipiranga', 'Combustível'], ['petrobras', 'Combustível'],
  ['auto posto', 'Combustível'], ['combustiveis', 'Combustível'],
  ['pedagio', 'Estacionamento e pedágio'], ['sem parar', 'Estacionamento e pedágio'], ['conectcar', 'Estacionamento e pedágio'], ['veloe', 'Estacionamento e pedágio'],
  ['uber', 'Transporte'], ['99app', 'Transporte'], ['99 ', 'Transporte'], ['estapar', 'Estacionamento e pedágio'], ['estacionamento', 'Estacionamento e pedágio'],
  ['estac ', 'Estacionamento e pedágio'], ['parking', 'Estacionamento e pedágio'], ['cartao top', 'Transporte'],
  ['ifood', 'Alimentação fora'], ['rappi', 'Alimentação fora'], ['restaurante', 'Alimentação fora'], ['lanchonete', 'Alimentação fora'],
  ['padaria', 'Alimentação fora'], ['burger', 'Alimentação fora'], ['mcdonalds', 'Alimentação fora'], ['pizza', 'Alimentação fora'],
  ['mercado', 'Mercado'], ['supermercado', 'Mercado'], ['carrefour', 'Mercado'], ['assai', 'Mercado'], ['atacadao', 'Mercado'],
  ['pao de acucar', 'Mercado'], ['extra ', 'Mercado'], ['hortifruti', 'Mercado'], ['sams club', 'Mercado'],
  ['farmacia', 'Saúde'], ['drogasil', 'Saúde'], ['droga raia', 'Saúde'], ['drogaria', 'Saúde'], ['pague menos', 'Saúde'],
  ['netflix', 'Assinaturas'], ['spotify', 'Assinaturas'], ['claude', 'Assinaturas'], ['anthropic', 'Assinaturas'],
  ['uber one', 'Assinaturas'], ['youtube', 'Assinaturas'], ['google one', 'Assinaturas'], ['amazon prime', 'Assinaturas'],
  ['enel', 'Contas de casa'], ['sabesp', 'Contas de casa'], ['comgas', 'Contas de casa'], ['naturgy', 'Contas de casa'],
  ['vivo', 'Contas de casa'], ['claro', 'Contas de casa'], ['tim ', 'Contas de casa'], ['nucel', 'Contas de casa'],
  ['detran', 'Documentos e seguro do carro'], ['ipva', 'Documentos e seguro do carro'], ['licenciamento', 'Documentos e seguro do carro'], ['autopecas', 'Manutenção carro'], ['oficina', 'Manutenção carro'], ['pneu', 'Manutenção carro'],
  ['petz', 'Pets'], ['cobasi', 'Pets'], ['petshop', 'Pets'],
  ['kabum', 'Compras'], ['mercadolivre', 'Compras'], ['mercado livre', 'Compras'], ['amazon', 'Compras'], ['shopee', 'Compras'],
  ['magalu', 'Compras'], ['magazine luiza', 'Compras'], ['aliexpress', 'Compras'], ['shein', 'Compras'],
  ['decathlon', 'Esportes'], ['centauro', 'Esportes'], ['ticketsports', 'Esportes'], ['smart fit', 'Esportes'],
  ['cinema', 'Lazer e rolês'], ['ingresso', 'Lazer e rolês'], ['bar ', 'Lazer e rolês'],
  ['multiplex', 'Lazer e rolês'], ['cinemark', 'Lazer e rolês'], ['kinoplex', 'Lazer e rolês'],
  ['aliansce', 'Estacionamento e pedágio'], ['conibase', 'Compras'], ['deposito', 'Compras'], ['leroy', 'Compras'],
];

/* ================= Instalação e gatilho ================= */

/** Rode uma vez pelo editor (ou pelo menu Beri da planilha). */
function instalarAutomacao() {
  // Consentimento granular do Google: se a permissão do Gmail ficou desmarcada, pede de novo.
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  prepararAbaAutomacao_();
  garantirContaNubank_();
  garantirOrigem_(AUTO.ORIGEM_NOTIF);
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'automacaoRodar')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('automacaoRodar').timeBased().everyMinutes(AUTO.MINUTOS).create();
  const r = automacaoRodarAgora();
  const msg = 'Automação ligada: roda a cada ' + AUTO.MINUTOS + ' min.\n' + r;
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) {}
  return msg;
}

function desligarAutomacao() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'automacaoRodar')
    .forEach(t => ScriptApp.deleteTrigger(t));
  return 'Automação desligada.';
}

/** Chamado pelo gatilho. */
function automacaoRodar() { automacaoRodarAgora(); }

function automacaoRodarAgora() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return 'Já está rodando.';
  const res = { criados: 0, duplicadosSuspeitos: 0, pitStop: 0, erros: [] };
  try {
    const cfg = lerConfigAuto_();
    if (String(cfg['Ligado']).toLowerCase() !== 'sim') return 'Desligado na aba Automação.';
    const ctx = contextoLancamentos_(cfg);
    const novos = [];
    try { res.faturas = lerFaturasFechadas_(cfg); } catch (e) { res.erros.push('Faturas fechadas: ' + e.message); }
    [lerShellBox_, lerNubankCsv_, lerNotificacoes_].forEach(fn => {
      try { fn(cfg, ctx, novos); } catch (e) { res.erros.push(fn.name + ': ' + e.message); }
    });
    if (novos.length) {
      const ini = gravarLinhas_(novos.map(n => n.linha));
      try { gravarLocalEBanco_(ini, novos); } catch (e) { res.erros.push('Nome no banco: ' + e.message); }
      try { marcarRepetidasNaPlanilha_(ctx.marcar); } catch (e) { res.erros.push('Repetidas: ' + e.message); }
      marcarFixasPagas_(ctx.fixasMarcar);
      try { substituirFixasNoCartao_(ctx.substituir); } catch (e) { res.erros.push('Contas fixas no cartão: ' + e.message); }
      try { vincularEstornos_(); } catch (e) { res.erros.push('Estornos: ' + e.message); }
      res.criados = novos.length;
      res.duplicadosSuspeitos = novos.filter(n => n.suspeito).length;
    }
    try { res.pitStop = sincronizarPitStop_(cfg, novos); } catch (e) { res.erros.push('Pit Stop: ' + e.message); }
  } finally {
    const txt = res.criados + ' novo(s), ' + res.duplicadosSuspeitos + ' possível(is) duplicado(s), ' +
      (res.faturas ? res.faturas + ' fatura(s) fechada(s) lida(s), ' : '') +
      res.pitStop + ' enviado(s) ao Pit Stop' + (res.erros.length ? '. ERROS: ' + res.erros.join(' | ') : '');
    try { gravarConfigAuto_({ 'Última execução': new Date(), 'Resultado': txt }); } catch (e) {}
    lock.releaseLock();
    res.txt = txt;
  }
  return res.txt;
}

/* ================= Aba de configuração ================= */

function prepararAbaAutomacao_() {
  const ss = ss_();
  let sh = ss.getSheetByName(AUTO.ABA);
  if (!sh) {
    sh = ss.insertSheet(AUTO.ABA);
    sh.getRange(1, 1, 1, 6).setValues([['Configuração', 'Valor', 'Explicação', '', 'Palavra na descrição', 'Categoria']])
      .setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 190); sh.setColumnWidth(2, 260); sh.setColumnWidth(3, 420);
    sh.setColumnWidth(5, 190); sh.setColumnWidth(6, 170);
    sh.getRange('E2').setNote('Regras suas (têm prioridade sobre as do código). Ex.: "academia" -> Esportes. ' +
      'Sem acento e minúsculas. O Beri também aprende com as categorias que você já usou.');
  }
  const atuais = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getValues().map(r => r[0]);
  const hoje = new Date(); hoje.setHours(12, 0, 0, 0);
  const padroes = {
    'Ler e-mails desde': hoje,
    'Pit Stop - planilha': AUTO.PIT_STOP_ID_PADRAO,
    'Enviar ao Pit Stop desde': hoje,
    'Meu nome nos extratos': String(DONO_PADRAO).toUpperCase(),
  };
  Object.keys(AUTO_CHAVES).forEach(k => {
    if (atuais.indexOf(k) >= 0) return;
    const v = padroes.hasOwnProperty(k) ? padroes[k] : AUTO_CHAVES[k][0];
    sh.appendRow([k, v, AUTO_CHAVES[k][1]]);
  });
  ['Ler e-mails desde', 'Enviar ao Pit Stop desde', 'Última execução'].forEach(k => {
    const i = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().findIndex(r => r[0] === k);
    if (i >= 0) sh.getRange(i + 1, 2).setNumberFormat(k === 'Última execução' ? 'dd/MM/yyyy HH:mm' : 'dd/MM/yyyy');
  });
  return sh;
}

function lerConfigAuto_() {
  const sh = ss_().getSheetByName(AUTO.ABA) || prepararAbaAutomacao_();
  const n = Math.max(sh.getLastRow() - 1, 1);
  const v = sh.getRange(2, 1, n, 6).getValues();
  const cfg = {};
  Object.keys(AUTO_CHAVES).forEach(k => { cfg[k] = AUTO_CHAVES[k][0]; });
  const regras = [];
  v.forEach(r => {
    if (r[0] !== '' && AUTO_CHAVES.hasOwnProperty(r[0])) cfg[r[0]] = r[1];
    if (r[4] !== '' && r[5] !== '') regras.push([normalizar_(r[4]), String(r[5])]);
  });
  cfg.regras = regras.concat(AUTO_REGRAS_PADRAO.map(x => [normalizar_(x[0]), x[1]]));
  cfg.desde = cfg['Ler e-mails desde'] instanceof Date ? cfg['Ler e-mails desde'] : new Date();
  cfg.nome = normalizar_(cfg['Meu nome nos extratos'] || DONO_PADRAO);
  cfg.pagadoresAmiga = String(cfg['Quem paga pela amiga'] || '').split(';').map(normalizar_).filter(Boolean);
  cfg.nomesMae = String(cfg['Quem manda o repasse da mãe'] || '').split(';').map(normalizar_).filter(Boolean);
  return cfg;
}

function gravarConfigAuto_(pares) {
  const sh = ss_().getSheetByName(AUTO.ABA);
  if (!sh) return;
  const col = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => r[0]);
  Object.keys(pares).forEach(k => {
    const i = col.indexOf(k);
    if (i >= 0) sh.getRange(i + 1, 2).setValue(pares[k]);
  });
}

/** A conta do Nubank (débito/Pix) não estava cadastrada; cria se faltar. */
function garantirContaNubank_() {
  const sh = aba_(ABA.CONTAS);
  const v = sh.getRange(1, 1, sh.getMaxRows(), 1).getValues().map(r => r[0]);
  if (v.indexOf('Nubank conta') >= 0) return;
  let linha = v.findIndex((x, i) => i > 0 && x === '');
  linha = linha < 0 ? v.length + 1 : linha + 1;
  sh.getRange(linha, 1, 1, 6).setValues([['Nubank conta', 'Nubank', 'Conta corrente', '', '', 'Sim']]);
}

function garantirOrigem_(nome) {
  const sh = aba_(ABA.LISTAS);
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const c = head.indexOf('Origem') + 1;
  if (!c) return;
  const vals = sh.getRange(2, c, sh.getMaxRows() - 1, 1).getValues().map(r => r[0]);
  if (vals.indexOf(nome) >= 0) return;
  const i = vals.findIndex(x => x === '');
  sh.getRange((i < 0 ? vals.length : i) + 2, c).setValue(nome);
}

/* ================= Contexto: o que já existe ================= */

function contextoLancamentos_(cfg) {
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  const ctx = { ids: new Set(), porContaValor: {}, aprendidas: {}, fixasLanc: [], substituir: [], parcelas: [], cheias: [], marcar: [] };
  if (ult >= 2) {
    sh.getRange(2, 1, ult - 1, 15).getValues().forEach(r => {
      if (!r[0]) return;
      ctx.ids.add(String(r[0]));
      // Conta fixa lançada pelo Beri no cartão (Spotify, Netflix...): a cobrança real da fatura substitui esta linha
      if (r[12] === 'Script contas fixas' && r[7] === 'Crédito' && r[1] instanceof Date)
        ctx.fixasLanc.push({ id: String(r[0]), data: r[1], conta: String(r[6]), desc: String(r[2]), valor: Number(r[4]) || 0 });
      const k = r[6] + '|' + centavos_(r[4]);
      (ctx.porContaValor[k] = ctx.porContaValor[k] || []).push({ id: String(r[0]), data: r[1], origem: r[12], k: Number(r[9]) || 1, n: Number(r[10]) || 1 });
      // Para achar parcelas que já existem e a compra parcelada que entrou pelo valor cheio (2.20.0)
      if (r[7] === 'Crédito' && r[3] === 'Despesa' && r[1] instanceof Date && !ehRepetida_(r)) {
        const e = { id: String(r[0]), data: r[1], conta: String(r[6]), valor: Number(r[4]) || 0, k: Number(r[9]) || 1, n: Number(r[10]) || 1 };
        if (e.n > 1) ctx.parcelas.push(e); else ctx.cheias.push(e);
      }
      // Aprende: categoria de lançamentos já revisados ou manuais
      if (r[5] && String(r[14]).indexOf('[REVISAR') !== 0) ctx.aprendidas[chaveDesc_(r[2])] = r[5];
    });
  }
  try { ctx.nomes = lerNomes_(); } catch (e) { ctx.nomes = {}; }
  ctx.fixasPendentes = fixasPendentes_();
  ctx.fixasMarcar = [];
  try { ctx.assinInativas = lerFixas_().filter(f => !f.ativa && f.tipo === 'Assinatura'); } catch (e) { ctx.assinInativas = []; }
  JSON.parse(PropertiesService.getScriptProperties().getProperty('AUTO_DESCARTADOS') || '[]')
    .forEach(id => ctx.ids.add(id));
  return ctx;
}

/**
 * Monta a linha (A..O) de um lançamento automático, sem duplicar.
 * d = {chave, data(Date), descricao, tipo, valor, categoria, conta, forma, parcela, parcelas, origem, obs}
 */
function novoAuto_(cfg, ctx, novos, d) {
  const id = 'AUTO-' + d.chave;
  // Nome como veio do banco/notificação (fica guardado na coluna W; a Descrição pode virar o seu nome)
  const nomeBanco = limpar_(d.nomeBanco || d.descricao || '');
  if (ctx.ids.has(id)) return null;
  ctx.ids.add(id);
  const valor = Math.round(Math.abs(Number(d.valor)) * 100) / 100;
  if (!valor) return null;
  // Pix de quem paga a parcela da amiga: é dinheiro dela voltando, não receita
  if (d.tipo === 'Receita' && (cfg.pagadoresAmiga || []).some(x => normalizar_(d.descricao + ' ' + d.obs).indexOf(x) >= 0)) {
    d.tipo = 'Reembolso de terceiro'; d.dono = 'Amiga PicPay'; d.categoria = 'Repasse de terceiros'; d.descricao = 'Amiga PicPay: pagamento';
  }
  // Pix da mãe (repasse das contas dela) e o que você devolve a ela quando manda a mais
  const daMae = /conta$/.test(String(d.conta)) && (cfg.nomesMae || []).some(x => normalizar_(d.descricao + ' ' + d.obs).indexOf(x) >= 0);
  if (daMae && d.tipo === 'Receita') {
    d.tipo = 'Reembolso de terceiro'; d.dono = 'Mãe'; d.categoria = 'Repasse de terceiros'; d.descricao = 'Repasse da mãe';
  } else if (daMae && d.tipo === 'Despesa') {
    d.dono = 'Mãe'; d.categoria = 'Repasse de terceiros'; d.descricao = 'Devolução para a mãe';
  }
  // Cobrança real de uma conta fixa que o Beri já tinha lançado no cartão: troca a linha prevista pela real
  const fixaCartao = d.tipo === 'Despesa' && d.forma === 'Crédito' ? fixaNoCartaoParecida_(ctx, d, valor) : null;
  if (fixaCartao) {
    fixaCartao.usada = true;
    ctx.substituir.push({ velho: fixaCartao.id, novo: id, data: d.data, valor: valor });
    d.obs = 'Cobrança real de "' + fixaCartao.desc + '" (substituiu a linha prevista de ' + fixaCartao.valor.toFixed(2).replace('.', ',') + '). ' + (d.obs || '');
  }
  // Parcela que já está lançada (gerada pelo Beri, vinda da notificação ou lançada à mão): não lança de novo.
  // Duas compras iguais no mesmo CSV continuam entrando (o CSV não é comparado com ele mesmo).
  const nParc = Number(d.parcelas) || 1, kParc = Number(d.parcela) || 1;
  if (d.forma === 'Crédito' && nParc > 1) {
    // A gerada pelo Beri procura qualquer linha da mesma parcela; a que vem do banco não casa com outra do mesmo CSV
    const livre = x => d.gerada ? !x.pelaGerada : !x.usada;
    const ja = ctx.parcelas.find(x => livre(x) && x.conta === d.conta && x.n === nParc && x.k === kParc &&
      Math.abs(x.valor - valor) <= 0.05 && d.data instanceof Date && Math.abs(x.data - d.data) <= 40 * 864e5 &&
      (d.gerada || /-P\d+$/.test(x.id) || x.id.indexOf('AUTO-NUC-') !== 0));
    if (ja) { if (d.gerada) ja.pelaGerada = true; else ja.usada = true; return null; }
  }
  // Compra parcelada que também entrou pelo valor cheio (notificação sem "em Nx"): a de valor cheio fica como repetida
  let cheia = null, parcelaDeCheia = null;
  if (d.forma === 'Crédito' && d.tipo !== 'Receita' && d.data instanceof Date && !d.gerada) {
    const perto = x => x.conta === d.conta && Math.abs(x.data - d.data) <= 4 * 864e5;
    if (nParc > 1 && kParc === 1) {
      cheia = ctx.cheias.find(x => !x.usada && perto(x) && Math.abs(x.valor - valor * nParc) <= 0.01 * nParc + 0.01);
      if (cheia) { cheia.usada = true; d.totalCheio = cheia.valor; }
    } else if (nParc === 1) {
      parcelaDeCheia = ctx.parcelas.find(x => x.k === 1 && perto(x) && Math.abs(x.valor * x.n - valor) <= 0.01 * x.n + 0.01);
    }
  }
  const k = d.conta + '|' + centavos_(valor);
  const tol = (d.parcela > 1 ? 40 * 24 : 36) * 3600 * 1000; // parcelas: a data é estimada
  // Conta fixa no cartão (lançada pelo Beri no dia do vencimento): a cobrança real varia uns dias.
  // Outra parcela da mesma compra (mesmo valor e data, número diferente) não é repetida
  const outraParcela = x => nParc > 1 && x.n === nParc && x.k !== kParc;
  // Duas linhas iguais no MESMO arquivo do banco são duas cobranças de verdade (ex.: dois estacionamentos no dia)
  const mesmoArquivo = x => !!ctx.arquivo && x.arquivo === ctx.arquivo;
  const parecido = (ctx.porContaValor[k] || []).find(x => x.data instanceof Date && !(fixaCartao && x.id === fixaCartao.id) && !outraParcela(x) && !mesmoArquivo(x) &&
    Math.abs(x.data - d.data) <= (x.origem === 'Script contas fixas' ? Math.max(tol, 6 * 24 * 3600 * 1000) : tol));
  (ctx.porContaValor[k] = ctx.porContaValor[k] || []).push({ id: id, data: d.data, k: kParc, n: nParc, arquivo: ctx.arquivo || '' });
  let marca = parecido ? '[REVISAR: possível duplicado de ' + parecido.id + ']'
    : parcelaDeCheia ? '[REVISAR: possível duplicado de ' + parcelaDeCheia.id + ' (valor cheio da compra parcelada em ' + parcelaDeCheia.n + 'x)]'
    : d.gerada ? '' : AUTO.MARCA;
  // Conta fixa pendente do mês com o mesmo valor (paga por boleto/Pix): marca como paga e usa os dados dela
  if (!parecido && (d.tipo === 'Despesa' || d.tipo === 'Receita') && /conta$/.test(String(d.conta))) {
    const fx = (ctx.fixasPendentes || []).find(f => !f.usada && f.centavos === centavos_(valor) &&
      f.entrada === (d.tipo === 'Receita') && Math.abs(f.venc - d.data) <= 20 * 24 * 3600 * 1000);
    if (fx) {
      fx.usada = true;
      ctx.fixasMarcar.push({ linha: fx.linha, id: id, data: d.data, valor: valor, entrada: fx.entrada });
      d.descricao = fx.nome; d.categoria = fx.categoria || d.categoria; d.dono = fx.dono || d.dono;
      if (fx.entrada && fx.dono && fx.dono !== DONO_PADRAO) d.tipo = 'Reembolso de terceiro';
      marca = '[REVISAR: conta fixa "' + fx.nome + '" marcada como paga]';
    }
  }
  // Nome que você já ensinou (aba Nomes): entra com o seu nome, local e categoria, sem revisão.
  // Lugar de vários usos (ex.: Sesc): só o local; o resto você revisa.
  let local = d.local || '';
  const regra = !d.categoria && (d.tipo || 'Despesa') === 'Despesa' && !nomeGenerico_(nomeBanco, d.forma) && ctx.nomes
    ? ctx.nomes[chaveNome_(nomeBanco)] || null : null;
  if (regra) {
    if (regra.local) local = regra.local;
    if (regra.sempre) {
      if (regra.meuNome) d.descricao = regra.meuNome;
      if (regra.categoria) d.categoria = regra.categoria;
      if (marca === AUTO.MARCA) marca = '';
    } else if (marca === AUTO.MARCA) marca = '[REVISAR: lugar com vários usos' + (regra.local ? ' (' + regra.local + ')' : '') + ']';
  }
  let categoria = d.categoria || categorizar_(cfg, ctx, d.descricao, d.tipo);
  // Almoço do trabalho: restaurante no crédito, segunda ou quinta (dias de escritório), até R$ 120.
  // Regra aprendida pelo nome (lançamentos já revisados) vem antes desta.
  if (!d.categoria && categoria === 'Alimentação fora' && d.forma === 'Crédito' && valor <= 120 &&
      d.data instanceof Date && [1, 4].indexOf(d.data.getDay()) >= 0 && !ctx.aprendidas[chaveDesc_(d.descricao)]) {
    categoria = 'Almoço trabalho';
    marca = (marca === AUTO.MARCA ? '[REVISAR: almoço do trabalho? seg/qui até R$ 120]' : marca + ' (almoço do trabalho?)');
  }
  // Assinatura que está desligada em Contas fixas apareceu numa cobrança: pergunta se ele reativou
  if (d.tipo === 'Despesa') {
    const desl = (ctx.assinInativas || []).find(f => nomeBate_(f.nome, d.descricao + ' ' + (d.obs || '')));
    if (desl) marca = '[REVISAR: a assinatura "' + desl.nome + '" está desligada. Você reativou? Se sim, ligue em menu > Assinaturas]';
  }
  if (fixaCartao && !parecido && marca === AUTO.MARCA) marca = '';
  const linha = [
    id, d.data, d.descricao, d.tipo || 'Despesa', valor, categoria, d.conta, d.forma || '',
    d.dono || DONO_PADRAO, d.parcela || 1, d.parcelas || 1, d.grupo || '', d.origem, '',
    (marca + ' ' + (d.obs || '')).trim().slice(0, 450),
  ];
  const n = { linha: linha, suspeito: !!(parecido || parcelaDeCheia), extra: d.extra || null, local: local, nomeBanco: nomeBanco };
  novos.push(n);
  // A compra de valor cheio que já estava lançada passa a ser a repetida (a parcela do banco é a certa)
  if (cheia && !parecido) {
    const nota = '[REVISAR: possível duplicado de ' + id + ' (valor cheio da compra parcelada em ' + nParc + 'x)]';
    const nv = novos.find(x => x.linha[0] === cheia.id);
    if (nv) nv.linha[14] = (nota + ' ' + String(nv.linha[14]).replace(/^\[REVISAR[^\]]*\]\s*/, '')).trim().slice(0, 450);
    else ctx.marcar.push({ id: cheia.id, nota: nota });
  }
  // Para as próximas linhas da mesma execução
  if (d.forma === 'Crédito' && (d.tipo || 'Despesa') === 'Despesa' && d.data instanceof Date && !parecido && !parcelaDeCheia) {
    const e = { id: id, data: d.data, conta: String(d.conta), valor: valor, k: kParc, n: nParc };
    if (nParc > 1) ctx.parcelas.push(Object.assign(e, { usada: true, pelaGerada: !!d.gerada })); else ctx.cheias.push(e);
  }
  return n;
}

function categorizar_(cfg, ctx, desc, tipo) {
  if (tipo === 'Transferência') return 'Entre minhas contas';
  if (tipo === 'Receita') return 'Outras receitas';
  const aprendida = ctx.aprendidas[chaveDesc_(desc)];
  if (aprendida) return aprendida;
  const t = ' ' + normalizar_(desc) + ' ';
  // Palavras curtas (bar, tim, 99...) só valem como palavra inteira: "bar" não pega "barbearia".
  const r = cfg.regras.find(x => x[0] && t.indexOf(x[0].length <= 5 ? ' ' + x[0] + ' ' : x[0]) >= 0);
  return r ? r[1] : 'Imprevistos';
}

/** Contas fixas "Pendente" (Status mensal) do mês passado, atual e próximo, com valor. */
function fixasPendentes_() {
  const st = ss_().getSheetByName(ABA.STATUS);
  if (!st || typeof lerFixas_ !== 'function') return [];
  const ult = ultimaLinha_(st, 1);
  if (ult < 2) return [];
  const cad = {};
  lerFixas_().forEach(f => { cad[f.nome] = f; });
  const hoje = new Date(), ini = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1), fim = new Date(hoje.getFullYear(), hoje.getMonth() + 2, 1);
  return st.getRange(2, 1, ult - 1, 7).getValues().map((r, i) => ({ r: r, linha: i + 2 }))
    .filter(o => o.r[0] instanceof Date && o.r[0] >= ini && o.r[0] < fim && o.r[4] === 'Pendente' && Number(o.r[2]) > 0)
    .map(o => {
      const f = cad[o.r[1]] || {};
      if (f.modo === 'Cartão') return null;
      return {
        linha: o.linha, nome: o.r[1], centavos: centavos_(o.r[2]),
        venc: o.r[3] instanceof Date ? o.r[3] : o.r[0], categoria: f.categoria, dono: f.dono,
        entrada: f.modo === 'Entrada',
      };
    }).filter(Boolean);
}

function marcarFixasPagas_(lista) {
  if (!lista || !lista.length) return;
  const st = aba_(ABA.STATUS);
  lista.forEach(x => st.getRange(x.linha, 3, 1, 5).setValues([[x.valor, st.getRange(x.linha, 4).getValue(),
    x.entrada ? 'Recebido' : 'Pago', x.data, x.id]]));
}

/* ================= 1. Shell Box ================= */

function lerShellBox_(cfg, ctx, novos) {
  const q = 'from:(e.shell.com.br) subject:"Pagamento feito com sucesso" after:' + seg_(cfg.desde);
  buscarMensagens_(q).forEach(m => {
    const p = parseShellBox_(textoDe_(m));
    if (!p) return;
    novoAuto_(cfg, ctx, novos, {
      chave: 'SB-' + p.id, data: p.data || m.getDate(),
      descricao: 'Shell Box - ' + p.combustivel, tipo: 'Despesa', valor: p.valor,
      categoria: 'Combustível', conta: cfg['Conta do Shell Box'], forma: cfg['Forma do Shell Box'],
      origem: AUTO.ORIGEM_SHELL,
      obs: 'Shell Box: ' + p.combustivel + ', ' + String(p.litros).replace('.', ',') + ' L, ' + p.posto + ' (ID ' + p.id + ')',
      extra: { tipo: 'abastecimento', idExterno: 'shellbox:' + p.id, litros: p.litros, posto: p.posto, combustivel: p.combustivel },
    });
  });
}

/** Lê o texto do e-mail "Pagamento feito com sucesso" do Shell Box. */
function parseShellBox_(t) {
  const id = (t.match(/ID da Transa\S*o:?\s*(\d+)/i) || [])[1];
  if (!id) return null;
  const valor = numBR_((t.match(/Valor final pago:?\s*R\$\s*([\d.,]+)/i) ||
    t.match(/Valor total do abastecimento:?\s*R\$\s*([\d.,]+)/i) || [])[1]);
  const dh = t.match(/(\d{2})\/(\d{2})\/(\d{4})\s*(?:às)?\s*(\d{2}):(\d{2})/);
  return {
    id: id,
    valor: valor,
    data: dh ? new Date(+dh[3], +dh[2] - 1, +dh[1], 12) : null,
    combustivel: limpar_((t.match(/Combust\S*vel:?\s*([^\n|]+)/i) || [])[1]) || 'Combustível',
    litros: numBR_((t.match(/Litros abastecidos:?\s*([\d.,]+)/i) || [])[1]),
    // "Posto:" com dois-pontos (o e-mail também tem "Encontrar posto" com um link, que não é o nome)
    posto: limpar_((t.match(/\bPosto:\s*([^\n|<\[(]+?)(?:\s*CNPJ|\n|\||$)/i) || [])[1]),
  };
}

/* ================= 2. Nubank (CSV anexo) ================= */

function lerNubankCsv_(cfg, ctx, novos) {
  const q = 'from:(nubank.com.br) has:attachment filename:csv after:' + seg_(cfg.desde);
  buscarMensagens_(q).forEach(m => {
    m.getAttachments().forEach(a => {
      if (!/\.csv$/i.test(a.getName())) return;
      const txt = a.getDataAsString('UTF-8').replace(/^\uFEFF/, '');
      const lista = parseNubankCsv_(txt, cfg);
      ctx.arquivo = m.getId() + '|' + a.getName();
      // Compra parcelada nova (parcela 1/N que entrou agora, sem repetir outra linha): lança também as próximas
      // parcelas, que já ocupam as faturas e o valor livre dos meses seguintes. Compras antigas já têm as parcelas.
      const comecos = [];
      lista.forEach(d => {
        if (d.forma === 'Crédito' && d.parcelas > 1 && d.parcela === 1) {
          const n = novoAuto_(cfg, ctx, novos, d);
          if (n && !n.suspeito) comecos.push(Object.assign({}, d, { descricao: n.linha[2], categoria: n.linha[5], local: n.local, nomeBanco: n.nomeBanco }));
        } else lancarNubankConta_(cfg, ctx, novos, d);
      });
      comecos.forEach(d => lancarParcelasFuturas_(cfg, ctx, novos, d));
      ctx.arquivo = '';
      // Arquivo "Nubank_2027-01-06.csv" = fatura que vence em 06/01/2027: o total confere a fatura no app
      const mv = String(a.getName()).match(/(\d{4})-(\d{2})-(\d{2})\.csv$/i);
      if (mv && lista.some(d => d.forma === 'Crédito')) {
        const total = totalFaturaCsv_(txt);
        if (total !== null) registrarFatura_({ cartao: 'Nubank cartão', venc: new Date(+mv[1], +mv[2] - 1, +mv[3]), total: total,
          origem: 'CSV do banco', soCompletar: true });
      }
    });
  });
}

/**
 * Próximas parcelas (p+1..N) de uma compra parcelada da fatura, com a mesma data da compra e o mesmo Grupo.
 * Não lança a que já existe (vinda da notificação, à mão ou do CSV de outra fatura). Quando a mesma compra
 * entrou pelo valor cheio, divide esse valor (a primeira parcela leva os centavos que sobram, igual aos bancos).
 */
function lancarParcelasFuturas_(cfg, ctx, novos, d) {
  const n = d.parcelas;
  const vals = d.totalCheio ? dividirParcelas(d.totalCheio, n) : null;
  for (let k = d.parcela + 1; k <= n; k++) {
    novoAuto_(cfg, ctx, novos, Object.assign({}, d, {
      chave: d.chave + '-P' + k, parcela: k, valor: vals ? vals[k - 1] : d.valor, gerada: true, extra: null,
      obs: 'Parcela ' + k + '/' + n + ' lançada pelo Beri a partir da fatura (' + String(d.obs || '').replace(/^Fatura Nubank:\s*/, '') + ').',
    }));
  }
}
/** Soma da fatura no CSV do cartão (compras, estornos e descontos), sem o pagamento da fatura anterior. */
function totalFaturaCsv_(txt) {
  const linhas = Utilities.parseCsv(txt);
  if (!linhas.length || normalizar_(linhas[0][0]) !== 'date') return null;
  let t = 0;
  linhas.slice(1).forEach(r => {
    if (r.length < 3 || !r[0] || /pagamento recebido/i.test(r[1])) return;
    t += numBR_(String(r[2]).replace(/\s/g, ''));
  });
  return Math.round(t * 100) / 100;
}

/**
 * Boleto com outra conta dentro (ex.: o gás vem no boleto do condomínio). A coluna M de Contas fixas
 * ("Vem no boleto de") diz quem vem junto. O Wallace separa: a parte (gás) pelo valor da conta fixa,
 * a conta principal (condomínio) = total do boleto menos as partes. Lança uma linha para cada, para revisar.
 */
function lancarNubankConta_(cfg, ctx, novos, d) {
  const div = d.tipo === 'Despesa' && /conta$/.test(String(d.conta)) ? boletoComPartes_(ctx, d) : null;
  if (!div) { novoAuto_(cfg, ctx, novos, d); return; }
  const total = Math.round(d.valor * 100) / 100;
  const somaPartes = div.partes.reduce((a, x) => a + x.valor, 0);
  const principal = Math.round((total - somaPartes) * 100) / 100;
  const br = v => v.toFixed(2).replace('.', ',');
  const nota = 'Boleto ' + br(total) + ' = ' + div.host.nome.toLowerCase() + ' ' + br(principal) +
    div.partes.map(x => ' + ' + x.nome.toLowerCase() + ' ' + br(x.valor)).join('') +
    ' (partes pelo valor de Contas fixas: confira no boleto e ajuste as linhas). ' + d.obs;
  const a = novoAuto_(cfg, ctx, novos, Object.assign({}, d, {
    valor: principal, descricao: div.host.nome, categoria: div.host.categoria, dono: div.host.dono, obs: nota }));
  div.partes.forEach((x, k) => novoAuto_(cfg, ctx, novos, Object.assign({}, d, {
    chave: d.chave + '-' + (normalizar_(x.nome).indexOf('gas') >= 0 ? 'GAS' : 'P' + (k + 1)),
    valor: x.valor, descricao: x.nome, categoria: x.categoria, dono: x.dono, obs: nota, extra: null })));
  // A conta principal muda todo mês: marca a conta fixa pendente pelo nome, não pelo valor.
  const fx = a && (ctx.fixasPendentes || []).find(f => !f.usada && !f.entrada && f.nome === div.host.nome &&
    Math.abs(f.venc - d.data) <= 20 * 24 * 3600 * 1000);
  if (fx) {
    fx.usada = true;
    ctx.fixasMarcar.push({ linha: fx.linha, id: a.linha[0], data: d.data, valor: principal, entrada: false });
  }
}

/** Se a descrição do pagamento tem o nome de uma conta fixa que leva outras no boleto, devolve {host, partes}. */
function boletoComPartes_(ctx, d) {
  if (typeof lerFixas_ !== 'function') return null;
  if (!ctx.fixas) ctx.fixas = lerFixas_();
  const desc = ' ' + normalizar_(d.obs) + ' ';
  const host = ctx.fixas.find(h => h.ativa && h.tipo !== 'Reserva' && desc.indexOf(' ' + normalizar_(h.nome) + ' ') >= 0 &&
    ctx.fixas.some(x => x.ativa && x.junto === h.nome));
  if (!host) return null;
  const partes = ctx.fixas.filter(x => x.ativa && x.junto === host.nome).map(x => {
    const p = (ctx.fixasPendentes || []).find(f => !f.usada && f.nome === x.nome);
    return { nome: x.nome, categoria: x.categoria, dono: x.dono, valor: p ? p.centavos / 100 : (x.valor || 0) };
  }).filter(x => x.valor > 0);
  const soma = partes.reduce((a, x) => a + x.valor, 0);
  return partes.length && soma < d.valor ? { host: host, partes: partes } : null;
}

/**
 * Dois formatos:
 *  - Conta: "Data,Valor,Identificador,Descrição" (dd/MM/yyyy, valor com sinal: negativo = saiu)
 *  - Fatura do cartão: "date,title,amount" (yyyy-MM-dd, positivo = compra)
 */
function parseNubankCsv_(txt, cfg) {
  const linhas = Utilities.parseCsv(txt);
  if (!linhas.length) return [];
  const h = linhas[0].map(x => normalizar_(x));
  const out = [];
  if (h[0] === 'data' && h[2] === 'identificador') {
    linhas.slice(1).forEach(r => {
      if (r.length < 4 || !r[2]) return;
      const v = Number(r[1]);
      const p = r[0].split('/').map(Number);
      const c = classificarNubankConta_(r[3], v, cfg);
      if (!c) return;
      out.push(Object.assign({
        chave: 'NU-' + r[2], data: new Date(p[2], p[1] - 1, p[0], 12), valor: Math.abs(v),
        conta: 'Nubank conta', origem: AUTO.ORIGEM_EXTRATO, obs: 'Nubank conta: ' + r[3],
        extra: { idExterno: 'nu:' + r[2] },
      }, c));
    });
  } else if (h[0] === 'date' && h[1] === 'title') {
    // Valores vêm como "43,00" ou "- 4.959,39". Negativo = pagamento ou estorno.
    const itens = linhas.slice(1).filter(r => r.length >= 3 && r[0])
      .map(r => ({ r: r, v: numBR_(String(r[2]).replace(/\s/g, '')) }));
    // Estorno: tira a compra de mesmo valor (e mesmo nome, se houver) em vez de lançar as duas
    itens.filter(x => x.v < 0 && /estorno/i.test(x.r[1])).forEach(e => {
      const nome = normalizar_((String(e.r[1]).match(/\(([^)]+)\)/) || [])[1]);
      const c = itens.find(x => x.v > 0 && !x.usado && Math.abs(x.v + e.v) < 0.005 &&
        (!nome || normalizar_(x.r[1]).indexOf(nome) >= 0));
      if (c) { c.usado = true; return; }
      // A compra estava numa fatura anterior: o crédito entra como volta ("Estorno a receber") no cartão
      // e a automação liga à compra pelo nome (vincularEstornos_).
      const data = parseData_(e.r[0]);
      data.setDate(data.getDate() - 1);
      out.push({
        chave: 'NUC-E-' + hash_(e.r[0] + '|' + e.r[1] + '|' + e.v), data: data, valor: Math.abs(e.v),
        descricao: limpar_(e.r[1]), tipo: 'Reembolso de terceiro', dono: DONO_ESTORNO, categoria: 'Compras',
        conta: 'Nubank cartão', forma: 'Crédito', origem: AUTO.ORIGEM_EXTRATO, parcela: 1, parcelas: 1,
        obs: 'Fatura Nubank: ' + e.r[1] + ' (crédito na fatura)',
      });
    });
    // Desconto (ex.: "Desconto Antecipação" ao adiantar parcela): crédito seu na fatura
    itens.filter(x => x.v < 0 && /desconto|credito de|cr[eé]dito na fatura|ajuste a credito/i.test(normalizar_(x.r[1])) && !/estorno|pagamento/i.test(x.r[1])).forEach(x => {
      const data = parseData_(x.r[0]);
      data.setDate(data.getDate() - 1);
      out.push({
        chave: 'NUC-D-' + hash_(x.r[0] + '|' + x.r[1] + '|' + x.v), data: data, valor: Math.abs(x.v),
        descricao: limpar_(x.r[1]), tipo: 'Receita', dono: DONO_PADRAO, categoria: 'Outras receitas',
        conta: 'Nubank cartão', forma: 'Crédito', origem: AUTO.ORIGEM_EXTRATO, parcela: 1, parcelas: 1,
        obs: 'Fatura Nubank: ' + x.r[1] + ' (crédito na fatura)',
      });
    });
    const vistos = {};
    itens.forEach(x => {
      const r = x.r, v = x.v;
      if (!(v > 0) || x.usado) return;
      const base = r[0] + '|' + r[1] + '|' + v;
      vistos[base] = (vistos[base] || 0) + 1;
      const parc = String(r[1]).match(/Parcela\s*(\d+)\s*\/\s*(\d+)/i);
      const p = parc ? +parc[1] : 1;
      // Nas parcelas 2+, a data do CSV é a da fatura; voltamos (p-1) meses para a fórmula
      // da planilha empurrar a parcela de volta para esta fatura.
      // O CSV da fatura vem com a data 1 dia depois da compra (data em UTC): volta um dia.
      const data = parseData_(r[0]);
      data.setDate(data.getDate() - 1);
      if (p > 1) data.setMonth(data.getMonth() - (p - 1));
      out.push({
        chave: 'NUC-' + hash_(base + '|' + vistos[base]), data: data, valor: v,
        descricao: limpar_(String(r[1]).replace(/\s*-\s*Parcela.*$/i, '')), tipo: 'Despesa',
        conta: 'Nubank cartão', forma: 'Crédito', origem: AUTO.ORIGEM_EXTRATO,
        parcela: p, parcelas: parc ? +parc[2] : 1, grupo: parc && +parc[2] > 1 && p === 1 ? 'GNUC-' + hash_(base + '|' + vistos[base]) : '',
        obs: 'Fatura Nubank: ' + r[1] + (p > 1 ? ' (data no extrato ' + r[0] + ')' : ''),
      });
    });
  }
  return out;
}

/** Devolve {descricao, tipo, forma} ou null para ignorar. */
function classificarNubankConta_(desc, valor, cfg) {
  const d = String(desc);
  const n = normalizar_(d);
  const partes = d.split(' - ');
  const quem = limpar_(partes[1] || '');
  const meu = cfg.nome && normalizar_(quem).indexOf(cfg.nome) >= 0;
  let forma = /pix/.test(n) ? 'Pix' : /debito/.test(n) ? 'Débito' : /boleto/.test(n) ? 'Boleto' : 'Transferência';
  // Fatura paga: categoria Pagamento de fatura (não conta como gasto nem no valor livre; as compras já estão lançadas)
  if (/pagamento de fatura/.test(n)) return { descricao: 'Fatura Nubank', tipo: 'Despesa', forma: 'Transferência', categoria: 'Pagamento de fatura' };
  if (/aplicacao|resgate|rdb|caixinha|guardad/.test(n))
    return { descricao: limpar_(partes[0]), tipo: 'Transferência', forma: 'Transferência' };
  if (meu) return { descricao: (valor > 0 ? 'Recebido de ' : 'Enviado para ') + 'minha conta' + (partes[3] ? ' ' + limpar_(partes[3].split('(')[0]) : ''),
    tipo: 'Transferência', forma: forma };
  if (valor > 0) return { descricao: (forma === 'Pix' ? 'Pix de ' : '') + (quem || limpar_(partes[0])), tipo: 'Receita', forma: forma };
  return { descricao: (forma === 'Pix' ? 'Pix - ' : '') + (quem || limpar_(partes[0])), tipo: 'Despesa', forma: forma };
}

/* ================= 3. Notificações do celular (app Notifica Compras) ================= */

function lerNotificacoes_(cfg, ctx, novos) {
  // O e-mail de teste do app ("Teste Notifica Compras") não casa com nenhum destes assuntos; o filtro abaixo é uma segunda trava.
  const q = '{subject:"Notifica Compras - Notificação" subject:"Notifica Compras - Nova movimentação" subject:"[Berry]" subject:"[Beri]" subject:"Beri Finanças | Notificação"} after:' + seg_(cfg.desde);
  buscarMensagens_(q).forEach(m => {
    if (/^\s*teste\b/i.test(m.getSubject() || '')) return;
    const d = parseNotificacao_(textoDe_(m), m.getDate());
    if (!d) return;
    const base = 'NT-' + hash_(m.getId());
    d.origem = AUTO.ORIGEM_NOTIF;
    const n = d.parcelas || 1;
    if (n === 1) { d.chave = base; novoAuto_(cfg, ctx, novos, d); return; }
    // Parcelado: uma linha por parcela, mesmo Grupo (igual ao lançamento manual)
    dividirParcelas(d.valor, n).forEach((v, i) => novoAuto_(cfg, ctx, novos, Object.assign({}, d, {
      chave: base + '-' + (i + 1), valor: v, parcela: i + 1, parcelas: n, grupo: 'G' + base,
    })));
  });
}

/**
 * Texto esperado (o Notifica Compras monta): linhas "app: ...", "titulo: ...", "texto: ...".
 * Funciona também se vier só o texto da notificação.
 */
function parseNotificacao_(t, quando) {
  const campo = nome => limpar_((String(t).match(new RegExp('^\\s*' + nome + '\\s*[:=]\\s*(.+)$', 'im')) || [])[1]);
  const app = campo('app') || '';
  const titulo = campo('titulo') || campo('título') || '';
  const texto = campo('texto') || String(t);
  const tudo = titulo + ' ' + texto;
  const n = normalizar_(tudo);
  if (/recusad|negad|nao aprovad|nao autorizad|estorn|cancelad|fatura (fechou|fechada|disponivel)|limite|codigo|token|senha/.test(n)) return null;
  // Avisos (não são gasto): boleto novo/gerado, fatura que fechou ou vai vencer (2.20.0)
  if (/novo boleto|boleto (emitido|gerado|disponivel|criado)|\bfechou\b|fatura (vence|venceu|vencendo)|vence (hoje|amanha)|lembrete/.test(n)) return null;
  const mv = tudo.match(/R\$\s*([\d.]+,\d{2})/);
  if (!mv) return null;
  const valor = numBR_(mv[1]);
  const banco = /nubank|\bnu\b/.test(normalizar_(app)) ? 'Nubank' : /itau/.test(normalizar_(app)) ? 'Itaú'
    : /picpay/.test(normalizar_(app)) ? 'PicPay' : /caixa/.test(normalizar_(app)) ? 'Caixa'
    : /nubank/.test(n) ? 'Nubank' : /itau/.test(n) ? 'Itaú' : /picpay/.test(n) ? 'PicPay' : /caixa/.test(n) ? 'Caixa' : '';
  if (!banco) return null;
  const pix = /\bpix\b/.test(n);
  const recebido = /recebe|caiu na sua conta|entrou/.test(n);
  const debito = /debito/.test(n);
  const credito = !pix && !debito && /compra|credito|cartao/.test(n);
  const conta = banco + (credito ? ' cartão' : ' conta');
  const parc = tudo.match(/em\s*(\d{1,2})\s*x/i);
  let quem = (tudo.match(/\b(?:em|no|na)\s+([A-Z0-9*][^\n,;]*?)(?:\s+(?:no|na|com|para|foi|às|as|dia)\b|[,;.]\s|$)/) || [])[1] ||
    (tudo.match(/\b(?:para|de)\s+([A-ZÀ-Ú][^\n,;]*?)(?:\s+(?:foi|às|as|no|na|com)\b|[,;.]\s|$)/) || [])[1] || titulo || 'Compra';
  quem = limpar_(quem.replace(/R\$\s*[\d.,]+/g, '')).replace(/[.,;:!]+$/, '').slice(0, 60) || 'Compra';
  return {
    data: (function (d) { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; })(quando || new Date()),
    descricao: (pix ? (recebido ? 'Pix de ' : 'Pix - ') : '') + quem,
    tipo: recebido ? 'Receita' : 'Despesa',
    valor: valor,
    conta: conta,
    forma: pix ? 'Pix' : debito ? 'Débito' : recebido ? 'Transferência' : 'Crédito',
    parcelas: parc ? +parc[1] : 1,
    obs: (app ? app + ': ' : '') + limpar_(tudo).slice(0, 300),
  };
}

/* ================= 4. Faturas fechadas (e-mail do banco) — 2.20.0 ================= */

const MESES_PT_ = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/**
 * O fechamento de verdade vem no e-mail do banco (o dia fixo é só previsão). Lê:
 *  - Itaú: "A fatura do seu cartão final ... fechou" (valor total e vencimento no corpo);
 *  - Nubank: "A fatura do seu cartão Nubank está fechada" (vencimento no nome do PDF ou "vence no dia 6 de janeiro");
 *  - Notifica Compras: "Sua fatura com vencimento em 06/01 fechou";
 *  - PicPay: "Sua fatura PicPay Card está fechada" (vencimento pelo dia cadastrado do cartão).
 * Fecha em = dia do e-mail no horário do Brasil; e-mail de madrugada/manhã (antes do meio-dia) = fechou no dia anterior.
 * Só olha os últimos 25 dias (uma fatura por mês) para não mexer em faturas antigas já pagas.
 */
function lerFaturasFechadas_(cfg) {
  const desde = ' newer_than:25d after:' + seg_(cfg.desde);
  const cartoes = typeof cartoesCredito_ === 'function' ? cartoesCredito_() : [];
  const cfgDe = nome => cartoes.find(c => c.nome === nome) || { fecha: 30, vence: 5 };
  const achados = [];
  const fechaDoEmail_ = quando => {
    const d = new Date(quando);
    const f = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    if (d.getHours() < 12) f.setDate(f.getDate() - 1);
    return f;
  };
  // dia/mês sem ano: a primeira data a partir do fechamento
  const proxData_ = (dia, mes0, depois) => {
    let v = new Date(depois.getFullYear(), mes0, dia);
    if (v < depois) v = new Date(depois.getFullYear() + 1, mes0, dia);
    return v;
  };
  const add = (cartao, m, venc, total, origem) => {
    const fecha = fechaDoEmail_(m.getDate());
    const dias = Math.round((venc - fecha) / 864e5);
    if (!(dias >= 3 && dias <= 20)) return;   // não parece o fechamento desta fatura
    achados.push({ cartao: cartao, fecha: fecha, venc: venc, total: total, origem: origem, quando: m.getDate() });
  };
  // Itaú
  buscarMensagens_('from:(itau.com.br) subject:fechou' + desde).forEach(m => {
    const t = textoDe_(m);
    const mv = t.match(/Vencimento:?\s*(\d{2})\/(\d{2})\/(\d{4})/i);
    if (!mv) return;
    const mt = t.match(/Valor total:?\s*R\$\s*([\d.]+,\d{2})/i);
    add('Itaú cartão', m, new Date(+mv[3], +mv[2] - 1, +mv[1]), mt ? numBR_(mt[1]) : null, 'E-mail do banco');
  });
  // Nubank
  buscarMensagens_('from:(nubank.com.br) subject:fatura subject:fechada' + desde).forEach(m => {
    let venc = null;
    m.getAttachments().forEach(a => {
      const x = String(a.getName()).match(/(\d{4})-(\d{2})-(\d{2})\.pdf$/i);
      if (x) venc = new Date(+x[1], +x[2] - 1, +x[3]);
    });
    if (!venc) {
      const x = normalizar_(textoDe_(m)).match(/vence no dia (\d{1,2}) de ([a-z]+)/);
      const mes0 = x ? MESES_PT_.indexOf(x[2]) : -1;
      if (mes0 >= 0) venc = proxData_(+x[1], mes0, fechaDoEmail_(m.getDate()));
    }
    if (venc) add('Nubank cartão', m, venc, null, 'E-mail do banco');
  });
  // Notifica Compras (notificação do app do banco no celular)
  buscarMensagens_('subject:"Notifica Compras" fatura fechou' + desde).forEach(m => {
    const t = textoDe_(m), n = normalizar_(t);
    const x = t.match(/fatura com vencimento em (\d{2})\/(\d{2})\s+fechou/i);
    if (!x) return;
    const app = normalizar_((t.match(/^\s*app\s*[:=]\s*(.+)$/im) || [])[1] || n);
    const cartao = /nubank/.test(app) ? 'Nubank cartão' : /itau/.test(app) ? 'Itaú cartão' : /picpay/.test(app) ? 'PicPay cartão' : '';
    if (cartao) add(cartao, m, proxData_(+x[1], +x[2] - 1, fechaDoEmail_(m.getDate())), null, 'Notificação do banco');
  });
  // PicPay: o e-mail não traz o vencimento; usa o dia cadastrado, se o fechamento estiver perto do previsto
  buscarMensagens_('from:(picpay.com) subject:fatura subject:fechada' + desde).forEach(m => {
    const c = cfgDe('PicPay cartão'), fecha = fechaDoEmail_(m.getDate());
    const venc = pagamentoDaCompra_(fecha, c);
    const previsto = new Date(venc.getFullYear(), venc.getMonth() - (c.fecha > c.vence ? 1 : 0), c.fecha);
    if (Math.abs(previsto - fecha) <= 3 * 864e5) add('PicPay cartão', m, venc, null, 'E-mail do banco');
  });
  // Mais de um aviso da mesma fatura: vale o primeiro (o fechamento é quando o primeiro chegou)
  achados.sort((a, b) => a.quando - b.quando);
  const feitos = {};
  let n = 0;
  achados.forEach(f => {
    const k = f.cartao + '|' + mesK_(f.venc);
    if (feitos[k]) { if (f.total !== null && feitos[k].total === null) feitos[k].total = f.total; else return; }
    else feitos[k] = f;
    const r = registrarFatura_({ cartao: f.cartao, fecha: f.fecha, venc: f.venc, total: f.total, situacao: 'Fechada', origem: f.origem });
    if (r === 'nova') n++;
  });
  return n;
}

/** Colunas U (Local) e W (Nome no banco) das linhas que a automação acabou de gravar. */
function gravarLocalEBanco_(ini, novos) {
  const sh = aba_(ABA.LANC);
  garantirColuna_(sh, COL_LOJA, 'Local');
  garantirColuna_(sh, COL_BANCO, 'Nome no banco');
  sh.getRange(ini, COL_LOJA, novos.length, 1).setValues(novos.map(n => [n.local || '']));
  sh.getRange(ini, COL_BANCO, novos.length, 1).setValues(novos.map(n => [n.nomeBanco || '']));
}

/** Marca como possível repetida (não soma até revisar) linhas que já estavam na planilha. */
function marcarRepetidasNaPlanilha_(lista) {
  (lista || []).forEach(x => {
    let a;
    try { a = acharLinha_(x.id); } catch (e) { return; }
    const obs = String(a.r[14] || '');
    if (/^\[REVISAR: possível duplicado/.test(obs)) return;
    a.sh.getRange(a.linha, 15).setValue((x.nota + ' ' + obs.replace(/^\[REVISAR[^\]]*\]\s*/, '')).trim().slice(0, 450));
  });
}

/* ================= Pit Stop ================= */

/**
 * Pit Stop: o Beri é a fonte dos gastos do carro (2.21.0). A cada execução:
 *  - Combustível vai para Abastecimentos; o resto do carro vai para Gastos com a categoria do Pit Stop
 *    (pedagio, estacionamento, manutencao, lavagem, documentos, acessorios);
 *  - só lançamentos seus, já revisados (o recibo do Shell Box vai sempre), sem as repetidas;
 *  - compra parcelada vai uma vez, com o valor total, na data da compra;
 *  - o recibo do Shell Box tem preferência: a cobrança do Shell Box no banco não vira outro abastecimento
 *    se já existe um recibo de mesmo valor até 3 dias antes ou depois;
 *  - o que o Beri mandou é atualizado pelo id_externo (data, valor, nome, categoria). Se sumir do Beri,
 *    em Gastos vira conta = N; em Abastecimentos a obs ganha "[EXCLUÍDO NO BERI]". Km, litros e o que
 *    você preencheu no Pit Stop não são mexidos. O que o próprio Pit Stop importou não é alterado.
 *  - "{Pit Stop: serviço S10}" na observação = já cadastrado como serviço: vai com conta = N.
 */
const PS_SLUG = { 'Estacionamento e pedágio': 'estacionamento', 'Manutenção carro': 'manutencao', 'Lava-rápido': 'lavagem',
  'Documentos e seguro do carro': 'documentos', 'Acessórios do carro': 'acessorios' };
const PS_EXCLUIDO = '[EXCLUÍDO NO BERI] ';
function ehPedagio_(t) { return /pedagio|sem parar|conectcar|veloe|taggy/.test(normalizar_(t)); }
function extDoBeri_(lid) {
  lid = String(lid);
  return lid.indexOf('AUTO-SB-') === 0 ? 'shellbox:' + lid.slice(8) : lid.indexOf('AUTO-NU-') === 0 ? 'nu:' + lid.slice(8) : 'berry:' + lid;
}
function sincronizarPitStop_(cfg, novos) {
  const id = String(cfg['Pit Stop - planilha'] || '').trim();
  if (!id) return 0;
  const desde = cfg['Enviar ao Pit Stop desde'] instanceof Date ? new Date(cfg['Enviar ao Pit Stop desde']) : new Date();
  desde.setHours(0, 0, 0, 0);
  const ps = SpreadsheetApp.openById(id);
  const ab = ps.getSheetByName('Abastecimentos');
  const ga = ps.getSheetByName('Gastos');
  if (!ab || !ga) throw new Error('Abas Abastecimentos/Gastos não encontradas no Pit Stop.');
  const colAb = cabecalho_(ab), colGa = cabecalho_(ga);
  const ler = (sh, col) => sh.getLastRow() < 2 ? [] : sh.getRange(2, 1, sh.getLastRow() - 1, col._n).getValues();
  const vAb = ler(ab, colAb), vGa = ler(ga, colGa);
  const g = (row, col, k) => col[k] === undefined ? '' : row[col[k]];
  const idxAb = {}, idxGa = {};
  vAb.forEach((r, i) => { const e = String(g(r, colAb, 'id_externo')); if (e) idxAb[e] = i; });
  vGa.forEach((r, i) => { const e = String(g(r, colGa, 'id_externo')); if (e) idxGa[e] = i; });
  const doBeriAb = r => String(g(r, colAb, 'origem')) === 'berry' || String(g(r, colAb, 'obs')).indexOf('Enviado pelo Beri') >= 0;
  const doBeriGa = r => /^berry/.test(String(g(r, colGa, 'origem')));
  const extras = {};
  (novos || []).forEach(n => { if (n.extra) extras[n.linha[0]] = n.extra; });

  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  if (ult < 2) return 0;
  const nc = Math.min(COL_BANCO, sh.getMaxColumns());
  const linhas = sh.getRange(2, 1, ult - 1, nc).getValues();
  const totalGrupo = {};
  linhas.forEach(r => { if (r[11]) totalGrupo[r[11] + '|' + r[8]] = (totalGrupo[r[11] + '|' + r[8]] || 0) + (Number(r[4]) || 0); });
  const porExt = {};   // todos os lançamentos do Beri pelo id_externo (para saber se algo sumiu)
  const querAb = [], querGa = [];
  const recibosSB = linhas.filter(r => String(r[0]).indexOf('AUTO-SB-') === 0).map(r => ({ data: r[1], valor: Number(r[4]) || 0 }));
  linhas.forEach(r => {
    const lid = String(r[0] || '');
    if (!lid) return;
    const ext = extras[lid] && extras[lid].idExterno ? extras[lid].idExterno : extDoBeri_(lid);
    const obs = String(r[14] || ''), sbox = lid.indexOf('AUTO-SB-') === 0;
    const banco = nc >= COL_BANCO ? String(r[COL_BANCO - 1] || '') : '';
    porExt[ext] = { pendente: obs.indexOf('[REVISAR') === 0 && !ehRepetida_(r) && !sbox };
    if (r[3] !== 'Despesa' || !(r[1] instanceof Date) || r[8] !== DONO_PADRAO || ehRepetida_(r)) return;
    if (Number(r[9]) > 1) return;                       // parcelado vai uma vez só, com o total
    if (obs.indexOf('[REVISAR') === 0 && !sbox) return;  // espera sua revisão
    const cat = String(r[5] || ''), txt = r[2] + ' ' + banco;
    const pedagio = ehPedagio_(txt) && (cat === 'Estacionamento e pedágio' || CATS_CARRO.indexOf(cat) < 0);
    const destino = cat === 'Combustível' ? 'ab' : (PS_SLUG[cat] || pedagio) ? 'ga' : '';
    if (!destino) return;
    const total = Math.round((r[11] ? totalGrupo[r[11] + '|' + r[8]] : Number(r[4]) || 0) * 100) / 100;
    const servico = (obs.match(/\{Pit Stop: serviço (S\d+)\}/) || [])[1] || '';
    const x = { ext: ext, lid: lid, data: r[1], desc: String(r[2] || ''), total: total, conta: String(r[6] || ''), obs: obs,
      sbox: sbox, banco: banco, novoOk: r[1] >= desde, servico: servico };
    if (destino === 'ab') querAb.push(x);
    else { x.categoria = pedagio ? 'pedagio' : PS_SLUG[cat]; querGa.push(x); }
    porExt[ext].quer = destino;
  });

  const novosAb = [], novosGa = [];
  let mudou = 0;
  const dia = d => d instanceof Date ? new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() : 0;
  const set = (shp, col, i, k, val) => { if (col[k] === undefined) return; shp.getRange(i + 2, col[k] + 1).setValue(val); mudou++; };
  const pareceLink = t => /^\s*[<\[]?https?:|^\s*</.test(String(t || ''));

  // --- Abastecimentos
  let proxA = proximoNumero_(vAb.map(r => g(r, colAb, 'id')).filter(String), 'A');
  const usadosSB = new Set();
  querAb.sort((a, b) => a.data - b.data).forEach(x => {
    const ex = x.sbox ? (extras[x.lid] || extrairShellDaObs_(x.obs)) : {};
    const i = idxAb[x.ext];
    if (i !== undefined) {
      const r = vAb[i];
      if (!doBeriAb(r)) return;   // veio do próprio Pit Stop (recibo do Shell Box): não mexe
      if (pareceLink(g(r, colAb, 'posto')) && ex.posto && !pareceLink(ex.posto)) set(ab, colAb, i, 'posto', ex.posto);
      const o = String(g(r, colAb, 'obs'));
      if (o.indexOf(PS_EXCLUIDO) === 0) set(ab, colAb, i, 'obs', o.slice(PS_EXCLUIDO.length));
      if (x.sbox || String(g(r, colAb, 'origem')) !== 'berry') return;
      if (dia(g(r, colAb, 'data')) !== dia(x.data)) set(ab, colAb, i, 'data', x.data);
      if (Math.abs((Number(g(r, colAb, 'total')) || 0) - x.total) > 0.004) {
        set(ab, colAb, i, 'total', x.total);
        const l = Number(g(r, colAb, 'litros')) || 0;
        if (l) set(ab, colAb, i, 'preco_litro', Math.round(x.total / l * 100) / 100);
      }
      return;
    }
    if (idxGa[x.ext] !== undefined) return;   // o Pit Stop já tem este gasto em Gastos (importado por ele)
    // Cobrança do Shell Box no banco: o recibo (com litros e posto) tem preferência
    const ehShell = !x.sbox && /shell ?box/.test(normalizar_(x.desc + ' ' + x.banco).replace(/\s+/g, ' '));
    if (ehShell) {
      const perto = (d, v) => Math.abs(dia(d) - dia(x.data)) <= 3 * 864e5 && Math.abs(v - x.total) < 0.015;
      const k = vAb.findIndex((r, j) => !usadosSB.has(j) && String(g(r, colAb, 'origem')) === 'shellbox' && perto(g(r, colAb, 'data'), Number(g(r, colAb, 'total')) || 0));
      if (k >= 0) { usadosSB.add(k); return; }
      if (recibosSB.some(s2 => s2.data instanceof Date && perto(s2.data, s2.valor))) return;   // recibo a caminho
    }
    if (!x.novoOk) return;
    const litros = ex.litros || '';
    const lin = {
      id: 'A' + String(proxA++).padStart(2, '0'), data: x.data, litros: litros,
      preco_litro: litros ? Math.round(x.total / litros * 100) / 100 : '', total: x.total,
      posto: ex.posto && !pareceLink(ex.posto) ? ex.posto : x.desc, tanque_cheio: 'N',
      obs: x.sbox ? 'Enviado pelo Beri' : ehShell ? 'Enviado pelo Beri: pago pelo Shell Box, mas o recibo não chegou. Confira.'
        : 'Enviado pelo Beri (pago no ' + x.conta + '). Complete litros e km.',
      combustivel: ex.combustivel || '', origem: x.sbox ? 'shellbox' : 'berry', id_externo: x.ext,
    };
    novosAb.push(montarLinha_(colAb, lin));
    idxAb[x.ext] = -1;
  });
  // O que o Beri mandou e não existe mais no Beri (ou mudou de categoria)
  vAb.forEach((r, i) => {
    const e = String(g(r, colAb, 'id_externo'));
    if (!e || String(g(r, colAb, 'origem')) !== 'berry') return;
    const b = porExt[e];
    if (b && (b.quer === 'ab' || b.pendente)) return;
    const o = String(g(r, colAb, 'obs'));
    if (o.indexOf(PS_EXCLUIDO) !== 0) set(ab, colAb, i, 'obs', PS_EXCLUIDO + o);
  });

  // --- Gastos
  querGa.forEach(x => {
    const conta = x.servico ? 'N' : 'S';
    const obs = 'Enviado pelo Beri' + (x.servico ? '. Já está no serviço ' + x.servico + ' (não soma de novo).'
      : x.categoria === 'manutencao' ? '. Cadastre o serviço (km, oficina) no Pit Stop.' : '');
    const i = idxGa[x.ext];
    if (i !== undefined) {
      const r = vGa[i];
      if (!doBeriGa(r)) return;   // importado pelo próprio Pit Stop
      if (dia(g(r, colGa, 'data')) !== dia(x.data)) set(ga, colGa, i, 'data', x.data);
      if (String(g(r, colGa, 'descricao')) !== x.desc) set(ga, colGa, i, 'descricao', x.desc);
      if (Math.abs((Number(g(r, colGa, 'valor')) || 0) - x.total) > 0.004) set(ga, colGa, i, 'valor', x.total);
      if (String(g(r, colGa, 'categoria')) !== x.categoria) set(ga, colGa, i, 'categoria', x.categoria);
      if (String(g(r, colGa, 'conta')) !== conta) { set(ga, colGa, i, 'conta', conta); set(ga, colGa, i, 'obs', obs); }
      return;
    }
    if (idxAb[x.ext] !== undefined || !x.novoOk) return;   // já está em Abastecimentos
    novosGa.push(montarLinha_(colGa, { data: x.data, descricao: x.desc, valor: x.total, categoria: x.categoria,
      origem: 'berry - ' + x.conta, id_externo: x.ext, conta: conta, obs: obs }));
    idxGa[x.ext] = -1;
  });
  vGa.forEach((r, i) => {
    const e = String(g(r, colGa, 'id_externo'));
    if (!e || !doBeriGa(r)) return;
    const b = porExt[e];
    if (b && (b.quer === 'ga' || b.pendente)) return;
    if (String(g(r, colGa, 'conta')) !== 'N') {
      set(ga, colGa, i, 'conta', 'N');
      set(ga, colGa, i, 'obs', 'Excluído, devolvido ou mudado de categoria no Beri (não soma).');
    }
  });
  if (novosAb.length) ab.getRange(ultimaLinha_(ab, 1) + 1, 1, novosAb.length, novosAb[0].length).setValues(novosAb);
  if (novosGa.length) ga.getRange(ultimaLinha_(ga, 1) + 1, 1, novosGa.length, novosGa[0].length).setValues(novosGa);
  return novosAb.length + novosGa.length + mudou;
}

function extrairShellDaObs_(obs) {
  const o = String(obs || '');
  const m = o.match(/Shell Box:\s*([^,]+),\s*([\d.,]+)\s*L,\s*(.+?)\s*\(ID/);
  return m ? { combustivel: m[1], litros: numBR_(m[2]), posto: m[3] } : {};
}

function cabecalho_(sh) {
  const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const out = { _n: h.length };
  h.forEach((x, i) => { if (x !== '') out[String(x).trim()] = i; });
  return out;
}
function valoresColuna_(sh, idx) {
  if (idx === undefined) return [];
  const n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, idx + 1, n, 1).getValues().map(r => r[0]).filter(x => x !== '') : [];
}
function montarLinha_(col, obj) {
  const r = new Array(col._n).fill('');
  Object.keys(obj).forEach(k => { if (col[k] !== undefined) r[col[k]] = obj[k]; });
  return r;
}
function proximoNumero_(ids, prefixo) {
  let max = 0;
  ids.forEach(x => { const m = String(x).match(new RegExp('^' + prefixo + '(\\d+)$')); if (m) max = Math.max(max, +m[1]); });
  return max + 1;
}

/* ================= Revisão (para a tela do app) ================= */

/** Lançamentos automáticos que ainda estão para revisar. */
function getParaRevisar() {
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  if (ult < 2) return [];
  const nc = Math.min(COL_BANCO, sh.getMaxColumns());
  const v = sh.getRange(2, 1, ult - 1, nc).getValues().map(r => r.length < COL_BANCO ? r.concat(Array(COL_BANCO - r.length).fill('')) : r);
  const porGrupo = {};
  v.forEach(r => { if (r[11]) porGrupo[r[11] + '|' + r[8]] = (porGrupo[r[11] + '|' + r[8]] || 0) + (Number(r[4]) || 0); });
  const txt = x => x instanceof Date ? '' : String(x || '').trim();
  return v.filter(r => r[0] && String(r[14]).indexOf('[REVISAR') === 0)
    .map(r => {
      const n = Number(r[10]) || 1, val = Number(r[4]) || 0;
      const motivo = (String(r[14]).match(/^\[REVISAR:?\s*([^\]]*)\]/) || [])[1] || '';
      return {
        id: r[0], data: r[1] instanceof Date ? fmt_(r[1], 'dd/MM/yyyy') : '', desc: r[2], tipo: r[3],
        valor: val, categoria: r[5], conta: r[6], forma: r[7], dono: r[8],
        origem: r[12], obs: r[14], duplicado: String(r[14]).indexOf('possível duplicado') >= 0,
        // 2.21.0: nome como veio do banco, local, parcela e valor total da compra, motivo da revisão
        banco: txt(r[COL_BANCO - 1]), loja: txt(r[COL_LOJA - 1]), motivo: motivo.trim(),
        parcela: n > 1 ? (Number(r[9]) || 1) + '/' + n : '',
        // grupo com todas as parcelas: a soma; senão, parcela x quantidade
        total: n > 1 ? Math.round((r[11] && porGrupo[r[11] + '|' + r[8]] >= val * n * 0.9 ? porGrupo[r[11] + '|' + r[8]] : val * n) * 100) / 100 : 0,
        estorno: /Estorno de .*\{/.test(String(r[14])),
        podeLembrar: r[3] === 'Despesa' && !!txt(r[COL_BANCO - 1]) && !nomeGenerico_(txt(r[COL_BANCO - 1]), r[7]),
      };
    });
}

/** Confirma um automático (opcionalmente corrigindo campos) e tira a marca [REVISAR]. */
function confirmarRevisao(id, campos) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const { sh, linha, r } = acharLinha_(id);
    const c = campos || {};
    if (c.descricao !== undefined) r[2] = c.descricao;
    if (c.tipo !== undefined) r[3] = c.tipo;
    if (c.valor !== undefined && c.valor !== '') r[4] = Number(c.valor);
    if (c.categoria !== undefined) r[5] = c.categoria;
    if (c.conta !== undefined) r[6] = c.conta;
    if (c.forma !== undefined) r[7] = c.forma;
    if (c.dono !== undefined) r[8] = c.dono;
    r[14] = String(r[14]).replace(/^\[REVISAR[^\]]*\]\s*/, '');
    sh.getRange(linha, 1, 1, 15).setValues([r]);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/** Confirma todos de uma vez (sem mudar nada além da marca). Não mexe nos possíveis duplicados. */
function confirmarTodosRevisao() {
  let n = 0;
  getParaRevisar().filter(x => !x.duplicado).forEach(x => { confirmarRevisao(x.id); n++; });
  return { ok: true, confirmados: n };
}

/** Apaga um lançamento automático e lembra para não importar de novo. */
function descartarAutomatico(id) {
  if (String(id).indexOf('AUTO-') !== 0) throw new Error('Só dá para descartar lançamentos automáticos.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const { sh, linha } = acharLinha_(id);
    sh.deleteRow(linha);
    // Se tinha marcado uma conta fixa como paga, volta para Pendente
    const st = ss_().getSheetByName(ABA.STATUS);
    if (st && st.getLastRow() > 1) {
      st.getRange(2, 7, st.getLastRow() - 1, 1).getValues().forEach((r, i) => {
        if (String(r[0]) === String(id)) st.getRange(i + 2, 5, 1, 3).setValues([['Pendente', '', '']]);
      });
    }
    const props = PropertiesService.getScriptProperties();
    const lista = JSON.parse(props.getProperty('AUTO_DESCARTADOS') || '[]');
    lista.push(String(id));
    props.setProperty('AUTO_DESCARTADOS', JSON.stringify(lista.slice(-800)));
    return { ok: true };
  } finally { lock.releaseLock(); }
}

function acharLinha_(id) {
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  const ids = sh.getRange(2, 1, Math.max(ult - 1, 1), 1).getValues().map(r => String(r[0]));
  const i = ids.indexOf(String(id));
  if (i < 0) throw new Error('Lançamento não encontrado: ' + id);
  const linha = i + 2;
  return { sh: sh, linha: linha, r: sh.getRange(linha, 1, 1, 15).getValues()[0] };
}

/* ================= Contas fixas no cartão e assinaturas ================= */

/** O nome de uma conta fixa (ex.: "Uber One") aparece no texto da cobrança (ex.: "Uber *One Membership")? */
function nomeBate_(nome, texto) {
  const n = normalizar_(String(nome).replace(/\([^)]*\)/g, '')).replace(/ /g, '');
  const t = normalizar_(texto).replace(/ /g, '');
  return n.length >= 4 && t.indexOf(n) >= 0;
}

/** Linha "Script contas fixas" no mesmo cartão, até 35 dias de distância, valor até 30% diferente e nome que bate. */
function fixaNoCartaoParecida_(ctx, d, valor) {
  const dia = 24 * 3600 * 1000;
  return (ctx.fixasLanc || []).find(x => !x.usada && x.conta === String(d.conta) && Math.abs(x.data - d.data) <= 35 * dia &&
    Math.abs(x.valor - valor) <= Math.max(0.3 * x.valor, 0.01) && nomeBate_(x.desc, d.descricao + ' ' + (d.obs || '')));
}

/** Apaga as linhas previstas que a cobrança real substituiu e aponta o Status mensal para a linha nova. */
function substituirFixasNoCartao_(lista) {
  if (!lista || !lista.length) return 0;
  const sh = aba_(ABA.LANC);
  const st = ss_().getSheetByName(ABA.STATUS);
  if (st && st.getLastRow() > 1) {
    const g = st.getRange(2, 7, st.getLastRow() - 1, 1).getValues();
    g.forEach((r, i) => {
      const x = lista.find(y => y.velho === String(r[0]));
      if (x) st.getRange(i + 2, 3, 1, 5).setValues([[x.valor, st.getRange(i + 2, 4).getValue(), 'No cartão', x.data, x.novo]]);
    });
  }
  const ids = sh.getRange(2, 1, ultimaLinha_(sh, 1) - 1, 1).getValues().map(r => String(r[0]));
  const apagar = lista.map(x => ids.indexOf(x.velho)).filter(i => i >= 0).map(i => i + 2).sort((a, b) => b - a);
  apagar.forEach(l => sh.deleteRow(l));
  return apagar.length;
}

/* ================= Estornos ================= */

const PALAVRAS_VAZIAS_ = ['pix', 'enviado', 'enviada', 'recebido', 'recebida', 'transferencia', 'nubank', 'conta', 'compra', 'pagamento',
  'fatura', 'credito', 'debito', 'estorno', 'devolucao', 'para', 'minha', 'ltda', 'comercio', 'servicos', 'brasil'];
function palavras_(s) {
  return normalizar_(s).split(' ').filter(w => w.length >= 4 && PALAVRAS_VAZIAS_.indexOf(w) < 0 && !/^\d+$/.test(w));
}

/**
 * Liga o dinheiro que voltou à compra original (Pix de volta ou crédito na fatura):
 *  - Compra marcada "Estorno a receber" (botão Devolvi ou à mão): uma entrada (Receita) de até esse valor, até 90 dias
 *    depois e com nome parecido vira "Reembolso de terceiro" do mesmo dono, e sai das suas entradas.
 *  - Compra sua à vista com o mesmo valor, mesma conta e nome parecido (ex.: devolveu na Shopee e o Pix voltou):
 *    a compra vira "Estorno a receber" e a entrada vira a volta dela, marcadas para você conferir.
 *  - Estorno lançado no cartão (crédito na fatura) sem compra ligada: procura a compra no mesmo cartão.
 * Entradas com dúvida (mesmo valor, sem nome parecido) só ganham uma marca [REVISAR] com a sugestão.
 */
function vincularEstornos_() {
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  if (ult < 2) return 0;
  const v = sh.getRange(2, 1, ult - 1, Math.min(21, sh.getMaxColumns())).getValues();
  const dia = 24 * 3600 * 1000;
  const usado = {};   // id da compra -> quanto já voltou
  v.forEach(r => {
    const m = String(r[14]).match(/Estorno de .*?\{([^}]+)\}/);
    if (r[3] === 'Reembolso de terceiro' && r[8] === DONO_ESTORNO && m) usado[m[1]] = (usado[m[1]] || 0) + (Number(r[4]) || 0);
  });
  const compras = v.map((r, i) => ({ r: r, linha: i + 2 })).filter(o => o.r[0] && o.r[3] === 'Despesa' && o.r[1] instanceof Date &&
    (o.r[8] === DONO_ESTORNO || o.r[8] === DONO_PADRAO));
  const txt = r => [r[2], r[14], r[20] || ''].join(' ');
  const parecido = (a, b) => { const pa = palavras_(a), pb = palavras_(b); return pa.some(w => pb.indexOf(w) >= 0); };
  let n = 0;
  v.forEach((r, i) => {
    const linha = i + 2;
    const receita = r[3] === 'Receita' && r[7] !== 'Crédito' && String(r[14]).indexOf('Estorno de') < 0 && String(r[14]).indexOf('não é estorno') < 0;
    const creditoCartao = r[3] === 'Reembolso de terceiro' && r[8] === DONO_ESTORNO && !/Estorno de .*\{/.test(String(r[14]));
    if (!r[0] || !(r[1] instanceof Date) || (!receita && !creditoCartao)) return;
    const val = Number(r[4]) || 0;
    const cands = compras.filter(o => o.r[1] <= r[1] && r[1] - o.r[1] <= 90 * dia &&
      (Number(o.r[4]) || 0) - (usado[o.r[0]] || 0) >= val - 0.004);
    // 1) compra já marcada como devolvida, nome parecido
    let o = cands.find(c => c.r[8] === DONO_ESTORNO && parecido(txt(c.r), txt(r)));
    let confere = false;
    // 2) compra sua à vista, mesmo valor, mesma conta, nome parecido
    if (!o) {
      o = cands.find(c => c.r[8] === DONO_PADRAO && Number(c.r[10]) <= 1 && String(c.r[6]) === String(r[6]) &&
        Math.abs((Number(c.r[4]) || 0) - val) < 0.005 && parecido(txt(c.r), txt(r)));
      confere = !!o;
    }
    if (!o) {
      // dúvida: mesmo valor e mesma conta, sem nome parecido -> só sugere
      const talvez = receita && cands.find(c => c.r[8] === DONO_ESTORNO && Math.abs((Number(c.r[4]) || 0) - val) < 0.005);
      if (talvez && String(r[14]).indexOf('parece o estorno') < 0) {
        sh.getRange(linha, 15).setValue(('[REVISAR: parece o estorno de "' + talvez.r[2] + '" de ' + fmt_(talvez.r[1], 'dd/MM') +
          '. Se for, mude o tipo para Reembolso e o dono para ' + DONO_ESTORNO + '] ' + String(r[14]).replace(/^\[REVISAR[^\]]*\]\s*/, '')).slice(0, 450));
      }
      return;
    }
    if (o.r[8] === DONO_PADRAO) {
      sh.getRange(o.linha, 9).setValue(DONO_ESTORNO);
      sh.getRange(o.linha, 15).setValue(('Devolvida em ' + fmt_(r[1], 'dd/MM') + '. ' + String(o.r[14] || '').replace(/^\[REVISAR[^\]]*\]\s*/, '')).slice(0, 450));
      o.r[8] = DONO_ESTORNO;
    }
    // 2.21.0: estorno ligado à compra não pede revisão; ele fica com a categoria da compra
    const marca = '';
    sh.getRange(linha, 3, 1, 4).setValues([['Estorno: ' + o.r[2], 'Reembolso de terceiro', val, o.r[5] || r[5]]]);
    sh.getRange(linha, 9).setValue(DONO_ESTORNO);
    sh.getRange(linha, 15).setValue((marca + 'Estorno de "' + o.r[2] + '" {' + o.r[0] + '}. ' + String(r[14] || '').replace(/^\[REVISAR[^\]]*\]\s*/, '')).slice(0, 450));
    usado[o.r[0]] = (usado[o.r[0]] || 0) + val;
    n++;
  });
  // Estorno já ligado: acompanha a categoria da compra (se você corrigir a compra, o estorno vai junto)
  const porId = {};
  v.forEach(r => { if (r[0]) porId[String(r[0])] = r; });
  v.forEach((r, i) => {
    const m = String(r[14]).match(/Estorno de .*?\{([^}]+)\}/);
    if (!m || r[3] !== 'Reembolso de terceiro') return;
    const c = porId[m[1]];
    if (c && c[5] && c[5] !== r[5]) sh.getRange(i + 2, 6).setValue(c[5]);
    if (/^\[REVISAR: estorno ligado sozinho/.test(String(r[14]))) sh.getRange(i + 2, 15).setValue(String(r[14]).replace(/^\[REVISAR[^\]]*\]\s*/, ''));
  });
  return n;
}

/* ================= Utilidades ================= */

function buscarMensagens_(q) {
  const out = [];
  let inicio = 0;
  while (inicio < 500) {
    const th = GmailApp.search(q, inicio, 100);
    th.forEach(t => t.getMessages().forEach(m => out.push(m)));
    if (th.length < 100) break;
    inicio += 100;
  }
  return out;
}
function textoDe_(m) {
  let t = m.getPlainBody() || '';
  if (t.replace(/\s/g, '').length < 40) t = String(m.getBody()).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  return t.replace(/\*/g, '').replace(/\|/g, '\n').replace(/[ \t]+/g, ' ');
}
function seg_(d) { return Math.floor(new Date(d).getTime() / 1000); }
function numBR_(s) {
  if (s === undefined || s === null || s === '') return 0;
  s = String(s).trim();
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  return Number(s) || 0;
}
function limpar_(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
function normalizar_(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}
function chaveDesc_(s) { return normalizar_(s).replace(/[0-9]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30); }
function hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(s), Utilities.Charset.UTF_8)
    .map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('').slice(0, 16);
}
