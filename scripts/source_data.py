"""Read and validate a DFO English spawn index edition without filling source gaps."""
import csv
from collections import defaultdict
from datetime import date
import gzip
import hashlib
import io
import json
from math import isfinite
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PACKAGE_ID = 'd892511c-d851-4f85-a0ec-708bc05d2810'
CATALOGUE = f'https://open.canada.ca/data/en/dataset/{PACKAGE_ID}'
ATTACHMENTS = f'https://api-proxy.edh-cde.dfo-mpo.gc.ca/catalogue/records/{PACKAGE_ID}/attachments/'
DICTIONARY = ATTACHMENTS + 'Data_dictionary_EN_FR_Pacific_herring_SID.docx'
LICENSE = 'https://open.canada.ca/en/open-government-licence-canada'
FIELDS = ('Region Year StatisticalArea Section LocationCode LocationName SpawnNumber StartDate '
          'EndDate Longitude Latitude Length Width Method Surface Macrocystis Understory').split()
METHODS = ['Surface', 'Dive', 'Incomplete', 'NA']


def number(value):
    if value == 'NA':
        return None
    n = float(value)
    if not isfinite(n):
        raise ValueError('Non-finite source measurement')
    return int(n) if n.is_integer() else n


def iso_date(value):
    if value == 'NA':
        return None
    return date.fromisoformat(value).isoformat()


def read_records(raw, settings):
    places = {}
    groups = defaultdict(list)
    keys = set()
    source = csv.DictReader(io.StringIO(raw.decode('utf-8-sig'), newline=''))
    if source.fieldnames != FIELDS:
        raise ValueError('DFO fields changed; review the CSV and dictionary')
    for record in source:
        if None in record or None in record.values():
            raise ValueError(f'Invalid DFO field count on CSV line {source.line_num}')
        region = record['Region']
        method = record['Method']
        if region not in settings['regions'] or method not in METHODS:
            raise ValueError(f'Unrecognised region or survey method: {region} / {method}')
        code = int(record['LocationCode'])
        detail = [record['LocationName'], region, record['StatisticalArea'], record['Section'],
                  number(record['Latitude']), number(record['Longitude'])]
        if places.setdefault(code, detail) != detail:
            raise ValueError(f'Review changed location metadata for {code}')
        season = int(record['Year'])
        spawn = int(record['SpawnNumber'])
        key = code, season, spawn
        if key in keys:
            raise ValueError(f'Duplicate source identity {key}')
        keys.add(key)
        groups[region].append([code, season, spawn, iso_date(record['StartDate']), iso_date(record['EndDate']),
                               number(record['Length']), number(record['Width']), METHODS.index(method)])
    if not places or not keys:
        raise ValueError('Empty source')
    return places, groups


def load_capture(root):
    settings = json.loads((root/'data/settings.json').read_text())
    status = json.loads((root/'data/status.json').read_text())
    raw = gzip.decompress((root/'data/source.csv.gz').read_bytes())
    if (hashlib.sha256(raw).hexdigest() != status['sha256'] or settings['source'] != status['source']
            or settings['edition'] != status['edition']):
        raise ValueError('Snapshot and source manifest differ')
    places, groups = read_records(raw, settings)
    if sum(map(len,groups.values())) != status['records'] or len(places) != status['locations']:
        raise ValueError('Snapshot counts differ')
    seasons = {record[1] for group in groups.values() for record in group}
    if (min(seasons), max(seasons)) != (status['first_season'], status['last_season']):
        raise ValueError('Snapshot season coverage differs')
    return settings, status, places, groups
