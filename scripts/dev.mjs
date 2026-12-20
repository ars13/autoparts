// Локальный сервер для проверки: статика + API с SQLite вместо D1.
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
import { DatabaseSync } from "node:sqlite";
const mod = await import(path.resolve("functions/api/[[path]].js"));
const sql = new DatabaseSync(process.env.DBFILE || ":memory:");
const conv = v => v === undefined ? null : v;
class Stmt { constructor(q, a = []) { this.q = q; this.a = a; } bind(...a) { if (a.some(v => v === undefined)) throw new Error("D1_TYPE_ERROR: Type 'undefined' not supported (dev shim)"); return new Stmt(this.q, a.map(conv)); }
  async all() { return { results: sql.prepare(this.q).all(...this.a) }; }
  async first() { return sql.prepare(this.q).get(...this.a) ?? null; }
  async run() { sql.prepare(this.q).run(...this.a); return { success: true }; } }
const DB = { prepare: q => new Stmt(q), batch: async ss => Promise.all(ss.map(s => /^\s*(select|with)/i.test(s.q) ? s.all() : s.run())) };
const kv = new Map();
const IMG = { put: async (k, v, o) => kv.set(k, { v: new Uint8Array(v instanceof ArrayBuffer ? v : v.buffer ? v : v), m: o?.metadata }), getWithMetadata: async k => { const e = kv.get(k); return e ? { value: new Blob([e.v]).stream(), metadata: e.m } : { value: null } } };
const env = { DB: process.env.NODB ? undefined : DB, ADMIN_PASSWORD: "test123", ...(process.env.KV ? { IMG } : {}) };
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname.startsWith("/api/")) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const request = new Request("http://x" + req.url, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : body });
    const r = await mod.onRequest({ request, env, params: { path: url.pathname.slice(5).split("/").filter(Boolean) }, waitUntil: p => p });
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return;
  }
  let f = path.join("public", decodeURIComponent(url.pathname));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!fs.existsSync(f)) f = "public/index.html";
  res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
}).listen(process.env.PORT || 8788, () => console.log("http://localhost:" + (process.env.PORT || 8788)));
