# Aprendizagem no Banco ENEM

[Abrir o painel](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/aprendizagem) · [Abrir uma ficha no banco](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/banco?ano=2025&area=CH&id=141102&aba=descritores) · [Revisar propostas no GitHub](https://github.com/rizomaeducacao/Banco-ENEM/issues?q=is%3Aissue%20is%3Aopen%20%22%5BFicha%5D%22%20in%3Atitle)

## Começar uma avaliação

Na página Aprendizagem, escolha **Nova avaliação**. A prova selecionada no banco fica pronta para uso. Escolha outra prova para importar CSV/TSV, o arquivo de avaliação do banco, um PDF com texto selecionável ou colar um gabarito simples. Revise a ordem e as alternativas corretas antes de avaliar. PDFs sem gabarito legível podem ser preparados com o prompt disponível na importação. Questões próprias têm estatísticas de acerto, mas só os itens ENEM vinculados a parâmetros válidos permitem estimar proficiência.

Cole a planilha de respostas diretamente, abra CSV/TSV ou baixe o modelo. O prompt de conversão é ajustado à quantidade de questões. Em **Analisar com IA**, copie o prompt de análise e baixe os dados do recorte selecionado, sem identificadores de estudantes, ou copie os dois juntos.

## Comece pela prova

1. Abra o banco de questões. O visual clássico é o padrão. O botão de visual permite escolher a apresentação tipográfica internacional, inclusive no painel de aprendizagem e na documentação de IA. Adicione as questões à **Minha prova** e organize a ordem antes de distribuir as provas e a planilha.
2. Abra **Analisar respostas da prova**. No mesmo navegador, o painel recupera a seleção. Para mudar de aparelho, baixe o pacote em **Baixar dados da prova** e extraia `prova.json` e `respostas-modelo.tsv`.
3. Em **Lançar respostas**, escolha a seleção atual ou abra `prova.json`. Confira a ordem e o gabarito. Defina um código de turma, uma data e o nome da avaliação. A combinação identifica a aplicação. Uma substituição troca todas as linhas da avaliação.
4. Digite as respostas ou abra **Importar planilha**. Cole a tabela com o cabeçalho ou carregue um TSV ou CSV em UTF-8. Confira a correspondência com a prova original. O sistema detecta colunas fora de ordem, mas duas provas diferentes com a mesma quantidade de questões podem ter cabeçalhos idênticos.
5. Em **Ver resultados**, alterne entre turma e estudante. Abra uma questão para ver a distribuição e o gabarito. Selecione **Histórico** para escolher uma aplicação anterior. Use os mesmos códigos de turma e aluno ao longo do tempo.

A primeira visita ao painel mostra respostas fictícias de uma turma de demonstração. Os itens e seus parâmetros vêm do banco. A demonstração não preenche fichas e fica separada dos dados reais.

### Como preencher a planilha

| Campo | Formato |
| --- | --- |
| `id_aluno` | Código estável e único na turma. Evite nomes, CPF, e-mail e matrícula oficial. |
| `Q01`, `Q02`… | Letras de A a E na ordem da prova montada. Vazio ou traço para branco e asterisco para múltipla. Preserve as últimas colunas vazias. |
| `C01`, `C02`… | Opcional. Acrescente o bloco completo ao fim da planilha, na mesma ordem, com certeza de 0 a 3 ou vazio. Zero é uma resposta válida. |

O importador aceita tabulação, ponto e vírgula ou vírgula. Os códigos não podem ter espaços. Há limite de 500 itens e 3.000 estudantes por avaliação e de 30 MB por arquivo de entrada. Para turmas grandes, prefira a planilha. A certeza é registrada e exibida por item, sem participar da correção. A etapa de metacognição poderá usar essa informação após validação.

## Preencha a ficha quando quiser

Na questão, abra **Descritores** e **Preencher ficha**. A habilidade da matriz do ENEM permanece como referência independente. O catálogo começa vazio. Nenhuma IA produz interpretações das alternativas.

- Informe um código e o texto do descritor principal. Adicione até cinco secundários. Reutilize o mesmo código com o mesmo significado em questões diferentes. O editor recupera o texto associado a códigos conhecidos.
- Os campos de tarefa, hipóteses de A a E e pergunta de verificação são opcionais. Uma hipótese descreve uma possibilidade a investigar com o estudante. A alternativa escolhida por si só não revela a causa da resposta.
- Para cada par de alternativa e descritor, registre um sinal. O valor inicial é neutro, inclusive para o gabarito. Uma mesma marcação pode apoiar um descritor e deixar outro sem evidência.
- Salve no navegador. **Baixar minhas fichas** e **Importar fichas** permitem transportar edições independentemente do histórico de alunos. O professor pode usar a própria edição imediatamente.
- Cada aplicação mantém uma cópia das fichas usadas. Para aplicar edições posteriores a uma prova antiga, faça um backup e use **Meus dados → Atualizar fichas desta prova**. A atualização é explícita, uma avaliação de cada vez. Havendo versões local e pública, prevalece a local. Sem versão disponível, permanece a cópia da prova. Para usar uma revisão pública no lugar de uma local, descarte a edição local após salvá-la em arquivo.

### O que entra no cálculo

| Sinal | Tratamento |
| --- | --- |
| +1 | Evidência favorável para o descritor escolhido. |
| 0 | Sem inferência. Fica fora do numerador e do denominador do índice. |
| −1 | Evidência contrária que sugere investigar a aprendizagem. |

**Acertos.** A proporção considera respostas únicas de A a E em itens ativos. Brancos, múltiplas, itens anulados ou abandonados e itens sem gabarito válido ficam fora desse denominador. Em uma turma, calcula-se a razão entre totais de acertos e de respostas válidas.

**Descritores.** Até a avaliação escolhida, conta-se a última resposta válida por estudante e item, dentro da mesma turma. A identidade usa CO_ITEM quando disponível e, nos outros casos, a chave completa do banco. A ordem de lançamento resolve empates de data. Uma nova marcação válida substitui a anterior no cálculo acumulado. A resposta anterior permanece na aplicação original. O texto e o código definem juntos a versão do conceito.

O índice é calculado somente com sinais em ao menos três itens distintos. O mínimo também se aplica à turma, mesmo se muitos alunos responderam à mesma questão. Com P sinais favoráveis e N contrários, o índice de evidência é `10 × (P + 1) / (P + N + 2)`. A suavização reduz saltos com poucos registros. Até 4, o painel sugere retomar. A partir de 7, indica sinais favoráveis. Entre ambos, mostra aprendizagem em construção. Sem base suficiente, mostra pouca evidência. O cálculo não distingue a dificuldade dos itens nem atribui maior peso automático ao descritor principal. Os rótulos e cortes são convenções exploratórias do projeto, sujeitas a validação. A visão da turma agrega marcações e pode dar maior peso a quem respondeu mais itens.

**Proficiência.** A estimativa individual usa somente a avaliação escolhida, separa as áreas e exige pelo menos cinco itens distintos com parâmetros e respostas válidas. Aplica o modelo logístico de três parâmetros do portal com a probabilidade `c + (1 − c) / (1 + exp(−a × (θ − b)))`. Integra a distribuição posterior em uma grade de −5 a 5 com passo 0,05 e distribuição inicial normal padrão. Mostra a média posterior e os percentis 5 e 95 na escala `500 + 100 × θ`. A faixa expressa incerteza sob o modelo. O cálculo local não reproduz a nota oficial do ENEM.

Use esses resultados para orientar perguntas e novas atividades. A amostra de itens, o contexto e a influência da distribuição inicial em provas curtas limitam a interpretação. Evite decisões individuais baseadas só nesses números. Uma mudança de percentual entre provas diferentes pode refletir a seleção de itens.

## Privacidade e exportação

Os cálculos usam JavaScript no navegador, sem chamadas a um modelo de linguagem. O aplicativo busca as fichas públicas no repositório. O painel não envia respostas, perfis ou históricos ao GitHub, à API ou ao MCP. A opção de manter histórico é desmarcada inicialmente. Se for ativada, os dados ficam no armazenamento local do perfil do navegador, sem criptografia adicional ou sincronização entre aparelhos. Em máquina compartilhada, prefira o modo de sessão e salve uma cópia em local privado. Limpar os dados do navegador pode apagar fichas e resultados.

Em **Meus dados** ficam disponíveis os arquivos seguintes.

| Arquivo | Uso |
| --- | --- |
| Histórico JSON | Cópia privada de todas as avaliações, respostas, fichas e graus de certeza. A restauração permite unir históricos e confirma as substituições. |
| Resultados TSV | Acertos, contagens, estimativas por área e respostas dos estudantes da avaliação selecionada. |
| Evidências TSV | Dados acumulados por descritor dos estudantes da avaliação selecionada. |
| Resumo numérico JSON | Apenas o recorte selecionado, de uma pessoa ou da turma. Traz acertos e respostas válidas da prova e vetores de evidência acumulada por código. Omite identificação, datas, hipóteses, enunciados e respostas item a item. Mantenha também esse resumo em caráter privado. |

O resumo traz a ordem dos campos em `colunas`. O índice fica nulo quando há poucos itens. Não há treinamento de IA, classificação demográfica ou estimativa de motivos psicológicos. Para uma análise futura, o vocabulário de códigos pode ser fornecido separadamente, uma vez por conjunto de dados.

## Propostas públicas e revisão

1. Após salvar uma ficha, escolha **Propor revisão pelo GitHub**. Confira o texto da prévia e remova qualquer informação sobre pessoas ou turmas. O portal só monta o rascunho com os campos pedagógicos. Para propostas longas, copie o texto com o botão e cole na issue.
2. Abra o GitHub, entre com a sua conta e confirme a publicação. O texto e o seu usuário ficarão públicos. A proposta pode ser discutida na [fila de issues](https://github.com/rizomaeducacao/Banco-ENEM/issues). Abrir o rascunho não altera o acervo.
3. A manutenção confere o item, as hipóteses, os sinais e o gabarito. O [catálogo de fichas revisadas](site/v2/fichas.json) é um objeto JSON indexado por `ano/area/id`. Quem tem permissão pode editar o arquivo no GitHub, usando a chave da proposta e seu objeto JSON como valor. A revisão pode passar por pull request. Só a versão integrada ao ramo `codex/microdados-v2` é lida como pública.
4. Para revisão local, o script abaixo lê uma issue pública pelo número ou um arquivo de fichas, compara as versões e confere códigos, dimensões, sinal e gabarito contra o índice publicado. Substitua 123 pelo número real. A primeira execução é só uma simulação.

```bash
git switch codex/microdados-v2
node scripts/revisar_fichas.mjs 123
node scripts/revisar_fichas.mjs 123 --aplicar
git diff -- site/v2/fichas.json
node --test tests/test_aprendizagem.mjs
```

O script altera apenas o arquivo local quando recebe `--aplicar`. Revise a diferença, integre as alterações aceitas pelo fluxo normal do repositório e encerre a issue. Uma nova abertura do portal carrega as revisões após a atualização dos caches. Propostas recebidas não são executadas como código.

## Integração

A [API de descritores](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/descritores?ano=2025&area=CH&id=141102) expõe só a versão pública. A mesma estrutura aparece em `descritores` nas consultas de questão e no MCP. A chave mantém ano, área e identificador, inclusive entre cadernos. A ordem de `alternativas[letra].sinais` corresponde ao principal seguido dos secundários. A ausência de ficha resulta em `origem: "pendente"`, campos nulos e vetores vazios. O editor usa `local` no dispositivo e a versão publicada tem origem `revisada`. Consulte o [guia de integração](INTEGRACAO.md).

As funções de cálculo estão em [apuracao.js](site/v2/apuracao.js) e o esquema validado em [descritores.js](site/v2/descritores.js). Execute os testes com Node.js 22 ou superior. O teste do portal em navegador também percorre edição, importação, exportação, persistência e diferentes larguras de tela.
