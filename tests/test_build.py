import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from xml.etree import ElementTree
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from build import ROOT, build
from site_pages import dive_pairs
from import_data import publisher_edition
from source_data import ATTACHMENTS, PACKAGE_ID, load_capture


class PublisherTests(unittest.TestCase):
    def test_discovers_newer_english_release_among_other_resources(self):
        attachments = [self.resource(2026), self.resource(2027, 'fr'), self.resource(2027)]
        self.assertEqual(publisher_edition(self.package(attachments), 2026, 2027), (attachments[-1]['url'], 2027))

    def test_rejects_moved_duplicate_or_older_release(self):
        older = self.resource(2025)
        current = self.resource(2026)
        moved = dict(current, url='https://example.com/'+current['url'].rsplit('/',1)[-1])
        for resources in ([older], [current, current], [moved]):
            with self.subTest(resources=resources), self.assertRaises(ValueError):
                publisher_edition(self.package(resources), 2026, 2026)

    @staticmethod
    def resource(year, language='en'):
        return dict(format='CSV', resource_type='dataset', language=[language],
                    url=ATTACHMENTS+f'Pacific_herring_spawn_index_data_{year}_{language.upper()}.csv')

    @staticmethod
    def package(resources):
        return {'success': True, 'result': {'id': PACKAGE_ID, 'organization': {'name':'dfo-mpo'}, 'resources': resources}}


class PairTests(unittest.TestCase):
    def test_pairing_keeps_every_spawn_but_rejects_incompatible_seasons(self):
        a = [9999, 2013, 1, '2013-03-15', None, 400, 70, 1]
        b = [9999, 2014, 1, '2014-03-15', None, 400, 5, 1]
        c = [9999, 2014, 2, '2014-03-15', None, 400, 70, 1]
        rows = [a, b, c]
        for i, value in [(1, 2012), (3, None), (3, '2013-03-14'), (5, 400.001),
                         (5, None), (6, 0), (6, None), (7, 0)]:
            other = a.copy()
            other[i] = value
            rows.append(other)
        expected = [[a, b], [a, c]]
        self.assertEqual(dive_pairs({9999: rows}), expected)
        self.assertEqual(dive_pairs({9999: rows[::-1]}), expected)

    def test_summer_start_uses_the_next_season_label(self):
        a = [9999, 2000, 1, '1999-07-01', None, 300, 1, 1]
        b = [9999, 2001, 1, '2000-07-01', None, 300, 2, 1]
        self.assertEqual(dive_pairs({9999: [a, b]}), [[a, b]])


class SiteTests(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root=Path(temp.name)
        for name in ('data','web'):
            shutil.copytree(ROOT/name,self.root/name)
        for name in ('tool.json','README.md'):
            shutil.copyfile(ROOT/name,self.root/name)

    def test_capture_and_geometry(self):
        _,status,places,groups=load_capture(self.root)
        self.assertEqual(status['records'],sum(map(len,groups.values())))
        self.assertEqual(places[1311][0],'Klaskish Inlt')
        self.assertIn([1311,1951,1,'1951-02-18',None,594,6,0],groups['A27'])
        self.assertTrue(any(r[3] is None for r in groups['NA']))

    def test_rotated_preset_and_generated_pages(self):
        p=self.root/'data/settings.json'
        settings=json.loads(p.read_text())
        settings['examples'].append({'code':757,'slug':'wakeman-sound','name':'Wakeman Sound'})
        p.write_text(json.dumps(settings))
        build(self.root)
        site=self.root/'dist'
        locations=ElementTree.parse(site/'sitemap.xml').getroot()
        for child in locations:
            url=child[0].text
            rel=url.split('/herringshore/')[1]
            page=(site/rel/'index.html').read_text()
            self.assertIn('rel="canonical" href="'+url+'"',page)
            self.assertNotIn('{{',page)
        index = json.loads((site/'data/index.json').read_text())
        matched = {'.'.join('-'.join(map(str, r[:3])) for r in pair): pair for pair in index['pairs']}
        selected = matched['1558-2015-1.1558-2022-1']
        self.assertEqual([r[5] for r in selected], [3375, 3375])
        self.assertEqual([round(r[6], 1) for r in selected], [69.9, 343.6])
        self.assertEqual([r[6] for r in matched['454-2010-5.454-2011-1']], [4, 4])
        self.assertIn('Wakeman Sound',(site/'places/wakeman-sound/index.html').read_text())
        self.assertIn('18 Feb 1951',(site/'places/klaskish-inlet/index.html').read_text())
        self.assertIn('"creator"',(site/'index.html').read_text())
        self.assertFalse((site/'source.csv.gz').exists())

    def test_failed_validation_preserves_site(self):
        build(self.root)
        html=(self.root/'dist/index.html').read_bytes()
        (self.root/'data/source.csv.gz').write_bytes(b'broken')
        with self.assertRaises(OSError):build(self.root)
        self.assertEqual((self.root/'dist/index.html').read_bytes(),html)
