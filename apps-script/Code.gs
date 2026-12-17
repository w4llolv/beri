/**
 * Berry Finanças (Berry) - app de finanças (núcleo)
 * Cole este arquivo no Apps Script da planilha "Finanças - núcleo (2027)"
 * (Extensões > Apps Script). Veja LEIA-ME.md para instalar.
 */

const VERSAO = '2.3.0';
// Planilha "Finanças - núcleo (2027)". Usada se o script não estiver dentro da planilha.
const PLANILHA_ID = '1nklwec4y6T5zAqLTDXaH2NaBAvOel9sDr7cS9Qva_hU';

const ABA = {
  LANC: 'Lançamentos',
  CONTAS: 'Contas e cartões',
  FIXAS: 'Contas fixas',
  STATUS: 'Status mensal',
  LISTAS: 'Listas',
};
const COL_LANC = 15;      // A..O são entrada; P..S são fórmulas
const COL_FORMULAS = 16;  // P
const N_FORMULAS = 4;     // P, Q, R, S
const DONO_PADRAO = 'Wallace';

/* ---------------- Web app ---------------- */

function doGet(e) {
  // Teste rápido da implantação: abra o link /exec?teste=1
  if (e && e.parameter && e.parameter.teste) {
    return ContentService.createTextOutput('Berry Finanças OK - versão ' + VERSAO + ' - planilha: ' + ss_().getName());
  }
  const t = HtmlService.createTemplateFromFile('Index');
  t.versao = VERSAO;
  return t.evaluate()
    .setTitle('Berry Finanças')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setFaviconUrl('https://w4llolv.github.io/berry/icons/icon-192.png')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Inclui Styles.html, Icones.html e Scripts.html dentro do Index. */
function include(nome) {
  return HtmlService.createHtmlOutputFromFile(nome).getContent();
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Berry')
    .addItem('Gerar status do mês atual', 'gerarStatusMesAtual')
    .addItem('Gerar status do próximo mês', 'gerarStatusProximoMes')
    .addSeparator()
    .addItem('Importar dados da planilha antiga', 'importarDadosAntigos')
    .addItem('Registrar compras da amiga do PicPay', 'registrarComprasAmiga')
    .addSeparator()
    .addItem('Ligar automação (e-mails + Pit Stop)', 'instalarAutomacao')
    .addItem('Rodar automação agora', 'automacaoRodarAgora')
    .addItem('Ligar geração automática (dia 1 de cada mês)', 'instalarGatilhos')
    .addToUi();
}

/* ---------------- Utilidades ---------------- */

function ss_() { return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(PLANILHA_ID); }
function aba_(nome) {
  const sh = ss_().getSheetByName(nome);
  if (!sh) throw new Error('Aba não encontrada: ' + nome);
  return sh;
}
function tz_() { return ss_().getSpreadsheetTimeZone(); }
function fmt_(d, p) { return Utilities.formatDate(d, tz_(), p || 'yyyy-MM-dd'); }
function parseData_(s) { // 'yyyy-MM-dd' -> Date ao meio-dia (evita troca de dia por fuso)
  const p = String(s).split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2], 12);
}
function ultimaLinha_(sh, col) {
  const n = sh.getMaxRows();
  if (n < 2) return 1;
  const v = sh.getRange(2, col, n - 1, 1).getValues();
  for (let i = v.length - 1; i >= 0; i--) if (v[i][0] !== '' && v[i][0] !== null) return i + 2;
  return 1;
}
function lista_(coluna) {
  const sh = aba_(ABA.LISTAS);
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const c = head.indexOf(coluna) + 1;
  if (!c) return [];
  const n = Math.max(sh.getLastRow() - 1, 1);
  return sh.getRange(2, c, n, 1).getValues().map(r => r[0]).filter(v => v !== '');
}
function novoId_(prefixo) {
  return prefixo + Utilities.formatDate(new Date(), tz_(), 'yyMMddHHmmss') +
    Math.floor(Math.random() * 90 + 10);
}
function centavos_(v) { return Math.round(Number(v) * 100); }

/** Divide um total em n parcelas; a diferença de centavos vai para a 1ª parcela. */
function dividirParcelas(total, n) {
  const t = centavos_(total);
  const base = Math.floor(t / n);
  const resto = t - base * n;
  const out = [];
  for (let i = 0; i < n; i++) out.push((base + (i === 0 ? resto : 0)) / 100);
  return out;
}

/* ---------------- Dados para a tela ---------------- */

function getConfig() {
  const sh = aba_(ABA.CONTAS);
  const v = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 6).getValues();
  const contas = v.filter(r => r[0] && r[0] !== '' && String(r[5]) !== 'Não' && r[2])
    .map(r => ({ nome: r[0], tipo: r[2], fech: Number(r[3]) || 0, venc: Number(r[4]) || 0 }));
  return {
    contas: contas,
    tipos: lista_('Tipo'),
    formas: lista_('Forma'),
    categorias: lista_('Categoria'),
    donos: lista_('Dono'),
    etiquetas: lista_('Etiqueta fiscal'),
    hoje: fmt_(new Date()),
    versao: VERSAO,
  };
}

/* ---------------- Lançar ---------------- */

/**
 * Grava um lançamento. Se totalParcelas > 1, grava uma linha por parcela,
 * todas com a mesma data da compra e o mesmo Grupo; a fórmula da planilha
 * empurra a data de pagamento de cada parcela.
 * d = {data, descricao, tipo, valor, valorEhTotal, categoria, conta, forma,
 *      dono, parcelas, origem, etiqueta, obs}
 */
function addLancamento(d) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (!d.data || !d.valor || !d.conta) throw new Error('Preencha data, valor e conta.');
    const n = Math.max(1, parseInt(d.parcelas, 10) || 1);
    const valores = n === 1 ? [Number(d.valor)]
      : (d.valorEhTotal === false
          ? Array(n).fill(Number(d.valor))
          : dividirParcelas(d.valor, n));
    const grupo = n > 1 ? novoId_('G') : '';
    const data = parseData_(d.data);
    const base = novoId_('L');
    const linhas = valores.map((val, i) => [
      n > 1 ? base + '-' + (i + 1) : base,
      data,
      d.descricao || '',
      d.tipo || 'Despesa',
      val,
      d.categoria || '',
      d.conta,
      d.forma || '',
      d.dono || DONO_PADRAO,
      i + 1,
      n,
      grupo,
      d.origem || 'Manual',
      d.etiqueta || '',
      d.obs || '',
    ]);
    gravarLinhas_(linhas);
    return { ok: true, linhas: linhas.length, id: base };
  } finally {
    lock.releaseLock();
  }
}

/** Escreve linhas em Lançamentos e garante as fórmulas P:S nelas. */
function gravarLinhas_(linhas) {
  const sh = aba_(ABA.LANC);
  const ini = ultimaLinha_(sh, 1) + 1;
  const fim = ini + linhas.length - 1;
  if (fim > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), fim - sh.getMaxRows() + 50);
  sh.getRange(ini, 1, linhas.length, COL_LANC).setValues(linhas);
  // Copia as fórmulas da linha 2 se a linha nova estiver sem elas
  const f = sh.getRange(ini, COL_FORMULAS, linhas.length, N_FORMULAS).getFormulas();
  if (f.some(r => r.some(x => !x))) {
    sh.getRange(2, COL_FORMULAS, 1, N_FORMULAS)
      .copyTo(sh.getRange(ini, COL_FORMULAS, linhas.length, N_FORMULAS));
  }
  return ini;
}

/** API para os outros apps (Carro, Casal, Conta da mãe): mesma entrada de addLancamento. */
function registrarDeOutroApp(d, origem) {
  d.origem = origem || d.origem || 'Manual';
  return addLancamento(d);
}

/* ---------------- Status mensal das contas fixas ---------------- */

function gerarStatusMesAtual() { return gerarStatusMes_(new Date()); }
function gerarStatusProximoMes() {
  const h = new Date();
  return gerarStatusMes_(new Date(h.getFullYear(), h.getMonth() + 1, 1, 12));
}
function gerarStatusDoMes(ano, mes) { return gerarStatusMes_(new Date(ano, mes - 1, 1, 12)); }

function gerarStatusMes_(ref) {
  const ano = ref.getFullYear(), mes = ref.getMonth();
  const chaveMes = ano + '-' + (mes + 1);
  const fixas = aba_(ABA.FIXAS);
  const st = aba_(ABA.STATUS);
  const nf = Math.max(fixas.getLastRow() - 1, 0);
  if (!nf) return { criadas: 0 };
  const lista = fixas.getRange(2, 1, nf, 7).getValues()
    .filter(r => r[0] !== '' && String(r[6]) !== 'Não');

  const ult = ultimaLinha_(st, 1);
  const existentes = new Set();
  if (ult >= 2) {
    st.getRange(2, 1, ult - 1, 2).getValues().forEach(r => {
      if (r[0] instanceof Date) existentes.add(r[0].getFullYear() + '-' + (r[0].getMonth() + 1) + '|' + r[1]);
    });
  }
  const ultimoDia = new Date(ano, mes + 1, 0).getDate();
  const novas = lista.filter(r => !existentes.has(chaveMes + '|' + r[0])).map(r => {
    const dia = Math.min(Number(r[3]) || 1, ultimoDia);
    return [new Date(ano, mes, 1, 12), r[0], r[2] === '' ? '' : Number(r[2]),
            new Date(ano, mes, dia, 12), 'Pendente', '', ''];
  });
  if (novas.length) st.getRange(ult + 1, 1, novas.length, 7).setValues(novas);
  return { criadas: novas.length };
}

function getStatusMes(ano, mes) {
  gerarStatusDoMes(ano, mes);
  const st = aba_(ABA.STATUS);
  const ult = ultimaLinha_(st, 1);
  if (ult < 2) return [];
  return st.getRange(2, 1, ult - 1, 7).getValues().map((r, i) => ({ r: r, linha: i + 2 }))
    .filter(o => o.r[0] instanceof Date && o.r[0].getFullYear() === ano && o.r[0].getMonth() === mes - 1)
    .map(o => ({
      linha: o.linha, conta: o.r[1], valor: o.r[2] === '' ? null : o.r[2],
      vencimento: o.r[3] instanceof Date ? fmt_(o.r[3], 'dd/MM') : '',
      status: o.r[4], pagoEm: o.r[5] instanceof Date ? fmt_(o.r[5], 'dd/MM') : '',
    }));
}

/**
 * Marca uma conta fixa como paga e cria o lançamento correspondente.
 * valor (opcional) substitui o valor previsto.
 */
function marcarPago(linha, valor, dataStr) {
  const st = aba_(ABA.STATUS);
  const r = st.getRange(linha, 1, 1, 7).getValues()[0];
  if (r[4] === 'Pago') return { ok: true, jaPago: true };
  const fixas = aba_(ABA.FIXAS);
  const cad = fixas.getRange(2, 1, Math.max(fixas.getLastRow() - 1, 1), 6).getValues()
    .find(x => x[0] === r[1]) || [];
  const v = valor !== undefined && valor !== null && valor !== '' ? Number(valor) : Number(r[2]);
  if (!v) throw new Error('Informe o valor pago.');
  const data = dataStr ? parseData_(dataStr) : new Date();
  const conta = cad[4] || '';
  const tipoConta = tipoDaConta_(conta);
  const res = addLancamento({
    data: fmt_(data), descricao: r[1], tipo: 'Despesa', valor: v,
    categoria: cad[1] || '', conta: conta || 'Itaú conta',
    forma: tipoConta === 'Cartão de crédito' ? 'Crédito' : 'Boleto',
    dono: cad[5] || DONO_PADRAO, parcelas: 1, origem: 'Script contas fixas',
  });
  st.getRange(linha, 3, 1, 5).setValues([[v, r[3], 'Pago', data, res.id]]);
  return { ok: true, id: res.id };
}

function tipoDaConta_(nome) {
  const sh = aba_(ABA.CONTAS);
  const v = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 3).getValues();
  const r = v.find(x => x[0] === nome);
  return r ? r[2] : '';
}

/* ---------------- Resumo para a tela ---------------- */

function getResumo(ano, mes) {
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  const out = {
    receitas: 0, despesasMinhas: 0, despesasTerceiros: 0, reembolsos: 0, faturas: 0,
    porCategoria: {}, aReceber: {}, comprometidoMeu: 0, comprometidoTerceiros: 0,
    porMesFuturo: {}, ultimos: [],
  };
  if (ult < 2) return out;
  const v = sh.getRange(2, 1, ult - 1, 19).getValues();
  const hoje = new Date();
  v.forEach(r => {
    const [id, dCompra, desc, tipo, valor, cat, conta, forma, dono] = r;
    const pag = r[17];
    if (!id || !(pag instanceof Date)) return;
    const val = Number(valor) || 0;
    const meu = dono === DONO_PADRAO;
    if (tipo === 'Despesa' && !meu) out.aReceber[dono] = (out.aReceber[dono] || 0) + val;
    if (tipo === 'Reembolso de terceiro') out.aReceber[dono] = (out.aReceber[dono] || 0) - val;
    if (tipo === 'Despesa' && pag > hoje) {
      if (meu) out.comprometidoMeu += val; else out.comprometidoTerceiros += val;
      const k = fmt_(pag, 'MM/yyyy');
      out.porMesFuturo[k] = (out.porMesFuturo[k] || 0) + (meu ? val : 0);
    }
    if (pag.getFullYear() !== ano || pag.getMonth() !== mes - 1) return;
    if (tipo === 'Receita') out.receitas += val;
    if (tipo === 'Reembolso de terceiro') out.reembolsos += val;
    if (tipo === 'Despesa') {
      if (meu) {
        out.despesasMinhas += val;
        out.porCategoria[cat || 'Sem categoria'] = (out.porCategoria[cat || 'Sem categoria'] || 0) + val;
      } else out.despesasTerceiros += val;
      if (forma === 'Crédito') out.faturas += val;
    }
  });
  out.ultimos = v.filter(r => r[0]).slice(-15).reverse().map(r => ({
    data: r[1] instanceof Date ? fmt_(r[1], 'dd/MM') : '',
    desc: r[2], valor: Number(r[4]) || 0, tipo: r[3], conta: r[6], dono: r[8],
    parcela: Number(r[10]) > 1 ? r[9] + '/' + r[10] : '',
    paga: r[17] instanceof Date ? fmt_(r[17], 'dd/MM/yy') : '',
  }));
  return out;
}

/* ---------------- Carga da tela (uma chamada só) ---------------- */

/** Tudo o que a tela precisa para um mês: usada na abertura e ao trocar de mês. */
function getTudo(ano, mes, comConfig) {
  const out = {
    resumo: getResumo(ano, mes),
    status: getStatusMes(ano, mes),
    lancamentos: getLancamentosMes(ano, mes),
    patrimonio: typeof getPatrimonio === 'function' ? getPatrimonio(ano, mes) : null,
    paraRevisar: typeof getParaRevisar === 'function' ? getParaRevisar() : [],
  };
  if (comConfig) out.config = getConfig();
  return out;
}

/** Lançamentos cujo pagamento cai no mês (extrato do mês). */
function getLancamentosMes(ano, mes) {
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  if (ult < 2) return [];
  return sh.getRange(2, 1, ult - 1, 19).getValues()
    .filter(r => r[0] && r[17] instanceof Date && r[17].getFullYear() === ano && r[17].getMonth() === mes - 1)
    .sort((a, b) => b[17] - a[17] || b[1] - a[1])
    .map(r => ({
      id: r[0], compra: r[1] instanceof Date ? fmt_(r[1], 'dd/MM') : '', paga: fmt_(r[17], 'dd/MM'),
      desc: r[2], tipo: r[3], valor: Number(r[4]) || 0, categoria: r[5], conta: r[6], forma: r[7],
      dono: r[8], parcela: Number(r[10]) > 1 ? r[9] + '/' + r[10] : '',
    }));
}

/* ---------------- Gatilho mensal ---------------- */

function instalarGatilhos() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'gerarStatusMesAtual')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('gerarStatusMesAtual').timeBased().onMonthDay(1).atHour(6).create();
  try { SpreadsheetApp.getUi().alert('Pronto: o status das contas fixas será gerado todo dia 1.'); } catch (e) {}
}
