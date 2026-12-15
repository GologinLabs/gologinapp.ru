/**
 * Replaces the WordPress/Elementor jQuery runtime with ~2KB of vanilla JS.
 * All selectors target the site's original markup.
 */

// Mobile/tablet menu toggle: fullscreen panel. Layout: the menu list
// (with the language picker as an ordinary expandable item), then a
// sticky footer holding the Trial CTA and a centered Sign In link.
// Everything returns to its original place on close.
const headerCta = document.querySelector('[data-elementor-type="header"] .elementor-widget-button');
const homeMarker = (el) => {
  const m = document.createElement('span');
  m.style.display = 'none';
  el?.before(m);
  return m;
};
const ctaHome = homeMarker(headerCta);
/** Elements moved into the panel this cycle: [{ el, marker }] */
let movedItems = [];

const moveInto = (el, target) => {
  const marker = document.createElement('span');
  marker.style.display = 'none';
  el.before(marker);
  target.appendChild(el);
  movedItems.push({ el, marker });
};

/** Opening: language picker folds into the list, and the sticky footer is built. */
const openPanel = (dropdown, list, barWidget) => {
  // Language picker joins the menu list as a regular expandable item.
  const wpmlInList = list.querySelector(':scope > li.wpml-ls-item');
  const wpmlInBar = barWidget?.querySelector('li.wpml-ls-item');
  if (!wpmlInList && wpmlInBar) {
    moveInto(wpmlInBar, list);
  }

  // Sticky footer: Trial CTA, then Sign In (centered).
  const footer = document.createElement('div');
  footer.className = 'gl-menu-footer';
  dropdown.appendChild(footer);
  if (headerCta) {
    const slot = document.createElement('div');
    slot.className = 'gl-menu-cta';
    slot.appendChild(headerCta);
    footer.appendChild(slot);
  }
  const signinLi =
    [...list.querySelectorAll(':scope > li')].find((li) => li.querySelector(':scope > a[href*="sign_in"]')) ??
    [...(barWidget?.querySelectorAll('li') ?? [])].find((li) => li.querySelector('a[href*="sign_in"]'));
  if (signinLi) {
    const wrap = document.createElement('ul');
    wrap.className = 'gl-menu-signin';
    footer.appendChild(wrap);
    moveInto(signinLi, wrap);
  }
};

/** Closing: everything returns to its original place. */
const closePanel = (dropdown) => {
  if (headerCta) {
    ctaHome.after(headerCta);
  }
  for (const { el, marker } of movedItems) {
    marker.after(el);
    marker.remove();
  }
  movedItems = [];
  dropdown.querySelector('.gl-menu-footer')?.remove();
};

for (const toggle of document.querySelectorAll('.elementor-menu-toggle')) {
  toggle.addEventListener('click', () => {
    const open = toggle.classList.toggle('elementor-active');
    toggle.setAttribute('aria-expanded', String(open));
    const dropdown = toggle
      .closest('.elementor-widget-nav-menu')
      ?.querySelector('.elementor-nav-menu--dropdown.elementor-nav-menu__container');
    dropdown?.classList.toggle('elementor-active', open);

    document.body.classList.toggle('gl-menu-open', open);
    const header = document.querySelector('[data-elementor-type="header"]');
    document.documentElement.style.setProperty('--gl-header-h', `${header.getBoundingClientRect().bottom}px`);
    if (!dropdown) {
      return;
    }

    const list = dropdown.querySelector('ul.elementor-nav-menu');
    // The tablet header keeps language + Sign In in a separate bar widget;
    // the mobile dropdown carries them as its own list items.
    const barWidget = document.querySelector('[data-elementor-type="header"] .elementor-element-93a749c');

    if (open) {
      openPanel(dropdown, list, barWidget);
    } else {
      closePanel(dropdown);
    }
  });
}

// Submenu expanders in the open menu (delegated: also covers the
// relocated language item).
document.addEventListener('click', (e) => {
  const link = e.target.closest('.elementor-nav-menu--dropdown .menu-item-has-children > a');
  if (!link) {
    return;
  }
  const li = link.parentElement;
  const sub = li?.querySelector(':scope > ul.sub-menu');
  if (!sub) {
    return;
  }
  e.preventDefault();
  const openSub = sub.style.display === 'block';
  sub.style.display = openSub ? 'none' : 'block';
  li.classList.toggle('elementor-active', !openSub);
});

// Platform slider tabs and the fingerprint accordion are driven by the
// site's own inline scripts (captured in {page}.inline.js).

// Elementor's CSS blocks background-image on later sections until its JS
// tags them .e-lazyloaded on approach — replicate that (gradient-text
// headings depend on it).
const lazySections = document.querySelectorAll('.e-con.e-parent:not(.e-lazyloaded)');
if (lazySections.length) {
  const sio = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) {
          continue;
        }
        entry.target.classList.add('e-lazyloaded');
        sio.unobserve(entry.target);
      }
    },
    { rootMargin: '300px' },
  );
  lazySections.forEach((s) => {
    sio.observe(s);
  });
}

// Elementor video widgets (YouTube): clicking the overlay swaps in the
// player iframe — what Elementor's frontend JS used to do.
for (const widget of document.querySelectorAll('.elementor-widget-video')) {
  const overlay = widget.querySelector('.elementor-custom-embed-image-overlay');
  const host = widget.querySelector('.elementor-video');
  if (!overlay || !host) {
    continue;
  }
  overlay.style.cursor = 'pointer';
  overlay.addEventListener('click', () => {
    let settings = {};
    try {
      settings = JSON.parse(widget.dataset.settings || '{}');
    } catch {
      /* keep empty settings */
    }
    const id = (settings.youtube_url || '').match(/(?:v=|youtu\.be\/)([\w-]+)/)?.[1];
    if (!id) {
      return;
    }
    const iframe = document.createElement('iframe');
    iframe.src = `about:blank#${id}?autoplay=1&rel=0`;
    iframe.setAttribute('allowfullscreen', '');
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
    iframe.title = 'YouTube video';
    iframe.style.cssText = 'width:100%;aspect-ratio:16/9;border:0;display:block;';
    overlay.remove();
    host.replaceWith(iframe);
  });
}

// Lazy product videos: load + play when scrolled near.
const lazyVideos = document.querySelectorAll('video[data-src]');
if (lazyVideos.length) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) {
          continue;
        }
        const v = entry.target;
        if (!v.src) {
          v.src = v.dataset.src;
          v.muted = true;
          v.loop = true;
          v.playsInline = true;
        }
        v.play().catch(() => {});
        io.unobserve(v);
      }
    },
    { rootMargin: '300px' },
  );
  lazyVideos.forEach((v) => {
    io.observe(v);
  });
}

// Download page: the card for the visitor's device gets a ring and a label (the text is
// the grid's data-for-you, in the page's language). Marked after load, outside the layout
// (an outline, an absolute label), so nothing moves. A Mac's chip is known only where the
// browser tells it: Chromium's architecture hint, or a WebGL renderer naming the GPU
// (Safari says "Apple GPU" on every Mac). Unknown, no Mac card is marked, and the hint
// under the row is the guide. Every option stays on the page either way.
const downloadGrid = document.querySelector('.glg-download-section[data-for-you]');
if (downloadGrid) {
  const macChip = async () => {
    try {
      const hints = await navigator.userAgentData?.getHighEntropyValues(['architecture']);
      if (hints?.architecture) {
        return hints.architecture === 'arm' ? 'apple' : 'intel';
      }
    } catch {}
    try {
      const gl = document.createElement('canvas').getContext('webgl');
      const info = gl?.getExtension('WEBGL_debug_renderer_info');
      const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      if (/Apple M\d/.test(gpu)) {
        return 'apple';
      }
      if (/Intel|AMD|Radeon|NVIDIA/i.test(gpu)) {
        return 'intel';
      }
    } catch {}
    return null;
  };
  const cardFor = async () => {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) {
      return 'a4e0057';
    }
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
      return 'dlios';
    }
    if (/Windows/.test(ua)) {
      return 'c90bd46';
    }
    if (/Macintosh/.test(ua)) {
      const chip = await macChip();
      return { apple: 'cc09665', intel: '5c36d96' }[chip] ?? null;
    }
    if (/Linux|X11/.test(ua) && !/CrOS/.test(ua)) {
      return '0e9a804';
    }
    return null;
  };
  const markCard = async () => {
    const id = await cardFor();
    const card = id && downloadGrid.querySelector(`:scope > .e-con-inner > [data-id="${id}"]`);
    if (!card) {
      return;
    }
    const label = document.createElement('span');
    label.className = 'glg-for-you-label';
    label.textContent = downloadGrid.dataset.forYou;
    card.classList.add('glg-for-you');
    card.prepend(label);
  };
  const whenIdle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 300));
  if (document.readyState === 'complete') {
    whenIdle(markCard);
  } else {
    addEventListener('load', () => whenIdle(markCard), { once: true });
  }
}

// Blog posts: the contents list marks the headings on screen, as Elementor's script does on
// WordPress (.elementor-item-active turns the link green). With no heading on screen the
// last marked ones stay marked.
const tocLinks = [...document.querySelectorAll('.elementor-toc__list-item-text[href^="#"]')];
if (tocLinks.length) {
  const linkFor = new Map(tocLinks.map((a) => [decodeURIComponent(a.hash.slice(1)), a]));
  const onScreen = new Set();
  const tio = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        onScreen.add(entry.target.id);
      } else {
        onScreen.delete(entry.target.id);
      }
    }
    if (onScreen.size === 0) {
      return;
    }
    for (const [id, a] of linkFor) {
      a.classList.toggle('elementor-item-active', onScreen.has(id));
    }
  });
  for (const id of linkFor.keys()) {
    const heading = document.getElementById(id);
    if (heading) {
      tio.observe(heading);
    }
  }
}

// Elementor's nested tabs: a title shows its panel, and the arrow keys move between titles, as
// Elementor's script did on WordPress (the other titles are out of the tab order).
for (const tabs of document.querySelectorAll('.e-n-tabs')) {
  const titles = [...tabs.querySelectorAll(':scope > .e-n-tabs-heading > .e-n-tab-title')];
  const select = (title) => {
    for (const t of titles) {
      const on = t === title;

      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      tabs.querySelector(`:scope > .e-n-tabs-content > #${t.getAttribute('aria-controls')}`)?.classList.toggle('e-active', on);
    }
  };

  for (const [i, title] of titles.entries()) {
    title.addEventListener('click', () => select(title));
    title.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];

      if (!step) {
        return;
      }
      event.preventDefault();
      const next = titles[(i + step + titles.length) % titles.length];

      select(next);
      next.focus();
    });
  }
}

// Elementor's accordion and toggle widgets: a title opens its text (an accordion closes the
// others), as Elementor's script did on WordPress. The accordion's first item is open in the
// markup (scripts/capture-wp.mjs).
for (const title of document.querySelectorAll('.elementor-accordion .elementor-tab-title, .elementor-toggle .elementor-tab-title')) {
  const open = (t, on) => {
    t.classList.toggle('elementor-active', on);
    t.setAttribute('aria-expanded', String(on));
    const text = document.getElementById(t.getAttribute('aria-controls'));

    text?.classList.toggle('elementor-active', on);
    if (text) {
      text.style.display = on ? 'block' : 'none';
    }
  };
  const toggle = () => {
    const on = !title.classList.contains('elementor-active');
    const accordion = title.closest('.elementor-accordion');

    if (on && accordion) {
      for (const other of accordion.querySelectorAll('.elementor-tab-title.elementor-active')) {
        open(other, false);
      }
    }
    open(title, on);
  };

  title.addEventListener('click', toggle);
  title.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggle();
    }
  });
}

// Elementor Pro's forms on pages moved from WordPress go to the site's forms gateway
// (/api/forms/<form>, the worker): its form, by Elementor's form_id, and its JSON key for each field.
// The words are the ones WordPress answered in every language. The message goes where Elementor
// puts it, so a page's own script that dresses it up still finds it.
const ELEMENTOR_FORMS = {
  '3014e26': ['contact', { name: 'glgName', lastName: 'glgLastName', email: 'glgEmail', company: 'glgCompany', message: 'glgMessage', privacy: 'glgPrivacy', trap: 'field_d37a8d7' }],
  '0c04f7f': ['api-key', { name: 'name', email: 'email', company: 'company', website: 'website', companySize: 'company_size', teamSize: 'team_size' }],
  '3bac9d0': ['api-key', { name: 'name', email: 'email', company: 'company', website: 'website', companySize: 'company_size', teamSize: 'team_size' }],
  a91759c: ['affiliate', { email: 'email' }],
  da88e7: ['referral', { email: 'email' }],
};
const FORM_WORDS = {
  sent: 'Your submission was successful.',
  invalid: 'Your submission failed because of an error.',
  busy: 'Too many submissions. Please try again in an hour.',
  failed: 'Something went wrong. Please try again.',
};
const sendElementorForm = async (form) => {
  const [name, fields] = ELEMENTOR_FORMS[form.elements.form_id?.value] ?? [];
  if (!name) {
    return 'failed';
  }
  const body = {};

  for (const [key, field] of Object.entries(fields)) {
    const input = form.elements[`form_fields[${field}]`];
    body[key] = input?.type === 'checkbox' ? input.checked : (input?.value ?? '');
  }
  try {
    const answer = await (
      await fetch(`/api/forms/${name}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    ).json();
    return answer?.ok ? 'sent' : (answer?.error ?? 'failed');
  } catch {
    return 'failed';
  }
};
for (const form of document.querySelectorAll('form.elementor-form')) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('[type="submit"]');

    for (const old of form.querySelectorAll('.elementor-message')) {
      old.remove();
    }
    if (button) {
      button.disabled = true;
    }
    const result = await sendElementorForm(form);

    if (button) {
      button.disabled = false;
    }
    if (result === 'sent') {
      form.reset();
    }
    const message = document.createElement('div');

    message.className = `elementor-message elementor-message-${result === 'sent' ? 'success' : 'danger'}`;
    message.setAttribute('role', 'alert');
    message.textContent = FORM_WORDS[result] ?? FORM_WORDS.failed;
    form.append(message);
  });
}
