# Hospedagem independente do Banco ENEM

Destino planejado: **https://austral.lat/banco/**. O GitHub continua hospedando o acervo público, incluindo arquivos JSON, CSV, recortes e índices. Cada instalação do portal calcula resultados de aprendizagem localmente no navegador, sem armazenar respostas no servidor.

## Escolha o pacote

| Pacote | O que contém | Onde publicar |
| --- | --- | --- |
| banco-enem-cpanel-estatico.zip | Site, fontes, exportação, busca, aprendizagem e página de IA | File Manager do cPanel, dentro da raiz de documentos do domínio |
| banco-enem-node.zip | Site completo + API REST + MCP remoto de leitura | cPanel com Node.js 22+ ou VPS |

O portal estático utiliza diretamente o GitHub para o banco de questões e as estatísticas exibidas no navegador. A versão inicial do pacote estático usa a API já publicada no ChatGPT Sites para os links avançados. É possível mudar o backend sem mudar o portal. Isso permite migrar o site primeiro e o backend depois. Para sair inteiramente do ChatGPT Sites, publique o pacote Node (ou o Worker abaixo) e regenere o pacote estático usando o novo endereço da API.

## 1. cPanel com hospedagem estática

1. Abra File Manager (Gerenciador de arquivos) e localize a raiz de documentos do austral.lat. Frequentemente é public_html.
2. Crie a pasta banco dentro dessa raiz. Se a pasta já existir, faça uma cópia e confira seu conteúdo antes de substituir arquivos.
3. Envie banco-enem-cpanel-estatico.zip e extraia seu conteúdo diretamente nessa pasta. O index.html deve ficar em banco/index.html, e não em uma subpasta extra. Inclua o arquivo .htaccess.
4. Abra https://austral.lat/banco/. A página de IA é https://austral.lat/banco/ia; se a hospedagem não oferecer reescrita de URL, use https://austral.lat/banco/integrar.html.
5. Teste uma questão, a montagem de uma prova, a exportação e os links de IA.

Não é necessário banco de dados, npm ou PHP para a versão estática. O site usa HTTPS e tem os assets de exportação e PDF incluídos.

## 2. API e MCP remoto independente com Node.js

Caso cPanel disponibilize Setup Node.js App, Web Apps ou Application Manager com Node.js 22+, extraia banco-enem-node.zip em um diretório de aplicativos fora da raiz pública. Registre a aplicação em https://austral.lat/banco, usando app.js como arquivo inicial, ambiente de produção. O pacote não depende de npm install em produção. A interface do cPanel varia conforme o provedor.

Use esta opção no lugar do pacote estático se o portal e a API forem hospedados juntos. O aplicativo atende /banco/, /banco/ia, /banco/v2/ e /banco/mcp no mesmo domínio. Se o provedor não oferecer Node.js, mantenha o portal estático no cPanel e hospede a API na VPS ou em um Worker.

### VPS

Descompacte o pacote Node em uma pasta própria. Execute com Node.js 22 ou superior:

```sh
node app.js
```

Por padrão, escuta em 127.0.0.1:8787. Utilize um proxy reverso HTTPS e um gerenciador de processo (por exemplo systemd). Para publicar em um endereço separado, configure o processo com PORTAL_URL=https://austral.lat/banco/, API_ORIGIN com a origem do backend, BASE_PATH vazio se a API estiver na raiz, PORT e HOST conforme o proxy. Gere o pacote estático com --static-api igual ao endereço do novo backend terminado em /v2. Configure HTTPS antes de disponibilizar o MCP. O MCP atende JSON-RPC via Streamable HTTP, sem exigir token, com ferramentas apenas de leitura de dados públicos.

## 3. Cloudflare Worker independente (alternativa à VPS)

O repositório inclui wrangler.jsonc e api/hosting-worker.js. O Worker serve o portal e as rotas dinâmicas, usando o código da API existente. Para o projeto independente, defina PORTAL_URL=https://austral.lat/banco/ no Worker se preferir a interface no cPanel.

Em Linux com Node 22+, Python 3 e fontes DejaVu instaladas, na branch codex/microdados-v2:

```sh
npm install --no-audit --no-fund
npm run build
npx wrangler login
npx wrangler deploy
```

Use no cPanel o pacote estático com --static-api apontando para o endereço HTTPS real do Worker + /v2. O Worker pode receber um subdomínio próprio configurado no painel Cloudflare. Não altere a zona DNS do site principal para publicar apenas o portal no cPanel. Não há credenciais do Cloudflare no repositório. Verifique as cotas e limites do plano escolhido.

Obs.: caso também utilize a interface servida pelo Worker, gere o build com o script de pacotes/configure a URL da API em dist/v2/portal-config.js e os links estáticos; use o endereço do Worker. A interface pode funcionar normalmente no cPanel, mesmo quando só a API externa é usada.

## 4. Gerar novos pacotes

```sh
npm install --no-audit --no-fund
npm run build
python scripts/empacotar_hospedagem.py
```

É necessário Python 3 e fontes DejaVu (em Debian/Ubuntu, pacote fonts-dejavu-core) para o build. Os ZIPs ficam em pacotes/. Para backend separado, acrescente --static-api com a URL real terminada em /v2. Para personalizar a URL do portal e a implantação Node, use --portal e --node-api. Exemplo de formato de comando (substitua a URL de exemplo pela real):

```sh
python scripts/empacotar_hospedagem.py --portal https://austral.lat/banco/ --static-api https://api.exemplo.org/v2 --node-api https://api.exemplo.org/v2
```

## 5. Validar e conectar o assistente

Com a versão Node publicada em austral.lat/banco:

- https://austral.lat/banco/health deve retornar status ok.
- https://austral.lat/banco/v2/curva?ano=2023&area=CH&id=140612&faixa=10&formato=csv deve retornar CSV.
- https://austral.lat/banco/ia apresenta as três formas de consulta.
- https://austral.lat/banco/llms.txt e /openapi.json apresentam o guia e a descrição da API.

Faça uma consulta MCP inicial por POST:

```sh
curl -X POST 'https://austral.lat/banco/mcp' \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"verificacao","version":"1"}}}'
```

No Hermes Agent, para o servidor independente (após verificar a URL):

```yaml
mcp_servers:
  banco_enem:
    url: "https://austral.lat/banco/mcp"
    timeout: 120
```

Se o cliente tentar verificar o conteúdo de GET antes da inicialização, uma versão recente do Hermes oferece skip_preflight: true para o Streamable HTTP legítimo que responde 405 a GET. Use apenas se necessário. Para o MCP oficial do GitHub, veja INTEGRACAO.md; ele usa autenticação própria.

## 6. Migração sem perda de dados

Provas, configurações, fichas locais e histórico são armazenados no navegador por origem. Exporte os arquivos da prova e o histórico em Meus dados antes de trocar o domínio. Reimporte no novo portal. A publicação atual pode continuar ativa até que o novo portal e seu backend tenham sido conferidos. A transferência não cria ou modifica automaticamente o domínio, DNS ou arquivos do cPanel.
