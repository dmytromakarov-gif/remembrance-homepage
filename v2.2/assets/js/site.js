/* Vanilla stand-ins for the live site's React behaviour. Prototype only. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const INSTALL_URL = 'https://remembrance.dev/install.md';
  const DEFAULT_PROMPT = `Read ${INSTALL_URL}, then set me up on Remembrance.`;
  const promptFor = (label) =>
    /other agents/i.test(label) ? DEFAULT_PROMPT
      : `Read ${INSTALL_URL} for ${/^mcp/i.test(label) ? 'an MCP client' : label}, then set me up on Remembrance.`;

  /* ---- generic popover toggles (menus close on outside click / Escape) ---- */
  const open = new Set();
  function toggle(btn, panel, show) {
    panel.hidden = !show;
    panel.classList.remove('hidden');
    btn.setAttribute('aria-expanded', String(show));
    show ? open.add([btn, panel]) : open.forEach((e) => e[1] === panel && open.delete(e));
  }
  function closeAll(except) {
    open.forEach(([b, p]) => { if (p !== except) toggle(b, p, false); });
  }
  document.addEventListener('click', (e) => {
    open.forEach(([b, p]) => { if (!b.contains(e.target) && !p.contains(e.target)) toggle(b, p, false); });
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });

  // Product menu (desktop header)
  const pBtn = $('button[aria-label="Product menu"]');
  if (pBtn) {
    const panel = document.getElementById(pBtn.getAttribute('aria-controls'));
    panel.hidden = true; panel.classList.remove('hidden');
    pBtn.addEventListener('click', () => { closeAll(panel); toggle(pBtn, panel, panel.hidden); });
  }

  // Mobile menu
  const mBtn = $('[data-proto="mobile-menu-button"]');
  const mPanel = $('#mobile-header-menu');
  if (mBtn && mPanel) mBtn.addEventListener('click', () => {
    const show = mPanel.hidden; closeAll(mPanel); toggle(mBtn, mPanel, show);
    mBtn.setAttribute('aria-label', show ? 'Close menu' : 'Open menu');
  });

  /* ---- theme (footer "Appearance" menu) ---- */
  const KEY = 'remembrance:appearance';
  const root = document.documentElement;
  const mq = matchMedia('(prefers-color-scheme: dark)');
  function applyTheme(pref) {
    try { pref === 'system' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, pref); } catch {}
    root.dataset.themePreference = pref;
    root.dataset.theme = pref === 'system' ? (mq.matches ? 'dark' : 'light') : pref;
    const label = pref[0].toUpperCase() + pref.slice(1);
    const aBtn = $('[data-proto="appearance-button"]');
    if (aBtn) {
      const t = $$('span.truncate', aBtn)[0]; if (t) t.textContent = `Appearance · ${label}`;
      const c = $('[role="img"]', aBtn); if (c) c.setAttribute('aria-label', `${label} appearance`);
    }
    $$('#proto-appearance-menu [role="menuitemradio"]').forEach((b) => {
      const on = b.textContent.trim().startsWith(label);
      b.setAttribute('aria-checked', String(on));
      b.classList.toggle('site-primary-action', on);
      b.classList.toggle('site-menu-option', !on);
      const sel = b.querySelector('span[aria-hidden]');
      if (on && !sel) b.insertAdjacentHTML('beforeend', '<span aria-hidden="true">Selected</span>');
      if (!on && sel) sel.remove();
    });
  }
  mq.addEventListener('change', () => root.dataset.themePreference === 'system' && applyTheme('system'));
  const aBtn = $('[data-proto="appearance-button"]');
  const aMenu = $('#proto-appearance-menu');
  if (aBtn && aMenu) {
    aBtn.addEventListener('click', () => { closeAll(aMenu); toggle(aBtn, aMenu, aMenu.hidden); });
    $$('[role="menuitemradio"]', aMenu).forEach((b) => b.addEventListener('click', () => {
      applyTheme(b.textContent.trim().replace(/Selected$/, '').trim().toLowerCase());
      toggle(aBtn, aMenu, false);
    }));
  }
  // Footer slide switch (v2.2): flips between light and dark and stores the choice.
  // Until it is used, the page follows the system setting.
  const sw = $('[data-proto="theme-switch"]');
  const syncSwitch = () => { if (sw) sw.setAttribute('aria-checked', String(root.dataset.theme === 'dark')); };
  if (sw) sw.addEventListener('click', () => { applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'); syncSwitch(); });
  mq.addEventListener('change', syncSwitch);
  applyTheme(root.dataset.themePreference || 'system');
  syncSwitch();

  /* ---- copy + "Prompt copied" dialog ---- */
  const dialog = $('dialog.site-dialog');
  async function copy(text, statusEl) {
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch { ok = false; }
    if (statusEl) statusEl.textContent = ok ? 'Copied.' : 'Copy failed. Select the text and copy it.';
    if (ok && dialog && !dialog.open) dialog.showModal();
    return ok;
  }
  if (dialog) {
    $$('button', dialog).forEach((b) => {
      if (b.getAttribute('aria-label') === 'Close' || b.classList.contains('site-primary-action')) b.addEventListener('click', () => dialog.close());
    });
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  }

  // Hero: main copy button + per-agent menu
  const heroCopy = $('button[aria-label="Copy install prompt"]');
  const heroStatus = heroCopy && document.getElementById(heroCopy.getAttribute('aria-describedby'));
  if (heroCopy) heroCopy.addEventListener('click', () => copy(DEFAULT_PROMPT, heroStatus));
  const agentBtn = $('button[aria-label="Copy the install prompt for one agent"]');
  if (agentBtn) {
    const wrap = agentBtn.nextElementSibling; // .absolute ... hidden
    wrap.hidden = true; wrap.classList.remove('hidden');
    agentBtn.addEventListener('click', () => { closeAll(wrap); toggle(agentBtn, wrap, wrap.hidden); });
    $$('[role="menuitem"]', wrap).forEach((item) => item.addEventListener('click', () => {
      const label = item.getAttribute('aria-label').replace(/^Copy the | install prompt$/g, '');
      toggle(agentBtn, wrap, false);
      copy(promptFor(label), heroStatus);
    }));
  }

  /* ---- How it works: step tabs swap the panel from <template id="proto-step-N"> ---- */
  const steps = $$('.landing-v2-step');
  if (steps.length) {
    const panel = document.getElementById(steps[0].getAttribute('aria-controls'));
    const select = (i, focus) => {
      steps.forEach((s, j) => { s.setAttribute('aria-selected', String(i === j)); s.tabIndex = i === j ? 0 : -1; });
      const t = document.getElementById(`proto-step-${i}`);
      if (t) panel.replaceChildren(t.content.cloneNode(true));
      panel.setAttribute('aria-labelledby', steps[i].getAttribute('aria-labelledby'));
      if (focus) steps[i].focus();
    };
    steps.forEach((s, i) => {
      s.addEventListener('click', () => select(i));
      s.addEventListener('keydown', (e) => {
        const n = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: steps.length - 1 }[e.key];
        if (n === undefined) return;
        e.preventDefault(); select((n + steps.length) % steps.length, true);
      });
    });
  }

  /* ---- Get started: Free / Team tabs, agent radios, copy ---- */
  const start = $('#start');
  if (start) {
    const tabs = $$('[role="tab"]', start);
    const show = (tab, focus) => tabs.forEach((t) => {
      const on = t === tab; const p = document.getElementById(t.getAttribute('aria-controls'));
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      p.hidden = !on; p.classList.toggle('hidden', !on); p.classList.toggle('grid', on);
      if (on && focus) t.focus();
    });
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => show(t));
      t.addEventListener('keydown', (e) => {
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
          e.preventDefault();
          show(e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[tabs.length - 1] : tabs[(i + 1) % tabs.length], true);
        }
      });
    });
    const code = $$('code', start).find((c) => c.textContent.startsWith('Read '));
    $$('input[type="radio"]', start).forEach((r) => r.addEventListener('change', () => {
      const label = r.closest('label')?.textContent.trim() || r.value;
      if (code) code.textContent = promptFor(label);
    }));
    const startCopy = $$('button', start).find((b) => /copy/i.test(b.textContent) && !b.getAttribute('role'));
    if (startCopy && code) startCopy.addEventListener('click', () => copy(code.textContent, startCopy.parentElement.querySelector('[role="status"]')));
  }
})();

/* v2.2i: pixelated CTA band. Re-renders the band's own gradient (same stops and radial glows as the
   live CSS) on a 4px grid, dithered (4x4 Bayer) between steps of a 10-tone dark teal ramp, then scales it up (4px cells) with
   image-rendering: pixelated. Redrawn on resize so cells stay 4px at every width. */
document.querySelectorAll('.landing-v2-final-cta').forEach((band) => {
  const CELL = 4;
  const RAMP = ['#02332f', '#033d39', '#034843', '#04534e', '#055f59', '#086b64', '#0e7870', '#1c867d', '#3a9c92', '#6cb8ae'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const RL = RAMP.map(lum);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lin = [[0, hex('#05605b')], [0.55, hex('#03534e')], [1, hex('#034b47')]];   // darker than live (#068881 → #057872) for white text
  const glowTR = hex('#5fb3a8'), glowBL = hex('#0b847c');
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  function linear(t) {
    t = Math.min(1, Math.max(0, t));
    for (let i = 1; i < lin.length; i++) if (t <= lin[i][0]) {
      const [t0, c0] = lin[i - 1], [t1, c1] = lin[i];
      return mix(c0, c1, (t - t0) / (t1 - t0));
    }
    return lin[lin.length - 1][1];
  }
  function draw() {
    const W = band.clientWidth, H = band.clientHeight;
    if (!W || !H) return;
    const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
    const cv = document.createElement('canvas'); cv.width = cols; cv.height = rows;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(cols, rows);
    const a = 110 * Math.PI / 180, sa = Math.sin(a), ca = Math.cos(a);
    const L = Math.abs(W * sa) + Math.abs(H * ca);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) * CELL, y = (r + 0.5) * CELL;
      let col = linear(((x - W / 2) * sa - (y - H / 2) * ca) / L + 0.5);
      const d2 = Math.hypot(x / (0.5 * W), (y - H) / (1.1 * H));          // bottom-left glow
      col = mix(col, glowBL, 0.7 * Math.max(0, 1 - d2 / 0.72));
      const d1 = Math.hypot((x - W) / (0.5 * W), y / (0.95 * H));         // top-right glow
      col = mix(col, glowTR, 0.55 * Math.max(0, 1 - d1 / 0.72));
      // Ordered dither between the two nearest steps of a pure teal ramp (keeps the hue clean).
      const l = lum(col);
      let j = 0; while (j < RAMP.length - 2 && l > RL[j + 1]) j++;
      const f = Math.min(1, Math.max(0, (l - RL[j]) / (RL[j + 1] - RL[j])));
      const out = f > (BAYER[(r % 4) * 4 + (c % 4)] + 0.5) / 16 ? RAMP[j + 1] : RAMP[j];
      const i = (r * cols + c) * 4;
      img.data[i] = out[0]; img.data[i + 1] = out[1]; img.data[i + 2] = out[2]; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    band.style.backgroundImage = `url(${cv.toDataURL()})`;
    band.style.backgroundSize = `${cols * CELL}px ${rows * CELL}px`;
    band.style.backgroundRepeat = 'no-repeat';
    band.style.backgroundPosition = '0 0';
    band.style.backgroundBlendMode = 'normal';
    band.style.imageRendering = 'pixelated';
  }
  let t; draw();
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 120); });
});   // every pixelated band: the closing CTA and the Teams banner

/* How it works page: the stations diagram's HTML labels follow its layout (data-kind tall | wide).
   The frozen frame decides it: the 375 and 640 captures are the tall layout, the others wide. */
(() => {
  const wrap = document.querySelector('[data-proto="stations-kind"]');
  if (!wrap) return;
  const sync = () => {
    const img = [...wrap.querySelectorAll('img.proto-frame')].find((i) => i.offsetParent !== null) || wrap.querySelector('img');
    const src = img && (img.currentSrc || img.src);
    if (src) wrap.dataset.kind = /-w(375|640)\.png/.test(src) ? 'tall' : 'wide';
  };
  wrap.querySelectorAll('img').forEach((i) => i.addEventListener('load', sync));
  addEventListener('resize', sync);
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  sync();
})();
