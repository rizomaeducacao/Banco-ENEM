# API v2 · integração de questões e estatísticas

[Guia da API pública e do servidor MCP](../INTEGRACAO.md) · [Executar um exemplo](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/integrar#api)

A base validada pode ser consumida sem servidor intermediário, diretamente
dos JSONs versionados em GitHub:

Base: `https://raw.githubusercontent.com/rizomaeducacao/Banco-ENEM/refs/heads/data/microdados-v2/dados/v2`

- `/indice.json`: edições validadas e total de itens.
- `/{ano}/manifest.json`: proveniência, auditoria, cobertura.
- `/{ano}/indice.json`: resumo por área.
- `/{ano}/{area}/{id}.json`: item completo, parâmetros, contagens, posições e curvas.
- `/{ano}/itens.csv` e `/{ano}/curvas.csv.gz`: arquivos em massa.

As rotas abaixo estão publicadas em [Banco ENEM](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/indice).

| Rota | Parâmetros |
|---|---|
| GET /v2/indice | — |
| GET /v2/cobertura | textos e recortes por edição |
| GET /v2/edicao | ano |
| GET /v2/questoes | ano, area opcional, q, com_conteudo, habilidade, co_item, acerto_min/max, pagina, limite |
| GET /v2/questao | ano, area, id (ou co_item sem variantes ambíguas) |
| GET /v2/curva | ano, area, id, faixa 1/5/10/25/50; nota opcional; formato json/csv/html |
| GET /v2/cadernos | ano opcional (2009–2026); PDFs oficiais e gabaritos |
| GET /v2/conteudo | ano, area, id. Retorna o conteúdo disponível e suas fontes |
| GET /v2/referencia | ano opcional (metadados preliminares, não estatísticas validadas) |

Exemplo para uma questão: `/v2/curva?ano=2023&area=CH&id=141142&faixa=1&nota=729`.
O intervalo é [729,730), não uma aproximação usando média de decil.
O resultado retorna as contagens e os denominadores das respostas, inclusive
branco e dupla marcação. Uma faixa suprimida retorna `dados:null` e
`status:"faixa_nao_publicada"`. Campos vazios representam ausência,
não frequência zero. O cálculo da probabilidade TRI é independente
das frequências observadas.

O [inventário de PDFs](../dados/v2-cadernos/indice.json) tem 485 cadernos e 341 gabaritos, com 350 itens dos cadernos azuis regulares de 2023/2025 já vinculados à posição oficial (sem republicar as obras presentes neles).

A [cobertura atual de textos e recortes](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/cobertura) inclui outras edições além do piloto.

## Curvas para gráficos

Omitir a nota retorna a série completa. Use `formato=csv` para uma tabela compacta e `formato=html` para leitura em navegadores e assistentes de IA. As colunas `nota_cci` e `probabilidade_teorica_3pl` calculam a CCI no ponto médio de cada faixa (ou na nota informada). O MCP especializado oferece `curva_completa` com as colunas e as linhas compactadas. O índice [llms.txt](../llms.txt) reúne arquivos brutos e consultas prontas. 

## Testar portal localmente

Na raiz do repositório, execute `python -m http.server 8000` e abra
`http://localhost:8000/site/v2/`. O portal lê os dados públicos do GitHub
e utiliza o catálogo de referência quando uma edição ainda não foi validada.
