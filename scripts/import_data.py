"""Stage and validate one reviewed DFO edition. The normal build stays offline."""
import argparse
from datetime import datetime, timezone
import gzip
import hashlib
import json
from pathlib import Path
import tempfile
from urllib.request import Request, urlopen

from source_data import ROOT, read_records


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--file', type=Path, help='Use a copy downloaded today from the configured source')
    args = parser.parse_args()
    settings = json.loads((ROOT/'data/settings.json').read_text())
    if args.file:
        raw = args.file.read_bytes()
    else:
        with urlopen(Request(settings['source'], headers={'User-Agent':'CoolCode Herring Shore data importer'}), timeout=90) as response:
            raw = response.read()
    places, groups = read_records(raw, settings)
    years = {r[1] for group in groups.values() for r in group}
    if max(years) != settings['edition'] or not set(settings['regions']).issubset(groups):
        raise ValueError('Edition or region coverage differs; review the upstream release')
    status = dict(retrieved_at=datetime.now(timezone.utc).date().isoformat(), sha256=hashlib.sha256(raw).hexdigest(),
                  source=settings['source'], edition=settings['edition'], records=sum(map(len,groups.values())),
                  locations=len(places), first_season=min(years), last_season=max(years))
    with tempfile.TemporaryDirectory(dir=ROOT/'data') as temporary:
        folder = Path(temporary)
        (folder/'source.csv.gz').write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
        (folder/'status.json').write_text(json.dumps(status,indent=2)+'\n')
        for name in ('source.csv.gz','status.json'):
            (folder/name).replace(ROOT/'data'/name)
    print(f"Imported {status['records']:,} source records for {len(places):,} places.")


if __name__ == '__main__':
    main()
