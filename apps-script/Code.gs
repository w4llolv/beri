/**
 * Beri Finanças (Beri) - app de finanças (núcleo)
 * Cole este arquivo no Apps Script da planilha "Finanças - núcleo (2027)"
 * (Extensões > Apps Script). Veja LEIA-ME.md para instalar.
 */

const VERSAO = '2.21.0';
// Planilha "Finanças - núcleo (2027)". Usada se o script não estiver dentro da planilha.
const PLANILHA_ID = '1nklwec4y6T5zAqLTDXaH2NaBAvOel9sDr7cS9Qva_hU';

const ABA = {
  LANC: 'Lançamentos',
  CONTAS: 'Contas e cartões',
  FIXAS: 'Contas fixas',
  STATUS: 'Status mensal',
  LISTAS: 'Listas',
  ORC: 'Orçamento',
  FATURAS: 'Faturas',
  NOMES: 'Nomes',
};
const COL_LANC = 15;      // A..O são entrada; P..S são fórmulas
const COL_FORMULAS = 16;  // P
const N_FORMULAS = 4;     // P, Q, R, S
const DONO_PADRAO = 'Wallace';
// Donos que mandam um valor fixo e você paga as contas deles: a sobra fica com você
// (conta como entrada sua) e a falta sai do seu bolso. Não entram em "Te devem".
const DONOS_REPASSE = ['Mãe'];
// Gastos que você paga mas recupera depois (fisioterapia, terapia): o "dono" é o reembolso.
// Saem dos seus gastos e aparecem em "Te devem" até o reembolso chegar
// (lance a volta como "Reembolso de terceiro" com este mesmo dono).
const DONO_REEMBOLSO = 'Reembolso saúde';
const ETIQUETA_REEMBOLSO = 'Reembolso plano de saúde';
// Compra devolvida ou cancelada: o "dono" vira este até o dinheiro voltar (Pix de volta ou crédito na fatura).
// Sai dos seus gastos e aparece em "Te devem"; a volta entra como "Reembolso de terceiro" com o mesmo dono.
const DONO_ESTORNO = 'Estorno a receber';
// Cartão de outra pessoa (ex.: cartão da mãe ou da namorada) que pagou uma compra sua. Coluna B (Instituição) = dono do cartão.
const TIPO_CARTAO_OUTRO = 'Cartão de outra pessoa';
// Coluna V de Lançamentos: detalhes livres (o que era, para quem...). A Observação (O) fica para a automação.
const COL_DET = 22;
const COL_BANCO = 23;   // coluna W: nome como veio do banco (não muda; a Descrição é o seu nome)
// Categorias (2.17.0). Carro é um grupo: no Beri aparece somado como "Carro" e abre por subcategoria;
// o detalhe de cada uma vai para o Pit Stop.
const GRUPO_CARRO = 'Carro';
const CATS_CARRO = ['Combustível', 'Estacionamento e pedágio', 'Manutenção carro', 'Lava-rápido', 'Documentos e seguro do carro', 'Acessórios do carro'];
const CAT_REPASSE = 'Repasse de terceiros';     // dinheiro de outras pessoas (mãe, amiga) e o que você devolve a elas
const CAT_IMPREVISTOS = 'Imprevistos';           // antes "Outros"
const CAT_ENTRE_CONTAS = 'Entre minhas contas';  // transferência entre as suas contas (não é gasto nem receita)
const N_CATS_MAIS_USADAS = 8;
// O salário cai no último dia útil e paga o mês seguinte: salário recebido a partir
// deste dia conta no resumo do mês seguinte (o extrato continua mostrando a data real).
const DIA_SALARIO_MES_SEGUINTE = 25;
// Contas fixas: colunas I, J, K (criadas pela 2.4.0)
const FIXAS_COLS = 13;
const FIXAS_CAB_NOVOS = ['Tipo', 'Periodicidade', 'Mês de renovação (anual)', 'Palavras da reserva', 'Vem no boleto de'];
// Reserva = valor separado todo mês para um gasto que varia (ex.: almoço do trabalho)
const TIPOS_FIXA = ['Conta', 'Assinatura', 'Entrada', 'Reserva'];

/* ---------------- Web app ---------------- */

function doGet(e) {
  // Teste rápido da implantação: abra o link /exec?teste=1
  if (e && e.parameter && e.parameter.teste) {
    return ContentService.createTextOutput('Beri Finanças OK - versão ' + VERSAO + ' - planilha: ' + ss_().getName());
  }
  const t = HtmlService.createTemplateFromFile('Index');
  t.versao = VERSAO;
  return t.evaluate()
    .setTitle('Beri Finanças')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setFaviconUrl('https://w4llolv.github.io/beri/icons/berry-verde-192.png')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Inclui Styles.html, Icones.html e Scripts.html dentro do Index. */
function include(nome) {
  return HtmlService.createHtmlOutputFromFile(nome).getContent();
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Beri')
    .addItem('Gerar status do mês atual', 'gerarStatusMesAtual')
    .addItem('Gerar status do próximo mês', 'gerarStatusProximoMes')
    .addItem('Atualizar contas do mês (depois de editar Contas fixas)', 'atualizarContasDoMes')
    .addSeparator()
    .addItem('Ajustes da versão 2.21.0 (rodar uma vez)', 'ajustesV250')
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
    .map(r => ({ nome: r[0], tipo: r[2], fech: Number(r[3]) || 0, venc: Number(r[4]) || 0, de: r[2] === TIPO_CARTAO_OUTRO ? String(r[1] || '') : '' }));
  const categorias = ordenarCategorias_(lista_('Categoria'));
  const grupos = {};
  categorias.todas.forEach(c => { grupos[c] = grupoDaCategoria_(c); });
  return {
    contas: contas,
    tipos: lista_('Tipo'),
    formas: lista_('Forma'),
    categorias: categorias.todas,
    maisUsadas: categorias.mais,
    grupos: grupos,
    catsCarro: CATS_CARRO, catsReserva: catsDasReservas_(),
    donos: lista_('Dono'),
    etiquetas: lista_('Etiqueta fiscal'),
    hoje: fmt_(new Date()),
    versao: VERSAO,
    planilhaUrl: ss_().getUrl(),
    donoReembolso: DONO_REEMBOLSO, etiquetaReembolso: ETIQUETA_REEMBOLSO, donoEstorno: DONO_ESTORNO,
  };
}

/**
 * Categorias para escolher: as mais usadas nos últimos 120 dias em cima, o resto em ordem alfabética.
 * Devolve {mais: [...], todas: [mais..., resto A-Z]}.
 */
function ordenarCategorias_(lista) {
  const conta = {};
  try {
    const sh = aba_(ABA.LANC);
    const ult = ultimaLinha_(sh, 1);
    const desde = new Date(); desde.setDate(desde.getDate() - 120);
    if (ult >= 2) sh.getRange(2, 1, ult - 1, 9).getValues().forEach(r => {
      if (r[0] && r[3] === 'Despesa' && r[1] instanceof Date && r[1] >= desde && r[5]) conta[r[5]] = (conta[r[5]] || 0) + 1;
    });
  } catch (e) { /* sem lançamentos: só ordem alfabética */ }
  const uniq = lista.filter((c, i) => lista.indexOf(c) === i);
  const mais = uniq.filter(c => conta[c]).sort((a, b) => conta[b] - conta[a] || a.localeCompare(b, 'pt-BR')).slice(0, N_CATS_MAIS_USADAS);
  const resto = uniq.filter(c => mais.indexOf(c) < 0).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return { mais: mais, todas: mais.concat(resto) };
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
    // Compra dividida com outra pessoa: a parte dela vira uma linha com ela como dona (em cada parcela),
    // então a fatura continua com o total certo e a parte dela aparece em "Te devem".
    const div = d.dividir && d.dividir.pessoa && d.dividir.pessoa !== (d.dono || DONO_PADRAO) ? d.dividir : null;
    const totalCompra = valores.reduce((s2, x) => s2 + x, 0);
    const parteDela = div ? Math.min(totalCompra, Math.max(0, Number(div.parte) || totalCompra / 2)) : 0;
    const dela = div ? dividirParcelas(parteDela, n) : [];
    const grupo = n > 1 || div ? novoId_('G') : '';
    const data = parseData_(d.data);
    const base = novoId_('L');
    const linha = (id, val, i, dono, obs) => [id, data, d.descricao || '', d.tipo || 'Despesa', val, d.categoria || '', d.conta,
      d.forma || '', dono, i + 1, n, grupo, d.origem || 'Manual', d.etiqueta || '', obs || ''];
    const linhas = [];
    valores.forEach((val, i) => {
      const id = n > 1 ? base + '-' + (i + 1) : base;
      if (!div) { linhas.push(linha(id, val, i, d.dono || DONO_PADRAO, d.obs)); return; }
      const minha = Math.round((val - dela[i]) * 100) / 100;
      const nota = 'Dividido com ' + div.pessoa + ' (total ' + val.toFixed(2).replace('.', ',') + ')';
      if (minha > 0) linhas.push(linha(id, minha, i, d.dono || DONO_PADRAO, (d.obs ? d.obs + '. ' : '') + nota));
      if (dela[i] > 0) linhas.push(linha(id + '-D', dela[i], i, div.pessoa, nota));
    });
    const ini = gravarLinhas_(linhas);
    const sh = aba_(ABA.LANC);
    if (d.loja) {
      garantirColuna_(sh, COL_LOJA, 'Loja');
      sh.getRange(ini, COL_LOJA, linhas.length, 1).setValues(linhas.map(() => [String(d.loja).trim()]));
    }
    if (d.detalhes) {
      garantirColuna_(sh, COL_DET, 'Detalhes');
      sh.getRange(ini, COL_DET, linhas.length, 1).setValues(linhas.map(() => [String(d.detalhes).trim()]));
    }
    return { ok: true, linhas: valores.length, id: base, dividido: !!div };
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

/** Garante uma coluna extra em Lançamentos (T, U...) com o título. */
function garantirColuna_(sh, col, titulo) {
  if (sh.getMaxColumns() < col) sh.insertColumnsAfter(sh.getMaxColumns(), col - sh.getMaxColumns());
  if (sh.getRange(1, col).getValue() === '') sh.getRange(1, col).setValue(titulo).setFontWeight('bold');
}

/** Lê Lançamentos até a coluna pedida, completando com vazio se a planilha ainda não tem a coluna. */
/**
 * Lê os lançamentos (A..ate). Desde a 2.20.0:
 *  - a data de pagamento (coluna R) das compras no cartão segue as faturas fechadas de verdade (aba Faturas),
 *    não só o dia fixo de fechamento (ver vencDaCompra_);
 *  - "possível duplicado" que ainda espera revisão fica de fora das contas (vai em v.repetidas).
 * cru = true devolve tudo como está na planilha (para editar uma linha).
 */
function lerLanc_(sh, ult, ate, cru) {
  const nc = Math.min(ate, sh.getMaxColumns());
  const v = sh.getRange(2, 1, ult - 1, nc).getValues().map(r => nc < ate ? r.concat(Array(ate - nc).fill('')) : r);
  if (cru) return v;
  const cal = calendarioFaturas_();
  if (cal.temAlgum) v.forEach(r => {
    if (!r[0] || r[7] !== 'Crédito' || !(r[1] instanceof Date)) return;
    const nv = vencDaCompra_(r[1], Number(r[9]) || 1, String(r[6]), Number(r[15]) || 0, Number(r[16]) || 0, cal);
    if (nv) { r[17] = nv; r[18] = new Date(nv.getFullYear(), nv.getMonth(), 1); }
  });
  const out = [], repetidas = [];
  v.forEach(r => (ehRepetida_(r) ? repetidas : out).push(r));
  out.repetidas = repetidas;
  return out;
}
/** Linha marcada pela automação como possível duplicado e ainda não revisada: não soma em nada. */
function ehRepetida_(r) { return !!r[0] && /^\[REVISAR: possível duplicado/.test(String(r[14] || '')); }

/* ---------------- Faturas fechadas (aba Faturas) ---------------- */

const FAT_CAB = ['Cartão', 'Fecha em (última compra que entra)', 'Vence em', 'Total do banco (R$)', 'Situação', 'Origem', 'Observação'];
let CAL_CACHE_ = null;
const dia0_ = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const mesK_ = d => d.getFullYear() * 12 + d.getMonth();
function addMeses_(d, j) {
  const ult = new Date(d.getFullYear(), d.getMonth() + j + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + j, Math.min(d.getDate(), ult));
}
/** Linhas da aba Faturas (fechamentos de verdade, lidos dos e-mails/PDF do banco ou escritos à mão). */
function lerFaturasReais_() {
  const sh = ss_().getSheetByName(ABA.FATURAS);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues().map((r, i) => ({
    linha: i + 2, cartao: String(r[0] || '').trim(), fecha: r[1] instanceof Date ? dia0_(r[1]) : null,
    venc: r[2] instanceof Date ? dia0_(r[2]) : null, total: r[3] === '' || r[3] === null ? null : Number(r[3]),
    situacao: String(r[4] || 'Fechada'), origem: String(r[5] || ''), obs: String(r[6] || ''),
  })).filter(x => x.cartao && x.fecha && x.venc);
}
/**
 * Calendário de cada cartão: as faturas da aba Faturas e, depois da última, as próximas previstas
 * (mesmo dia de fechamento e de vencimento da última de verdade, um mês por vez). Buracos entre duas
 * faturas conhecidas também são previstos assim.
 */
function calendarioFaturas_() {
  if (CAL_CACHE_) return CAL_CACHE_;
  const cal = { temAlgum: false, porCartao: {} };
  let reais = [];
  try { reais = lerFaturasReais_(); } catch (e) { reais = []; }
  const por = {};
  reais.forEach(x => { (por[x.cartao] = por[x.cartao] || []).push(x); });
  Object.keys(por).forEach(c => {
    const lista = por[c].sort((a, b) => a.venc - b.venc);
    const seq = [];
    lista.forEach((x, i) => {
      if (i > 0) {   // completa meses que faltam entre duas conhecidas
        const ant = lista[i - 1];
        for (let j = 1; mesK_(ant.venc) + j < mesK_(x.venc); j++) seq.push({ fecha: addMeses_(ant.fecha, j), venc: addMeses_(ant.venc, j), prevista: true });
      }
      if (seq.length && mesK_(seq[seq.length - 1].venc) === mesK_(x.venc)) seq.pop();
      seq.push({ fecha: x.fecha, venc: x.venc, total: x.total, prevista: x.situacao === 'Prevista', real: x });
    });
    const ult = seq[seq.length - 1];
    for (let j = 1; j <= 24; j++) seq.push({ fecha: addMeses_(ult.fecha, j), venc: addMeses_(ult.venc, j), prevista: true });
    cal.porCartao[c] = seq;
    cal.temAlgum = true;
  });
  CAL_CACHE_ = cal;
  return cal;
}
/** Fatura conhecida (fechada ou prevista pelo calendário) que vence no mesmo mês de venc. */
function faturaDoCalendario_(cartao, venc) {
  const seq = calendarioFaturas_().porCartao[cartao];
  return seq ? seq.find(e => mesK_(e.venc) === mesK_(venc)) || null : null;
}
/**
 * Vencimento da fatura em que cai uma compra (parcela p) no cartão, pelo calendário de faturas.
 * Sem fatura de verdade para o cartão, devolve null (vale a fórmula da planilha, pelo dia fixo).
 * Antes da primeira fatura conhecida vale o dia fixo, exceto se ele já empurra a compra para essa fatura.
 */
function vencDaCompra_(d, p, cartao, fechCfg, vencCfg, cal) {
  const seq = (cal || calendarioFaturas_()).porCartao[cartao];
  if (!seq || !seq.length) return null;
  const dia = dia0_(d);
  const formula = pagamentoDaCompra_(dia, { fecha: fechCfg || 30, vence: vencCfg || 5 });
  const i = seq.findIndex(e => dia <= e.fecha);
  let v1;
  if (i > 0) v1 = seq[i].venc;
  else if (i === 0) v1 = mesK_(formula) >= mesK_(seq[0].venc) ? seq[0].venc : formula;
  else v1 = seq[seq.length - 1].venc;
  if (!(p > 1)) return v1;
  const alvo = mesK_(v1) + p - 1;
  const e = seq.find(x => mesK_(x.venc) === alvo);
  if (e) return e.venc;
  if (alvo > mesK_(seq[seq.length - 1].venc)) return addMeses_(seq[seq.length - 1].venc, alvo - mesK_(seq[seq.length - 1].venc));
  return new Date(Math.floor(alvo / 12), alvo % 12, vencCfg || 5);
}
/** Grava (ou completa) uma fatura fechada na aba Faturas. Não troca o que foi escrito à mão. */
function registrarFatura_(f) {
  const sh = prepararAbaFaturas_();
  const venc = dia0_(f.venc);
  const lista = lerFaturasReais_();
  const x = lista.find(e => e.cartao === f.cartao && mesK_(e.venc) === mesK_(venc));
  CAL_CACHE_ = null;
  if (!x && f.soCompletar) return 'sem fatura';   // ex.: CSV chegou antes do e-mail de fechamento
  if (!x) {
    sh.appendRow([f.cartao, f.fecha ? dia0_(f.fecha) : '', venc, f.total === undefined || f.total === null ? '' : f.total,
      f.situacao || 'Fechada', f.origem || '', f.obs || '']);
    return 'nova';
  }
  if (x.origem === 'Manual') return 'manual';
  let mudou = false;
  if (f.fecha && x.situacao === 'Prevista') { sh.getRange(x.linha, 2).setValue(dia0_(f.fecha)); mudou = true; }
  if (f.situacao === 'Fechada' && x.situacao !== 'Fechada') { sh.getRange(x.linha, 5).setValue('Fechada'); mudou = true; }
  if (f.total !== undefined && f.total !== null && (x.total === null || Math.abs(x.total - f.total) > 0.004)) { sh.getRange(x.linha, 4).setValue(f.total); mudou = true; }
  if (mudou && f.origem && x.origem.indexOf(f.origem) < 0) sh.getRange(x.linha, 6).setValue((x.origem ? x.origem + ' + ' : '') + f.origem);
  return mudou ? 'atualizada' : 'igual';
}
function prepararAbaFaturas_() {
  const ss = ss_();
  let sh = ss.getSheetByName(ABA.FATURAS);
  if (!sh) {
    sh = ss.insertSheet(ABA.FATURAS);
    sh.getRange(1, 1, 1, FAT_CAB.length).setValues([FAT_CAB]).setFontWeight('bold').setBackground('#1F3864').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.getRange(2, 2, 999, 2).setNumberFormat('dd/MM/yyyy');
    sh.getRange(2, 4, 999, 1).setNumberFormat('#,##0.00');
    sh.getRange(1, 2).setNote('Data da última compra que entra nesta fatura (no horário do Brasil). Compras depois dela vão para a próxima fatura e para o valor livre do mês seguinte.');
    sh.getRange(1, 5).setNote('Fechada = veio do banco. Prevista = data que o banco avisou para o próximo fechamento.');
    sh.getRange(1, 6).setNote('De onde veio: e-mail do banco, CSV, PDF ou Manual. Linha com Origem "Manual" não é alterada pela automação.');
  }
  return sh;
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

/* ---------- Cadastro de contas fixas (aba Contas fixas) ---------- */

/** Cria as colunas Tipo, Periodicidade e Mês de renovação, se faltarem. */
function garantirColunasFixas_() {
  const sh = aba_(ABA.FIXAS);
  if (sh.getMaxColumns() < FIXAS_COLS) sh.insertColumnsAfter(sh.getMaxColumns(), FIXAS_COLS - sh.getMaxColumns());
  const cab = sh.getRange(1, 9, 1, 5).getValues()[0];
  if (cab.some(c => c === '')) {
    sh.getRange(1, 9, 1, 5).setValues([FIXAS_CAB_NOVOS]);
    sh.getRange(1, 9, 1, 5).setFontWeight('bold');
    sh.getRange(1, 13).setNote('Conta que vem dentro do boleto de outra (ex.: Conta de gás vem no boleto do Condomínio). Ao pagar o boleto, o app pede o total e separa as duas.');
    sh.getRange(1, 12).setNote('Só para Tipo = Reserva: partes da descrição que contam nesta reserva, separadas por ; (ex.: JMRC;JULY). Vazio = conta toda a categoria.');
  }
  const lista = l => SpreadsheetApp.newDataValidation().requireValueInList(l, true).setAllowInvalid(true).build();
  sh.getRange('I2:I500').setDataValidation(lista(TIPOS_FIXA));
  sh.getRange('J2:J500').setDataValidation(lista(['Mensal', 'Anual']));
  sh.getRange('K2:K500').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireNumberBetween(1, 12).setAllowInvalid(true).setHelpText('Mês em que a assinatura anual renova (1 a 12).').build());
}

/** Lê a aba Contas fixas como objetos. modo: 'Cartão' (cai sozinha na fatura), 'Boleto/Pix' ou 'Entrada'. */
function lerFixas_() {
  const sh = aba_(ABA.FIXAS);
  const n = Math.max(sh.getLastRow() - 1, 0);
  if (!n) return [];
  const cols = Math.min(FIXAS_COLS, sh.getMaxColumns());
  const tipos = {};
  const c = aba_(ABA.CONTAS);
  c.getRange(2, 1, Math.max(c.getLastRow() - 1, 1), 3).getValues().forEach(r => { tipos[r[0]] = r[2]; });
  return sh.getRange(2, 1, n, cols).getValues().map((r, i) => {
    if (r[0] === '') return null;
    const tipo = TIPOS_FIXA.indexOf(r[8]) >= 0 ? r[8] : (r[1] === 'Assinaturas' ? 'Assinatura' : 'Conta');
    return {
      linha: i + 2, nome: r[0], categoria: r[1], valor: r[2] === '' ? null : Number(r[2]),
      dia: Number(r[3]) || null, pagaCom: r[4], dono: r[5] || DONO_PADRAO, ativa: String(r[6]) !== 'Não', obs: r[7],
      tipo: tipo, anual: r[9] === 'Anual', mesRenov: Number(r[10]) || null,
      junto: r[12] || '',
      palavras: String(r[11] || '').split(';').map(x => x.trim().toUpperCase()).filter(Boolean),
      modo: tipo === 'Reserva' ? 'Reserva' : tipo === 'Entrada' ? 'Entrada' : tipos[r[4]] === 'Cartão de crédito' ? 'Cartão' : 'Boleto/Pix',
    };
  }).filter(Boolean);
}

/** A conta entra no mês? (mensal sempre; anual só no mês de renovação). mes = 0..11 */
function entraNoMes_(f, mes) {
  if (!f.ativa || f.tipo === 'Reserva') return false;
  if (f.anual) return f.mesRenov === mes + 1;
  return true;
}

/* ---------------- Status mensal das contas fixas ---------------- */

function gerarStatusMes_(ref) {
  const ano = ref.getFullYear(), mes = ref.getMonth();
  const chaveMes = ano + '-' + (mes + 1);
  const st = aba_(ABA.STATUS);
  const lista = lerFixas_().filter(f => entraNoMes_(f, mes));
  if (!lista.length) return { criadas: 0 };

  const ult = ultimaLinha_(st, 1);
  const existentes = new Set();
  if (ult >= 2) {
    st.getRange(2, 1, ult - 1, 2).getValues().forEach(r => {
      if (r[0] instanceof Date) existentes.add(r[0].getFullYear() + '-' + (r[0].getMonth() + 1) + '|' + r[1]);
    });
  }
  const ultimoDia = new Date(ano, mes + 1, 0).getDate();
  const novas = lista.filter(f => !existentes.has(chaveMes + '|' + f.nome)).map(f => {
    const venc = new Date(ano, mes, Math.min(f.dia || 1, ultimoDia), 12);
    return [new Date(ano, mes, 1, 12), f.nome, f.valor === null ? '' : f.valor, venc,
            f.modo === 'Entrada' ? 'A receber' : 'Pendente', '', ''];
  });
  if (novas.length) st.getRange(ult + 1, 1, novas.length, 7).setValues(novas);
  lancarAutomaticasNoCartao_(ano, mes);
  return { criadas: novas.length };
}

/**
 * Contas que caem sozinhas no cartão (Spotify, Netflix, Claude...): cria o lançamento
 * de crédito no dia do vencimento e marca o status como "No cartão". Só no mês atual e no próximo.
 */
function lancarAutomaticasNoCartao_(ano, mes) {
  const h = new Date(), k = ano * 12 + mes, agora = h.getFullYear() * 12 + h.getMonth();
  if (k < agora || k > agora + 1) return 0; // só mês atual e próximo
  const fixas = {};
  lerFixas_().forEach(f => { fixas[f.nome] = f; });
  const st = aba_(ABA.STATUS);
  const ult = ultimaLinha_(st, 1);
  if (ult < 2) return 0;
  const v = st.getRange(2, 1, ult - 1, 7).getValues();
  let n = 0;
  v.forEach((r, i) => {
    if (!(r[0] instanceof Date) || r[0].getFullYear() !== ano || r[0].getMonth() !== mes) return;
    const f = fixas[r[1]];
    if (!f || f.modo !== 'Cartão' || !entraNoMes_(f, mes) || r[4] !== 'Pendente' || r[6] || !(Number(r[2]) > 0)) return;
    const data = r[3] instanceof Date ? r[3] : new Date(ano, mes, 1, 12);
    const res = addLancamento({
      data: fmt_(data), descricao: f.nome, tipo: 'Despesa', valor: Number(r[2]),
      categoria: f.categoria || '', conta: f.pagaCom, forma: 'Crédito', dono: f.dono,
      parcelas: 1, origem: 'Script contas fixas', obs: 'Automática no cartão',
    });
    st.getRange(i + 2, 5, 1, 3).setValues([['No cartão', data, res.id]]);
    n++;
  });
  return n;
}

/**
 * Depois de editar a aba Contas fixas: arruma o mês atual (e o próximo, se já gerado).
 * Tira contas desativadas ou apagadas que ainda estão pendentes, corrige vencimento e valor
 * das pendentes, cria as que faltam e lança as automáticas no cartão.
 */
function atualizarContasDoMes() {
  const msg = atualizarContasDoMes_();
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) {}
  return msg;
}
function atualizarContasDoMes_() {
  const h = new Date();
  const r1 = arrumarStatusMes_(h.getFullYear(), h.getMonth());
  const prox = new Date(h.getFullYear(), h.getMonth() + 1, 1, 12);
  const r2 = arrumarStatusMes_(prox.getFullYear(), prox.getMonth(), true);
  const msg = 'Contas do mês atualizadas. Removidas: ' + (r1.removidas + r2.removidas) +
    ', criadas: ' + (r1.criadas + r2.criadas) + '.';
  return msg;
}

function arrumarStatusMes_(ano, mes, soSeExistir) {
  const st = aba_(ABA.STATUS);
  const fixas = {};
  lerFixas_().forEach(f => { fixas[f.nome] = f; });
  const ult = ultimaLinha_(st, 1);
  const v = ult >= 2 ? st.getRange(2, 1, ult - 1, 7).getValues() : [];
  const doMes = v.map((r, i) => ({ r: r, linha: i + 2 }))
    .filter(o => o.r[0] instanceof Date && o.r[0].getFullYear() === ano && o.r[0].getMonth() === mes);
  if (soSeExistir && !doMes.length) return { removidas: 0, criadas: 0 };
  const ultimoDia = new Date(ano, mes + 1, 0).getDate();
  const apagar = [];
  doMes.forEach(o => {
    const r = o.r, f = fixas[r[1]];
    const aberta = (r[4] === 'Pendente' || r[4] === 'A receber') && !r[6];
    if (!aberta) return;
    if (!f || !entraNoMes_(f, mes)) { apagar.push(o.linha); return; }
    const venc = new Date(ano, mes, Math.min(f.dia || 1, ultimoDia), 12);
    st.getRange(o.linha, 3, 1, 3).setValues([[f.valor === null ? '' : f.valor, venc,
      f.modo === 'Entrada' ? 'A receber' : 'Pendente']]);
  });
  apagar.sort((a, b) => b - a).forEach(l => st.deleteRow(l));
  const g = gerarStatusMes_(new Date(ano, mes, 1, 12));
  return { removidas: apagar.length, criadas: g.criadas };
}

function getStatusMes(ano, mes) {
  const h = new Date();
  // Não cria status de meses que já passaram (só mostra o que existe)
  if (ano * 12 + mes - 1 >= h.getFullYear() * 12 + h.getMonth()) gerarStatusDoMes(ano, mes);
  const fixas = {};
  lerFixas_().forEach(f => { fixas[f.nome] = f; });
  const st = aba_(ABA.STATUS);
  const ult = ultimaLinha_(st, 1);
  if (ult < 2) return [];
  return st.getRange(2, 1, ult - 1, 7).getValues().map((r, i) => ({ r: r, linha: i + 2 }))
    .filter(o => o.r[0] instanceof Date && o.r[0].getFullYear() === ano && o.r[0].getMonth() === mes - 1)
    .map(o => {
      const f = fixas[o.r[1]] || {};
      return {
        linha: o.linha, conta: o.r[1], valor: o.r[2] === '' ? null : o.r[2],
        vencimento: o.r[3] instanceof Date ? fmt_(o.r[3], 'dd/MM') : '',
        status: o.r[4], pagoEm: o.r[5] instanceof Date ? fmt_(o.r[5], 'dd/MM') : '',
        modo: f.modo || 'Boleto/Pix', tipo: f.tipo || 'Conta', pagaCom: f.pagaCom || '', dono: f.dono || DONO_PADRAO,
        junto: f.junto || '',
      };
    }).map((c, i, todas) => {
      // Contas que vêm no mesmo boleto (ex.: gás no boleto do condomínio)
      c.partes = todas.filter(x => x.junto && x.junto === c.conta)
        .map(x => ({ linha: x.linha, conta: x.conta, valor: x.valor, status: x.status }));
      return c;
    });
}

/**
 * Reservas do mês (ex.: almoço do trabalho, R$ 400): quanto já foi gasto, pela data da compra,
 * nos seus lançamentos da mesma categoria ou cuja descrição tem uma das palavras.
 */
function getReservas(ano, mes) {
  const res = lerFixas_().filter(f => f.ativa && f.tipo === 'Reserva');
  if (!res.length) return [];
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  const v = ult >= 2 ? sh.getRange(2, 1, ult - 1, 15).getValues().filter(r => !ehRepetida_(r)) : [];
  return res.map(f => {
    let gasto = 0, n = 0;
    v.forEach(r => {
      if (!r[0] || r[3] !== 'Despesa' || r[8] !== DONO_PADRAO || !(r[1] instanceof Date)) return;
      if (r[1].getFullYear() !== ano || r[1].getMonth() !== mes - 1) return;
      const desc = String(r[2]).toUpperCase();
      const casa = r[5] === f.categoria || f.palavras.some(p => desc.indexOf(p) >= 0);
      if (casa) { gasto += Number(r[4]) || 0; n++; }
    });
    return { nome: f.nome, categoria: f.categoria, reservado: f.valor || 0, gasto: Math.round(gasto * 100) / 100, vezes: n };
  });
}

/**
 * Edita um lançamento pela tela (descrição, categoria, dono...). Com iguais = true, aplica a mesma
 * categoria a todos os lançamentos com descrição parecida. A automação aprende a categoria
 * dos lançamentos revisados, então as próximas compras no mesmo lugar já vêm certas.
 */
function editarLancamento(id, campos, iguais) {
  confirmarRevisao(id, campos);
  if (campos && campos.livre !== undefined) {
    const sh = aba_(ABA.LANC);
    if (sh.getMaxColumns() < COL_LIVRE) sh.insertColumnsAfter(sh.getMaxColumns(), COL_LIVRE - sh.getMaxColumns());
    if (sh.getRange(1, COL_LIVRE).getValue() === '') sh.getRange(1, COL_LIVRE).setValue('Valor livre').setFontWeight('bold');
    const ids = sh.getRange(2, 1, ultimaLinha_(sh, 1) - 1, 1).getValues().map(r => String(r[0]));
    const k = ids.indexOf(String(id));
    if (k >= 0) sh.getRange(k + 2, COL_LIVRE).setValue(campos.livre === 'Automático' ? '' : campos.livre);
  }
  if (campos && campos.loja !== undefined) {
    const sh = aba_(ABA.LANC);
    garantirColuna_(sh, COL_LOJA, 'Local');
    const ids = sh.getRange(2, 1, ultimaLinha_(sh, 1) - 1, 1).getValues().map(r => String(r[0]));
    const k = ids.indexOf(String(id));
    if (k >= 0) {
      // parcelas da mesma compra ficam com a mesma loja
      const grupo = sh.getRange(k + 2, 12).getValue();
      const grupos = grupo ? sh.getRange(2, 12, ids.length, 1).getValues().map(r => r[0]) : [];
      ids.forEach((x, i) => { if (i === k || (grupo && grupos[i] === grupo)) sh.getRange(i + 2, COL_LOJA).setValue(String(campos.loja).trim()); });
    }
  }
  if (campos && campos.detalhes !== undefined) {
    const sh = aba_(ABA.LANC);
    garantirColuna_(sh, COL_DET, 'Detalhes');
    const ids = sh.getRange(2, 1, ultimaLinha_(sh, 1) - 1, 1).getValues().map(r => String(r[0]));
    const k = ids.indexOf(String(id));
    if (k >= 0) sh.getRange(k + 2, COL_DET).setValue(String(campos.detalhes).trim());
  }
  // "Usar sempre assim": o nome no banco passa a entrar com este nome, local e categoria (2.21.0)
  let aplicados = 0;
  if (campos && campos.sempre !== undefined) {
    try { aplicados = lembrarNome_(id, campos); } catch (e) { /* sem nome no banco */ }
  }
  let n = 0;
  if (iguais && campos && campos.categoria) {
    const sh = aba_(ABA.LANC);
    const ult = ultimaLinha_(sh, 1);
    const v = sh.getRange(2, 1, ult - 1, 6).getValues();
    const alvo = v.find(r => String(r[0]) === String(id));
    const chave = alvo ? chaveDesc_(alvo[2]) : '';
    if (chave) v.forEach((r, i) => {
      if (String(r[0]) !== String(id) && chaveDesc_(r[2]) === chave && r[5] !== campos.categoria) {
        sh.getRange(i + 2, 6).setValue(campos.categoria); n++;
      }
    });
  }
  // estorno ligado a esta compra acompanha a categoria nova
  if (campos && campos.categoria && typeof vincularEstornos_ === 'function') { try { vincularEstornos_(); } catch (e) { /* segue */ } }
  return { ok: true, outros: n + aplicados, aplicados: aplicados };
}

/* ---------------- Nomes que o app aprende (aba Nomes) — 2.21.0 ---------------- */

const NOMES_CAB = ['Nome no banco', 'Meu nome', 'Local', 'Categoria', 'Usar sempre assim', 'Atualizado em'];
/** Chave de um nome do banco: sem acento, sem número e sem símbolos (a maquininha muda o final às vezes). */
function chaveNome_(s) { return normalizar_(s).replace(/[0-9]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30); }
/** Nome que não diz o lugar (Pix, "Débito em conta"...): nunca vira regra. */
function nomeGenerico_(nome, forma) {
  const n = normalizar_(nome);
  if (n.replace(/ /g, '').length < 3) return true;
  if (forma === 'Pix' || forma === 'Transferência') return true;
  return /^(pix|debito em conta|compra|pagamento|transferencia|boleto|saque|tarifa|recebido|enviado|estorno|shell box)\b/.test(n);
}
function prepararAbaNomes_() {
  const ss = ss_();
  let sh = ss.getSheetByName(ABA.NOMES);
  if (!sh) {
    sh = ss.insertSheet(ABA.NOMES);
    sh.getRange(1, 1, 1, NOMES_CAB.length).setValues([NOMES_CAB]).setFontWeight('bold').setBackground('#1F3864').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.getRange(2, 6, 999, 1).setNumberFormat('dd/MM/yyyy');
    sh.getRange(1, 1).setNote('Como o nome chega do banco ou da notificação. Vários nomes podem ter o mesmo "Meu nome".');
    sh.getRange(1, 5).setNote('Sim = as próximas compras com este nome entram direto, sem revisão. Não = lugar com vários usos (ex.: Sesc): o app põe só o Local e pede para você revisar.');
  }
  return sh;
}
/** Regras por chave do nome no banco: {linha, nome, meuNome, local, categoria, sempre}. */
function lerNomes_() {
  const sh = ss_().getSheetByName(ABA.NOMES);
  const out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().forEach((r, i) => {
    const k = chaveNome_(r[0]);
    if (!k) return;
    out[k] = { linha: i + 2, nome: String(r[0]), meuNome: String(r[1] || '').trim(), local: String(r[2] || '').trim(),
      categoria: String(r[3] || '').trim(), sempre: String(r[4]).trim() !== 'Não' };
  });
  return out;
}
/** Grava (ou troca) a regra de um nome do banco. */
function salvarNome_(nomeBanco, meuNome, local, categoria, sempre) {
  const k = chaveNome_(nomeBanco);
  if (!k) return false;
  const sh = prepararAbaNomes_();
  const x = lerNomes_()[k];
  const linha = [String(nomeBanco).trim(), String(meuNome || '').trim(), String(local || '').trim(), String(categoria || '').trim(), sempre ? 'Sim' : 'Não', new Date()];
  if (x) sh.getRange(x.linha, 1, 1, 6).setValues([linha]);
  else sh.appendRow(linha);
  return true;
}
/**
 * Depois de revisar ou editar: lembra o nome no banco deste lançamento e aplica aos outros que ainda
 * esperam revisão com o mesmo nome (não mexe nos possíveis duplicados). Devolve quantos outros mudaram.
 */
function lembrarNome_(id, campos) {
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  garantirColuna_(sh, COL_BANCO, 'Nome no banco');
  const v = sh.getRange(2, 1, ult - 1, COL_BANCO).getValues();
  const i = v.findIndex(r => String(r[0]) === String(id));
  if (i < 0) return 0;
  const r = v[i], banco = String(r[COL_BANCO - 1] || '').trim();
  if (!banco || nomeGenerico_(banco, r[7]) || r[3] !== 'Despesa') return 0;
  const sempre = !!campos.sempre;
  const meu = campos.descricao !== undefined ? campos.descricao : r[2];
  const local = campos.loja !== undefined ? campos.loja : r[COL_LOJA - 1];
  const cat = campos.categoria !== undefined ? campos.categoria : r[5];
  salvarNome_(banco, meu, local, cat, sempre);
  const k = chaveNome_(banco);
  let n = 0;
  v.forEach((x, j) => {
    if (j === i || x[3] !== 'Despesa' || chaveNome_(x[COL_BANCO - 1]) !== k) return;
    const obs = String(x[14] || '');
    if (obs.indexOf('[REVISAR') !== 0 || /^\[REVISAR: possível duplicado/.test(obs)) return;
    const lin = j + 2;
    if (local && !String(x[COL_LOJA - 1] || '').trim()) sh.getRange(lin, COL_LOJA).setValue(local);
    if (!sempre) return;
    sh.getRange(lin, 3).setValue(meu || x[2]);
    if (cat) sh.getRange(lin, 6).setValue(cat);
    sh.getRange(lin, 15).setValue(obs.replace(/^\[REVISAR[^\]]*\]\s*/, ''));
    n++;
  });
  return n;
}

/** Quantos lançamentos têm descrição parecida com a deste (para o "aplicar a todos"). */
function contarParecidos(id) {
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  const v = sh.getRange(2, 1, ult - 1, 3).getValues();
  const alvo = v.find(r => String(r[0]) === String(id));
  if (!alvo) return 0;
  const chave = chaveDesc_(alvo[2]);
  return chave ? v.filter(r => String(r[0]) !== String(id) && chaveDesc_(r[2]) === chave).length : 0;
}

/* ---------------- Devolvi / foi estornada ---------------- */

/** Linhas da mesma compra (o grupo das parcelas, ou só a linha). Devolve [{linha, r}] em ordem de parcela. */
function linhasDaCompra_(sh, id) {
  const ult = ultimaLinha_(sh, 1);
  const v = lerLanc_(sh, ult, COL_BANCO, true);   // cru: o índice é a linha da planilha
  const i = v.findIndex(r => String(r[0]) === String(id));
  if (i < 0) throw new Error('Lançamento não encontrado: ' + id);
  const alvo = v[i];
  const grupo = String(alvo[11] || '');
  return v.map((r, k) => ({ linha: k + 2, r: r }))
    .filter(o => grupo ? String(o.r[11]) === grupo && o.r[8] === alvo[8] : o.linha === i + 2)
    .sort((a, b) => Number(a.r[9]) - Number(b.r[9]));
}

/**
 * Compra devolvida ou estornada. modo 'total' ou 'parcial' (valor = quanto volta).
 * À vista: a parte devolvida passa a ter o dono "Estorno a receber" (sai dos seus gastos e fica em "Te devem"
 * até o dinheiro voltar). Parcelada: as parcelas que ainda não foram pagas somem (total) ou diminuem (parcial);
 * as já pagas ficam com o dono "Estorno a receber", porque o dinheiro volta como crédito ou Pix.
 */
function devolverCompra(id, modo, valor, dataStr) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = aba_(ABA.LANC);
    const itens = linhasDaCompra_(sh, id);
    if (!itens.length || itens[0].r[3] !== 'Despesa') throw new Error('Só dá para devolver um gasto.');
    const quando = dataStr ? parseData_(dataStr) : new Date();
    const nota = 'Devolvida em ' + fmt_(quando, 'dd/MM') + (modo === 'parcial' ? ' (parcial)' : '') + '. ';
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const total = itens.reduce((s2, o) => s2 + (Number(o.r[4]) || 0), 0);
    let volta = modo === 'parcial' ? Math.round(Number(valor) * 100) / 100 : Math.round(total * 100) / 100;
    if (!(volta > 0)) throw new Error('Informe quanto voltou.');
    if (volta > total + 0.004) throw new Error('O valor devolvido é maior que a compra.');
    const marcarEstorno = o => {
      sh.getRange(o.linha, 9).setValue(DONO_ESTORNO);
      sh.getRange(o.linha, 15).setValue(nota + String(o.r[14] || '').replace(/^\[REVISAR[^\]]*\]\s*/, ''));
    };
    const apagar = [];
    const novas = [];
    if (itens.length === 1) {
      const o = itens[0], val = Number(o.r[4]) || 0;
      if (volta >= val - 0.004) marcarEstorno(o);
      else {
        sh.getRange(o.linha, 5).setValue(Math.round((val - volta) * 100) / 100);
        const r = o.r.slice(0, COL_LANC);
        r[0] = String(o.r[0]) + '-E' + fmt_(new Date(), 'HHmmss'); r[4] = volta; r[8] = DONO_ESTORNO; r[14] = nota + 'Parte devolvida de ' + o.r[2];
        novas.push(r);
      }
    } else {
      const futuras = itens.filter(o => o.r[17] instanceof Date && o.r[17] > hoje);
      const pagas = itens.filter(o => futuras.indexOf(o) < 0);
      const somaFut = futuras.reduce((s2, o) => s2 + (Number(o.r[4]) || 0), 0);
      if (modo !== 'parcial') {
        futuras.forEach(o => apagar.push(o.linha));
        pagas.forEach(marcarEstorno);
      } else {
        if (volta > somaFut + 0.004) throw new Error('Esse valor é maior que as parcelas que faltam (' + somaFut.toFixed(2).replace('.', ',') + '). Use "Devolvi tudo".');
        // tira o valor devolvido das parcelas que faltam, por igual
        const partes = dividirParcelas(volta, futuras.length);
        futuras.forEach((o, k) => {
          const nv = Math.round(((Number(o.r[4]) || 0) - partes[k]) * 100) / 100;
          if (nv <= 0.004) apagar.push(o.linha);
          else { sh.getRange(o.linha, 5).setValue(nv); sh.getRange(o.linha, 15).setValue(nota + String(o.r[14] || '')); }
        });
      }
    }
    apagar.sort((a, b) => b - a).forEach(l => sh.deleteRow(l));
    if (novas.length) gravarLinhas_(novas);
    return { ok: true, volta: volta, apagadas: apagar.length };
  } finally { lock.releaseLock(); }
}

/* ---------------- Dividir uma compra já lançada ---------------- */

/**
 * Divide uma compra (todas as parcelas) com outra pessoa: a parte dela (total) é tirada das suas linhas
 * e vira linhas com ela como dona, na mesma parcela e no mesmo grupo. A fatura continua com o total certo.
 */
function dividirLancamento(id, pessoa, parteTotal) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (!pessoa || pessoa === DONO_PADRAO) throw new Error('Escolha com quem dividir.');
    const sh = aba_(ABA.LANC);
    const itens = linhasDaCompra_(sh, id);
    if (!itens.length || itens[0].r[3] !== 'Despesa') throw new Error('Só dá para dividir um gasto.');
    if (itens[0].r[8] !== DONO_PADRAO) throw new Error('Essa compra já não é sua.');
    const ids = new Set(sh.getRange(2, 1, ultimaLinha_(sh, 1) - 1, 1).getValues().map(r => String(r[0])));
    if (itens.some(o => ids.has(String(o.r[0]) + '-D'))) throw new Error('Essa compra já foi dividida.');
    const total = itens.reduce((s2, o) => s2 + (Number(o.r[4]) || 0), 0);
    const parte = Math.round((Number(parteTotal) || total / 2) * 100) / 100;
    if (!(parte > 0) || parte >= total) throw new Error('A parte dela precisa ser maior que zero e menor que o total.');
    const fr = parte / total;
    const partes = itens.map(o => Math.round((Number(o.r[4]) || 0) * fr * 100) / 100);
    partes[0] = Math.round((partes[0] + parte - partes.reduce((a, b) => a + b, 0)) * 100) / 100;   // centavos na 1ª
    let grupo = String(itens[0].r[11] || '');
    if (!grupo) { grupo = novoId_('G'); sh.getRange(itens[0].linha, 12).setValue(grupo); }
    const novas = itens.map((o, k) => {
      const val = Number(o.r[4]) || 0;
      const nota = 'Dividido com ' + pessoa + ' (total ' + val.toFixed(2).replace('.', ',') + ')';
      sh.getRange(o.linha, 5).setValue(Math.round((val - partes[k]) * 100) / 100);
      sh.getRange(o.linha, 15).setValue((o.r[14] ? String(o.r[14]) + '. ' : '') + nota);
      const r = o.r.slice(0, COL_LANC);
      r[0] = String(o.r[0]) + '-D'; r[4] = partes[k]; r[8] = pessoa; r[11] = grupo; r[14] = nota;
      return { r: r, loja: o.r[COL_LOJA - 1] || '' };
    });
    const ini = gravarLinhas_(novas.map(x => x.r));
    if (novas.some(x => x.loja)) sh.getRange(ini, COL_LOJA, novas.length, 1).setValues(novas.map(x => [x.loja]));
    return { ok: true, parte: parte, linhas: novas.length };
  } finally { lock.releaseLock(); }
}

/* ---------------- Orçamento: médias e valor livre (aba Orçamento) ---------------- */

// Grupos da regra 50/40/10 (essenciais / não essenciais / investimentos). O resto é "Não essenciais".
// Essencial = o que não dá para cortar no mês. Carro (combustível, manutenção, estacionamento, pedágio), esportes,
// compras, presentes e streaming são não essenciais (pedido do Wallace em 21/12). Ele muda pelo menu > Ajustes,
// que grava na aba Config ("Categorias essenciais" e "Categorias de investimento").
// 2.17.0: essencial é o que está planejado. Categorias fixas essenciais abaixo; almoço, combustível, cuidado pessoal
// e pets entram pela RESERVA (aba Orçamento, tipo Média): só o que bate com a regra e cabe no valor reservado é
// essencial; o que passar ou fugir da regra vai para o valor livre (não essencial).
const GRUPO_ESSENCIAL = ['Moradia', 'Financiamento apartamento', 'Contas de casa', 'Mercado', 'Plano de saúde', 'Educação', 'Faturas'];
const GRUPO_INVEST = ['Investimento'];
const CFG_ESSENCIAIS = 'Categorias essenciais';
const CFG_INVEST = 'Categorias de investimento';
const ORC_CAB = ['Item', 'Tipo', 'Categorias (separe com ;)', 'Valor por mês', 'Meses com outro valor (ex.: 11=3000;12=3000)', 'Ativo', 'Observação',
  'Só conta se tiver (palavras com ;, vazio = a categoria toda)'];
// Divisão padrão: essenciais 50%, não essenciais 43,75% (assinaturas, esportes e valor livre), investimento 6,25%
// (é uma meta: na prática é o que sobrar, pode passar).
const DIVISAO_PADRAO = { essenciais: 0.5, naoEssenciais: 0.4375, investimentos: 0.0625 };
// Valor livre: categorias que contam na semana (rolês). O resto não planejado vai para "Itens gerais".
const CATS_SEMANA_PADRAO = ['Lazer e rolês', 'Alimentação fora'];
// Presentes e Compras vão sempre para "Itens gerais" (não entram nas semanas), em qualquer forma de pagamento.
const CATS_SEMPRE_GERAIS = ['Presentes', 'Compras'];
// Nunca entram no valor livre
const CATS_FORA_LIVRE = ['Investimento', 'Pagamento de fatura', 'Faturas', 'Assinaturas', 'Financiamento apartamento', 'Entre minhas contas', 'Repasse de terceiros'];
// Pagamento de fatura: as compras já estão lançadas uma por uma, então não conta como gasto.
const CAT_FATURA = 'Pagamento de fatura';   // pagar a fatura não é gasto novo (as compras já estão lançadas)
const CAT_FATURA_SEM_DETALHE = 'Faturas';    // fatura antiga sem as compras: conta como gasto, fora do valor livre
const CAT_COMPRAS = 'Compras';
const COL_LOJA = 21;                         // coluna U: onde comprou (para Compras)
// Coluna T de Lançamentos: "Semana", "Itens gerais" ou "Fora do livre" (vazio = automático)
const COL_LIVRE = 20;

function garantirAbaOrcamento_() {
  const ss = ss_();
  let sh = ss.getSheetByName(ABA.ORC);
  if (!sh) {
    sh = ss.insertSheet(ABA.ORC);
    sh.getRange(1, 1, 1, ORC_CAB.length).setValues([ORC_CAB]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('B2:B100').setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInList(['Média', 'Valor livre'], true).setAllowInvalid(true).build());
    sh.getRange('F2:F100').setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInList(['Sim', 'Não'], true).setAllowInvalid(true).build());
    sh.setColumnWidth(3, 320); sh.setColumnWidth(5, 260); sh.setColumnWidth(7, 360);
  }
  return sh;
}

/** Último dia útil (seg a sex) do mês m0 (0..11). Feriados não entram na conta. */
function ultimoDiaUtil_(ano, m0) {
  const d = new Date(ano, m0 + 1, 0, 12);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
  return d;
}

/**
 * Ciclo "salário a salário" do mês (mes = 1..12): começa no dia do salário do mês anterior
 * (último dia útil) e vai até a véspera do próximo salário. Semanas de segunda a domingo.
 */
function cicloDoMes_(ano, mes, lanc) {
  // Usa a data real do salário quando ele já está lançado (do dia 20 ao fim do mês)
  const salario = m0 => {
    const a = new Date(ano, m0, 20), b = new Date(ano, m0 + 1, 1);
    const d = (lanc || []).filter(r => r[3] === 'Receita' && r[5] === 'Salário' && r[1] instanceof Date && r[1] >= a && r[1] < b)
      .map(r => r[1]).sort((x, y) => x - y)[0];
    return d ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12) : ultimoDiaUtil_(ano, m0);
  };
  const ini = salario(mes - 2);
  const prox = salario(mes - 1);
  const fim = new Date(prox.getFullYear(), prox.getMonth(), prox.getDate() - 1, 12);
  const dias = Math.round((fim - ini) / 864e5) + 1;
  const semanas = [];
  let a = new Date(ini);
  while (a <= fim) {
    const b = new Date(a);
    while (b.getDay() !== 0 && b < fim) b.setDate(b.getDate() + 1);   // até domingo
    semanas.push({ ini: new Date(a), fim: new Date(b), dias: Math.round((b - a) / 864e5) + 1 });
    a = new Date(b.getFullYear(), b.getMonth(), b.getDate() + 1, 12);
  }
  return { ini: ini, fim: fim, dias: dias, semanas: semanas };
}

function lerOrcamento_(mes) {
  const sh = ss_().getSheetByName(ABA.ORC);
  if (!sh || sh.getLastRow() < 2) return [];
  const nc = Math.min(8, sh.getMaxColumns());
  return sh.getRange(2, 1, sh.getLastRow() - 1, nc).getValues().map(r => r.length < 8 ? r.concat(Array(8 - r.length).fill('')) : r)
    .filter(r => r[0] !== '' && String(r[5]) !== 'Não')
    .map(r => {
      let valor = Number(r[3]) || 0;
      String(r[4] || '').split(';').forEach(p => {
        const [m, v] = p.split('=').map(x => String(x).trim());
        if (Number(m) === mes && v !== undefined && v !== '') valor = Number(String(v).replace(',', '.')) || valor;
      });
      return { item: r[0], tipo: r[1] === 'Valor livre' ? 'livre' : r[1] === 'Média' || r[1] === '' ? 'media' : 'outro', valor: valor, obs: r[6],
        categorias: String(r[2] || '').split(';').map(x => x.trim()).filter(Boolean),
        palavras: String(r[7] || '').split(';').map(x => x.trim()).filter(Boolean) };
    });
}

/* ---------------- Reservas (médias) ---------------- */

/** Categorias que têm reserva (aba Orçamento, tipo Média). */
function catsDasReservas_() {
  try { return [].concat(...lerOrcamento_(new Date().getMonth() + 1).filter(it => it.tipo === 'media').map(it => it.categorias)); }
  catch (e) { return []; }
}
function textoLanc_(r) {
  return ' ' + normalizar_([r[2], r[COL_LOJA - 1], r[COL_DET - 1], r[14]].map(x => x instanceof Date ? '' : String(x || '')).join(' ')) + ' ';
}
function dataRef_(r) { const d = dataCompetencia_(r); return (d instanceof Date ? d.getTime() : 0) + (r[1] instanceof Date ? r[1].getTime() / 1e6 : 0); }
/**
 * Reserva = valor separado para um gasto planejado (Primo Pobre). Para cada média da aba Orçamento:
 *  - entra na reserva o lançamento da categoria que bate com a regra (palavras da coluna H; vazio = a categoria toda)
 *    ou que foi marcado "Fora do livre (já planejado)";
 *  - conta até o valor reservado, pela ordem das datas; o que passar é "excedente" e vai para o valor livre;
 *  - o que não bate com a regra (ex.: lente em Cuidado pessoal, brinquedo em Pets) vai direto para o valor livre.
 * linhas = seus gastos do ciclo (colunas A..V). Devolve {medias: [...], porId: {id: {dentro, fora, item, foraDaRegra}}}.
 */
function reservasDoCiclo_(itensOrc, linhas) {
  const r2 = x => Math.round(x * 100) / 100;
  const porId = {};
  const medias = (itensOrc || []).filter(it => it.tipo === 'media').map(it => {
    const regra = (it.palavras || []).map(p => normalizar_(p)).filter(Boolean);
    const daCat = linhas.filter(r => it.categorias.indexOf(r[5]) >= 0 && !porId[String(r[0])]).sort((a, b) => dataRef_(a) - dataRef_(b));
    const dentro = [], fora = [];
    daCat.forEach(r => {
      const marca = String(r[COL_LIVRE - 1] || '');
      const casa = marca === 'Fora do livre' ? true : (marca === 'Semana' || marca === 'Itens gerais') ? false
        : !regra.length || regra.some(p => textoLanc_(r).indexOf(' ' + p) >= 0);
      (casa ? dentro : fora).push(r);
    });
    let acum = 0, excedente = 0, ultimo = null;
    dentro.forEach(r => {
      const v = Number(r[4]) || 0;
      const cabe = Math.max(0, Math.min(v, it.valor - acum));
      acum += v;
      porId[String(r[0])] = { dentro: r2(cabe), fora: r2(v - cabe), item: it.item, foraDaRegra: false };
      if (v - cabe > 0.004) { excedente += v - cabe; ultimo = r; }
    });
    fora.forEach(r => { porId[String(r[0])] = { dentro: 0, fora: Number(r[4]) || 0, item: it.item, foraDaRegra: true }; });
    return { it: it, dentro: dentro, fora: fora, gasto: r2(acum), excedente: r2(excedente), ultimo: ultimo };
  });
  return { medias: medias, porId: porId };
}

/* ---------------- Configurações (aba Config: chave e valor) ---------------- */

function lerConfig_() {
  const sh = ss_().getSheetByName('Config');
  const out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => { if (r[0] !== '') out[String(r[0]).trim()] = r[1]; });
  return out;
}

/* ---------------- Seus gastos do mês (pela data da compra, de salário a salário) ---------------- */

/**
 * Mês de um gasto (2.18.0): tudo o que é no crédito (à vista ou parcela) pertence à fatura em que está, e a fatura
 * paga no dia 5 de um mês é o gasto do mês anterior (ex.: fatura paga em 05/12 = gastos de novembro). Débito, Pix e
 * boleto contam pela data. Devolve uma data dentro do ciclo de salário certo.
 */
function dataCompetencia_(r) {
  if (r[7] === 'Crédito' && Number(r[15]) > 0 && r[17] instanceof Date) {
    const p = r[17];
    return new Date(p.getFullYear(), p.getMonth() - 1, Math.min(p.getDate(), 28), 12);
  }
  return r[1] instanceof Date ? r[1] : r[17];
}
// Pagar a fatura não conta (as compras já estão aqui). Fatura antiga sem detalhe conta no mês anterior ao pagamento.
function gastosDoCiclo_(v, ciclo) {
  const iniDia = new Date(ciclo.ini.getFullYear(), ciclo.ini.getMonth(), ciclo.ini.getDate());
  const fimDia = new Date(ciclo.fim.getFullYear(), ciclo.fim.getMonth(), ciclo.fim.getDate(), 23, 59);
  const noCiclo = d => d instanceof Date && d >= iniDia && d <= fimDia;
  return v.filter(r => {
    if (!r[0] || r[3] !== 'Despesa' || r[8] !== DONO_PADRAO || r[5] === CAT_FATURA) return false;
    if (r[5] === CAT_FATURA_SEM_DETALHE) {
      const d = r[17] instanceof Date ? r[17] : r[1];
      return d instanceof Date && noCiclo(new Date(d.getFullYear(), d.getMonth() - 1, Math.min(d.getDate(), 28), 12));
    }
    return noCiclo(dataCompetencia_(r));
  });
}
function resumoGastos_(lanc, base, itensOrc, totais) {
  const out = { total: 0, porCategoria: {}, grupos: { essenciais: 0, naoEssenciais: 0, investimentos: 0 }, itens: [], base: base };
  const res = reservasDoCiclo_(itensOrc || [], lanc);
  lanc.forEach(r => {
    const val = Number(r[4]) || 0, cat = r[5] || 'Sem categoria';
    out.total += val;
    out.porCategoria[cat] = (out.porCategoria[cat] || 0) + val;
    const credito = r[7] === 'Crédito' && r[17] instanceof Date && Number(r[15]) > 0;
    const base_ = { id: r[0], data: fmt_(r[1] instanceof Date ? r[1] : r[17], 'dd/MM'), desc: r[2], valor: val, categoria: r[5], conta: r[6],
      loja: r[COL_LOJA - 1] || '', parcela: Number(r[10]) > 1 ? r[9] + '/' + r[10] : '',
      compra: r[1] instanceof Date ? fmt_(r[1], 'dd/MM/yy') : '', fatura: credito ? fmt_(r[17], 'dd/MM') : '', cheio: val,
      total: Number(r[10]) > 1 && r[11] && totais ? Math.round((totais[r[11] + '|' + r[8]] || 0) * 100) / 100 : 0 };
    const p = res.porId[String(r[0])];
    if (p) {
      // reserva: o que cabe no valor reservado é essencial; o excedente e o que fugiu da regra não
      out.grupos.essenciais += p.dentro; out.grupos.naoEssenciais += p.fora;
      const partes = { naReserva: p.dentro, noLivre: p.fora, reserva: p.item };
      if (p.dentro > 0) out.itens.push(Object.assign({}, base_, partes, { valor: p.dentro, grupo: 'essenciais' }));
      if (p.fora > 0) out.itens.push(Object.assign({}, base_, partes, { valor: p.fora, grupo: 'naoEssenciais',
        nota: p.foraDaRegra ? 'fora da reserva de ' + p.item : 'passou da reserva de ' + p.item }));
      return;
    }
    const g = grupoDaCategoria_(r[5]);
    out.grupos[g] += val;
    out.itens.push(Object.assign(base_, { grupo: g }));
  });
  Object.keys(out.grupos).forEach(k => { out.grupos[k] = Math.round(out.grupos[k] * 100) / 100; });
  out.total = Math.round(out.total * 100) / 100;
  return out;
}
function getGastosMes(ano, mes) {
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  const v = ult >= 2 ? lerLanc_(sh, ult, COL_BANCO) : [];
  const ciclo = cicloDoMes_(ano, mes, v);
  const cfg = lerConfig_();
  const base = Number(cfg['Salário líquido']) || 0;
  const out = resumoGastos_(gastosDoCiclo_(v, ciclo), base, lerOrcamento_(mes), totaisDasCompras_(v));
  out.ciclo = { ini: fmt_(ciclo.ini, 'dd/MM'), fim: fmt_(ciclo.fim, 'dd/MM') };
  out.itens.sort((a, b) => b.valor - a.valor);
  return out;
}

const CAT_AJUDA_MAE = 'Ajuda à mãe';
/** O que você tirou do seu bolso para cobrir as contas de quem manda um valor fixo (ex.: mãe). */
function ajudaRepasse_(r) {
  return Math.round(Object.values(r.repasse || {}).reduce((s, x) => s + Math.max(0, x.pago - x.recebido), 0) * 100) / 100;
}
/** Fechamento do ano: caixa (entrou x saiu das contas) e seus gastos, mês a mês. */
function getAno(ano) {
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  const v = ult >= 2 ? lerLanc_(sh, ult, COL_BANCO) : [];
  const cfg = lerConfig_();
  const base = Number(cfg['Salário líquido']) || 0;
  const hoje = new Date();
  const meses = [], porCategoria = {}, grupos = { essenciais: 0, naoEssenciais: 0, investimentos: 0 };
  for (let m = 1; m <= 12; m++) {
    if (ano > hoje.getFullYear() || (ano === hoje.getFullYear() && m > hoje.getMonth() + 1)) break;
    const r = getResumo(ano, m);
    const ajuda = ajudaRepasse_(r);
    const g = resumoGastos_(gastosDoCiclo_(v, cicloDoMes_(ano, m, v)), base, lerOrcamento_(m));
    Object.keys(g.porCategoria).forEach(k => { porCategoria[k] = (porCategoria[k] || 0) + g.porCategoria[k]; });
    if (ajuda > 0) porCategoria[CAT_AJUDA_MAE] = (porCategoria[CAT_AJUDA_MAE] || 0) + ajuda;
    Object.keys(g.grupos).forEach(k => { grupos[k] += g.grupos[k]; });
    // saldo do mês: todo o dinheiro que entrou e saiu das suas contas, inclusive o de outras pessoas
    meses.push({ mes: m, entrou: Math.round((r.receitas + r.reembolsos) * 100) / 100, saiu: r.saiu,
      gastos: g.total, ajuda: ajuda });
  }
  const soma = k => Math.round(meses.reduce((s, x) => s + x[k], 0) * 100) / 100;
  let guardado = null;
  if (typeof getPatrimonio === 'function') {
    const a = getPatrimonio(ano - 1, 12), b = getPatrimonio(ano, Math.min(12, meses.length || 1));
    guardado = { inicio: a ? a.totalMeu : 0, fim: b ? b.totalMeu : 0 };
  }
  return { ano: ano, meses: meses, entrou: soma('entrou'), saiu: soma('saiu'), gastos: soma('gastos'),
    porCategoria: porCategoria, grupos: grupos, base: base * meses.length, guardado: guardado };
}

/** Orçamento do mês (ciclo de salário a salário): médias, valor livre por semana e divisão 50/40/10. */
function getOrcamento(ano, mes) {
  const itens = lerOrcamento_(mes);
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  const v = ult >= 2 ? lerLanc_(sh, ult, COL_BANCO) : [];
  const ciclo = cicloDoMes_(ano, mes, v);
  const iniDia = new Date(ciclo.ini.getFullYear(), ciclo.ini.getMonth(), ciclo.ini.getDate());
  const fimDia = new Date(ciclo.fim.getFullYear(), ciclo.fim.getMonth(), ciclo.fim.getDate(), 23, 59);
  const noCiclo = d => d instanceof Date && d >= iniDia && d <= fimDia;
  // Crédito conta no mês da fatura (paga no mês seguinte); débito, Pix e boleto pela data. Ver dataCompetencia_.
  const parcelada = r => Number(r[10]) > 1;
  const doCiclo = v.filter(r => r[0] && r[3] === 'Despesa' && r[8] === DONO_PADRAO && noCiclo(dataCompetencia_(r)));
  const totais = totaisDasCompras_(v);
  const r2 = x => Math.round(x * 100) / 100;
  // Dados de cada gasto para a tela: valor cheio da compra, parcela, data da compra e fatura em que foi paga
  const info = r => {
    const credito = r[7] === 'Crédito' && r[17] instanceof Date && Number(r[15]) > 0;
    return { id: r[0], data: fmt_(r[1] instanceof Date ? r[1] : r[17], 'dd/MM'), compra: r[1] instanceof Date ? fmt_(r[1], 'dd/MM/yy') : '',
      fatura: credito ? fmt_(r[17], 'dd/MM') : '', desc: r[2], valor: Number(r[4]) || 0, categoria: r[5], conta: r[6],
      parcela: parcelada(r) ? r[9] + '/' + r[10] : '', total: parcelada(r) && r[11] ? r2(totais[r[11] + '|' + r[8]] || 0) : 0 };
  };
  const out = { ciclo: { ini: fmt_(ciclo.ini, 'dd/MM'), fim: fmt_(ciclo.fim, 'dd/MM') }, medias: [], livre: null };

  // Reservas: o que bate com a regra conta até o valor reservado; o resto vai para o valor livre
  const res = reservasDoCiclo_(itens, doCiclo);
  const linhaM = r => {
    const p = res.porId[String(r[0])] || {};
    return Object.assign(info(r), p.foraDaRegra || !p.item ? {} : { naReserva: p.dentro || 0, noLivre: p.fora || 0 });
  };
  res.medias.forEach(m => {
    out.medias.push({ item: m.it.item, categoria: m.it.categorias[0] || '', categorias: m.it.categorias, valor: m.it.valor,
      gasto: m.gasto, excedente: m.excedente, vezes: m.dentro.length, regra: m.it.palavras || [],
      itens: m.dentro.map(linhaM).sort((a, b) => b.valor - a.valor), fora: m.fora.map(linhaM).sort((a, b) => b.valor - a.valor),
      foraTotal: Math.round(m.fora.reduce((s, r) => s + (Number(r[4]) || 0), 0) * 100) / 100 });
  });

  const it = itens.find(x => x.tipo === 'livre');
  if (!it) return out;
  // Valor livre = tudo o que não foi planejado: fora contas fixas/assinaturas, médias, investimentos e faturas.
  const idsFixas = idsContasFixas_();
  // Assinatura anual (ex.: Amazon Prime) é praticamente uma compra: entra no valor livre do mês da renovação
  let anuais = [];
  try { anuais = lerFixas_().filter(f => f.anual && f.tipo === 'Assinatura').map(f => f.nome); } catch (e) { anuais = []; }
  const ehAnual = r => r[5] === 'Assinaturas' && anuais.some(n => nomeBate_(n, String(r[2]) + ' ' + String(r[14] || '')));
  const catSemana = (it.categorias.length ? it.categorias : CATS_SEMANA_PADRAO).filter(c => CATS_SEMPRE_GERAIS.indexOf(c) < 0);
  const lado = r => {
    const marca = String(r[COL_LIVRE - 1] || '');
    if (marca === 'Fora do livre') return null;
    if (marca === 'Semana' || marca === 'Itens gerais') return marca;
    if (ehAnual(r)) return 'Itens gerais';
    if (idsFixas.has(String(r[0])) || r[12] === 'Script contas fixas') return null;
    const p = res.porId[String(r[0])];
    if (p && !p.foraDaRegra) return null;              // dentro da reserva (o excedente entra abaixo, à parte)
    if (CATS_FORA_LIVRE.indexOf(r[5]) >= 0) return null;
    if (!p && grupoDaCategoria_(r[5]) === 'essenciais') return null;   // essencial planejado (moradia, mercado...)
    if (parcelada(r) || CATS_SEMPRE_GERAIS.indexOf(r[5]) >= 0) return 'Itens gerais';
    return catSemana.indexOf(r[5]) >= 0 ? 'Semana' : 'Itens gerais';
  };
  // Semana de um gasto: pela data da compra; compra no crédito feita antes do ciclo (ex.: 28/11 na fatura de dezembro)
  // fica na primeira semana, e depois do ciclo, na última.
  const diaSem = r => { const d = r[1] instanceof Date ? r[1] : dataCompetencia_(r); return d < iniDia ? iniDia : d > fimDia ? new Date(fimDia) : d; };
  const sem = [], ger = [];
  doCiclo.forEach(r => { const l = lado(r); if (l === 'Semana') sem.push(r); else if (l === 'Itens gerais') ger.push(r); });
  // Excedente das reservas (ex.: combustível passou de 400): a diferença entra nos Itens gerais
  res.medias.forEach(m => {
    if (!(m.excedente > 0.004) || !m.ultimo) return;
    const x = m.ultimo.slice();
    x[4] = m.excedente; x[2] = 'Excedente: ' + m.it.item + ' (passou do reservado)'; x[10] = 1; x[11] = '';
    ger.push(x);
  });
  // O que o repasse da mãe não cobriu (você pagou do seu bolso) também sai do valor livre
  try {
    const ajuda = ajudaRepasse_(getResumo(ano, mes));
    if (ajuda > 0.004) {
      const x = Array(COL_DET).fill('');
      x[0] = 'AJUDA-MAE'; x[1] = new Date(fimDia); x[2] = 'Ajuda à mãe (o repasse não cobriu as contas dela)'; x[3] = 'Despesa';
      x[4] = ajuda; x[5] = CAT_AJUDA_MAE; x[10] = 1;
      ger.push(x);
    }
  } catch (e) { /* sem repasse */ }
  const soma = a => Math.round(a.reduce((s, r) => s + (Number(r[4]) || 0), 0) * 100) / 100;
  const totGer = soma(ger), totSem = soma(sem);
  const paraSemanas = Math.max(0, it.valor - totGer);   // o que sobra depois dos itens gerais vai para as semanas
  const hoje = new Date();
  const semanas = ciclo.semanas.map((s, i) => {
    const a = new Date(s.ini.getFullYear(), s.ini.getMonth(), s.ini.getDate());
    const b = new Date(s.fim.getFullYear(), s.fim.getMonth(), s.fim.getDate(), 23, 59);
    return {
      n: i + 1, de: fmt_(s.ini, 'dd/MM'), ate: fmt_(s.fim, 'dd/MM'),
      cota: Math.round(paraSemanas * s.dias / ciclo.dias * 100) / 100,
      gasto: soma(sem.filter(r => { const d = diaSem(r); return d >= a && d <= b; })), atual: hoje >= a && hoje <= b, passou: hoje > b,
    };
  });
  out.livre = {
    item: it.item, valor: it.valor, gasto: Math.round((totSem + totGer) * 100) / 100, categorias: catSemana,
    semanas: semanas, gerais: totGer, roles: totSem,
    itens: sem.map(r => {
      const d = diaSem(r);
      const n = ciclo.semanas.findIndex(w => d >= new Date(w.ini.getFullYear(), w.ini.getMonth(), w.ini.getDate()) &&
        d <= new Date(w.fim.getFullYear(), w.fim.getMonth(), w.fim.getDate(), 23, 59)) + 1;
      return Object.assign(info(r), { sem: n });
    }).sort((a, b) => b.valor - a.valor),
    itensGerais: ger.map(r => Object.assign(info(r), r[0] === 'AJUDA-MAE' ? { id: '', data: '', ajuda: true } : {})).sort((a, b) => b.valor - a.valor),
  };
  return out;
}

/** IDs dos lançamentos ligados a contas fixas e assinaturas (coluna G do Status mensal). */
function idsContasFixas_() {
  const st = aba_(ABA.STATUS);
  const ult = ultimaLinha_(st, 1);
  return new Set(ult >= 2 ? st.getRange(2, 7, ult - 1, 1).getValues().map(r => String(r[0])).filter(Boolean) : []);
}

/** Divisão 50/40/10 dos seus gastos do mês (pelo mês de pagamento, igual ao resumo). */
let GRUPOS_CACHE_ = null;
function gruposCfg_() {
  if (GRUPOS_CACHE_) return GRUPOS_CACHE_;
  const cfg = lerConfig_();
  const lista = (k, padrao) => cfg[k] !== undefined && String(cfg[k]).trim() !== ''
    ? String(cfg[k]).split(';').map(x => x.trim()).filter(Boolean) : padrao;
  GRUPOS_CACHE_ = { essenciais: lista(CFG_ESSENCIAIS, GRUPO_ESSENCIAL), invest: lista(CFG_INVEST, GRUPO_INVEST) };
  return GRUPOS_CACHE_;
}
function grupoDaCategoria_(c) {
  const g = gruposCfg_();
  return g.invest.indexOf(c) >= 0 ? 'investimentos' : g.essenciais.indexOf(c) >= 0 ? 'essenciais' : 'naoEssenciais';
}
/** Tela Ajustes: grava o grupo de cada categoria. mapa = {categoria: 'essenciais'|'naoEssenciais'|'investimentos'} */
function salvarGrupos(mapa) {
  const ess = [], inv = [];
  Object.keys(mapa || {}).forEach(c => { if (mapa[c] === 'essenciais') ess.push(c); else if (mapa[c] === 'investimentos') inv.push(c); });
  gravarConfig_(CFG_ESSENCIAIS, ess.join('; '), 'Categorias que contam como essenciais no 50/40/10. Mude pelo app: menu > Ajustes.');
  gravarConfig_(CFG_INVEST, inv.join('; '), 'Categorias que contam como investimento no 50/40/10. Mude pelo app: menu > Ajustes.');
  GRUPOS_CACHE_ = null;
  return { ok: true };
}
/** Grava (ou cria) uma chave da aba Config. */
function gravarConfig_(chave, valor, obs) {
  let sh = ss_().getSheetByName('Config');
  if (!sh) { sh = ss_().insertSheet('Config'); sh.getRange(1, 1, 1, 3).setValues([['Chave', 'Valor', 'Observação']]).setFontWeight('bold'); }
  const n = Math.max(sh.getLastRow(), 1);
  const ks = sh.getRange(1, 1, n, 1).getValues().map(r => String(r[0]).trim());
  const i = ks.indexOf(chave);
  if (i >= 0) sh.getRange(i + 1, 2).setValue(valor);
  else sh.getRange(n + 1, 1, 1, 3).setValues([[chave, valor, obs || '']]);
}

/** Assinaturas ativas (mensais e anuais), para a tela. */
function getAssinaturas() {
  const todas = lerFixas_().filter(f => f.tipo === 'Assinatura').map(f => ({
    linha: f.linha, nome: String(f.nome), valor: f.valor, anual: f.anual, mesRenov: f.mesRenov, pagaCom: String(f.pagaCom || ''), dia: f.dia,
    ativa: f.ativa, dono: String(f.dono || DONO_PADRAO),
  }));
  const itens = todas.filter(i => i.ativa);
  const porMes = itens.reduce((s, i) => s + (Number(i.valor) || 0) / (i.anual ? 12 : 1), 0);
  return { itens: itens, todas: todas, porMes: Math.round(porMes * 100) / 100 };
}
/** Tela Assinaturas: liga ou desliga (coluna Ativa de Contas fixas) e arruma as contas do mês. */
function setAssinaturaAtiva(linha, ativa) {
  const sh = aba_(ABA.FIXAS);
  const nome = sh.getRange(linha, 1).getValue();
  if (!nome) throw new Error('Assinatura não encontrada.');
  sh.getRange(linha, 7).setValue(ativa ? 'Sim' : 'Não');
  SpreadsheetApp.flush();
  // Desligou: tira do mês as cobranças que ainda estavam pendentes. Ligou: entra a partir do próximo mês
  // (se já foi cobrada neste mês, a fatura traz e a automação lança).
  if (!ativa) atualizarContasDoMes_();
  return { ok: true, nome: String(nome), ativa: !!ativa };
}

/**
 * Marca uma conta fixa como paga e cria o lançamento correspondente.
 * valor (opcional) substitui o valor previsto.
 */
function marcarPago(linha, valor, dataStr, partes) {
  const st = aba_(ABA.STATUS);
  // Boleto com outra conta dentro (ex.: condomínio + gás): valor = total do boleto.
  // Cada parte vira o próprio lançamento e o resto fica para esta conta.
  if (partes && partes.length && valor !== undefined && valor !== null && valor !== '') {
    let resto = Number(valor);
    partes.forEach(p => {
      const v = Number(p.valor) || 0;
      if (v > 0) { marcarPago(p.linha, v, dataStr); resto -= v; }
    });
    resto = Math.round(resto * 100) / 100;
    if (!(resto > 0)) throw new Error('O total do boleto precisa ser maior que as partes.');
    valor = resto;
  }
  const r = st.getRange(linha, 1, 1, 7).getValues()[0];
  if (['Pago', 'Recebido', 'No cartão'].indexOf(r[4]) >= 0) return { ok: true, jaPago: true };
  const fixas = aba_(ABA.FIXAS);
  const cad = fixas.getRange(2, 1, Math.max(fixas.getLastRow() - 1, 1), 6).getValues()
    .find(x => x[0] === r[1]) || [];
  const v = valor !== undefined && valor !== null && valor !== '' ? Number(valor) : Number(r[2]);
  if (!v) throw new Error('Informe o valor pago.');
  const data = dataStr ? parseData_(dataStr) : new Date();
  const conta = cad[4] || '';
  const tipoConta = tipoDaConta_(conta);
  const fx = lerFixas_().find(x => x.nome === r[1]);
  if (fx && fx.modo === 'Entrada') {
    const dono = fx.dono || DONO_PADRAO;
    const rec = addLancamento({
      data: fmt_(data), descricao: r[1], tipo: dono === DONO_PADRAO ? 'Receita' : 'Reembolso de terceiro', valor: v,
      categoria: fx.categoria || '', conta: conta || 'Itaú conta', forma: 'Pix',
      dono: dono, parcelas: 1, origem: 'Script contas fixas',
    });
    st.getRange(linha, 3, 1, 5).setValues([[v, r[3], 'Recebido', data, rec.id]]);
    return { ok: true, id: rec.id };
  }
  const res = addLancamento({
    data: fmt_(data), descricao: r[1], tipo: 'Despesa', valor: v,
    categoria: cad[1] || '', conta: conta || 'Itaú conta',
    forma: tipoConta === 'Cartão de crédito' ? 'Crédito' : 'Boleto',
    dono: cad[5] || DONO_PADRAO, parcelas: 1, origem: 'Script contas fixas',
  });
  st.getRange(linha, 3, 1, 5).setValues([[v, r[3], 'Pago', data, res.id]]);
  return { ok: true, id: res.id };
}

/** Cartões de outras pessoas (tipo "Cartão de outra pessoa" em Contas e cartões): {conta: dona do cartão (coluna B)}. */
function cartoesDeOutros_() {
  const sh = aba_(ABA.CONTAS);
  const out = {};
  sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 3).getValues().forEach(r => {
    if (r[0] && r[2] === TIPO_CARTAO_OUTRO) out[String(r[0])] = String(r[1] || r[0]).trim();
  });
  return out;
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
    porMesFuturo: {}, ultimos: [], repasse: {}, itens: { entradas: [], gastos: [], saidas: [] },
    grupos: { essenciais: 0, naoEssenciais: 0, investimentos: 0 }, divisao: DIVISAO_PADRAO,
    receberMes: {}, pagamentosFatura: 0, futuroCartao: {}, voceDeve: {}, saiu: 0,
    pessoas: {},   // 2.19.0: compras que formam o "te deve" e o "você deve" de cada pessoa
  };
  // Detalhe por pessoa: compras agrupadas (parcelas juntas), quanto já venceu e quanto falta vir
  const pes = {};
  const anotar = (quem, lado, r, val, pag) => {
    const p = pes[quem] = pes[quem] || { teDeve: {}, voceDeve: {}, recebido: 0, recebidos: [] };
    const k = String(r[11] || r[0]) + '|' + r[6];
    const c = p[lado][k] = p[lado][k] || { id: String(r[0]), desc: String(r[2] || ''), compra: r[1] instanceof Date ? fmt_(r[1], 'dd/MM/yy') : '',
      conta: String(r[6] || ''), n: Number(r[10]) || 1, total: 0, falta: 0, vencidas: 0, parcela: 0 };
    c.total += val; c.parcela = val;
    if (pag > hoje) c.falta += val; else c.vencidas++;
  };
  const porFatura = {};   // "Saiu": as compras no cartão saem das contas de uma vez, na fatura
  if (ult < 2) return out;
  const v = lerLanc_(sh, ult, COL_BANCO);
  const deOutros = cartoesDeOutros_();
  // Quem paga em parcelas (ex.: amiga): mostra o esperado x recebido do mês
  const parcelados = new Set(v.filter(r => r[0] && r[3] === 'Despesa' && r[8] !== DONO_PADRAO && Number(r[10]) > 1).map(r => r[8]));
  const hoje = new Date();
  v.forEach(r => {
    const [id, dCompra, desc, tipo, valor, cat, conta, forma, dono] = r;
    const pag = r[17];
    if (!id || !(pag instanceof Date)) return;
    const val = Number(valor) || 0;
    const meu = dono === DONO_PADRAO;
    const repasse = DONOS_REPASSE.indexOf(dono) >= 0;
    // Compra sua no cartão de outra pessoa: você deve a ela. Se ela manda repasse (mãe), sai do repasse do mês.
    const dona = tipo === 'Despesa' && meu ? deOutros[String(conta)] : '';
    if (dona) {
      if (DONOS_REPASSE.indexOf(dona) >= 0) {
        if (pag.getFullYear() === ano && pag.getMonth() === mes - 1) {
          const x = out.repasse[dona] = out.repasse[dona] || { recebido: 0, bruto: 0, devolvido: 0, pago: 0, contas: [], abatido: 0, abatidos: [] };
          x.recebido += val; x.abatido = (x.abatido || 0) + val;
          (x.abatidos = x.abatidos || []).push({ id: id, data: fmt_(pag, 'dd/MM'), desc: desc, valor: val, parcela: Number(r[10]) > 1 ? r[9] + '/' + r[10] : '' });
        }
      } else out.voceDeve[dona] = (out.voceDeve[dona] || 0) + val;
      anotar(dona, 'voceDeve', r, val, pag);
    }
    if (!meu && !repasse && tipo === 'Despesa') anotar(dono, 'teDeve', r, val, pag);
    if (!meu && !repasse && tipo === 'Reembolso de terceiro') {
      const p = pes[dono] = pes[dono] || { teDeve: {}, voceDeve: {}, recebido: 0, recebidos: [] };
      p.recebido += val;
      p.recebidos.push({ id: id, data: fmt_(pag, 'dd/MM/yy'), desc: desc, valor: val, t: pag.getTime() });
    }
    if (repasse && pag.getFullYear() === ano && pag.getMonth() === mes - 1) {
      const x = out.repasse[dono] = out.repasse[dono] || { recebido: 0, bruto: 0, devolvido: 0, pago: 0, contas: [], abatido: 0, abatidos: [] };
      if (tipo === 'Reembolso de terceiro') { x.recebido += val; x.bruto += val; }
      else if (tipo === 'Despesa' && /devolu|devolvi/i.test(String(desc))) { x.recebido -= val; x.devolvido += val; }   // ela mandou a mais e você devolveu
      else if (tipo === 'Despesa') {
        x.pago += val;
        x.contas.push({ id: id, data: fmt_(pag, 'dd/MM'), desc: desc, valor: val, categoria: cat, conta: conta });
      }
    }
    if (repasse) { /* não entra em "Te devem" */ }
    else if (tipo === 'Despesa' && !meu) out.aReceber[dono] = (out.aReceber[dono] || 0) + val;
    if (tipo === 'Reembolso de terceiro' && !repasse) out.aReceber[dono] = (out.aReceber[dono] || 0) - val;
    if (parcelados.has(dono) && pag.getFullYear() === ano && pag.getMonth() === mes - 1) {
      const x = out.receberMes[dono] = out.receberMes[dono] || { esperado: 0, recebido: 0 };
      if (tipo === 'Despesa') x.esperado += val;
      if (tipo === 'Reembolso de terceiro') x.recebido += val;
    }
    if (tipo === 'Despesa' && cat === CAT_FATURA) {   // pagamento de fatura: não é gasto novo
      if (pag.getFullYear() === ano && pag.getMonth() === mes - 1) out.pagamentosFatura += val;
      return;
    }
    if (tipo === 'Despesa' && pag > hoje) {
      if (meu) out.comprometidoMeu += val; else out.comprometidoTerceiros += val;
      const k = fmt_(pag, 'MM/yyyy');
      out.porMesFuturo[k] = (out.porMesFuturo[k] || 0) + (meu ? val : 0);
      if (meu) {
        const pc = out.futuroCartao[k] = out.futuroCartao[k] || {};
        const onde = forma === 'Crédito' ? String(conta) : 'Outros';
        pc[onde] = Math.round(((pc[onde] || 0) + val) * 100) / 100;
      }
    }
    let ref = pag;
    if (tipo === 'Receita' && cat === 'Salário' && pag.getDate() >= DIA_SALARIO_MES_SEGUINTE) {
      ref = new Date(pag.getFullYear(), pag.getMonth() + 1, 1, 12);
    }
    if (ref.getFullYear() !== ano || ref.getMonth() !== mes - 1) return;
    const item = () => ({ id: id, data: fmt_(dCompra instanceof Date ? dCompra : pag, 'dd/MM'), desc: desc, valor: val, categoria: cat, conta: conta, grupo: grupoDaCategoria_(cat), loja: r[COL_LOJA - 1] || '', dono: String(dono || '') });
    // Crédito no cartão (estorno, desconto): abate a fatura, não é dinheiro entrando na conta
    const noCartao = forma === 'Crédito';
    if (noCartao && !deOutros[String(conta)]) {
      if (tipo === 'Despesa') porFatura[conta] = (porFatura[conta] || 0) + val;
      else if (tipo === 'Receita' || tipo === 'Reembolso de terceiro') porFatura[conta] = (porFatura[conta] || 0) - val;
    }
    if (tipo === 'Receita' && !noCartao) { out.receitas += val; out.itens.entradas.push(item()); }
    if (tipo === 'Despesa' && meu) out.itens.gastos.push(item());
    if (tipo === 'Despesa' && !noCartao) { out.itens.saidas.push(item()); out.saiu += val; }
    if (tipo === 'Reembolso de terceiro' && !noCartao) { out.reembolsos += val; out.itens.entradas.push(item()); }
    if (tipo === 'Despesa') {
      if (meu) {
        out.despesasMinhas += val;
        out.porCategoria[cat || 'Sem categoria'] = (out.porCategoria[cat || 'Sem categoria'] || 0) + val;
        out.grupos[grupoDaCategoria_(cat)] += val;
      } else out.despesasTerceiros += val;
      if (forma === 'Crédito') out.faturas += val;
    }
  });
  Object.keys(porFatura).forEach(c => {
    const val = Math.round(porFatura[c] * 100) / 100;
    if (Math.abs(val) < 0.005) return;
    out.saiu += val;
    out.itens.saidas.push({ id: 'FAT|' + c, fatura: true, cartao: c, data: '', desc: 'Fatura ' + String(c).replace(/\s*cart[aã]o$/i, ''),
      valor: val, categoria: 'Fatura do cartão', conta: c, grupo: '', loja: '', dono: '' });
  });
  out.saiu = Math.round(out.saiu * 100) / 100;
  const r2 = x => Math.round(x * 100) / 100;
  Object.keys(pes).forEach(quem => {
    const p = pes[quem];
    const lista = o => Object.values(o).map(c => Object.assign(c, { total: r2(c.total), falta: r2(c.falta), parcela: c.n > 1 ? r2(c.parcela) : 0 }))
      .sort((a, b) => b.falta - a.falta || b.total - a.total);
    const teDeve = lista(p.teDeve), voceDeve = lista(p.voceDeve);
    out.pessoas[quem] = {
      teDeve: teDeve, comprado: r2(teDeve.reduce((s2, c) => s2 + c.total, 0)), recebido: r2(p.recebido),
      recebidos: p.recebidos.sort((a, b) => b.t - a.t).slice(0, 24),
      voceDeve: voceDeve, voceDeveTotal: r2(voceDeve.reduce((s2, c) => s2 + c.total, 0)), voceDeveFalta: r2(voceDeve.reduce((s2, c) => s2 + c.falta, 0)),
      repasse: DONOS_REPASSE.indexOf(quem) >= 0,
    };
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
    assinaturas: getAssinaturas(),
    reservas: getReservas(ano, mes),
    orcamento: getOrcamento(ano, mes),
    faturas: getFaturas(ano, mes),
    gastos: getGastosMes(ano, mes),
    lojas: getLojas(ano, mes),
  };
  // Valor livre do mês seguinte: compras depois do fechamento real da fatura e parcelas em aberto já ocupam ele.
  // Só faz a conta olhando o mês atual (ou um futuro), para não pesar ao ver meses antigos.
  try {
    const hoje = new Date(), pa = mes === 12 ? ano + 1 : ano, pm = mes === 12 ? 1 : mes + 1;
    if (pa * 12 + pm > hoje.getFullYear() * 12 + hoje.getMonth() + 1) {
      const o = getOrcamento(pa, pm);
      if (o && o.livre) out.livreProximo = { ano: pa, mes: pm, valor: o.livre.valor, gasto: o.livre.gasto };
    }
  } catch (e) { /* sem orçamento do mês seguinte */ }
  if (comConfig) out.config = getConfig();
  return out;
}

/**
 * Faturas dos cartões, olhando o mês escolhido: a fatura "do mês" é a que vence no mês seguinte
 * (as compras do mês caem nela). Soma tudo o que foi lançado no cartão, inclusive de outras pessoas,
 * porque a fatura vem com tudo. Vai de 5 faturas antes até 3 depois.
 */
function cartoesCredito_() {
  const cc = aba_(ABA.CONTAS);
  const uc = ultimaLinha_(cc, 1);
  return uc >= 2 ? cc.getRange(2, 1, uc - 1, 6).getValues()
    .filter(r => r[0] && r[2] === 'Cartão de crédito' && String(r[5]) !== 'Não')
    .map(r => ({ nome: String(r[0]), fecha: Number(r[3]) || 0, vence: Number(r[4]) || 0 })) : [];
}
function fechamentoDa_(venc, c) {
  // fecha no mês anterior ao vencimento quando o dia de fechamento é maior que o de vencimento
  return new Date(venc.getFullYear(), venc.getMonth() - (c.fecha > c.vence ? 1 : 0), c.fecha || 1);
}
function getFaturas(ano, mes) {
  const cartoes = cartoesCredito_();
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  const v = ult >= 2 ? lerLanc_(sh, ult, COL_BANCO) : [];
  const hoje = new Date(); const hojeDia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const ref = (ano || hoje.getFullYear()) * 12 + ((mes || hoje.getMonth() + 1) - 1) + 1;   // mês do vencimento da fatura "do mês"
  const prev = previstasNoCartao_(v, hojeDia);
  const totais = totaisDasCompras_(v);
  return cartoes.map(c => {
    const porVenc = {};
    v.forEach(r => {
      // gastos e estornos (crédito na fatura, lançado como "Reembolso de terceiro" no cartão)
      const estorno = r[3] === 'Reembolso de terceiro' || (r[3] === 'Receita' && r[7] === 'Crédito');   // estorno ou desconto
      if (!r[0] || (r[3] !== 'Despesa' && !estorno) || String(r[6]) !== c.nome || !(r[17] instanceof Date)) return;
      const pg = new Date(r[17].getFullYear(), r[17].getMonth(), r[17].getDate());
      const k = pg.getFullYear() * 12 + pg.getMonth();
      if (k < ref - 6 || k > ref + 12) return;
      const x = porVenc[k] = porVenc[k] || { venc: pg, total: 0, seu: 0, n: 0, linhas: [] };
      const val = (Number(r[4]) || 0) * (estorno ? -1 : 1);
      x.total += val; x.n++; if (r[8] === DONO_PADRAO) x.seu += val;
      x.linhas.push(r);
    });
    // assinaturas e contas que ainda vão cair neste cartão (calculadas das Contas fixas; não ficam na planilha)
    prev.filter(p => p.f.pagaCom === c.nome).forEach(p => {
      const pg = vencDaCompra_(p.data, 1, c.nome, c.fecha, c.vence) || pagamentoDaCompra_(p.data, c);
      const k = pg.getFullYear() * 12 + pg.getMonth();
      if (k < ref - 6 || k > ref + 12) return;
      const x = porVenc[k] = porVenc[k] || { venc: pg, total: 0, seu: 0, n: 0, linhas: [] };
      x.prev = x.prev || [];
      x.prev.push(Object.assign({}, p, { paga: pg }));
    });
    // a fatura do mês escolhido existe para todos os cartões, mesmo vazia
    if (Object.keys(porVenc).length && !porVenc[ref]) {
      const e = faturaDoCalendario_(c.nome, new Date(Math.floor(ref / 12), ref % 12, 1));
      porVenc[ref] = { venc: e ? e.venc : new Date(Math.floor(ref / 12), ref % 12, c.vence || 1), total: 0, seu: 0, n: 0, linhas: [] };
    }
    // possíveis repetidas (esperando revisão): aparecem na fatura, mas não somam
    (v.repetidas || []).forEach(r => {
      if (String(r[6]) !== c.nome || !(r[17] instanceof Date)) return;
      const k = r[17].getFullYear() * 12 + r[17].getMonth();
      if (porVenc[k]) (porVenc[k].repetidas = porVenc[k].repetidas || []).push(r);
    });
    const ks = Object.keys(porVenc).map(Number).sort((a, b) => a - b);
    const faturas = ks.map(k => {
      const x = porVenc[k], cal = faturaDoCalendario_(c.nome, x.venc), fech = cal ? cal.fecha : fechamentoDa_(x.venc, c);
      const f = { k: k, venc: fmt_(x.venc, 'yyyy-MM-dd'), vence: fmt_(x.venc, 'dd/MM'), fecha: fmt_(fech, 'dd/MM'),
        mesNome: MESES_[x.venc.getMonth()] + '/' + String(x.venc.getFullYear()).slice(2),
        situacao: hojeDia > x.venc ? 'Paga' : hojeDia > fech ? 'Fechada' : 'Aberta',
        fechaReal: !!(cal && cal.real && !cal.prevista), fechaPrevista: !!(cal && !(cal.real && !cal.prevista)),
        total: 0, seu: 0, n: x.n, itens: itensFatura_(x.linhas, totais) };
      // Conferência com o banco (2.20.0): total da fatura fechada x o que está no Beri
      if (cal && cal.real && cal.total !== null && cal.total !== undefined && !isNaN(cal.total)) f.banco = Math.round(cal.total * 100) / 100;
      const rep = itensFatura_(x.repetidas || [], totais) || [];
      rep.forEach(i => { i.repetida = true; });
      f.nRepetidas = rep.length;
      f.repetidasTotal = Math.round(rep.reduce((s2, i) => s2 + i.valor, 0) * 100) / 100;
      const pv = (x.prev || []).map(p => ({
        id: 'PREV-' + p.f.linha + '-' + k, prevista: true, t: p.data.getTime(), compra: fmt_(p.data, 'dd/MM'), paga: fmt_(p.paga, 'dd/MM'),
        desc: String(p.f.nome), tipo: 'Despesa', valor: p.valor, categoria: String(p.f.categoria || ''), conta: c.nome, forma: 'Crédito',
        dono: String(p.f.dono || DONO_PADRAO), parcela: '', livre: '', loja: '', revisar: false,
      }));
      const prevTot = pv.reduce((s2, i) => s2 + i.valor, 0), prevSeu = pv.filter(i => i.dono === DONO_PADRAO).reduce((s2, i) => s2 + i.valor, 0);
      // total = o que já foi lançado + o previsto
      f.total = Math.round((x.total + prevTot) * 100) / 100;
      f.seu = Math.round((x.seu + prevSeu) * 100) / 100;
      f.previsto = Math.round(prevTot * 100) / 100;
      f.nPrev = pv.length;
      if (Array.isArray(f.itens)) f.itens = pv.concat(f.itens, rep).sort((a, b) => b.t - a.t);
      if (f.banco !== undefined) f.diferenca = Math.round((f.total - f.banco) * 100) / 100;
      return f;
    });
    let doMes = faturas.findIndex(f => f.k === ref);
    if (doMes < 0) doMes = faturas.findIndex(f => f.k > ref);
    if (doMes < 0) doMes = faturas.length - 1;
    return { cartao: c.nome, fechaDia: c.fecha, venceDia: c.vence, faturas: faturas, doMes: doMes };
  }).filter(c => c.faturas.length);
}
/** Data de pagamento (vencimento da fatura) de uma compra no cartão, pela regra de fechamento e vencimento. */
function pagamentoDaCompra_(d, c) {
  const fech = c.fecha || 30, venc = c.vence || 5;
  const m = d.getMonth() + (d.getDate() > fech ? 1 : 0) + (venc <= fech ? 1 : 0);
  return new Date(d.getFullYear(), m, venc);
}
/**
 * Cobranças futuras das contas fixas pagas no cartão (Spotify, Netflix, Claude, internet...):
 * do mês atual até 12 meses à frente, só as que ainda não viraram lançamento.
 * Mensais todo mês; anuais só no mês da renovação. Sem valor na aba Contas fixas = não entra.
 */
function previstasNoCartao_(v, hojeDia) {
  let fixas = [];
  try { fixas = lerFixas_().filter(f => f.modo === 'Cartão' && f.ativa && f.tipo !== 'Reserva' && Number(f.valor) > 0); } catch (e) { return []; }
  if (!fixas.length) return [];
  // status do mês que já saiu do "Pendente" (pago, no cartão) = já lançado
  const feitos = new Set();
  const st = aba_(ABA.STATUS), us = ultimaLinha_(st, 1);
  if (us >= 2) st.getRange(2, 1, us - 1, 5).getValues().forEach(r => {
    if (r[0] instanceof Date && r[1] && r[4] && r[4] !== 'Pendente') feitos.add(r[1] + '|' + r[0].getFullYear() + '|' + r[0].getMonth());
  });
  // lançamento com o mesmo nome no mesmo cartão e mês = já lançado
  v.forEach(r => {
    if (r[0] && r[1] instanceof Date && r[3] === 'Despesa') feitos.add(String(r[2]) + '|' + r[1].getFullYear() + '|' + r[1].getMonth() + '|' + r[6]);
  });
  const out = [];
  for (let i = 0; i <= 12; i++) {
    const a = hojeDia.getFullYear(), m = hojeDia.getMonth() + i;
    const ini = new Date(a, m, 1), ano = ini.getFullYear(), mes = ini.getMonth();
    const ultimoDia = new Date(ano, mes + 1, 0).getDate();
    fixas.forEach(f => {
      if (!entraNoMes_(f, mes)) return;
      const data = new Date(ano, mes, Math.min(f.dia || 1, ultimoDia), 12);
      if (data < hojeDia) return;
      if (feitos.has(f.nome + '|' + ano + '|' + mes) || feitos.has(f.nome + '|' + ano + '|' + mes + '|' + f.pagaCom)) return;
      out.push({ f: f, data: data, valor: Math.round(Number(f.valor) * 100) / 100 });
    });
  }
  return out;
}
const MESES_ = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Anota o saldo de um lugar onde o dinheiro está guardado (aba Patrimônio), com a data de hoje. */
function salvarSaldo(d) {
  const sh = ss_().getSheetByName('Patrimônio');
  if (!sh) throw new Error('A aba Patrimônio não existe. Rode Beri > Ajustes da versão 2.14.0.');
  const onde = String(d && d.onde || '').trim();
  const saldo = Number(d && d.saldo);
  if (!onde) throw new Error('Diga onde o dinheiro está.');
  if (!(saldo >= 0)) throw new Error('Informe o saldo.');
  if (sh.getMaxColumns() < 5) sh.insertColumnsAfter(sh.getMaxColumns(), 5 - sh.getMaxColumns());
  if (!sh.getRange(1, 5).getValue()) sh.getRange(1, 5).setValue('Rendimento').setBackground('#1F3864').setFontColor('#FFFFFF').setFontWeight('bold');
  const hoje = new Date();
  sh.appendRow([new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()), onde, Math.round(saldo * 100) / 100,
    String(d.dono || DONO_PADRAO), String(d.rendimento || '').trim()]);
  return true;
}
/** Compras da fatura já prontas para a tela: só texto, número e sim/não (nada de Date, que o google.script.run não devolve). */
/** Total de cada compra parcelada (soma das parcelas do mesmo grupo e dono), para mostrar "parcela 1/10 · total R$ X". */
function totaisDasCompras_(v) {
  const t = {};
  v.forEach(r => { if (r[0] && r[11] && Number(r[10]) > 1) { const k = r[11] + '|' + r[8]; t[k] = (t[k] || 0) + (Number(r[4]) || 0); } });
  return t;
}
function itensFatura_(linhas, totais) {
  try {
    return linhas.slice()
      .sort((a, b) => (b[1] instanceof Date ? b[1].getTime() : 0) - (a[1] instanceof Date ? a[1].getTime() : 0))
      .map(r => ({
        id: String(r[0]), t: r[1] instanceof Date ? r[1].getTime() : 0, compra: r[1] instanceof Date ? fmt_(r[1], 'dd/MM') : '', paga: r[17] instanceof Date ? fmt_(r[17], 'dd/MM') : '',
        desc: String(r[2] || ''), tipo: String(r[3] || ''), valor: Number(r[4]) || 0, categoria: String(r[5] || ''), conta: String(r[6] || ''),
        forma: String(r[7] || ''), dono: String(r[8] || ''), parcela: Number(r[10]) > 1 ? String(r[9]) + '/' + String(r[10]) : '',
        livre: r[COL_LIVRE - 1] instanceof Date ? '' : String(r[COL_LIVRE - 1] || ''), loja: r[COL_LOJA - 1] instanceof Date ? '' : String(r[COL_LOJA - 1] || ''),
        revisar: /^\[REVISAR/.test(String(r[14] || '')),
        total: Number(r[10]) > 1 && totais && r[11] ? Math.round((totais[r[11] + '|' + r[8]] || 0) * 100) / 100 : 0,
        estorno: r[3] === 'Reembolso de terceiro' || r[3] === 'Receita',
        detalhes: r[COL_DET - 1] instanceof Date ? '' : String(r[COL_DET - 1] || ''),
        banco: String(r[COL_BANCO - 1] || ''),
      })).map(i => { if (i.estorno) i.valor = -i.valor; return i; });
  } catch (e) { return null; }   // a tela busca pela getFaturaItens
}
/** Compras de uma fatura (cartão + data de vencimento 'yyyy-MM-dd'), para a aba Fatura. */
function getFaturaItens(cartao, vencISO) {
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  if (ult < 2) return [];
  const alvo = fmt_(parseData_(vencISO), 'yyyy-MM-dd');
  const v = lerLanc_(sh, ult, COL_BANCO);
  const daFatura = r => r[0] && (r[3] === 'Despesa' || r[3] === 'Reembolso de terceiro' || r[3] === 'Receita') && String(r[6]) === String(cartao) && r[17] instanceof Date && fmt_(r[17], 'yyyy-MM-dd') === alvo;
  const tot = totaisDasCompras_(v);
  const rep = (itensFatura_((v.repetidas || []).filter(daFatura), tot) || []).map(i => Object.assign(i, { repetida: true }));
  return (itensFatura_(v.filter(daFatura), tot) || []).concat(rep);
}

/**
 * Onde você mais compra (lançamentos com loja: Compras e Presentes), em dois recortes:
 *  - 12 meses: compras feitas nos últimos 12 meses, pelo valor total da compra;
 *  - este mês: o que pesou no mês escolhido (à vista pela data da compra, parcela pelo mês em que é paga).
 * Para cada loja, as compras: total, parcelas pagas e se já está quitada.
 */
function getLojas(ano, mes) {
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  const vazio = { ranking: [], rankingMes: [], compras: {}, nomes: [] };
  if (ult < 2 || sh.getMaxColumns() < COL_LOJA) return vazio;
  const v = lerLanc_(sh, ult, COL_BANCO);
  const hoje = new Date(); hoje.setHours(23, 59, 0, 0);
  const desde = new Date(); desde.setFullYear(desde.getFullYear() - 1);
  const a = ano || hoje.getFullYear(), m = (mes || hoje.getMonth() + 1) - 1;
  const noMes = d => d instanceof Date && d.getFullYear() === a && d.getMonth() === m;
  const nomes = new Set(), compras = {};
  v.forEach(r => {
    const loja = String(r[COL_LOJA - 1] || '').trim();
    if (!loja) return;
    nomes.add(loja);
    if (r[3] !== 'Despesa' || r[8] !== DONO_PADRAO || !(r[1] instanceof Date)) return;
    const g = String(r[11] || r[0]);
    const lj = compras[loja] = compras[loja] || {};
    const c = lj[g] = lj[g] || { id: String(r[0]), desc: String(r[2] || ''), data: r[1], total: 0, n: Number(r[10]) || 1, pagas: 0, linhas: 0, noMes: 0, categoria: String(r[5] || '') };
    const val = Number(r[4]) || 0;
    c.total += val; c.linhas++;
    if (r[17] instanceof Date && r[17] <= hoje) c.pagas++;
    if (Number(r[10]) > 1 ? noMes(r[17]) : noMes(r[1])) c.noMes += val;
  });
  const out = { ranking: [], rankingMes: [], compras: {}, nomes: Array.from(nomes).sort() };
  const r2 = x => Math.round(x * 100) / 100;
  Object.keys(compras).forEach(loja => {
    const lista = Object.values(compras[loja]).map(c => ({
      id: c.id, desc: c.desc, data: fmt_(c.data, 'dd/MM/yy'), t: c.data.getTime(), total: r2(c.total), n: c.n,
      pagas: Math.min(c.pagas, c.n), quitada: c.pagas >= c.linhas, parcela: c.n > 1 ? r2(c.total / c.n) : 0,
      noMes: r2(c.noMes), recente: c.data >= desde, categoria: c.categoria,
    })).sort((x, y) => y.t - x.t);
    out.compras[loja] = lista;
    const doAno = lista.filter(c => c.recente), doMes = lista.filter(c => c.noMes > 0);
    if (doAno.length) out.ranking.push({ loja: loja, total: r2(doAno.reduce((s2, c) => s2 + c.total, 0)), vezes: doAno.length });
    if (doMes.length) out.rankingMes.push({ loja: loja, total: r2(doMes.reduce((s2, c) => s2 + c.noMes, 0)), vezes: doMes.length });
  });
  // Todas as lojas: o app ordena por valor ou por quantidade de compras (2.19.0)
  out.ranking.sort((x, y) => y.total - x.total || y.vezes - x.vezes);
  out.rankingMes.sort((x, y) => y.total - x.total || y.vezes - x.vezes);
  return out;
}

/** Lançamentos cujo pagamento cai no mês (extrato do mês). */
function getLancamentosMes(ano, mes) {
  const sh = aba_(ABA.LANC);
  const ult = ultimaLinha_(sh, 1);
  if (ult < 2) return [];
  const v = lerLanc_(sh, ult, COL_BANCO);
  const rep = new Set((v.repetidas || []).map(r => String(r[0])));
  return v.concat(v.repetidas || [])
    .filter(r => r[0] && r[17] instanceof Date && r[17].getFullYear() === ano && r[17].getMonth() === mes - 1)
    .sort((a, b) => b[17] - a[17] || b[1] - a[1])
    .map(r => ({
      id: r[0], compra: r[1] instanceof Date ? fmt_(r[1], 'dd/MM') : '', paga: fmt_(r[17], 'dd/MM'),
      desc: r[2], tipo: r[3], valor: Number(r[4]) || 0, categoria: r[5], conta: r[6], forma: r[7],
      dono: r[8], parcela: Number(r[10]) > 1 ? r[9] + '/' + r[10] : '', livre: r[COL_LIVRE - 1] || '', loja: r[COL_LOJA - 1] || '',
      detalhes: r[COL_DET - 1] instanceof Date ? '' : String(r[COL_DET - 1] || ''), obs: String(r[14] || '').slice(0, 200),
      repetida: rep.has(String(r[0])), banco: String(r[COL_BANCO - 1] || ''),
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
