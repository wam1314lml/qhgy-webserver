# -*- coding: utf-8 -*-
"""生产配置页HD61验证；仅合成API，禁止外网请求。"""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from urllib.parse import urlparse
import base64, json, re, threading, sys
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'artifacts/qhgy-2048'
OUT.mkdir(parents=True, exist_ok=True)
PLATFORM = 1 if '--zfb' in sys.argv else 3
saved = {'activity': {'actBfgq': {'enabled': True}}}
errors, unexpected, writes = [], [], []

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
    def do_GET(self):
        if self.path.startswith('/game-config/'): self.path = '/index.html'
        super().do_GET()

def handler(route):
    global saved
    req, url = route.request, urlparse(route.request.url)
    if url.hostname not in ('127.0.0.1', 'localhost'):
        unexpected.append(url.hostname); route.abort(); return
    if not url.path.startswith('/api/'):
        route.continue_(); return
    if url.path == '/api/game-accounts/1/setting':
        if req.method == 'PUT':
            saved = req.post_data_json; writes.append(saved); route.fulfill(json={'success': True})
        else: route.fulfill(json={'success': True, 'platform': PLATFORM, 'data': saved})
        return
    responses = {
        '/api/challenge': {'success': True, 'data': {'challenge': '0' * 64}},
        '/api/challenge/verify-fingerprint': {'success': True},
        '/api/points/balance': {'success': True, 'points': '100'},
        '/api/flower-market/settings': {'success': True, 'data': {'enabled': False}},
        '/api/game-accounts/list': {'success': True, 'data': [{'id': 1, 'nickname': '合成特调', 'platform': PLATFORM}]},
    }
    if url.path not in responses: unexpected.append((req.method, url.path))
    route.fulfill(json=responses.get(url.path, {'success': False}))

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT / 'dist')))
threading.Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='msedge', headless=True)
        ctx = browser.new_context(viewport={'width': 1100, 'height': 850}, reduced_motion='reduce')
        ctx.route('**/*', handler)
        token = 'synthetic.' + base64.urlsafe_b64encode(json.dumps({'exp': 4102444800}).encode()).decode().rstrip('=') + '.synthetic'
        ctx.add_init_script("localStorage.setItem('token'," + json.dumps(token) + ");localStorage.setItem('user',JSON.stringify({id:999,username:'特调离线验证',role:'user'}))")
        page = ctx.new_page(); page.on('pageerror', lambda e: errors.append(str(e)))
        def load():
            page.goto(f'http://127.0.0.1:{server.server_port}/game-config/1', wait_until='networkidle')
            notice = page.get_by_role('button', name='我知道了', exact=True)
            if notice.is_visible(): notice.click()
            page.get_by_role('tab', name=re.compile(r'^活动')).click()
        def field(key): return page.locator('[id="form_item_activity.actGame2048.' + key + '"]')
        def save():
            page.get_by_role('button', name=re.compile(r'^保\s*存$')).click()
            expect(page.get_by_text('配置保存成功', exact=True)).to_be_visible()
            page.get_by_role('dialog').get_by_role('button', name=re.compile(r'^确\s*定$')).click()
            expect(page.get_by_role('dialog')).to_be_hidden()
        load()
        expect(field('enabled')).to_have_attribute('aria-checked', 'false')
        expect(field('autoClaimEnergy')).to_be_disabled()
        field('enabled').click()
        select = field('maxMultiple').locator('xpath=ancestor::*[contains(@class,"ant-select-selector")][1]')
        select.evaluate("el => el.scrollIntoView({block:'center'})")
        select.click()
        page.get_by_title('8倍', exact=True).click()
        field('shop.enabled').click()
        field('shop.beforeEndMinutes').fill('3')
        save(); load()
        assert saved['activity']['actGame2048'] == {'enabled': True, 'autoClaimEnergy': True, 'maxMultiple': 8,
            'shop': {'enabled': True, 'beforeEndMinutes': 3, 'shopItemId': 1101}}
        assert saved['activity']['actBfgq']['enabled'] is True
        for width in (1100, 390, 320):
            page.set_viewport_size({'width': width, 'height': 850})
            page.get_by_text('果趣横生（2048）', exact=True).evaluate("el => {el.style.scrollMarginTop='130px'; el.scrollIntoView({block:'start'})}")
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
            for key in ('enabled', 'autoClaimEnergy', 'maxMultiple', 'shop.enabled', 'shop.beforeEndMinutes', 'shop.shopItemId'):
                box = field(key).bounding_box()
                assert box and box['x'] >= 0 and box['x'] + box['width'] <= width + 1, (width, key, box)
            page.screenshot(path=str(OUT / f'2048-{PLATFORM}-{width}.png'))
        field('enabled').click(); save(); load()
        expect(field('autoClaimEnergy')).to_be_disabled()
        expect(field('shop.enabled')).to_have_attribute('aria-checked', 'true')
        assert saved['activity']['actGame2048']['maxMultiple'] == 8
        field('shop.enabled').click(); save(); load()
        assert saved['activity']['actGame2048']['shop']['beforeEndMinutes'] == 3
        assert not errors, errors
        assert not unexpected, unexpected
        (OUT / f'validation-{PLATFORM}.json').write_text(json.dumps({'saveRequests': len(writes),
            'widths': [1100, 390, 320], 'pageErrors': errors, 'externalRequests': unexpected}, ensure_ascii=False, indent=2), encoding='utf-8')
        browser.close()
    print('PASS 果趣横生开关/倍数/独立商店/保存重载/隐藏保值及1100/390/320布局；异常与外网请求0')
finally: server.shutdown()
