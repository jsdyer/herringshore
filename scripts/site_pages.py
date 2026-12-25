"""Build source-backed place histories and the offline application data."""
from collections import Counter, defaultdict
from itertools import combinations
from datetime import date
from html import escape
import json
from pathlib import Path

from search_metadata import add_search_metadata
from source_data import CATALOGUE, DICTIONARY, LICENSE, METHODS, load_capture

MONTHS = ('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec').split()


def write_json(path, value):
    path.write_text(json.dumps(value, separators=(',', ':'), ensure_ascii=False) + '\n')


def display_date(value):
    return date.fromisoformat(value).strftime('%d %b %Y').lstrip('0') if value else 'Unreported'


def metres(value):
    return f'{value:,.2f}'.rstrip('0').rstrip('.') + ' m' if value is not None else 'Unreported'


def example_links(examples, by_code, prefix):
    return ''.join(f'<a href="{prefix}{escape(item["slug"])}/">{escape(item["name"])}'
                   f'<span>{len(by_code[item["code"]]):,} records</span></a>' for item in examples)


def page_html(tool, route, title, description, body, prefix):
    page = f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title)} | Herring Shore</title><meta name="description" content="{escape(description,quote=True)}">
<link rel="icon" type="image/svg+xml" href="{prefix}mark.svg"><link rel="stylesheet" href="{prefix}style.css"><script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script></head>
<body data-tool-id="{escape(tool['id'])}"><a class="skip" href="#main">Skip to content</a>
<header class="head"><a href="https://coolcode.ca/">CoolCode.ca</a><a href="{prefix}">Herring Shore explorer</a></header>
<main class="prose" id="main"><h1>{escape(title)}</h1><p>{escape(description)}</p>
<p data-coolcode-commitments><small>No CoolCode account · No ads · <a href="/about/#our-commitments">How CoolCode works</a></small></p>
{body}</main><footer><a href="{prefix}">Herring Shore</a><a href="{CATALOGUE}">DFO source data</a>
<a href="https://coolcode.ca/report/?tool={escape(tool['id'])}">Report an issue</a></footer></body></html>'''
    return add_search_metadata(page, dict(tool, title=title, description=description,url=tool['url']+route),
                               category='EducationalApplication')


def place_body(example, info, records, region, retrieved):
    code = example['code']
    observed = sorted((r for r in records if r[3]),key=lambda r:r[3])
    counts = Counter(int(r[3][5:7]) for r in observed)
    peak = max(counts.values(),default=0)
    bars = ''.join(f'<div title="{MONTHS[m-1]} · {counts[m]} records">'
                   f'<i style="height:{(counts[m]/peak*74) if peak else 0:.2f}px"></i>{MONTHS[m-1]}</div>'
                   for m in range(1,13))
    month_detail = ', '.join(f'{MONTHS[m-1]} {counts[m]}' for m in sorted(counts)) or 'No dated starts.'
    seasons = sorted({r[1] for r in records})
    methods = Counter(METHODS[r[7]] if r[7] != 3 else 'Unspecified' for r in records)
    methods_text = ', '.join(f'{n:,} {method.lower()}' for method,n in methods.most_common())
    sample = sorted(records,key=lambda r:(r[3] or '9999',r[1],r[2]))
    indices=sorted({0,len(sample)//4,len(sample)//2,3*len(sample)//4,len(sample)-1})
    table=''.join(f'<tr><td>{display_date(r[3])}</td><td>{r[1]}</td><td>{METHODS[r[7]] if r[7]!=3 else "Unspecified"}</td>'
                  f'<td>{metres(r[5])}</td><td>{metres(r[6])}</td></tr>' for r in (sample[i] for i in indices))
    href=f'../../#region={escape(info[1])}&amp;place={code}'
    return f'''<p><a class="cta" href="{href}">Explore all {len(records):,} records →</a></p>
<h2>When spawning was recorded</h2><p>{len(observed):,} records include a start date. The bars count records by the calendar month of the start date across {len(seasons)} reported seasons.</p>
<div class="month-bars" aria-hidden="true">{bars}</div><p>{month_detail}.</p>
<h2>Survey examples</h2><p>These entries span the location’s source records. Length runs along the shoreline. Width runs out from the shoreline.</p>
<div class="table-wrap"><table><thead><tr><th>Start date</th><th>Season ending</th><th>Survey</th><th>Length</th><th>Width</th></tr></thead><tbody>{table}</tbody></table></div>
<h2>Source and coverage</h2><p>DFO records this place as “{escape(info[0])}”, location {code}, section {escape(info[3])}, in {escape(region)}. The published survey-method counts are {methods_text}. Counts reflect recorded spawns and differences in survey coverage.</p>
<p>Source retrieved {escape(retrieved)}. <a href="{CATALOGUE}">DFO Pacific Herring Spawn Index Data</a> · <a href="{LICENSE}">Open Government Licence – Canada</a> · <a href="../">More place histories</a></p>'''


def dive_pairs(by_code):
    """Pair individual spawns, keeping all ties and the original numeric precision."""
    matches = []
    for code in sorted(by_code):
        groups = defaultdict(list)
        for row in by_code[code]:
            _, year, _, start, _, length, width, method = row
            if METHODS[method] != 'Dive' or not start or (length or 0) <= 0 or (width or 0) <= 0:
                continue
            # A few start dates recur against an earlier, incompatible DFO season.
            # Leave those records in the calendar without treating them as two years.
            if f'{year-1}-07-01' <= start <= f'{year}-06-30':
                groups[start[5:], length].append(row)
        for key in sorted(groups):
            for a, b in combinations(sorted(groups[key]), 2):
                if a[1] != b[1]:
                    matches.append([a, b])
    return matches


def generate(root, stage, tool):
    settings,status,places,groups=load_capture(root)
    by_code={}
    data=stage/'data'
    data.mkdir()
    for region, rows in groups.items():
        for r in rows:
            by_code.setdefault(r[0],[]).append(r)
        write_json(data/(region+'.json'),rows)
    write_json(data/'status.json',status)
    write_json(data/'index.json',dict(regions=settings['regions'],default_region=settings['default_region'],
                                      pairs=dive_pairs(by_code),default_pair=settings.get('default_pair'),
                                      places=places,comparison=settings['comparison'],first=status['first_season'],last=status['last_season']))
    directory=stage/'places'
    directory.mkdir()
    examples=settings['examples']
    local_pages=['','places/','compare/']
    for item in examples:
        code=item['code']
        info=places[code]
        records=by_code[code]
        title=item['name']+' herring spawn history'
        seasons=[r[1] for r in records]
        desc=(f'DFO recorded {len(records):,} Pacific herring spawns at {item["name"]} in seasons ending '
              f'{min(seasons)}–{max(seasons)}. Explore start dates, survey methods and measured shoreline dimensions.')
        if not item['slug'].isascii() or not item['slug'].replace('-','').isalnum():
            raise ValueError('Unsafe example slug')
        dest=directory/item['slug']
        dest.mkdir()
        route='places/'+item['slug']+'/'
        local_pages.append(route)
        body=place_body(item,info,records,settings['regions'][info[1]],status['retrieved_at'])
        other=next(c for c in settings['comparison'] if c!=code)
        body += f'<p><a href="../../compare/#a={code}&amp;b={other}">Compare {escape(item["name"])} with another place →</a></p>'
        (dest/'index.html').write_text(page_html(tool,route,title,desc,body,'../../'))
    links=example_links(examples,by_code,'./')
    directory_body=f'<div class="place-cards">{links}</div><h2>Find another survey location</h2><p>Search {status["locations"]:,} DFO location codes in the <a href="../#region=all">coastwide calendar</a>. Region and survey method filters also work across multiple locations.</p>'
    (directory/'index.html').write_text(page_html(tool,'places/','Pacific herring spawning places in BC',
        'Read how spawn timing and survey coverage vary around the British Columbia coast. Each place history links its dated records to the interactive calendar.',directory_body,'../'))
    compare=stage/'compare'
    compare.mkdir()
    a,b=settings['comparison']
    if a not in places or b not in places or a==b:
        raise ValueError('Set two distinct comparison location codes in data/settings.json')
    compare_body=(stage/'comparison.html').read_text()
    (stage/'comparison.html').unlink()
    compare_body=compare_body.replace('__A__',escape(places[a][0])).replace('__B__',escape(places[b][0]))
    compare_body=compare_body.replace('__NA__',format(len(by_code[a]),',')).replace('__NB__',format(len(by_code[b]),','))
    (compare/'index.html').write_text(page_html(tool,'compare/','Compare Pacific herring spawn timing',
        'Compare two BC survey locations across the same calendar dates and herring seasons. Select a mark to inspect its source record.',compare_body,'../'))
    root_url='https://coolcode.ca'+tool['url']
    sitemap=''.join('<url><loc>'+escape(root_url+route)+'</loc></url>' for route in local_pages)
    (stage/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+sitemap+'</urlset>')
    dataset={'@type':'Dataset','@id':CATALOGUE,'name':'Pacific Herring Spawn Index Data','description':tool['data_info']['detail'],
             'creator':{'@type':'Organization','name':'Fisheries and Oceans Canada'},'url':CATALOGUE,'license':LICENSE,
             'spatialCoverage':'British Columbia, Canada','version':str(status['edition']),
             'distribution':{'@type':'DataDownload','contentUrl':status['source'],'encodingFormat':'text/csv'}}
    options='<option value="all">All BC regions</option>'+''.join(f'<option value="{escape(k)}"{" selected" if k==settings["default_region"] else ""}>{escape(v)}</option>' for k,v in settings['regions'].items())
    markers={'COUNT':f'{status["records"]:,}','YEARS':f'{status["first_season"]}–{status["last_season"]}','REGIONS':options,
             'DEFAULT':escape(settings['regions'][settings['default_region']]),'EXAMPLES':example_links(examples,by_code,'./places/'),
             'CSV':escape(status['source']),'CATALOGUE':CATALOGUE,'DICT':DICTIONARY,'LICENCE':LICENSE,
             'EDITION':str(status['edition']),'RETRIEVED':status['retrieved_at']}
    return markers,dataset
