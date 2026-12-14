/**
 * EmissaoMensageria.gs
 * Camada 2 – Geração Documental e Mensageria.
 * Realiza a mesclagem em lote no modelo Google Docs, conversão em PDF,
 * arquivamento organizado no Google Drive e envio via Gmail API (RF06, RF07, RF08, RNF06).
 *
 * Observação: Caso o operador utilize o complemento AutoCrat para a etapa visual
 * de mesclagem, os mesmos marcadores (<<Nome>>, <<Papel>>, <<Evento>>,
 * <<Data>>, <<CargaHoraria>> e <<Codigo>>) permanecem 100% compatíveis.
 */

/**
 * Processa incrementalmente a fila de registros com status PRONTO,
 * respeitando a janela segura de execução do Google Apps Script (RNF06).
 */
function emitirPDFsEEnviarEmails() {
  const inicioExecucao = Date.now();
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
  let enviados = 0;
  let falhas = 0;
  let pausadoPorTempo = false;

  for (let i = 1; i < dados.length; i++) {
    // Guarda de tempo para evitar timeout de 6 minutos do Apps Script
    if (Date.now() - inicioExecucao >= CONFIG.LIMITE_EXECUCAO_MS) {
      pausadoPorTempo = true;
      break;
    }

    const linha = dados[i];
    const status = String(linha[C.STATUS_ENVIO] || '').trim().toUpperCase();
    const codigo = String(linha[C.CODIGO_VERIFICADOR] || '').trim().toUpperCase();

    if (status !== ST.PRONTO || !CONFIG.REGEX_CODIGO_HEX.test(codigo)) {
      continue;
    }

    const idEvento = String(linha[C.ID_EVENTO] || '').trim();
    const evento = eventos[idEvento];
    if (!evento || !evento.id_template_doc || !evento.id_pasta_drive) {
      linha[C.STATUS_ENVIO] = ST.ERRO_ENVIO;
      falhas++;
      registrarLogAuditoria_(codigo, 'ENVIO', 'ERRO_CONFIG_EVENTO');
      continue;
    }

    try {
      const participante = {
        codigo: codigo,
        nome: String(linha[C.NOME_PARTICIPANTE] || '').trim(),
        email: String(linha[C.EMAIL_DESTINO] || '').trim(),
        papel: String(linha[C.PAPEL_EVENTO] || 'Cursista').trim(),
      };

      // 1. Mescla o modelo Google Docs e exporta para PDF na pasta do evento
      const arquivoPdf = gerarCertificadoPdf_(evento, participante);

      // 2. Dispara o PDF por e-mail via Gmail API
      enviarEmailCertificado_(evento, participante, arquivoPdf);

      // 3. Atualiza rastreabilidade na planilha interna
      linha[C.URL_PDF_DRIVE] = arquivoPdf.getUrl();
      linha[C.STATUS_ENVIO] = ST.ENVIADO;
      linha[C.DATA_EMISSAO] = new Date();
      enviados++;

      registrarLogAuditoria_(codigo, 'ENVIO', 'SUCESSO');
    } catch (erro) {
      linha[C.STATUS_ENVIO] = ST.ERRO_ENVIO;
      falhas++;
      registrarLogAuditoria_(codigo, 'ENVIO', 'ERRO_EMAIL');
      Logger.log('Erro ao emitir certificado ' + codigo + ': ' + erro.message);
    }
  }

  intervalo.setValues(dados);

  // Sincroniza automaticamente a base pública após o lote (UC04 -> UC05)
  if (enviados > 0) {
    sincronizarBasePublicaLGPD_(true);
  }

  let aviso =
    'Certificados emitidos e enviados: ' + enviados + '\n' +
    'Falhas registradas: ' + falhas;
  if (pausadoPorTempo) {
    aviso += '\n\nExecução pausada preventivamente para respeitar o limite de tempo. Execute novamente para continuar da fila.';
  }

  SpreadsheetApp.getUi().alert('Emissão em Lote Finalizada', aviso, SpreadsheetApp.getUi().ButtonSet.OK);
}

/**
 * Cria cópia temporária do template (Google Slides ou Google Docs),
 * substitui os marcadores, gera PDF definitivo no Drive e remove o arquivo temporário.
 * @param {Object} evento
 * @param {Object} participante
 * @return {GoogleAppsScript.Drive.File}
 */
function gerarCertificadoPdf_(evento, participante) {
  const pastaDestino = DriveApp.getFolderById(evento.id_pasta_drive);
  const templateArquivo = DriveApp.getFileById(evento.id_template_doc);
  const mimeType = templateArquivo.getMimeType();

  const nomeBase = 'Certificado_' + evento.id_evento + '_' + participante.codigo;
  const copiaTemp = templateArquivo.makeCopy(nomeBase + '_TMP', pastaDestino);

  const substituicoes = {
    '<<Nome>>': participante.nome,
    '<<Papel>>': participante.papel,
    '<<Evento>>': evento.titulo_evento,
    '<<Data>>': evento.data_realizacao,
    '<<CargaHoraria>>': evento.carga_horaria + ' horas',
    '<<Codigo>>': participante.codigo,
    '<<UrlValidacao>>': CONFIG.URL_PORTAL_VALIDACAO,
  };

  try {
    if (mimeType === MimeType.GOOGLE_SLIDES) {
      const apresentacao = SlidesApp.openById(copiaTemp.getId());
      Object.keys(substituicoes).forEach(function (tag) {
        apresentacao.replaceAllText(tag, substituicoes[tag]);
      });
      apresentacao.saveAndClose();
    } else if (mimeType === MimeType.GOOGLE_DOCS) {
      const doc = DocumentApp.openById(copiaTemp.getId());
      const corpo = doc.getBody();
      Object.keys(substituicoes).forEach(function (tag) {
        corpo.replaceText(tag, substituicoes[tag]);
      });
      doc.saveAndClose();
    } else {
      throw new Error(
        'Template inválido (' + mimeType + '). Converta o arquivo para Apresentações Google ou Documentos Google.'
      );
    }

    const pdfBlob = copiaTemp.getAs(MimeType.PDF).setName(nomeBase + '.pdf');
    return pastaDestino.createFile(pdfBlob);
  } finally {
    copiaTemp.setTrashed(true);
  }
}

/**
 * Envia o certificado em PDF como anexo para o e-mail do participante.
 * @param {Object} evento
 * @param {Object} participante
 * @param {GoogleAppsScript.Drive.File} arquivoPdf
 */
function enviarEmailCertificado_(evento, participante, arquivoPdf) {
  const assunto = CONFIG.ASSUNTO_EMAIL.replace('{{titulo_evento}}', evento.titulo_evento);
  const corpoTexto =
    'Olá, ' + participante.nome + '!\n\n' +
    'Segue em anexo o seu certificado digital referente à participação como ' +
    participante.papel + ' na ação formativa "' + evento.titulo_evento + '" ' +
    '(carga horária: ' + evento.carga_horaria + ' horas).\n\n' +
    'Código Verificador: ' + participante.codigo + '\n' +
    'Validação pública online: ' + CONFIG.URL_PORTAL_VALIDACAO + '\n\n' +
    'Atenciosamente,\n' + CONFIG.NOME_REMETENTE;

  GmailApp.sendEmail(participante.email, assunto, corpoTexto, {
    name: CONFIG.NOME_REMETENTE,
    attachments: [arquivoPdf.getAs(MimeType.PDF)],
  });
}
