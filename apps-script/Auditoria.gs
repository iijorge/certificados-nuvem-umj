/**
 * Auditoria.gs
 * Grava trilha de auditoria na aba LOG_EXECUCAO_AUDITORIA e calcula
 * os indicadores resumidos do lote operacional (RF12, HU04).
 */

/**
 * Registra um evento na aba LOG_EXECUCAO_AUDITORIA.
 * @param {string} codigoVerificador
 * @param {string} acaoExectada Ex.: HIGIENIZACAO | GERACAO | ENVIO | SINCRONIZACAO
 * @param {string} resultadoStatus Ex.: SUCESSO | ERRO_EMAIL | DUPLICADO
 */
function registrarLogAuditoria_(codigoVerificador, acaoExecutada, resultadoStatus) {
  const ss = obterPlanilhaInterna_();
  const abaLog = ss.getSheetByName(CONFIG.ABAS.LOG_AUDITORIA);
  if (!abaLog) return;

  const idLog = 'LOG-' + Utilities.formatDate(new Date(), 'America/Maceio', 'yyyyMMdd-HHmmss') +
    '-' + Math.floor(Math.random() * 900 + 100);

  abaLog.appendRow([
    idLog,
    codigoVerificador || '-',
    acaoExecutada,
    resultadoStatus,
    new Date(),
  ]);
}

/**
 * Calcula contadores operacionais da aba EMISSOES_INTERNA.
 * @return {Object}
 */
function calcularResumoLote_() {
  const ss = obterPlanilhaInterna_();
  const aba = ss.getSheetByName(CONFIG.ABAS.EMISSOES_INTERNA);
  const resumo = {
    total: 0,
    codigosGerados: 0,
    enviados: 0,
    prontos: 0,
    pendentes: 0,
    erros: 0,
  };
  if (!aba || aba.getLastRow() <= 1) return resumo;

  const dados = aba.getDataRange().getValues();
  const C = COLUNAS.EMISSOES_INTERNA;
  const ST = CONFIG.STATUS_ENVIO;

  for (let i = 1; i < dados.length; i++) {
    const nome = String(dados[i][C.NOME_PARTICIPANTE] || '').trim();
    if (!nome) continue;

    resumo.total++;
    const cod = String(dados[i][C.CODIGO_VERIFICADOR] || '').trim().toUpperCase();
    const st = String(dados[i][C.STATUS_ENVIO] || '').trim().toUpperCase();

    if (CONFIG.REGEX_CODIGO_HEX.test(cod)) resumo.codigosGerados++;
    if (st === ST.ENVIADO) resumo.enviados++;
    else if (st === ST.PRONTO) resumo.prontos++;
    else if (st === ST.PENDENTE) resumo.pendentes++;
    else resumo.erros++;
  }

  return resumo;
}
