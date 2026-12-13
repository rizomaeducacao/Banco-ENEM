# Banco ENEM para sites e assistentes de IA

[Abrir o portal](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/) · [Testar a API no navegador](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/integrar#api) · [Consultar a cobertura por edição](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/integrar#cobertura)

## Fichas de aprendizagem

Use [GET /v2/descritores?ano=2025&area=CH&id=141102](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/descritores?ano=2025&area=CH&id=141102) para consultar só os campos pedagógicos. As rotas de questão e conteúdo e a ferramenta MCP `consultar_questao` entregam a mesma ficha no campo `descritores`. Quando a fonte do catálogo está indisponível, a consulta exclusiva retorna HTTP 503 e a ficha é nula nas respostas combinadas.

- `habilidade` conserva a referência da matriz. `principal`, `secundarios`, `tarefa`, `verificar` e `alternativas` são do projeto.
- Com `origem = pendente`, preserve os campos vazios. Com `origem = revisada`, leia o código e o texto de cada descritor. Em cada alternativa, `hipotese` é opcional e `sinais` segue a ordem do principal e dos secundários. A versão 1 aceita −1, 0 e +1. A versão 2 aceita qualquer peso numérico finito entre −1 e +1 inclusive, com 0 para ausência de evidência. Se `ativo` for falso, exclua o item dos cálculos.
- Em `versao = 2`, `habilidades` contém até 12 objetos com `codigo`, `texto` e `exigencia` igual a `central` ou `apoio`. Cada alternativa inclui `sinais_habilidades` na mesma ordem, com um peso por habilidade. As listas vazias são válidas. O descritor principal é opcional e os secundários exigem um principal. O papel de uma habilidade e o gabarito, isoladamente, não atribuem peso.
- Na versão 2 o campo opcional `bncc` é uma lista de códigos de habilidades do Ensino Fundamental ou Médio, por exemplo `["EM13CHS106","EF07GE01"]`. Ausência e lista vazia indicam que não há vínculos. O validador normaliza para maiúsculas, elimina repetições e recusa códigos desconhecidos. [Consulte os códigos e textos](site/v2/bncc-dados.js) e [a fonte e a licença](APRENDIZAGEM.md#vincular-e-acompanhar-a-bncc).
- Cada vínculo curricular é uma escolha do professor. Preserve-o separado da matriz do ENEM e de `sinais_habilidades`. A API pública inclui apenas vínculos revisados. Para transportar escolhas locais, use a ficha da prova exportada ou a coluna `bncc` com os códigos separados por `|` na planilha.
- As propostas são moderadas por issues e por revisão do [catálogo](site/v2/fichas.json). A API não recebe respostas, certeza ou histórico. O site calcula resultados no dispositivo.

[Guia do painel e da revisão de fichas](APRENDIZAGEM.md) · [Abrir painel](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/aprendizagem)

## Usar em um site

A API pública aceita GET e OPTIONS, com CORS habilitado. As consultas de leitura dispensam cadastro e chave. A base é `https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2`.

No exemplo, um professor procura questões sobre trabalho e abre o primeiro resultado. O campo `id` identifica o item dentro da edição e da área. O número impresso pode se repetir em vários cadernos.

```js
const base = "https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2";
async function consultar(rota, parametros) {
  const res = await fetch(base + "/" + rota + "?" + new URLSearchParams(parametros));
  if (!res.ok) throw new Error("Falha na consulta (" + res.status + ")");
  return res.json();
}

const {questoes} = await consultar("questoes", {
  ano: 2023, area: "CH", q: "trabalho", com_conteudo: 1, limite: 5
});
if (questoes.length) {
  const {ano, area, id} = questoes[0];
  const item = await consultar("questao", {ano, area, id, compacta: 1});
  console.log(item.url, item.habilidade_texto, item.tri, item.discriminacao);
  const c = item.conteudo;
  if (c?.modo === "facsimile") console.log(c.facsimile.src, c.source.url);
  else if (c) console.log(c.texto_base, c.comando, c.alternativas, c.imagens, c.altImages);
  const faixa = await consultar("curva", {ano, area, id, nota: 750, faixa: 10});
  console.log(faixa.dados?.contagens, faixa.dados?.proporcoes);
}
```

Use o código em um módulo JavaScript. Ao exibir texto de terceiros, use `textContent`. Preserve as referências do item e o aviso de revisão. As imagens podem estar no texto-base, no comando, nas alternativas ou no recorte da página.

### Consultas prontas

| Consulta | Exemplo | O que retorna |
|---|---|---|
| Edições | [Índice](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/indice) | Anos, itens e cobertura dos microdados |
| Conteúdo | [Cobertura](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/cobertura) | Textos editáveis e recortes por ano |
| Busca | [Trabalho em Humanas](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/questoes?ano=2023&area=CH&q=trabalho&limite=10) | Lista paginada, início do enunciado e parâmetros |
| Questão | [Item 141350](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/questao?ano=2023&area=CH&id=141350&compacta=1) | Enunciado, alternativas, gabarito, habilidade e TRI |
| Texto e fontes | [Conteúdo do item](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/conteudo?ano=2023&area=CH&id=141350) | Conteúdo normalizado e referências de cadernos |
| Desempenho | [Faixa de 750 a 759](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/curva?ano=2023&area=CH&id=141350&nota=750&faixa=10) | Frequências por alternativa e probabilidade de acerto pela CCI |

- As áreas são CH (Humanas), LC (Linguagens), CN (Natureza) e MT (Matemática). Edições de 2009 a 2025.
- Em `questoes`, informe `ano`. Os filtros incluem `area`, `habilidade` de 1 a 30, `co_item`, `acerto_min` e `acerto_max` em porcentagem, `com_conteudo=1`, `pagina` a partir de 1 e `limite` de 1 a 100. A busca `q` procura todas as palavras informadas no texto e nas alternativas disponíveis, sem diferenciar acentos e maiúsculas.
- Em `questao`, omita `compacta=1` para obter as posições nos cadernos e as séries de proficiência. `conteudo: null` sinaliza ausência de um vínculo confirmado. A transcrição de um recorte é automática. Consulte a imagem e a página de origem para conferir mapas, fórmulas e alternativas.
- Em `curva`, informe uma largura de 1, 5, 10, 25 ou 50 pontos. O limite superior é exclusivo. A consulta com nota 729 e largura 1 considera [729, 730). Sem `nota`, a API retorna a série publicada. Cada linha inclui `nota_cci` (ponto médio) e `probabilidade_teorica_3pl`. Use `formato=csv` ou `formato=html` para gráficos e leitura por outros assistentes. `proporcoes` usa todas as apresentações, inclusive branco e dupla marcação. `proporcoes_validas` usa apenas as respostas A–E. Os valores são frações entre 0 e 1.
- Confira `qualidade_area` e `status_edicao`. A cobertura de 2025 é parcial. Uma faixa ausente não permite concluir que houve zero acertos. `probabilidade_teorica_3pl` é uma estimativa, distinta da proporção observada.
- O valor de `discriminacao.label` compara o parâmetro a por quintis entre os itens válidos da mesma área e edição, preservando empates. A régua de dificuldade transforma b em pontos por 500 + 100 × b e normaliza entre os extremos observados na área em 2023, com limites de 0 e 10. As categorias de dificuldade usam quintis de b por área. São convenções pedagógicas deste projeto.
- Erros de parâmetros retornam 400, registros ausentes retornam 404, códigos ambíguos retornam 409 e indisponibilidade das fontes pode gerar 502 ou 503. O corpo inclui `erro`.

[Mais rotas e download em lote](docs/api-v2.md) · [Código do serviço](api/v2-worker.js) · [Testes](tests/test_mcp_v2.mjs)

## Usar com IA

### Sem instalar MCP

Comece pela [página de IA](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/ia) ou pelo [índice llms.txt](llms.txt). Os endereços dos dados brutos não exigem credenciais. A API aceita `formato=html` ou `formato=csv` na rota `curva`, inclusive quando a nota é omitida para gerar a série inteira. [Tabela da questão 46 (2023/CH/140612)](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/curva?ano=2023&area=CH&id=140612&faixa=10&formato=html) · [CSV](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/curva?ano=2023&area=CH&id=140612&faixa=10&formato=csv) · [JSON](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/curva?ano=2023&area=CH&id=140612&faixa=10).

Envie uma URL e peça à IA que produza o gráfico usando os registros reais. A leitura automática depende da ferramenta de navegação do cliente. Se o assistente não acessar o link, baixe o CSV e anexe-o à conversa. Para integrações automáticas, a [descrição OpenAPI](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/openapi.json) lista os endpoints e argumentos.

### MCP oficial do GitHub (Hermes)

O servidor oficial remoto pode consultar os dados sem clonar o repositório. Use a URL de leitura e forneça o token GitHub via variável de ambiente:

```yaml
mcp_servers:
  github:
    url: "https://api.githubcopilot.com/mcp/x/repos/readonly"
    headers:
      Authorization: "Bearer ${GITHUB_PAT}"
```

Peça ao agente para ler o repositório rizomaeducacao/Banco-ENEM, branch data/microdados-v2, caminho dados/v2/2023/CH/140612.json. Use um token com permissão de leitura adequada; não publique o token. O MCP do GitHub lê arquivos e metadados, enquanto o MCP especializado do Banco ENEM oferece consultas prontas.

### MCP especializado do Banco ENEM

O código do serviço também pode ser executado em Node 22+, cPanel com Node.js, VPS ou Cloudflare Worker. Veja [Hospedagem independente](HOSPEDAGEM.md) para gerar os pacotes e disponibilizar um endpoint HTTPS público de leitura, sem a autenticação do ChatGPT Sites.


A integração pessoal do proprietário do site usa o servidor MCP hospedado em [Banco ENEM](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/mcp). A conexão exige autenticação pela plataforma. No ChatGPT ou Codex, habilite o Banco ENEM em uma conversa com a integração disponível.

> Consulte o Banco ENEM. Busque duas questões sobre trabalho em Ciências Humanas de 2023, mostre o início dos textos e compare os valores de discriminação. Inclua os links dos itens.

> Na questão de Humanas de 2023 com ID 141350, quantas pessoas na faixa de 750 a 759 pontos escolheram cada alternativa? Mostre as proporções e diferencie a frequência observada da previsão da TRI.

### Outros clientes MCP

Qualquer pessoa pode executar a versão local com Node.js 22 ou superior e acesso à internet. O servidor usa a entrada e a saída padrão e consulta os arquivos públicos no GitHub. Dispensa chave, cadastro e instalação dos pacotes do portal.

```sh
git clone --depth 1 --branch codex/microdados-v2 https://github.com/rizomaeducacao/Banco-ENEM.git banco-enem
cd banco-enem
node api/mcp.mjs
```

O processo aguarda mensagens JSON-RPC. Em um cliente compatível com `mcpServers`, substitua o caminho absoluto pelo caminho da sua cópia.

```json
{
  "mcpServers": {
    "banco-enem": {
      "command": "node",
      "args": ["/caminho/absoluto/banco-enem/api/mcp.mjs"]
    }
  }
}
```

| Ferramenta de leitura | Argumentos |
|---|---|
| `buscar_questoes` | `ano` obrigatório. Aceita `area`, `q`, `habilidade`, `limite` de 1 a 15 e `pagina` |
| `consultar_questao` | `ano`, `area` e `id` em formato de texto |
| `alternativas_por_proficiencia` | `ano`, `area`, `id`, `nota` e `faixa` opcional |
| `cobertura_enem` | Sem argumentos |
| `curva_completa` | `ano`, `area`, `id`, `faixa` opcional (padrão 10). Devolve colunas e linhas compactas, com CCI no ponto médio. |

As consultas são de leitura de dados públicos agregados. O servidor não acessa respostas individuais, provas do professor ou edições salvas no navegador.

## Fontes e índices

- [Inep · provas e gabaritos](https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/provas-e-gabaritos) e [microdados](https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/microdados/enem).
- [Textos estruturados do enem.dev](https://github.com/yunger7/enem-api) e [Maritaca AI](https://huggingface.co/datasets/maritaca-ai/enem). Consulte a origem indicada em cada registro e as condições de uso das fontes.
- [Índice de enunciados, imagens e prévias](https://github.com/rizomaeducacao/Banco-ENEM/tree/content/microdados-v2/dados/v2-conteudo/publicados) e [dados agregados por edição](https://github.com/rizomaeducacao/Banco-ENEM/tree/data/microdados-v2/dados/v2).
