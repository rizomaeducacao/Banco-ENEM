# Aprendizagem no Banco ENEM

[Abrir o painel](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/aprendizagem) · [Abrir uma ficha no banco](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/banco?ano=2025&area=CH&id=141102&aba=descritores) · [Revisar propostas no GitHub](https://github.com/rizomaeducacao/Banco-ENEM/issues?q=is%3Aissue%20is%3Aopen%20%22%5BFicha%5D%22%20in%3Atitle)

## Planejar por texto ou voz

1. Em [Minha prova, abra Sugerir questões](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/banco?tela=prova&planejar=1). Experimente “Quero seis questões de Geografia para o 2º ano, sobre urbanização e migrações. A turma trabalhou com mapas e gráficos”.
2. Escreva, cole o planejamento ou clique em **Ditar**. Revise a transcrição. O reconhecimento de voz em português depende do navegador, de HTTPS ou localhost e da permissão do microfone. O navegador pode enviar o áudio ao serviço de voz. Evite dados pessoais. Se o botão estiver indisponível, você pode digitar ou usar o microfone do teclado.
3. Confira a área, a dificuldade, a quantidade e a edição reconhecidas. Para indicar o ano da prova, use “ENEM 2023”. Mude os filtros de área e dificuldade se necessário. O ano da turma serve de contexto ao professor. Os itens continuam sendo do ENEM.
4. Com **Escolher BNCC**, indique uma ou mais habilidades como critérios de busca. Também é possível escrever o código no pedido. O portal compara temas, palavras e, quando disponível, o índice semântico local. Dá prioridade a vínculos já registrados. Uma sugestão pode contemplar apenas parte do objetivo.
5. Veja o motivo de cada sugestão, abra **Ler questão** e marque os itens. Você pode pedir mais sugestões. Ao mudar o pedido, a seleção provisória é reiniciada. Adicione o que deseja manter antes de mudar de tema. A prova já montada é preservada.
6. Para registrar os códigos nas fichas, confirme a opção **Vincular a BNCC escolhida a todas as questões marcadas** antes de adicionar. Ela começa desmarcada. Se cada questão trabalhar objetivos diferentes, vincule-os individualmente.

### Vincular e acompanhar a BNCC

- No enunciado ou na aba **Descritores**, use **Vincular BNCC**. Busque por código, trecho, ano, etapa ou componente curricular. Consulte a redação da habilidade e salve quantas forem pertinentes. Use **Editar BNCC** para remover vínculos.
- No **Mapa da prova**, selecione **Vincular BNCC** para acrescentar as mesmas habilidades a várias questões. O mapa mostra os códigos, a descrição, a quantidade de questões, suas posições na prova e a dificuldade média. Os vínculos são salvos neste navegador. Exporte a prova para levá-los a outro dispositivo.
- Em um gabarito CSV ou TSV, a coluna opcional `bncc` aceita códigos separados por `|`, como `EM13CHS101|EM13CHS106`. O portal sinaliza a linha quando um código é desconhecido.
- Na aba [BNCC de Aprendizagem](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/aprendizagem?aba=bncc), confira os acertos e as respostas válidas nas questões ativas de cada código. Uma questão vinculada a duas habilidades entra uma vez em cada grupo. Um acerto isolado é insuficiente para concluir que o estudante domina a habilidade. O vínculo mantém os pesos dos distratores e a habilidade da matriz do ENEM.

O catálogo inclui 1.408 habilidades do Ensino Fundamental e 209 do Ensino Médio, com o complemento de Computação. As indicações de página remetem aos respectivos documentos de 2018 e 2022. Dados de [bncc.dev, mantido pela Profy](https://github.com/bncc-dev/bncc-dados/tree/9c268978efa2aa250834c6a9edb6074432752838/dados), sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br). O portal selecionou as habilidades dessas duas etapas, preservou seu texto e compactou os campos para consulta no navegador. Os vínculos entre as habilidades e as questões são decisões pedagógicas dos professores.

## Montar e revisar a prova

Abra [Minha prova](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/banco?tela=prova) no mesmo navegador em que selecionou as questões. Os dois visuais do portal incluem a página completa.

- **Questões** permite abrir o enunciado, editar a ficha, reordenar e remover questões. Confira a dificuldade de 0 a 10 e a posição na escala TRI.
- **Mapa da prova** mostra quantas questões avaliam cada habilidade oficial, habilidade da BNCC, conteúdo, habilidade necessária e descritor. Também separa disciplinas e áreas. Clique em Q01, Q02 e assim por diante para localizar cada item na ordem atual.
- **Adicionar habilidade em lote** associa uma habilidade às questões selecionadas. Os novos sinais começam em zero. As escolhas e os pesos existentes são preservados.
- **Baixar mapa TSV** exporta as contagens, as posições, as funções de cada habilidade ou descritor e a dificuldade média disponível. A média em pontos da TRI é separada por área. As questões anuladas ou sem gabarito válido aparecem à parte. Cada questão pode entrar em vários grupos. A soma das linhas pode superar o total da prova.
- **Curvas de acerto** permite examinar como a chance de acerto varia com a proficiência.

Na primeira visita, [abra o exemplo de habilidades](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/aprendizagem?aba=habilidades&exemplo=1) para explorar fichas, pesos e respostas fictícias. As alterações do exemplo duram só até a página ser recarregada. Se houver histórico salvo, o painel dá prioridade a ele.

## Começar uma avaliação

Na página Aprendizagem, escolha **Nova avaliação**. A prova selecionada no banco fica pronta para uso. Escolha outra prova para importar CSV/TSV, o arquivo de avaliação do banco, um PDF com texto selecionável ou colar um gabarito simples. Revise a ordem e as alternativas corretas antes de avaliar. PDFs sem gabarito legível podem ser preparados com o prompt disponível na importação. Questões próprias têm estatísticas de acerto, mas só os itens ENEM vinculados a parâmetros válidos permitem estimar proficiência.

Cole a planilha de respostas diretamente, abra CSV/TSV ou baixe o modelo. O prompt de conversão é ajustado à quantidade de questões. Em **Analisar com IA**, copie o prompt de análise e baixe os dados do recorte selecionado, sem identificadores de estudantes, ou copie os dois juntos.

## Fluxo com uma prova montada no banco

1. Abra o banco de questões e adicione as questões à **Minha prova**. Organize a ordem antes de distribuir a prova e a planilha.
2. Abra **Analisar respostas da prova**. No mesmo navegador, o painel recupera a seleção. Para usar outro aparelho, baixe **Arquivo para avaliar a turma** ou o gabarito em **Baixar dados da prova**.
3. Em **Nova avaliação**, confira a prova escolhida ou selecione **Importar prova ou gabarito**. Defina turma, data e nome da avaliação. A combinação identifica a aplicação. Uma substituição troca todas as linhas da avaliação.
4. Cole ou importe a planilha de respostas. Use **Minha planilha está em outro formato** para copiar o prompt de conversão. Confira a correspondência com a prova original. Duas provas diferentes com a mesma quantidade de questões podem ter cabeçalhos idênticos.
5. Em **Ver resultados**, alterne entre turma e estudante. Abra uma questão para ver a distribuição e o gabarito. Selecione **Histórico** para escolher uma aplicação anterior. Use os mesmos códigos de turma e aluno ao longo do tempo.

O exemplo de Humanas usa itens e parâmetros do banco com respostas fictícias. O exemplo de habilidades usa apenas questões fictícias. Nenhum exemplo altera o catálogo real.

### Como preencher a planilha

| Campo | Formato |
| --- | --- |
| `id_aluno` | Código estável e único na turma. Evite nomes, CPF, e-mail e matrícula oficial. |
| `Q01`, `Q02`… | Letras de A a E na ordem da prova montada. Vazio ou traço para branco e asterisco para múltipla. Preserve as últimas colunas vazias. |
| `C01`, `C02`… | Opcional. Acrescente o bloco completo ao fim da planilha, na mesma ordem, com certeza de 0 a 3 ou vazio. Zero é uma resposta válida. |

O importador aceita tabulação, ponto e vírgula ou vírgula. Os códigos não podem ter espaços. Há limite de 500 itens e 3.000 estudantes por avaliação e de 30 MB por arquivo de entrada. Para turmas grandes, prefira a planilha. A certeza é registrada e exibida por item, sem participar da correção. O painel destaca erros com certeza máxima e acertos com certeza 0 ou 1 para orientar a conversa. A certeza não altera o peso das evidências.

## Preencha a ficha quando quiser

Na questão, abra **Descritores** e **Preencher ficha**. A habilidade da matriz do ENEM permanece como referência independente. O catálogo começa vazio. Nenhuma IA produz interpretações das alternativas.

- Informe um código e o texto do descritor principal. Adicione até cinco secundários. Reutilize o mesmo código com o mesmo significado em questões diferentes. O editor recupera o texto associado a códigos conhecidos.
- Os campos de tarefa, hipóteses de A a E e pergunta de verificação são opcionais. Uma hipótese descreve uma possibilidade a investigar com o estudante. A alternativa escolhida por si só não revela a causa da resposta.
- Marque até 12 habilidades necessárias, como interpretação de mapas, gráficos ou vocabulário. Há 14 opções de base e o professor pode cadastrar outras. Defina o papel de cada habilidade como central ou de apoio. Sugestões baseadas no texto da questão exigem confirmação. Também é possível registrar habilidades sem preencher descritores.
- Em gabaritos de planilha, use a coluna opcional `habilidades`. Por exemplo, `MAPA|LEITURA:apoio` combina a interpretação de mapas como habilidade central com a leitura como apoio. Para preservar pesos e textos próprios, use a ficha completa no arquivo de avaliação.
- Para cada par de alternativa e descritor ou habilidade, registre um peso entre −1 e +1. Use uma das sete opções do seletor ou ajuste o valor decimal. O valor inicial é neutro, inclusive para o gabarito. Uma mesma marcação pode apoiar um descritor e deixar outro sem evidência.
- Salve no navegador. **Baixar minhas fichas** e **Importar fichas** permitem transportar edições independentemente do histórico de alunos. O professor pode usar a própria edição imediatamente.
- Cada aplicação mantém uma cópia das fichas usadas. Uma edição feita no painel da avaliação altera apenas essa cópia, mesmo em uma prova própria. Para aplicar edições posteriores a uma prova antiga, faça um backup e use **Meus dados → Atualizar fichas desta prova**. A atualização é explícita, uma avaliação de cada vez. Havendo versões local e pública, prevalece a local. Sem versão disponível, permanece a cópia da prova. Para usar uma revisão pública no lugar de uma local, descarte a edição local após salvá-la em arquivo.

### O que entra no cálculo

| Sinal | Tratamento |
| --- | --- |
| Acima de 0 até +1 | Evidência favorável de intensidade variável. |
| 0 | Sem inferência. Fica fora do numerador e do denominador do índice. |
| De −1 até abaixo de 0 | Evidência contrária. Quanto maior o módulo, maior o peso. |

**Acertos.** A proporção considera respostas únicas de A a E em itens ativos. Brancos, múltiplas, itens anulados ou abandonados e itens sem gabarito válido ficam fora desse denominador. Em uma turma, calcula-se a razão entre totais de acertos e de respostas válidas.

**Descritores e habilidades.** Até a avaliação escolhida, conta-se a última resposta válida por estudante e item, dentro da mesma turma. A identidade usa CO_ITEM quando disponível e, nos outros casos, a chave completa do banco. A ordem de lançamento resolve empates de data. Uma nova marcação válida substitui a anterior no cálculo acumulado. A resposta anterior permanece na aplicação original. O texto e o código definem juntos a versão do conceito.

O índice é calculado somente com sinais em ao menos três itens distintos. O mínimo também se aplica à turma, mesmo se muitos alunos responderam à mesma questão. Com P igual à soma dos pesos positivos e N à soma dos valores absolutos dos negativos, o índice de evidência é `10 × (P + 1) / (P + N + 2)`. A suavização reduz saltos com poucos registros. Até 4, o painel sugere retomar. A partir de 7, indica sinais favoráveis. Entre ambos, mostra aprendizagem em construção. Sem base suficiente, mostra pouca evidência. O cálculo não distingue a dificuldade dos itens nem atribui maior peso automático ao descritor principal. Os rótulos e cortes são convenções exploratórias do projeto, sujeitas a validação. A visão da turma agrega marcações e pode dar maior peso a quem respondeu mais itens.

A partir de quatro itens com sinal, o painel retira um item por vez e mostra a faixa dos índices recalculados. Se a classificação muda, confira a influência das questões. A taxa de acerto nas tarefas associadas a uma habilidade inclui também as marcações sem sinal. Ela informa como o estudante se saiu nesse contexto e não mede isoladamente o domínio da habilidade. Ao abrir um descritor, compare os acertos em tarefas que exigem uma habilidade com os de outras tarefas mapeadas.

**Proficiência.** A estimativa individual usa somente a avaliação escolhida, separa as áreas e exige pelo menos cinco itens distintos com parâmetros e respostas válidas. Aplica o modelo logístico de três parâmetros do portal com a probabilidade `c + (1 − c) / (1 + exp(−a × (θ − b)))`. Integra a distribuição posterior em uma grade de −5 a 5 com passo 0,05 e distribuição inicial normal padrão. Mostra a média posterior e os percentis 5 e 95 na escala `500 + 100 × θ`. A faixa expressa incerteza sob o modelo. O cálculo local não reproduz a nota oficial do ENEM.

Use esses resultados para orientar perguntas e novas atividades. A amostra de itens, o contexto e a influência da distribuição inicial em provas curtas limitam a interpretação. Evite decisões individuais baseadas só nesses números. Uma mudança de percentual entre provas diferentes pode refletir a seleção de itens.

## Simular uma resposta

Em [Proficiência](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/aprendizagem?aba=tri), selecione um estudante. Na demonstração de Humanas, use a segunda avaliação e o código E01.

1. Em **Antes desta avaliação**, escolha uma questão para simular com as respostas de datas anteriores. Nenhuma resposta da mesma data entra no cálculo. Confira a resposta observada só depois de examinar a estimativa.
2. Em **Próxima questão de Minha prova**, selecione uma questão do banco no mesmo navegador. O histórico vai até a aplicação selecionada, inclusive. Itens que já têm uma resposta válida desse estudante ficam de fora.
3. A chance de acerto é a média da curva do item ponderada pela distribuição posterior estimada a partir de pelo menos cinco respostas válidas em itens distintos da mesma área com TRI. As chances nos percentis 5 e 95 da proficiência delimitam a faixa mostrada. Os descritores e habilidades anteriores aparecem separadamente para orientar a revisão. Não alimentam essa chance.
4. **Estimar alternativas de A a E** consulta as contagens públicas do item. A parcela prevista de erro é repartida conforme a distribuição dos erros observados em cada faixa de 25 pontos, ponderada pela probabilidade posterior da faixa e de erro. Exigimos área verificada integralmente, gabarito compatível, ao menos 30 erros válidos em cada faixa usada e cobertura de 80% ou mais da massa de erro prevista. A distribuição é normalizada sobre as faixas elegíveis.

A simulação considera respostas A a E. Os cortes são escolhas exploratórias do projeto. Os erros da população do ENEM podem diferir dos de uma turma e a proficiência publicada pode incluir o próprio item. A simulação ainda precisa de validação com novas aplicações. Evite usar essa estimativa para atribuir notas ou inferir a intenção de um estudante.

## Privacidade e exportação

Os cálculos usam JavaScript no navegador, sem chamadas a um modelo de linguagem. O aplicativo busca as fichas públicas no repositório. O painel não envia respostas, perfis ou históricos ao GitHub, à API ou ao MCP. A opção de manter histórico é desmarcada inicialmente. Se for ativada, os dados ficam no armazenamento local do perfil do navegador, sem criptografia adicional ou sincronização entre aparelhos. Em máquina compartilhada, prefira o modo de sessão e salve uma cópia em local privado. Limpar os dados do navegador pode apagar fichas e resultados.

Em **Meus dados** ficam disponíveis os arquivos seguintes.

| Arquivo | Uso |
| --- | --- |
| Histórico JSON | Cópia privada de todas as avaliações, respostas, fichas e graus de certeza. A restauração permite unir históricos e confirma as substituições. |
| Resultados TSV | Acertos, contagens, estimativas por área e respostas dos estudantes da avaliação selecionada. |
| Evidências TSV | Dados acumulados por descritor e habilidade dos estudantes da avaliação selecionada. |
| Resumo de descritores e habilidades | Apenas o recorte selecionado, de uma pessoa ou da turma. Traz acertos e respostas válidas da prova e vetores de evidência acumulada por código. Omite identificação, datas, hipóteses, enunciados e respostas item a item. Mantenha também esse resumo em caráter privado. |

O resumo traz a ordem dos campos em `colunas` e `colunas_detalhes`. O índice fica nulo quando há poucos itens. Não há treinamento de IA, classificação demográfica ou estimativa de motivos psicológicos. Para uma análise futura, o vocabulário de códigos pode ser fornecido separadamente, uma vez por conjunto de dados.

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

A [API de descritores](https://banco-enem-professor.dimpledsequoia16.chatgpt.site/v2/descritores?ano=2025&area=CH&id=141102) expõe só a versão pública. A mesma estrutura aparece em `descritores` nas consultas de questão e no MCP. A chave mantém ano, área e identificador, inclusive entre cadernos. A ordem de `alternativas[letra].sinais` corresponde ao principal seguido dos secundários. Em fichas de versão 2, `alternativas[letra].sinais_habilidades` segue a ordem de `habilidades`. A ausência de ficha resulta em `origem: "pendente"`, campos nulos e vetores vazios. O editor usa `local` no dispositivo e a versão publicada tem origem `revisada`. Consulte o [guia de integração](INTEGRACAO.md).

As funções de cálculo estão em [apuracao.js](site/v2/apuracao.js), [evidencias.js](site/v2/evidencias.js) e [previsao.js](site/v2/previsao.js) e o esquema validado em [descritores.js](site/v2/descritores.js). Execute os testes com Node.js 22 ou superior. O teste do portal em navegador também percorre edição, importação, exportação, persistência e diferentes larguras de tela.
