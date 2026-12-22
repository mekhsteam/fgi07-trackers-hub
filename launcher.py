# -*- coding: utf-8 -*-
"""Хаб из пяти учебных MVP-трекеров FGIp07 в одном контейнере (Back4App Containers).

Запускает пять приложений (каждое — отдельный процесс server.py на 127.0.0.1:8101..8105)
и единый HTTP-прокси на 0.0.0.0:$PORT, который отдаёт приложения по префиксам:
  /sales/  → 01-sales-dashboard (дашборд продаж)
  /opt/    → 02-opt-portal      (B2B-портал оптовых заказов)
  /board/  → 03-taskboard       (трекер задач с канбан-доской)
  /sklad/  → 04-skladok         (поиск товара на складе)
  /office/ → 05-office-market   (магазин офисных товаров)
На корне — страница-каталог со ссылками на все пять приложений.

Сессионные cookie приложений (sid) изолированы по префиксам: наружу каждая
отдаётся как sid_<prefix> с Path=/<prefix>/, во внутренний сервер уходит как sid.
"""
import http.client
import json
import os
import re
import signal
import subprocess
import sys
import threading
import time
from html import escape
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
APPS_DIR = ROOT / 'apps'

APPS = [
    {'prefix': 'sales', 'dir': '01-sales-dashboard', 'port': 8101},
    {'prefix': 'opt', 'dir': '02-opt-portal', 'port': 8102},
    {'prefix': 'board', 'dir': '03-taskboard', 'port': 8103},
    {'prefix': 'sklad', 'dir': '04-skladok', 'port': 8104},
    {'prefix': 'office', 'dir': '05-office-market', 'port': 8105},
]
BY_PREFIX = {a['prefix']: a for a in APPS}

procs = {}
stop_event = threading.Event()


def log(*parts):
    print('[hub]', *parts, flush=True)


# ---------------------------------------------------------------- процессы приложений
def app_env(app):
    env = dict(os.environ)
    env.update({
        'HOST': '127.0.0.1',
        'PORT': str(app['port']),
        'DB_PATH': str(APPS_DIR / app['dir'] / 'data' / 'app.db'),
        'RESET_DB': '1',
        'PYTHONUNBUFFERED': '1',
        'PYTHONUTF8': '1',
    })
    return env


def start_app(app):
    app_dir = APPS_DIR / app['dir']
    p = subprocess.Popen([sys.executable, 'server.py'], cwd=str(app_dir), env=app_env(app))
    procs[app['prefix']] = p
    log('started', app['prefix'], 'pid', p.pid, 'port', app['port'])


def wait_ready(app, timeout=30.0):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            c = http.client.HTTPConnection('127.0.0.1', app['port'], timeout=1.5)
            c.request('GET', '/api/health')
            r = c.getresponse()
            r.read()
            c.close()
            if r.status == 200:
                return True
        except Exception:
            pass
        time.sleep(0.25)
    return False


def watchdog():
    while not stop_event.wait(5.0):
        for app in APPS:
            p = procs.get(app['prefix'])
            if p is None or p.poll() is not None:
                log('restarting', app['prefix'], 'exit', None if p is None else p.returncode)
                try:
                    start_app(app)
                except Exception as e:  # noqa: BLE001
                    log('restart failed', app['prefix'], repr(e))


# ---------------------------------------------------------------- страница-каталог
def load_cfg(app):
    try:
        return json.loads((APPS_DIR / app['dir'] / 'config.json').read_text(encoding='utf-8'))
    except Exception:
        return {}


def hub_html():
    cards = []
    for app in APPS:
        cfg = load_cfg(app)
        brand = cfg.get('brand', {})
        a = cfg.get('app', {})
        color = brand.get('primary', '#4F6BFF')
        accounts = cfg.get('demo_accounts', [])
        acc = ''.join(
            '<li><b>%s</b> — %s</li>' % (escape(str(x.get('title', x.get('role', '')))), escape(str(x.get('name', ''))))
            for x in accounts
        )
        cards.append(
            '<a class="card" href="/%s/" style="--c:%s">'
            '<div class="card-top"><span class="dot"></span><span class="kind">%s</span></div>'
            '<h2>%s</h2>'
            '<p class="desc">%s</p>'
            '<ul class="acc">%s</ul>'
            '<span class="open">Открыть приложение →</span>'
            '</a>' % (
                app['prefix'], escape(color, quote=True),
                escape(str(a.get('short', ''))),
                escape(str(brand.get('title', app['prefix']))),
                escape(str(brand.get('tagline', ''))),
                acc,
            )
        )
    return (
        '<!doctype html><html lang="ru"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        '<title>FGIp07 · Пять MVP-трекеров — учебное портфолио</title>'
        '<style>'
        '*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;'
        'background:#0f172a;color:#e2e8f0;line-height:1.5}'
        '.wrap{max-width:1120px;margin:0 auto;padding:40px 20px 56px}'
        '.kicker{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#94a3b8;font-weight:700}'
        'h1{font-size:clamp(26px,4vw,38px);line-height:1.15;margin:10px 0 12px}'
        '.lead{color:#94a3b8;max-width:760px;margin:0 0 28px;font-size:16px}'
        '.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}'
        '.card{display:flex;flex-direction:column;gap:10px;background:#1e293b;border:1px solid #334155;border-radius:16px;'
        'padding:20px;text-decoration:none;color:inherit;transition:transform .15s,border-color .15s}'
        '.card:hover{transform:translateY(-2px);border-color:var(--c)}'
        '.card-top{display:flex;align-items:center;gap:8px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#94a3b8;font-weight:700}'
        '.dot{width:10px;height:10px;border-radius:50%;background:var(--c);display:inline-block}'
        '.card h2{margin:0;font-size:21px;color:#f8fafc}'
        '.desc{margin:0;color:#cbd5e1;font-size:14px}'
        '.acc{margin:4px 0 0;padding:10px 12px;list-style:none;background:#0f172a;border-radius:10px;font-size:13px;color:#cbd5e1}'
        '.acc li{padding:2px 0}.acc b{color:#f1f5f9;font-weight:600}'
        '.open{margin-top:auto;padding-top:8px;color:#93c5fd;font-weight:600;font-size:14px}'
        '.note{margin-top:28px;padding:14px 16px;border-radius:12px;background:#1e293b;border:1px solid #334155;color:#94a3b8;font-size:13px}'
        '.note b{color:#e2e8f0}'
        '@media(max-width:520px){.wrap{padding:24px 14px 40px}}'
        '</style></head><body><div class="wrap">'
        '<div class="kicker">FGIp07 · Кейс 4 · Разработка трекеров</div>'
        '<h1>Пять учебных MVP по реальным заказам FL.ru</h1>'
        '<p class="lead">Каждый мини-продукт прошёл путь «заказ → ТЗ → MVP → тестирование → публикация → кейс»: '
        'рабочий интерфейс, роли с разными правами, серверная проверка доступа и демо-данные. '
        'Выберите приложение и войдите под любым демо-доступом на странице входа.</p>'
        '<div class="grid">' + ''.join(cards) + '</div>'
        '<div class="note"><b>Учебная демонстрация.</b> Заказчики анонимизированы, имена и данные вымышлены, '
        'вопросы клиенту и ответы — учебная модель. Исходный код каждого MVP — в отдельном GitHub-репозитории '
        '(ссылки — в рабочей тетради и README репозиториев).</div>'
        '</div></body></html>'
    )


# ---------------------------------------------------------------- прокси
def parse_cookies(header):
    out = {}
    for part in (header or '').split(';'):
        if '=' in part:
            k, v = part.split('=', 1)
            out[k.strip()] = v.strip()
    return out


class Proxy(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    server_version = 'FGIp07Hub/1.0'

    def log_message(self, fmt, *args):  # тише стандартного логгера
        if os.environ.get('HUB_VERBOSE') == '1':
            sys.stderr.write('[%s] %s\n' % (time.strftime('%H:%M:%S'), fmt % args))

    # --- тело запроса читаем ровно один раз
    def _read_body(self):
        try:
            n = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            n = 0
        return self.rfile.read(n) if n > 0 else None

    def _send(self, status, body, content_type='text/html; charset=utf-8', headers=None):
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('X-Content-Type-Options', 'nosniff')
        for k, v in (headers or []):
            self.send_header(k, v)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def _dispatch(self):
        body = self._read_body()
        parts = urlsplit(self.path)
        path = unquote(parts.path)
        query = parts.query

        if path == '/':
            return self._send(200, hub_html().encode('utf-8'))
        if path == '/api/health':
            return self._send(200, json.dumps({'ok': True, 'apps': [a['prefix'] for a in APPS]}).encode('utf-8'),
                              'application/json; charset=utf-8')
        if path == '/favicon.ico':
            return self._send(204, b'', 'image/x-icon')

        seg = path.lstrip('/').split('/', 1)[0]
        app = BY_PREFIX.get(seg)
        if app is None:
            return self._send(404, hub_html().encode('utf-8'))

        # /sales → /sales/ (чтобы относительные пути внутри приложения работали)
        if path == '/' + app['prefix']:
            loc = '/' + app['prefix'] + '/' + (('?' + query) if query else '')
            return self._send(302, b'', 'text/plain; charset=utf-8', [('Location', loc)])

        prefix = '/' + app['prefix']
        rest = path[len(prefix):] or '/'
        target = rest + (('?' + query) if query else '')

        # заголовки запроса
        headers = {'Host': '127.0.0.1:%d' % app['port'], 'Accept-Encoding': 'identity'}
        for name in ('Content-Type', 'Accept', 'X-Requested-With'):
            if self.headers.get(name):
                headers[name] = self.headers.get(name)
        # cookie: оставляем только cookie этого приложения и переименовываем обратно в sid
        cookies = parse_cookies(self.headers.get('Cookie'))
        sid = cookies.get('sid_' + app['prefix'])
        if sid:
            headers['Cookie'] = 'sid=' + sid
        if body is not None:
            headers['Content-Length'] = str(len(body))

        try:
            conn = http.client.HTTPConnection('127.0.0.1', app['port'], timeout=60)
            conn.request(self.command, target, body=body, headers=headers)
            resp = conn.getresponse()
            data = resp.read()
            status = resp.status
            out_headers = []
            ctype = resp.getheader('Content-Type') or 'application/octet-stream'
            for name in ('Cache-Control', 'Content-Disposition', 'Location'):
                val = resp.getheader(name)
                if val:
                    out_headers.append((name, val))
            for val in resp.headers.get_all('Set-Cookie') or []:
                val = re.sub(r'^sid=', 'sid_%s=' % app['prefix'], val)
                val = val.replace('Path=/;', 'Path=/%s/;' % app['prefix'])
                out_headers.append(('Set-Cookie', val))
            conn.close()
        except Exception as e:  # noqa: BLE001
            log('upstream error', app['prefix'], repr(e))
            msg = json.dumps({'error': 'Приложение перезапускается, попробуйте через несколько секунд'},
                             ensure_ascii=False).encode('utf-8')
            return self._send(502, msg, 'application/json; charset=utf-8')

        self._send(status, data, ctype, out_headers)

    do_GET = _dispatch
    do_HEAD = _dispatch
    do_POST = _dispatch
    do_PATCH = _dispatch
    do_DELETE = _dispatch
    do_OPTIONS = _dispatch


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    for app in APPS:
        start_app(app)
    for app in APPS:
        ok = wait_ready(app)
        log('ready' if ok else 'NOT READY', app['prefix'], 'http://127.0.0.1:%d' % app['port'])
    threading.Thread(target=watchdog, daemon=True).start()

    port = int(os.environ.get('PORT', '8080'))
    srv = Server(('0.0.0.0', port), Proxy)
    log('hub listening on http://0.0.0.0:%d' % port)

    def shutdown(*_a):
        stop_event.set()
        for p in procs.values():
            try:
                p.terminate()
            except Exception:
                pass
        threading.Thread(target=srv.shutdown, daemon=True).start()

    try:
        signal.signal(signal.SIGTERM, shutdown)
        signal.signal(signal.SIGINT, shutdown)
    except Exception:
        pass
    try:
        srv.serve_forever()
    finally:
        for p in procs.values():
            try:
                p.terminate()
            except Exception:
                pass
        log('hub stopped')


if __name__ == '__main__':
    main()
