/**
 * GeradorCodigo.gs
 * Gera códigos verificadores hexadecimais únicos de 10 caracteres ([0-9A-F]{10})
 * com checagem global contra colisões e bloqueio de sobrescrita (RF05, RNF03, HU02).
 *
 * Espaço combinatório: 16^10 = 1.099.511.627.776 possibilidades.
 */

const ALFABETO_HEX = '0123456789ABCDEF';

/**
 * Gera uma string hexadecimal aleatória de tamanho definido utilizando
 * entropia combinada (UUID + digest SHA-256).
 * @param {number} tamanho
 * @return {string}
 */
function sortearCodigoHex_(tamanho) {
  const semente = Utilities.getUuid() + '|' + Date.now() + '|' + Math.random();
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, semente);

  let hex = '';
  for (let i = 0; i < bytes.length && hex.length < tamanho; i++) {
    const valor = (bytes[i] + 256) % 256;
    hex += ALFABETO_HEX.charAt((valor >> 4) & 0x0f);
    if (hex.length < tamanho) {
      hex += ALFABETO_HEX.charAt(valor & 0x0f);
    }
  }
  return hex.substring(0, tamanho);
}

/**
 * Coleta todos os códigos já emitidos (planilha interna + base pública)
 * para garantir unicidade global absoluta.
 * @return {Set<string>}
 */
function coletarCodigosExistentes_() {
  const existentes = new Set();

  const ssInterna = obterPlanilhaInterna_();
  const abaInterna = ssInterna.getSheetByName(CONFIG.ABAS.EMISSOES_INTERNA);
  if (abaInterna && abaInterna.getLastRow() > 1) {
    const colInterna = abaInterna
      .getRange(2, COLUNAS.EMISSOES_INTERNA.CODIGO_VERIFICADOR + 1, abaInterna.getLastRow() - 1, 1)
      .getValues();
    colInterna.forEach(function (r) {
      const c = String(r[0] || '').trim().toUpperCase();
      if (CONFIG.REGEX_CODIGO_HEX.test(c)) existentes.add(c);
    });
  }

  const ssPublica = obterPlanilhaPublica_();
  const abaPublica = ssPublica.getSheetByName(CONFIG.ABAS.VALIDACAO_PUBLICA);
  if (abaPublica && abaPublica.getLastRow() > 1) {
    const colPublica = abaPublica
      .getRange(2, COLUNAS.VALIDACAO_PUBLICA.CODIGO_VERIFICADOR + 1, abaPublica.getLastRow() - 1, 1)
      .getValues();
    colPublica.forEach(function (r) {
      const c = String(r[0] || '').trim().toUpperCase();
      if (CONFIG.REGEX_CODIGO_HEX.test(c)) existentes.add(c);
    });
  }

  return existentes;
}

/**
 * Atribui códigos hexadecimais únicos de 10 dígitos para todos os registros
 * aptos que ainda não possuem código, atualizando o status para PRONTO.
 */
function gerarCodigosHexEmLote() {
  const ss = obterPlanilhaInterna_();
  const aba = ss.getSheetByName(CONFIG.ABAS.EMISSOES_INTERNA);
  if (!aba) {
    throw new Error('Aba "' + CONFIG.ABAS.EMISSOES_INTERNA + '" não encontrada.');
  }

  const intervalo = aba.getDataRange();
  const dados = intervalo.getValues();
  if (dados.length <= 1) return;

  const C = COLUNAS.EMISSOES_INTERNA;
  const ST = CONFIG.STATUS_ENVIO;
  const codigosUsados = coletarCodigosExistentes_();
  let gerados = 0;

  for (let i = 1; i < dados.length; i++) {
    const linha = dados[i];
    const nome = String(linha[C.NOME_PARTICIPANTE] || '').trim();
    const email = String(linha[C.EMAIL_DESTINO] || '').trim();
    const status = String(linha[C.STATUS_ENVIO] || '').trim().toUpperCase();
    const codigoAtual = String(linha[C.CODIGO_VERIFICADOR] || '').trim().toUpperCase();

    // Não sobrescreve códigos já atribuídos e ignora linhas com erro/duplicidade
    if (CONFIG.REGEX_CODIGO_HEX.test(codigoAtual)) continue;
    if (status === ST.ERRO_EMAIL || status === ST.DUPLICADO || status === ST.ENVIADO) continue;
    if (!nome || !CONFIG.REGEX_EMAIL.test(email)) continue;

    // Garante inexistência de colisão na base global
    let novoCodigo = '';
    do {
      novoCodigo = sortearCodigoHex_(CONFIG.CODIGO_HEX_TAMANHO);
    } while (codigosUsados.has(novoCodigo));

    codigosUsados.add(novoCodigo);
    linha[C.CODIGO_VERIFICADOR] = novoCodigo;
    linha[C.STATUS_ENVIO] = ST.PRONTO;
    gerados++;

    registrarLogAuditoria_(novoCodigo, 'GERACAO', 'SUCESSO');
  }

  intervalo.setValues(dados);

  SpreadsheetApp.getUi().alert(
    'Geração de Códigos Concluída',
    'Novos códigos hexadecimais gerados: ' + gerados + '\n' +
    'Os registros prontos foram marcados com status PRONTO.',
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}
