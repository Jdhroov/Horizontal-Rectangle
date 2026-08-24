/* Horizontal Rectangle — hr.js
   No dependencies, no tracking. Everything degrades to a working page if this
   file never loads. Motion respects prefers-reduced-motion throughout. */

(() => {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* --- Navigation ------------------------------------------------------ */

  const toggle = $('.nav-toggle');
  const nav = $('#nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.getAttribute('data-open') === 'true';
      nav.setAttribute('data-open', String(!open));
      toggle.setAttribute('aria-expanded', String(!open));
      toggle.textContent = open ? 'Menu' : 'Close';
    });
    nav.addEventListener('click', (e) => {
      if (e.target.closest('a')) {
        nav.setAttribute('data-open', 'false');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.textContent = 'Menu';
      }
    });
  }

  /* --- Reveal on scroll ------------------------------------------------ */

  const revealables = $$('[data-reveal]');
  if (revealables.length) {
    if (reduced || !('IntersectionObserver' in window)) {
      revealables.forEach((el) => el.classList.add('is-in'));
    } else {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          });
        },
        { rootMargin: '0px 0px -12% 0px', threshold: 0.08 }
      );
      revealables.forEach((el, i) => {
        // Stagger siblings a little; never more than a third of a second.
        const group = el.parentElement;
        const idx = group ? Array.from(group.children).indexOf(el) : i;
        el.style.setProperty('--reveal-delay', `${Math.min(idx, 4) * 80}ms`);
        io.observe(el);
      });
    }
  }

  /* --- Background video -------------------------------------------------
     Autoplay is refused by browsers more often than people expect (low power
     mode, background tabs, a policy change). Ask politely, retry on the first
     user gesture, and never leave the hero as an empty box — the poster image
     underneath always shows. */

  const videos = $$('.hero__media video, .panel-full__media video');
  if (videos.length) {
    const FRAMES = 23;                 // hero-frames/001.jpg … 023.jpg
    const FRAME_MS = 125;              // 8fps, matching the encode
    const sectionOf = (v) => v.closest('.hero, .panel-full') || v.parentElement;

    const tryPlay = (v) => {
      const p = v.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    };

    /* Play the frame sequence in place of the video. Frames are preloaded
       before the first swap, so the cycle never flashes a half-loaded image. */
    const runFrames = (section) => {
      if (reduced || section.dataset.frames === 'on') return;
      const target = $('.hero__motion, .panel-full__motion', section);
      if (!target) return;
      section.dataset.frames = 'on';

      const base = target.dataset.frames;
      const urls = [];
      for (let i = 1; i <= FRAMES; i++) urls.push(`${base}${String(i).padStart(3, '0')}.jpg`);

      let loaded = 0;
      const images = urls.map((url) => {
        const img = new Image();
        img.src = url;
        img.decoding = 'async';
        img.addEventListener('load', () => {
          if (++loaded === 1) target.src = url;        // show something immediately
          if (loaded === urls.length) start();
        });
        return img;
      });

      // If the frames cannot be fetched at all, fall back to the drifting still.
      const guard = window.setTimeout(() => {
        if (loaded === 0) section.setAttribute('data-video', 'stalled');
      }, 4000);

      function start() {
        window.clearTimeout(guard);
        let i = 0;
        window.setInterval(() => {
          i = (i + 1) % images.length;
          target.src = images[i].src;
        }, FRAME_MS);
      }
    };

    /* Autoplay gets refused more often than people expect, and there is no API
       that reports it — the play() promise can resolve while the frames never
       advance (macOS Low Power Mode does exactly this in Safari). So judge by
       movement, not by promises. */
    const verdict = (v) => {
      const section = sectionOf(v);
      if (!section) return;
      const started = v.currentTime;
      window.setTimeout(() => {
        const moving = v.currentTime > started + 0.01 && !v.paused;
        if (moving) {
          section.setAttribute('data-video', 'playing');
        } else {
          section.setAttribute('data-video', 'idle');
          runFrames(section);
        }
      }, 1200);
    };

    videos.forEach((v) => {
      const section = sectionOf(v);
      if (reduced) {
        v.pause();
        return;
      }
      v.muted = true;                       // required for autoplay, belt and braces
      tryPlay(v);
      v.addEventListener('loadeddata', () => tryPlay(v), { once: true });
      v.addEventListener('playing', () => {
        if (section) section.setAttribute('data-video', 'playing');
      });
      verdict(v);
    });

    if (!reduced) {
      // A real gesture satisfies every autoplay policy there is, so it is worth
      // one more attempt — but the frames are already running by then.
      const retry = () => videos.forEach((v) => { tryPlay(v); verdict(v); });
      window.addEventListener('pointerdown', retry, { once: true });
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) retry();
      });

      // Only play what is on screen.
      if ('IntersectionObserver' in window) {
        const vio = new IntersectionObserver(
          (entries) => {
            entries.forEach((e) => (e.isIntersecting ? tryPlay(e.target) : e.target.pause()));
          },
          { threshold: 0.05 }
        );
        videos.forEach((v) => vio.observe(v));
      }
    }
  }

  /* --- Modular mascot (spec 11.3) --------------------------------------
     One hollow rectangle, four states. It changes on scroll section, and on
     click, because a mark that can become anything should be pokeable. */

  const FORMS = [
    { id: 'rect',   caption: 'A rectangle.',          parts: [] },
    { id: 'robot',  caption: 'A rectangle, thinking.', parts: ['eyes', 'antenna'] },
    { id: 'car',    caption: 'A rectangle, going somewhere.', parts: ['wheels'] },
    { id: 'window', caption: 'A rectangle, looking out.', parts: ['panes'] },
  ];

  $$('[data-mascot]').forEach((mascot) => {
    let index = 0;
    const caption = mascot.parentElement
      ? $('.mascot__caption', mascot.parentElement)
      : null;

    const apply = (i) => {
      const form = FORMS[((i % FORMS.length) + FORMS.length) % FORMS.length];
      mascot.setAttribute('data-form', form.id);
      $$('[data-part]', mascot).forEach((part) => {
        part.classList.toggle('is-on', form.parts.includes(part.dataset.part));
      });
      if (caption) caption.textContent = form.caption;
    };

    apply(0);
    mascot.addEventListener('click', () => apply(++index));
    mascot.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        apply(++index);
      }
    });

    if (!reduced) {
      const cycle = window.setInterval(() => apply(++index), 4200);
      mascot.addEventListener('pointerenter', () => window.clearInterval(cycle));
    }
  });

  /* --- Daily World demo tile ------------------------------------------- */

  const week = $('[data-week]');
  if (week) {
    const reveal = $('[data-week-reveal]');
    week.addEventListener('click', (e) => {
      const tile = e.target.closest('[data-state="today"]');
      if (!tile || !reveal) return;
      reveal.hidden = false;
      reveal.setAttribute('data-open', 'true');
    });
  }

  /* --- Forms -----------------------------------------------------------
     There is no backend yet. Rather than pretend, the form says what it is.
     Point HR_FORM_ENDPOINT at a real handler and this starts posting. */

  const ENDPOINT = window.HR_FORM_ENDPOINT || null;

  $$('form[data-capture]').forEach((form) => {
    const status = $('[data-status]', form);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      if (!ENDPOINT) {
        if (status) {
          status.textContent =
            'Not connected yet — this form has no destination. Set HR_FORM_ENDPOINT before launch.';
        }
        console.info('[HR] form submission (not sent):', data);
        return;
      }
      if (status) status.textContent = 'Sending…';
      try {
        const res = await fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...data, form: form.dataset.capture }),
        });
        if (!res.ok) throw new Error(String(res.status));
        form.reset();
        if (status) status.textContent = 'Thank you. Nothing else will happen today.';
      } catch (err) {
        if (status) status.textContent = 'That did not send. Try again, or write to us directly.';
      }
    });
  });

  /* --- Easter eggs (spec 6.6, 13.3) ------------------------------------
     Brand-level, on the site itself. Three of them, all quiet:
       1. Type the word "rectangle" anywhere on the site.
       2. Click the small hollow rectangle in the footer.
       3. Open the console.
     Content-level eggs live in the mailings, not here. */

  const eggBox = $('[data-egg]');
  const showEgg = (html, ms = 7000) => {
    if (!eggBox) return;
    eggBox.innerHTML = html;
    eggBox.setAttribute('data-open', 'true');
    window.clearTimeout(showEgg.t);
    showEgg.t = window.setTimeout(() => eggBox.setAttribute('data-open', 'false'), ms);
  };

  const WORD = 'rectangle';
  let typed = '';
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-WORD.length);
    if (typed === WORD) {
      typed = '';
      showEgg(
        '<b>Found one.</b> There are two more on this site, and at least one in ' +
          'every mailing. Nobody is going to tell you when you have them all.'
      );
    }
  });

  $$('[data-egg-mark]').forEach((mark) => {
    mark.addEventListener('click', () => {
      showEgg(
        '<b>A rectangle, 1.618 wide.</b> The mark is not a golden rectangle. ' +
          'We tried it. It looked like it was trying too hard.'
      );
    });
  });

  if (!window.__hrGreeted) {
    window.__hrGreeted = true;
    const style = 'color:#B39A63;font-family:monospace;';
    console.log('%c ┌──────────────────────────────┐', style);
    console.log('%c │  HORIZONTAL RECTANGLE        │', style);
    console.log('%c │  Knowledge in peace.         │', style);
    console.log('%c └──────────────────────────────┘', style);
    console.log(
      '%cYou read source. We like that. hello@horizontalrectangle.com — mention the console.',
      'color:#17708C;font-family:monospace;'
    );
  }

  /* --- Year stamp ------------------------------------------------------- */

  $$('[data-year]').forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });
})();
