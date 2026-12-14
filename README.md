# Sistema de Emissão em Lote e Validação Pública de Certificados em Nuvem

![Google Apps Script](https://img.shields.io/badge/Google%20Apps%20Script-4285F4?style=flat&logo=google&logoColor=white)
![Google Sheets](https://img.shields.io/badge/Google%20Sheets-34A853?style=flat&logo=googlesheets&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![LGPD](https://img.shields.io/badge/Privacidade-LGPD%20Compliant-004AAD?style=flat)

Solução *serverless* de baixo custo desenvolvida no âmbito do **Projeto Integrador (AS0130GE – 2026.2)** do curso de **Análise e Desenvolvimento de Sistemas (EAD)** do **Centro Universitário Mário Pontes Jucá (UMJ)**. O sistema automatiza a geração em lote de certificados em PDF, o envio por e-mail e a validação pública de autenticidade via código verificador, modelado para a rotina de um setor de formação continuada de uma rede pública municipal de ensino.

> **Nota de Privacidade e Conformidade com a LGPD (Lei nº 13.709/2018):**
> Este repositório opera exclusivamente em **ambiente *sandbox* de demonstração acadêmica**. Todos os nomes, endereços de e-mail (`@exemplo.org`), códigos verificadores, eventos, modelos visuais e arquivos CSV presentes neste projeto são **100% fictícios e anonimizados**, sem exposição de CPFs, dados reais de servidores, credenciais ou identificadores reais de pastas/planilhas do Google Drive.

---

## Acesso Rápido à Demonstração (Sandbox)

* **Portal Público de Validação (Web App):** [Acessar Portal Online]([https://script.google.com/macros/s/AKfycby9GME_aZ2yYz90Si_qStZcU3qIWfaKB43kjMvv8xfVG54hpZIf_CzDuwhpHkCYL7EW/exec])
* **Códigos para teste rápido:**
  * `A7F39C12E4` — Certificado **Válido** (Cursista)
  * `4B81D0E95A` — Certificado **Válido** (Formador)
  * `FFFF000099` — Certificado **Inválido / Não encontrado**

---

## 1. Arquitetura em Três Camadas

A arquitetura adota separação física entre dados administrativos e dados consultáveis publicamente, aplicando o princípio da minimização de dados (LGPD):

1. **Camada de Dados (Google Sheets + Google Drive)**
   * **Base Interna:** armazena o cadastro de eventos (`EVENTOS`), a lista completa de participantes com e-mail, status de processamento, URL do PDF e carimbo de emissão. Acesso restrito à equipe gestora.
   * **Base Pública Sanitizada:** recebe apenas os metadados mínimos necessários para verificação (`codigo_verificador`, `nome_participante`, `papel_evento`, `titulo_evento`, `carga_horaria`, `data_realizacao` e `status`), sem e-mails ou dados sensíveis.
   * **Repositório de Arquivos (Google Drive):** guarda o template anonimizado e os certificados finais em formato PDF.

2. **Camada de Processamento e Automação (Google Apps Script)**
   * Higienização automática de registros (padronização de capitalização, validação de formato de e-mail e detecção de duplicidades).
   * Geração de código verificador alfanumérico único por certificado.
   * Mesclagem automática com suporte nativo a templates em **Google Slides** (`SlidesApp`) e **Google Docs** (`DocumentApp`), exportação para PDF, disparo de e-mails e sincronização com a Base Pública.

3. **Camada de Apresentação e Consulta Pública (Web App – HTML5/CSS3/JS)**
   * Interface web responsiva para consulta pública de autenticidade sem necessidade de autenticação Google.
   * Exibição clara de status (**Válido** ou **Não localizado**) com proteção contra consultas vazias ou malformadas.

---

## 2. Estrutura do Repositório

```text
certificados-nuvem-umj/
├── apps-script/
│   ├── Config.gs                          # Constantes globais e IDs genéricos (sandbox)
│   ├── EmissaoMensageria.gs               # Geração de PDF (Slides/Docs), envio de e-mail e sincronização
│   └── ...                                # Módulos de menu, higienização e endpoint do Web App
├── sandbox/
│   ├── eventos.csv                        # Massa fictícia de eventos formativos
│   └── ...                                # Massas fictícias da base interna e base pública sanitizada
├── templates/
│   ├── modelo_certificado_preview.png     # Pré-visualização visual do modelo anonimizado
│   └── modelo_certificado_referencia.txt  # Referência textual com todos os marcadores dinâmicos
├── web/
│   └── index.html                         # Interface responsiva do Portal Público de Validação
├── LICENSE                                # Licença MIT
└── README.md                              # Documentação técnica do projeto
```

---

## 3. Modelo de Certificado e Marcadores Dinâmicos

O layout utilizado no ambiente *sandbox* foi totalmente anonimizado (sem brasões oficiais, CNPJs, assinaturas pessoais ou dados reais) e inclui o bloco de autenticidade online no rodapé:

![Pré-visualização do Modelo de Certificado (Sandbox)](templates/modelo_certificado_preview.png)

Os marcadores abaixo (também listados em `templates/modelo_certificado_referencia.txt`) são substituídos automaticamente durante a geração do PDF:

| Marcador | Origem | Descrição |
| :--- | :--- | :--- |
| `<<Nome>>` | Base Interna | Nome completo do participante |
| `<<Papel>>` | Base Interna | Papel exercido na ação (`Cursista`, `Formador`, `Palestrante`) |
| `<<Evento>>` | Aba `EVENTOS` | Título oficial da ação de formação continuada |
| `<<Data>>` | Aba `EVENTOS` | Data de realização da formação |
| `<<CargaHoraria>>` | Aba `EVENTOS` | Carga horária total certificada |
| `<<Codigo>>` | Apps Script | Código verificador único gerado na emissão |
| `<<UrlValidacao>>` | `Config.gs` | Endereço do Portal Público de Validação |

---

## 4. Guia de Implantação (Ambiente Sandbox)

### 4.1. Preparação no Google Drive e Google Sheets
1. Crie uma pasta no Google Drive para receber o ambiente *sandbox* (ex.: `PI_UMJ_Sandbox_Certificados`) e uma subpasta para armazenar os PDFs gerados.
2. Crie duas planilhas no Google Sheets:
   * **Planilha Interna:** importe os arquivos de eventos (`sandbox/eventos.csv`) e participantes fictícios.
   * **Planilha Pública Sanitizada:** importe a estrutura da base de validação pública (sem e-mails).

### 4.2. Configuração do Template do Certificado
1. Crie um modelo no **Google Slides** (ou **Google Docs**) seguindo o layout de `templates/modelo_certificado_preview.png` e os marcadores de `templates/modelo_certificado_referencia.txt`.
2. Copie o **ID do arquivo** na URL do Google Drive (`/d/ID_DO_TEMPLATE/edit`) e informe-o na coluna `id_template_doc` da aba `EVENTOS`.
3. Copie o **ID da pasta de PDFs** e informe-o na coluna `id_pasta_drive` da aba `EVENTOS`.

### 4.3. Implantação do Google Apps Script e do Web App
1. Na **Planilha Interna**, abra **Extensões → Apps Script**.
2. Copie os arquivos da pasta `apps-script/` e o arquivo `web/index.html` para o editor do Apps Script.
3. Em `Config.gs` (**apenas no editor do Apps Script — nunca faça commit de IDs reais no GitHub**), preencha:
   * `ID_PLANILHA_INTERNA`
   * `ID_PLANILHA_PUBLICA`
   * `URL_PORTAL_VALIDACAO`
4. Clique em **Implantar → Nova implantação → App da Web**:
   * **Executar como:** `Eu` (conta proprietária do *sandbox*).
   * **Quem pode acessar:** `Qualquer pessoa`.
5. Atualize `URL_PORTAL_VALIDACAO` com o link `/exec` gerado e execute o fluxo pelo menu customizado na planilha.

---

## 5. Máquina de Estados e Regras de Controle

Para garantir idempotência (evitar reenvios duplicados) e rastreabilidade durante a emissão em lote, cada registro na Base Interna transita entre os seguintes estados:

| Status | Significado | Ação do Sistema |
| :--- | :--- | :--- |
| `PENDENTE` | Registro recém-importado | Aguarda execução da rotina de higienização e validação |
| `PRONTO` | Dados válidos e sem duplicidade | Elegível para geração de PDF, código verificador e envio |
| `ENVIADO` | PDF gerado, salvo e enviado | Ignorado em novas execuções em lote (idempotência) |
| `DUPLICADO` | Participante repetido no mesmo evento | Bloqueado automaticamente para evitar emissão em dobro |
| `ERRO E-MAIL` | Endereço de e-mail inválido ou ausente | Sinalizado para revisão manual sem interromper o lote |

---

## 6. Tecnologias Utilizadas

* **Backend / Automação:** Google Apps Script (V8 Runtime – `SpreadsheetApp`, `DriveApp`, `SlidesApp`, `DocumentApp`, `MailApp`, `HtmlService`).
* **Armazenamento:** Google Sheets e Google Drive.
* **Frontend (Portal de Validação):** HTML5, CSS3 e JavaScript (Vanilla).
* **Versionamento:** Git e GitHub (commits semânticos).

---

## 7. Autor e Licença

* **Autor:** Igor Jorge da Silva Santos
* **Curso:** Análise e Desenvolvimento de Sistemas (EAD) – 6º Semestre (2026.2)
* **Instituição:** Centro Universitário Mário Pontes Jucá (UMJ) – Maceió/AL
* **Disciplina:** Projeto Integrador (AS0130GE)

Este projeto é distribuído sob a licença **MIT**. Consulte o arquivo [`LICENSE`](LICENSE) para mais detalhes.
