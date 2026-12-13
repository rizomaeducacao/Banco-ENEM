# Banco ENEM

## Uso e hierarquia

A tarefa principal é escolher uma questão e conferir se ela serve para a prova. O contador de Minha prova fica disponível em todas as áreas do acervo. A prova abre por cima da página e conserva a busca, a posição de leitura e a aba atual ao fechar.

Em telas grandes, a lista fica à esquerda, a questão ocupa o centro e a análise aparece à direita. Na aba Estatísticas, o gráfico maior ocupa o centro e as frequências da faixa escolhida substituem o gráfico menor. O texto oficial da habilidade acompanha a questão. A fonte completa e os demais assuntos ficam na aba Fontes.

Até 1080 px, a dificuldade fica acima do enunciado. As contagens ficam logo abaixo do gráfico ampliado. Até 760 px, a navegação inferior alterna entre banco, questão e prova. Em telas curtas, a distribuição dos níveis começa recolhida para dar espaço às questões selecionadas.

## Tipografia, cor e forma

Use Outfit para títulos e Onest para leitura e controles, com numerais tabulares para comparar as escalas. Os arquivos locais e suas licenças ficam em `site/v2/fonts`. O texto das questões usa entrelinha de 1,68. O espaçamento segue os valores de `site/v2/tokens.css`.

O fundo de leitura é branco. O violeta marca a seleção, o foco e a ação de acrescentar à prova. Verde acompanha o gabarito com um sinal de confirmação. O nível de dificuldade sempre aparece por escrito. Cada curva é identificada pela letra da alternativa e tem os valores numéricos disponíveis na consulta por faixa.

## Apresentação dos dados

Mantenha 0 a 10 e o parâmetro b convertido em pontos na mesma linha. A normalização usa os extremos das proficiências dos participantes da respectiva área em 2023. Os níveis usam os quintis dos parâmetros dos itens, por área. Em provas mistas, a média de b fica indisponível. A média normalizada informa quantas questões têm parâmetro válido.

A prévia usa preferencialmente faixas de 25 pontos. A aba de estatísticas permite selecionar 1, 5, 10, 25 ou 50 pontos. As faixas incluem o limite inferior e excluem o superior. A curva teórica tem traço pontilhado. Lacunas, falta de enunciado e cobertura parcial devem ficar identificáveis. Preserve as ilustrações das fontes e permita ampliá-las por toque ou teclado.

## Verificação

O teste de navegador em `scripts/test_portal.py` utiliza dados da prova de Humanas de 2023 e confere o fluxo de busca, consulta de proficiências, ordenação e exportação no computador. Em 390 px verifica as escalas, a consulta por faixa e o acesso à montagem e à formatação. A busca neural tem teste próprio em `scripts/test_neural_browser.py`.
