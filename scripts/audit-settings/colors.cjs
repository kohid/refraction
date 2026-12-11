// node colors.cjs A|B site|editor
const { chromium } = require('playwright'); const fs = require('fs');
const [,, which, mode] = process.argv; const B = process.env.BASE || 'http://127.0.0.1:8791';
const pages = Object.fromEntries(fs.readFileSync('pages.txt', 'utf8').trim().split(/\s+/).map(s => s.split('=')));
const d = JSON.parse(fs.readFileSync('controls.json')); const plan = JSON.parse(fs.readFileSync('plan.json'));
const rules = [];
for (const p of plan) {
  const w = d.widgets.find(x => x.id === p.id);
  for (const c of w.controls) if (c.name === p.name) rules.push({ ...p, sel: c.sel, val: c.val, expect: which === 'A' ? p.color : '#7a1fd3' });
}
const STRIP = /::?(focus-visible|focus-within|focus|active|visited|placeholder|before|after|marker|-webkit-[a-z-]+|-moz-[a-z-]+)(?![a-z-])/g.source;
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1440, height: 900 } }); let f = pg;
  if (mode === 'editor') {
    await pg.goto(`${B}/wp-login.php`); await pg.fill('#user_login', 'admin'); await pg.fill('#user_pass', 'admin');
    await Promise.all([pg.waitForURL(/wp-admin/), pg.click('#wp-submit')]);
    await pg.goto(`${B}/wp-admin/post.php?post=${pages[which]}&action=refraction`, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await pg.waitForFunction(() => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 180000 });
    await pg.waitForTimeout(25000); f = pg.frame({ name: 'refraction-preview-iframe' });
  } else { await pg.goto(`${B}/?page_id=${pages[which]}`, { waitUntil: 'networkidle', timeout: 180000 }); await pg.waitForTimeout(3000); }
  await f.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation-duration:0s!important}' });
  const prep = await f.evaluate(({ rules, strip }) => {
    const re = new RegExp(strip, 'g');
    return rules.map((r, i) => {
      let raw = r.sel.replace(/^\([a-z_+-]+\)/, '').replace(/\{\{WRAPPER\}\}/g, `.refraction-element-${r.id}`).replace(/\{\{ID\}\}/g, r.id);
      const parts = []; let depth = 0, cur = '';
      for (const ch of raw) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth) { parts.push(cur.trim()); cur = ''; } else cur += ch; }
      parts.push(cur.trim());
      const pseudo = (raw.match(/::(before|after|placeholder|marker)/) || [])[1] || null;
      const hover = parts.some(p => /:hover/.test(p)); const hsel = (parts.find(p => /:hover/.test(p)) || '').replace(/:hover.*$/, '').replace(re, '');
      const props = [...r.val.matchAll(/(--[\w-]+|[a-z][a-z-]*)\s*:\s*[^;]*\{\{VALUE\}\}/g)].map(m => m[1]);
      const sels = parts.map(p => p.replace(re, '').replace(/:not\(\)/g, '').replace(/:hover/g, ''));
      let n = 0; for (const s of sels) { try { n += document.querySelectorAll(s).length; } catch (e) {} }
      return { i, sels, hover, hsel, props, n, pseudo };
    });
  }, { rules, strip: STRIP });
  const norm = async (i) => f.evaluate(({ r, p }) => {
    const hex = r.expect.toLowerCase(); const rgb = `rgb(${parseInt(hex.slice(1,3),16)}, ${parseInt(hex.slice(3,5),16)}, ${parseInt(hex.slice(5,7),16)})`;
    const seen = [];
    for (const s of p.sels) { let els = []; try { els = [...document.querySelectorAll(s)]; } catch (e) {}
      for (const el of els.slice(0, 6)) { const cs = getComputedStyle(el, p.pseudo ? '::' + p.pseudo : null);
        for (const prop of p.props) { const v = (cs.getPropertyValue(prop) || '').trim().toLowerCase(); seen.push(prop + '=' + v.slice(0, 60));
          if (v.includes(rgb) || v.includes(hex) || v.includes('audit01')) return { ok: true }; } } }
    return { ok: false, seen: [...new Set(seen)].slice(0, 4) };
  }, { r: rules[i], p: prep[i] });
  const out = [];
  for (const p of prep) {
    const r = rules[p.i];
    if (!p.n || !p.props.length) { out.push({ ...r, status: p.n ? 'no-prop' : 'no-target', hover: p.hover }); continue; }
    let res = { ok: false };
    if (p.hover && p.hsel) {
      const cnt = await f.locator(p.hsel).count().catch(() => 0);
      for (let k = 0; k < Math.min(cnt, 4) && !res.ok; k++) {
        try { await f.locator(p.hsel).nth(k).hover({ force: true, timeout: 2000 }); } catch (e) {}
        res = await norm(p.i);
      }
    } else res = await norm(p.i);
    out.push({ ...r, status: res.ok ? 'ok' : 'FAIL', hover: p.hover, seen: res.seen });
    if (p.hover) await pg.mouse.move(0, 0);
  }
  fs.writeFileSync(`colors-${which}-${mode}.json`, JSON.stringify(out));
  const c = s => out.filter(o => o.status === s).length;
  console.log(which, mode, 'rules', out.length, 'ok', c('ok'), 'FAIL', c('FAIL'), 'no-target', c('no-target'), 'no-prop', c('no-prop'));
  await b.close();
})();
