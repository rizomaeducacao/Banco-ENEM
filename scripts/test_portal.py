"""Fluxo real: catálogo INEP, questão estruturada, curvas, prova e exportação."""
import json
import sqlite3
import tempfile
import zipfile
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from pypdf import PdfReader

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
Thread(target=server.serve_forever, daemon=True).start()
root = 'http://127.0.0.1:' + str(server.server_port)
cfg = {'data': root+'/fixtures/dados/v2', 'reference': root+'/dados/v2-referencia',
       'booklets': root+'/dados/v2-cadernos', 'content': root+'/content-fixtures/dados/v2-conteudo',
       'topics': root+'/content-fixtures/dados/v2-assuntos',
       'pedagogy': root+'/content-fixtures/dados/v2-pedagogia',
       'semantic': root+'/content-fixtures/dados/v2-semantica',
       'semanticLite': root+'/content-fixtures/dados/v2-semantica-leve'}
with sync_playwright() as p, tempfile.TemporaryDirectory() as folder:
    browser = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 1440, 'height': 1100}, device_scale_factor=1)
    page.set_default_timeout(30000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script('window.ENEM_V2_CONFIG='+json.dumps(cfg))

    def query(item):
        page.locator('#search').fill(item)
        page.locator('#question-list .q-main').first.click()
        expect(page.locator('#detail-info')).to_contain_text(item)
        expect(page.locator('#content-status')).to_have_text('Texto editável', timeout=60000)

    def download(selector, extension):
        with page.expect_download(timeout=90000) as download_info:
            page.locator(selector).click()
        obj = download_info.value
        assert obj.suggested_filename.endswith(extension), obj.suggested_filename
        path = Path(folder) / obj.suggested_filename
        obj.save_as(path)
        return path

    page.goto(root+'/dist/v2/index.html')
    expect(page.locator('#prob')).to_contain_text('%')
    page.locator('#prof').press('ArrowRight')
    expect(page.locator('#score')).to_have_text('751 pontos')
    page.locator('.classic').click()
    expect(page.locator('#year')).to_have_value('2023')
    page.locator('#area').select_option('CH')
    if Path('content-fixtures/dados/v2-conteudo/publicados/indice.json').exists():
        expect(page.locator('#only-content')).to_be_checked()
        expect(page.locator('.q-row.active .q-excerpt')).to_be_visible()
        page.goto(root+'/dist/v2/internacional.html?ano=2025&area=CH&id=141102')
        expect(page.locator('#content-status')).to_have_text('Recorte original',timeout=60000)
        expect(page.locator('.scan-key')).to_contain_text('Gabarito')
        page.locator('.transcript summary').click()
        expect(page.locator('.transcript')).to_contain_text('Macedônia')
        page.goto(root+'/dist/v2/banco.html')
        expect(page.locator('#year')).to_have_value('2023')
        page.locator('#area').select_option('CH')
    # Search source words, accents, and curricular tags. Check a real source item.
    expect(page.locator('#topic-status')).to_contain_text('pesquisáveis por texto')
    page.locator('#search').fill('Foucault')
    expect(page.locator('#question-list .q-main').filter(has_text='141350')).to_be_visible()
    page.locator('#search').fill('')
    page.locator('#discipline').select_option('geografia')
    page.locator('#topic').select_option('geografia.urbano')
    expect(page.locator('#question-list .q-main').first).to_be_visible()
    assert page.locator('#question-list .q-theme').first.inner_text()
    page.locator('#search').fill('urbanizacao')
    expect(page.locator('#question-list .q-main').first).to_be_visible()
    page.locator('#year').select_option('all')
    expect(page.locator('#bank-status')).to_contain_text('edições carregadas', timeout=90000)
    expect(page.locator('#question-list .q-main').first).to_be_visible()
    assert page.locator('#question-list .q-main').count()>2
    page.locator('#reset-filters').click()
    page.locator('#mode-ai').click()
    page.locator('#ai-query').fill('Quero uma questão sobre crescimento das cidades, moradia, periferias e desigualdade no espaço urbano')
    page.locator('#ai-go').click()
    expect(page.locator('#ai-status')).to_contain_text('resultados por afinidade', timeout=60000)
    expect(page.locator('#question-list .q-main').first).to_contain_text('Urbanização')
    expect(page.locator('#question-list .q-semantic').first).to_be_visible()
    page.locator('#mode-word').click()
    print('Busca contextual leve com descrição natural e vetores reais confirmada', flush=True)
    page.locator('#year').select_option('2023')
    expect(page.locator('#bank-status')).to_contain_text('2023')
    page.locator('#reset-filters').click()
    print('Busca por assunto, texto sem acento e todas as edições verificada', flush=True)
    query('141350')
    expect(page.locator('#detail-id')).to_have_text('Questão 81')
    expect(page.locator('.q-row.active .q-excerpt')).to_be_visible()
    for parameter in ['a','b','c']:
        page.locator('[data-tri="'+parameter+'"]').click()
        expect(page.locator('#tri-dialog')).to_be_visible()
        assert len(page.locator('#tri-reading').inner_text())>25
        page.keyboard.press('Escape')
    assert page.locator('#a-label').inner_text() in ['Muito baixa','Baixa','Moderada','Alta','Muito alta']
    expect(page.locator('#question-body .alternatives li')).to_have_count(5)
    expect(page.locator('#question-body .prompt')).not_to_contain_text('gestão das ilicitudes')
    assert page.evaluate('document.documentElement.scrollHeight <= innerHeight')
    expect(page.locator('#skill-code')).to_have_text('H12')
    assert len(page.locator('#skill-text').inner_text())>30
    scale=json.loads(Path('content-fixtures/dados/v2-pedagogia/escala.json').read_text())['areas']['CH']
    actual_b=float(page.locator('#detail-raw-b').inner_text().replace(',','.'))
    expected=10*(actual_b-scale['min'])/(scale['max']-scale['min'])
    assert abs(float(page.locator('#detail-b').inner_text().split('/')[0].replace(',','.'))-expected)<.06
    level=sum(actual_b>=v for v in scale['quintis'])
    expect(page.locator('#detail-raw-b')).to_be_visible()
    assert 737 <= float(page.locator('#detail-raw-b').inner_text().replace(',','.')) <= 739
    assert abs(page.locator('#detail-b').bounding_box()['y']-page.locator('#detail-raw-b').bounding_box()['y'])<=2
    expect(page.locator('#detail-difficulty-label')).to_have_text(['Muito fácil','Fácil','Média','Difícil','Muito difícil'][level])
    page.locator('details.advanced summary').click()
    page.locator('#skill').select_option('CH:12')
    expect(page.locator('#selected-skill')).to_contain_text('H12')
    page.locator('#difficulty').select_option(str(level))
    expect(page.locator('#question-list .q-main').first).to_contain_text('141350')
    page.locator('#reset-filters').click()
    print('120 habilidades, destaque textual, dificuldade e filtros verificados', flush=True)
    expect(page.locator('#mini-chart path')).to_have_count(5)
    page.locator('#preview-curve').click()
    expect(page.locator('#view-stats')).to_be_visible()
    page.locator('#curve-width').select_option('1')
    page.locator('#curve-note').fill('729')
    expect(page.locator('#band-grid')).to_contain_text('59,6%')
    expect(page.locator('#band-n')).to_contain_text('433')
    page.locator('#curve-note').fill('750')
    expect(page.locator('#band-grid')).to_contain_text('72,9%')
    expect(page.locator('#band-n')).to_contain_text('203')
    print('Curvas reais: 729 e 750 confirmadas', flush=True)
    page.locator('#detail-add').click()
    page.locator('[data-detail-tab=question]').click()
    query('141136')
    page.locator('#detail-add').click()
    expect(page.locator('#top-count')).to_have_text('2')
    page.locator('#jump-exam').click()
    expect(page.locator('#exam-drawer')).to_be_visible()
    expect(page.locator('#ready-count')).to_have_text('2/2 com conteúdo')
    assert 730 < float(page.locator('#exam-tri-b').inner_text().replace(',','.')) < 780
    page.locator('#show-curves').click()
    expect(page.locator('#exam-curve-chart .item-cci')).to_have_count(2)
    expect(page.locator('#exam-curve-chart .exam-mean')).to_be_visible()
    page.locator('#profile-value').fill('750')
    expect(page.locator('#profile-slider')).to_have_value('750')
    expect(page.locator('.curve-item-prob').first).to_have_text('66,8%')
    def reading(selector):
        return float(page.locator(selector).inner_text().split('%')[0].replace(',','.'))
    probabilities=[float(n.strip('%').replace(',','.')) for n in page.locator('.curve-item-prob').all_inner_texts()]
    assert abs(reading('#profile-estimate') - sum(probabilities)/2) < .11
    page.locator('.curve-item').last.click()
    expect(page.locator('.item-cci:visible')).to_have_count(1)
    expect(page.locator('#curve-focus-label')).to_have_text('Questão 02')
    page.locator('#curve-reset').click()
    expect(page.locator('.item-cci:visible')).to_have_count(2)
    page.locator('#curve-mode').click()
    expect(page.locator('.item-cci:visible')).to_have_count(0)
    expect(page.locator('.exam-mean')).to_be_visible()
    page.locator('#curve-mode').click()
    page.locator('#show-builder').click()
    page.get_by_role('button', name='Subir questão').last.click()
    expect(page.locator('#exam-list li').first).to_contain_text('Q54')
    page.locator('#show-curves').click()
    expect(page.locator('.curve-item').first).to_contain_text('Q54')
    expect(page.locator('.curve-item-prob').last).to_have_text('66,8%')
    expect(page.locator('#profile-value')).to_have_value('750')
    page.locator('#show-builder').click()
    print('CCI da prova, destaque, proficiência e reordenação verificados',flush=True)
    page.locator('#open-format').click()
    page.locator('[data-setting=title]').fill('Avaliação de teste')
    page.locator('[data-setting=letterCase]').select_option('lower')
    page.locator('[data-setting=marker]').select_option('({L})')
    page.locator('[data-setting=keyMode]').select_option('end')
    expect(page.locator('#document-preview')).to_contain_text('(a)')
    doc = download('#export-docx', '.docx')
    pdf = download('#export-pdf', '.pdf')
    txt = download('#export-txt', '.txt')
    with zipfile.ZipFile(doc) as z:
        xml = z.read('word/document.xml').decode()
        assert '(a)' in xml and 'GABARITO' in xml
    doc_text = txt.read_text(encoding='utf-8')
    assert '(a)' in doc_text and 'GABARITO' in doc_text
    assert doc_text.lower().count('gestão das ilicitudes') == 1
    assert doc_text.index('questão 54') < doc_text.index('questão 81')
    reader = PdfReader(pdf)
    assert reader.pages
    assert '(a)' in ''.join(page.extract_text() for page in reader.pages)
    print('DOCX, PDF, TXT válidos e seleção reordenada', flush=True)
    page.locator('[data-close=format-dialog]').click()
    page.locator('#open-data').click()
    page.locator('#data-width').select_option('1')
    db = download('#download-sqlite', '.sqlite')
    data = download('#download-pack', '.zip')
    sheet = download('[data-tsv="respostas-modelo.tsv"]', '.tsv')
    with sqlite3.connect(db) as con:
        assert con.execute('select co_item from questoes order by ordem').fetchall() == [(141136,), (141350,)]
        assert con.execute('select count(*) from curvas').fetchone()[0] > 0
        assert con.execute('select assuntos_sugeridos from questoes where co_item=141350').fetchone()[0]
        assert con.execute('select habilidade_texto from questoes where co_item=141350').fetchone()[0]
        assert abs(expected - con.execute('select dificuldade_0_10 from questoes where co_item=141350').fetchone()[0]) < .06
        assert con.execute('select count(*) from respostas').fetchone()[0] == 0
    with zipfile.ZipFile(data) as z:
        assert {'questoes.tsv','curvas.tsv','gabarito.tsv','respostas-modelo.tsv','metadados.json','prova.json'} <= set(z.namelist())
    assert sheet.read_text(encoding='utf-8-sig').strip() == 'id_aluno\tQ01\tQ02'
    print('SQLite, TSV e pacote ZIP em ordem, sem dados individuais', flush=True)
    page.locator('[data-close=data-dialog]').click()
    page.reload()
    expect(page.locator('#top-count')).to_have_text('2')
    page.locator('#jump-exam').click()
    expect(page.locator('#exam-drawer')).to_be_visible()
    expect(page.locator('#ready-count')).to_have_text('2/2 com conteúdo', timeout=60000)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    print('Seleção restaurada após recarregar', flush=True)
    # The second HTML has its own identity and shares the same local exam.
    page.locator('#close-exam').click()
    page.locator('#about-data').click()
    page.locator('#edition-switch').click()
    expect(page.locator('html')).to_have_attribute('data-layout','internacional')
    expect(page.locator('#top-count')).to_have_text('2')
    expect(page.locator('#year')).to_have_value('2023')
    query('141350')
    expect(page.locator('.q-title strong')).to_have_text('Questão 81')
    expect(page.locator('#skill-text')).to_be_visible()
    expect(page.locator('#detail-id span')).to_have_css('color','rgb(20, 62, 239)')
    expect(page.locator('#skill-detail')).to_have_css('background-color','rgb(255, 218, 41)')
    page.locator('#jump-exam').click()
    page.locator('#show-curves').click()
    expect(page.locator('.curve-item').first).to_contain_text('Q54')
    expect(page.locator('.item-cci')).to_have_count(2)
    page.locator('#profile-value').fill('750')
    expect(page.locator('.curve-item-prob').last).to_have_text('66,8%')
    page.locator('#show-builder').click()
    page.locator('#open-format').click()
    expect(page.locator('[data-setting=title]')).to_have_value('Avaliação de teste')
    expect(page.locator('#document-preview')).to_contain_text('(a)')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    print('Versão internacional com itens, ordem e formatação compartilhados',flush=True)

    page.locator('[data-close=format-dialog]').click()
    page.locator('#close-exam').click()
    page.locator('[data-detail-tab=descritores]').click()
    page.locator('#f-editar').click()
    expect(page.locator('#f-principal')).to_have_value('')
    expect(page.locator('.f-alt textarea')).to_have_count(5)
    page.locator('#f-principal').fill('TESTE_1')
    page.locator('.f-linha textarea').fill('X')
    page.locator('.f-alt select').first.select_option('1')
    page.locator('#f-salvar').click()
    expect(page.locator('#view-descritores')).to_contain_text('Versão local')
    page.locator('#jump-exam').click()
    page.locator('#analisar-prova').click()
    expect(page.locator('#lancar')).to_be_visible()
    expect(page.locator('#origem')).to_contain_text('2 questões')
    page.locator('#grupo').fill('T1')
    page.locator('#por-arquivo').click()
    page.locator('#texto').fill('id_aluno;Q01;Q02;C01;C02\nZ1;D;A;2;3\nZ2;A;B;0;1')
    page.locator('#guardar').check()
    page.locator('#salvar').click()
    expect(page.locator('#lancar')).to_be_hidden()
    expect(page.locator('.item')).to_have_count(2)
    page.locator('#aluno').select_option('Z1')
    page.locator('[data-tab=dominio]').click()
    expect(page.locator('#painel')).to_contain_text('TESTE_1')
    expect(page.locator('#painel')).to_contain_text('Pouca evidência')
    page.locator('[data-tab=tri]').click()
    expect(page.locator('#painel')).to_contain_text('Faltam')
    page.locator('[data-tab=historico]').click()
    expect(page.locator('.hist')).to_have_count(1)
    page.locator('#abrir-arquivos').click()
    resumo=download('#compacto','.json')
    compacto=json.loads(resumo.read_text())
    assert compacto['escopo']=='individual' and compacto['descritores'][0][0]=='TESTE_1'
    assert 'Z1' not in resumo.read_text()
    copia=download('#backup','.json')
    assert len(json.loads(copia.read_text())['avaliacoes'][0]['alunos'])==2
    page.goto(root+'/dist/v2/aprendizagem.html')
    expect(page.locator('#turma')).to_have_value('T1')
    page.locator('#novo').click()
    page.locator('#nome').fill('Avaliação manual')
    page.locator('#linhas input').first.fill('Z1')
    page.locator('#linhas select').first.select_option('C')
    page.locator('#linhas select').last.select_option('A')
    page.locator('#salvar').click()
    page.locator('[data-tab=dominio]').click()
    page.locator('.trajetoria summary').first.click()
    expect(page.locator('.trajetoria')).to_contain_text('Avaliação manual')
    expect(page.locator('.trajetoria>div')).to_have_count(2)
    print('Ficha local, avaliação, importação, cópia e histórico verificados',flush=True)

    mobile = browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1)
    mobile.add_init_script('window.ENEM_V2_CONFIG='+json.dumps(cfg))
    mobile.on('pageerror', lambda e: errors.append(str(e)))
    if Path('content-fixtures/dados/v2-conteudo/publicados/indice.json').exists():
        mobile.goto(root+'/dist/v2/internacional.html?ano=2025&area=CH&id=141102')
        expect(mobile.locator('.scan-key')).to_be_visible(timeout=30000)
        mobile.locator('[data-tri="a"]').tap()
        expect(mobile.locator('#tri-dialog')).to_be_visible()
        mobile.locator('[data-close="tri-dialog"]').tap()
        mobile.locator('.transcript summary').tap()
        expect(mobile.locator('.transcript')).to_contain_text('Macedônia')
        assert mobile.evaluate('document.documentElement.scrollWidth <= innerWidth')
    mobile.goto(root+'/dist/v2/banco.html')
    expect(mobile.locator('#year')).to_have_value('2023')
    expect(mobile.locator('#discipline')).to_be_visible()
    expect(mobile.locator('#topic')).to_be_visible()
    mobile.locator('#search').fill('141350')
    mobile.locator('#question-list .q-main').first.click()
    expect(mobile.locator('#detail-content')).to_be_visible()
    expect(mobile.locator('#content-status')).to_have_text('Texto editável', timeout=60000)
    expect(mobile.locator('#skill-code')).to_have_text('H12')
    assert abs(float(mobile.locator('#detail-b').inner_text().split('/')[0].replace(',','.'))-expected)<.06
    expect(mobile.locator('#detail-raw-b')).to_be_visible()
    assert abs(mobile.locator('#detail-b').bounding_box()['y']-mobile.locator('#detail-raw-b').bounding_box()['y'])<=2
    assert mobile.evaluate('document.documentElement.scrollWidth <= innerWidth')
    mobile.locator('[data-detail-tab=stats]').click()
    expect(mobile.locator('#curve-chart')).to_be_visible()
    mobile.locator('#curve-width').select_option('1')
    mobile.locator('#curve-note').fill('750')
    expect(mobile.locator('#band-n')).to_contain_text('203')
    assert mobile.evaluate('document.querySelector("#detail-panel").scrollWidth <= innerWidth')
    mobile.locator('#detail-add').click()
    mobile.locator('[data-mobile=exam]').click()
    expect(mobile.locator('#ready-count')).to_have_text('1/1 com conteúdo')
    expect(mobile.locator('#exam-metrics')).not_to_have_attribute('open','')
    expect(mobile.locator('#exam-list .exam-row-main')).to_be_in_viewport()
    mobile.locator('#exam-metrics > summary').click()
    expect(mobile.locator('#diff-hist')).to_be_visible()
    mobile.locator('#exam-open-curve').tap()
    expect(mobile.locator('#exam-curve-chart')).to_be_visible()
    expect(mobile.locator('#curve-coverage')).to_contain_text('coincide')
    mobile.locator('#profile-value').fill('750')
    expect(mobile.locator('#profile-estimate')).to_have_text('66,8%')
    mobile.locator('#profile-slider').press('ArrowLeft')
    expect(mobile.locator('#profile-value')).to_have_value('749')
    mobile.locator('#exam-curve-chart').tap()
    assert abs(int(mobile.locator('#profile-value').input_value()) - 600) < 5
    assert mobile.evaluate('document.querySelector("#exam-panel").scrollWidth <= innerWidth')
    mobile.locator('#show-builder').tap()
    mobile.locator('#open-format').click()
    expect(mobile.locator('#format-dialog')).to_be_visible()
    assert mobile.evaluate('document.documentElement.scrollWidth <= innerWidth')
    mobile.goto(root+'/dist/v2/internacional.html')
    expect(mobile.locator('#top-count')).to_have_text('1')
    expect(mobile.locator('#year')).to_have_value('2023')
    mobile.locator('#search').fill('141350')
    mobile.locator('#question-list .q-main').first.tap()
    expect(mobile.locator('#skill-code')).to_have_text('H12')
    expect(mobile.locator('#detail-b')).to_be_visible()
    expect(mobile.locator('#detail-raw-b')).to_be_visible()
    mobile.locator('#jump-exam').tap()
    mobile.locator('#show-curves').tap()
    mobile.locator('#profile-value').fill('750')
    expect(mobile.locator('#profile-estimate')).to_have_text('66,8%')
    for width in (320,390,820,1081,1280,1440):
        mobile.set_viewport_size({'width':width,'height':844})
        assert mobile.evaluate('document.querySelector("#exam-panel").scrollWidth <= innerWidth')
    mobile.locator('#close-exam').click()
    for width in (1440,1280,1081,820,390,320):
        mobile.set_viewport_size({'width':width,'height':844})
        assert mobile.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert mobile.evaluate('document.querySelector("#detail-panel").scrollWidth <= innerWidth')
    mobile.goto(root+'/dist/v2/aprendizagem.html')
    expect(mobile.locator('#mode')).to_contain_text('Demonstração')
    mobile.locator('#aluno').select_option('E01')
    for width in (390,320,768,1280):
        mobile.set_viewport_size({'width':width,'height':844})
        for name in ('tri','itens','historico','dominio'):
            mobile.locator('[data-tab='+name+']').click()
            assert mobile.evaluate('document.documentElement.scrollWidth <= innerWidth'), (name, width)
    assert not errors, errors
    print('Mobile, navegação e formatação verificados', flush=True)
    browser.close()
server.shutdown()
