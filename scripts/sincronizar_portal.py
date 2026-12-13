"""Copia o portal e gera o worker no checkout de hospedagem já preparado."""
import argparse
from pathlib import Path
from shutil import copytree

ROOT = Path(__file__).resolve().parents[1]
CLIENT = ROOT / 'site' / 'v2'


def montar(destino):
    if not (destino / '.openai' / 'hosting.json').is_file():
        raise ValueError('Use o diretório de hospedagem do Banco ENEM.')
    if not (destino / 'client' / 'vendor').is_dir():
        raise ValueError('Prepare client/vendor com a saída do build do portal.')
    copytree(CLIENT, destino / 'client', dirs_exist_ok=True)
    # Apenas os módulos puros necessários no servidor. O worker não recebe respostas.
    tri = (CLIENT / 'tri.js').read_text().split('export function showParameters')[0]
    matriz = (CLIENT / 'pedagogy.js').read_text()
    fichas = (CLIENT / 'descritores.js').read_text().split('export function fichaLocal')[0]
    fichas = fichas.replace('import {DADOS_BNCC} from "./bncc-dados.js";', (CLIENT / 'bncc-dados.js').read_text())
    api = (ROOT / 'api' / 'v2-worker.js').read_text().splitlines()
    server = '\n'.join(l for l in api if not l.startswith(('import ', 'export default api;')))
    router = """export default {async fetch(request,env,ctx){
 const url=new URL(request.url);
 if(url.pathname==='/mcp'||url.pathname==='/v2'||url.pathname.startsWith('/v2/'))return api.fetch(request,env);
 if(!env.ASSETS)return new Response('Arquivo indisponível',{status:404});
 if(url.pathname==='/ia'){url.pathname='/integrar.html';return env.ASSETS.fetch(new Request(url,request))}
 return env.ASSETS.fetch(request)
}};
"""
    (destino / 'worker' / 'index.js').write_text('\n'.join([tri,matriz,fichas,server,router]))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('checkout', type=Path)
    montar(parser.parse_args().checkout)

