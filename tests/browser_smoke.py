"""Check the chart, exact record, share link and static pages on desktop and phone."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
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
                for width,height in [(1280,850),(375,800)]:
                    page=browser.new_page(viewport={'width':width,'height':height})
                    errors=[]
                    page.on('pageerror',lambda err: errors.append(str(err)))
                    page.goto(base)
                    page.wait_for_function("document.querySelector('#rows button') !== null")
                    assert 'Strait of Georgia' in page.locator('#scope').inner_text()
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                    assert page.locator('#plot').evaluate('c=>c.width > 200')
                    page.screenshot(path=str(screenshots/f'calendar-{width}.png'))
                    page.locator('#region').select_option('all')
                    page.wait_for_function("document.querySelector('#feedback').textContent.includes('31,460')")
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
                    assert not errors, errors
                    page.close()
                browser.close()
        finally:
            server.shutdown()

if __name__=='__main__':
    main()
