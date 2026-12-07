"""Build the book and run its checks with a short summary instead of the tests' long output.

    python build/run_checks.py               build only: parse_book, build_pwa, build_page, diagrams self-check
    python build/run_checks.py t39 t40       build, then these tests
    python build/run_checks.py --app         build, then every test of `npm run test:app`
    python build/run_checks.py --pwa         build, then the PWA tests (tp1-tp4)
    python build/run_checks.py --all         build, app and PWA tests (~15 min: run it in the background)
    --no-build                               skip the build steps

Each step's full output goes to build/shots/logs/<name>.log. A test fails on a non-zero exit code or on a non-empty
ERRORS / errors list in its output (some tests exit 0 with errors). Exit code 1 if anything failed.
"""
import json
import os
import re
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LOGS = os.path.join(HERE, 'shots', 'logs')
ENV = dict(os.environ, PYTHONUTF8='1', PYTHONIOENCODING='utf-8')
TIMEOUT = 1200  # seconds per step
ERR_LIST = re.compile(r'(?<![A-Za-z])(ERRORS|errors)"?\s*:?\s*\[')


def run(name, cmd, cwd):
    t0 = time.time()
    try:
        p = subprocess.run(cmd, cwd=cwd, env=ENV, capture_output=True, timeout=TIMEOUT)
        out, code = (p.stdout + p.stderr).decode('utf-8', 'replace'), p.returncode
    except subprocess.TimeoutExpired as e:
        out, code = ((e.stdout or b'') + (e.stderr or b'')).decode('utf-8', 'replace') + f'\nTIMEOUT after {TIMEOUT}s', -1
    except OSError as e:
        out, code = f'could not start {cmd[0]}: {e}', -1
    os.makedirs(LOGS, exist_ok=True)
    with open(os.path.join(LOGS, name + '.log'), 'w', encoding='utf-8') as f:
        f.write(out)
    return code, out, time.time() - t0


def short(s, n=220):
    s = ' '.join(s.split())
    return s if len(s) <= n else s[:n] + '…'


def test_problems(code, out):
    probs = []
    for m in ERR_LIST.finditer(out):
        if not out[m.end():m.end() + 50].lstrip().startswith(']'):
            probs.append(short(out[m.start():m.start() + 400]))
    if code != 0 and not probs:
        tail = [ln for ln in out.strip().splitlines() if ln.strip()][-6:]
        err = [ln for ln in tail if re.search(r'Error|TIMEOUT|could not start', ln)]
        probs.append(short(' | '.join(err or tail)))
    return probs


def build():
    rows, ok = [], True
    code, out, dt = run('parse_book', [sys.executable, os.path.join(HERE, 'parse_book.py')], ROOT)
    errs = re.findall(r'errors (\d+)', out)
    miss = re.findall(r'missing (\d+)', out)
    good = code == 0 and errs and errs[-1] == '0' and all(x == '0' for x in miss)
    rows.append(('parse_book', good, dt, f'errors {errs[-1] if errs else "?"}, missing {"/".join(miss) or "?"}'
                 + ('' if good else ' · ' + short(' | '.join(ln for ln in out.splitlines() if 'ERR' in ln)[:400]))))
    ok &= bool(good)
    code, out, dt = run('build_pwa', [sys.executable, os.path.join(HERE, 'build_pwa.py')], ROOT)
    ver = re.search(r'version (\S+)', out)
    rows.append(('build_pwa', code == 0, dt, ver.group(1) if ver else short(out[-300:])))
    ok &= code == 0
    code, out, dt = run('build_page', [sys.executable, os.path.join(HERE, 'build_page.py')], ROOT)
    rows.append(('build_page', code == 0, dt, short(out.strip().splitlines()[-1] if out.strip() else '')))
    ok &= code == 0
    code, out, dt = run('diagrams', [sys.executable, os.path.join(HERE, 'diagrams.py')], HERE)
    good = code == 0 and 'with issues 0' in out
    rows.append(('diagrams', good, dt, short(out.strip().splitlines()[-1] if out.strip() else '')))
    ok &= good
    st = subprocess.run(['git', 'status', '--short', '--', 'docs'], cwd=ROOT, capture_output=True, text=True, encoding='utf-8')
    n = len([ln for ln in st.stdout.splitlines() if ln.strip()])
    rows.append(('docs/', True, 0, f'{n} file(s) changed — commit them with the source' if n else 'unchanged'))
    return rows, ok


def test_list(which):
    with open(os.path.join(HERE, 'package.json'), encoding='utf-8') as f:
        scripts = json.load(f)['scripts']
    names = []
    for key in which:
        names += re.findall(r'node (t\w+)\.js', scripts[key])
    return names


def main(argv):
    args = [a for a in argv if not a.startswith('--')]
    flags = {a for a in argv if a.startswith('--')}
    unknown = flags - {'--app', '--pwa', '--all', '--no-build'}
    if unknown:
        print('unknown option(s):', ' '.join(sorted(unknown)), '\n' + __doc__)
        return 2
    tests = []
    if '--app' in flags or '--all' in flags:
        tests += test_list(['test:app'])
    if '--pwa' in flags or '--all' in flags:
        tests += test_list(['test:pwa'])
    tests += [a[:-3] if a.endswith('.js') else a for a in args]
    for t in tests:
        if not os.path.exists(os.path.join(HERE, t + '.js')):
            print(f'no such test: build/{t}.js')
            return 2
    rows, ok = ([], True) if '--no-build' in flags else build()
    if not ok:
        tests = []  # the tests would only test an old or broken page
    failed = []
    for t in tests:
        code, out, dt = run(t, ['node', t + '.js'], HERE)
        probs = test_problems(code, out)
        rows.append((t, not probs, dt, probs[0] if probs else ''))
        if probs:
            failed.append(t)
    w = max([len(r[0]) for r in rows] + [4])
    for name, good, dt, info in rows:
        print(f'{name:<{w}}  {"ok  " if good else "FAIL"}  {dt:5.0f}s  {info}')
    if not ok:
        print('build failed: tests not run. Logs: build/shots/logs/')
        return 1
    if tests:
        print(f'{len(tests) - len(failed)} passed, {len(failed)} failed' + (f': {" ".join(failed)}' if failed else '')
              + ' · logs: build/shots/logs/')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
