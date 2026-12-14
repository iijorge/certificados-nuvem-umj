# Sistema Automatizado de Emissão em Lote e Validação Pública de Certificados Digitais em Ambiente Nuvem

Repositório oficial do **Projeto Integrador (AS0130GE)** do Curso Superior de Tecnologia em **Análise e Desenvolvimento de Sistemas (EAD) – 6º Período (2026.2)** do **Centro Universitário Mário Pontes Jucá (UMJ)**.

* **Autor:** Igor Jorge da Silva Santos (Matrícula: `2023430835`)
* **Modalidade:** Projeto de Software Aplicado (execução individual – Seção 5 do Manual)
* **Organização Interessada:** Setor de Formação Continuada da Secretaria Municipal de Educação em Maceió (AL)

> **Nota de Conformidade com a LGPD (Lei nº 13.709/2018):**
> Todos os registros, nomes de participantes, endereços de e-mail, códigos verificadores e IDs presentes neste repositório pertencem a um **ambiente de demonstração (sandbox)** com dados integralmente fictícios. Nenhum dado pessoal real do órgão público é armazenado ou exposto.

---

## 1. Visão Geral e Arquitetura em Três Camadas

A solução automatiza o ciclo completo de certificação em ações de formação continuada utilizando infraestrutura *serverless* em nuvem (ecossistema Google Workspace), sem custo adicional de servidor ou licenciamento:

1. **Camada 1 – Dados e Regras de Negócio (`apps-script/`):** planilhas estruturadas no Google Sheets (`EVENTOS`, `EMISSOES_INTERNA`, `LOG_EXECUCAO_AUDITORIA` e `VALIDACAO_PUBLICA`) integradas a scripts JavaScript no runtime V8 do Google Apps Script para higienização, controle de duplicidade, geração de códigos hexadecimais únicos de 10 dígitos (`[0-9A-F]{10}`) e sincronização sanitizada (LGPD).
2. **Camada 2 – Geração Documental e Mensageria (`EmissaoMensageria.gs` / `templates/`):** mesclagem automática em modelo oficial no Google Docs (compatível também com o complemento AutoCrat), conversão em PDF, arquivamento organizado por evento na Google Drive API e disparo individualizado via Gmail API com controle incremental de fila.
3. **Camada 3 – Validação Pública (`WebApp.gs` e `web/index.html`):** interface web responsiva (HTML5, CSS3 e JavaScript) acessível sem autenticação via Google Apps Script Web App / Google Sites, operando em modo somente leitura sobre a base pública sanitizada.

---

## 2. Estrutura do Repositório

```text
certificados-nuvem-umj/
├── apps-script/
│   ├── Config.gs                 # Configurações globais, índices de colunas e regras de validação
│   ├── Menu.gs                   # Menu personalizado no Google Sheets e resumo operacional do lote
│   ├── Higienizacao.gs           # Limpeza textual, validação de e-mail e bloqueio de duplicidades
│   ├── GeradorCodigo.gs          # Gerador de código hexadecimal único de 10 caracteres (sem colisão)
│   ├── EmissaoMensageria.gs      # Mesclagem Google Docs -> PDF -> Drive API -> Gmail API (incremental)
│   ├── SincronizacaoLGPD.gs      # Barreira de privacidade: espelha somente campos públicos permitidos
│   ├── Auditoria.gs              # Registro de logs em LOG_EXECUCAO_AUDITORIA e contadores do lote
│   └── WebApp.gs                 # Endpoint doGet() e função validarCertificado() (somente leitura)
├── web/
│   └── index.html                # Portal público responsivo (desktop/mobile) com proteção XSS (textContent)
├── sandbox/
│   ├── eventos.csv               # Massa fictícia de ações formativas (aba EVENTOS)
│   ├── emissoes_interna.csv      # Fila fictícia com cenários ENVIADO, PRONTO, PENDENTE, ERRO e DUPLICADO
│   ├── validacao_publica.csv     # Base pública sanitizada sem e-mails nem links do Drive
│   └── log_execucao_auditoria.csv# Exemplos de registros de trilha de auditoria
├── templates/
│   └── modelo_certificado_referencia.txt  # Texto base com marcadores <<Tag>> para criação no Google Docs
├── .gitignore
├── LICENSE
└── README.md
```

---

## 3. Segurança, Unicidade e Privacidade (LGPD)

* **Unicidade de códigos (`RNF03`):** o código hexadecimal de 10 dígitos (`[0-9A-F]{10}`) oferece $16^{10}$ (mais de 1,09 trilhão) de combinações possíveis, com checagem prévia de colisão em toda a base histórica e bloqueio de sobrescrita.
* **Barreira LGPD (`RNF01`):** a planilha `VALIDACAO_PUBLICA` recebe apenas `codigo_verificador`, `nome_participante`, `papel_evento`, `titulo_evento`, `carga_horaria`, `data_realizacao`, `data_emissao` e `status_certificado`. Campos como `email_destino`, `url_pdf_drive` e dados internos são bloqueados na sincronização.
* **Mitigação de XSS e injeção (`RNF02`):** a entrada do portal público é normalizada e validada por expressão regular estrita (`/^[0-9A-F]{10}$/`) no front-end e no servidor, e toda saída dinâmica na interface utiliza `textContent`.
* **Controle de cotas em nuvem (`RNF06`):** a emissão em lote interrompe preventivamente antes do limite de 6 minutos do Google Apps Script e retoma do próximo registro `PRONTO` sem reenvios duplicados.

## Acesso Rápido à Demonstração (Sandbox)
* **Portal Público de Validação (Web App):** [Acessar Portal Online](https://script.google.com/macros/s/AKfycby9GME_aZ2yYz90Si_qStZcU3qlWfaKB43kjMvv8xfVG54hpZIf_CzDuwhpHkCYL7EW/exec)
* **Códigos para teste rápido:** `A7F39C12E4` (Válido – Cursista) | `4B81D0E95A` (Válido – Formador) | `FFFF000099` (Inválido)

---

## 4. Como Executar o Ambiente Sandbox

### 4.1 Pré-visualização rápida do Portal Público (offline)
Basta abrir o arquivo `web/index.html` diretamente no navegador (Chrome, Edge, Firefox ou Safari):
* Teste um **código válido** do sandbox: `A7F39C12E4` ou `4B81D0E95A`.
* Teste um **código inexistente**: `FFFF000099`.

### 4.2 Implantação completa no Google Workspace (Google Sheets + Apps Script)
1. **Crie duas planilhas no Google Drive** (isolamento LGPD):
   * **Planilha Interna:** importe os arquivos `sandbox/eventos.csv`, `sandbox/emissoes_interna.csv` e `sandbox/log_execucao_auditoria.csv` nas abas `EVENTOS`, `EMISSOES_INTERNA` e `LOG_EXECUCAO_AUDITORIA`.
   * **Planilha Pública:** importe `sandbox/validacao_publica.csv` na aba `VALIDACAO_PUBLICA`.
2. **Crie o modelo de certificado no Google Docs** usando os marcadores definidos em `templates/modelo_certificado_referencia.txt`, crie uma pasta no Google Drive para os PDFs e preencha os IDs na aba `EVENTOS`.
3. Na Planilha Interna, acesse **Extensões → Apps Script**, adicione os arquivos da pasta `apps-script/` e o arquivo `web/index.html` (com o nome `index`).
4. Em `Config.gs`, preencha `PLANILHA_INTERNA_ID` e `PLANILHA_PUBLICA_ID` com os IDs das suas planilhas de teste.
5. Recarregue a planilha para exibir o menu **Automação Certificados** e execute na ordem:
   1. `1. Higienizar Dados e Verificar Duplicidades`
   2. `2. Gerar Códigos Hex (10 dígitos)`
   3. `3. Emitir PDFs e Enviar por E-mail`
   4. `4. Sincronizar Base Pública (LGPD)`

---

## 5. Cenários de Teste Contemplados no Sandbox

| Cenário | Registro de Teste (`sandbox/`) | Resultado Esperado |
| :--- | :--- | :--- |
| Higienização de nome | `  carlos eduardo   lima ` | Normalizado para `Carlos Eduardo Lima` e marcado `PENDENTE` |
| Validação de e-mail | `Lucas Henrique Souza` (`email-invalido`) | Marcado `ERRO E-MAIL` e registrado no log |
| Bloqueio de duplicidade | `Maria Clara Oliveira` repetida no `EVT-2026-01` | Marcada `DUPLICADO` sem gerar novo código |
| Consulta pública válida | `A7F39C12E4` | Exibe selo verde `CERTIFICADO AUTÊNTICO E VÁLIDO` + dados públicos |
| Consulta pública inválida | `FFFF000099` | Exibe alerta vermelho `CÓDIGO NÃO ENCONTRADO` |

---

## 6. Licença

Distribuído sob a licença MIT. Consulte o arquivo [LICENSE](LICENSE) para mais informações.
