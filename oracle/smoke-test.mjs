// Run with Node 22 on an authorized Oracle host against a candidate container.
// Read-only checks: this script never installs, restarts, or modifies a service.
const base = new URL(process.argv[2] || 'http://127.0.0.1:18080');
if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) throw new Error('Invalid base URL');
const results = [];
async function check(name, route, verify) {
  try {
    const r = await fetch(new URL(route, base), { signal: AbortSignal.timeout(15000), redirect: 'error' });
    const body = Buffer.from(await r.arrayBuffer());
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !verify(body, type)) throw new Error('Unexpected response: ' + r.status + ' ' + type);
    results.push({ name, ok: true, status: r.status });
    return body;
  } catch (e) {
    results.push({ name, ok: false, error: e.message });
    return null;
  }
}
await check('Health', '/health', b => b.toString().trim() === 'ok');
const home = await check('Home', '/', (b,t) => t.includes('text/html') && /<html[\s>]/i.test(b.toString()));
for (const route of ['/studio','/library','/docs','/about']) {
  await check(route, route, (b,t) => t.includes('text/html') && /<html[\s>]/i.test(b.toString()));
}
if (home) {
  const assets = [...home.toString().matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m=>m[1]);
  if (!assets.length) results.push({ name:'Frontend assets',ok:false,error:'No bundled assets found' });
  for (const asset of new Set(assets)) await check(asset,asset,(b,t)=>b.length>0&&!t.includes('text/html'));
}
const q = '/create?q=Jesse%20Dev&format=';
await check('SVG',q+'svg',(b,t)=>t.includes('image/svg+xml')&&b.toString().startsWith('<svg '));
await check('PNG',q+'png',(b,t)=>t.includes('image/png')&&b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')));
await check('JPG',q+'jpg',(b,t)=>t.includes('image/jpeg')&&b.subarray(0,2).equals(Buffer.from('ffd8','hex')));
const ok=results.every(r=>r.ok);
console.log(JSON.stringify({base:base.origin,ok,results},null,2));
process.exitCode=ok?0:1;
