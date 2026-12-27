import { initI18n, getLang, t, bi, buildPageUrl, syncLinks } from './i18n.js';
import { promptTierLabel } from './naming.js';

const jsonCache = new Map();

export async function fetchJSON(relPath) {
  if (jsonCache.has(relPath)) return jsonCache.get(relPath);
  const p = fetch(relPath).then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${relPath}`);
    return res.json();
  }).catch((err) => {
    jsonCache.delete(relPath);
    throw err;
  });
  jsonCache.set(relPath, p);
  return p;
}

export function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function fmtNum(n) {
  return Number(n || 0).toLocaleString(getLang() === 'zh' ? 'zh-CN' : 'en-US');
}

export function entrantVariantTag(records, ent) {
  const v = records?.variants?.[ent?.[11]];
  if (!v) return '';
  const parts = String(v).split('/');
  const tags = [];
  const think = parts[2];
  if (think && think !== 'default') {
    tags.push(think === 'thinking' ? 'think:on' : `think:${think}`);
  }
  const prompt = parts[4];
  if (prompt && prompt !== 'p1') {
    tags.push(promptTierLabel(prompt));
  }
  const extra = parts[5];
  if (extra && extra !== 'mtp:not_applicable') {
    tags.push(extra);
  }
  return tags.join(' · ');
}

export function entrantFlipKey(records, ent) {
  const base = records?.models?.[ent?.[1]]?.base || records?.models?.[ent?.[1]]?.short || '';
  const variant = records?.variants?.[ent?.[11]] || ent?.[10] || '';
  return `${base}:${variant}`;
}

export function trapDialogFocus(container, event) {
  if (!container || event.key !== 'Tab' || !container.classList.contains('is-open')) return;
  const focusables = [...container.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  )].filter((el) => el.offsetParent !== null);
  if (!focusables.length) {
    event.preventDefault();
    return;
  }
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement;
  if (event.shiftKey) {
    if (!container.contains(active) || active === first) {
      event.preventDefault();
      last.focus();
    }
  } else if (!container.contains(active) || active === last) {
    event.preventDefault();
    first.focus();
  }
}

export function captureFlip(container) {
  const map = new Map();
  if (!container) return map;
  container.querySelectorAll('[data-flip-key]').forEach((el) => {
    map.set(el.getAttribute('data-flip-key'), el.getBoundingClientRect());
  });
  return map;
}

export function playFlip(container, prevRects) {
  if (!container || !prevRects || prevRects.size === 0) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  container.querySelectorAll('[data-flip-key]').forEach((el) => {
    const key = el.getAttribute('data-flip-key');
    const before = prevRects.get(key);
    if (!before) {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      requestAnimationFrame(() => {
        el.style.transition = 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease';
        el.style.opacity = '1';
        el.style.transform = '';
      });
      return;
    }
    const after = el.getBoundingClientRect();
    const dy = before.top - after.top;
    if (Math.abs(dy) < 1) return;
    el.style.transition = 'none';
    el.style.transform = `translateY(${dy}px)`;
    void el.offsetHeight;
    requestAnimationFrame(() => {
      el.style.transition = 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = '';
    });
  });
}

function initSectionDirectory(sections) {
  if (!sections?.length) return;
  const wrap = document.getElementById('ga-sec-dir');
  const trigger = document.getElementById('ga-sec-trigger');
  const rail = document.getElementById('ga-sec-rail');
  const currentLbl = document.getElementById('ga-sec-current');
  const stripInner = document.getElementById('ga-subnav-inner');
  const stripNav = stripInner?.closest('.subnav-strip') || null;
  if (!wrap || !trigger || !rail) return;

  let pinned = false;
  let activeId = sections[0].id;
  let enterTimer = null;
  let leaveTimer = null;

  let stripCue = null;
  if (stripNav && stripInner) {
    stripCue = stripNav.querySelector('.subnav-strip__cue');
    if (!stripCue) {
      stripCue = document.createElement('button');
      stripCue.type = 'button';
      stripCue.className = 'subnav-strip__cue';
      stripCue.setAttribute('aria-label', getLang() === 'zh' ? '向右滚动目录' : 'Scroll sections right');
      stripCue.textContent = '›';
      stripCue.addEventListener('click', () => {
        stripInner.scrollBy({ left: 160, behavior: 'smooth' });
      });
      stripNav.appendChild(stripCue);
    }
  }

  function syncStripOverflow() {
    if (!stripNav || !stripInner) return;
    const maxScroll = Math.max(0, stripInner.scrollWidth - stripInner.clientWidth);
    stripNav.classList.toggle('has-scroll-left', stripInner.scrollLeft > 4);
    stripNav.classList.toggle('has-scroll-right', maxScroll > 6 && stripInner.scrollLeft < maxScroll - 4);
  }

  function renderAnchors() {
    const html = sections.map((s) => `
      <a class="nav-sec-item" href="#${escHtml(s.id)}" data-sec-anchor="${escHtml(s.id)}" ${s.id === activeId ? 'aria-current="location"' : ''}>
        ${escHtml(bi(s.en, s.zh))}
      </a>
    `).join('');
    rail.innerHTML = html;
    if (stripInner) stripInner.innerHTML = html;
    if (stripCue) {
      stripCue.setAttribute('aria-label', getLang() === 'zh' ? '向右滚动目录' : 'Scroll sections right');
    }
    updateActive(activeId);
    syncStripOverflow();
  }

  function updateActive(id) {
    activeId = id;
    const activeObj = sections.find((s) => s.id === id) || sections[0];
    if (currentLbl && activeObj) {
      currentLbl.textContent = bi(activeObj.en, activeObj.zh);
    }
    document.querySelectorAll('[data-sec-anchor]').forEach((a) => {
      if (a.getAttribute('data-sec-anchor') === id) {
        a.setAttribute('aria-current', 'location');
      } else {
        a.removeAttribute('aria-current');
      }
    });
    if (stripInner) {
      const activeStripItem = stripInner.querySelector(`[data-sec-anchor="${CSS.escape(id)}"]`);
      if (activeStripItem) {
        const targetLeft = Math.max(
          0,
          activeStripItem.offsetLeft - (stripInner.clientWidth - activeStripItem.offsetWidth) / 2,
        );
        stripInner.scrollLeft = targetLeft;
      }
      syncStripOverflow();
    }
  }

  function setOpen(open) {
    wrap.classList.toggle('is-open', open);
    wrap.classList.toggle('is-pinned', pinned);
    trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    rail.setAttribute('aria-hidden', open ? 'false' : 'true');
    rail.inert = !open;
  }

  wrap.addEventListener('mouseenter', () => {
    clearTimeout(leaveTimer);
    enterTimer = setTimeout(() => setOpen(true), 110);
  });
  wrap.addEventListener('mouseleave', () => {
    clearTimeout(enterTimer);
    if (!pinned) {
      leaveTimer = setTimeout(() => setOpen(false), 220);
    }
  });
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    pinned = !pinned;
    setOpen(pinned);
  });
  document.addEventListener('click', (e) => {
    if (!wrap.contains(e.target)) {
      pinned = false;
      setOpen(false);
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && wrap.classList.contains('is-open')) {
      const focusInWrap = wrap.contains(document.activeElement);
      pinned = false;
      setOpen(false);
      if (focusInWrap) trigger.focus();
    }
  });

  if (stripInner) {
    stripInner.addEventListener('scroll', syncStripOverflow, { passive: true });
    window.addEventListener('resize', syncStripOverflow, { passive: true });
  }

  // Scroll-spy using IntersectionObserver
  const targets = sections.map((s) => document.getElementById(s.id)).filter(Boolean);
  if (targets.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((en) => en.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length) {
        updateActive(visible[0].target.id);
      }
    }, { rootMargin: '-18% 0px -65% 0px', threshold: 0.01 });
    targets.forEach((el) => io.observe(el));
  }

  renderAnchors();
  setOpen(false);
  window.addEventListener('ga:langchange', renderAnchors);
}

export function initShell(activePage = 'overview', sections = []) {
  initI18n();

  document.querySelectorAll('[data-page-nav]').forEach((a) => {
    a.classList.toggle('is-active', a.getAttribute('data-page-nav') === activePage);
  });

  initSectionDirectory(sections);

  const nav = document.querySelector('.site-nav');
  const topBtn = document.getElementById('ga-dock-top');
  const onScroll = () => {
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    if (nav) nav.classList.toggle('is-scrolled', y > 12);
    if (topBtn) topBtn.classList.toggle('is-visible', y > 320);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (topBtn) {
    topBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  const copyBtn = document.getElementById('ga-copy-bib');
  const bibEl = document.getElementById('ga-bibtex');
  if (copyBtn && bibEl) {
    copyBtn.addEventListener('click', async () => {
      let ok = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(bibEl.textContent.trim());
          ok = true;
        }
      } catch {
        ok = false;
      }
      if (ok) {
        copyBtn.textContent = t('footer.copied');
        setTimeout(() => {
          copyBtn.textContent = t('footer.copyBib');
        }, 1800);
      }
    });
  }

  syncLinks();
}

export { getLang, t, bi, buildPageUrl, syncLinks };
