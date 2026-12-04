# -*- coding: utf-8 -*-
"""百日庆典生产页面：合成API、五项开关、兑换顺序、保存重载和手机布局。"""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
import threading
from urllib.parse import urlparse
import base64
import json
import re
import sys
import os
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'artifacts'
OUT.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
    def do_GET(self):
        if self.path.startswith('/game-config/'): self.path = '/index.html'
        super().do_GET()

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT / 'dist')))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{server.server_port}'
PLATFORM = 1 if '--zfb' in sys.argv else 3
saved = {'activity': {}}
errors, unexpected, writes = [], [], []

def handler(route):
    global saved
    req, url = route.request, urlparse(route.request.url)
    if url.hostname not in ('127.0.0.1', 'localhost'):
        unexpected.append(url.hostname)
        route.abort()
    elif not url.path.startswith('/api/'):
        route.continue_()
    elif url.path == '/api/challenge':
        route.fulfill(json={'success': True, 'data': {'challenge': '0' * 64}})
    elif url.path == '/api/challenge/verify-fingerprint':
        route.fulfill(json={'success': True})
    elif url.path == '/api/points/balance':
        route.fulfill(json={'success': True, 'points': '100'})
    elif url.path == '/api/flower-market/settings':
        route.fulfill(json={'success': True, 'data': {'enabled': False}})
    elif url.path == '/api/game-accounts/list':
        route.fulfill(json={'success': True, 'data': [{'id': 1, 'nickname': '合成庆典', 'platform': PLATFORM}]})
    elif url.path == '/api/game-accounts/1/setting':
        if req.method == 'PUT':
            saved = req.post_data_json
            writes.append(saved)
            route.fulfill(json={'success': True})
        else:
            route.fulfill(json={'success': True, 'platform': PLATFORM, 'data': saved})
    else:
        unexpected.append((req.method, url.path))
        route.fulfill(status=404, json={'success': False})

with sync_playwright() as p:
    browser = p.chromium.launch(channel='msedge', headless=True)
    ctx = browser.new_context(viewport={'width': 1100, 'height': 850}, ignore_https_errors=True, reduced_motion='reduce')
    ctx.route('**/*', handler)
    token = 'synthetic.' + base64.urlsafe_b64encode(json.dumps({'exp': 4102444800}).encode()).decode().rstrip('=') + '.synthetic'
    ctx.add_init_script("localStorage.setItem('token'," + json.dumps(token) + ");localStorage.setItem('user',JSON.stringify({id:999,username:'合成庆祝',role:'user'}))")
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))

    def load():
        page.goto(BASE + '/game-config/1', wait_until='networkidle')
        notice = page.get_by_role('button', name='我知道了', exact=True)
        if notice.is_visible(): notice.click()
        # 远端页面的tab会附加未设置数量，保持活动定位兼容红点提示。
        page.get_by_role('tab', name=re.compile(r'^活动')).click()

    def field(label):
        return page.locator('.ant-form-item').filter(has=page.get_by_text(label, exact=True))

    def save():
        page.get_by_role('button', name=re.compile(r'^保\s*存$')).click()
        expect(page.get_by_text('配置保存成功', exact=True)).to_be_visible()
        page.get_by_role('dialog').get_by_role('button', name=re.compile(r'^确\s*定$')).click()
        expect(page.get_by_role('dialog')).to_be_hidden()

    load()
    labels = ['庆典七日福利签到', '庆典任务领奖', '自动放气球', '庆典进度与图鉴领奖', '庆典商店兑换']
    keys = ['signEnabled', 'taskRewardEnabled', 'drawEnabled', 'rewardEnabled', 'shopEnabled']
    choice = field('庆典兑换顺序')
    for label in labels:
        expect(field(label).get_by_role('switch')).to_have_attribute('aria-checked', 'false')
    expect(choice.get_by_role('combobox')).to_be_disabled()
    for label in labels:
        field(label).get_by_role('switch').click()
    expect(choice.get_by_role('combobox')).to_be_enabled()
    choice.locator('.ant-select-selector').click()
    for title in ['庆典舞台 · 500庆典币', '云航欢庆种子 · 5800庆典币', '车厘子种子 · 1200庆典币']:
        page.locator('.ant-select-item-option').filter(has_text=title).click()
    page.keyboard.press('Escape')
    save()
    assert all(writes[-1]['activity']['centenary'][key] is True for key in keys)
    assert writes[-1]['activity']['centenary']['shopItemIds'] == [5321, 33107, 31134]
    load()
    for label in labels:
        expect(field(label).get_by_role('switch')).to_have_attribute('aria-checked', 'true')
    for width in (1100, 390, 320):
        page.set_viewport_size({'width': width, 'height': 850})
        page.get_by_text('百日庆典', exact=True).evaluate("el => el.scrollIntoView({block: 'start'})")
        for label in labels + ['庆典兑换顺序']:
            box = field(label).bounding_box()
            assert box and box['x'] >= 0 and box['x'] + box['width'] <= width + 1, (width, label, box)
            assert field(label).locator('.label-text').evaluate('(el) => el.scrollWidth <= el.clientWidth + 1'), label
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
        page.screenshot(path=str(OUT / f'centenary-{PLATFORM}-{width}.png'))
    for label in labels:
        field(label).get_by_role('switch').click()
    expect(choice.get_by_role('combobox')).to_be_disabled()
    save()
    load()
    for label in labels:
        expect(field(label).get_by_role('switch')).to_have_attribute('aria-checked', 'false')
    assert writes[-1]['activity']['centenary']['shopItemIds'] == [5321, 33107, 31134]
    assert not errors, errors
    assert not unexpected, unexpected
    browser.close()
print(f'百日庆典生产页面 {PLATFORM}：默认关闭、兑换顺序、保存重载、关闭保值及1100/390/320布局通过')
