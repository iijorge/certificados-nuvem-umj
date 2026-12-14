/**
 * Config.gs
 * Configurações globais do Sistema Automatizado de Emissão em Lote
 * e Validação Pública de Certificados Digitais em Ambiente Nuvem.
 *
 * Projeto Integrador (AS0130GE) – ADS EAD 6º Período (2026.2) – UMJ
 * Autor: Igor Jorge da Silva Santos (Matrícula: 2023430835)
 *
 * IMPORTANTE (LGPD):
 * Substitua os IDs abaixo pelos IDs do seu ambiente de demonstração (sandbox)
 * com dados integralmente fictícios antes de executar no Google Apps Script.
 */

const CONFIG = {
  // IDs das planilhas no Google Drive (separação física entre interno e público)
  PLANILHA_INTERNA_ID: 'SEU_ID_PLANILHA_INTERNA_SANDBOX',
  PLANILHA_PUBLICA_ID: 'SEU_ID_PLANILHA_PUBLICA_SANDBOX',

  // Nomes das abas conforme o Modelo Lógico de Dados (Entrega 2)
  ABAS: {
    EVENTOS: 'EVENTOS',
    EMISSOES_INTERNA: 'EMISSOES_INTERNA',
    LOG_AUDITORIA: 'LOG_EXECUCAO_AUDITORIA',
    VALIDACAO_PUBLICA: 'VALIDACAO_PUBLICA',
  },

  // URL pública do portal de validação (exibida no rodapé do certificado PDF)
  URL_PORTAL_VALIDACAO: 'https://sites.google.com/view/validacao-certificados-formacao',

  // Remetente e assunto padrão do e-mail institucional (sandbox)
  NOME_REMETENTE: 'Setor de Formação Continuada (Sandbox)',
  ASSUNTO_EMAIL: 'Certificado Digital – {{titulo_evento}}',

  // Parâmetros de segurança e controle de lote (RNF02, RNF03, RNF06)
  CODIGO_HEX_TAMANHO: 10,
  REGEX_CODIGO_HEX: /^[0-9A-F]{10}$/,
  REGEX_EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,

  // Margem de segurança para respeitar o limite de 6 minutos do Apps Script
  LIMITE_EXECUCAO_MS: 4.5 * 60 * 1000,

  // Domínios de status da fila operacional
  STATUS_ENVIO: {
    PENDENTE: 'PENDENTE',
    PRONTO: 'PRONTO',
    ENVIADO: 'ENVIADO',
    ERRO_EMAIL: 'ERRO E-MAIL',
    DUPLICADO: 'DUPLICADO',
    ERRO_ENVIO: 'ERRO ENVIO',
  },

  STATUS_CERTIFICADO: {
    ATIVO: 'ATIVO',
    REVOGADO: 'REVOGADO',
  },
};

/**
 * Índices (base 0) das colunas de cada aba para leitura/escrita padronizada.
 */
const COLUNAS = {
  EVENTOS: {
    ID_EVENTO: 0,
    TITULO_EVENTO: 1,
    CARGA_HORARIA: 2,
    DATA_REALIZACAO: 3,
    ID_TEMPLATE_DOC: 4,
    ID_PASTA_DRIVE: 5,
    STATUS_EVENTO: 6,
  },
  EMISSOES_INTERNA: {
    CODIGO_VERIFICADOR: 0,
    ID_EVENTO: 1,
    NOME_PARTICIPANTE: 2,
    EMAIL_DESTINO: 3,
    PAPEL_EVENTO: 4,
    URL_PDF_DRIVE: 5,
    STATUS_ENVIO: 6,
    DATA_EMISSAO: 7,
  },
  VALIDACAO_PUBLICA: {
    CODIGO_VERIFICADOR: 0,
    NOME_PARTICIPANTE: 1,
    PAPEL_EVENTO: 2,
    TITULO_EVENTO: 3,
    CARGA_HORARIA: 4,
    DATA_REALIZACAO: 5,
    DATA_EMISSAO: 6,
    STATUS_CERTIFICADO: 7,
  },
  LOG_AUDITORIA: {
    ID_LOG: 0,
    CODIGO_VERIFICADOR: 1,
    ACAO_EXECUTADA: 2,
    RESULTADO_STATUS: 3,
    TIMESTAMP_EXECUCAO: 4,
  },
};

/**
 * Retorna a planilha interna (ativa ou via ID configurado).
 * @return {GoogleAppsScript.Spreadsheet.Spreadsheet}
 */
function obterPlanilhaInterna_() {
  const ativa = SpreadsheetApp.getActiveSpreadsheet();
  if (ativa) return ativa;
  return SpreadsheetApp.openById(CONFIG.PLANILHA_INTERNA_ID);
}

/**
 * Retorna a planilha pública sanitizada (somente campos permitidos pela LGPD).
 * Se PLANILHA_PUBLICA_ID não estiver configurado, tenta localizar a aba local no sandbox.
 * @return {GoogleAppsScript.Spreadsheet.Spreadsheet}
 */
function obterPlanilhaPublica_() {
  if (
    CONFIG.PLANILHA_PUBLICA_ID &&
    CONFIG.PLANILHA_PUBLICA_ID !== 'SEU_ID_PLANILHA_PUBLICA_SANDBOX'
  ) {
    return SpreadsheetApp.openById(CONFIG.PLANILHA_PUBLICA_ID);
  }
  return obterPlanilhaInterna_();
}

/**
 * Carrega o mapa de eventos indexado por id_evento.
 * @return {Object<string, Object>}
 */
function carregarMapaEventos_() {
  const ss = obterPlanilhaInterna_();
  const aba = ss.getSheetByName(CONFIG.ABAS.EVENTOS);
  if (!aba) {
    throw new Error('Aba "' + CONFIG.ABAS.EVENTOS + '" não encontrada.');
  }

  const dados = aba.getDataRange().getValues();
  const mapa = {};
  const C = COLUNAS.EVENTOS;

  for (let i = 1; i < dados.length; i++) {
    const id = String(dados[i][C.ID_EVENTO] || '').trim();
    if (!id) continue;
    mapa[id] = {
      id_evento: id,
      titulo_evento: String(dados[i][C.TITULO_EVENTO] || '').trim(),
      carga_horaria: Number(dados[i][C.CARGA_HORARIA] || 0),
      data_realizacao: String(dados[i][C.DATA_REALIZACAO] || '').trim(),
      id_template_doc: String(dados[i][C.ID_TEMPLATE_DOC] || '').trim(),
      id_pasta_drive: String(dados[i][C.ID_PASTA_DRIVE] || '').trim(),
      status_evento: String(dados[i][C.STATUS_EVENTO] || '').trim(),
    };
  }
  return mapa;
}
