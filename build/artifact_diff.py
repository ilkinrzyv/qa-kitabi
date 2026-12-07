"""Compare two builds of the one-file page (dist/qa-kitab.html) before republishing the artifact.

    python build/artifact_diff.py dist/qa-kitab.published.html dist/qa-kitab.html

Prints which <style>/<script> blocks differ and, inside the book data (<script id="book-data">), the top-level keys and the
sections whose fields changed. Only the parts the PR touched should differ. dist/qa-kitab.published.html is the copy of
what was last published (notes/shipping.md); a page saved from the live artifact works too (its extra first <style> from the
publish wrapper is skipped).
"""
import io
import json
import re
import sys


def blocks(html):
    return re.findall(r'<(style|script)([^>]*)>([\s\S]*?)</\1>', html)


def main(old_path, new_path):
    old, new = io.open(old_path, encoding='utf-8').read(), io.open(new_path, encoding='utf-8').read()
    A, B = blocks(old), blocks(new)
    if A and A[0][0] == 'style' and len(A) == len(B) + 1:
        A = A[1:]
    if len(A) != len(B):
        print(f'block count differs: {len(A)} -> {len(B)}')
    book = None
    for i, (a, b) in enumerate(zip(A, B)):
        tag = (a[0] + ' ' + a[1].strip())[:60]
        print(f'{i} {tag:<60} ' + ('same' if a[2] == b[2] else f'DIFF {len(a[2])} -> {len(b[2])} chars'))
        if 'book-data' in a[1]:
            book = (a[2], b[2])
    if not book or book[0] == book[1]:
        return 0
    X, Y = json.loads(book[0]), json.loads(book[1])
    for k in sorted(set(X) | set(Y)):
        if k == 'chapters':
            continue
        if k not in X or k not in Y:
            print(f'book key {"added" if k in Y else "removed"}: {k}')
        elif X[k] != Y[k]:
            print(f'book key changed: {k}')
    xs = {s['id']: s for c in X['chapters'] for s in c['sections']}
    ys = {s['id']: s for c in Y['chapters'] for s in c['sections']}
    added, removed = sorted(set(ys) - set(xs)), sorted(set(xs) - set(ys))
    if added:
        print('sections added:', ' '.join(added))
    if removed:
        print('sections removed:', ' '.join(removed))
    changed = []
    for sid in sorted(set(xs) & set(ys)):
        f = sorted(k for k in set(xs[sid]) | set(ys[sid]) if xs[sid].get(k) != ys[sid].get(k))
        if f:
            changed.append(f'{sid}({",".join(f)})')
    print(f'sections changed: {len(changed)}' + (': ' + ' '.join(changed) if changed else ''))
    return 0


if __name__ == '__main__':
    if len(sys.argv) != 3:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1], sys.argv[2]))
