"""Retrieve and validate a pinned or publisher-discovered DFO edition."""
import argparse
from datetime import datetime, timezone
import gzip
import hashlib
import json
from pathlib import Path
import re
import tempfile
from urllib.request import Request, urlopen

from source_data import ATTACHMENTS, PACKAGE_ID, ROOT, read_records

PACKAGE_API = f'https://open.canada.ca/data/api/3/action/package_show?id={PACKAGE_ID}'
EDITION_URL = re.compile(re.escape(ATTACHMENTS) + r'Pacific_herring_spawn_index_data_([0-9]{4})_EN\.csv')


def download(url):
    request = Request(url, headers={'User-Agent': 'CoolCode Herring Shore data importer (+https://coolcode.ca/herringshore/)'})
    with urlopen(request, timeout=90) as response:
        return response.read()


def publisher_edition(response, previous_edition, year):
    package = response.get('result', {})
    if (response.get('success') is not True or package.get('id') != PACKAGE_ID
            or package.get('organization', {}).get('name') != 'dfo-mpo'):
        raise ValueError('Expected the reviewed Fisheries and Oceans Canada catalogue record')
    candidates = {}
    for resource in package['resources']:
        if resource.get('format') != 'CSV' or resource.get('resource_type') != 'dataset' or resource.get('language') != ['en']:
            continue
        url = resource.get('url', '')
        match = EDITION_URL.fullmatch(url)
        if not match:
            raise ValueError('Review the English CSV attachment URL in the DFO catalogue')
        edition = int(match[1])
        if edition in candidates:
            raise ValueError(f'Ambiguous DFO CSV resources for edition {edition}')
        candidates[edition] = url
    if not candidates or not previous_edition <= max(candidates) <= year+1:
        raise ValueError('Missing current English DFO CSV or unexpected edition year')
    edition = max(candidates)
    return candidates[edition], edition


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group()
    source.add_argument('--file', type=Path, help='Use a copy downloaded today from the configured source')
    source.add_argument('--discover', action='store_true', help='Find the latest English edition in the official DFO catalogue')
    args = parser.parse_args()
    folder = ROOT/'data'
    settings = json.loads((folder/'settings.json').read_text())
    now = datetime.now(timezone.utc)
    if args.discover:
        previous = json.loads((folder/'status.json').read_text())
        settings['source'], settings['edition'] = publisher_edition(json.loads(download(PACKAGE_API)), previous['edition'], now.year)
    raw = args.file.read_bytes() if args.file else download(settings['source'])
    places, groups = read_records(raw, settings)
    years = {r[1] for group in groups.values() for r in group}
    if max(years) != settings['edition'] or not set(settings['regions']).issubset(groups):
        raise ValueError('Edition or region coverage differs; review the upstream release')
    if args.discover and min(years) != previous['first_season']:
        raise ValueError('Historical coverage changed; review the upstream release')
    status = dict(retrieved_at=now.date().isoformat(), sha256=hashlib.sha256(raw).hexdigest(),
                  source=settings['source'], edition=settings['edition'], records=sum(map(len,groups.values())),
                  locations=len(places), first_season=min(years), last_season=max(years))
    with tempfile.TemporaryDirectory(dir=folder) as temporary:
        staged = Path(temporary)
        (staged/'source.csv.gz').write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
        (staged/'status.json').write_text(json.dumps(status,indent=2)+'\n')
        files = ['source.csv.gz', 'status.json']
        if args.discover:
            (staged/'settings.json').write_text(json.dumps(settings,indent=2)+'\n')
            files.append('settings.json')
        for name in files:
            target = folder/name
            if not target.is_file() or (staged/name).read_bytes() != target.read_bytes():
                (staged/name).replace(target)
    print(f"Retrieved DFO edition {status['edition']} with {status['records']:,} records for {len(places):,} places.")


if __name__ == '__main__':
    main()
