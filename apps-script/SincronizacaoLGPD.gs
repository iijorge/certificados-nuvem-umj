/**
 * SincronizacaoLGPD.gs
 * Aplica a barreira de privacidade (Privacy by Design – Lei nº 13.709/2018),
 * espelhando na aba VALIDACAO_PUBLICA exclusivamente os campos estritamente
 * necessários à conferência documental (RF09, RNF01).
 *
 * Campos BLOQUEADOS na sincronização:
 * - email_destino
 * - url_pdf_drive
 * - quaisquer identificadores pessoais internos (CPF, telefone, matrícula)
 */

/**
 * Ponto de entrada chamado pelo menu do operador.
 */
function sincronizarBasePublicaLGPD() {
  sincronizarBasePublicaLGPD_(false);
}

/**
 * Executa a sincronização incremental da base interna para a base pública.
 * @param {boolean} silencioso Se true, não exibe caixa de diálogo UI.
 */
function sincronizarBasePublicaLGPD_(silencioso) {
  const ssInterna = obterPlanilhaInterna_();
  const abaInterna = ssInterna.getSheetByName(CONFIG.ABAS.EMISSOES_INTERNA);

  const ssPublica = obterPlanilhaPublica_();
  const abaPublica = ssPublica.getSheetByName(CONFIG.ABAS.VALIDACAO_PUBLICA);

  if (!abaInterna || !abaPublica) {
    throw new Error('Verifique se as abas EMISSOES_INTERNA e VALIDACAO_PUBLICA existem.');
  }

  const eventos = carregarMapaEventos_();
  const dadosInternos = abaInterna.getDataRange().getValues();
  const dadosPublicos = abaPublica.getDataRange().getValues();

  const CI = COLUNAS.EMISSOES_INTERNA;
  const CP = COLUNAS.VALIDACAO_PUBLICA;

  // Mapeia códigos já existentes na base pública para evitar duplicação
  const codigosPublicados = new Set();
  for (let j = 1; j < dadosPublicos.length; j++) {
    const cod = String(dadosPublicos[j][CP.CODIGO_VERIFICADOR] || '').trim().toUpperCase();
    if (cod) codigosPublicados.add(cod);
  }

  const novasLinhasPublicas = [];

  for (let i = 1; i < dadosInternos.length; i++) {
    const row = dadosInternos[i];
    const codigo = String(row[CI.CODIGO_VERIFICADOR] || '').trim().toUpperCase();
    const status = String(row[CI.STATUS_ENVIO] || '').trim().toUpperCase();

    if (status !== CONFIG.STATUS_ENVIO.ENVIADO) continue;
    if (!CONFIG.REGEX_CODIGO_HEX.test(codigo)) continue;
    if (codigosPublicados.has(codigo)) continue;

    const idEvento = String(row[CI.ID_EVENTO] || '').trim();
    const evento = eventos[idEvento];
    if (!evento) continue;

    const dataEmissaoFormatada = formatarDataCurta_(row[CI.DATA_EMISSAO]);

    // Somente campos públicos permitidos (LGPD)
    novasLinhasPublicas.push([
      codigo,
      String(row[CI.NOME_PARTICIPANTE] || '').trim(),
      String(row[CI.PAPEL_EVENTO] || '').trim(),
      evento.titulo_evento,
      evento.carga_horaria,
      evento.data_realizacao,
      dataEmissaoFormatada,
      CONFIG.STATUS_CERTIFICADO.ATIVO,
    ]);

    codigosPublicados.add(codigo);
    registrarLogAuditoria_(codigo, 'SINCRONIZACAO', 'SUCESSO');
  }

  if (novasLinhasPublicas.length > 0) {
    abaPublica
      .getRange(abaPublica.getLastRow() + 1, 1, novasLinhasPublicas.length, 8)
      .setValues(novasLinhasPublicas);
  }

  if (!silencioso) {
    SpreadsheetApp.getUi().alert(
      'Sincronização Pública (LGPD)',
      'Novos certificados publicados para consulta: ' + novasLinhasPublicas.length + '\n' +
      'Nenhum e-mail ou link interno do Drive foi exposto.',
      SpreadsheetApp.getUi().ButtonSet.OK
    );
  }
}

/**
 * Converte Date ou string em formato DD/MM/AAAA (sem hora, conforme Dicionário de Dados).
 * @param {Date|string} valor
 * @return {string}
 */
function formatarDataCurta_(valor) {
  if (!valor) return Utilities.formatDate(new Date(), 'America/Maceio', 'dd/MM/yyyy');
  if (Object.prototype.toString.call(valor) === '[object Date]' && !isNaN(valor)) {
    return Utilities.formatDate(valor, 'America/Maceio', 'dd/MM/yyyy');
  }
  return String(valor).trim().substring(0, 10);
}
