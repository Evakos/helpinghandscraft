#!/usr/bin/env python3
"""Supplier import for the Helping Hands Craft shop.

Reads a wholesaler's product file (CSV, or XLSX if openpyxl is installed), works out prices,
and compares it with the live WooCommerce shop. Without --apply it only reports. With --apply
it writes the changes and saves a backup of everything it touched in runs/.

  python3 hhc_import.py westdesign.csv --supplier "West Design"            # dry run, report only
  python3 hhc_import.py westdesign.csv --supplier "West Design" --apply    # write to the shop
  python3 hhc_import.py --undo runs/20270110-101500-backup.json                 # put an apply back
  python3 hhc_import.py westdesign.csv --supplier "West Design" --scope ~/Desktop/hhc-west-design-shortlist.csv

--scope: a CSV whose first column lists shop codes this supplier is expected to cover. Products in the
scope (or already tagged with this supplier) that are missing from the file get drafted.
"""
import argparse, csv, datetime, json, math, os, re, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))


def load_rows(path):
    if path.lower().endswith(('.xlsx', '.xlsm')):
        try:
            import openpyxl
        except ImportError:
            sys.exit('This is an Excel file and openpyxl is not installed. Save it as CSV, or run: pip3 install openpyxl')
        ws = openpyxl.load_workbook(path, read_only=True, data_only=True).active
        rows = [[('' if c is None else str(c)) for c in r] for r in ws.iter_rows(values_only=True)]
    else:
        raw = open(path, 'rb').read()
        for enc in ('utf-8-sig', 'cp1252', 'latin-1'):
            try:
                text = raw.decode(enc); break
            except UnicodeDecodeError:
                continue
        # Pick the separator that appears most in the first lines (supplier sheets often have title rows on top).
        head = '\n'.join(text.splitlines()[:20])
        delim = max(',;\t|', key=head.count)
        rows = list(csv.reader(text.splitlines(), delimiter=delim))
    # The header is the first row with at least three non-empty cells (skips title rows in supplier sheets).
    for i, r in enumerate(rows):
        if sum(1 for c in r if c.strip()) >= 3:
            return [c.strip() for c in r], rows[i + 1:]
    sys.exit('Could not find a header row in ' + path)


def map_columns(header, aliases):
    low = [h.lower().strip() for h in header]
    found = {}
    for field, names in aliases.items():
        if field == 'images':
            idx = [i for i, h in enumerate(low) if h in names or re.match(r'^(image|picture|photo)\s*\d*( url)?$', h)]
            if idx: found[field] = idx
            continue
        for n in names:
            if n in low and low.index(n) not in found.values():
                found[field] = low.index(n); break
    return found


def money(s):
    s = re.sub(r'[^\d.,-]', '', str(s or '')).replace(',', '.')
    if s.count('.') > 1:
        s = s.replace('.', '', s.count('.') - 1)
    try:
        return round(float(s), 2)
    except ValueError:
        return None


def sell_price(rrp, trade, p):
    # The maker's recommended price is used as it is. Only prices worked out from trade (or a discounted RRP) are rounded.
    if p['use_rrp'] and rrp:
        price = rrp * p['rrp_factor']
        if p['rrp_factor'] == 1.0:
            return round(price, 2)
    elif trade:
        t = trade if p['trade_includes_vat'] else trade * (1 + p['vat_rate'])
        price = t * p['markup_on_trade']
    else:
        return None
    if p['round_to_99']:
        price = math.ceil(price) - 0.01
    return round(price, 2)


def stock_status(v):
    v = str(v or '').strip().lower()
    if v == '':
        return None
    if re.match(r'^-?\d+(\.\d+)?$', v):
        return 'instock' if float(v) > 0 else 'outofstock'
    if v in ('y', 'yes', 'true', 'in stock', 'instock', 'available'):
        return 'instock'
    if v in ('n', 'no', 'false', 'out of stock', 'outofstock', 'discontinued', 'unavailable'):
        return 'outofstock'
    return None


def build_items(header, rows, cols, cfg):
    p = cfg['pricing']; items = []; skipped = 0
    get = lambda r, f: (r[cols[f]].strip() if f in cols and cols[f] < len(r) else '')
    for r in rows:
        code = get(r, 'code'); name = get(r, 'name')
        if not code and not get(r, 'ean'):
            skipped += 1; continue
        rrp = money(get(r, 'rrp')); trade = money(get(r, 'trade'))
        imgs = []
        for i in cols.get('images', []):
            if i < len(r):
                imgs += [u.strip() for u in re.split(r'[|,;\s]+', r[i]) if u.strip().startswith('http')]
        cat = get(r, 'category')
        price = sell_price(rrp, trade, p)
        warn = ''
        if price and trade:
            cost = trade * (1 + p['vat_rate']) if not p['trade_includes_vat'] else trade
            if (price - cost) / price < p['warn_below_margin']:
                warn = 'low margin'
        items.append({
            'code': code, 'ean': re.sub(r'\D', '', get(r, 'ean')), 'name': name,
            'description': get(r, 'description'), 'price': price, 'trade': trade, 'rrp': rrp,
            'stock': stock_status(get(r, 'stock')), 'category': cfg['category_map'].get(cat, cat),
            'brand': get(r, 'brand'), 'images': imgs[:cfg['max_images_per_product']], 'warn': warn,
        })
    # West Design (and others) reuse the same number across brands (DOA 101110 vs PMA 101110), so a
    # number-only match is only safe when the number is unique in the file.
    import collections, re as _re
    dig = collections.Counter(_re.sub(r'\D', '', str(it.get('code') or '')) for it in items)
    for it in items:
        d = _re.sub(r'\D', '', str(it.get('code') or ''))
        it['no_digits'] = len(d) >= 5 and dig[d] > 1
    return items, skipped


def run_remote(plan, cfg):
    key = os.path.expanduser(cfg['ssh_key']); host = cfg['ssh_host']
    with tempfile.TemporaryDirectory() as td:
        pj = os.path.join(td, 'hhc_import_plan.json'); json.dump(plan, open(pj, 'w'))
        subprocess.run(['scp', '-q', '-i', key, pj, os.path.join(HERE, 'apply.php'), f'{host}:/tmp/'], check=True)
    remote = (
        f'C=$(docker ps --format "{{{{.Names}}}}" | grep {cfg["container_match"]} | head -1); '
        'docker cp /tmp/hhc_import_plan.json $C:/tmp/ && docker cp /tmp/apply.php $C:/tmp/hhc_import_apply.php && '
        'docker exec -u www-data $C php /tmp/hhc_import_apply.php; '
        'docker exec $C rm -f /tmp/hhc_import_plan.json /tmp/hhc_import_apply.php; rm -f /tmp/hhc_import_plan.json /tmp/apply.php'
    )
    out = subprocess.run(['ssh', '-i', key, host, remote], capture_output=True, text=True)
    if '@@RESULT@@' not in out.stdout:
        sys.exit('Shop side failed:\n' + out.stdout[-2000:] + out.stderr[-2000:])
    return json.loads(out.stdout.split('@@RESULT@@', 1)[1])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('file', nargs='?'); ap.add_argument('--supplier')
    ap.add_argument('--undo', help='a runs/*-backup.json file: put the shop back as it was before that apply')
    ap.add_argument('--scope', help='CSV of shop codes this supplier should cover (first column)')
    ap.add_argument('--apply', action='store_true', help='write the changes (default is a dry run)')
    ap.add_argument('--no-new', action='store_true', help='only update products already in the shop, create nothing')
    ap.add_argument('--no-draft-missing', action='store_true', help='do not draft products missing from the file')
    a = ap.parse_args()
    cfg = json.load(open(os.path.join(HERE, 'config.json')))
    if a.undo:
        res = run_remote({'undo': json.load(open(os.path.expanduser(a.undo)))}, cfg)
        sys.exit(f"Undone: {res['counts']['update']} products restored (products the import created are now drafts).")
    if not a.file or not a.supplier:
        ap.error('give the supplier file and --supplier')

    header, rows = load_rows(os.path.expanduser(a.file))
    cols = map_columns(header, cfg['columns'])
    print('Columns found:', {k: (header[v] if isinstance(v, int) else [header[i] for i in v]) for k, v in cols.items()})
    if 'code' not in cols and 'ean' not in cols:
        sys.exit('No product code or barcode column found. Add its header name to "columns" in config.json.')
    if 'rrp' not in cols and 'trade' not in cols:
        print('Note: no price column found, prices will be left as they are.')
    items, skipped = build_items(header, rows, cols, cfg)
    print(f'{len(items)} products read, {skipped} rows without a code skipped')

    scope = []
    if a.scope:
        with open(os.path.expanduser(a.scope), encoding='utf-8-sig') as fh:
            r = csv.reader(fh); next(r, None); scope = [row[0] for row in r if row and row[0].strip()]

    plan = {'supplier': a.supplier, 'apply': a.apply, 'items': items, 'scope': scope,
            'draft_missing': not a.no_draft_missing, 'publish_matched': cfg['publish_matched'],
            'create_new_as': cfg['create_new_as'], 'no_new': a.no_new}
    res = run_remote(plan, cfg)

    stamp = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
    mode = 'applied' if a.apply else 'dry-run'
    rep = os.path.join(HERE, 'runs', f'{stamp}-{mode}-report.csv')
    with open(rep, 'w', newline='') as fh:
        w = csv.writer(fh); w.writerow(['Action', 'Supplier code', 'Shop ID', 'Product', 'Old price', 'New price', 'Notes'])
        for r in res['rows']:
            w.writerow([r.get('action'), r.get('code'), r.get('id'), r.get('name'), r.get('old_price'), r.get('new_price'), r.get('note')])
    if a.apply:
        json.dump(res['backup'], open(os.path.join(HERE, 'runs', f'{stamp}-backup.json'), 'w'))
    c = res['counts']
    print(f"\n{'APPLIED' if a.apply else 'DRY RUN, nothing changed'}")
    print(f"  matched and updated: {c['update']}\n  new products ({cfg['create_new_as']}): {c['create']}\n  drafted (not in file): {c['draft']}")
    print(f"  images added: {c['images']}\n  low-margin warnings: {sum(1 for i in items if i['warn'])}")
    print('Report:', rep)


if __name__ == '__main__':
    main()
