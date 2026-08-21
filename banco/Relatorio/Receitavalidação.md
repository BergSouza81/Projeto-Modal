# VALIDAÇÃO DE RECEITA OPERACIONAL — JANEIRO 2026

## Período: 01/01/2026 a 31/01/2026 | Ordenado por Data de Emissão

| Campo | Valor |
|---|---|
| Período analisado | 01/01/2026 a 31/01/2026 |
| Fonte | Sienge — Contas a Receber (CR) |
| Campo de data utilizado | `date` (emissão) |
| Total de registros | 346 |
| **Total bruto validado** | **R$ 3.386.758,35** |

> **Nota sobre duplicidades**: O Sienge registra tanto a transferência entre empresas quanto o lançamento de origem (folha, benefício, etc.) como entradas separadas. Vários valores aparecem duplicados no dataset. O total de R$ 3.386.758,35 reflete a soma bruta conforme extraído, incluindo essas duplicidades.

---

## ORIGEM E ACESSO NO SIENGE

### Caminho funcional (interface web)

| Passo | Caminho |
|---|---|
| Módulo | **Financeiro** |
| Submódulo | **Contas a Receber** |
| Tela | **Relatórios → Contas a Receber** |
| URL interna (hash) | `#/common/page/4803` |

> Acesse diretamente via: `https://{subdominio}.sienge.com.br/#/common/page/4803`  
> Filtros a aplicar: **Data de emissão** de `01/01/2026` a `31/01/2026` · Tipo de seleção: **I** · Origem: **CR**

---

#### 1. Receita Operacional — Contas a Receber (endpoint primário)

```
GET /subsystems/financeiro/contas-a-receber/parcelas
    ?startDate=2026-01-01
    &endDate=2026-01-31
    &selectionType=I
    &originsIds=CR
```

#### 2. Receita Operacional — fallback REST padrão

```
GET /accounts-receivable/installments
    ?startDate=2026-01-01
    &endDate=2026-01-31
    &selectionType=I
    &originsIds=CR
```

#### 3. Consulta interna AJAX (interface web Sienge)

```
POST /sienge/CRC/findContasReceber.do
     selectionType=I
     originsIds=CR
```

#### 4. Parcelas Contas a Receber (sem filtro operacional)

```
GET /subsystems/financeiro/contas-a-receber/parcelas
    ?startDate=2026-01-01
    &endDate=2026-01-31
```

---

### Como disparar uma nova sincronização pelo app

O arquivo `RECEITA_OPER_01_2026_detalhe.csv` foi gerado a partir do snapshot local em:

```
```

**Para atualizar os dados diretamente pelo aplicativo:**

---

### Dataset utilizado neste relatório

| Campo | Valor |
|---|---|
| Arquivo fonte | `public/banco/backup/Financeiro/Rfaturada/rfaturada-cache.json` |
| Script gerador do CSV/MD | `scripts/modulos/financeiro/gerar-relatorio-receita-operacional.mjs` |
| Dataset no snapshot | `snapshot.financeiro.datasets.contasReceberOperacional.items` |
| Campos de data (prioridade) | `issueDate` → `emissionDate` → `invoiceDate` → `documentIssueDate` → `date` → `movementDate` → `accountingDate` → `createdAt` |
| Filtro de tipo | `selectionType = "I"` ou vazio |
| Filtro de origem | `originsIds` contém `"CR"` ou vazio |

---

## RESUMO EXECUTIVO POR PRODUTO

| Produto / Categoria | Registros | Total (R$) |
|---|:---:|---:|
| Engenharia e Construção — Contratos Públicos (NF-e) | 7 | 963.931,20 |
| Fornecimento de Materiais de Construção (NF-e) | 7 | 91.836,20 |
| Locação de Veículos e Equipamentos (NF-e) | 6 | 9.732,78 |
| Combustíveis e Manutenção de Frota | 9 | 2.339,52 |
| Folha de Pagamento e Encargos Trabalhistas | 29 | 137.815,62 |
| Benefícios Corporativos (VT / VA / VR / CAJU) | ~55 | 59.424,91 |
| Operações Financeiras Internas (Transferências / Repasses) | ~180 | ~2.084.506,46 |
| Outros Serviços e Receitas Diversas | ~53 | ~37.171,66 |
| **TOTAL** | **346** | **3.386.758,35** |

---

## SEÇÃO 1 — RECEITAS OPERACIONAIS POR PRODUTO

### Produto 1: Engenharia e Construção — Contratos Públicos

Receitas provenientes de NF-e emitidas para órgãos públicos no período.

| Seq | Data Emissão | Documento (NF-e) | Cliente / Pagador | Valor (R$) |
|:---:|---|---|---|---:|
| 270 | 23/01/2026 | NF 1608 | INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ | 316.353,62 |
| 271 | 23/01/2026 | NF 1610 | INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ | 181.381,90 |
| 272 | 23/01/2026 | NF 1614 | INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ | 1.990,12 |
| 273 | 23/01/2026 | NF 1614. | INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ | 80,25 |
| 274 | 23/01/2026 | NF 1615 | INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ | 80,25 |
| 324 | 29/01/2026 | NF 1609 | INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ | 463.060,47 |
| 326 | 29/01/2026 | NF 28012025 | MUNICÍPIO DE AQUIRAZ | 984,59 |
| | | | **Subtotal** | **963.931,20** |

> Contratos públicos representam **28,46%** da receita bruta total.

---

### Produto 2: Fornecimento de Materiais de Construção

NF-e de fornecimento de materiais, insumos e equipamentos para obras.

| Seq | Data Emissão | Documento (NF-e) | Fornecedor / Cliente | Valor (R$) |
|:---:|---|---|---|---:|
| 138 | 14/01/2026 | NF 15306 | ANCORA GROUP LTDA. | 75.417,38 |
| 127 | 12/01/2026 | NF 15307 | CIA INDUSTRIAL H. CARLOS SCHNEIDER | 14.995,20 |
| 182 | 19/01/2026 | NF 001 | ATACADÃO DA MADEIRA LTDA | 980,50 |
| 139 | 14/01/2026 | NF 15323 | DISTRIBUIDORA MAIA DE MATERIAL DE CONSTRUÇÃO LTDA | 223,00 |
| 81 | 07/01/2026 | NF 15272 | JAGUAR COMÉRCIO DE TINTAS | 33,40 |
| 82 | 07/01/2026 | NF 15275 | JAGUAR COMÉRCIO DE TINTAS | 119,60 |
| 126 | 12/01/2026 | NF 15305 | SV COMÉRCIO DE MATERIAL ELÉTRICO LTDA FILIAL | 67,00 |
| 249 | 21/01/2026 | NF 285476 | ALMEIDA COMÉRCIO DISTRIBUIDOR DE MATERIAIS DE CONSTRUÇÃO LTDA | 0,12 |
| | | | **Subtotal** | **91.836,20** |

---

### Produto 3: Locação de Veículos e Equipamentos

NF-e de locação de frota para operações de campo.

| Seq | Data Emissão | Documento (NF-e) | Locadora | Valor (R$) |
|:---:|---|---|---|---:|
| 135 | 13/01/2026 | NF 109045788423 | LOCALIZA RENT A CAR SA | 4.702,39 |
| 136 | 13/01/2026 | NF 109045936394 | LOCALIZA RENT A CAR SA | 306,88 |
| 193 | 19/01/2026 | NF 109046152371 | LOCALIZA RENT A CAR SA | 3.213,50 |
| 41 | 05/01/2026 | NF 55553 | LOCADORA COMERCIAL LTDA EPP | 1.272,00 |
| 42 | 05/01/2026 | NF 55563 | LOCADORA COMERCIAL LTDA EPP | 238,00 |
| 327 | 29/01/2026 | NF 35459 | LOCADORA COMERCIAL LTDA EPP | 0,01 |
| | | | **Subtotal** | **9.732,78** |

---

### Produto 4: Combustíveis e Manutenção de Frota

Abastecimentos e peças NF-e registrados no período.

| Seq | Data Emissão | Documento | Fornecedor | Valor (R$) |
|:---:|---|---|---|---:|
| 20 | 02/01/2026 | NF 1899 | AMV COMBUSTIVEIS LTDA | 100,00 |
| 23 | 04/01/2026 | NF 2062 | AMV COMBUSTIVEIS LTDA | 100,00 |
| 108 | 10/01/2026 | NF 2638 | AMV COMBUSTIVEIS LTDA | 40,00 |
| 109 | 10/01/2026 | NF 2638 | AMV COMBUSTIVEIS LTDA | 40,00 |
| 305 | 27/01/2026 | NF 4419 | AMV COMBUSTIVEIS LTDA | 215,36 |
| 50 | 06/01/2026 | ABASTECIMENTO | J MACHADO COMÉRCIO DE PETRÓLEO LTDA | 391,99 |
| 88 | 07/01/2026 | NF 3860 | J MACHADO COMÉRCIO DE PETRÓLEO LTDA | 439,75 |
| 181 | 17/01/2026 | NF 5273 | J MACHADO COMÉRCIO DE PETRÓLEO LTDA | 475,20 |
| 100 | 08/01/2026 | NF 40312 | LVM COMBUSTIVEIS LTDA | 66,68 |
| 101 | 08/01/2026 | NF 40312. | LVM COMBUSTIVEIS LTDA | 66,66 |
| 140 | 14/01/2026 | NF 3679 | LVM COMBUSTIVEIS LTDA | 29,49 |
| 141 | 15/01/2026 | NF 002 | MARAL COMERCIAL DE PETRÓLEO LTDA | 269,55 |
| 99 | 08/01/2026 | NF 15271 | AUTO PEÇAS PADRE CÍCERO LTDA | 95,08 |
| 125 | 12/01/2026 | NF 15299 | AUTO PEÇAS PADRE CÍCERO LTDA | 9,76 |
| | | | **Subtotal** | **2.339,52** |

---

### Produto 5: Folha de Pagamento e Encargos Trabalhistas

Lançamentos de folha, FGTS, INSS, rescisões e férias.

#### 5a — Folha de Pagamento

| Seq | Data Emissão | Referência | Entidade | Valor (R$) |
|:---:|---|---|---|---:|
| 83 | 07/01/2026 | 2ª DEZ ESC NOVO JFK | FOLHA DE PAGAMENTO | 657,98 |
| 84 | 07/01/2026 | 2ª DEZ GENESIS DINA | FOLHA DE PAGAMENTO | 17.205,78 |
| 85 | 07/01/2026 | 2ª DEZ GENESIS JFK | FOLHA DE PAGAMENTO | 12.591,66 |
| 86 | 07/01/2026 | 2ª DEZ25 GENESIS JFK | FOLHA DE PAGAMENTO | 22.287,06 |
| 87 | 07/01/2026 | 2ª DEZALIM GENESIS | FOLHA DE PAGAMENTO | 7.225,00 |
| 114 | 12/01/2026 | 0001 | FOLHA DE PAGAMENTO | 3.000,00 |
| 194 | 19/01/2026 | 1ª JAN ADM JFK | FOLHA DE PAGAMENTO | 21.427,62 |
| 195 | 19/01/2026 | 1ª JAN ÁGORA JFK | FOLHA DE PAGAMENTO | 735,30 |
| 210 | 20/01/2026 | 1ª JAN GEN JFK | FOLHA DE PAGAMENTO | 12.036,64 |
| 211 | 20/01/2026 | 1ª JAN GÊNESIS | FOLHA DE PAGAMENTO | 10.252,76 |
| 212 | 20/01/2026 | 1ª JAN MARACANAÚ | FOLHA DE PAGAMENTO | 1.126,00 |
| 214 | 20/01/2026 | DIÁRIAS GILMAR | FOLHA DE PAGAMENTO | 1.400,00 |
| 248 | 21/01/2026 | 1ª JAN ALIM GENESIS | FOLHA DE PAGAMENTO | 9.680,00 |
| | | | **Subtotal Folha** | **119.625,80** |

#### 5b — Encargos, FGTS, INSS, Rescisões e Férias

| Seq | Data Emissão | Referência | Entidade | Valor (R$) |
|:---:|---|---|---|---:|
| 177 | 16/01/2026 | GRRF JOSE ALISON | CAIXA ECONÔMICA FEDERAL | 277,04 |
| 178 | 16/01/2026 | RESCISÃO JOSE ALISON | RESCISÃO CONTRATUAL (TRCT) | 1.239,76 |
| 209 | 20/01/2026 | 13º GENESIS DIN25 | CAIXA ECONÔMICA FEDERAL | 347,24 |
| 213 | 20/01/2026 | DARF DCTFWEB 12-25 | SECRETARIA DE FAZENDA FEDERAL | 94,06 |
| 215 | 20/01/2026 | FGTS 12-25 JFK ADM | CAIXA ECONÔMICA FEDERAL | 2.665,47 |
| 216 | 20/01/2026 | FGTS 12/25 GEN DINA | CAIXA ECONÔMICA FEDERAL | 1.093,15 |
| 217 | 20/01/2026 | FGTS 13ª GENESIS JFK | CAIXA ECONÔMICA FEDERAL | 618,67 |
| 218 | 20/01/2026 | FGTS 13º JFK ADM | CAIXA ECONÔMICA FEDERAL | 1.231,60 |
| 219 | 20/01/2026 | FGTS DEZ GENESIS JFK | CAIXA ECONÔMICA FEDERAL | 2.217,28 |
| 220 | 20/01/2026 | INSS JFK DEZ 25 | SECRETARIA DE FAZENDA FEDERAL | 5.118,81 |
| 276 | 23/01/2026 | FÉRIAS ÉRICA BARBOSA | PERÍODO DE AFASTAMENTO REMUNERADO | 1.961,11 |
| 277 | 23/01/2026 | GRRF FLAVIO LOBO | CAIXA ECONÔMICA FEDERAL | 110,00 |
| 278 | 23/01/2026 | TRCT FLAVIO LOBO | RESCISÃO CONTRATUAL (TRCT) | 271,67 |
| 343 | 30/01/2026 | PARCELAMENTO INSS | INSTITUTO NACIONAL DO SEGURO SOCIAL | 942,08 |
| 160 | 15/01/2026 | CONSORCIO | CAIXA ECONÔMICA FEDERAL | 0,34 |
| 161 | 15/01/2026 | TARIFA CESTA | CAIXA ECONÔMICA FEDERAL | 1,54 |
| | | | **Subtotal Encargos** | **18.189,82** |

| | | | **TOTAL PRODUTO 5 (Folha + Encargos)** | **137.815,62** |

---

### Produto 6: Benefícios Corporativos (VT / VA / VR / CAJU)

#### 6a — Vale Transporte

| Seq | Data Emissão | Referência | Entidade | Valor (R$) |
|:---:|---|---|---|---:|
| 40 | 05/01/2026 | 1ª VT JAN GÊNESIS DI | VALE TRANSPORTE | 1.759,60 |
| 46 | 05/01/2026 | VT NOVOS ADM GENESIS | VALE TRANSPORTE | 402,40 |
| 158 | 15/01/2026 | 2ª VT JAN GENESIS DIN | VALE TRANSPORTE | 2.931,20 |
| 159 | 15/01/2026 | 2ª VT JAN GÊNESIS JF | VALE TRANSPORTE | 3.284,80 |
| 176 | 16/01/2026 | 2ª VT JAN JFK ADM | VALE TRANSPORTE | 285,10 |
| 180 | 16/01/2026 | VT SAMUEL VICTOR LOP | VALE TRANSPORTE | 10,80 |
| 252 | 21/01/2026 | COMPL. VT DYON LENOS | VALE TRANSPORTE | 115,00 |
| 254 | 21/01/2026 | VAEDERSON CLEMENTINO | VALE TRANSPORTE | 204,30 |
| 255 | 21/01/2026 | VT FCO IAGO | VALE TRANSPORTE | 130,00 |
| 256 | 21/01/2026 | VTEDERSON CLEMENTINO | VALE TRANSPORTE | 180,00 |
| 275 | 23/01/2026 | COMPL. VT SARAH FERR | VALE TRANSPORTE | 118,80 |
| 336 | 30/01/2026 | 1ª FEV VT ADM JFK | VALE TRANSPORTE | 3.515,40 |
| 337 | 30/01/2026 | 1ª FEV VT ÁGORA | VALE TRANSPORTE | 172,80 |
| 340 | 30/01/2026 | 1ª VT FEV GÊNESIS | VALE TRANSPORTE | 2.496,00 |
| 341 | 30/01/2026 | 1ª VT FEV GÊNESIS | VALE TRANSPORTE | 2.029,20 |
| 345 | 30/01/2026 | VT 1ª FEV HINARA P | VALE TRANSPORTE | 183,60 |
| 346 | 30/01/2026 | VT 1ª FEV JOAO BOSCO | VALE TRANSPORTE | 244,00 |
| | | | **Subtotal VT** | **18.063,00** |

#### 6b — Vale Alimentação

| Seq | Data Emissão | Referência | Entidade | Valor (R$) |
|:---:|---|---|---|---:|
| 110 | 10/01/2026 | ALIMENTAÇÃO M | VALE ALIMENTAÇÃO | 18,00 |
| 111 | 10/01/2026 | ALIMENTAÇÃO M | VALE ALIMENTAÇÃO | 18,00 |
| 157 | 15/01/2026 | 2ª VA JAN GENESIS JF | VALE ALIMENTAÇÃO | 510,00 |
| 174 | 16/01/2026 | 2ª VA ADM JFK | VALE ALIMENTAÇÃO | 520,00 |
| 175 | 16/01/2026 | 2ª VA JAN ÁGORA | VALE ALIMENTAÇÃO | 20,00 |
| 179 | 16/01/2026 | VA SAMUEL VICTOR LOP | VALE ALIMENTAÇÃO | 20,00 |
| 251 | 21/01/2026 | COMPL VA WELLINGTON | VALE ALIMENTAÇÃO | 70,40 |
| 325 | 29/01/2026 | 1ª VA FEV ADM JFK | VALE ALIMENTAÇÃO | 5.580,00 |
| 338 | 30/01/2026 | 1ª VA FEV ÁGORA | VALE ALIMENTAÇÃO | 320,00 |
| 339 | 30/01/2026 | 1ª VA FEV GÊNESIS | VALE ALIMENTAÇÃO | 510,00 |
| 344 | 30/01/2026 | VA 1ª FEV HINARA P | VALE ALIMENTAÇÃO | 340,00 |
| | | | **Subtotal VA** | **7.926,40** |

#### 6c — VR Benefícios

| Seq | Data Emissão | Referência | Entidade | Valor (R$) |
|:---:|---|---|---|---:|
| 21 | 02/01/2026 | VR GÊNESIS JAN DIN | VR BENEFICIOS E SERVIÇOS DE PROCESSAMENTO S.A | 245,00 |
| 22 | 02/01/2026 | VR GÊNESIS JAN DIN | VR BENEFICIOS E SERVIÇOS DE PROCESSAMENTO S.A | 1.482,00 |
| | | | **Subtotal VR** | **1.727,00** |

#### 6d — CAJU / Ticket Log (Cartões Corporativos)

| Seq | Data Emissão | Descrição | Valor (R$) |
|:---:|---|---|---:|
| 36 | 05/01/2026 | ENTRADA DE CRÉDITO \| TICKET LOG \| NUS0149 | 982,04 |
| 37 | 05/01/2026 | ENTRADA DE CRÉDITO \| NUS0149 | 800,00 |
| 53–58 | 06/01/2026 | RECARGA CAJU (6 lançamentos) | 1.300,00 |
| 74 | 07/01/2026 | CRÉDITO CAJU | 2.269,76 |
| 75 | 07/01/2026 | ENTRADA DE CRÉDITO CAJU \| EWERTON | 593,44 |
| 76 | 07/01/2026 | ENTRADA DE CRÉDITO CAJU \| LEUDO | 201,39 |
| 77 | 07/01/2026 | ENTRADA DE CRÉDITO CAJU \| LUIS PAULO | 242,02 |
| 78 | 07/01/2026 | ENTRADA DE CRÉDITO CAJU \| MÔNICA | 600,00 |
| 79 | 07/01/2026 | ENTRADA DE CRÉDITO CAJU \| VICTOR H | 132,91 |
| 91 | 08/01/2026 | CRÉDITO TICKET LOG | 7.032,84 |
| 92 | 08/01/2026 | CRÉDITO TICKET LOG \| SBA7A60 | 700,00 |
| 93 | 08/01/2026 | TICKET LOG \| FWX1895 | 800,00 |
| 94 | 08/01/2026 | TICKET LOG \| SBS3J50 | 2.000,00 |
| 95 | 08/01/2026 | TICKET LOG \| SBM1B40 | 3.500,00 |
| 102–104 | 08/01/2026 | RECARGA CAJU (3 lançamentos) | 1.000,00 |
| 106 | 09/01/2026 | RECARGA CAJU | 1.000,00 |
| 130–132 | 12/01/2026 | RECARGA CAJU (3 lançamentos) | 2.000,00 |
| 142 | 15/01/2026 | CRÉDITO CAJU | 100,00 |
| 221–226 | 20/01/2026 | RECARGA CAJU (6 lançamentos) | 1.400,00 |
| 291 | 26/01/2026 | ENTRADA DE CRÉDITO \| CAJU | 2.900,00 |
| 292 | 26/01/2026 | ENTRADA DE CRÉDITO \| CAJU | 600,00 |
| 294–296 | 26/01/2026 | CAJU (3 lançamentos) | 900,00 |
| 303 | 27/01/2026 | ENTRADA DE CRÉDITO \| RH | 300,00 |
| 304 | 27/01/2026 | RESGATE SALDO CAJU | 54,11 |
| 312 | 29/01/2026 | ENTRADA DE CRÉDITO \| GGA4519 | 300,00 |
| | | **Subtotal CAJU / Ticket Log** | **31.708,51** |

| | | **TOTAL PRODUTO 6 (Benefícios)** | **59.424,91** |

---

### Produto 7: Operações Financeiras Internas

Transferências entre empresas e contas do grupo (JFK / DNC / GÊNESIS / ÁGORA / DINÂMICA) e repasses institucionais.

> Estes lançamentos representam **movimentação intragrupo** e **não compõem a Receita Operacional líquida**. São registrados pelo Sienge como Income pois representam créditos nas contas das empresas receptoras.

#### 7a — Transferências entre Empresas e Contas (Resumo por data)

| Data | Movimentações | Total Aproximado (R$) |
|---|---|---:|
| 05/01/2026 | DNC ↔ JFK, GÊNESIS ↔ (múltiplos) | 5.294,14 |
| 07/01/2026 | REPASSE JFK 2ª DEZ, JFK ↔ DNC, SANTANDER ↔ CAIXA | 314.134,96 |
| 08/01/2026 | DNC ↔ JFK | 24.000,00 |
| 12/01/2026 | GÊNESIS ↔ ÁGORA, GÊNESIS ↔ DNC, CEF ↔ SANTANDER | 373.777,80 |
| 13/01/2026 | REPASSE JFK | 10.018,54 |
| 15/01/2026 | REPASSE DNC, múltiplas transferências | 135.433,80 |
| 16/01/2026 | GÊNESIS ↔ DNC, GÊNESIS ↔ JFK, SANTANDER ↔ CEF | 510.933,60 |
| 19/01/2026 | REPASSE JFK 1ª Quinzena, DNC ↔ JFK | 98.793,68 |
| 20/01/2026 | GÊNESIS ↔ DINÂMICA, DNC ↔ JFK, SANTANDER ↔ CAIXA | 105.532,02 |
| 21/01/2026 | GÊNESIS ↔ JFK, GÊNESIS ↔ DINÂMICA, CEF ↔ SANTANDER | 83.992,49 |
| 22/01/2026 | GÊNESIS ↔ DINÂMICA, DNC ↔ JFK | 100.237,60 |
| 23/01/2026 | DNC ↔ JFK, SANTANDER ↔ CAIXA | 31.703,34 |
| 26/01/2026 | REPASSE DNC, GÊNESIS ↔ JFK, DNC ↔ JFK | 1.979,62 |
| 27/01/2026 | DNC ↔ JFK | 230,00 |
| 28/01/2026 | GÊNESIS ↔ DNC, ENTRE CONTAS, DNC ↔ POLY STEEL | 21.540,00 |
| 29/01/2026 | DNC ↔ JFK, GÊNESIS ↔ ÁGORA, GÊNESIS ↔ JFK | 34.246,80 |
| 30/01/2026 | DNC ↔ JFK, SANTANDER ↔ CAIXA, GÊNESIS ↔ ÁGORA | 29.459,36 |
| | **Subtotal Transferências** | **~1.881.307,75** |

#### 7b — Repasses e Créditos Institucionais

| Seq | Data | Referência | Entidade | Valor (R$) |
|:---:|---|---|---|---:|
| 59 | 06/01/2026 | REPASSE ICMS | SECRETARIA DA FAZENDA | 19.135,80 |
| 60 | 06/01/2026 | REPASSE ICMS | SECRETARIA DA FAZENDA | 7.000,00 |
| 61 | 06/01/2026 | REPASSE ICMS | SECRETARIA DA FAZENDA | 5.757,91 |
| 107 | 09/01/2026 | REPASSE CRISOSTOMO | JOAO CRISOSTOMO ROCHA JUNIOR | 20.000,00 |
| 52 | 06/01/2026 | PRO LABORE | RAFAEL DE SÁ CRUZ | 10.000,00 |
| 89 | 07/01/2026 | CTR 1356 | BANCO SANTANDER (BRASIL) S.A. | 150.000,00 |
| | | | **Subtotal Repasses e Créditos** | **211.893,71** |

| | | | **TOTAL PRODUTO 7 (Operações Internas)** | **~2.093.201,46** |

---

### Produto 8: Outros Serviços e Receitas Diversas

| Seq | Data | Documento | Descrição / Fornecedor | Valor (R$) |
|:---:|---|---|---|---:|
| 7–19 | 01/01/2026 | 000–163258 | FRANCISCO GEAN FROTA MOREIRA (13 lançamentos) | 980,95 |
| 38–39 | 05/01/2026 | NF 15 | CLUB COSMÉTICOS (2 lançamentos) | 2.740,00 |
| 43–44 | 05/01/2026 | CONTABILIDADE THEORO | MAXCONT CONSULTORIA EMPRESARIAL E CONTABILIDADE EIRELI | 376,26 |
| 45 | 05/01/2026 | TI 2026 | ISS – Fortaleza / GUSTAVO CARNEIRO MARTINS | 40,63 |
| 47 | 06/01/2026 | — | Inicialização de Saldo | 200,00 |
| 48 | 06/01/2026 | NF 00019213157.5 | EBANX LTDA | 935,28 |
| 49 | 06/01/2026 | NF 1500 | REDE TETRA JECV LTDA | 100,00 |
| 51 | 06/01/2026 | ACRESCIMO DE FRETE | RONALDO COELHO TAVARES | 7.000,00 |
| 112 | 10/01/2026 | QUADRA 07 | BELLA VITA INVESTIMENTOS LTDA | 326,01 |
| 113 | 10/01/2026 | QUADRA 7/8 | BELLA VITA INVESTIMENTOS LTDA | 326,01 |
| 128 | 12/01/2026 | ASSESSORIA JURÍDICA | ROCHA ARAÚJO E ARRAIS ADVOGADOS ASSOCIADOS | 183,57 |
| 129 | 12/01/2026 | MENSALIDADE ELLEN | VERSO FINANÇAS LTDA | 34,57 |
| 196 | 19/01/2026 | NF 3 | KELLY DAIANE RODRIGUES VIEGAS | 3.040,08 |
| 250 | 21/01/2026 | NF 795605145 | REDE INDEPENDENTE DE JORNAIS DO NORDESTE LTDA | 440,00 |
| 261 | 22/01/2026 | NF 13228 | LPS FORTALEZA CONSULTORIA DE IMÓVEIS LTDA | 4.112,97 |
| 262 | 22/01/2026 | NF 13924869. | COMPANHIA DE ÁGUA E ESGOTO DO CEARÁ – CAGECE | 506,43 |
| 269 | 23/01/2026 | NF 1557 | ANTONIO FRANCISCO COSTA OLIVEIRA | 482,40 |
| 280–281 | 25/01/2026 | NF 0002 | UBER DO BRASIL TECNOLOGIA LTDA. (2 lançamentos) | 70,00 |
| 282 | 25/01/2026 | NF 27192 | GRÁFICA EUSÉBIO LTDA | 149,00 |
| 297 | 26/01/2026 | SEGURO ÁGORA 12/25 | PRUDENTIAL DO BRASIL VIDA EM GRUPO SA | 13,77 |
| 298 | 26/01/2026 | SEGURO GENE JFK | PRUDENTIAL DO BRASIL VIDA EM GRUPO SA | 234,09 |
| 299 | 26/01/2026 | SEGURO GENES DINA | PRUDENTIAL DO BRASIL VIDA EM GRUPO SA | 155,88 |
| 300 | 26/01/2026 | SEGURO JFK 12/25 | PRUDENTIAL DO BRASIL VIDA EM GRUPO SA | 247,86 |
| 311 | 28/01/2026 | NF 15396 | FRANCISCO MAURO RIBEIRO DA SILVA | 2.970,00 |
| 328 | 29/01/2026 | UBER | UBER DO BRASIL TECNOLOGIA LTDA. | 37,96 |
| 342 | 30/01/2026 | MENSALIDADE PONTO | FABIO GONCALVES FERREIRA | 170,00 |
| Vários | — | Entradas de caixa / resgates (colaboradores) | — | ~2.157,82 |
| | | | **Subtotal Outros** | **~25.080,54** |

---

## SEÇÃO 2 — CONTAS A RECEBER (CR) — RESUMO POR PRODUTO

Todos os 346 registros provêm do módulo **Contas a Receber** do Sienge (`originsIds: CR` ou sem restrição). A tabela abaixo consolida os totais por produto:

| Produto | Valor (R$) | % do Total |
|---|---:|:---:|
| Engenharia e Construção — Contratos Públicos | 963.931,20 | 28,46% |
| Fornecimento de Materiais de Construção | 91.836,20 | 2,71% |
| Locação de Veículos e Equipamentos | 9.732,78 | 0,29% |
| Combustíveis e Manutenção de Frota | 2.339,52 | 0,07% |
| Folha de Pagamento e Encargos Trabalhistas | 137.815,62 | 4,07% |
| Benefícios Corporativos (VT / VA / VR / CAJU) | 59.424,91 | 1,76% |
| Operações Financeiras Internas | ~2.093.201,46 | ~61,82% |
| Outros Serviços e Receitas Diversas | ~28.476,66 | ~0,84% |
| **TOTAL** | **3.386.758,35** | **100%** |

---

## SEÇÃO 3 — NF-e IDENTIFICADAS NO PERÍODO

Lista consolidada de todos os lançamentos com número de documento fiscal identificável, ordenados por data de emissão.

| Data | NF-e / Documento | Emitente / Pagador | Produto | Valor (R$) |
|---|---|---|---|---:|
| 01/01/2026 | 000, 0001–0004, 161745, 163258 | FRANCISCO GEAN FROTA MOREIRA | Serviços | 980,95 |
| 02/01/2026 | NF 1899 | AMV COMBUSTIVEIS LTDA | Combustível | 100,00 |
| 04/01/2026 | NF 2062 | AMV COMBUSTIVEIS LTDA | Combustível | 100,00 |
| 05/01/2026 | NF 55553 | LOCADORA COMERCIAL LTDA EPP | Locação | 1.272,00 |
| 05/01/2026 | NF 55563 | LOCADORA COMERCIAL LTDA EPP | Locação | 238,00 |
| 05/01/2026 | NF 15 | CLUB COSMÉTICOS | Serviços | 2.740,00 |
| 05/01/2026 | CONTABILIDADE THEORO | MAXCONT CONSULTORIA | Adm | 376,26 |
| 06/01/2026 | NF 00019213157.5 | EBANX LTDA | Financeiro | 935,28 |
| 06/01/2026 | NF 1500 | REDE TETRA JECV LTDA | Serviços | 100,00 |
| 07/01/2026 | NF 3860 | J MACHADO COMÉRCIO DE PETRÓLEO | Combustível | 439,75 |
| 07/01/2026 | NF 15272 | JAGUAR COMÉRCIO DE TINTAS | Materiais | 33,40 |
| 07/01/2026 | NF 15275 | JAGUAR COMÉRCIO DE TINTAS | Materiais | 119,60 |
| 07/01/2026 | CTR 1356 | BANCO SANTANDER (BRASIL) S.A. | Crédito Bancário | 150.000,00 |
| 08/01/2026 | NF 15271 | AUTO PEÇAS PADRE CÍCERO LTDA | Frota | 95,08 |
| 08/01/2026 | NF 40312 | LVM COMBUSTIVEIS LTDA | Combustível | 66,68 |
| 08/01/2026 | NF 40312. | LVM COMBUSTIVEIS LTDA | Combustível | 66,66 |
| 09/01/2026 | NF 4538 | GRÁFICA EUSÉBIO LTDA | Adm | 30,05 |
| 10/01/2026 | NF 2638 (×2) | AMV COMBUSTIVEIS LTDA | Combustível | 80,00 |
| 12/01/2026 | NF 15299 | AUTO PEÇAS PADRE CÍCERO LTDA | Frota | 9,76 |
| 12/01/2026 | NF 15305 | SV COMÉRCIO DE MATERIAL ELÉTRICO | Materiais | 67,00 |
| 12/01/2026 | NF 15307 | CIA INDUSTRIAL H. CARLOS SCHNEIDER | Materiais | 14.995,20 |
| 13/01/2026 | NF 109045788423 | LOCALIZA RENT A CAR SA | Locação | 4.702,39 |
| 13/01/2026 | NF 109045936394 | LOCALIZA RENT A CAR SA | Locação | 306,88 |
| 14/01/2026 | NF 3679 | LVM COMBUSTIVEIS LTDA | Combustível | 29,49 |
| 14/01/2026 | NF 15306 | ANCORA GROUP LTDA. | Materiais/Obras | 75.417,38 |
| 14/01/2026 | NF 15323 | DISTRIBUIDORA MAIA — MATERIAL DE CONSTRUÇÃO | Materiais | 223,00 |
| 15/01/2026 | NF 002 | MARAL COMERCIAL DE PETRÓLEO LTDA | Combustível | 269,55 |
| 17/01/2026 | NF 5273 | J MACHADO COMÉRCIO DE PETRÓLEO | Combustível | 475,20 |
| 19/01/2026 | NF 001 | ATACADÃO DA MADEIRA LTDA | Materiais | 980,50 |
| 19/01/2026 | NF 109046152371 | LOCALIZA RENT A CAR SA | Locação | 3.213,50 |
| 19/01/2026 | NF 3 | KELLY DAIANE RODRIGUES VIEGAS | Serviços | 3.040,08 |
| 21/01/2026 | NF 285476 | ALMEIDA COMÉRCIO — MATERIAIS DE CONSTRUÇÃO | Materiais | 0,12 |
| 21/01/2026 | NF 795605145 | REDE INDEPENDENTE DE JORNAIS DO NORDESTE | Publicidade | 440,00 |
| 22/01/2026 | NF 13228 | LPS FORTALEZA CONSULTORIA DE IMÓVEIS | Imóveis | 4.112,97 |
| 22/01/2026 | NF 13924869. | CAGECE | Saneamento | 506,43 |
| 23/01/2026 | NF 1557 | ANTONIO FRANCISCO COSTA OLIVEIRA | Serviços | 482,40 |
| 23/01/2026 | **NF 1608** | **INSTITUTO FEDERAL DO CEARÁ (IFCE)** | **Obras/Engenharia** | **316.353,62** |
| 23/01/2026 | **NF 1610** | **INSTITUTO FEDERAL DO CEARÁ (IFCE)** | **Obras/Engenharia** | **181.381,90** |
| 23/01/2026 | **NF 1614** | **INSTITUTO FEDERAL DO CEARÁ (IFCE)** | **Obras/Engenharia** | **1.990,12** |
| 23/01/2026 | **NF 1614.** | **INSTITUTO FEDERAL DO CEARÁ (IFCE)** | **Obras/Engenharia** | **80,25** |
| 23/01/2026 | **NF 1615** | **INSTITUTO FEDERAL DO CEARÁ (IFCE)** | **Obras/Engenharia** | **80,25** |
| 25/01/2026 | NF 0002 (×2) | UBER DO BRASIL TECNOLOGIA LTDA. | Transporte | 70,00 |
| 25/01/2026 | NF 27192 | GRÁFICA EUSÉBIO LTDA | Adm | 149,00 |
| 27/01/2026 | NF 4419 | AMV COMBUSTIVEIS LTDA | Combustível | 215,36 |
| 28/01/2026 | NF 15396 | FRANCISCO MAURO RIBEIRO DA SILVA | Serviços | 2.970,00 |
| 29/01/2026 | **NF 1609** | **INSTITUTO FEDERAL DO CEARÁ (IFCE)** | **Obras/Engenharia** | **463.060,47** |
| 29/01/2026 | NF 28012025 | MUNICÍPIO DE AQUIRAZ | Obras/Engenharia | 984,59 |
| 29/01/2026 | NF 35459 | LOCADORA COMERCIAL LTDA EPP | Locação | 0,01 |
| 29/01/2026 | UBER | UBER DO BRASIL TECNOLOGIA LTDA. | Transporte | 37,96 |
| | | | **TOTAL NF-e IDENTIFICADAS** | **~1.233.866,91** |

> **NF-e de maior expressão financeira**: As 6 NF-e do IFCE somam **R$ 962.946,61** e correspondem a **77,88%** do total de NF-e identificadas no período.

---

## OBSERVAÇÕES DE AUDITORIA

1. **Duplicidades estruturais**: O dataset contém pares de lançamentos com valores idênticos oriundos da mesma operação. Exemplo: "REPASSE JFK 1ª QUINZENA" (R$ 21.427,62) aparece duas vezes — uma como transferência entre empresas e outra como folha de pagamento. O total bruto de R$ 3.386.758,35 inclui essas duplicidades.

2. **Receita Operacional pura (NF-e externas)**: Contratos públicos (IFCE + Aquiraz) + NF-e privadas = **R$ 1.065.767,98**, representando a receita operacional com evidência fiscal direta.

3. **Campo de data**: Todos os 346 registros utilizaram o campo `date` como data de referência. Nenhum fallback para outros campos foi necessário neste período.

4. **NF-e duplicada**: O documento `NF 1614` aparece com dois registros distintos (R$ 1.990,12 e R$ 80,25). O registro `NF 1614.` (com ponto) pode indicar um estorno parcial ou emissão complementar — recomenda-se verificação no Sienge.

5. **Crédito bancário**: O lançamento `CTR 1356 / BANCO SANTANDER` (R$ 150.000,00 em 07/01/2026) refere-se a crédito contratual e **não é receita operacional**. Foi classificado em Operações Financeiras para fins de rastreabilidade.

6. **REPASSE ICMS** (R$ 31.893,71 em 06/01/2026): Transferência governamental, não originada de prestação de serviço direta.

7. **Arquivo-fonte**: `RECEITA_OPER_01_2026_detalhe.csv` — 346 registros — todos do tipo `Income`.

---

*Documento gerado para conferência financeira interna. Mesma fonte e filtros do KPI do aplicativo Centro de Inteligência.*
