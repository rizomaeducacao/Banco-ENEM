# ENEM — base aberta de questões e psicometria

[Consultar dados com IA](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/ia) · [Índice llms.txt](llms.txt) · [Hospedagem independente no cPanel/VPS](HOSPEDAGEM.md)

[Portal do professor](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/) · [Banco de questões clássico](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/banco) · [Versão tipográfica](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/internacional) · [Aprendizagem](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/aprendizagem) · [Guia de API e MCP](INTEGRACAO.md) · [Cobertura por ano](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/integrar#cobertura)

> **Branch de desenvolvimento v2 (`codex/microdados-v2`)**. Os JSONs antigos em `dados/questoes/2023` são **dados de exemplo de uma amostra**, não estimativas nacionais. Não os utilizar para conclusões psicométricas; preservados apenas para compatibilidade com o protótipo anterior. A v2 usa o código oficial do item, a versão do caderno e o gabarito conferido por registro.

## Planejar uma prova por texto ou voz

[Abra as sugestões de questões](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/banco?tela=prova&planejar=1) e escreva ou dite “Quero seis questões de Geografia sobre urbanização e migrações, com leitura de mapas”. Confira os motivos, leia os enunciados e adicione as questões que fizerem sentido para sua turma.

Use **Vincular BNCC** na questão ou no **Mapa da prova**. Pesquise pelo código, por palavras do texto ou pelo ano escolar. Os vínculos que você salvar também aparecem na [análise por habilidade da BNCC](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/aprendizagem?aba=bncc). [Veja o passo a passo e a fonte dos dados](APRENDIZAGEM.md#planejar-por-texto-ou-voz).

## Fichas e acompanhamento da aprendizagem

Em [Minha prova](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/banco?tela=prova), confira o **Mapa da prova** antes de exportar. Ele mostra quantas questões cobrem cada conteúdo e habilidade, onde aparecem e qual é a dificuldade média. Você pode marcar habilidades em lote ou por questão e baixar o mapa em TSV.

Abra a aba **Descritores** em qualquer questão para cadastrar o principal, os secundários e os pesos de A a E para cada descritor e habilidade. Os pesos admitem valores decimais entre −1 e +1. As fichas começam em branco. A habilidade oficial aparece como referência. É possível guardar as fichas no navegador e propor revisões públicas no GitHub.

Em **Minha prova**, use **Analisar respostas da prova** para digitar ou importar dados da turma. O painel acompanha acertos, histórico, evidências por descritor e habilidade e estimativas exploratórias de proficiência. Selecione um estudante para simular a próxima resposta. [Experimente com dados fictícios](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/aprendizagem?aba=habilidades&exemplo=1). As respostas ficam no dispositivo. Consulte o [guia do professor e da revisão](APRENDIZAGEM.md) para saber como interpretar os resultados, fazer backup e publicar correções.

## Pipeline v2

```bash
python -m pip install -r requirements-data.txt
export PYTHONPATH=src

# Testes automatizados (fixtures sintéticas, sem dados pessoais)
python -m unittest discover -s tests -v

# Download, processamento integral e validação por edição
python -m enem_v2 extrair --ano 2023 --saida output/v2
python -m enem_v2 validar --ano 2023 --saida output/v2 --exigir-inep

# Alternativa: pacote local já baixado (proveniência local, requer validação)
python -m enem_v2 extrair --ano 2025 --zip /caminho/microdados_enem_2025.zip
```

O workflow **ENEM v2 - Extrair microdados oficiais** usa máquinas do GitHub Actions. Na branch de desenvolvimento roda inicialmente 2023 e 2025 (esquemas antes/depois da separação dos resultados). Se ambos os pilotos forem aprovados, as demais edições começam automaticamente (até três em paralelo). A opção `historico` no disparo manual também permite todas as 17 edições. Cada job usa apenas um pacote, lê CSV em lotes e conserva somente resultados agregados; nenhum microdado individual vai para o repositório. Os artefatos são mantidos por 14 dias; as edições que passam pela validação são preservadas na branch `data/microdados-v2`, sem alterar `main` nem o site principal. As que exigem revisão ficam fora da base publicada.

### Exportações v2

- `output/v2/indice.json`: edições e estado de validação.
- `output/v2/{ano}/manifest.json`: origem, SHA-256, cobertura, inconsistências.
- `output/v2/{ano}/indice.json`: catálogo por área e código de item.
- `output/v2/{ano}/{area}/{id}.json`: item, parâmetros A/B/C oficiais, posição em cada caderno, contagens e séries empíricas (1, 5, 10, 25 e 50 pontos).
- `itens.csv`, `curvas.csv.gz`, `posicoes.csv.gz`: exportações em massa por ano.

A proficiência 729, por exemplo, corresponde ao intervalo [729,730). O denominador da curva inclui A–E, branco e dupla marcação; item não apresentado é excluído. Faixas com menos de 30 apresentações são suprimidas. As curvas observadas não são calculadas por meio do parâmetro C: são frequências diretamente contadas. A CCI usa a escala latente (nota−500)/100.

Veja a [metodologia e os critérios de qualidade](docs/metodologia-v2.md). Os campos de conteúdo textual e imagens ficarão pendentes até a vinculação conferida dos PDFs; não serão preenchidos por inferência.

---

## Protótipo legado (referência, não usar como base integral)


Repositório público que consolida os microdados abertos do ENEM (INEP) em uma
base por questão, com site clicável (GitHub Pages) e API JSON (Cloudflare Worker).

## O que cada questão tem (`dados/questoes/{ano}/{area}/{n}.json`)

| Campo | Descrição |
|---|---|
| `numero_na_prova`, `co_item` | número no caderno e código oficial do item |
| `comando`, `texto_base`, `alternativas`, `gabarito` | enunciado (alimentado à parte — o INEP não publica texto nos microdados) |
| `imagem.url_publica` / `imagem.arquivo_local` | link permanente na internet + caminho local no zip |
| `tri` | parâmetros TRI oficiais do INEP (a=discriminação, b=dificuldade, c=chute) |
| `proporcao_alternativas` | % de todos os candidatos que marcaram cada alternativa |
| `proficiencia` | bins de proficiência com % de cada alternativa dentro do bin (curva estilo AIO) |

## Como alimentar

```bash
pip install -r requirements.txt

# 1. baixa microdados do INEP e extrai
python src/download_microdados.py --ano 2023

# 2. coloca o ITENS_PROVA_2023.csv oficial em dados_itens/2023/
# 3. gera os JSONs por questão
python src/gerar_questoes.py --ano 2023

# 4. (opcional) preenche comando/texto/alternativas/imagem em cada JSON
# 5. gera/atualiza o índice
python -c "import json,glob; i={}; [i.setdefault(str((q:=json.load(open(f)))['ano']),{}).setdefault(q['area'],[]).append(q['numero_na_prova']) for f in glob.glob('dados/questoes/*/*/*.json')]; json.dump(i, open('dados/questoes/indice.json','w'), ensure_ascii=False)"
```

Análise agregada (proporções, TRI estimado, gráficos PNG): `python src/main.py --ano 2023`

## Protótipo anterior no GitHub Pages

`site/` é estático e o deploy é automático pelo workflow `.github/workflows/pages.yml`.
URL depois do push: `https://rizomaeducacao.github.io/ENEM/`

## API do protótipo anterior

`api/worker.js` faz proxy dos JSONs hospedados neste repositório:

```
GET /indice                              → índice completo
GET /questao?ano=2023&area=CH&n=80       → uma questão (JSON)
GET /questoes?ano=2023&area=CH           → todas as questões da área
```

Deploy: Cloudflare Dashboard → Workers → colar o código de `api/worker.js`.

## Fonte

Microdados oficiais e públicos do INEP: [dados abertos do ENEM](https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/microdados/enem)
(dados anonimizados, validados pela ANPD). A partir de 2024 o INEP separa
participantes e resultados sem chave de ligação (LGPD).

## V2 — Portal, API e catálogo de referência

- O portal responsivo está em `site/v2/`. Serve arquivos JSON estáticos da branch
  de dados e diferencia edições validadas do catálogo preliminar. Não depende de
  backend para mostrar curvas, TRI, contagens ou consultar nota/faixa.
- A API publicada está em `api/v2-worker.js`. Veja as rotas
  e exemplos em [API v2](docs/api-v2.md).
- Para download das 17 tabelas preliminares de metadados:
  [CSV consolidado](dados/v2-referencia/catalogo.csv) e [manifesto de fontes](dados/v2-referencia/indice.json).
  São 7.308 itens/variantes, dos quais 7.209 têm A/B/C; esses números se referem
  às cópias públicas de referência, não garantem integralidade dos resultados.
- A execução de 2023 foi integralmente validada (3.933.955 registros; cobertura
  de mapeamento 100% nas quatro áreas; 378 itens com estatísticas).
  Em 2025 (4.810.772 registros), a cobertura aproximada de 98,07% requer
  investigação de códigos de caderno ausentes do catálogo. Essa edição não é
  promovida como integral; o workflow de histórico independente processa as
  demais edições sem depender dessa revisão.

## Conteúdo dos cadernos

`src/enem_v2/booklet.py` inventaria os PDFs oficiais e extrai rascunhos
textuais, alternativas, imagens/recortes e posições. O vínculo só é proposto
quando o vetor inteiro de gabarito corresponde a um único conjunto ordenado
de itens. A etapa de publicação em `scripts/publicar_questoes.py` admite blocos com pelo menos 40 respostas da fonte e 39 concordâncias, exige um vetor vencedor único de IDs e confere o gabarito de cada item publicado. Valida também o código de prova e a posição contra os dados oficiais. A prévia, o texto normalizado e a imagem do recorte ficam em `dados/v2-conteudo/publicados` no ramo de conteúdo. Os recortes e a separação entre texto-base, comando e alternativas exigem revisão antes de aplicar a prova.

```bash
PYTHONPATH=src python -m enem_v2.booklet --anos 2023 2025 --saida output/cadernos --piloto --rascunhos output/rascunhos
```

### Auditoria de cadernos concluída

Inventário oficial de [485 PDFs de provas e 341 gabaritos](dados/v2-cadernos/indice.json), de 2009 a 2026. Foram detectadas 370 ocorrências nos dois pilotos azuis de cada edição; 350 referências de item foram conferidas pela posição oficial e gabarito. O portal oferece link direto à página do PDF quando o vínculo existe. O conteúdo literal continua em revisão.

### Portal do professor (v2)

**Acesso público:** https://banco-enem-professor.dimpledsequoia16.chatgpt.site

A interface em `site/v2/` usa os JSON agregados do INEP e os vínculos
de conteúdo conferidos por vetor de gabaritos. O professor pode comparar
as curvas observadas por alternativa e a CCI teórica, selecionar e ordenar
itens, editar localmente os campos e gerar DOCX, PDF, TXT, TSV e SQLite.
Os itens sem texto completo ficam identificados como pendentes; não são
inventados enunciados ou frequências. A média de b na escala ENEM é um
indicador de dificuldade, não uma nota TRI de aluno.

**Build e desenvolvimento:** Node 22+, Python 3.12+, fontes DejaVu,
`npm install`, `npm test`, `npm run build`, `python -m http.server 8000
--directory dist`. Abra `http://localhost:8000/v2/`. Os dados são lidos
dos branches públicos `data/microdados-v2`, `content/microdados-v2` e
`codex/microdados-v2` (catálogo e cadernos). As dependências de exportação
ficam no build, em `v2/vendor/`, com seus avisos de licença.

DOCX tem texto, alternativas e figuras editáveis, exceto recortes
fac-similares; PDF é um arquivo real, com fonte equivalente incorporada.
Cópia rica para editores de texto depende do suporte do navegador.
A seleção e as correções ficam armazenadas no dispositivo. Os TSV do
pacote conservam a ordem, IDs, parâmetros, contagens, denominadores e
gabarito. O modelo de respostas possui somente o cabeçalho. O pacote também contém `prova.json` para abrir a mesma seleção no painel em outro dispositivo.

A rotina `ENEM v2 - Portal do professor` testa o site e gera um artefato
estático para hospedagem. A etapa opcional de publicação usa GitHub Pages quando habilitado nas configurações do repositório. O portal público usa esses arquivos em conjunto com a API e o servidor MCP.


#### Busca temática e textual

O portal permite combinar todas as edições ou uma edição específica com área,
disciplina, assunto, habilidade, dificuldade e palavras presentes no enunciado
ou alternativas. O índice textual normaliza acentos e plurais comuns, e exige
todas as palavras significativas; não é busca semântica ou por frase exata.
As opções apresentam as quantidades no catálogo selecionado. Os assuntos
podem ser selecionados diretamente nos rótulos de uma questão, e a prova pode
misturar edições. Os TSV e SQLite incluem identificadores das disciplinas e
assuntos sugeridos.

A metodologia é interpretativa, não uma classificação oficial do INEP:
`dados/v2-taxonomia/taxonomia.json` descreve 15 disciplinas e 77 assuntos;
`scripts/indexar_assuntos_v2.py` atribui temas por critérios textuais
conservadores, podendo atribuir vários a um item ou abster-se. O índice
publicado fica no branch `content/microdados-v2`, em `dados/v2-assuntos/`.
Ele registra tokens normalizados e identificadores de assuntos sem reproduzir
o conteúdo. A cobertura da busca é explicitada no site; os itens não indexados
continuam disponíveis por metadados. O fluxo `assuntos-v2.yml` verifica as
referências da fonte e regenera esse índice em nuvem.

#### Habilidades, escala pedagógica e dois modos de busca

As 120 habilidades (30 por área) são transcritas da matriz oficial do INEP,
verificadas contra a publicação institucional de 2009–2010. Cada código H
tem significado dependente da área. O texto aparece no detalhe e nos filtros.

A dificuldade de 0–10 é `10 × (b_em_pontos_enem − b_min) / (b_max − b_min)`,
limitada a 0–10. Os extremos são calculados por área a partir dos itens não
anulados, com parâmetros disponíveis, nas edições validadas do acervo (não
são notas extremas de candidatos). Níveis muito fácil/fácil/média/difícil/muito
difícil são quintis do parâmetro b dessa área, para evitar que valores extremos
distorçam as categorias. As duas medidas são relativas ao acervo e não são
uma nova escala oficial TRI. Valores de referência não validados são marcados.

Busca por palavras-chave: ordena por proporção de termos significativos
encontrados no texto e nos temas; correspondências de todos os termos têm
prioridade. Busca por IA: dois modelos de recuperação de informação, sem
gerar novas perguntas. O modo contextual leve é um modelo LSA de 96 dimensões
(TF-IDF + SVD, treinado sobre acervo e taxonomia); o modelo neural é o E5
multilíngue de 384 dimensões, revisão fixada, embeddings quantizados. O modelo
neural exige um download inicial de cerca de 135 MB, roda em Web Worker com
WASM e usa cache do navegador. A consulta permanece no dispositivo. Os
vetores e métodos são versionados em `content/microdados-v2/dados/`.
Afinidade não é probabilidade, nível de dificuldade ou verificação temática;
o professor confere os resultados. A cobertura semântica é a dos conteúdos
vinculados (2.000 nesta edição do índice).

A exportação TSV/SQLite inclui texto da habilidade, dificuldade normalizada,
nível e extremos da área.


### Cobertura das quatro áreas e edições 2009–2025

O catálogo oficial de itens das 17 edições está disponível na branch de dados.
A cobertura é auditada por área pelas posições efetivamente vinculadas ao
caderno e item do INEP: >=99% (validado), 95% a <99% (parcial), <95% (em
revisão; sem frequências). Os limites exigem também volume mínimo e controle
dos códigos de resposta desconhecidos. A cobertura não é a taxa de acertos.
A edição 2025 possui cadernos sem correspondência no catálogo de itens
distribuído pelo INEP; não se imputam respostas nem códigos. Para 2015–2021,
Linguagens exige normalizar o vetor de 50 posições removendo exclusivamente
o bloco 99999 da língua não escolhida. O índice, a API e os arquivos
exportados registram a qualidade por área. Os parâmetros TRI continuam
disponíveis mesmo quando a frequência está em revisão. A escala min–max
por área utiliza todos os parâmetros oficiais válidos, inclusive valores
extremos; portanto não equivale à nota de estudante e seus intervalos
podem ser muito assimétricos.
