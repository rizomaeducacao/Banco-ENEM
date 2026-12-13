# Banco ENEM para professores

[Abrir o portal](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/) · [Banco de questões clássico](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/banco) · [Versão tipográfica internacional](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/internacional) · [Painel de aprendizagem](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/aprendizagem) · [Testar a API](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/integrar) · [Guia de API e MCP](https://github.com/rizomaeducacao/ENEM/blob/codex/microdados-v2/INTEGRACAO.md)

Encontre questões de 2009 a 2025, leia o enunciado e as alternativas, consulte as curvas por proficiência e monte uma prova. A versão atual está no ramo [codex/microdados-v2](https://github.com/rizomaeducacao/ENEM/tree/codex/microdados-v2).

## Para professores

O visual clássico é a opção inicial do portal, do painel de aprendizagem e da página de integração. Use **Visual tipográfico** para alternar de apresentação. A seleção de questões e os dados locais são compartilhados.

1. Abra [uma questão de Humanas](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/banco?ano=2023&area=CH&id=141350) ou procure por palavra, área, ano, assunto e habilidade.
2. Clique em discriminação, dificuldade ou acerto casual para ver o significado do parâmetro. Use **Estatísticas** para ver a frequência de cada alternativa por faixa de nota.
3. Adicione questões a **Minha prova**, organize a ordem e compare a CCI de cada item à curva da seleção. Personalize as alternativas e baixe DOCX, PDF ou TXT. Em **Dados abertos**, exporte as tabelas em TSV ou SQLite.
4. Em [Descritores](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/banco?ano=2025&area=CH&id=141102&aba=descritores), cadastre as fichas quando desejar. Para cada alternativa, marque sinais favoráveis, neutros ou contrários por descritor. O catálogo começa vazio. As sugestões públicas passam pela [revisão no GitHub](https://github.com/rizomaeducacao/ENEM/issues).
5. Abra **Analisar respostas da prova**. O [painel de aprendizagem](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/aprendizagem) permite digitar respostas ou importar TSV e CSV para acompanhar questões, evidências por descritor, estimativas de proficiência e histórico. As respostas ficam no dispositivo. Salve uma cópia privada em **Meus dados**.

Consulte o [guia de uso, interpretação e revisão](https://github.com/rizomaeducacao/ENEM/blob/codex/microdados-v2/APRENDIZAGEM.md). A [API de fichas](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/descritores?ano=2025&area=CH&id=141102) e o MCP expõem os campos públicos. Os resultados locais são experimentais e não reproduzem a nota oficial do ENEM.

O [índice de cobertura](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/integrar#cobertura) separa textos editáveis e recortes. Algumas questões ainda têm apenas metadados ou estatísticas. A edição de 2025 tem cobertura estatística parcial. Revise figuras, fórmulas e recortes no original antes de aplicar a prova.

## Para desenvolvedores

A API pública oferece dados agregados, aceita CORS e dispensa chave. O exemplo usa JavaScript em um módulo.

```js
const base = "https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2";
const resposta = await fetch(base + "/questoes?ano=2023&area=CH&q=trabalho&limite=5");
if (!resposta.ok) throw Error("Falha ao consultar o acervo");
const { questoes } = await resposta.json();
console.log(questoes.map(item => [item.id, item.inicio, item.url]));
```

| Recurso | Acesso |
|---|---|
| Enunciado, gabarito, TRI e habilidade | [Questão em JSON](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/questao?ano=2023&area=CH&id=141350&compacta=1) |
| Contagem e proporções de A a E | [Faixa de 750 a 759 pontos](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/curva?ano=2023&area=CH&id=141350&nota=750&faixa=10) |
| Dados e auditoria por edição | [data/microdados-v2](https://github.com/rizomaeducacao/ENEM/tree/data/microdados-v2/dados/v2) |
| Textos, imagens e prévias | [content/microdados-v2](https://github.com/rizomaeducacao/ENEM/tree/content/microdados-v2/dados/v2-conteudo/publicados) |
| Código do portal e do serviço | [Site](https://github.com/rizomaeducacao/ENEM/tree/codex/microdados-v2/site/v2) · [API](https://github.com/rizomaeducacao/ENEM/blob/codex/microdados-v2/api/v2-worker.js) |

## Para assistentes de IA

O [servidor MCP](https://github.com/rizomaeducacao/ENEM/blob/codex/microdados-v2/INTEGRACAO.md#usar-com-ia) permite buscar questões, ler alternativas, consultar faixas de proficiência e verificar a cobertura. A versão local funciona com Node.js 22 ou superior, sem pacotes adicionais.

```sh
git clone --depth 1 --branch codex/microdados-v2 https://github.com/rizomaeducacao/ENEM.git banco-enem
cd banco-enem
node api/mcp.mjs
```

Aponte o cliente MCP para o caminho absoluto de `api/mcp.mjs`. O processo usa entrada e saída padrão. Consulte o [passo a passo e os exemplos](https://github.com/rizomaeducacao/ENEM/blob/codex/microdados-v2/INTEGRACAO.md).

## Fontes

[Provas e gabaritos do Inep](https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/provas-e-gabaritos) · [Microdados do ENEM](https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/microdados/enem) · [enem.dev](https://github.com/yunger7/enem-api) · [Maritaca AI](https://huggingface.co/datasets/maritaca-ai/enem).

<details>
<summary>Histórico do protótipo anterior</summary>

Os arquivos do protótipo no ramo principal incluem dados de amostra. Para uso pedagógico e análise das edições, prefira os links da v2 acima.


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

## Site (GitHub Pages)

`site/` é estático e o deploy é automático pelo workflow `.github/workflows/pages.yml`.
URL depois do push: `https://rizomaeducacao.github.io/ENEM/`

## API (Cloudflare Worker, grátis)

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


</details>
