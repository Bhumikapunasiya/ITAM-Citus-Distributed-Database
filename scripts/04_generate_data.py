#!/usr/bin/env python3
"""Deterministic ITAM reproduction dataset; generate CSV and bulk load via Docker."""
import argparse
import csv
import hashlib
import random
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import UUID

REF_COUNTS = {'app_role': (1, 3), 'asset_class': (2, 3),
              'asset_group': (3, 3), 'asset_status': (4, 4),
              'asset_type': (5, 6), 'location': (6, 4),
              'manufacturer': (7, 5), 'vendor': (8, 3)}
COUNTS = {'app_user': 100, 'device_asset': 200000,
          'hardware_asset': 200000, 'software_asset': 200000,
          'license_asset': 200000, 'loan': 100000, 'mutation': 99869}
COMMON = ['responsible_user_id', 'asset_status_id', 'asset_type_id',
          'asset_class_id', 'location_id', 'vendor_id', 'manufacturer_id']
COLS = {'app_user': ['id', 'username', 'group_id', 'role_id'],
        'device_asset': ['id', 'name', 'serial_number'] + COMMON,
        'hardware_asset': ['id', 'name', 'serial_number'] + COMMON,
        'software_asset': ['id', 'name', 'version'] + COMMON,
        'license_asset': ['id', 'name', 'serial_key'] + COMMON,
        'loan': ['id', 'status', 'loan_start_date', 'expected_return_date', 'responsible_user_id'],
        'mutation': ['id', 'status', 'from_location_id', 'to_location_id', 'responsible_user_id']}

def ref(prefix, n):
    return f'{prefix}0000000-0000-0000-0000-{n:012d}'

def uid(kind, n):
    return str(UUID(hashlib.md5(f'itam-{kind}-{n}'.encode()).hexdigest()))

REFS = {t: [ref(p, i) for i in range(1, n+1)] for t, (p,n) in REF_COUNTS.items()}
USERS = [uid('user', i) for i in range(1, COUNTS['app_user']+1)]

def generate(directory):
    directory.mkdir(parents=True, exist_ok=True)
    rng = random.Random(2025)
    anchor = datetime(2025, 1, 1, tzinfo=timezone.utc)
    for table, count in COUNTS.items():
        path = directory / (table + '.csv')
        temp = path.with_suffix('.tmp')
        with temp.open('w', newline='', encoding='utf-8') as f:
            writer = csv.writer(f, lineterminator='\n')
            writer.writerow(COLS[table])
            for i in range(1, count+1):
                if table == 'app_user':
                    row = [USERS[i-1], f'user_{i:04d}', rng.choice(REFS['asset_group']), rng.choice(REFS['app_role'])]
                else:
                    # Exactly balanced user assignment; other attributes vary independently.
                    user = USERS[(i-1) % len(USERS)]
                    record_id = uid(table, i)
                    if table == 'loan':
                        status = rng.choice(['active', 'returned', 'overdue'])
                        start = anchor - timedelta(days=rng.randint(1, 365))
                        due = anchor + timedelta(days=rng.randint(1,60)) if status == 'active' else anchor - timedelta(days=rng.randint(0, max(0,(anchor-start).days-1)))
                        row = [record_id, status, start.isoformat(), due.isoformat(), user]
                    elif table == 'mutation':
                        src, dst = rng.sample(REFS['location'], 2)
                        row = [record_id, rng.choice(['completed','pending']), src, dst, user]
                    else:
                        if table == 'device_asset':
                            typ = rng.choice([1,2,3]); cls = 1; extra = f'DEV-SN-{i:07d}'
                        elif table == 'hardware_asset':
                            typ = rng.choice([1,2,3,4,5]); cls = 3 if typ == 5 else 1; extra = f'HW-SN-{i:07d}'
                        elif table == 'software_asset':
                            typ = 6; cls = 2; extra = f'v{1+i%5}.{i%20}'
                        else:
                            typ = 6; cls = 2; extra = f'LIC-KEY-{i:07d}'
                        row = [record_id, f'{table} {i:07d}', extra, user,
                               rng.choice(REFS['asset_status']), ref(5,typ), ref(2,cls),
                               rng.choice(REFS['location']), rng.choice(REFS['vendor']), rng.choice(REFS['manufacturer'])]
                writer.writerow(row)
        temp.replace(path)
        print(f'Generated {table}: {count:,} rows', flush=True)

def psql(container, statement, file=None, capture=False):
    cmd = ['docker','exec','-i',container,'psql','-X','-U','postgres','-d','itam_db',
           '-v','ON_ERROR_STOP=1','-P','pager=off']
    if capture:
        cmd += ['-At']
    cmd += ['-c',statement]
    return subprocess.run(cmd, stdin=file, stdout=subprocess.PIPE if capture else None,
                          text=True, check=True).stdout

def count_rows(container, table):
    return int(psql(container, f'SELECT count(*) FROM public.{table}', capture=True).strip())

def preflight(container, resume):
    for table, ids in REFS.items():
        got = psql(container, f'SELECT id::text FROM public.{table} ORDER BY id', capture=True).splitlines()
        if sorted(got) != sorted(ids):
            raise RuntimeError(f'{table}: reference IDs do not match the original seed file. No rows loaded.')
    states = {}
    for table, expected in COUNTS.items():
        n = count_rows(container, table)
        if n != 0 and (not resume or n != expected):
            raise RuntimeError(f'{table} already has {n:,} rows. Stopped to avoid duplicates. Use --resume only for a previously interrupted run of this script.')
        if n:
            first, last = ((USERS[0], USERS[-1]) if table == 'app_user' else (uid(table,1), uid(table,expected)))
            matches = int(psql(container, f"SELECT count(*) FROM public.{table} WHERE id IN ('{first}', '{last}')", capture=True).strip())
            if matches != 2:
                raise RuntimeError(f'{table}: existing IDs do not match this generated dataset.')
        states[table] = n
    print('Preflight passed: reference IDs and target counts checked.', flush=True)
    return states

def load(container, directory, states):
    # Validate every CSV is present with the intended header before any writes.
    for table, columns in COLS.items():
        with (directory / (table+'.csv')).open(newline='', encoding='utf-8') as f:
            if next(csv.reader(f), None) != columns:
                raise RuntimeError(f'Unexpected CSV header for {table}')
    for table, columns in COLS.items():
        if states[table]:
            print(f'Skipping {table}: expected count and endpoint IDs already present.', flush=True)
            continue
        print(f'Loading {table} ...', flush=True)
        sql = f"COPY public.{table} ({', '.join(columns)}) FROM STDIN WITH (FORMAT csv, HEADER true)"
        with (directory / (table+'.csv')).open('rb') as f:
            psql(container, sql, file=f)
        n = count_rows(container, table)
        if n != COUNTS[table]:
            raise RuntimeError(f'{table}: expected {COUNTS[table]} rows, got {n}')
    print('\nVerified row counts:', flush=True)
    total = 0
    for table in list(REF_COUNTS) + list(COUNTS):
        n = count_rows(container, table)
        expected = len(REFS[table]) if table in REFS else COUNTS[table]
        if n != expected:
            raise RuntimeError(f'{table}: expected {expected} rows, got {n}')
        print(f'{table:20s} {n:>10,}', flush=True)
        total += n
    print(f'TOTAL: {total:,}', flush=True)
    if total != 1000000:
        raise RuntimeError('Total differs from the target.')
    print('DATA LOAD COMPLETE', flush=True)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--container', default='itam-coordinator')
    parser.add_argument('--data-dir', type=Path, default=Path('data/reproduction'))
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument('--generate-only', action='store_true')
    modes.add_argument('--load-only', action='store_true')
    parser.add_argument('--resume', action='store_true', help='Skip tables completed by an earlier interrupted run of this same script.')
    args = parser.parse_args()
    states = None if args.generate_only else preflight(args.container,args.resume)
    if not args.load_only:
        generate(args.data_dir)
    if not args.generate_only:
        load(args.container,args.data_dir,states)

if __name__ == '__main__':
    try:
        main()
    except (OSError, RuntimeError, ValueError, subprocess.CalledProcessError) as exc:
        print(f'ERROR: {exc}', file=sys.stderr)
        sys.exit(1)
