/**
 * Higienizacao.gs
 * Rotinas de limpeza textual, padronização de nomes, validação sintática de e-mail
 * e detecção de duplicidades antes da geração de códigos (RF03, RF04, HU01).
 */

const PREPOSICOES_PT = new Set(['da', 'das', 'de', 'do', 'dos', 'e']);

/**
 * Normaliza espaços excedentes e aplica capitalização adequada para nomes em português.
 * Ex.: "  maria   clara   da silva " -> "Maria Clara da Silva"
 * @param {string} texto
 * @return {string}
 */
function normalizarNomeProprio_(texto) {
  const limpo = String(texto || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!limpo) return '';

  return limpo
    .toLowerCase()
    .split(' ')
    .map(function (palavra, idx) {
      if (idx > 0 && PREPOSICOES_PT.has(palavra)) {
        return palavra;
      }
      return palavra.charAt(0).toUpperCase() + palavra.slice(1);
    })
    .join(' ');
}

/**
 * Normaliza chave de comparação sem acentos para detectar duplicidades com precisão.
 * @param {string} valor
 * @return {string}
 */
function chaveNormalizada_(valor) {
  return String(valor || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Executa a higienização completa da aba EMISSOES_INTERNA:
 * - Limpa e padroniza nomes, e-mails e papéis;
 * - Valida formato de e-mail via regex;
 * - Verifica se id_evento existe na aba EVENTOS;
 * - Detecta duplicidade (id_evento + nome_participante + papel_evento);
 * - Preserva registros já enviados.
 */
function higienizarEValidarRegistros() {
  const ss = obterPlanilhaInterna_();
  const aba = ss.getSheetByName(CONFIG.ABAS.EMISSOES_INTERNA);
  if (!aba) {
    throw new Error('Aba "' + CONFIG.ABAS.EMISSOES_INTERNA + '" não encontrada.');
  }

  const eventos = carregarMapaEventos_();
  const intervalo = aba.getDataRange();
  const dados = intervalo.getValues();
  if (dados.length <= 1) return;

  const C = COLUNAS.EMISSOES_INTERNA;
  const ST = CONFIG.STATUS_ENVIO;
  const chavesVistas = new Set();

  let totalAptos = 0;
  let totalErrosEmail = 0;
  let totalDuplicados = 0;

  for (let i = 1; i < dados.length; i++) {
    const linha = dados[i];
    const idEvento = String(linha[C.ID_EVENTO] || '').trim();
    const nomeOriginal = String(linha[C.NOME_PARTICIPANTE] || '').trim();

    // Ignora linhas completamente vazias
    if (!idEvento && !nomeOriginal) continue;

    const nomeLimpo = normalizarNomeProprio_(nomeOriginal);
    const emailLimpo = String(linha[C.EMAIL_DESTINO] || '').trim().toLowerCase();
    const papelLimpo = normalizarNomeProprio_(linha[C.PAPEL_EVENTO] || 'Cursista');
    const statusAtual = String(linha[C.STATUS_ENVIO] || '').trim().toUpperCase();
    const codigoAtual = String(linha[C.CODIGO_VERIFICADOR] || '').trim().toUpperCase();

    linha[C.ID_EVENTO] = idEvento;
    linha[C.NOME_PARTICIPANTE] = nomeLimpo;
    linha[C.EMAIL_DESTINO] = emailLimpo;
    linha[C.PAPEL_EVENTO] = papelLimpo;

    const chaveUnica = [
      chaveNormalizada_(idEvento),
      chaveNormalizada_(nomeLimpo),
      chaveNormalizada_(papelLimpo),
    ].join('|');

    // Registros já enviados entram no conjunto de vistos e não sofrem alteração de status
    if (statusAtual === ST.ENVIADO) {
      chavesVistas.add(chaveUnica);
      continue;
    }

    // 1. Checagem de duplicidade (RF04)
    if (chavesVistas.has(chaveUnica)) {
      linha[C.STATUS_ENVIO] = ST.DUPLICADO;
      totalDuplicados++;
      registrarLogAuditoria_(codigoAtual || '-', 'HIGIENIZACAO', 'DUPLICADO');
      continue;
    }
    chavesVistas.add(chaveUnica);

    // 2. Checagem de campos obrigatórios e evento válido
    if (!nomeLimpo || !eventos[idEvento]) {
      linha[C.STATUS_ENVIO] = ST.PENDENTE;
      continue;
    }

    // 3. Validação sintática de e-mail (RF03)
    if (!CONFIG.REGEX_EMAIL.test(emailLimpo)) {
      linha[C.STATUS_ENVIO] = ST.ERRO_EMAIL;
      totalErrosEmail++;
      registrarLogAuditoria_(codigoAtual || '-', 'HIGIENIZACAO', 'ERRO_EMAIL');
      continue;
    }

    // Se já possui código válido, marca como PRONTO; senão aguarda geração de código
    linha[C.STATUS_ENVIO] = CONFIG.REGEX_CODIGO_HEX.test(codigoAtual)
      ? ST.PRONTO
      : ST.PENDENTE;
    totalAptos++;
  }

  intervalo.setValues(dados);

  SpreadsheetApp.getUi().alert(
    'Higienização Concluída',
    'Registros válidos/aptos: ' + totalAptos + '\n' +
    'Erros de e-mail detectados: ' + totalErrosEmail + '\n' +
    'Duplicidades bloqueadas: ' + totalDuplicados,
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}
