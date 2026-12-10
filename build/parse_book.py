#!/usr/bin/env python3
"""Turn the exported book markdown into structured JSON for the interactive reader."""
import json, re, sys, glob, os, html as htmlmod
from markdown_it import MarkdownIt
from mdit_py_plugins.tasklists import tasklists_plugin
from bs4 import BeautifulSoup, NavigableString
from pygments import highlight
from pygments.lexers import get_lexer_by_name
from pygments.formatters import HtmlFormatter

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, '..', 'book', 'book.md')
OUT = os.path.join(BASE, 'book.json')

md_text = open(SRC, encoding='utf-8').read()

# ---------- 1. text fixes and adaptations for the interactive version ----------
FIXES = [
    ('düən nə etdim', 'dünən nə etdim'),
    ('“bu necə sınacağ?”', '“bu necə sınacaq?”'),
    ('ünsüiyyət', 'ünsiyyət'), ('Ünsüiyyət', 'Ünsiyyət'),
    ('həkayə', 'hekayə'), ('Həkayə', 'Hekayə'),
    ('Dəmək olar sıfır', 'Demək olar ki, sıfır'),
    ('Dəmək olar təsiri yoxdur', 'Demək olar ki, təsiri yoxdur'),
    ('dəmək olar ki', 'demək olar ki'),
    ('inciyəmə', 'incimə'),
    ('“bəli” demsən', '“bəli” desən'),
    ('Çətin gələn yeri sənəddə seçib şərh (comment) yaz və ya çatda soruş. Həmin hissəni daha geniş, əlavə misallarla izah edəcəyəm.',
     'Çətin gələn bölmədə “Sadə izah et” və ya “Başqa misal” düyməsini bas, ya da mətndən bir hissəni seçib “Seçiləni izah et” de. İstənilən sualını “Müəllim” bölməsində yaz.'),
    ('linkini mənə göndər.', 'linkini cavab sahəsinə yaz.'),
    ('Bu kitabın I–IV hissələri onun əsas mövzularını əhatə edir.',
     'Bu kitabın I–IV hissələri onun əsas mövzularını əhatə edir. Sillabusun hər mövzusunun kitabda harada olduğunu [ISTQB xəritəsi](#istqb) göstərir.'),
]
for a, b in FIXES:
    n = md_text.count(a)
    if n == 0:
        print('WARN fix not found:', a[:50], file=sys.stderr)
    md_text = md_text.replace(a, b)

# widget placeholders -> markers
DIAGRAMS = [
    ('V-model', 'vmodel', 1),
    ('vəziyyət keçidləri', 'state', 2),
    ('defektin həyat dövrü', 'buglife', 3),
    ('client-server', 'web', 4),
    ('test piramidası', 'pyramid', 5),
]
lines = md_text.split('\n')
for i, ln in enumerate(lines):
    if ln.startswith('&#91;embedded content:'):
        for key, slug, k in DIAGRAMS:
            if ('embedded content: ' + key) in ln:
                cap = ln.split('embedded content: ', 1)[1].rstrip('\\]').rstrip(']').strip()
                lines[i] = f'@@DIAGRAM:{slug}:{k}:{cap}@@'
                break
        else:
            print('WARN unknown placeholder', ln, file=sys.stderr)
md_text = '\n'.join(lines)

# ---------- 2. split by headings (fence-aware via markdown-it tokens) ----------
md = MarkdownIt('commonmark', {'html': False, 'typographer': False}).enable('table').use(tasklists_plugin)
tokens = md.parse(md_text)
heads = []  # (line, level, text)
for i, t in enumerate(tokens):
    if t.type == 'heading_open':
        level = int(t.tag[1])
        text = tokens[i + 1].content
        heads.append((t.map[0], level, text))
src_lines = md_text.split('\n')

def seg_lines(idx):
    start = heads[idx][0] + 1
    end = heads[idx + 1][0] if idx + 1 < len(heads) else len(src_lines)
    return '\n'.join(src_lines[start:end]).strip('\n')

# ---------- 3. html post-processing ----------
FORMATTER = HtmlFormatter(nowrap=True)
LANG_ALIAS = {'javascript': 'javascript', 'js': 'javascript', 'sql': 'sql', 'bash': 'bash', 'json': 'json',
              'http': 'http', 'gherkin': 'gherkin', 'typescript': 'typescript', 'ts': 'typescript', 'yaml': 'yaml', 'markdown': 'text', 'text': 'text'}
svgs = {}
for key, slug, k in DIAGRAMS:
    p = os.path.join(BASE, 'widgets', f'w{k}.svg')
    svgs[slug] = open(p, encoding='utf-8').read()

# step-by-step diagrams (app.js dga*): parts of the SVG carry data-s (the steps they belong to) and the figure gets
# data-anim + the captions as a hidden list. diagrams.py tags its own drawings; the older SVGs in widgets/ are tagged here.
sys.path.insert(0, BASE)
from diagrams import LEGACY as DG_LEGACY
STEP_ERRS = []
def dga_list(caps):
    li = ''.join('<li>' + re.sub(r'`([^`]+)`', r'<code>\1</code>', htmlmod.escape(c, quote=False)) + '</li>' for c in caps)
    return f'<ol class="dga-steps" hidden>{li}</ol>'
def dga_legacy(slug, fig):
    steps = DG_LEGACY.get(slug)
    if not steps:
        return
    svg = fig.find('svg')
    for n, (cap, sels) in enumerate(steps, 1):
        if not cap.strip() or len(cap) > 220:
            STEP_ERRS.append(f'{slug} step {n}: caption empty or over 220 characters')
        for sel in sels:
            found = svg.select(sel)
            if not found:
                STEP_ERRS.append(f'{slug} step {n}: nothing matches {sel}')
            for el in found:
                have = el.get('data-s', '').split()
                if str(n) not in have:
                    el['data-s'] = ' '.join(have + [str(n)])
    for el in svg.select('[data-s]'):
        if el.find_parent(attrs={'data-s': True}):
            STEP_ERRS.append(f'{slug}: a step part inside another step part')
    fig.figure['data-anim'] = str(len(steps))
    fig.figcaption.insert_before(BeautifulSoup(dga_list([c for c, _ in steps]), 'html.parser'))

def render(mdsrc):
    h = md.render(mdsrc)
    soup = BeautifulSoup(h, 'html.parser')
    # diagrams
    for p in soup.find_all('p'):
        txt = p.get_text()
        m = re.match(r'^@@DIAGRAM:(\w+):(\d):(.*)@@$', txt.strip())
        if m:
            slug, k, cap = m.group(1), m.group(2), m.group(3)
            fig = BeautifulSoup(
                f'<figure class="diagram" data-d="{slug}"><div class="dg-scroll">{svgs[slug]}</div>'
                f'<figcaption>{htmlmod.escape(cap)}</figcaption></figure>', 'html.parser')
            dga_legacy(slug, fig)
            p.replace_with(fig)
    # tables -> scroll wrapper
    for tb in soup.find_all('table'):
        wrap = soup.new_tag('div', attrs={'class': 'tbl'})
        tb.wrap(wrap)
    # code highlighting
    for pre in soup.find_all('pre'):
        code = pre.find('code')
        if not code:
            continue
        cls = code.get('class') or []
        lang = 'text'
        for c in cls:
            if c.startswith('language-'):
                lang = c[9:]
        src = code.get_text()
        lex_name = LANG_ALIAS.get(lang, 'text')
        try:
            lexer = get_lexer_by_name(lex_name)
            hl = highlight(src, lexer, FORMATTER)
        except Exception:
            hl = htmlmod.escape(src)
        new = BeautifulSoup(f'<pre class="code" data-lang="{lang}"><code>{hl}</code></pre>', 'html.parser')
        pre.replace_with(new)
    return soup

def inner(soup_or_tag):
    return ''.join(str(c) for c in soup_or_tag.contents).strip()

def is_block(el):
    return getattr(el, 'name', None) is not None

def blocks_of(soup):
    return [c for c in soup.contents if is_block(c)]

# ---------- 4. section builders ----------
SEC_NUM = re.compile(r'^((?:\d+|[A-Z])\.\d+)\.\s+(.*)$')
PRIN = re.compile(r'^(Prinsip \d)\.\s+(.*)$')

def split_title(t):
    m = SEC_NUM.match(t)
    if m:
        return m.group(1), m.group(2)
    m = PRIN.match(t)
    if m:
        return m.group(1), m.group(2)
    return '', t

def kind_of(title):
    if title.startswith('Diqqət'):
        return 'pitfalls'
    if title.startswith('Həll olunmuş nümunə'):
        return 'example'
    if title == 'Sənin növbən':
        return 'tasks'
    if title == 'Özünü yoxla':
        return 'selfcheck'
    return 'text'

def li_units(ol):
    out = []
    for li in ol.find_all('li', recursive=False):
        out.append(inner(li))
    return out

def build_example(soup):
    bl = blocks_of(soup)
    # find marker paragraph
    mi = None
    for i, b in enumerate(bl):
        if b.name == 'p':
            st = b.find('strong')
            if st and b.contents and b.contents[0] == st and st.get_text().startswith('Həll'):
                mi = i
                break
    if mi is None:
        raise ValueError('no Həll marker')
    task_html = ''.join(str(b) for b in bl[:mi])
    marker = bl[mi]
    rest = bl[mi + 1:]
    units = []
    pending = None
    st = marker.find('strong')
    mtext = st.get_text().strip()
    tail_after_strong = ''.join(str(c) for c in marker.contents[1:]).strip()
    if mtext not in ('Həll.', 'Həll'):
        # e.g. "Həll — pozitiv test case:" -> lead for first unit
        lead_txt = mtext.replace('Həll — ', '').replace('Həll —', '').strip()
        lead_txt = lead_txt[0].upper() + lead_txt[1:] if lead_txt else lead_txt
        pending = f'<p class="lead"><strong>{htmlmod.escape(lead_txt)}</strong>{(" " + tail_after_strong) if tail_after_strong else ""}</p>'
    elif tail_after_strong:
        units.append(f'<p>{tail_after_strong}</p>')
    for b in rest:
        if b.name == 'p' and b.contents and getattr(b.contents[0], 'name', None) == 'strong':
            stx = b.contents[0].get_text()
            if stx.startswith('Həll — '):
                nt = stx[len('Həll — '):]
                b.contents[0].string = nt[:1].upper() + nt[1:]
        if b.name == 'ol':
            for li in li_units(b):
                u = f'<div class="step-li">{li}</div>'
                if pending:
                    u = pending + u
                    pending = None
                units.append(u)
        elif b.name == 'p' and b.get_text().strip().endswith(':'):
            if pending:
                units.append(pending)
            pending = str(b)
        elif b.name == 'p' and b.contents and getattr(b.contents[0], 'name', None) == 'strong':
            if pending:
                units.append(pending)
                pending = None
            units.append(str(b))
        else:
            if pending:
                units.append(pending + str(b))
                pending = None
            elif units:
                units[-1] += str(b)
            else:
                units.append(str(b))
    if pending:
        units.append(pending)
    return task_html, units

def build_tasks(soup, prefix):
    bl = blocks_of(soup)
    intro = ''
    tasks = []
    for b in bl:
        if b.name == 'ol':
            for li in b.find_all('li', recursive=False):
                tasks.append(inner(li))
        else:
            if tasks:
                tasks[-1] += str(b)
            else:
                intro += str(b)
    return intro, [{'id': f'{prefix}t{i+1}', 'html': h} for i, h in enumerate(tasks)]

def build_selfcheck(soup, prefix):
    items = []
    for ul in soup.find_all(['ul', 'ol'], recursive=False):
        for li in ul.find_all('li', recursive=False):
            items.append(inner(li))
    return [{'id': f'{prefix}q{i+1}', 'html': h} for i, h in enumerate(items)]

def build_checklist(soup, prefix):
    items = []
    for ul in soup.find_all('ul', recursive=False):
        for li in ul.find_all('li', recursive=False):
            inp = li.find('input')
            if inp:
                inp.decompose()
            items.append(inner(li))
    return [{'id': f'{prefix}k{i+1}', 'html': h} for i, h in enumerate(items)]

# ---------- 5. walk the heading tree ----------
parts = []
chapters = []
cur_part = None
cur_ch = None
glossary = []
# glossary ids are frozen (flash-card progress is keyed by them): a new term needs its id in glossary_ids.json
GL_IDS = json.load(open(os.path.join(BASE, 'glossary_ids.json'), encoding='utf-8'))
# a section added later carries its own id in the heading ("### 3.9. Title {#c3x1}"), so the sections after it keep theirs
SEC_ID = re.compile(r'\s*\{#([a-z0-9]+)\}\s*$')

def new_chapter(title, part_id):
    global cur_ch
    m = re.match(r'^Fəsil (\d+)\.\s+(.*)$', title)
    if m:
        num = int(m.group(1)); t = m.group(2); cid = f'c{num}'
        kind = 'chapter'
    elif title.startswith('Əlavə A'):
        num = None; t = title.split('. ', 1)[1]; cid = 'ga'; kind = 'glossary'
    elif title.startswith('Əlavə B'):
        num = None; t = title.split('. ', 1)[1]; cid = 'gb'; kind = 'appendix'
    else:
        num = 0; t = title; cid = 'c0'; kind = 'intro'
    cur_ch = {'id': cid, 'num': num, 'title': t, 'fullTitle': title, 'kind': kind, 'part': part_id,
              'intro': '', 'sections': []}
    chapters.append(cur_ch)
    return cur_ch

for idx, (ln, level, text) in enumerate(heads):
    body = seg_lines(idx)
    if level == 1:
        if idx == 0:
            continue  # book title
        cur_part = {'id': f'p{len(parts)+1}', 'title': text, 'chapters': []}
        parts.append(cur_part)
        continue
    if level == 2:
        pid = cur_part['id'] if cur_part else None
        ch = new_chapter(text, pid)
        if cur_part:
            cur_part['chapters'].append(ch['id'])
        soup = render(body) if body.strip() else None
        if ch['kind'] == 'glossary':
            # intro paragraph + table
            ch['intro'] = ''.join(str(p) for p in soup.find_all('p', recursive=False))
            rows = soup.find('table').find('tbody').find_all('tr')
            for i, tr in enumerate(rows):
                tds = [td.get_text().strip() for td in tr.find_all('td')]
                if tds[0] not in GL_IDS:
                    print('ERR glossary id missing in glossary_ids.json', tds[0], file=sys.stderr)
                glossary.append({'id': GL_IDS.get(tds[0], f'gx{i+1}'), 'en': tds[0], 'az': tds[1], 'def': tds[2],
                                 'ch': [int(x) for x in re.findall(r'\d+', tds[3])]})
        elif soup is not None:
            ch['intro'] = str(soup)
        continue
    if level == 3:
        ch = cur_ch
        mid = SEC_ID.search(text)
        if mid:
            text = text[:mid.start()]
        num, t = split_title(text)
        k = kind_of(text)
        sid = mid.group(1) if mid else f"{ch['id']}s{sum(1 for x in ch['sections'] if not x.get('own')) + 1}"
        soup = render(body)
        sec = {'id': sid, 'num': num, 'title': t, 'kind': k}
        if mid:
            sec['own'] = 1
        if ch['kind'] == 'appendix':
            if soup.find('input', attrs={'type': 'checkbox'}):
                sec['kind'] = 'checklist'
                sec['items'] = build_checklist(soup, sid)
            else:
                sec['kind'] = 'template'
                sec['html'] = str(soup)
        elif k == 'example':
            task, units = build_example(soup)
            sec['task'] = task
            sec['steps'] = units
        elif k == 'tasks':
            intro, tasks = build_tasks(soup, ch['id'])
            sec['intro'] = intro
            sec['tasks'] = tasks
        elif k == 'selfcheck':
            sec['items'] = build_selfcheck(soup, ch['id'])
        else:
            sec['html'] = str(soup)
        ch['sections'].append(sec)

# intro chapter (Bu kitabı necə oxumalı) has no part
for ch in chapters:
    if ch['kind'] == 'intro':
        ch['part'] = None

# ---------- 5b. deep layers (deep/cNN.txt) ----------
FIELD_RE = re.compile(r'^@(qısa|yadda|dərin|nümunə|addımlar|növbən)\s*$', re.M)
deep_missing = []
deep_count = 0
for f in sorted(glob.glob(os.path.join(BASE, 'deep', 'c*.txt'))):
    raw = open(f, encoding='utf-8').read()
    for FIX_A, FIX_B in [('ünsüiyyət', 'ünsiyyət'), ('həkayə', 'hekayə'), ('dəmək', 'demək')]:
        raw = raw.replace(FIX_A, FIX_B)
    dblocks = re.split(r'^=== (\S+)\s*$', raw, flags=re.M)
    for i in range(1, len(dblocks), 2):
        sid, body = dblocks[i].strip(), dblocks[i + 1]
        if sid not in {s['id'] for c in chapters for s in c['sections']}:
            print('WARN deep: unknown section', sid, file=sys.stderr); continue
        fparts = FIELD_RE.split(body)
        fields = {}
        for j in range(1, len(fparts), 2):
            fields[fparts[j]] = fparts[j + 1].strip('\n').strip()
        need = ['qısa', 'yadda', 'dərin', 'nümunə', 'addımlar', 'növbən']
        miss = [k for k in need if not fields.get(k)]
        if miss:
            print('WARN deep: missing fields', sid, miss, file=sys.stderr)
        sec = next(s for c in chapters for s in c['sections'] if s['id'] == sid)
        keys = [re.sub(r'^\s*[-•]\s+', '', ln).strip() for ln in fields.get('yadda', '').split('\n') if ln.strip()]
        keys_html = [md.renderInline(k) for k in keys]
        steps_soup = render(fields.get('addımlar', ''))
        steps = []
        for b in blocks_of(steps_soup):
            if b.name == 'ol':
                steps.extend(f'<div class="step-li">{li}</div>' for li in li_units(b))
            elif steps:
                steps[-1] += str(b)
            else:
                steps.append(str(b))
        sec['x'] = {
            'short': str(render(fields.get('qısa', ''))),
            'keys': keys_html,
            'deep': str(render(fields.get('dərin', ''))),
            'ex': {'task': str(render(fields.get('nümunə', ''))), 'steps': steps,
                   'try': str(render(fields.get('növbən', ''))), 'id': sid + 'm'},
        }
        if len(keys) != 3:
            print('NOTE deep: keys count', sid, len(keys), file=sys.stderr)
        if not (3 <= len(steps) <= 6):
            print('NOTE deep: steps count', sid, len(steps), file=sys.stderr)
        deep_count += 1
for c in chapters:
    if c['kind'] != 'chapter':
        continue
    for s in c['sections']:
        if s['kind'] == 'text' and 'x' not in s:
            deep_missing.append(s['id'])

# ---------- 6. quizzes ----------
quizzes = {}
for f in sorted(glob.glob(os.path.join(BASE, 'quiz_*.json'))):
    quizzes.update(json.load(open(f, encoding='utf-8')))
errors = 0
errors += sum(1 for g in glossary if g['id'].startswith('gx'))
for chn, qs in quizzes.items():
    ch = next(c for c in chapters if c['num'] == int(chn))
    for i, q in enumerate(qs):
        q['id'] = f'q{chn}-{i+1}'
        s = q.pop('s')
        target = None
        for sec in ch['sections']:
            if s == 'Diqqət' and sec['kind'] == 'pitfalls':
                target = sec; break
            if s == 'Həll' and sec['kind'] == 'example':
                target = sec; break
            if sec['num'] == s:
                target = sec; break
        if not target:
            print('ERR quiz section not found', chn, s, file=sys.stderr); errors += 1
        else:
            q['sec'] = target['id']
        assert len(q['o']) == 4 and 0 <= q['a'] < 4, q
# ---------- 6b. lesson mode (lessons/cNN.txt, app.js lm*): one lesson per section, a few small cards each ----------
# === <sid> [title]       a lesson; its id is the section id (a worked-example lesson may cover more sections, see nümunə)
# @kart öyrən <title>     teaching card: Markdown; @xətt <lo> <hi|-> [step] draws a number line, @diqqət <text> a warning box
# @kart yoxla             single choice: question, options "- [x]" / "- [ ]" (one right), @izah explanation; or @sual <quiz id>
# @kart nümunə [sid]      worked example: empty = the section's deep @nümunə/@addımlar; a sid = that example section's task/steps
# @kart növbən seç|düz|cüt|variant   exercise: seç = options with one or more [x]; düz = @cavab a | b | c (the order),
#                         @artıq x | y (distractors); cüt = "- left = right" lines (3+); variant = like yoxla. All take @izah.
# @kart yadda             last card: empty = deep @yadda + @növbən (written task); or own "- " bullets (no written task)
LM_ERRS, LM_NOTES = [], []
LM_KINDS = ('öyrən', 'yoxla', 'nümunə', 'növbən', 'yadda')
LM_EX = ('seç', 'düz', 'cüt', 'variant')
LM_SUB = re.compile(r'^@(xətt|diqqət|izah|sual|cavab|artıq)\b[ \t]*(.*)$')
quiz_by_id = {q['id']: q for qs in quizzes.values() for q in qs}
sec_by_id = {s['id']: s for c in chapters for s in c['sections']}
def lm_inline(t):
    return md.renderInline(t.strip())
def lm_md(src):
    """Markdown with @xətt / @diqqət lines turned into placeholders the app draws (lmLineHTML) or styles."""
    out, buf = [], []
    def flush():
        if ''.join(buf).strip():
            out.append(str(render('\n'.join(buf))))
        buf.clear()
    for ln in src.split('\n'):
        m = LM_SUB.match(ln)
        if m and m.group(1) == 'xətt':
            a = m.group(2).split()
            num = lambda v: float(v.replace(',', '.'))
            try:
                lo, hi = num(a[0]), (None if a[1] == '-' else num(a[1]))
                step = num(a[2]) if len(a) > 2 else 1
            except (IndexError, ValueError):
                LM_ERRS.append(f'bad @xətt "{m.group(2)}"'); continue
            flush()
            dec = max((len(v.split(',')[1]) if ',' in v else 0) for v in a[:3] if v != '-')
            out.append(f'<div class="lm-nl" data-lo="{lo}" data-hi="{"" if hi is None else hi}" data-step="{step}" data-dec="{dec}"></div>')
        elif m and m.group(1) == 'diqqət':
            flush(); out.append(f'<div class="lm-warn"><p>{lm_inline(m.group(2))}</p></div>')
        else:
            buf.append(ln)
    flush()
    return ''.join(out)
def lm_card(sid, head, body):
    hp = head.split(None, 1)
    kind = hp[0] if hp else ''
    arg = hp[1].strip() if len(hp) > 1 else ''
    where = f'{sid} @kart {head}'
    if kind not in LM_KINDS:
        LM_ERRS.append(f'{where}: unknown card kind'); return None
    sub, main = {}, []
    cur = None
    for ln in body.split('\n'):
        m = LM_SUB.match(ln)
        if m and m.group(1) in ('izah', 'sual', 'cavab', 'artıq'):
            cur = m.group(1); sub[cur] = [m.group(2)] if m.group(2) else []
        elif ln.startswith('@') and not (m and m.group(1) in ('xətt', 'diqqət')):
            LM_ERRS.append(f'{where}: unknown marker {ln.split()[0]}')
        elif cur:
            sub[cur].append(ln)
        else:
            main.append(ln)
    txt = lambda k: '\n'.join(sub.get(k, [])).strip()
    expl = lm_md(txt('izah')) if txt('izah') else ''
    opts = [(ln[3] == 'x', ln[6:].strip()) for ln in main if re.match(r'^- \[[ x]\] ', ln)]
    rest = '\n'.join(ln for ln in main if not re.match(r'^- \[[ x]\] ', ln)).strip()
    sec = sec_by_id[sid]
    if kind == 'öyrən':
        if not arg or not rest:
            LM_ERRS.append(f'{where}: a teaching card needs a title and text'); return None
        return {'t': 'öyrən', 'h': lm_inline(arg), 'b': lm_md(rest)}
    if kind == 'nümunə':
        src = sec_by_id.get(arg) if arg else sec
        if arg and (not src or src['kind'] != 'example'):
            LM_ERRS.append(f'{where}: {arg} is not a worked-example section'); return None
        if arg:
            return {'t': 'nümunə', 'sec': arg, 'task': src['task'], 'steps': src['steps']}
        if not sec.get('x'):
            LM_ERRS.append(f'{where}: the section has no deep layer'); return None
        return {'t': 'nümunə', 'sec': sid, 'task': sec['x']['ex']['task'], 'steps': sec['x']['ex']['steps']}
    if kind == 'yadda':
        keys = [lm_inline(re.sub(r'^\s*-\s+', '', ln)) for ln in rest.split('\n') if ln.strip()]
        if keys:
            return {'t': 'yadda', 'keys': keys}
        if not sec.get('x'):
            LM_ERRS.append(f'{where}: no bullets and no deep layer'); return None
        return {'t': 'yadda', 'keys': sec['x']['keys'], 'try': sec['x']['ex']['try'], 'id': sec['x']['ex']['id']}
    ex = arg if kind == 'növbən' else 'variant'
    if ex not in LM_EX:
        LM_ERRS.append(f'{where}: exercise type must be one of {"/".join(LM_EX)}'); return None
    card = {'t': 'növbən' if kind == 'növbən' else 'yoxla', 'x': ex}
    if txt('sual'):
        q = quiz_by_id.get(txt('sual'))
        if not q:
            LM_ERRS.append(f'{where}: unknown quiz id {txt("sual")}'); return None
        if ex != 'variant' or rest or opts:
            LM_ERRS.append(f'{where}: @sual takes a whole quiz question, no own text'); return None
        esc_ = lambda s: htmlmod.escape(s, quote=False)
        card.update({'q': f'<p>{esc_(q["q"])}</p>', 'o': [esc_(o) for o in q['o']], 'a': [q['a']], 'e': f'<p>{esc_(q["e"])}</p>', 'qid': q['id']})
        return card
    if not rest:
        LM_ERRS.append(f'{where}: no question text'); return None
    card['q'] = lm_md(rest)
    card['e'] = expl
    if not expl:
        LM_ERRS.append(f'{where}: an exercise needs @izah')
    if ex in ('variant', 'seç'):
        right = [i for i, (ok, _) in enumerate(opts) if ok]
        if len(opts) < 2 or not right or (ex == 'variant' and len(right) != 1):
            LM_ERRS.append(f'{where}: options need "- [x]" ({"exactly one" if ex == "variant" else "at least one"}) and 2+ in all'); return None
        card.update({'o': [lm_inline(t) for _, t in opts], 'a': right})
    elif ex == 'düz':
        words = [w.strip() for w in txt('cavab').split('|') if w.strip()]
        extra = [w.strip() for w in txt('artıq').split('|') if w.strip()]
        if len(words) < 2:
            LM_ERRS.append(f'{where}: düz needs @cavab with 2+ tiles'); return None
        card.update({'w': [lm_inline(w) for w in words], 'd': [lm_inline(w) for w in extra]})
    elif ex == 'cüt':
        pairs = [ln[2:].split(' = ', 1) for ln in rest.split('\n') if ln.startswith('- ') and ' = ' in ln]
        q = '\n'.join(ln for ln in rest.split('\n') if not (ln.startswith('- ') and ' = ' in ln)).strip()
        if len(pairs) < 3 or not q:
            LM_ERRS.append(f'{where}: cüt needs a question and 3+ "- left = right" lines'); return None
        card.update({'q': lm_md(q), 'p': [[lm_inline(l), lm_inline(r)] for l, r in pairs]})
    return card
lessons = {}
lm_cards = 0
for f in sorted(glob.glob(os.path.join(BASE, 'lessons', 'c*.txt'))):
    raw = open(f, encoding='utf-8').read()
    lblocks = re.split(r'^=== (\S+)[ \t]*(.*)$', raw, flags=re.M)
    if lblocks[0].strip():
        LM_ERRS.append(f'{os.path.basename(f)}: text before the first === block')
    for i in range(1, len(lblocks), 3):
        sid, ltitle, body = lblocks[i], lblocks[i + 1].strip(), lblocks[i + 2]
        if sid not in sec_by_id:
            LM_ERRS.append(f'lesson: unknown section {sid}'); continue
        chid = next(c['id'] for c in chapters if any(s['id'] == sid for s in c['sections']))
        parts_ = re.split(r'^@kart[ \t]+(.*)$', body, flags=re.M)
        if parts_[0].strip():
            LM_ERRS.append(f'{sid}: text before the first @kart')
        cards = [lm_card(sid, parts_[j].strip(), parts_[j + 1].strip('\n')) for j in range(1, len(parts_), 2)]
        cards = [c for c in cards if c]
        if not cards:
            LM_ERRS.append(f'{sid}: a lesson without cards'); continue
        if cards[-1]['t'] != 'yadda' or any(c['t'] == 'yadda' for c in cards[:-1]):
            LM_ERRS.append(f'{sid}: "yadda" must be the last card, once')
        if not (5 <= len(cards) <= 8):
            LM_NOTES.append(f'{sid}: {len(cards)} cards (5–8 is the aim)')
        secs = [sid] + [c['sec'] for c in cards if c['t'] == 'nümunə' and c['sec'] != sid]
        L = lessons.setdefault(chid, {'order': [], 'ls': {}})
        L['order'].append(sid)
        L['ls'][sid] = {'title': ltitle or sec_by_id[sid]['title'], 'num': sec_by_id[sid]['num'], 'secs': list(dict.fromkeys(secs)), 'cards': cards}
        lm_cards += len(cards)
for e in LM_ERRS:
    print('ERR lesson', e, file=sys.stderr)
for e in LM_NOTES:
    print('NOTE lesson', e, file=sys.stderr)
errors += len(LM_ERRS)
# ---------- 6c. "say it in an interview" lines for every glossary term (interview.json, keyed by English term) ----------
say = json.load(open(os.path.join(BASE, 'interview.json'), encoding='utf-8'))
for g in glossary:
    if not (say.get(g['en']) or '').strip():
        print('ERR interview line missing', g['en'], file=sys.stderr); errors += 1
    else:
        g['say'] = say[g['en']].strip()
for k in set(say) - {g['en'] for g in glossary}:
    print('ERR interview line for unknown term', k, file=sys.stderr); errors += 1
# ---------- 6a. good / bad comparison cards (compare.json, keyed by section id) ----------
cmp_count = 0
for sid, cards in json.load(open(os.path.join(BASE, 'compare.json'), encoding='utf-8')).items():
    sec = next((s for c in chapters for s in c['sections'] if s['id'] == sid), None)
    if not sec:
        print('ERR compare section not found', sid, file=sys.stderr); errors += 1; continue
    for k in cards:
        if set(k) != {'tag', 'bad', 'good', 'why'} or not all(isinstance(v, str) and v.strip() for v in k.values()):
            print('ERR compare card fields', sid, k, file=sys.stderr); errors += 1
    sec['cmp'] = cards
    cmp_count += len(cards)
# ---------- 6d. sorting exercises (sorting.json, keyed by section id): order the steps or sort items into groups ----------
srt_count = 0
for sid, exs in json.load(open(os.path.join(BASE, 'sorting.json'), encoding='utf-8')).items():
    sec = next((s for c in chapters for s in c['sections'] if s['id'] == sid), None)
    if not sec:
        print('ERR sorting section not found', sid, file=sys.stderr); errors += 1; continue
    for ex in exs:
        bad = ex.get('type') not in ('order', 'group') or not ex.get('title') or len(ex.get('items', [])) < 3 \
            or any(not (it.get('t') and it.get('why')) for it in ex['items'])
        if ex.get('type') == 'group':
            bad = bad or len(ex.get('groups', [])) < 2 or any(it.get('g') not in ex['groups'] for it in ex['items']) \
                or any(not any(it['g'] == g for it in ex['items']) for g in ex['groups'])
        if bad:
            print('ERR sorting exercise', sid, ex.get('title'), file=sys.stderr); errors += 1
    sec['srt'] = exs
    srt_count += len(exs)
# ---------- 6e. interactive diagrams (interactive.json, keyed by section id): bva / state / dtable ----------
ix_count = 0
for sid, ix in json.load(open(os.path.join(BASE, 'interactive.json'), encoding='utf-8')).items():
    sec = next((s for c in chapters for s in c['sections'] if s['id'] == sid), None)
    t = ix.get('type')
    if t == 'bva':
        ok = all(isinstance(ix.get(k), int) for k in ('min', 'max', 'from', 'to', 'ep')) and ix['from'] < ix['min'] - 1 and ix['max'] + 1 < ix['to']
    elif t == 'state':
        ids = {s['id'] for s in ix.get('states', [])}
        evs = {e['id'] for e in ix.get('events', [])}
        ok = ix.get('start') in ids and all(f in ids and e in evs and m[0] in ids for f, mm in ix.get('moves', {}).items() for e, m in mm.items())
    elif t == 'dtable':
        cids = {c['id'] for c in ix.get('conditions', [])}
        ok = len(ix.get('rules', [])) >= 2 and all(set(r['when']) == cids and r.get('result') for r in ix['rules'])
    elif t == 'cover':
        stm, brs = set(ix.get('stmts', [])), {b['id'] for b in ix.get('branches', [])}
        ok = stm and brs and all(1 <= n <= len(ix.get('code', [])) for n in stm) and all(k in ix for k in ('none', 'part', 'gap', 'full')) \
            and len(ix.get('tests', [])) >= 2 and all(t_.get('label') and set(t_['lines']) <= stm and set(t_['br']) <= brs for t_ in ix['tests'])
    else:
        ok = False
    if not sec or not ok or not ix.get('title'):
        print('ERR interactive diagram', sid, t, file=sys.stderr); errors += 1; continue
    sec['ix'] = ix
    ix_count += 1
# ---------- 6f. practice store (store.json): a small shop modelled on saucedemo.com and the test cases run in it ----------
store = json.load(open(os.path.join(BASE, 'store.json'), encoding='utf-8'))
pids = {p['id'] for p in store['products']}
PAGES = ('login', 'products', 'cart', 'info', 'overview', 'complete')
EVENTS = ('type', 'login', 'add', 'remove', 'cart', 'shop', 'checkout', 'cancel', 'continue', 'finish', 'home', 'sort', 'logout', 'reset')
FIELDS = ('user', 'pass', 'first', 'last', 'zip')
def store_key(k):
    a, _, b = k.partition(':')
    return (a in ('title', 'badge', 'error', 'header', 'first') and not b) or (a in ('btn', 'item') and b in pids) or (a == 'field' and b in FIELDS[2:])
sc_ids = set()
for sc in store['scenarios']:
    st = sc.get('start', {})
    ok = sc.get('id') and sc['id'] not in sc_ids and sc.get('title') and sc.get('pre') and sc.get('result') in ('Passed', 'Failed') \
        and st.get('page') in PAGES and (st['page'] == 'login' or st.get('user') in store['users']) and set(st.get('cart', [])) <= pids \
        and sc.get('steps') and all(s.get('t') and s.get('on', {}).get('ev') in EVENTS for s in sc['steps']) \
        and all(s['on'].get('f') in FIELDS for s in sc['steps'] if s['on']['ev'] == 'type') \
        and sc.get('expect') and all(store_key(k) for k in list(sc['expect']) + sc.get('see', [])) \
        and (sc['result'] == 'Passed' or all(sc.get('bug', {}).get(k) for k in ('where', 'what', 'when', 'model'))
             and sc['bug'].get('r') in store.get('reports', {}))
    if not ok:
        print('ERR store scenario', sc.get('id'), file=sys.stderr); errors += 1
    sc_ids.add(sc.get('id'))
# release test: build 1.1 with its tickets (each retested by one test case), the regression candidates and the
# regression's own bug (a report of its own, outside the exploratory list of store['bugs'])
rel = store.get('release', {})
rel_bugs = rel.get('bugs', {})
rel_ok = rel.get('ver') and all(rel.get(k) for k in ('intro', 'blockWhy', 'reopenWhy', 'deferredWhy', 'decision', 'model')) \
    and rel.get('tickets') and all(t.get('bug') in store['bugs'] and t.get('key') and t.get('status') and t.get('change') and t.get('tc') in sc_ids
                                   and t.get('verdict') in ('Verified', 'Reopened') for t in rel['tickets']) \
    and all(t.get('bug') in store['bugs'] and t.get('key') and t.get('status') and t.get('note') for t in rel.get('deferred', [])) \
    and rel.get('smoke') and set(rel['smoke']) <= sc_ids \
    and rel.get('regression') and all(k in sc_ids and isinstance(v.get('need'), bool) and v.get('why') for k, v in rel['regression'].items()) \
    and all(k in rel['regression'] and b.get('r') in store.get('reports', {}) and all(b.get(x) for x in ('where', 'what', 'when', 'model')) for k, b in rel_bugs.items())
if not rel_ok:
    print('ERR store release', file=sys.stderr); errors += 1
for sid in rel.pop('sections', []):
    sec = next((s for c in chapters for s in c['sections'] if s['id'] == sid), None)
    if not sec:
        print('ERR store release section', sid, file=sys.stderr); errors += 1; continue
    sec['rel'] = 1
# full bug reports, one per planted bug: the checker's keyword groups and a model report that must pass them
SEVS, PRIS = ('Blocker', 'Critical', 'Major', 'Minor', 'Trivial'), ('High', 'Medium', 'Low')
for bid, r in store.get('reports', {}).items():
    m = r.get('model', {})
    groups = lambda key: bool(r.get(key)) and all(g.get('l') and g.get('k') for g in r[key])
    ok = (bid in store['bugs'] or bid in {b.get('r') for b in rel_bugs.values()}) and r.get('user') in ('', *store['users']) \
        and r.get('page') in PAGES and all(r.get(k) for k in ('where', 'what', 'when', 'sevWhy', 'priWhy')) \
        and set(r.get('sev') or ['?']) <= set(SEVS) and set(r.get('pri') or ['?']) <= set(PRIS) \
        and all(groups(k) for k in ('pre', 'need', 'exp', 'act')) \
        and all(m.get(k) for k in ('title', 'pre', 'steps', 'exp', 'act', 'freq')) and m.get('sev') in r['sev'] and m.get('pri') in r['pri']
    if not ok:
        print('ERR store report', bid, file=sys.stderr); errors += 1
for sid, ids in store['sections'].items():
    sec = next((s for c in chapters for s in c['sections'] if s['id'] == sid), None)
    if not sec or not all(i in sc_ids or i == 'free' for i in ids):
        print('ERR store section', sid, ids, file=sys.stderr); errors += 1; continue
    sec['sim'] = ids
del store['sections']
# ---------- 6f2. DevTools practice (devtools.json): user complaints about the store; each planted bug is placed in 13.10's
# table by its evidence in Network and Console ----------
devtools = json.load(open(os.path.join(BASE, 'devtools.json'), encoding='utf-8'))
dv_ids = set()
for t in devtools['tasks']:
    st = t.get('start', {})
    ok = t.get('id') and t['id'] not in dv_ids and all(t.get(k) for k in ('title', 'report', 'pre', 'why', 'model')) and t.get('steps') \
        and st.get('page') in PAGES and st.get('user') in store['users'] and set(st.get('cart', [])) <= pids \
        and (t.get('bug') in store['bugs'] or t.get('bug') in devtools['bugs']) and t.get('net') in ('none', 'req') and t.get('con') in ('none', 'err') \
        and (t['net'] == 'none' or t.get('ev')) and isinstance(t.get('row'), int) and 0 <= t['row'] < len(devtools['rows']) and t.get('side') in ('frontend', 'backend')
    if not ok:
        print('ERR devtools task', t.get('id'), file=sys.stderr); errors += 1
    dv_ids.add(t.get('id'))
if len(devtools['rows']) != 5 or not all(r.get('see') and r.get('then') for r in devtools['rows']) or not devtools.get('intro'):
    print('ERR devtools rows', file=sys.stderr); errors += 1
for sid in devtools.pop('sections'):
    sec = next((s for c in chapters for s in c['sections'] if s['id'] == sid), None)
    if not sec:
        print('ERR devtools section', sid, file=sys.stderr); errors += 1; continue
    sec['dt'] = 1
# ---------- 6f3. bug hunt (bughunt.json): four new builds of the store, each with planted bugs. The reader logs a bug by its
# title; app.js identifies it by the keyword groups (where: any, what / when: every group), so each model title and each alt
# must identify its own bug and no other bug of the level ----------
bughunt = json.load(open(os.path.join(BASE, 'bughunt.json'), encoding='utf-8'))
def bh_fz(s):
    s = str(s or '').lower().replace('̇', '')
    for a, b in (('ə', 'e'), ('ı', 'i'), ('ö', 'o'), ('ü', 'u'), ('ş', 's'), ('ç', 'c'), ('ğ', 'g')):
        s = s.replace(a, b)
    return re.sub(r'\s+', ' ', re.sub(r'[«»“”"\'’„`]', '', s)).strip()
def bh_parts(title, b):
    T = bh_fz(title)
    has = lambda arr: any(bh_fz(k) in T for k in arr)
    return has(b['where']), all(has(g) for g in b['what']), (all(has(g) for g in b['when']) if b.get('when') else None)
groups_ok = lambda g: isinstance(g, list) and g and all(isinstance(x, list) and x and all(isinstance(k, str) and k for k in x) for x in g)
bh_keys = set()
if not (bughunt.get('intro') and isinstance(bughunt.get('need'), int) and bughunt.get('spec') and len(bughunt.get('levels', [])) == 4):
    print('ERR bughunt top', file=sys.stderr); errors += 1
for i, lv in enumerate(bughunt.get('levels', [])):
    ok = lv.get('id') == i + 1 and all(lv.get(k) for k in ('name', 'build', 'min', 'charter', 'tips', 'bugs')) and len(lv['bugs']) >= bughunt.get('need', 0)
    if not ok:
        print('ERR bughunt level', lv.get('id'), file=sys.stderr); errors += 1; continue
    for k, b in lv['bugs'].items():
        ok = k.startswith('h%d' % lv['id']) and k not in bh_keys and all(b.get(x) for x in ('t', 'sevWhy', 'hint', 'why', 'model')) \
            and isinstance(b.get('where'), list) and b['where'] and groups_ok(b.get('what')) and (b.get('when') is None or groups_ok(b['when'])) \
            and b.get('sev') and set(b['sev']) <= set(SEVS) and isinstance(b.get('alt', []), list)
        bh_keys.add(k)
        if not ok:
            print('ERR bughunt bug', k, file=sys.stderr); errors += 1; continue
        for t in [b['model']] + b.get('alt', []):
            p = bh_parts(t, b)
            if not (p[1] and (t != b['model'] or (p[0] and p[2] is not False))):
                print('ERR bughunt title does not identify', k, t, p, file=sys.stderr); errors += 1
            other = [o for o, ob in lv['bugs'].items() if o != k and bh_parts(t, ob)[1]]
            if other and t == b['model']:
                print('ERR bughunt model title also matches', k, other, file=sys.stderr); errors += 1
for sid, lvs in bughunt.pop('sections').items():
    sec = next((s for c in chapters for s in c['sections'] if s['id'] == sid), None)
    if not sec or not all(isinstance(n, int) and 1 <= n <= len(bughunt['levels']) for n in lvs):
        print('ERR bughunt section', sid, file=sys.stderr); errors += 1; continue
    sec['bh'] = lvs
# ---------- 6g. code tracer (trace.json, keyed by section id): JavaScript stepped line by line, Playwright tests run against
# the practice store; every line is pre-highlighted (Playwright lines by role: locator, action, assertion) ----------
PW_TOK = re.compile(r"(?P<loc>page\.(?:getBy\w+|locator)\((?:[^()]|\([^()]*\))*\))|(?P<as>expect\(|\)\.to\w+\((?:[^()]|\([^()]*\))*\))"
                    r"|(?P<act>(?:page\.goto|\.\w+)\((?:[^()]|\([^()]*\))*\))")
def pw_line(line):
    if line.strip().startswith('//'):
        return f'<span class="c1">{htmlmod.escape(line)}</span>'
    plain = lambda s: re.sub(r'\b(await|async)\b', r'<span class="k">\1</span>', htmlmod.escape(s))
    out, at = '', 0
    for m in PW_TOK.finditer(line):
        out += plain(line[at:m.start()]) + f'<span class="tr-{m.lastgroup}">{htmlmod.escape(m.group())}</span>'
        at = m.end()
    return out + plain(line[at:])
tr_count = 0
tr_ids = set()
for sid, progs in json.load(open(os.path.join(BASE, 'trace.json'), encoding='utf-8')).items():
    sec = next((s for c in chapters for s in c['sections'] if s['id'] == sid), None)
    for p in progs:
        n = len(p.get('code', []))
        ok = sec and p.get('id') and p['id'] not in tr_ids and p.get('title') and p.get('lang') in ('js', 'pw') and n and p.get('steps') \
            and all(1 <= st.get('l', 0) <= n for st in p['steps']) \
            and all(st['a']['ev'] in ('goto', 'type', 'login', 'add') for st in p['steps'] if 'a' in st) \
            and all(st['c']['expect'] in ('url', 'visible', 'error', 'badge', 'btn') for st in p['steps'] if 'c' in st) \
            and all(isinstance(v, str) for st in p['steps'] for v in st.get('v', {}).values())
        if not ok:
            print('ERR trace program', sid, p.get('id'), file=sys.stderr); errors += 1; continue
        tr_ids.add(p['id'])
        if p['lang'] == 'js':
            p['hl'] = highlight('\n'.join(p['code']), get_lexer_by_name('javascript'), FORMATTER).rstrip('\n').split('\n')
            if len(p['hl']) != n:
                print('ERR trace highlight lines', p['id'], file=sys.stderr); errors += 1
        else:
            p['hl'] = [pw_line(line) for line in p['code']]
        tr_count += 1
    if sec:
        sec['tr'] = progs
# ---------- 6g2. Playwright practice (playwright.json): locator exercises on the store and tests written by the reader;
# the page runs them (t27.js runs every model answer). Here: the shape, the start states and the requirement regexes ----------
playwright = json.load(open(os.path.join(BASE, 'playwright.json'), encoding='utf-8'))
pw_ids = set()
for l in playwright['locators']:
    st = l.get('start', {})
    ok = l.get('id') and l['id'] not in pw_ids and all(l.get(k) for k in ('title', 'goal', 'target', 'why')) and st.get('page') in PAGES \
        and (st['page'] == 'login' or st.get('user') in store['users']) and set(st.get('cart', [])) <= pids
    if not ok:
        print('ERR playwright locator', l.get('id'), file=sys.stderr); errors += 1
    pw_ids.add(l.get('id'))
REQS = {'pass': (), 'fail': ('m',), 'has': ('re',), 'no': ('re',), 'state': (), 'count': ('n',), 'softs': ('n',)}
for t in playwright['tasks']:
    ok = t.get('id') and t['id'] not in pw_ids and all(t.get(k) for k in ('title', 'goal', 'code', 'model', 'hints', 'reqs')) \
        and all(r.get('t') in REQS and r.get('l') and all(r.get(k) for k in REQS[r['t']]) for r in t['reqs'])
    for r in t.get('reqs', []):
        try:
            re.compile(r.get('re') or r.get('m') or '')
        except re.error:
            ok = False
    if not ok:
        print('ERR playwright task', t.get('id'), file=sys.stderr); errors += 1
    pw_ids.add(t.get('id'))
for kind, sids in playwright.pop('sections').items():
    for sid in sids:
        sec = next((s for c in chapters for s in c['sections'] if s['id'] == sid), None)
        if not sec or kind not in ('loc', 'test'):
            print('ERR playwright section', sid, file=sys.stderr); errors += 1; continue
        sec['pwl'] = kind
print('playwright locators', len(playwright['locators']), 'tasks', len(playwright['tasks']))
# ---------- 6g3. Git practice (git.json): start repositories (commits from file templates), task checks, section links;
# t28.js plays every task's solution in the page ----------
gitcfg = json.load(open(os.path.join(BASE, 'git.json'), encoding='utf-8'))
GIT_CHECKS = {'init', 'head', 'branch', 'tree', 'commits', 'lastOnly', 'untracked', 'ignored', 'msg', 'merge', 'pushed', 'upstream', 'contains', 'clean'}
g_ids = set()
for t in gitcfg['tasks']:
    st = t.get('start', {})
    cids = [c.get('id') for c in st.get('commits', [])]
    known = lambda v: v is None or v in gitcfg['files']
    ok = t.get('id') and t['id'] not in g_ids and all(t.get(k) for k in ('title', 'goal', 'hints', 'checks')) \
        and all(c.get('id') and c.get('msg') and all(p_ in cids[:i] for p_ in c.get('parents', [])) and all(known(v) for v in c.get('set', {}).values()) for i, c in enumerate(st.get('commits', []))) \
        and all(v in cids for v in st.get('branches', {}).values()) and (not cids or st.get('head') in st.get('branches', {})) \
        and all(known(v) for k in ('work', 'index') for v in st.get(k, {}).values()) \
        and all(v in cids for v in st.get('remote', {}).get('branches', {}).values()) and all(v in cids for v in st.get('tracking', {}).values()) \
        and all(c.get('t') in GIT_CHECKS and c.get('l') for c in t['checks'])
    for c in t.get('checks', []):
        try:
            re.compile(c.get('re') or '')
        except re.error:
            ok = False
    if not ok:
        print('ERR git task', t.get('id'), file=sys.stderr); errors += 1
    g_ids.add(t.get('id'))
for sid in gitcfg.pop('sections'):
    sec = next((s for c in chapters for s in c['sections'] if s['id'] == sid), None)
    if not sec:
        print('ERR git section', sid, file=sys.stderr); errors += 1; continue
    sec['git'] = 1
print('git tasks', len(gitcfg['tasks']))
# ---------- 6j. ISTQB CTFL v4.0 map (ctfl.json): every syllabus topic points to the book sections that teach it ----------
ctfl = json.load(open(os.path.join(BASE, 'ctfl.json'), encoding='utf-8'))['chapters']
all_sids = {s['id'] for c in chapters for s in c['sections']}
for cc in ctfl:
    for tp in cc['topics']:
        if not tp.get('s') or not tp.get('t') or not tp.get('c') or any(x not in all_sids for x in tp['s']):
            print('ERR ctfl topic', cc['n'], tp.get('c'), file=sys.stderr); errors += 1
print('ctfl topics', sum(len(c['topics']) for c in ctfl), 'sections', len({x for c in ctfl for t in c['topics'] for x in t['s']}))
# ---------- 6i. SQL practice (sql.json): the practice database is 16.3's code block; every SQL block of chapter 16 and
# every task's solution must run on it (Python's sqlite3, the same SQLite the page runs through sql.js) ----------
# ---------- answer key: a model answer and self-check criteria for every exercise (build/answers/cNN.json) ----------
ans_raw = {}
for f in sorted(glob.glob(os.path.join(BASE, 'answers', 'c*.json'))):
    ans_raw.update(json.load(open(f, encoding='utf-8')))
ans_used, ans_missing = set(), []
def attach_ans(eid, holder, need_hint):
    global errors
    r = ans_raw.get(eid)
    if not r:
        ans_missing.append(eid); return
    ans_used.add(eid)
    if not r.get('a') or not (2 <= len(r.get('c', [])) <= 5) or (need_hint and not r.get('h')):
        print('ERR answer fields', eid, file=sys.stderr); errors += 1; return
    holder['ans'] = {'a': str(render(r['a'])), 'c': [md.renderInline(x) for x in r['c']]}
    if r.get('h'):
        holder['ans']['h'] = md.renderInline(r['h'])
for ch in chapters:
    for s in ch['sections']:
        for t in s.get('tasks', []):
            attach_ans(t['id'], t, True)
        if s['kind'] == 'selfcheck':
            for q in s['items']:
                attach_ans(q['id'], q, False)
        if s.get('x') and s['x'].get('ex'):
            attach_ans(s['x']['ex']['id'], s['x']['ex'], True)
for k in sorted(set(ans_raw) - ans_used):
    print('ERR answer for unknown exercise', k, file=sys.stderr); errors += 1
for k in ans_missing:
    print('ERR answer missing', k, file=sys.stderr); errors += 1
print('answers', len(ans_used), 'missing', len(ans_missing))

# ---------- interview practice (interview_sim.json) and scripted role plays (roleplay_script.json): both work without Claude;
# t32.js plays them ----------
ivsim = json.load(open(os.path.join(BASE, 'interview_sim.json'), encoding='utf-8'))
for g in glossary:
    if '`' in g.get('say', ''):
        print('ERR interview line has a backtick', g['en'], file=sys.stderr); errors += 1
iv_ids = set()
def sec_exists(sid):
    return any(s['id'] == sid for c in chapters for s in c['sections'])
for q in ivsim['questions']:
    ok = q.get('id') and q['id'] not in iv_ids and q.get('cat') in ivsim['cats'] and q.get('q') and q.get('a') and q.get('sec') and 2 <= len(q.get('c', [])) <= 5
    iv_ids.add(q.get('id'))
    if not ok or not all(sec_exists(x) for x in q.get('s', [])) or not set(q.get('d', [])) <= set(q.get('s', [])):
        print('ERR interview question', q.get('id'), file=sys.stderr); errors += 1; continue
    q['a'] = str(render(q['a'])); q['c'] = [md.renderInline(x) for x in q['c']]
ivsim['termCrit'] = [md.renderInline(x) for x in ivsim['termCrit']]
for p_ in ivsim['presets']:
    for cat, n in p_['take'].items():
        have = len(glossary) if cat == 'terms' else sum(1 for q in ivsim['questions'] if q['cat'] == cat)
        if cat not in ivsim['cats'] or have < n:
            print('ERR interview preset', p_['id'], cat, file=sys.stderr); errors += 1
for sid in ivsim['sections']:
    sec = next((s for c in chapters for s in c['sections'] if s['id'] == sid), None)
    if not sec:
        print('ERR interview section', sid, file=sys.stderr); errors += 1; continue
    sec['ivl'] = 1
rpscript = json.load(open(os.path.join(BASE, 'roleplay_script.json'), encoding='utf-8'))
for rid, sc in rpscript.items():
    nodes, seen, bad = sc['nodes'], set(), []
    if not (sc.get('open') and sc.get('strong') and all(sc['ends'].get(k) for k in ('good', 'mid', 'bad')) and sc['start'] in nodes):
        bad.append('head')
    def walk_rp(nid):
        if nid == 'end' or nid in seen:
            return
        seen.add(nid)
        n = nodes.get(nid)
        if not n or not 2 <= len(n['opts']) <= 4 or not any(o['q'] == 2 for o in n['opts']):
            bad.append(nid); return
        for o in n['opts']:
            fs = o.get('f', [])
            fs = fs if isinstance(fs, list) else [fs]
            if not (o.get('t') and o.get('r') and o.get('fb') and o.get('q') in (0, 1, 2) and 0 <= o.get('k', -1) < len(sc['crit']) and all(0 <= f < len(sc.get('facts', [])) for f in fs)):
                bad.append(nid)
            walk_rp(o.get('to') or n.get('to'))
    walk_rp(sc['start'])
    if bad or seen != set(nodes):
        print('ERR role play script', rid, bad, sorted(set(nodes) - seen), file=sys.stderr); errors += 1
print('interview questions', len(ivsim['questions']), 'role play scripts', len(rpscript))
# ---------- work English practice (english.json): drills, phrases and the mistake rules; t35.js runs every model answer ----------
english = json.load(open(os.path.join(BASE, 'english.json'), encoding='utf-8'))
en_ids, en_sets = set(), {x['id'] for x in english['sets']}
for d in english['drills']:
    t_ = d.get('type')
    ok = d.get('id') and d['id'] not in en_ids and d.get('set') in en_sets and d.get('q')
    if t_ == 'pick':
        ok = ok and len(d.get('o', [])) == 4 and sum(1 for o in d['o'] if o.get('ok')) == 1 and all(o.get('t') and o.get('why') for o in d['o'])
    elif t_ == 'build':
        ok = ok and len(d.get('a', '').split()) >= 3 and d.get('note')
    elif t_ == 'write':
        ok = ok and d.get('model') and d.get('hint') and len(d.get('need', [])) >= 2 and all(n.get('l') and n.get('re') for n in d['need'])
    else:
        ok = False
    if not ok:
        print('ERR english drill', d.get('id'), file=sys.stderr); errors += 1
    en_ids.add(d.get('id'))
for g in english['phrases']:
    if not g.get('t') or not g.get('items') or not all(i.get('en') and i.get('az') for i in g['items']):
        print('ERR english phrases', g.get('t'), file=sys.stderr); errors += 1
for r in english['rules']:
    if r.get('kind') not in ('err', 'style') or not all(r.get(k) for k in ('re', 'w', 'r', 'tip')):
        print('ERR english rule', r.get('w'), file=sys.stderr); errors += 1
for sid in english.pop('sections'):
    sec = next((s for c in chapters for s in c['sections'] if s['id'] == sid), None)
    if not sec:
        print('ERR english section', sid, file=sys.stderr); errors += 1; continue
    sec['enl'] = 1
print('english drills', len(english['drills']), 'phrases', sum(len(g['items']) for g in english['phrases']), 'rules', len(english['rules']))

import sqlite3
sqlcfg = json.load(open(os.path.join(BASE, 'sql.json'), encoding='utf-8'))
m = re.search(r'### 16\.3\.[\s\S]*?```sql\n([\s\S]*?)```', md_text)
seed = m.group(1).strip() if m else ''
def sql_db(empty=False):
    con = sqlite3.connect(':memory:')
    if not empty:
        con.executescript(seed)
    return con
ch16 = md_text[md_text.find('## Fəsil 16.'):md_text.find('## Fəsil 17.')]
for i, block in enumerate(re.findall(r'```sql\n([\s\S]*?)```', ch16)):
    try:
        sql_db(empty='CREATE TABLE' in block).executescript(block)
    except sqlite3.Error as e:
        print('ERR sql block', i, e, file=sys.stderr); errors += 1
sql_secs = {s['id']: s for c in chapters for s in c['sections']}
q_ids = set()
for t in sqlcfg['tasks']:
    ok = t.get('id') and t['id'] not in q_ids and t.get('t') and t.get('x') and t.get('hint') and t.get('sec') in sql_secs \
        and t.get('mode') in ('value', 'col', 'rows', 'state') and t.get('sol') and (t['mode'] != 'state' or t.get('state'))
    for sol in t.get('sol') or []:
        try:
            con = sql_db()
            if t['mode'] == 'state':
                con.executescript(sol); rows = con.execute(t['state']).fetchall()
            else:
                rows = con.execute(sol).fetchall()
            if not rows or (t['mode'] == 'value' and (len(rows) != 1 or len(rows[0]) != 1)):
                ok = False
        except (sqlite3.Error, KeyError):
            ok = False
    if not ok:
        print('ERR sql task', t.get('id'), file=sys.stderr); errors += 1
    q_ids.add(t.get('id'))
for sid in sqlcfg.pop('sections'):
    if sid not in sql_secs:
        print('ERR sql section', sid, file=sys.stderr); errors += 1; continue
    sql_secs[sid]['sql'] = 1
sqlcfg['seed'] = seed
print('sql tasks', len(sqlcfg['tasks']), 'seed bytes', len(seed))
# ---------- 6h. practice API (api.json): a REST API over the practice store's data; tasks are checked against the request
# log, planted bugs are found by sending the right request ----------
api = json.load(open(os.path.join(BASE, 'api.json'), encoding='utf-8'))
METHODS = ('GET', 'POST', 'PUT', 'PATCH', 'DELETE')
sec_ids = {s['id'] for c in chapters for s in c['sections']}
api_ids = set()
for t in api['tasks']:
    ch = t.get('check', {})
    reqs = [r for r in (ch.get('req'), ch.get('also')) if r]
    ok = t.get('id') and t['id'] not in api_ids and t.get('t') and t.get('x') and t.get('hint') and t.get('sec') in sec_ids \
        and (reqs or ch.get('bug')) and all(r.get('m') in METHODS and r.get('p') and isinstance(r.get('st'), int) for r in reqs) \
        and (not ch.get('bug') or ch['bug'] in api['bugs'])
    try:
        [re.compile(r['p']) for r in reqs]
    except (re.error, KeyError):
        ok = False
    if not ok:
        print('ERR api task', t.get('id'), file=sys.stderr); errors += 1
    api_ids.add(t.get('id'))
for d in api['doc']:
    if not (d.get('m') in METHODS and d.get('p', '').startswith('/') and d.get('d') and d.get('res') and all(isinstance(r[0], int) for r in d['res'])):
        print('ERR api doc', d.get('m'), d.get('p'), file=sys.stderr); errors += 1
for sid in api.pop('sections'):
    sec = next((s for c in chapters for s in c['sections'] if s['id'] == sid), None)
    if not sec:
        print('ERR api section', sid, file=sys.stderr); errors += 1; continue
    sec['api'] = 1
print('api tasks', len(api['tasks']), 'bugs', len(api['bugs']))
# ---------- 6b. new narrow diagrams (diagrams.py) ----------
sys.path.insert(0, BASE)
from diagrams import ALL as NEW_DIAGRAMS
dg_count = 0
for e in NEW_DIAGRAMS:
    sec = next((s for c in chapters for s in c['sections'] if s['id'] == e['sid']), None)
    if not sec:
        print('ERR diagram section', e['slug'], file=sys.stderr); errors += 1; continue
    holder, key = (sec, 'html') if e['target'] == 'html' else (sec['x'], 'deep')
    soup = BeautifulSoup(holder[key], 'html.parser')
    bl = blocks_of(soup)
    if e['anchor'] == '$end':
        tgt = bl[-1]
    else:
        m = [b for b in bl if e['anchor'] in b.get_text()]
        if not m:
            print('ERR diagram anchor', e['slug'], e['anchor'], file=sys.stderr); errors += 1; continue
        tgt = m[0]
    svg = e['d'].svg()
    if e['d'].errs:
        print('WARN diagram issues', e['slug'], e['d'].errs, file=sys.stderr)
    STEP_ERRS.extend(f'{e["slug"]}: {m}' for m in e['d'].step_errs())
    caps = e['d'].caps
    anim = f' data-anim="{len(caps)}"' if caps else ''
    ph = soup.new_tag('div', attrs={'data-ph': e['slug']})
    tgt.insert_after(ph)
    fig = (f'<figure class="diagram narrow" data-d="{e["slug"]}"{anim}><div class="dg-scroll">{svg}</div>'
           f'{dga_list(caps) if caps else ""}<figcaption>{htmlmod.escape(e["cap"])}</figcaption></figure>')
    holder[key] = str(soup).replace(f'<div data-ph="{e["slug"]}"></div>', fig)
    dg_count += 1
for m in STEP_ERRS:
    print('ERR step diagram', m, file=sys.stderr); errors += 1
print('new diagrams', dg_count, 'step-by-step', sum((s.get('html') or '').count(' data-anim=') for c in chapters for s in c['sections']))
# ---------- 6c. glossary term links (first occurrence per block) ----------
GL_ALIASES = []  # (gid, pattern, chapters or None, case_sensitive)
def _al(gid, *pats, chs=None, cs=False):
    for p_ in pats:
        GL_ALIASES.append((gid, p_, chs, cs))
_al('g1', 'acceptance criteria', 'qəbul meyar~'); _al('g2', 'acceptance testing', 'qəbul test~')
_al('g3', 'ad hoc'); _al('g4', 'agile'); _al('g5', 'API', cs=True); _al('g6', 'assertion~')
_al('g7', 'black box', 'qara qutu'); _al('g8', 'blocker', 'bloklayıcı')
_al('g9', 'boundary value analysis', 'sərhəd dəyər~'); _al('g9', 'BVA', cs=True)
_al('g10', 'branch', 'budaq~', chs=[20]); _al('g11', 'baq', 'defekt', chs=[1, 2])
_al('g12', 'bug life cycle', 'defektin həyat dövrü'); _al('g13', 'bug report'); _al('g14', 'build')
_al('g15', 'checklist~'); _al('g16', 'CI/CD', cs=True); _al('g17', 'commit', chs=[20, 21]); _al('g18', 'compatibility testing', 'uyğunluq test~')
_al('g19', 'cookie~'); _al('g20', 'coverage'); _al('g21', 'CRUD', cs=True); _al('g22', 'decision table', 'qərar cədvəl~')
_al('g23', 'defect clustering', 'defektlərin qruplaşması'); _al('g24', 'definition of done'); _al('g24', 'DoD', cs=True)
_al('g25', 'deployment', 'deploy'); _al('g26', 'DevTools', cs=True); _al('g27', 'duplicate'); _al('g27', 'dublikat~', chs=[12])
_al('g28', 'end-to-end', 'uçdan-uca'); _al('g28', 'E2E', cs=True); _al('g29', 'endpoint~')
_al('g30', 'entry criteria', 'exit criteria', 'giriş meyar~', 'çıxış meyar~'); _al('g31', 'environment', chs=[4])
_al('g32', 'equivalence partitioning', 'ekvivalent sinif~'); _al('g32', 'EP', cs=True)
_al('g34', 'error guessing', 'səhv təxmini'); _al('g35', 'expected result', 'actual result', 'gözlənilən nəticə~', 'faktiki nəticə~')
_al('g36', 'exploratory testing', 'exploratory', 'kəşfiyyat test~'); _al('g37', 'failure'); _al('g37', 'nasazlıq~', chs=[1, 2])
_al('g38', 'flaky', 'qeyri-sabit test~'); _al('g39', 'functional testing', 'funksional test~'); _al('g40', 'Gherkin', cs=True)
_al('g41', 'grey box', 'boz qutu'); _al('g42', 'HTTP status code', 'status kod~'); _al('g43', 'integration testing', 'inteqrasiya test~')
_al('g44', 'JQL', cs=True); _al('g45', 'JSON', cs=True); _al('g46', 'load testing', 'yük test~'); _al('g47', 'locator~', 'lokator~')
_al('g48', 'mock', 'stub'); _al('g49', 'negative testing', 'neqativ test~'); _al('g50', 'non-functional testing', 'qeyri-funksional test~')
_al('g51', 'page object model'); _al('g51', 'POM', cs=True); _al('g52', 'pairwise'); _al('g53', 'pesticide paradox', 'pestisid paradoks~')
_al('g54', 'positive testing', 'pozitiv test~'); _al('g55', 'precondition~', 'ilkin şərt~'); _al('g56', 'priority'); _al('g56', 'prioritet', chs=[11, 12])
_al('g57', 'production', 'canlı mühit~'); _al('g58', 'pull request~'); _al('g58', 'PR', cs=True, chs=[20, 21])
_al('g59', 'QA', 'QC', cs=True, chs=[1]); _al('g60', 'regression testing', 'regression', 'reqressiya test~'); _al('g61', 'release', 'reliz~')
_al('g62', 'requirement~'); _al('g63', 'retest', 'confirmation testing', 'təkrar yoxlama'); _al('g64', 'RTM', cs=True)
_al('g65', 'sanity test~'); _al('g66', 'Scrum', cs=True); _al('g67', 'SDLC', cs=True); _al('g68', 'severity', 'ciddilik')
_al('g69', 'smoke test~'); _al('g70', 'sprint~'); _al('g71', 'SQL', cs=True); _al('g72', 'staging')
_al('g73', 'state transition', 'vəziyyət keçid~'); _al('g74', 'static testing', 'statik test~'); _al('g75', 'STLC', cs=True)
_al('g76', 'stress test~'); _al('g77', 'system testing', 'sistem test~'); _al('g78', 'test case~'); _al('g79', 'test data', 'test məlumatları')
_al('g80', 'test plan', 'test planı~'); _al('g81', 'test scenario~', 'test ssenari~'); _al('g82', 'test suite~', 'test dəsti~')
_al('g83', 'UAT', cs=True); _al('g84', 'unit test~'); _al('g85', 'usability', 'istifadə rahatlığı'); _al('g86', 'user story', 'istifadəçi hekayə~')
_al('g87', 'verification', 'validation'); _al('g88', 'white box', 'ağ qutu'); _al('g89', 'workaround~', 'müvəqqəti həll')
# CTFL 4.0 terms (ids from glossary_ids.json)
_al('g90', 'debugging', 'sazlama'); _al('g91', 'root cause', 'kök səbəb~'); _al('g92', 'testware')
_al('g93', 'whole team approach', 'bütün komanda yanaşması'); _al('g94', 'independence of testing', 'testin müstəqilliyi')
_al('g95', 'TDD', cs=True); _al('g96', 'ATDD', cs=True); _al('g97', 'BDD', cs=True); _al('g98', 'DevOps', cs=True, chs=[3, 20])
_al('g99', 'impact analysis', 'təsir analiz~'); _al('g100', 'maintenance testing', 'baxım test~')
_al('g101', 'configuration management', 'konfiqurasiya idarəetmə~'); _al('g102', 'test completion report', 'yekun hesabat~', chs=[4])
_al('g103', 'testing quadrants', 'test kvadrant~'); _al('g104', 'review', chs=[7]); _al('g105', 'retrospektiv~', chs=[3])
_al('g106', 'shift-left', 'shift left', 'sola sürüşdürmə'); _al('g107', 'three-point estimation', 'üç nöqtəli qiymətləndirmə')
_al('g108', 'product risk~', 'project risk~', 'məhsul risk~', 'layihə risk~'); _al('g109', 'risk level', 'risk səviyyə~')
_al('g110', 'data-driven'); _al('g111', 'fixture~'); _al('g112', 'storageState', 'storage state', cs=True); _al('g113', 'trace viewer')
# work process and CTFL coverage terms
_al('g114', 'backlog refinement', 'refinement')
_al('g115', 'branch coverage', 'budaq əhatəsi')
_al('g116', 'bug triage', 'triage')
_al('g117', 'definition of ready'); _al('g117', 'DoR', cs=True)
_al('g118', 'each choice coverage', 'each choice')
_al('g119', 'go/no-go')
_al('g120', 'hotfix')
_al('g121', 'rollback')
_al('g122', 'statement coverage', 'operator əhatəsi')
_al('g123', 'test basis', 'test əsası~')
_al('g124', 'test condition~', 'test şərti', 'test şərtləri~')
_al('g125', 'TypeScript', cs=True)
GL_TAIL = '[a-zəğıöüşçA-ZƏĞIİÖÜŞÇ]*'
def _gl_regex(chnum):
    alts, idx = [], {}
    items = [(gid, p_, chs, cs) for gid, p_, chs, cs in GL_ALIASES if chs is None or chnum in chs]
    items.sort(key=lambda x: -len(x[1]))
    for k, (gid, p_, chs, cs) in enumerate(items):
        body = re.escape(p_.replace('~', '')) + (GL_TAIL if p_.endswith('~') else '')
        alts.append(f'(?P<a{k}>{body})' if cs else f'(?P<a{k}>(?i:{body}))')
        idx[f'a{k}'] = gid
    return re.compile(r'(?<![\w])(?:' + '|'.join(alts) + r')(?![\w])'), idx
GL_SKIP = {'code', 'pre', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'figure', 'svg', 'button', 'th', 'kbd'}
def gl_wrap(html_s, rx, idx, cap):
    soup = BeautifulSoup(html_s, 'html.parser')
    used, n = set(), 0
    for node in list(soup.find_all(string=True)):
        if n >= cap:
            break
        if any(getattr(par, 'name', None) in GL_SKIP for par in node.parents):
            continue
        text = str(node)
        pieces, last = [], 0
        for m in rx.finditer(text):
            gid = idx[m.lastgroup]
            if gid in used or n >= cap:
                continue
            used.add(gid); n += 1
            pieces.append(htmlmod.escape(text[last:m.start()], quote=False))
            pieces.append(f'<button class="gt" data-act="gt" data-g="{gid}">{htmlmod.escape(m.group(0), quote=False)}</button>')
            last = m.end()
        if pieces:
            pieces.append(htmlmod.escape(text[last:], quote=False))
            node.replace_with(BeautifulSoup(''.join(pieces), 'html.parser'))
    return str(soup), n
gl_total = 0
for c in chapters:
    if c['kind'] != 'chapter':
        continue
    rx, idx = _gl_regex(c['num'])
    for s in c['sections']:
        if s.get('html') and s['kind'] in ('text', 'pitfalls'):
            s['html'], k = gl_wrap(s['html'], rx, idx, 6); gl_total += k
        if s.get('x'):
            s['x']['deep'], k = gl_wrap(s['x']['deep'], rx, idx, 4); gl_total += k
            s['x']['short'], k = gl_wrap(s['x']['short'], rx, idx, 2); gl_total += k
print('glossary links', gl_total)
out = {'title': 'QA Kitabı: Sıfırdan Peşəkar Testerə', 'parts': parts, 'chapters': chapters,
       'glossary': glossary, 'quizzes': quizzes, 'store': store, 'devtools': devtools, 'bughunt': bughunt,'playwright': playwright, 'ivsim': ivsim, 'rpscript': rpscript, 'english': english, 'api': api, 'sql': sqlcfg, 'git': gitcfg, 'ctfl': ctfl, 'lessons': lessons}
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

# ---------- 7. report ----------
print('parts', len(parts), [p['title'] for p in parts])
print('chapters', len(chapters))
tot_sec = 0
for ch in chapters:
    kinds = {}
    for s in ch['sections']:
        kinds[s['kind']] = kinds.get(s['kind'], 0) + 1
    tot_sec += len(ch['sections'])
    extra = ''
    for s in ch['sections']:
        if s['kind'] == 'example':
            extra += f" ex{len(s['steps'])}"
        if s['kind'] == 'tasks':
            extra += f" t{len(s['tasks'])}"
        if s['kind'] == 'selfcheck':
            extra += f" q{len(s['items'])}"
        if s['kind'] == 'checklist':
            extra += f" k{len(s['items'])}"
    print(f"  {ch['id']:4} {ch['kind']:9} {str(ch['num']):5} secs={len(ch['sections']):2} {kinds} {extra} | {ch['title'][:50]}")
print('deep layers', deep_count, 'missing', len(deep_missing))
print('lessons', sum(len(L['order']) for L in lessons.values()), 'cards', lm_cards)
print('total sections', tot_sec, 'glossary', len(glossary), 'quiz chapters', len(quizzes), 'quiz q', sum(len(v) for v in quizzes.values()), 'compare cards', cmp_count, 'sorting', srt_count, 'interactive', ix_count, 'store scenarios', len(sc_ids), 'traces', tr_count, 'interview lines', sum(1 for g in glossary if g.get('say')), 'errors', errors)
print('json bytes', os.path.getsize(OUT))
