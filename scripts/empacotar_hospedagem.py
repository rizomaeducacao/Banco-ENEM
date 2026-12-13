"""Gera pacotes estático e Node para cPanel/VPS, a partir dos assets compilados."""
from pathlib import Path
from tempfile import TemporaryDirectory
from shutil import copytree, copyfile
from urllib.parse import urlparse
import argparse
import json
import zipfile

ROOT=Path(__file__).resolve().parents[1]
CURRENT="https://banco-enem-professor.dimpledsequoia16.chatgpt.site"
DEFAULT_PORTAL="https://austral.lat/banco/"


def valid_url(url):
    u=urlparse(url)
    if u.scheme not in ("https","http") or not u.netloc or u.username or u.password or u.query or u.fragment:
        raise ValueError("Use uma URL pública sem parâmetros ou credenciais.")
    return url.rstrip("/")


def prepare_assets(src,dst,portal,api):
    copytree(src,dst)
    # Qualquer link de API deve funcionar também em uma visita sem JavaScript.
    for name in ["integrar.html","llms.txt","openapi.json","portal-config.js"]:
        file=dst/name
        text=file.read_text()
        text=text.replace(CURRENT+"/v2",api).replace(CURRENT+"/mcp",api.removesuffix("/v2")+"/mcp").replace(CURRENT+"/ia",portal+"/ia").replace(CURRENT+"/openapi.json",portal+"/openapi.json")
        # Na instalação independente, o MCP especializado deixa de ser o Sites.
        if api!=CURRENT+"/v2":
            text=text.replace("A versão hospedada no ChatGPT Sites exige autenticação da plataforma. Uma instalação independente pode disponibilizar o mesmo servidor de leitura sem chave.","O servidor independente deste pacote aceita consultas públicas de leitura por HTTP.")
            text=text.replace("(a hospedagem atual exige autenticação do ChatGPT Sites)","(instalação independente de leitura)")
        file.write_text(text)
    copyfile(ROOT/"deploy/.htaccess",dst/".htaccess")


def archive(src,out):
    with zipfile.ZipFile(out,"w",zipfile.ZIP_DEFLATED,compresslevel=5) as z:
        for file in sorted(src.rglob("*")):
            if file.is_file():
                z.write(file,file.relative_to(src))


def build(assets,out,portal,static_api,node_api):
    portal=valid_url(portal)
    static_api=valid_url(static_api)
    node_api=valid_url(node_api)
    if not (assets/"vendor/pdf.min.mjs").is_file():
        raise ValueError("Compile os assets primeiro com npm run build.")
    out.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as tmp:
        temp=Path(tmp)
        static=temp/"estatico"
        prepare_assets(assets,static,portal,static_api)
        (static/"INSTALACAO.txt").write_text(
            "BANCO ENEM — PORTAL ESTÁTICO\n"
            "Extraia neste diretório público do seu domínio: "+portal+"/\n"
            "No cPanel, use File Manager e a pasta banco dentro da raiz de documentos do austral.lat.\n"
            "Abra "+portal+"/ e "+portal+"/ia (alternativa: /integrar.html).\n"
            "O banco lê os arquivos públicos do GitHub. A API avançada deste pacote está em "+static_api+".\n"
            "Para migrar a API, gere novamente o pacote com --static-api apontando para o novo backend.\n"
            "O histórico e a prova são locais ao navegador; exporte suas cópias antes de mudar de domínio.\n"
        )
        archive(static,out/"banco-enem-cpanel-estatico.zip")
        node=temp/"node"
        node.mkdir()
        prepare_assets(assets,node/"public",portal,node_api)
        for rel in ("api/v2-worker.js","site/v2/tri.js","site/v2/pedagogy.js","site/v2/descritores.js","site/v2/bncc-dados.js"):
            p=node/rel;p.parent.mkdir(parents=True,exist_ok=True);copyfile(ROOT/rel,p)
        for rel in ("api/package.json","site/v2/package.json"):
            (node/rel).write_text('{"type":"module"}\n')
        copyfile(ROOT/"deploy/server.mjs",node/"server.mjs")
        prefix=urlparse(node_api.removesuffix("/v2")).path.rstrip("/")
        origin=f"{urlparse(node_api).scheme}://{urlparse(node_api).netloc}"
        defaults={"PORTAL_URL":portal+"/","BASE_PATH":prefix,"API_ORIGIN":origin}
        startup="\n".join(f"process.env.{k} ||= {json.dumps(v)};" for k,v in defaults.items())
        (node/"app.js").write_text(startup+"\n"+(ROOT/"deploy/app.js").read_text())
        (node/"package.json").write_text(json.dumps({"name":"banco-enem-independente","private":True,"version":"2.2.0","engines":{"node":">=22"},"scripts":{"start":"node app.js"}},indent=2)+"\n")
        (node/"INSTALACAO.txt").write_text(
            "BANCO ENEM — PORTAL + API + MCP\n"
            "Node.js 22+; nenhuma dependência npm em produção.\n"
            "cPanel: extraia em pasta de aplicativos fora de public_html; registre app.js na URL "+portal+"/.\n"
            "VPS: execute node app.js e use um proxy reverso HTTPS para a porta local 8787.\n"
            "Variáveis de ambiente opcionais: PORT, HOST, PORTAL_URL, BASE_PATH, API_ORIGIN.\n"
            "O endereço publicado da API deste pacote é "+node_api+"; MCP: "+node_api.removesuffix("/v2")+"/mcp.\n"
            "Consulte o guia HOSPEDAGEM.md para configurar a hospedagem e testar.\n"
        )
        copyfile(ROOT/"HOSPEDAGEM.md",node/"HOSPEDAGEM.md")
        archive(node,out/"banco-enem-node.zip")
    print(f"Pacotes gerados em {out}")


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--assets",type=Path,default=ROOT/"dist/v2")
    p.add_argument("--output",type=Path,default=ROOT/"pacotes")
    p.add_argument("--portal",default=DEFAULT_PORTAL)
    p.add_argument("--static-api",default=CURRENT+"/v2")
    p.add_argument("--node-api",default=None)
    args=p.parse_args()
    build(args.assets,args.output,args.portal,args.static_api,args.node_api or args.portal.rstrip("/")+"/v2")
