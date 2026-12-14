/**
 * Menu.gs
 * Cria o menu personalizado na planilha interna do Google Sheets,
 * expondo as quatro etapas sequenciais do fluxo operacional (Tela 1 – Entrega 2).
 */

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('Automação Certificados')
    .addItem('1. Higienizar Dados e Verificar Duplicidades', 'higienizarEValidarRegistros')
    .addItem('2. Gerar Códigos Hex (10 dígitos)', 'gerarCodigosHexEmLote')
    .addSeparator()
    .addItem('3. Emitir PDFs e Enviar por E-mail', 'emitirPDFsEEnviarEmails')
    .addItem('4. Sincronizar Base Pública (LGPD)', 'sincronizarBasePublicaLGPD')
    .addSeparator()
    .addItem('Resumo Operacional do Lote', 'exibirResumoOperacional')
    .addToUi();
}

/**
 * Exibe um resumo com os contadores de status da aba EMISSOES_INTERNA (RF12 / HU04).
 */
function exibirResumoOperacional() {
  const resumo = calcularResumoLote_();
  const mensagem =
    'Total de registros: ' + resumo.total + '\n' +
    'Códigos hex gerados: ' + resumo.codigosGerados + '\n' +
    'Certificados enviados: ' + resumo.enviados + '\n' +
    'Prontos para envio: ' + resumo.prontos + '\n' +
    'Pendentes: ' + resumo.pendentes + '\n' +
    'Erros / Duplicidades: ' + resumo.erros;

  SpreadsheetApp.getUi().alert('Resumo Operacional do Lote', mensagem, SpreadsheetApp.getUi().ButtonSet.OK);
}
