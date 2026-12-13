"""Transparent area-level coverage gates for official response aggregates."""
from . import AREAS
FULL="validado_inep"
PARTIAL="validado_inep_parcial"
REVIEW="requer_revisao"
PUBLIC={FULL,PARTIAL}
# Unknown symbols are excluded from all presented-response denominators.
# Insignificant malformed cells may be retained in the separate 'outra' count.
MAX_UNKNOWN_RATE=1e-6

def area_quality(qa):
    out={}
    enough=bool(qa and qa.get("registros_resultados_lidos",0)>=100_000)
    for area in AREAS:
        q=(qa or {}).get("areas",{}).get(area,{})
        expected=int(q.get("slots_esperados",0))
        mapped=int(q.get("slots_mapeados",0))
        coverage=mapped/expected if expected else None
        unknown=int(q.get("respostas_codigo_desconhecido",0))
        rare=bool(mapped and unknown/mapped<=MAX_UNKNOWN_RATE)
        status=(FULL if coverage>=.99 else PARTIAL if coverage>=.95 else REVIEW) if enough and coverage is not None and rare else REVIEW
        out[area]={"status":status,"cobertura_mapeamento":coverage,"slots_esperados":expected,
                   "slots_mapeados":mapped,"slots_nao_mapeados":expected-mapped,
                   "respostas_codigo_desconhecido":unknown,
                   "taxa_codigo_desconhecido":unknown/mapped if mapped else None}
    return out

def edition_quality(areas):
    if all(x["status"]==FULL for x in areas.values()):return FULL
    if any(x["status"] in PUBLIC for x in areas.values()):return PARTIAL
    return REVIEW
