const headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const json = (data, status = 200) => Response.json(data, { status, headers });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/' && request.method === 'GET') {
      return new Response(page, { headers: { ...headers, 'content-type': 'text/html; charset=utf-8' } });
    }
    if (url.pathname !== '/api/tracker') return json({ error: '页面不存在' }, 404);
    try {
      if (request.method === 'GET') {
        const row = await env.DB.prepare('SELECT revision, data FROM tracker WHERE id = 1').first();
        return json(row ? { revision: row.revision, data: JSON.parse(row.data) } : { revision: 0, data: {} });
      }
      if (request.method !== 'PUT') return json({ error: '请求方法不受支持' }, 405);
      const origin = request.headers.get('origin');
      const host = request.headers.get('host') || url.host;
      const match = origin && (new URL(origin).host === host || origin === url.origin);
      if (!match || !request.headers.get('content-type')?.startsWith('application/json')) {
        return json({ error: '请求来源无效' }, 403);
      }
      const raw = await request.text();
      if (raw.length > 250000) return json({ error: '记录太长，请缩短备注。' }, 413);
      let update;
      try { update = JSON.parse(raw); } catch { return json({ error: '记录格式无效' }, 400); }
      if (!Number.isSafeInteger(update?.revision) || update.revision < 0 || !update.data || Array.isArray(update.data) || typeof update.data !== 'object') {
        return json({ error: '记录格式无效' }, 400);
      }
      const payload = JSON.stringify(update.data);
      const result = await env.DB.prepare('INSERT INTO tracker (id, revision, data) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET revision = excluded.revision, data = excluded.data WHERE tracker.revision = ?')
        .bind(update.revision + 1, payload, update.revision).run();
      if (!result.meta.changes) return json({ error: '记录已在其他窗口修改。请刷新后再保存。' }, 409);
      return json({ revision: update.revision + 1 });
    } catch (error) {
      console.error(error);
      return json({ error: '站点暂时无法读取或保存记录。' }, 503);
    }
  }
};
