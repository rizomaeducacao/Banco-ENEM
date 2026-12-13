"""Audit preserved official aggregates. Never remap a response or relax identity checks.

An area with less than 95% mapped presentations is not released with statistics.
No rows from the original microdata are read, copied, or published here.
"""
import argparse
from pathlib import Path
from enem_v2.publish import get_json, write_json, validate_year
from enem_v2.quality import area_quality,edition_quality,PUBLIC

YEARS={2009,2015,2016,2017,2018,2019,2020,2021,2025}

def reclassify(root):
    for f in sorted(root.rglob("manifest.json")):
        m=get_json(f);year=m["ano"]
        if year not in YEARS:continue
        if m["origem"]["tipo"]!="inep_download_integral":raise ValueError(f"Fonte inválida {year}")
        validate_year(f.parent.parent,year)
        q=area_quality(m["auditoria_resultados"]);status=edition_quality(q)
        if status not in PUBLIC:continue
        idx=get_json(f.parent/"indice.json")
        for a,rows in idx["areas"].items():
            for row in rows:
                p=f.parent/a/(row["id"]+".json")
                d=get_json(p)
                if q[a]["status"] not in PUBLIC and d.get("proficiencia") is not None:
                    raise ValueError(f"{year}/{a}: estatísticas não elegíveis não podem ser publicadas")
                d["qualidade_area"]=q[a]
                write_json(p,d)
        m["status"]=idx["status"]=status;m["qualidade_areas"]=idx["qualidade_areas"]=q
        m["notas_metodologicas"].append("Revisão por área: registros não mapeados, códigos desconhecidos e suas exclusões permanecem auditados. Cobertura inferior a 99% não é rotulada como integral; área abaixo de 95% não publica frequências.")
        write_json(f,m,pretty=True);write_json(f.parent/"indice.json",idx)
        validate_year(f.parent.parent,year,require_official=True,allow_partial=True)
        print(year,status,{a:round(v["cobertura_mapeamento"]*100,3) for a,v in q.items()},flush=True)

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("root",type=Path);a=p.parse_args();reclassify(a.root)
