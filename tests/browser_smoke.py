"""Check the chart, exact record, share link and static pages on desktop and phone."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def main():
    record_count = f"{json.loads((ROOT/'dist/data/status.json').read_text())['records']:,}"
    screenshots=ROOT/'browser-checks'
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        shutil.copytree(ROOT/'dist',Path(folder)/'herringshore')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=folder))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None)
                base=f'http://127.0.0.1:{server.server_port}/herringshore/'
                for width,height in [(1280,850),(375,800),(320,740)]:
                    page=browser.new_page(viewport={'width':width,'height':height})
                    errors=[]
                    page.on('pageerror',lambda err: errors.append(str(err)))
                    page.goto(base)
                    page.wait_for_function("document.querySelector('#rows button') !== null")
                    assert 'Strait of Georgia' in page.locator('#scope').inner_text()
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                    assert page.locator('#plot').evaluate('c=>c.width > 200')
                    page.screenshot(path=str(screenshots/f'calendar-{width}.png'))
                    assert page.inner_text("#pair-name") == "Willemar Bluff"
                    assert page.inner_text("#ruler-lines").count("3,375 m")==2
                    page.click("#across")
                    assert "4.9 times as wide" in page.inner_text("#pair-takeaway")
                    assert "69.9 m" in page.inner_text("#ruler-lines")
                    assert "343.6 m" in page.inner_text("#ruler-lines")
                    pair_url=base+"#pair=1558-2015-1.1558-2022-1&axis=width"
                    assert page.url==pair_url
                    assert page.locator("#pair-link").evaluate("a=>a.href")==pair_url
                    page.reload()
                    page.wait_for_selector('#across[aria-pressed="true"]')
                    page.locator(".match-source summary").click()
                    assert "1558 / 2022 / 1" in page.inner_text("#pair-keys")
                    assert page.locator(".match-source a").first.get_attribute("href").endswith("_EN.csv")
                    page.locator("#ruler-lines a").last.click()
                    page.wait_for_function("document.querySelector('#record-id').textContent.includes('1558 / 2022 / 1')")
                    assert "343.56 m" in page.inner_text("#detail-values")
                    page.click("#back-pair")
                    assert page.evaluate("document.activeElement.closest('#ruler-lines')!==null")
                    page.click("#match-tie")
                    assert "Gunboat Pass" in page.inner_text("#pair-name")
                    page.click("#elapsed")
                    assert "9 days" in page.inner_text("#ruler-lines")
                    assert "0 days" in page.inner_text("#ruler-lines")
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    page.click("#match-next")
                    assert "Gunboat Pass" != page.inner_text("#pair-name")
                    page.select_option("#match-list","1680-2017-1.1680-2019-1")
                    page.click("#across")
                    assert "405.8 m" in page.inner_text("#ruler-lines")
                    page.locator("#find-surveys").click()
                    assert page.evaluate("document.activeElement.id==='place'")
                    page.goto(base+"#season=2026&record=1680-2026-1")
                    page.wait_for_function("document.querySelector('#record-id').textContent.includes('1680 / 2026 / 1')")
                    assert page.locator("#at-mark option").count() > 1
                    page.locator("#at-mark").select_option("1679-2026-1")
                    assert "Parksville Bay" in page.inner_text("#detail-name")
                    assert "record=1679-2026-1" in page.url
                    assert page.locator("#record-link").evaluate("a=>a.href") == page.url
                    page.reload()
                    page.wait_for_function("document.querySelector('#detail-name').textContent.includes('Parksville Bay')")
                    page.locator("#open-record").click()
                    assert page.locator("#detail-name").evaluate("e=>document.activeElement===e")
                    page.locator("#back-row").click()
                    assert page.locator('#rows button[aria-pressed=true]').evaluate("e=>document.activeElement===e")
                    page.locator("#place").fill("1311")
                    assert page.locator("#widen").is_visible()
                    page.locator("#all-regions").click()
                    page.wait_for_function("document.querySelector('#detail-name').textContent.includes('Klaskish')")
                    assert page.locator("#place").input_value()=="1311"
                    page.locator("#place").fill("")
                    page.locator('#region').select_option('all')
                    page.wait_for_function("count => document.querySelector('#feedback').textContent.includes(count)", arg=record_count)
                    page.locator('#place').fill('Klaskish Inlet')
                    page.locator('#season').select_option('1951')
                    assert '594 m' in page.locator('#detail-values').inner_text()
                    page.reload()
                    page.wait_for_function("document.querySelector('#detail-values').textContent.includes('594 m')")
                    page.locator('#place').fill('no such DFO place')
                    assert 'No records' in page.locator('#rows').inner_text()
                    page.goto(base+'places/qualicum-beach/')
                    assert 'Qualicum Beach' in page.locator('h1').inner_text()
                    page.locator('.cta').click()
                    page.wait_for_function("document.querySelector('#scope').textContent.includes('Qualicum Beach')")
                    page.goto(base+'compare/#a=810&b=260')
                    page.wait_for_function("document.querySelector('#comparison-status').textContent.includes('seasons have records')")
                    assert page.locator('#name-a').inner_text()=='Qualicum Beach'
                    assert page.locator('#name-b').inner_text()=='Big Bay'
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                    page.locator('#place-b').select_option('1311')
                    page.locator('#period').select_option('both')
                    page.wait_for_function("document.querySelector('#name-b').textContent==='Klaskish Inlt' && document.querySelector('#comparison-status').textContent.includes('seasons have records')")
                    assert 'seasons=both' in page.url
                    assert page.locator('#compare-record option').count()>0
                    page.reload()
                    page.wait_for_function("document.querySelector('#name-b').textContent==='Klaskish Inlt'")
                    assert page.locator('#period').input_value()=='both'
                    assert not errors, errors
                    page.close()
                browser.close()
        finally:
            server.shutdown()

if __name__=='__main__':
    main()
