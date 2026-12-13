"""Publicação por CO_ITEM. Usa vetores de resposta, nunca o número impresso isolado."""
from collections import defaultdict,Counter
from pathlib import Path
import concurrent.futures as futures
import json,re,tempfile,subprocess,urllib.request
import fitz
from enem_v2.booklet import parse_gabarito, extract_pdf, lines, HEADER, is_footer, plain, split_content, inep_tls_context
from enem_v2 import LETTERS
from enem_v2.publish import write_json
BASE=Path(__file__).resolve().parents[1]
def forms(ref):
    grouped=defaultdict(dict)
    for raw in ref["itens"]:
        q=dict(zip(ref["colunas"],raw))
        for code,n,lang,version in q["posicoes"]:
            for l in ([0,1] if q["area"]=="LC" and lang is None and ref["ano"]>2009 else [lang]):
                grouped[(q["area"],code,version,l)][n]=q
    return [(a,c,l,sorted(d.items())) for (a,c,v,l),d in grouped.items() if len(d)==45]
def match(candidates,area,lang,keys):
    # Permit missing source items, never a mismatch on the item being published.
    if len(keys)<40:return {}
    scores=defaultdict(list)
    for a,c,l,rows in candidates:
        if a!=area or l!=lang and a=="LC":continue
        score=sum(i in keys and keys[i]==q["gabarito_original"] and not q["anulado_ou_abandonado"] for i,(_,q) in enumerate(rows))
        if score>=39:scores[score].append((c,rows))
    if not scores:return {}
    best=scores[max(scores)]
    if len({tuple(q['id'] for _,q in rows) for c,rows in best})!=1:return {}
    out={}
    for i,(p,q) in enumerate(best[0][1]):
        if i not in keys or q["anulado_ou_abandonado"] or q['gabarito']!=keys[i]:continue
        out[i]=(area+'/'+q["id"],[dict(co_prova=c,posicao_inep=rs[i][0]) for c,rs in best])
    return out
def blocks(y):
    if y==2009:return [("CN",1),("CH",46),("LC",91),("MT",136)]
    return [('LC',1),('CH',46),('CN',91),('MT',136)] if y>=2017 else [('CH',1),('CN',46),('LC',91),('MT',136)]
def pairs(inventory):
    fs=inventory['arquivos']
    for i,f in enumerate(fs[:-1]):
        if f['tipo']!='prova':continue
        s=plain(f['contexto'])
        if re.search('ampliad|braile|libras|ledor|videoprova',s):continue
        k=fs[i+1]
        if k['tipo']!='gabarito':continue
        url=f['url'];gab=k['url']
        if not all(u.startswith('https://download.inep.gov.br/') for u in [url,gab]):continue
        yield url,gab
def download(pair):
    def read(url):
        with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Banco ENEM educacional'}),context=inep_tls_context(),timeout=25) as s:
            data=s.read(60*1024*1024)
            if b'%PDF' not in data[:256]:raise ValueError('sem PDF')
            return data
    url,gab=pair
    for attempt in range(2):
        try:return url,gab,read(gab),read(url)
        except Exception as e:print('Tentativa',attempt+1,url,str(e)[:70],flush=True)
    return None
def from_pdf(data,candidates,y,items,out,inventory):
    url,gab,gb,pv=data
    with tempfile.TemporaryDirectory() as d:
        keypath=Path(d)/'gb.pdf';keypath.write_bytes(gb);keys=parse_gabarito(keypath)
        mapping={}
        variant=0 if 'ingles' in url.lower() else 1 if 'espanhol' in url.lower() else None
        for a,start in blocks(y):
            for lang in ([0,1] if a=='LC' and y>2009 else [None]):
                if a=="LC" and variant is not None and lang!=variant:continue
                def column(i):return 1 if lang and i<5 and variant is None else 0
                block={i:keys[start+i][column(i)] for i in range(45) if start+i in keys and len(keys[start+i])>column(i)}
                for i,(key,pos) in match(candidates,a,lang,block).items():
                    if key not in items:mapping[(i+start,(lang or 0)+1 if i<5 and variant is None else 1)]=(key,pos,block[i])
        # Previously verified pilot pages also require the exact official file hash.
        pilot={(r["numero_caderno"],r["pagina"]):(k,r) for k,rs in inventory.get('referencias_itens',{}).items() for r in rs if r['pdf']==url and r['status']=='posicao_conferida_itens_inep' and k not in items}
        if not mapping and not pilot:return 0
        pdf=Path(d)/'pv.pdf';pdf.write_bytes(pv)
        rows=extract_pdf(pdf,url);n=0
        counts=Counter(r['numero'] for r in rows)
        with fitz.open(pdf) as doc:
            for r in rows:
                num=r['numero'];pair=(num,r['ocorrencia'])
                if pair not in mapping:continue
                if counts[num]>1 and not (y>2009 and (1 if y>=2017 else 91)<=num<=(5 if y>=2017 else 95)):continue
                if (1 if y>=2017 else 91)<=num<=(5 if y>=2017 else 95) and y>2009 and counts[num]!=(2 if variant is None else 1):continue
                key,pos,gabkey=mapping[pair]
                if key in items:continue
                if (num,r['pagina']) in pilot and counts[num]==1:
                    k,old=pilot[(num,r['pagina'])]
                    if old['sha256_pdf']!=r['sha256_pdf'] or k!=key:continue
                page=doc[r["pagina"]-1];box=fitz.Rect(r["bbox"])
                if box.height<42 or box.width<120:continue
                seq=[s for b,s in lines(page,box) if not HEADER.match(s) and not(is_footer(s) and b.y0>page.rect.height*.87)]
                raw=split_content(seq);stem=' '.join(raw["enunciado_integral"].split())
                if len(stem)<5:continue
                jpg=page.get_pixmap(clip=box,dpi=155,alpha=False)
                target=out/'figuras'/str(y)/(key+'.jpg');target.parent.mkdir(parents=True,exist_ok=True)
                target.write_bytes(jpg.tobytes('jpeg',jpg_quality=87))
                items[key]=dict(numero=num,gabarito=gabkey,posicoes=pos,modo='facsimile',imagem=target.relative_to(out).as_posix(),texto=stem,alternativas=raw["alternativas"],fonte=url+'#page='+str(r['pagina']),gabarito_pdf=gab,status='recorte_automatico_conferir_original')
                n+=1
        return n
def publish(args,commit,dev,hf):
    out=args.saida/'publicados';out.mkdir(parents=True,exist_ok=True)
    summary=[]; queue=[]
    # The mirror proposes correspondences. Gate every publication on the actual
    # per-item official source, including positions and answer agreement.
    official=Path('catalogo-inep')
    if not official.exists():
        subprocess.run(['git','clone','--quiet','--depth=1','--single-branch','--branch','data/microdados-v2','https://github.com/rizomaeducacao/Banco-ENEM.git',str(official)],check=True)
    official=official/'dados/v2' 
    for y in range(2009,2026):
        ref=json.loads((args.referencia/f'{y}.json').read_text());cand=forms(ref)
        inv=json.loads((BASE/f'dados/v2-cadernos/{y}.json').read_text())
        items={};sources={}
        previous=out/f'{y}.json'
        if previous.exists():
            for item,entry in json.loads(previous.read_text()).items():
                items[item]={**entry,'anterior':True}
        if y<2024:records=dev(args.fonte,y,commit)
        else:
            records=[]
            if y==2024:
                try:
                    from mapear_conteudo_v2 import HF
                    records=hf()
                    sources={str(x["id"]):x for x in map(json.loads,urllib.request.urlopen(HF,timeout=35).read().decode().splitlines())}
                except Exception as e:print(e)
        for area,start in blocks(y):
            for lang in ([0,1] if area=='LC' and y>2009 else [None]):
                block={r['index']-start:r for r in records if start<=r['index']<start+45 and r['lingua'] in (None,{0:'ingles',1:'espanhol'}.get(lang))}
                for i,(key,pos) in match(cand,area,lang,{i:r['gabarito'] for i,r in block.items()}).items():
                    r=block[i]
                    if lang is not None and i<5 and not r['lingua']:continue
                    doc=json.loads((args.fonte/'public'/r['url'].split('/public/')[-1]).read_text()) if y<2024 else sources.get(r['record_id'])
                    if not doc or key in items:continue
                    items[key]=dict(numero=r['index'],gabarito=r['gabarito'],posicoes=pos,ref={**r,'numero_caderno':r['index']},doc=doc)
        # Prefer one conventional booklet per application and day, with backups.
        groups=defaultdict(list)
        for pv,gb in pairs(inv):
            group=re.sub(r'(?i)(cd|caderno)_?0?\d+.*|_0?\d+_(azul|rosa|branc.|amarel.|cinza|verde).*','',pv)
            groups[group].append((pv,gb))
        selected=list(dict.fromkeys(pair for g in groups.values() for pair in g[:1]))
        # Alternate colors and applications resolve gaps from missing or unreadable PDFs.
        extra={2009:['dia2_caderno5'],2010:['dia1_caderno2','dia2_caderno6'],
               2013:['D1_CD6.'],2014:['terceira_aplicacao_D2_CD6.'],2016:['P2_05_','D2_CD13.','D2_CD14.'],
               2017:['P2_02_','P2_06_','PPL_D1_CD4.','PPL_D2_CD8.'],
               2020:['digital_D1_CD1_','digital_D2_CD5.','digital_D1_CD3_','digital_D2_CD6.'],
               2021:['digital_D1_CD1_','digital_D2_CD5.','PPL_D2_CD6.','PPL_D2_CD7.','impresso_D2_CD7.'],
               2025:['D3_CD1.','D3_CD2.','D1_CD3.','D2_CD7.','D5_CD4.','D6_CD6.']}
        if previous.exists() and any(x.get("anterior") for x in items.values()):
            selected=[]
            if y in (2009,2013,2016,2025):extra[y]=[]
            if y==2021:extra[y]=extra[y][:2]
        selected=list(dict.fromkeys(selected+[pair for pair in pairs(inv) if any(t.lower() in pair[0].lower() for t in extra.get(y,[]))]))
        queue.append((y,cand,inv,items,selected))
        print(y,len(items),'estruturadas, pares para conferir',len(selected),flush=True)
    with futures.ThreadPoolExecutor(5) as pool:
        for y,cand,inv,items,pairs_ in reversed(queue):
            for data in pool.map(download,pairs_):
                if not data:continue
                try:from_pdf(data,cand,y,items,out,inv)
                except Exception as e:print(y,'erro de leitura',str(e)[:150],flush=True)
            for key in list(items):
                f=official/str(y)/(key+'.json')
                q=json.loads(f.read_text()) if f.is_file() else {}
                x=items[key];pos={(p['co_prova'],p['posicao_inep']) for p in q.get('posicoes',[])}
                if q.get('origem')!='inep_download_integral' or q.get('anulado_ou_abandonado') or q.get('gabarito')!=x['gabarito'] or not any((p['co_prova'],p['posicao_inep']) in pos for p in x['posicoes']):
                    print('Vínculo pendente',y,key,flush=True)
                    del items[key]
            with tempfile.TemporaryDirectory() as tmp:
                f=Path(tmp)/'items.json';write_json(f,items)
                subprocess.run(['node',str(BASE/'scripts/normalizar_publicacao.mjs'),str(f),str(y),str(out)],check=True)
            saved=json.loads((out/f'{y}.json').read_text())
            total=len(saved);pdfs=sum(x["conteudo"]["modo"]=="facsimile" for x in saved.values())
            if total==0:raise ValueError(f"Publicação vazia em {y}. Verificar catálogo e fontes.")
            summary.append(dict(ano=y,total=total,recortes=pdfs,editaveis=total-pdfs))
            print('PUBLICADO',summary[-1],flush=True)
    write_json(out/'indice.json',dict(anos=summary,total=sum(x['total'] for x in summary),fontes=['INEP','enem.dev / GPL-2.0 / '+commit,'Maritaca AI / Apache-2.0'],nota='Conteúdo para revisão pedagógica. Verifique fórmulas, figuras e recortes no caderno de origem.'),pretty=True)
