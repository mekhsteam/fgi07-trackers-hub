# -*- coding: utf-8 -*-
"""Универсальный бэкенд трекера: Python stdlib + SQLite + JSON API.

Каждое приложение (кейс) использует этот сервер со своим config.json:
бренд, роли, статусы, поля, демо-аккаунты и стартовые данные.
"""
import csv
import hashlib
import io
import json
import os
import re
import secrets
import sqlite3
import sys
import urllib.parse
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CONFIG = json.loads((ROOT / 'config.json').read_text(encoding='utf-8'))
DB_PATH = Path(os.environ.get('DB_PATH', str(ROOT / 'data' / 'app.db')))
DB_PATH.parent.mkdir(parents=True, exist_ok=True)
STATIC_DIR = ROOT / 'static'
APP_SLUG = CONFIG.get('slug', 'tracker')

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL,
  role TEXT NOT NULL, title TEXT DEFAULT '', color TEXT DEFAULT '#6366F1',
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS sessions (
  sid TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at TEXT
);
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, description TEXT DEFAULT '', color TEXT DEFAULT '#6366F1',
  client_id INTEGER, created_at TEXT
);
CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL, description TEXT DEFAULT '', status TEXT NOT NULL,
  priority TEXT DEFAULT 'medium', assignee_id INTEGER, author_id INTEGER,
  client_id INTEGER, project_id INTEGER, due_date TEXT DEFAULT '',
  tags TEXT DEFAULT '', amount REAL DEFAULT 0, meta TEXT DEFAULT '{}',
  created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL, user_id INTEGER NOT NULL, text TEXT NOT NULL, created_at TEXT
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL, text TEXT NOT NULL, item_id INTEGER,
  read INTEGER DEFAULT 0, created_at TEXT
);
CREATE TABLE IF NOT EXISTS kb (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL, body TEXT DEFAULT '', category TEXT DEFAULT '',
  roles TEXT DEFAULT '*'
);
CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER, text TEXT NOT NULL, item_id INTEGER, created_at TEXT
);
CREATE TABLE IF NOT EXISTS catalog (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT UNIQUE NOT NULL, name TEXT NOT NULL, category TEXT DEFAULT '',
  unit TEXT DEFAULT 'шт', stock INTEGER DEFAULT 0, base_price REAL DEFAULT 0,
  description TEXT DEFAULT '', location TEXT DEFAULT '', reserved INTEGER DEFAULT 0,
  min_stock INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS stock_moves (
  id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL, kind TEXT NOT NULL,
  qty INTEGER NOT NULL, from_loc TEXT DEFAULT '', to_loc TEXT DEFAULT '', user_id INTEGER,
  note TEXT DEFAULT '', created_at TEXT
);
CREATE TABLE IF NOT EXISTS client_prices (
  user_id INTEGER NOT NULL, product_id INTEGER NOT NULL, price REAL NOT NULL,
  PRIMARY KEY (user_id, product_id)
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY, value TEXT
);
"""


def now_str():
    return datetime.now().strftime('%Y-%m-%d %H:%M:%S')


def hash_pw(password):
    return hashlib.sha256(('fgi07:' + str(password)).encode('utf-8')).hexdigest()


def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def seed(conn):
    data = CONFIG.get('seed', {})
    today = datetime.now().date()
    now = datetime.now()
    user_ids = {}
    for u in data.get('users', []):
        cur = conn.execute(
            'INSERT INTO users(name,email,password,role,title,color,created_at) VALUES(?,?,?,?,?,?,?)',
            (u['name'], u['email'].lower(), hash_pw(u.get('password', 'demo1234')), u['role'],
             u.get('title', ''), u.get('color', '#6366F1'), now_str()))
        user_ids[u['email'].lower()] = cur.lastrowid
    project_ids = {}
    for p in data.get('projects', []):
        cur = conn.execute(
            'INSERT INTO projects(name,description,color,client_id,created_at) VALUES(?,?,?,?,?)',
            (p['name'], p.get('description', ''), p.get('color', '#6366F1'),
             user_ids.get((p.get('client_email') or '').lower()), now_str()))
        project_ids[p['name']] = cur.lastrowid
    for it in data.get('items', []):
        meta = dict(it.get('meta') or {})
        if 'days_ago' in it:
            meta['sold_at'] = (today - timedelta(days=int(it['days_ago']))).isoformat()
        due = ''
        if it.get('due_in_days') is not None:
            due = (today + timedelta(days=int(it['due_in_days']))).isoformat()
        elif it.get('due_date'):
            due = it['due_date']
        created = (now - timedelta(days=float(it.get('created_days_ago', 1)), hours=float(it.get('created_hours_ago', 0)))).strftime('%Y-%m-%d %H:%M:%S')
        updated = (now - timedelta(days=float(it.get('updated_days_ago', it.get('created_days_ago', 1))), hours=1)).strftime('%Y-%m-%d %H:%M:%S')
        conn.execute(
            '''INSERT INTO items(title,description,status,priority,assignee_id,author_id,client_id,
               project_id,due_date,tags,amount,meta,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)''',
            (it['title'], it.get('description', ''), it.get('status', CONFIG['app']['statuses'][0]['id']),
             it.get('priority', 'medium'),
             user_ids.get((it.get('assignee_email') or '').lower()),
             user_ids.get((it.get('author_email') or '').lower()),
             user_ids.get((it.get('client_email') or '').lower()),
             project_ids.get(it.get('project_name')),
             due, it.get('tags', ''), float(it.get('amount') or 0),
             json.dumps(meta, ensure_ascii=False), created, updated))
    for c in data.get('comments', []):
        # comments are attached by item title (seed convenience)
        row = conn.execute('SELECT id FROM items WHERE title=?', (c['item_title'],)).fetchone()
        if row:
            conn.execute('INSERT INTO comments(item_id,user_id,text,created_at) VALUES(?,?,?,?)',
                         (row['id'], user_ids.get(c['user_email'].lower()), c['text'],
                          (now - timedelta(hours=float(c.get('hours_ago', 2)))).strftime('%Y-%m-%d %H:%M:%S')))
    for a in data.get('kb', []):
        conn.execute('INSERT INTO kb(title,body,category,roles) VALUES(?,?,?,?)',
                     (a['title'], a.get('body', ''), a.get('category', ''), a.get('roles', '*')))
    for p in data.get('catalog', []):
        conn.execute('INSERT INTO catalog(sku,name,category,unit,stock,base_price,description,location,reserved,min_stock) VALUES(?,?,?,?,?,?,?,?,?,?)',
                     (p['sku'], p['name'], p.get('category', ''), p.get('unit', 'шт'),
                      int(p.get('stock', 0)), float(p.get('base_price', 0)), p.get('description', ''),
                      p.get('location', ''), int(p.get('reserved', 0)), int(p.get('min_stock', 0))))
    for mv in data.get('moves', []):
        row = conn.execute('SELECT id FROM catalog WHERE sku=?', (mv['sku'],)).fetchone()
        if row:
            conn.execute('INSERT INTO stock_moves(product_id,kind,qty,from_loc,to_loc,user_id,note,created_at) VALUES(?,?,?,?,?,?,?,?)',
                         (row['id'], mv.get('kind', 'move'), int(mv.get('qty', 0)), mv.get('from_loc', ''),
                          mv.get('to_loc', ''), user_ids.get((mv.get('user_email') or '').lower()),
                          mv.get('note', ''), (now - timedelta(hours=float(mv.get('hours_ago', 2)))).strftime('%Y-%m-%d %H:%M:%S')))
    for pr in data.get('prices', []):
        row = conn.execute('SELECT id FROM catalog WHERE sku=?', (pr['sku'],)).fetchone()
        uid = user_ids.get(pr['user_email'].lower())
        if row and uid:
            conn.execute('INSERT OR REPLACE INTO client_prices(user_id,product_id,price) VALUES(?,?,?)',
                         (uid, row['id'], float(pr['price'])))
    for n in data.get('notifications', []):
        uid = user_ids.get(n['user_email'].lower())
        if uid:
            conn.execute('INSERT INTO notifications(user_id,text,item_id,read,created_at) VALUES(?,?,?,?,?)',
                         (uid, n['text'], None, int(n.get('read', 0)),
                          (now - timedelta(hours=float(n.get('hours_ago', 1)))).strftime('%Y-%m-%d %H:%M:%S')))
    for s in data.get('activity', []):
        conn.execute('INSERT INTO activity(user_id,text,item_id,created_at) VALUES(?,?,?,?)',
                     (user_ids.get((s.get('user_email') or '').lower()), s['text'], None,
                      (now - timedelta(hours=float(s.get('hours_ago', 2)))).strftime('%Y-%m-%d %H:%M:%S')))


def init_db(force=False):
    fresh = not DB_PATH.exists()
    conn = db()
    conn.executescript(SCHEMA)
    cnt = conn.execute('SELECT COUNT(*) c FROM users').fetchone()['c']
    if force or (fresh and cnt == 0):
        if cnt:
            for t in ('users', 'sessions', 'projects', 'items', 'comments', 'notifications', 'kb', 'activity', 'catalog', 'client_prices', 'settings', 'stock_moves'):
                conn.execute('DELETE FROM ' + t)
        seed(conn)
    conn.commit()
    conn.close()


def role_conf(role):
    return CONFIG.get('roles', {}).get(role, {})


def can(user, perm):
    if not user:
        return False
    perms = role_conf(user['role']).get('can', [])
    return '*' in perms or perm in perms


def public_config():
    cfg = {k: v for k, v in CONFIG.items() if k != 'seed'}
    cfg['demo_accounts'] = [{'name': d['name'], 'email': d['email'], 'password': d['password'],
                             'role': d['role'], 'role_label': role_conf(d['role']).get('label', d['role']),
                             'title': d.get('title', '')} for d in CONFIG.get('demo_accounts', [])]
    return cfg


def notify(conn, user_id, text, item_id=None):
    if not user_id:
        return
    conn.execute('INSERT INTO notifications(user_id,text,item_id,read,created_at) VALUES(?,?,?,0,?)',
                 (user_id, text, item_id, now_str()))


def log_activity(conn, user_id, text, item_id=None):
    conn.execute('INSERT INTO activity(user_id,text,item_id,created_at) VALUES(?,?,?,?)',
                 (user_id, text, item_id, now_str()))


def row_user(r):
    return {'id': r['id'], 'name': r['name'], 'email': r['email'], 'role': r['role'],
            'title': r['title'], 'color': r['color']}


def row_item(r):
    try:
        meta = json.loads(r['meta'] or '{}')
    except Exception:
        meta = {}
    return {'id': r['id'], 'title': r['title'], 'description': r['description'], 'status': r['status'],
            'priority': r['priority'], 'assignee_id': r['assignee_id'], 'author_id': r['author_id'],
            'client_id': r['client_id'], 'project_id': r['project_id'], 'due_date': r['due_date'] or '',
            'tags': r['tags'] or '', 'amount': r['amount'] or 0, 'meta': meta,
            'created_at': r['created_at'], 'updated_at': r['updated_at']}


class Handler(BaseHTTPRequestHandler):
    server_version = 'FGI07Tracker/1.0'
    protocol_version = 'HTTP/1.1'

    def log_message(self, fmt, *args):
        sys.stderr.write('%s - %s\n' % (self.address_string(), fmt % args))

    # ---------- helpers ----------
    def _send(self, code, body=b'', ctype='application/json; charset=utf-8', headers=None):
        if isinstance(body, str):
            body = body.encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != 'HEAD':
            try:
                self.wfile.write(body)
            except Exception:
                pass

    def _json(self, code, obj, headers=None):
        self._send(code, json.dumps(obj, ensure_ascii=False), headers=headers)

    def _drain_body(self):
        """Читает тело запроса один раз, чтобы при раннем ответе 401/403/404
        тело не осталось в сокете и не ломало следующий запрос keep-alive соединения."""
        if getattr(self, '_raw_body', None) is not None:
            return
        try:
            n = int(self.headers.get('Content-Length') or 0)
        except Exception:
            n = 0
        if n < 0 or n > 10 * 1024 * 1024:
            n = 0
        self._raw_body = self.rfile.read(n) if n else b''

    def _read_body(self):
        self._drain_body()
        raw = self._raw_body or b''
        if not raw:
            return {}
        try:
            return json.loads(raw.decode('utf-8'))
        except Exception:
            return {}

    def _cookies(self):
        out = {}
        for part in (self.headers.get('Cookie') or '').split(';'):
            if '=' in part:
                k, v = part.split('=', 1)
                out[k.strip()] = v.strip()
        return out

    def _user(self):
        sid = self._cookies().get('sid')
        if not sid:
            return None
        conn = db()
        row = conn.execute('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.sid=?', (sid,)).fetchone()
        conn.close()
        return dict(row) if row else None

    def _require(self):
        u = self._user()
        if not u:
            self._json(401, {'error': 'Требуется вход'})
            return None
        return u

    def _item_or_404(self, conn, item_id):
        row = conn.execute('SELECT * FROM items WHERE id=?', (item_id,)).fetchone()
        if not row:
            self._json(404, {'error': 'Запись не найдена'})
            return None
        return row

    def _visible_items(self, conn, user):
        if can(user, 'view.all'):
            rows = conn.execute('SELECT * FROM items ORDER BY id DESC').fetchall()
        else:
            rows = conn.execute(
                'SELECT * FROM items WHERE client_id=? OR assignee_id=? OR author_id=? ORDER BY id DESC',
                (user['id'], user['id'], user['id'])).fetchall()
        return [row_item(r) for r in rows]

    # ---------- HTTP verbs ----------
    def do_GET(self):
        try:
            self._get()
        except Exception as e:
            sys.stderr.write('GET error: %r\n' % (e,))
            self._json(500, {'error': 'Внутренняя ошибка сервера'})

    def do_HEAD(self):
        self.do_GET()

    def do_POST(self):
        self._raw_body = None
        try:
            self._drain_body()
            self._post()
        except Exception as e:
            sys.stderr.write('POST error: %r\n' % (e,))
            self._json(500, {'error': 'Внутренняя ошибка сервера'})

    def do_PATCH(self):
        self._raw_body = None
        try:
            self._drain_body()
            self._patch()
        except Exception as e:
            sys.stderr.write('PATCH error: %r\n' % (e,))
            self._json(500, {'error': 'Внутренняя ошибка сервера'})

    def do_DELETE(self):
        self._raw_body = None
        try:
            self._drain_body()
            self._delete()
        except Exception as e:
            sys.stderr.write('DELETE error: %r\n' % (e,))
            self._json(500, {'error': 'Внутренняя ошибка сервера'})

    # ---------- GET ----------
    def _get(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)
        if path == '/api/health':
            return self._json(200, {'status': 'ok', 'app': APP_SLUG})
        if path == '/api/config':
            return self._json(200, public_config())
        if path == '/api/me':
            u = self._user()
            return self._json(200, {'user': row_user_dict(u) if u else None})
        if path == '/api/bootstrap':
            return self._bootstrap()
        if path == '/api/export.csv':
            return self._export_csv(qs)
        if path.startswith('/static/'):
            return self._static(path[len('/static/'):])
        if path == '/' or path == '/index.html':
            return self._static('index.html')
        if path == '/favicon.ico':
            return self._static('logo.svg')
        if path == '/favicon.svg':
            return self._static('logo.svg')
        return self._json(404, {'error': 'Не найдено'})

    def _static(self, name):
        name = os.path.normpath(name).replace('\\', '/')
        if name.startswith('..') or '/' in name and not name.endswith(('.svg', '.png', '.jpg', '.webp')):
            return self._json(404, {'error': 'Не найдено'})
        fp = (STATIC_DIR / name).resolve()
        if not str(fp).startswith(str(STATIC_DIR.resolve())) or not fp.exists():
            return self._json(404, {'error': 'Не найдено'})
        ctype = {'.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
                 '.js': 'application/javascript; charset=utf-8', '.svg': 'image/svg+xml',
                 '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json'}.get(fp.suffix, 'application/octet-stream')
        return self._send(200, fp.read_bytes(), ctype=ctype)

    def _bootstrap(self):
        user = self._require()
        if not user:
            return
        conn = db()
        users = [row_user(r) for r in conn.execute('SELECT * FROM users ORDER BY id').fetchall()]
        projects = [dict(r) for r in conn.execute('SELECT * FROM projects ORDER BY id').fetchall()]
        items = self._visible_items(conn, user)
        vis_ids = {it['id'] for it in items}
        comments = [dict(r) for r in conn.execute('SELECT * FROM comments ORDER BY id').fetchall() if r['item_id'] in vis_ids]
        notifications = [dict(r) for r in conn.execute('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 40', (user['id'],)).fetchall()]
        activity = [dict(r) for r in conn.execute('SELECT * FROM activity ORDER BY id DESC LIMIT 40').fetchall()]
        kb_rows = conn.execute('SELECT * FROM kb ORDER BY id').fetchall()
        kb = []
        for r in kb_rows:
            allowed = [x.strip() for x in (r['roles'] or '*').split(',')]
            if '*' in allowed or user['role'] in allowed or can(user, 'view.all'):
                kb.append(dict(r))
        catalog = []
        for r in conn.execute('SELECT * FROM catalog ORDER BY category, name').fetchall():
            d = dict(r)
            pr = conn.execute('SELECT price FROM client_prices WHERE user_id=? AND product_id=?', (user['id'], r['id'])).fetchone()
            d['price'] = pr['price'] if pr else r['base_price']
            catalog.append(d)
        prices = [dict(r) for r in conn.execute('SELECT * FROM client_prices').fetchall()]
        settings = {r['key']: r['value'] for r in conn.execute('SELECT * FROM settings').fetchall()}
        moves = []
        for r in conn.execute('SELECT * FROM stock_moves ORDER BY id DESC LIMIT 150').fetchall():
            d = dict(r)
            p = conn.execute('SELECT sku,name,unit FROM catalog WHERE id=?', (r['product_id'],)).fetchone()
            d['sku'] = p['sku'] if p else ''
            d['product_name'] = p['name'] if p else ''
            d['unit'] = p['unit'] if p else 'шт'
            moves.append(d)
        conn.close()
        return self._json(200, {
            'config': public_config(), 'user': row_user_dict(user), 'users': users, 'projects': projects,
            'items': items, 'comments': comments, 'notifications': notifications, 'activity': activity,
            'kb': kb, 'catalog': catalog, 'prices': prices, 'settings': settings, 'moves': moves,
        })

    def _export_csv(self, qs):
        user = self._require()
        if not user:
            return
        if not can(user, 'export') and not can(user, 'view.all'):
            return self._json(403, {'error': 'Недостаточно прав для экспорта'})
        feats = CONFIG['app'].get('features', {})
        if feats.get('warehouse') and not feats.get('list'):
            # Складской кейс: выгружаем не задачи, а остатки по ячейкам.
            conn = db()
            rows = conn.execute('SELECT * FROM catalog ORDER BY location, name').fetchall()
            conn.close()
            buf = io.StringIO()
            w = csv.writer(buf, delimiter=';')
            w.writerow(['sku', 'name', 'category', 'unit', 'location', 'stock', 'reserved', 'free', 'min_stock', 'price'])
            for r in rows:
                w.writerow([r['sku'], r['name'], r['category'], r['unit'], r['location'], r['stock'],
                            r['reserved'], int(r['stock']) - int(r['reserved'] or 0), r['min_stock'], r['base_price']])
            data = ('\ufeff' + buf.getvalue()).encode('utf-8')
            fname = APP_SLUG + '-stock.csv'
            return self._send(200, data, ctype='text/csv; charset=utf-8',
                              headers={'Content-Disposition': 'attachment; filename="%s"' % fname})
        conn = db()
        items = self._visible_items(conn, user)
        users = {r['id']: r['name'] for r in conn.execute('SELECT id,name FROM users').fetchall()}
        conn.close()
        buf = io.StringIO()
        w = csv.writer(buf, delimiter=';')
        w.writerow(['id', 'title', 'status', 'priority', 'assignee', 'due_date', 'amount', 'tags', 'description'])
        for it in items:
            w.writerow([it['id'], it['title'], it['status'], it['priority'], users.get(it['assignee_id'], ''),
                        it['due_date'], it['amount'], it['tags'], it['description'].replace('\n', ' ')])
        data = ('\ufeff' + buf.getvalue()).encode('utf-8')
        fname = APP_SLUG + '-export.csv'
        return self._send(200, data, ctype='text/csv; charset=utf-8',
                          headers={'Content-Disposition': 'attachment; filename="%s"' % fname})

    # ---------- POST ----------
    def _post(self):
        path = urllib.parse.urlparse(self.path).path
        if path == '/api/login':
            return self._login()
        if path == '/api/logout':
            return self._logout()
        user = self._require()
        if not user:
            return
        if path == '/api/items':
            return self._create_item(user)
        m = re.match(r'^/api/items/(\d+)/move$', path)
        if m:
            return self._move_item(user, int(m.group(1)))
        m = re.match(r'^/api/items/(\d+)/comments$', path)
        if m:
            return self._add_comment(user, int(m.group(1)))
        if path == '/api/notifications/read':
            return self._read_notifications(user)
        if path == '/api/users':
            return self._create_user(user)
        if path == '/api/prices':
            return self._set_price(user)
        if path == '/api/catalog':
            return self._create_product(user)
        if path == '/api/stock/move':
            return self._stock_move(user)
        if path == '/api/orders':
            return self._create_order(user)
        if path == '/api/import':
            return self._import_csv(user)
        return self._json(404, {'error': 'Не найдено'})

    def _login(self):
        data = self._read_body()
        email = (data.get('email') or '').strip().lower()
        password = data.get('password') or ''
        conn = db()
        row = conn.execute('SELECT * FROM users WHERE email=?', (email,)).fetchone()
        if not row or row['password'] != hash_pw(password):
            conn.close()
            return self._json(401, {'error': 'Неверный e-mail или пароль'})
        sid = secrets.token_hex(24)
        conn.execute('INSERT INTO sessions(sid,user_id,created_at) VALUES(?,?,?)', (sid, row['id'], now_str()))
        conn.commit()
        conn.close()
        cookie = 'sid=%s; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000' % sid
        return self._json(200, {'ok': True, 'user': row_user(row)}, headers={'Set-Cookie': cookie})

    def _logout(self):
        sid = self._cookies().get('sid')
        if sid:
            conn = db()
            conn.execute('DELETE FROM sessions WHERE sid=?', (sid,))
            conn.commit()
            conn.close()
        return self._json(200, {'ok': True}, headers={'Set-Cookie': 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'})

    def _create_item(self, user, forced_status=None, forced_meta=None, forced_client=None, forced_title=None, conn=None):
        if not can(user, 'item.create') and not forced_status:
            return self._json(403, {'error': 'Недостаточно прав для создания записи'})
        data = self._read_body()
        title = (forced_title or data.get('title') or '').strip()
        if not title:
            return self._json(400, {'error': 'Укажите название'})
        statuses = [s['id'] for s in CONFIG['app']['statuses']]
        status = forced_status or data.get('status') or statuses[0]
        if status not in statuses:
            return self._json(400, {'error': 'Неизвестный статус'})
        priorities = [p['id'] for p in CONFIG['app'].get('priorities', [])] or ['medium']
        priority = data.get('priority') or 'medium'
        if priority not in priorities:
            priority = priorities[0]
        meta = dict(data.get('meta') or {})
        if forced_meta:
            meta.update(forced_meta)
        own_conn = conn is None
        if own_conn:
            conn = db()
        cur = conn.execute(
            '''INSERT INTO items(title,description,status,priority,assignee_id,author_id,client_id,project_id,
               due_date,tags,amount,meta,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)''',
            (title, (data.get('description') or '').strip(), status, priority,
             data.get('assignee_id') or None, user['id'], forced_client or data.get('client_id') or None,
             data.get('project_id') or None, data.get('due_date') or '', (data.get('tags') or '').strip(),
             float(data.get('amount') or 0), json.dumps(meta, ensure_ascii=False), now_str(), now_str()))
        item_id = cur.lastrowid
        noun = CONFIG['app'].get('item_noun', 'Запись')
        log_activity(conn, user['id'], '%s: создана «%s»' % (noun, title), item_id)
        if data.get('assignee_id') and int(data['assignee_id']) != user['id']:
            notify(conn, int(data['assignee_id']), 'Вам назначена запись «%s»' % title, item_id)
        if forced_client and forced_client != user['id']:
            notify(conn, forced_client, 'Создан новый заказ «%s»' % title, item_id)
        conn.commit()
        row = conn.execute('SELECT * FROM items WHERE id=?', (item_id,)).fetchone()
        if own_conn:
            conn.close()
        return self._json(201, {'item': row_item(row)})

    def _can_touch(self, user, row):
        if can(user, 'item.edit.any'):
            return True
        return row['assignee_id'] == user['id']

    def _move_item(self, user, item_id):
        if not can(user, 'item.move'):
            return self._json(403, {'error': 'Недостаточно прав для перемещения'})
        data = self._read_body()
        status = data.get('status')
        statuses = [s['id'] for s in CONFIG['app']['statuses']]
        if status not in statuses:
            return self._json(400, {'error': 'Неизвестный статус'})
        conn = db()
        row = self._item_or_404(conn, item_id)
        if not row:
            conn.close()
            return
        if not can(user, 'item.edit.any') and row['assignee_id'] != user['id']:
            conn.close()
            return self._json(403, {'error': 'Можно перемещать только свои записи'})
        old = row['status']
        if old == status:
            conn.close()
            return self._json(200, {'ok': True, 'unchanged': True})
        conn.execute('UPDATE items SET status=?, updated_at=? WHERE id=?', (status, now_str(), item_id))
        # Отмена заказа возвращает позиции на склад, возврат в работу — снова списывает остаток.
        cancel_ids = set(CONFIG['app'].get('cancel_statuses') or [])
        meta = {}
        try:
            meta = json.loads(row['meta'] or '{}')
        except Exception:
            meta = {}
        lines = meta.get('lines') if isinstance(meta, dict) else None
        if lines and (status in cancel_ids) != (old in cancel_ids):
            if status in cancel_ids:
                for ln in lines:
                    conn.execute('UPDATE catalog SET stock = stock + ? WHERE id=?', (int(ln['qty']), int(ln['product_id'])))
                log_activity(conn, user['id'], 'Остатки по «%s» возвращены на склад' % row['title'], item_id)
            else:
                for ln in lines:
                    p = conn.execute('SELECT stock, name FROM catalog WHERE id=?', (int(ln['product_id']),)).fetchone()
                    if p and p['stock'] < int(ln['qty']):
                        conn.execute('UPDATE items SET status=?, updated_at=? WHERE id=?', (old, now_str(), item_id))
                        conn.rollback()
                        conn.close()
                        return self._json(400, {'error': 'Недостаточно остатка для возврата заказа в работу: %s' % (p['name'],)})
                for ln in lines:
                    conn.execute('UPDATE catalog SET stock = stock - ? WHERE id=?', (int(ln['qty']), int(ln['product_id'])))
        label = next((s['label'] for s in CONFIG['app']['statuses'] if s['id'] == status), status)
        log_activity(conn, user['id'], '«%s» → %s' % (row['title'], label), item_id)
        targets = {row['author_id'], row['assignee_id'], row['client_id']} - {None, user['id']}
        for t in targets:
            notify(conn, t, 'Статус «%s» изменён: %s' % (row['title'], label), item_id)
        conn.commit()
        new_row = conn.execute('SELECT * FROM items WHERE id=?', (item_id,)).fetchone()
        conn.close()
        return self._json(200, {'item': row_item(new_row)})

    def _add_comment(self, user, item_id):
        if not can(user, 'comment'):
            return self._json(403, {'error': 'Недостаточно прав для комментариев'})
        data = self._read_body()
        text = (data.get('text') or '').strip()
        if not text:
            return self._json(400, {'error': 'Комментарий пуст'})
        conn = db()
        row = self._item_or_404(conn, item_id)
        if not row:
            conn.close()
            return
        if not can(user, 'view.all') and user['id'] not in (row['client_id'], row['assignee_id'], row['author_id']):
            conn.close()
            return self._json(403, {'error': 'Нет доступа к записи'})
        cur = conn.execute('INSERT INTO comments(item_id,user_id,text,created_at) VALUES(?,?,?,?)',
                           (item_id, user['id'], text, now_str()))
        log_activity(conn, user['id'], 'Комментарий к «%s»' % row['title'], item_id)
        targets = {row['author_id'], row['assignee_id'], row['client_id']} - {None, user['id']}
        for t in targets:
            notify(conn, t, 'Новый комментарий к «%s»' % row['title'], item_id)
        conn.commit()
        c = conn.execute('SELECT * FROM comments WHERE id=?', (cur.lastrowid,)).fetchone()
        conn.close()
        return self._json(201, {'comment': dict(c)})

    def _read_notifications(self, user):
        conn = db()
        conn.execute('UPDATE notifications SET read=1 WHERE user_id=?', (user['id'],))
        conn.commit()
        conn.close()
        return self._json(200, {'ok': True})

    def _create_user(self, user):
        if not can(user, 'user.manage'):
            return self._json(403, {'error': 'Недостаточно прав'})
        data = self._read_body()
        name = (data.get('name') or '').strip()
        email = (data.get('email') or '').strip().lower()
        password = data.get('password') or 'demo1234'
        role = data.get('role')
        if not name or not email or role not in CONFIG['roles']:
            return self._json(400, {'error': 'Заполните имя, e-mail и роль'})
        conn = db()
        if conn.execute('SELECT id FROM users WHERE email=?', (email,)).fetchone():
            conn.close()
            return self._json(400, {'error': 'Пользователь с таким e-mail уже есть'})
        colors = ['#6366F1', '#EC4899', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EF4444']
        cur = conn.execute('INSERT INTO users(name,email,password,role,title,color,created_at) VALUES(?,?,?,?,?,?,?)',
                           (name, email, hash_pw(password), role, (data.get('title') or '').strip(),
                            colors[conn.execute('SELECT COUNT(*) c FROM users').fetchone()['c'] % len(colors)], now_str()))
        conn.commit()
        row = conn.execute('SELECT * FROM users WHERE id=?', (cur.lastrowid,)).fetchone()
        conn.close()
        return self._json(201, {'user': row_user(row)})

    def _set_price(self, user):
        if not can(user, 'price.manage'):
            return self._json(403, {'error': 'Недостаточно прав'})
        data = self._read_body()
        try:
            uid = int(data.get('user_id'))
            pid = int(data.get('product_id'))
            price = float(data.get('price'))
        except Exception:
            return self._json(400, {'error': 'Некорректные данные цены'})
        if price < 0:
            return self._json(400, {'error': 'Цена не может быть отрицательной'})
        conn = db()
        conn.execute('INSERT OR REPLACE INTO client_prices(user_id,product_id,price) VALUES(?,?,?)', (uid, pid, price))
        conn.commit()
        conn.close()
        return self._json(200, {'ok': True})

    def _create_product(self, user):
        if not can(user, 'catalog.manage'):
            return self._json(403, {'error': 'Недостаточно прав для работы с каталогом'})
        data = self._read_body()
        sku = (data.get('sku') or '').strip()
        name = (data.get('name') or '').strip()
        if not sku or not name:
            return self._json(400, {'error': 'Укажите артикул и название товара'})
        try:
            stock = int(data.get('stock') or 0)
            price = float(data.get('base_price') or 0)
            min_stock = int(data.get('min_stock') or 0)
        except Exception:
            return self._json(400, {'error': 'Некорректные числовые данные'})
        if stock < 0 or price < 0:
            return self._json(400, {'error': 'Остаток и цена не могут быть отрицательными'})
        conn = db()
        if conn.execute('SELECT id FROM catalog WHERE sku=?', (sku,)).fetchone():
            conn.close()
            return self._json(400, {'error': 'Товар с таким артикулом уже есть'})
        cur = conn.execute(
            'INSERT INTO catalog(sku,name,category,unit,stock,base_price,description,location,reserved,min_stock) VALUES(?,?,?,?,?,?,?,?,?,?)',
            (sku, name, (data.get('category') or '').strip(), (data.get('unit') or 'шт').strip(), stock, price,
             (data.get('description') or '').strip(), (data.get('location') or '').strip(), 0, min_stock))
        log_activity(conn, user['id'], 'Добавлен товар «%s» (%s)' % (name, sku))
        conn.commit()
        row = conn.execute('SELECT * FROM catalog WHERE id=?', (cur.lastrowid,)).fetchone()
        conn.close()
        return self._json(201, {'product': dict(row)})

    def _update_product(self, user, pid):
        if not can(user, 'catalog.manage'):
            return self._json(403, {'error': 'Недостаточно прав для работы с каталогом'})
        data = self._read_body()
        conn = db()
        row = conn.execute('SELECT * FROM catalog WHERE id=?', (pid,)).fetchone()
        if not row:
            conn.close()
            return self._json(404, {'error': 'Товар не найден'})
        sets, vals = [], []
        for f in ('name', 'category', 'unit', 'description', 'location'):
            if f in data:
                v = (data.get(f) or '').strip()
                if f == 'name' and not v:
                    conn.close()
                    return self._json(400, {'error': 'Название не может быть пустым'})
                sets.append(f + '=?'); vals.append(v)
        for f in ('base_price', 'stock', 'reserved', 'min_stock'):
            if f in data:
                try:
                    v = float(data[f]) if f == 'base_price' else int(data[f])
                except Exception:
                    conn.close()
                    return self._json(400, {'error': 'Некорректные числовые данные'})
                if v < 0:
                    conn.close()
                    return self._json(400, {'error': 'Значение не может быть отрицательным'})
                sets.append(f + '=?'); vals.append(v)
        if sets:
            vals.append(pid)
            conn.execute('UPDATE catalog SET ' + ', '.join(sets) + ' WHERE id=?', vals)
            log_activity(conn, user['id'], 'Изменён товар «%s»' % row['name'])
            conn.commit()
        new_row = conn.execute('SELECT * FROM catalog WHERE id=?', (pid,)).fetchone()
        conn.close()
        return self._json(200, {'product': dict(new_row)})

    def _stock_move(self, user):
        if not can(user, 'stock.move'):
            return self._json(403, {'error': 'Недостаточно прав для складских операций'})
        data = self._read_body()
        try:
            pid = int(data.get('product_id'))
            qty = int(data.get('qty') or 0)
        except Exception:
            return self._json(400, {'error': 'Некорректные данные операции'})
        kind = data.get('kind') or 'move'
        if kind not in ('move', 'reserve', 'release', 'receive', 'writeoff'):
            return self._json(400, {'error': 'Неизвестный тип операции'})
        if kind == 'writeoff' and not can(user, 'catalog.manage'):
            return self._json(403, {'error': 'Недостаточно прав для складских операций'})
        if qty <= 0:
            return self._json(400, {'error': 'Количество должно быть больше нуля'})
        conn = db()
        row = conn.execute('SELECT * FROM catalog WHERE id=?', (pid,)).fetchone()
        if not row:
            conn.close()
            return self._json(404, {'error': 'Товар не найден'})
        stock, reserved = row['stock'], row['reserved']
        to_loc = (data.get('to_loc') or '').strip()
        note = (data.get('note') or '').strip()
        from_loc = row['location'] or ''
        if kind == 'move':
            # Товар хранится в одной ячейке: перемещение переносит весь остаток SKU.
            if stock <= 0:
                conn.close()
                return self._json(400, {'error': 'Нет остатка для перемещения'})
            if not to_loc:
                conn.close()
                return self._json(400, {'error': 'Укажите новую ячейку'})
            if to_loc == from_loc:
                conn.close()
                return self._json(400, {'error': 'Товар уже в этой ячейке'})
            qty = int(stock)
            conn.execute('UPDATE catalog SET location=? WHERE id=?', (to_loc, pid))
            from_loc_log = from_loc
            to_loc_log = to_loc
        elif kind == 'reserve':
            if qty > stock - reserved:
                conn.close()
                return self._json(400, {'error': 'Нельзя забронировать больше свободного остатка (%d)' % (stock - reserved)})
            conn.execute('UPDATE catalog SET reserved=reserved+? WHERE id=?', (qty, pid))
            from_loc_log, to_loc_log = from_loc, 'Бронь'
        elif kind == 'release':
            if qty > reserved:
                conn.close()
                return self._json(400, {'error': 'В брони только %d шт.' % reserved})
            conn.execute('UPDATE catalog SET reserved=reserved-? WHERE id=?', (qty, pid))
            from_loc_log, to_loc_log = 'Бронь', from_loc
        elif kind == 'receive':
            conn.execute('UPDATE catalog SET stock=stock+? WHERE id=?', (qty, pid))
            from_loc_log, to_loc_log = 'Поступление', from_loc
        else:
            if qty > stock - reserved:
                conn.close()
                return self._json(400, {'error': 'Нельзя списать больше свободного остатка (%d)' % (stock - reserved)})
            conn.execute('UPDATE catalog SET stock=stock-? WHERE id=?', (qty, pid))
            from_loc_log, to_loc_log = from_loc, 'Списание'
        cur = conn.execute('INSERT INTO stock_moves(product_id,kind,qty,from_loc,to_loc,user_id,note,created_at) VALUES(?,?,?,?,?,?,?,?)',
                           (pid, kind, qty, from_loc_log, to_loc_log, user['id'], note, now_str()))
        labels = {'move': 'перемещён', 'reserve': 'забронирован', 'release': 'бронь снята',
                  'receive': 'принят на склад', 'writeoff': 'списан'}
        log_activity(conn, user['id'], 'Товар «%s» %s: %d %s' % (row['name'], labels[kind], qty, row['unit']), None)
        if kind in ('writeoff', 'release') or qty >= 10:
            for adm in conn.execute("SELECT id FROM users WHERE role IN ('admin', 'warehouse_admin')").fetchall():
                if adm['id'] != user['id']:
                    notify(conn, adm['id'], 'Склад: «%s» — %s, %d %s' % (row['name'], labels[kind], qty, row['unit']))
        conn.commit()
        new_row = conn.execute('SELECT * FROM catalog WHERE id=?', (pid,)).fetchone()
        mv = conn.execute('SELECT * FROM stock_moves WHERE id=?', (cur.lastrowid,)).fetchone()
        conn.close()
        return self._json(201, {'product': dict(new_row), 'move': dict(mv)})

    def _create_order(self, user):
        role = role_conf(user['role'])
        if not role.get('can_order'):
            return self._json(403, {'error': 'Оформление заказов недоступно для вашей роли'})
        data = self._read_body()
        lines = data.get('items') or []
        if not isinstance(lines, list) or not lines:
            return self._json(400, {'error': 'Корзина пуста'})
        conn = db()
        order_lines = []
        total = 0.0
        for line in lines:
            try:
                pid = int(line.get('product_id'))
                qty = int(line.get('qty') or 0)
            except Exception:
                conn.close()
                return self._json(400, {'error': 'Некорректная позиция заказа'})
            if qty <= 0:
                continue
            p = conn.execute('SELECT * FROM catalog WHERE id=?', (pid,)).fetchone()
            if not p:
                conn.close()
                return self._json(400, {'error': 'Товар не найден'})
            if p['stock'] < qty:
                conn.close()
                return self._json(400, {'error': 'Недостаточно остатка: %s (доступно %d)' % (p['name'], p['stock'])})
            pr = conn.execute('SELECT price FROM client_prices WHERE user_id=? AND product_id=?', (user['id'], pid)).fetchone()
            price = pr['price'] if pr else p['base_price']
            total += price * qty
            order_lines.append({'product_id': pid, 'sku': p['sku'], 'name': p['name'], 'unit': p['unit'],
                                'qty': qty, 'price': price, 'sum': round(price * qty, 2)})
        if not order_lines:
            conn.close()
            return self._json(400, {'error': 'Корзина пуста'})
        for ln in order_lines:
            conn.execute('UPDATE catalog SET stock = stock - ? WHERE id=?', (ln['qty'], ln['product_id']))
        next_id = (conn.execute('SELECT COALESCE(MAX(id),0)+1 n FROM items').fetchone()['n']) + 1000
        title = 'Заказ №%d' % next_id
        manager = conn.execute("SELECT id FROM users WHERE role IN ('manager','admin') ORDER BY CASE role WHEN 'manager' THEN 0 ELSE 1 END, id LIMIT 1").fetchone()
        cur = conn.execute(
            '''INSERT INTO items(title,description,status,priority,assignee_id,author_id,client_id,project_id,
               due_date,tags,amount,meta,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)''',
            (title, (data.get('comment') or '').strip(), CONFIG['app']['statuses'][0]['id'], 'medium',
             manager['id'] if manager else None, user['id'], user['id'], None, '',
             'portal', round(total, 2), json.dumps({'lines': order_lines, 'total': round(total, 2)}, ensure_ascii=False),
             now_str(), now_str()))
        item_id = cur.lastrowid
        log_activity(conn, user['id'], 'Оформлен %s на сумму %.2f ₽' % (title, total), item_id)
        if manager and manager['id'] != user['id']:
            notify(conn, manager['id'], 'Новый %s от %s на %.2f ₽' % (title, user['name'], total), item_id)
        conn.commit()
        row = conn.execute('SELECT * FROM items WHERE id=?', (item_id,)).fetchone()
        conn.close()
        return self._json(201, {'item': row_item(row)})

    def _import_csv(self, user):
        if not can(user, 'item.create'):
            return self._json(403, {'error': 'Недостаточно прав для импорта'})
        data = self._read_body()
        text = (data.get('csv') or '').replace('\ufeff', '')
        if not text.strip():
            return self._json(400, {'error': 'Пустой CSV'})
        statuses = [s['id'] for s in CONFIG['app']['statuses']]
        priorities = [p['id'] for p in CONFIG['app'].get('priorities', [])] or ['medium']
        conn = db()
        imported = 0
        reader = csv.reader(io.StringIO(text), delimiter=';')
        rows = list(reader)
        start = 1 if rows and rows[0] and rows[0][0].strip().lower() in ('title', 'название', 'id') else 0
        for r in rows[start:]:
            if not r or not r[0].strip():
                continue
            title = r[0].strip()
            status = r[1].strip() if len(r) > 1 and r[1].strip() in statuses else statuses[0]
            priority = r[2].strip() if len(r) > 2 and r[2].strip() in priorities else 'medium'
            due = r[3].strip() if len(r) > 3 else ''
            assignee = None
            if len(r) > 4 and r[4].strip():
                a = conn.execute('SELECT id FROM users WHERE name=? OR email=?', (r[4].strip(), r[4].strip().lower())).fetchone()
                assignee = a['id'] if a else None
            conn.execute('INSERT INTO items(title,description,status,priority,assignee_id,author_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',
                         (title, '', status, priority, assignee, user['id'], now_str(), now_str()))
            imported += 1
        log_activity(conn, user['id'], 'Импортировано записей из CSV: %d' % imported)
        conn.commit()
        conn.close()
        return self._json(200, {'imported': imported})

    # ---------- PATCH ----------
    def _patch(self):
        path = urllib.parse.urlparse(self.path).path
        user = self._require()
        if not user:
            return
        m = re.match(r'^/api/items/(\d+)$', path)
        if m:
            return self._update_item(user, int(m.group(1)))
        m = re.match(r'^/api/users/(\d+)$', path)
        if m:
            return self._update_user(user, int(m.group(1)))
        m = re.match(r'^/api/catalog/(\d+)$', path)
        if m:
            return self._update_product(user, int(m.group(1)))
        return self._json(404, {'error': 'Не найдено'})

    def _update_item(self, user, item_id):
        if not can(user, 'item.edit'):
            return self._json(403, {'error': 'Недостаточно прав для редактирования'})
        data = self._read_body()
        conn = db()
        row = self._item_or_404(conn, item_id)
        if not row:
            conn.close()
            return
        if not self._can_touch(user, row):
            conn.close()
            return self._json(403, {'error': 'Можно редактировать только назначенные вам записи'})
        allowed = ['title', 'description', 'priority', 'assignee_id', 'project_id', 'due_date', 'tags', 'amount']
        sets = []
        vals = []
        for f in allowed:
            if f in data:
                v = data[f]
                if f == 'title':
                    v = (v or '').strip()
                    if not v:
                        conn.close()
                        return self._json(400, {'error': 'Название не может быть пустым'})
                if f == 'amount':
                    try:
                        v = float(v or 0)
                    except Exception:
                        v = 0
                if f in ('assignee_id', 'project_id'):
                    v = int(v) if v not in (None, '', 0, '0') else None
                sets.append(f + '=?')
                vals.append(v)
        if 'meta' in data and isinstance(data['meta'], dict):
            merged = json.loads(row['meta'] or '{}')
            merged.update(data['meta'])
            sets.append('meta=?')
            vals.append(json.dumps(merged, ensure_ascii=False))
        status_changed = False
        if 'status' in data and data['status'] != row['status']:
            if not can(user, 'item.move'):
                conn.close()
                return self._json(403, {'error': 'Недостаточно прав для смены статуса'})
            statuses = [s['id'] for s in CONFIG['app']['statuses']]
            if data['status'] not in statuses:
                conn.close()
                return self._json(400, {'error': 'Неизвестный статус'})
            sets.append('status=?')
            vals.append(data['status'])
            status_changed = True
        if 'priority' in data:
            priorities = [p['id'] for p in CONFIG['app'].get('priorities', [])]
            if priorities and data['priority'] not in priorities:
                sets.pop()
                vals.pop()
        if not sets:
            conn.close()
            return self._json(200, {'item': row_item(row)})
        sets.append('updated_at=?')
        vals.append(now_str())
        vals.append(item_id)
        conn.execute('UPDATE items SET ' + ', '.join(sets) + ' WHERE id=?', vals)
        if data.get('assignee_id') and str(data.get('assignee_id')) != str(row['assignee_id']) and int(data['assignee_id']) != user['id']:
            notify(conn, int(data['assignee_id']), 'Вам назначена запись «%s»' % (data.get('title') or row['title']), item_id)
        if status_changed:
            label = next((s['label'] for s in CONFIG['app']['statuses'] if s['id'] == data['status']), data['status'])
            log_activity(conn, user['id'], '«%s» → %s' % (row['title'], label), item_id)
            targets = {row['author_id'], row['assignee_id'], row['client_id']} - {None, user['id']}
            for t in targets:
                notify(conn, t, 'Статус «%s» изменён: %s' % (row['title'], label), item_id)
        conn.commit()
        new_row = conn.execute('SELECT * FROM items WHERE id=?', (item_id,)).fetchone()
        conn.close()
        return self._json(200, {'item': row_item(new_row)})

    def _update_user(self, user, uid):
        if not can(user, 'user.manage'):
            return self._json(403, {'error': 'Недостаточно прав'})
        data = self._read_body()
        conn = db()
        row = conn.execute('SELECT * FROM users WHERE id=?', (uid,)).fetchone()
        if not row:
            conn.close()
            return self._json(404, {'error': 'Пользователь не найден'})
        sets, vals = [], []
        if 'name' in data and (data['name'] or '').strip():
            sets.append('name=?'); vals.append(data['name'].strip())
        if 'title' in data:
            sets.append('title=?'); vals.append((data['title'] or '').strip())
        if 'role' in data and data['role'] in CONFIG['roles']:
            sets.append('role=?'); vals.append(data['role'])
        if 'password' in data and data['password']:
            sets.append('password=?'); vals.append(hash_pw(data['password']))
        if sets:
            vals.append(uid)
            conn.execute('UPDATE users SET ' + ', '.join(sets) + ' WHERE id=?', vals)
            conn.commit()
        new_row = conn.execute('SELECT * FROM users WHERE id=?', (uid,)).fetchone()
        conn.close()
        return self._json(200, {'user': row_user(new_row)})

    # ---------- DELETE ----------
    def _delete(self):
        path = urllib.parse.urlparse(self.path).path
        user = self._require()
        if not user:
            return
        m = re.match(r'^/api/items/(\d+)$', path)
        if m:
            if not can(user, 'item.delete'):
                return self._json(403, {'error': 'Недостаточно прав для удаления'})
            item_id = int(m.group(1))
            conn = db()
            row = self._item_or_404(conn, item_id)
            if not row:
                conn.close()
                return
            conn.execute('DELETE FROM comments WHERE item_id=?', (item_id,))
            conn.execute('DELETE FROM notifications WHERE item_id=?', (item_id,))
            conn.execute('DELETE FROM items WHERE id=?', (item_id,))
            log_activity(conn, user['id'], 'Удалена запись «%s»' % row['title'], None)
            conn.commit()
            conn.close()
            return self._json(200, {'ok': True})
        return self._json(404, {'error': 'Не найдено'})


def row_user_dict(r):
    return {'id': r['id'], 'name': r['name'], 'email': r['email'], 'role': r['role'],
            'title': r['title'], 'color': r['color']}


def main():
    init_db(force=os.environ.get('RESET_DB') == '1')
    port = int(os.environ.get('PORT', '8000'))
    host = os.environ.get('HOST', '0.0.0.0')
    srv = ThreadingHTTPServer((host, port), Handler)
    print('FGI07 tracker [%s] on http://%s:%d' % (APP_SLUG, host, port), flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
