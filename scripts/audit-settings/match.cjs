// Usage: node match.cjs site|editor  -> results-<mode>.json
const { chromium } = require('playwright');
const fs = require('fs');
const B = process.env.BASE || 'http://127.0.0.1:8791', mode = process.argv[2];
const d = JSON.parse(fs.readFileSync('controls.json'));
const STRIP = /::?(hover|focus-visible|focus-within|focus|active|visited|checked|disabled|placeholder-shown|placeholder|before|after|marker|selection|invalid|valid|target|first-line|first-letter|file-selector-button|-webkit-[a-z-]+|-moz-[a-z-]+|backdrop)(?![a-z-])/g;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  let frame = p;
  if (mode === 'editor') {
    await p.goto(`${B}/wp-login.php`); await p.fill('#user_login', 'admin'); await p.fill('#user_pass', 'admin');
    await Promise.all([p.waitForURL(/wp-admin/, { timeout: 120000 }), p.click('#wp-submit')]);
    await p.goto(`${B}/wp-admin/post.php?post=${d.page}&action=refraction`, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await p.waitForFunction(() => window.refraction?.documents?.getCurrent?.()?.container?.children?.length > 0, null, { timeout: 180000 });
    await p.waitForTimeout(25000); // a page with every widget takes a while in the editor
    frame = p.frame({ name: 'refraction-preview-iframe' });
  } else {
    await p.goto(`${B}/?page_id=${d.page}`, { waitUntil: 'networkidle', timeout: 180000 });
    await p.waitForTimeout(3000);
  }
  const res = await frame.evaluate(({ widgets, strip }) => {
    const re = new RegExp(strip, 'g'); const out = [];
    for (const w of widgets) {
      const root = document.querySelector(`.refraction-element-${w.id}`);
      for (const c of w.controls) {
        const raw = c.sel.replace(/^\([a-z_+-]+\)/, '').replace(/\{\{WRAPPER\}\}/g, `.refraction-element-${w.id}`).replace(/\{\{CURRENT_ITEM\}\}/g, '[class*="refraction-repeater-item-"]').replace(/\{\{ID\}\}/g, w.id);
        const split = (t) => { const out = []; let depth = 0, cur = ''; for (const ch of t) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
        const parts = split(raw).map(s => s.trim().replace(/^\([a-z_+-]+\)/, '').replace(re, '').replace(/:not\(\)/g, ''));
        let ok = false, bad = false;
        for (const s of parts) { try { if (document.querySelector(s || ':root')) { ok = true; break; } } catch (e) { bad = true; } }
        out.push({ w: w.type, name: c.name, type: c.type, section: c.section, tab: c.tab, visible: c.visible, sel: c.sel, ok, bad, present: !!root, global: c.global });
      }
    }
    return out;
  }, { widgets: d.widgets, strip: STRIP.source });
  fs.writeFileSync(`results-${mode}.json`, JSON.stringify(res));
  const vis = res.filter(r => r.visible);
  console.log(mode, 'rules', res.length, 'visible', vis.length, 'visible unmatched', vis.filter(r => !r.ok).length, 'invalid selectors', res.filter(r => r.bad && !r.ok).length, 'widgets missing', [...new Set(res.filter(r => !r.present).map(r => r.w))].join(' '));
  await b.close();
})();
