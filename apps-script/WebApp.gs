/**
 * WebApp.gs
 * Camada 3 – Endpoint público de validação (Google Apps Script Web App).
 *
 * Modos de uso suportados:
 * 1) Interface HTML embarcada no Google Sites ou acesso direto via URL do Web App;
 * 2) Consulta JSON via parâmetro ?codigo=A7F39C12E4&formato=json.
 *
 * Segurança (RNF01, RNF02):
 * - Opera exclusivamente em modo leitura sobre a aba VALIDACAO_PUBLICA;
 * - Valida entrada por regex estrita /^[0-9A-F]{10}$/;
 * - Não retorna e-mail, CPF, telefone ou links internos do Drive.
 */

/**
 * Manipulador HTTP GET do Web App.
 * @param {Object} e Parâmetros da requisição
 */
function doGet(e) {
  const params = (e && e.parameter) ? e.parameter : {};

  // Modo API JSON opcional (?formato=json&codigo=XXXXXXXXXX)
  if (params.formato === 'json') {
    const resultado = validarCertificado(params.codigo || '');
    return ContentService
      .createTextOutput(JSON.stringify(resultado))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // Modo Interface Web Pública (HTML5 + CSS3 + JS)
  const template = HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Portal de Validação de Certificados Digitais')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);

  return template;
}

/**
 * Consulta um certificado na base pública sanitizada (VALIDACAO_PUBLICA).
 * Chamada diretamente pelo front-end via google.script.run.validarCertificado(codigo).
 *
 * @param {string} codigoBruto
 * @return {Object} Resposta padronizada { valido, motivo, dados }
 */
function validarCertificado(codigoBruto) {
  const codigo = String(codigoBruto || '').trim().toUpperCase();

  // Sanitização estrita no servidor (RNF02)
  if (!CONFIG.REGEX_CODIGO_HEX.test(codigo)) {
    return {
      valido: false,
      motivo: 'FORMATO_INVALIDO',
      mensagem: 'O código verificador deve conter exatamente 10 caracteres hexadecimais (0-9 e A-F).',
      dados: null,
    };
  }

  const ssPublica = obterPlanilhaPublica_();
  const aba = ssPublica.getSheetByName(CONFIG.ABAS.VALIDACAO_PUBLICA);
  if (!aba || aba.getLastRow() <= 1) {
    return {
      valido: false,
      motivo: 'NAO_ENCONTRADO',
      mensagem: 'Nenhum certificado ativo foi localizado para o código informado.',
      dados: null,
    };
  }

  const dados = aba.getDataRange().getValues();
  const C = COLUNAS.VALIDACAO_PUBLICA;

  for (let i = 1; i < dados.length; i++) {
    const codLinha = String(dados[i][C.CODIGO_VERIFICADOR] || '').trim().toUpperCase();
    if (codLinha !== codigo) continue;

    const statusCert = String(dados[i][C.STATUS_CERTIFICADO] || '').trim().toUpperCase();
    if (statusCert !== CONFIG.STATUS_CERTIFICADO.ATIVO) {
      return {
        valido: false,
        motivo: 'REVOGADO',
        mensagem: 'Este certificado consta como revogado ou inativo na base pública.',
        dados: null,
      };
    }

    return {
      valido: true,
      motivo: 'AUTENTICO',
      mensagem: 'Certificado autêntico e válido.',
      dados: {
        codigo_verificador: codLinha,
        nome_participante: String(dados[i][C.NOME_PARTICIPANTE] || ''),
        papel_evento: String(dados[i][C.PAPEL_EVENTO] || ''),
        titulo_evento: String(dados[i][C.TITULO_EVENTO] || ''),
        carga_horaria: Number(dados[i][C.CARGA_HORARIA] || 0),
        data_realizacao: String(dados[i][C.DATA_REALIZACAO] || ''),
        data_emissao: formatarDataCurta_(dados[i][C.DATA_EMISSAO]),
        status_certificado: statusCert,
      },
    };
  }

  return {
    valido: false,
    motivo: 'NAO_ENCONTRADO',
    mensagem: 'Nenhum certificado ativo foi localizado para o código informado.',
    dados: null,
  };
}
