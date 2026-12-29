/**
 * HUNTERZ CAR ACCESSORIES — Main Application
 * Handles hash routing, preloader, canvas scrollytelling, statement reveal,
 * wheel dismantle callouts, 13 services, enquiry form, cart drawer, and
 * all online store pages (#/shop, #/product, #/cart, #/login, #/register,
 * #/checkout, #/order, #/account).
 */

(function () {
  "use strict";

  const CFG = window.HUNTERZ_CONFIG;
  const PRODUCTS = window.HUNTERZ_PRODUCTS;
  const STORE = window.HUNTERZ_STORE;

  const appEl = document.getElementById("app");
  const navEl = document.getElementById("site-nav");
  const navAuthLink = document.getElementById("nav-auth-link");
  const navBookBtn = document.getElementById("nav-book-btn");
  const navCartBtn = document.getElementById("nav-cart-btn");
  const navCartCount = document.getElementById("nav-cart-count");
  const navMenuBtn = document.getElementById("nav-menu-btn");
  const mobileMenu = document.getElementById("mobile-menu");
  const mobileMenuClose = document.getElementById("mobile-menu-close");
  const mobileMenuCartCount = document.getElementById("mobile-menu-cart-count");
  const mobileMenuAuthLink = document.getElementById("mobile-menu-auth-link");
  const footerAuthLink = document.getElementById("footer-auth-link");
  const cartDrawer = document.getElementById("cart-drawer");
  const cartBackdrop = document.getElementById("cart-backdrop");
  const cartDrawerBody = document.getElementById("cart-drawer-body");
  const cartDrawerClose = document.getElementById("cart-drawer-close");
  const bookingDrawer = document.getElementById("booking-drawer");
  const bookingBackdrop = document.getElementById("booking-backdrop");
  const bookingDrawerBody = document.getElementById("booking-drawer-body");
  const bookingDrawerClose = document.getElementById("booking-drawer-close");
  const backToTopBtn = document.getElementById("back-to-top");
  const preloaderEl = document.getElementById("preloader");
  const preloaderVideo = document.getElementById("preloader-video");
  const grainCanvas = document.getElementById("grain-canvas");

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  const coarsePointerQuery = window.matchMedia("(pointer: coarse)");

  function canUseCustomCursor() {
    return (
      finePointerQuery.matches &&
      !coarsePointerQuery.matches &&
      !reducedMotionQuery.matches &&
      window.innerWidth >= 768 &&
      !(navigator.maxTouchPoints > 0 && !finePointerQuery.matches)
    );
  }

  const landedOnHome = (() => {
    const p = (window.location.hash || "#/").replace(/^#/, "") || "/";
    return p === "/" || p === "/services" || p === "/pricing" || p === "/about" || p === "/visit";
  })();

  let currentRoute = "";
  let postLoginRedirect = "#/account";
  let lastScrollY = window.scrollY;
  let homeEffectsActive = false;
  let rafId = null;
  let grainTimer = null;
  let preloaderStarted = false;
  let preloaderFinished = false;
  let lastFocusBeforeDrawer = null;

  // Navigation history stack with per-entry scroll position snapshot
  const navHistoryStack = [];
  let activeHistoryIdx = 0;
  let activeHash = window.location.hash || "#/";
  let initialRouteResolved = false;

  try {
    if (!window.history.state || typeof window.history.state.hc !== "number") {
      window.history.replaceState({ hc: 0 }, "", window.location.href);
    } else {
      activeHistoryIdx = window.history.state.hc;
    }
  } catch { }

  // Frame caches (v1/b1 -> v2/b2 LRU ImageBitmap cache for hero; dismantle sequence for wheel section)
  let frameLoadedTick = 0;
  let heroScrollTrigger = null;
  let dismantleScrollTrigger = null;
  const heroCache = {
    map: new Map(), // index -> { bmp, lastUsed }
    inFlight: new Set(),
    failed: new Set(),
    pinned: new Set(),
    activeLoads: 0,
    pendingQueue: [],
    focusIdx: 0
  };
  // Authentic right-side standing pylon signboard (real hunterz-logo.png + crisp service plaques)
  const heroAuthenticPylon = new Image();
  heroAuthenticPylon.decoding = "async";
  heroAuthenticPylon.onload = () => {
    frameLoadedTick++;
  };
  heroAuthenticPylon.src = "assets/images/hunterz-pylon-authentic.png?v=20261228a";
  const framePool = {
    isMobile: window.innerWidth < CFG.frames.mobileBreakpoint,
    dismantle: new Array(CFG.frames.dismantle.count),
    dismantleLoaded: new Array(CFG.frames.dismantle.count).fill(false),
    dismantleFailed: new Array(CFG.frames.dismantle.count).fill(false),
    streamingStarted: false
  };

  function getHeroMaxCacheSize() {
    return window.innerWidth < CFG.frames.mobileBreakpoint ? 44 : 88;
  }

  function getHeroDecodeWidth() {
    if (window.innerWidth < CFG.frames.mobileBreakpoint) return 960;
    return Math.min(1680, Math.round(window.innerWidth * Math.min(window.devicePixelRatio || 1, 1.5)));
  }

  function buildHeroPinnedAnchors() {
    heroCache.pinned.clear();
    const total = CFG.frames.hero.count;
    const n1 = CFG.frames.hero.clips[0].count;
    const b1End = CFG.frames.hero.b1ActiveEnd || (n1 - 1);
    const bridge = CFG.frames.hero.bridgeFrames || 18;
    const b1BridgeStart = b1End - bridge;
    const pullBackEndB2 = CFG.frames.hero.pullBackEndB2 || 64;
    const pin = (idx) => {
      if (idx >= 0 && idx < total) heroCache.pinned.add(idx);
    };
    // Opening frames, dense closed-shutter seam, pull-back end, and closing hero frame
    for (let i = 0; i <= 5; i++) pin(i);
    for (let i = b1BridgeStart; i <= b1End; i += 2) pin(i);
    pin(b1BridgeStart);
    pin(b1End);
    for (let i = n1; i <= n1 + bridge + 4; i += 2) pin(i);
    pin(n1);
    pin(n1 + bridge);
    pin(n1 + pullBackEndB2);
    pin(total - 1);
    // Evenly spaced anchors across both videos (guarantees zero blank frames during fast jumps)
    for (let i = 0; i < total; i += 24) pin(i);
  }
  buildHeroPinnedAnchors();

  function clearHeroCache() {
    heroCache.map.forEach((entry) => {
      if (entry && entry.bmp && typeof entry.bmp.close === "function") {
        try { entry.bmp.close(); } catch { }
      }
    });
    heroCache.map.clear();
    heroCache.inFlight.clear();
    heroCache.failed.clear();
    heroCache.pendingQueue.length = 0;
  }

  function evictDistantHeroFrames(focusIdx) {
    const maxEntries = getHeroMaxCacheSize();
    if (heroCache.map.size <= maxEntries) return;
    const candidates = [];
    heroCache.map.forEach((entry, idx) => {
      if (!heroCache.pinned.has(idx)) {
        candidates.push({ idx, dist: Math.abs(idx - focusIdx), lastUsed: entry.lastUsed });
      }
    });
    candidates.sort((a, b) => (b.dist - a.dist) || (a.lastUsed - b.lastUsed));
    let i = 0;
    while (heroCache.map.size > maxEntries && i < candidates.length) {
      const victimIdx = candidates[i++].idx;
      const entry = heroCache.map.get(victimIdx);
      if (entry && entry.bmp && typeof entry.bmp.close === "function") {
        try { entry.bmp.close(); } catch { }
      }
      heroCache.map.delete(victimIdx);
    }
  }

  function loadHeroFrame(index) {
    const total = CFG.frames.hero.count;
    if (index < 0 || index >= total) return Promise.resolve();
    const existing = heroCache.map.get(index);
    if (existing) {
      existing.lastUsed = performance.now();
      return Promise.resolve();
    }
    if (heroCache.inFlight.has(index)) return Promise.resolve();
    if (heroCache.failed.has(index)) return Promise.resolve();
    heroCache.inFlight.add(index);

    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.src = getFrameUrl("hero", index);

      const store = (bmp) => {
        heroCache.inFlight.delete(index);
        heroCache.map.set(index, { bmp, lastUsed: performance.now() });
        frameLoadedTick++;
        evictDistantHeroFrames(heroCache.focusIdx);
        resolve();
      };

      img.onload = () => {
        const targetW = getHeroDecodeWidth();
        if (typeof createImageBitmap === "function" && img.naturalWidth > targetW) {
          createImageBitmap(img, { resizeWidth: targetW, resizeQuality: "high" })
            .then((bmp) => store(bmp))
            .catch(() => store(img));
        } else if (typeof img.decode === "function") {
          img.decode().then(() => store(img)).catch(() => store(img));
        } else {
          store(img);
        }
      };
      img.onerror = () => {
        heroCache.inFlight.delete(index);
        heroCache.failed.add(index);
        resolve();
      };
    });
  }

  function pumpHeroPrefetchQueue() {
    const maxConc = window.innerWidth < CFG.frames.mobileBreakpoint ? 4 : 6;
    while (heroCache.activeLoads < maxConc && heroCache.pendingQueue.length > 0) {
      const idx = heroCache.pendingQueue.shift();
      if (heroCache.map.has(idx) || heroCache.inFlight.has(idx) || heroCache.failed.has(idx)) continue;
      heroCache.activeLoads++;
      loadHeroFrame(idx).finally(() => {
        heroCache.activeLoads--;
        pumpHeroPrefetchQueue();
      });
    }
  }

  function prefetchHeroWindow(centerIdx) {
    const total = CFG.frames.hero.count;
    const n1 = CFG.frames.hero.clips[0].count;
    const b1End = CFG.frames.hero.b1ActiveEnd || (n1 - 1);
    const bridge = CFG.frames.hero.bridgeFrames || 18;
    const b1BridgeStart = b1End - bridge;
    heroCache.focusIdx = centerIdx;

    const back = window.innerWidth < CFG.frames.mobileBreakpoint ? 8 : 12;
    const fwd = window.innerWidth < CFG.frames.mobileBreakpoint ? 16 : 26;
    const start = Math.max(0, centerIdx - back);
    const end = Math.min(total - 1, centerIdx + fwd);

    const wanted = [];
    for (let i = start; i <= end; i++) {
      if (!heroCache.map.has(i) && !heroCache.inFlight.has(i) && !heroCache.failed.has(i)) wanted.push(i);
    }
    // Warm shutter-bridge counterpart frames generously when approaching the v1 -> v2 seam
    if (centerIdx >= b1BridgeStart - 24 && centerIdx <= n1 + bridge + 24) {
      for (let i = Math.max(0, b1BridgeStart - 4); i <= b1End; i++) {
        if (!heroCache.map.has(i) && !heroCache.inFlight.has(i) && !heroCache.failed.has(i)) wanted.push(i);
      }
      for (let i = n1; i <= Math.min(total - 1, n1 + bridge + 16); i++) {
        if (!heroCache.map.has(i) && !heroCache.inFlight.has(i) && !heroCache.failed.has(i)) wanted.push(i);
      }
    }
    wanted.sort((a, b) => Math.abs(a - centerIdx) - Math.abs(b - centerIdx));
    heroCache.pendingQueue = Array.from(new Set(wanted));
    pumpHeroPrefetchQueue();
  }

  function findNearestHeroBitmap(targetIndex) {
    const direct = heroCache.map.get(targetIndex);
    if (direct) {
      direct.lastUsed = performance.now();
      return { bmp: direct.bmp, exact: true };
    }
    const total = CFG.frames.hero.count;
    for (let offset = 1; offset < total; offset++) {
      const prev = targetIndex - offset;
      if (prev >= 0 && heroCache.map.has(prev)) {
        const e = heroCache.map.get(prev);
        e.lastUsed = performance.now();
        return { bmp: e.bmp, exact: false };
      }
      const next = targetIndex + offset;
      if (next < total && heroCache.map.has(next)) {
        const e = heroCache.map.get(next);
        e.lastUsed = performance.now();
        return { bmp: e.bmp, exact: false };
      }
    }
    return { bmp: null, exact: false };
  }

  // ---- Utilities ----
  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /** Shared authentic Hunterz Car Accessories logo markup across all routes/components. */
  function renderBrandLogoHtml(variant = "default", extraClass = "") {
    const cls = ["hz-logo", `hz-logo--${variant}`, extraClass].filter(Boolean).join(" ");
    const lazyAttr = variant === "footer" ? ' loading="lazy"' : ' decoding="sync"';
    return `<img src="${escapeHtml(CFG.brand.logoPath)}" alt="Hunterz Car Accessories" class="${escapeHtml(cls)}" width="146" height="114"${lazyAttr} />`;
  }

  /** Price rendered as a glossy chip; enquiry / not-applicable values get their own state. */
  function priceChipHtml(value) {
    const text = String(value == null ? "" : value);
    let cls = "price-chip";
    if (/not applicable/i.test(text)) cls += " is-dash";
    else if (/enquiry/i.test(text)) cls += " is-muted";
    return `<span class="${cls}">${escapeHtml(text)}</span>`;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function whatsappUrl(message) {
    const num = CFG.contact.whatsappNumber;
    const text = message ? "?text=" + encodeURIComponent(message) : "";
    return "https://wa.me/" + num + text;
  }

  function frameFileName(prefix, indexOneBased, pad, ext) {
    return prefix + String(indexOneBased).padStart(pad, "0") + "." + ext;
  }

  function getFrameUrl(kind, zeroIndex) {
    const spec = CFG.frames[kind];
    if (Array.isArray(spec.clips) && spec.clips.length) {
      let remaining = zeroIndex;
      for (let i = 0; i < spec.clips.length; i++) {
        const clip = spec.clips[i];
        if (remaining < clip.count) {
          return clip.dir + "/" + frameFileName(clip.prefix, remaining + 1, clip.pad, clip.ext);
        }
        remaining -= clip.count;
      }
      const lastClip = spec.clips[spec.clips.length - 1];
      return lastClip.dir + "/" + frameFileName(lastClip.prefix, lastClip.count, lastClip.pad, lastClip.ext);
    }
    const dir = framePool.isMobile ? spec.mobileDir : spec.desktopDir;
    return dir + "/" + frameFileName(spec.prefix, zeroIndex + 1, spec.pad, spec.ext);
  }

  function renderBackBarHtml(fallbackHash, rightHtml = "") {
    return `
      <div class="page-top-bar">
        <button type="button" class="page-back-btn" data-back-btn data-back-fallback="${escapeHtml(fallbackHash)}" aria-label="Go back">
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M13 8H3M3 8L7.5 3.5M3 8L7.5 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" />
          </svg>
          <span>BACK</span>
        </button>
        ${rightHtml}
      </div>
    `;
  }

  function goBackInRouter(fallbackHash) {
    if (navHistoryStack.length > 0 && activeHistoryIdx > 0) {
      window.history.back();
      return;
    }
    window.location.hash = fallbackHash || "#/shop";
  }

  function mediaSlotHtml({ src, alt, fallbackName, cls = "", lazy = true }) {
    const fileLabel = fallbackName || (src ? src.split("/").pop() : "IMAGE");
    return `
      <div class="media-slot ${cls}">
        <img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" ${lazy ? 'loading="lazy"' : ""}
             onerror="this.parentElement.classList.add('is-missing')" />
        <div class="media-fallback">
          <span class="media-fallback-tag">IMAGE PENDING</span>
          <span class="media-fallback-name">${escapeHtml(fileLabel)}</span>
        </div>
      </div>
    `;
  }

  function syncFrameResolutionForViewport() {
    const mobileNow = window.innerWidth < CFG.frames.mobileBreakpoint;
    if (framePool.isMobile === mobileNow) return;
    framePool.isMobile = mobileNow;
    clearHeroCache();
    // f1/ is shared across desktop and mobile, so preserve loaded dismantle frames
    framePool.streamingStarted = false;
    if (currentRoute === "home") {
      startFramePreloading(false);
    }
  }

  function updateMotionClasses() {
    document.body.classList.toggle("reduced-motion", reducedMotionQuery.matches);
    document.body.classList.toggle("has-fine-cursor", canUseCustomCursor());
  }

  // ---- Minimal Circular Custom Cursor (desktop fine-pointer only) ----
  function initCustomCursor() {
    const cursorEl = document.getElementById("hz-cursor");
    if (!cursorEl) return;
    const ringEl = cursorEl.querySelector(".hz-cursor-ring");
    const dotEl = cursorEl.querySelector(".hz-cursor-dot");
    if (!ringEl || !dotEl) return;

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let hasMoved = false;
    let insideWin = true;
    let overNativeOnly = false;
    let isHoveringInteractive = false;
    let cursorRaf = null;
    let clickPulseTimer = null;
    let lastTs = performance.now();

    const INTERACTIVE_SEL =
      'a, button:not(:disabled), [role="button"]:not([aria-disabled="true"]), summary, .service-slide, .booking-pkg-card, .booking-size-btn, .product-card-link, .hairline-row, .page-back-btn, .floating-home, .callout-card-btn, .callout-dot-btn, label[for], input[type="submit"]:not(:disabled), input[type="button"]:not(:disabled), input[type="checkbox"]:not(:disabled), input[type="radio"]:not(:disabled), [data-cursor]';

    function isNativeCursorControl(el) {
      if (!el || el.nodeType !== 1) return false;
      if (el.closest('button:disabled, input:disabled, [aria-disabled="true"]')) return true;
      const tag = el.tagName;
      if (tag === "TEXTAREA" || tag === "SELECT") return true;
      if (tag === "INPUT") {
        const t = (el.getAttribute("type") || "text").toLowerCase();
        return ["text", "email", "tel", "password", "number", "search", "url"].includes(t);
      }
      return Boolean(el.closest('[contenteditable="true"]'));
    }

    function applyDotPosition() {
      dotEl.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
    }

    function applyRingPosition() {
      ringEl.style.transform = `translate3d(${ringX.toFixed(2)}px, ${ringY.toFixed(2)}px, 0) translate(-50%, -50%)`;
    }

    function syncVisibility() {
      const enabled = canUseCustomCursor();
      cursorEl.classList.toggle("is-visible", enabled && hasMoved && insideWin);
      cursorEl.classList.toggle("is-native-hidden", enabled && overNativeOnly);
      cursorEl.classList.toggle("is-hover", enabled && isHoveringInteractive && !overNativeOnly);
    }

    function tickCursor(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (!canUseCustomCursor() || !hasMoved || !insideWin) {
        cursorRaf = null;
        return;
      }

      const ease = 1 - Math.exp(-16 * dt);
      ringX += (mouseX - ringX) * ease;
      ringY += (mouseY - ringY) * ease;

      const settled = Math.abs(mouseX - ringX) < 0.15 && Math.abs(mouseY - ringY) < 0.15;
      if (settled) {
        ringX = mouseX;
        ringY = mouseY;
      }
      applyRingPosition();

      if (!settled) {
        cursorRaf = requestAnimationFrame(tickCursor);
      } else {
        cursorRaf = null;
      }
    }

    function ensureCursorLoop() {
      if (cursorRaf === null && canUseCustomCursor() && hasMoved && insideWin) {
        lastTs = performance.now();
        cursorRaf = requestAnimationFrame(tickCursor);
      }
    }

    window.addEventListener(
      "pointermove",
      (ev) => {
        if (!canUseCustomCursor()) return;
        if (ev.pointerType && ev.pointerType !== "mouse" && ev.pointerType !== "pen") return;

        mouseX = ev.clientX;
        mouseY = ev.clientY;
        insideWin = true;
        if (!hasMoved) {
          hasMoved = true;
          ringX = mouseX;
          ringY = mouseY;
          applyRingPosition();
        }
        applyDotPosition();

        const targetEl = ev.target && ev.target.nodeType === 1 ? ev.target : null;
        overNativeOnly = isNativeCursorControl(targetEl);
        isHoveringInteractive = Boolean(targetEl && !overNativeOnly && targetEl.closest(INTERACTIVE_SEL));
        syncVisibility();
        ensureCursorLoop();
      },
      { passive: true }
    );

    window.addEventListener(
      "pointerdown",
      (ev) => {
        if (!canUseCustomCursor()) return;
        if (ev.pointerType && ev.pointerType !== "mouse" && ev.pointerType !== "pen") return;
        cursorEl.classList.add("is-clicking");
        clearTimeout(clickPulseTimer);
        clickPulseTimer = window.setTimeout(() => {
          cursorEl.classList.remove("is-clicking");
        }, 180);
      },
      { passive: true }
    );

    window.addEventListener(
      "pointerup",
      () => {
        if (!cursorEl.classList.contains("is-clicking")) return;
        clearTimeout(clickPulseTimer);
        clickPulseTimer = window.setTimeout(() => {
          cursorEl.classList.remove("is-clicking");
        }, 90);
      },
      { passive: true }
    );

    document.addEventListener(
      "mouseleave",
      () => {
        insideWin = false;
        syncVisibility();
      },
      { passive: true }
    );

    window.addEventListener(
      "blur",
      () => {
        insideWin = false;
        cursorEl.classList.remove("is-clicking");
        syncVisibility();
      },
      { passive: true }
    );

    const onCapChange = () => {
      updateMotionClasses();
      if (!canUseCustomCursor() && cursorRaf !== null) {
        cancelAnimationFrame(cursorRaf);
        cursorRaf = null;
      }
      syncVisibility();
    };
    finePointerQuery.addEventListener("change", onCapChange);
    coarsePointerQuery.addEventListener("change", onCapChange);
    reducedMotionQuery.addEventListener("change", onCapChange);
    window.addEventListener("resize", onCapChange, { passive: true });
  }

  // ---- Chrome Initialization (Footer, Contact, Badges) ----
  function syncGlobalChrome() {
    const addr = CFG.contact.address;
    const footerAddr = document.getElementById("footer-address");
    const mobileAddr = document.getElementById("mobile-menu-addr");
    const footerPhone = document.getElementById("footer-phone");
    const footerEmail = document.getElementById("footer-email");
    const footerHours = document.getElementById("footer-hours");
    const footerCopy = document.getElementById("footer-copyright");
    const floatingWa = document.getElementById("floating-wa");

    if (footerAddr) footerAddr.textContent = addr;
    if (mobileAddr) mobileAddr.textContent = addr;
    if (footerPhone) {
      footerPhone.textContent = CFG.contact.phoneDisplay;
      footerPhone.href = "tel:" + CFG.contact.phoneTel;
    }
    if (footerEmail) {
      footerEmail.textContent = CFG.contact.email;
      footerEmail.href = "mailto:" + CFG.contact.email;
    }
    if (footerHours) footerHours.textContent = CFG.contact.hours;
    if (footerCopy) footerCopy.textContent = CFG.brand.copyright;
    if (floatingWa) {
      floatingWa.href = whatsappUrl("Hi Hunterz Car Accessories, I have a question about upgrades/accessories.");
    }

    updateAuthLinks();
    updateCartBadges();
  }

  function updateAuthLinks() {
    const user = STORE.auth.getUser();
    const avatarSvg = navAuthLink ? navAuthLink.querySelector(".nav-avatar-svg") : null;
    const avatarInitial = navAuthLink ? navAuthLink.querySelector(".nav-avatar-initial") : null;

    if (user) {
      const firstName = user.name.split(/\s+/)[0] || "Account";
      const initial = firstName.charAt(0).toUpperCase() || "A";
      if (navAuthLink) {
        navAuthLink.classList.add("is-authenticated");
        navAuthLink.href = "#/account";
        navAuthLink.setAttribute("aria-label", firstName + " Account");
        navAuthLink.setAttribute("title", firstName + " · Account");
        if (avatarSvg) avatarSvg.hidden = true;
        if (avatarInitial) {
          avatarInitial.textContent = initial;
          avatarInitial.hidden = false;
        }
      }
      if (mobileMenuAuthLink) {
        mobileMenuAuthLink.textContent = firstName.toUpperCase() + " · ACCOUNT";
        mobileMenuAuthLink.href = "#/account";
      }
      if (footerAuthLink) {
        footerAuthLink.textContent = "Account (" + firstName + ")";
        footerAuthLink.href = "#/account";
      }
    } else {
      if (navAuthLink) {
        navAuthLink.classList.remove("is-authenticated");
        navAuthLink.href = "#/login";
        navAuthLink.setAttribute("aria-label", "Login or register");
        navAuthLink.setAttribute("title", "Login");
        if (avatarSvg) avatarSvg.hidden = false;
        if (avatarInitial) {
          avatarInitial.textContent = "";
          avatarInitial.hidden = true;
        }
      }
      if (mobileMenuAuthLink) {
        mobileMenuAuthLink.textContent = "LOGIN";
        mobileMenuAuthLink.href = "#/login";
      }
      if (footerAuthLink) {
        footerAuthLink.textContent = "Login";
        footerAuthLink.href = "#/login";
      }
    }
  }

  function updateCartBadges() {
    const count = STORE.getCartCount();
    if (navCartCount) navCartCount.textContent = String(count);
    if (mobileMenuCartCount) mobileMenuCartCount.textContent = String(count);
  }

  let cartAnimTimer = null;
  function triggerCartTruckAnimation() {
    if (!navCartBtn || reducedMotionQuery.matches) return;
    navCartBtn.classList.remove("is-truck-animating");
    void navCartBtn.offsetWidth;
    navCartBtn.classList.add("is-truck-animating");
    clearTimeout(cartAnimTimer);
    cartAnimTimer = window.setTimeout(() => {
      navCartBtn.classList.remove("is-truck-animating");
    }, 820);
  }

  // ---- Unified Smooth Inertia Wheel Scrolling (Desktop) ----
  let smoothTargetY = window.scrollY;
  let smoothCurrentY = window.scrollY;
  let smoothRafId = null;
  let smoothActive = false;
  let lastSmoothTs = 0;
  let isProgrammaticScroll = false;

  function maxScrollY() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  function stopSmoothScroll(syncY) {
    if (smoothRafId !== null) {
      cancelAnimationFrame(smoothRafId);
      smoothRafId = null;
    }
    smoothActive = false;
    isProgrammaticScroll = false;
    const y = typeof syncY === "number" ? syncY : window.scrollY;
    smoothCurrentY = y;
    smoothTargetY = y;
  }

  function tickSmoothScroll(nowMs) {
    const dt = clamp((nowMs - lastSmoothTs) / 1000, 0.001, 0.05);
    lastSmoothTs = nowMs;
    const maxY = maxScrollY();
    smoothTargetY = clamp(smoothTargetY, 0, maxY);

    const ease = 1 - Math.exp(-9.5 * dt);
    const diff = smoothTargetY - smoothCurrentY;
    if (Math.abs(diff) < 0.35) {
      smoothCurrentY = smoothTargetY;
      isProgrammaticScroll = true;
      window.scrollTo(0, smoothCurrentY);
      isProgrammaticScroll = false;
      smoothRafId = null;
      smoothActive = false;
      return;
    }

    smoothCurrentY += diff * ease;
    isProgrammaticScroll = true;
    window.scrollTo(0, smoothCurrentY);
    isProgrammaticScroll = false;
    smoothRafId = requestAnimationFrame(tickSmoothScroll);
  }

  function smoothScrollToY(top) {
    const dest = clamp(top, 0, maxScrollY());
    if (reducedMotionQuery.matches) {
      stopSmoothScroll(dest);
      window.scrollTo(0, dest);
      return;
    }
    if (!smoothActive) {
      smoothCurrentY = window.scrollY;
      smoothActive = true;
    }
    smoothTargetY = dest;
    if (smoothRafId === null) {
      lastSmoothTs = performance.now();
      smoothRafId = requestAnimationFrame(tickSmoothScroll);
    }
  }

  function initSmoothScroll() {
    window.addEventListener(
      "wheel",
      (e) => {
        if (reducedMotionQuery.matches) return;
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (document.body.classList.contains("drawer-open") || document.body.classList.contains("menu-open")) return;
        const target = e.target && e.target.nodeType === 1 ? e.target : null;
        if (target && target.closest(".cart-drawer, .booking-drawer, .mobile-menu, textarea, select, [data-native-scroll]")) {
          return;
        }
        if (Math.abs(e.deltaY) < 0.1 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

        let delta = e.deltaY;
        if (e.deltaMode === 1) delta *= 28;
        else if (e.deltaMode === 2) delta *= window.innerHeight * 0.85;

        const maxY = maxScrollY();
        if (maxY <= 0) return;

        if (!smoothActive) {
          smoothCurrentY = window.scrollY;
          smoothTargetY = window.scrollY;
        }
        const nextTarget = clamp(smoothTargetY + delta, 0, maxY);
        if (nextTarget === smoothTargetY && (nextTarget === 0 || nextTarget === maxY)) return;

        e.preventDefault();
        smoothTargetY = nextTarget;
        smoothActive = true;
        if (smoothRafId === null) {
          lastSmoothTs = performance.now();
          smoothRafId = requestAnimationFrame(tickSmoothScroll);
        }
      },
      { passive: false }
    );

    window.addEventListener(
      "scroll",
      () => {
        if (isProgrammaticScroll) return;
        if (smoothActive && Math.abs(window.scrollY - smoothCurrentY) > 2) {
          stopSmoothScroll(window.scrollY);
        }
      },
      { passive: true }
    );

    window.addEventListener(
      "resize",
      () => {
        smoothTargetY = clamp(smoothTargetY, 0, maxScrollY());
        smoothCurrentY = window.scrollY;
      },
      { passive: true }
    );
  }

  function scrollToWithNavOffset(el) {
    if (!el) return;
    const navH = navEl ? navEl.offsetHeight : 76;
    const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - navH - 12);
    smoothScrollToY(top);
  }

  // ---- Preloader & Interleaved Frame Streaming (f1 hero + dismantle wheel) ----
  function loadSingleFrame(kind, index) {
    return new Promise((resolve) => {
      if (kind === "hero" && framePool.heroLoaded[index]) return resolve();
      if (kind === "dismantle" && framePool.dismantleLoaded[index]) return resolve();
      if (kind === "dismantle" && framePool.dismantleFailed[index]) return resolve();

      const img = new Image();
      img.decoding = "async";
      img.src = getFrameUrl(kind, index);

      const finish = () => {
        const markReady = () => {
          if (kind === "hero") {
            framePool.hero[index] = img;
            framePool.heroLoaded[index] = true;
          } else {
            framePool.dismantle[index] = img;
            framePool.dismantleLoaded[index] = true;
          }
          frameLoadedTick++;
          resolve();
        };

        if (typeof img.decode === "function") {
          img.decode().then(markReady).catch(markReady);
        } else {
          markReady();
        }
      };

      img.onload = finish;
      img.onerror = () => {
        if (kind === "dismantle") framePool.dismantleFailed[index] = true;
        resolve();
      };
    });
  }

  async function runQueuedLoads(tasks, concurrency = 6) {
    let cursor = 0;
    async function worker() {
      while (cursor < tasks.length) {
        const current = cursor++;
        await tasks[current]();
      }
    }
    const workers = [];
    for (let i = 0; i < Math.min(concurrency, tasks.length); i++) {
      workers.push(worker());
    }
    await Promise.all(workers);
  }

  const PRELOADER_PLAYBACK_RATE = 1.5;
  const PRELOADER_MIN_DISPLAY_MS = 2650;
  let initialPageRevealed = false;
  let siteReadyForReveal = false;
  let preloaderMinTimeElapsed = false;
  let preloaderVideoCleaned = false;
  let preloaderFallbackTimer = null;
  let preloaderMinTimer = null;
  let preloaderOuterSafetyTimer = null;
  let preloaderCleanupTimer = null;

  function showPreloaderFallback() {
    if (preloaderEl) preloaderEl.classList.add("is-fallback");
  }

  function clearPreloaderFallback() {
    if (preloaderFallbackTimer) {
      window.clearTimeout(preloaderFallbackTimer);
      preloaderFallbackTimer = null;
    }
    if (preloaderEl) preloaderEl.classList.remove("is-fallback");
  }

  function applyPreloaderRate() {
    if (!preloaderVideo) return;
    try {
      preloaderVideo.defaultPlaybackRate = PRELOADER_PLAYBACK_RATE;
      preloaderVideo.playbackRate = PRELOADER_PLAYBACK_RATE;
    } catch { }
  }

  function onPreloaderVideoReady() {
    clearPreloaderFallback();
    if (preloaderVideo) preloaderVideo.classList.add("is-ready");
    applyPreloaderRate();
  }

  function onPreloaderVideoEnded() {
    preloaderMinTimeElapsed = true;
    if (preloaderMinTimer) {
      window.clearTimeout(preloaderMinTimer);
      preloaderMinTimer = null;
    }
    if (!siteReadyForReveal && preloaderVideo) {
      // Hold cleanly on the assembled final HUNTERZ logo frame until site resources finish
      try { preloaderVideo.pause(); } catch { }
    }
    tryRevealInitialPage();
  }

  function cleanupPreloaderVideo() {
    if (preloaderVideoCleaned) return;
    preloaderVideoCleaned = true;
    if (preloaderFallbackTimer) {
      window.clearTimeout(preloaderFallbackTimer);
      preloaderFallbackTimer = null;
    }
    if (preloaderMinTimer) {
      window.clearTimeout(preloaderMinTimer);
      preloaderMinTimer = null;
    }
    if (preloaderOuterSafetyTimer) {
      window.clearTimeout(preloaderOuterSafetyTimer);
      preloaderOuterSafetyTimer = null;
    }
    if (preloaderCleanupTimer) {
      window.clearTimeout(preloaderCleanupTimer);
      preloaderCleanupTimer = null;
    }
    if (!preloaderVideo) return;
    preloaderVideo.removeEventListener("loadedmetadata", applyPreloaderRate);
    preloaderVideo.removeEventListener("loadeddata", onPreloaderVideoReady);
    preloaderVideo.removeEventListener("canplay", onPreloaderVideoReady);
    preloaderVideo.removeEventListener("playing", onPreloaderVideoReady);
    preloaderVideo.removeEventListener("ended", onPreloaderVideoEnded);
    preloaderVideo.removeEventListener("error", showPreloaderFallback);
    try {
      preloaderVideo.pause();
      preloaderVideo.removeAttribute("src");
      preloaderVideo.load();
    } catch { }
  }

  function tryRevealInitialPage() {
    if (siteReadyForReveal && preloaderMinTimeElapsed) {
      revealInitialPage();
    }
  }

  function markSiteReadyForReveal() {
    siteReadyForReveal = true;
    tryRevealInitialPage();
  }

  function initPreloaderVideo() {
    if (!preloaderEl) {
      preloaderMinTimeElapsed = true;
      tryRevealInitialPage();
      return;
    }
    // Never block the website indefinitely on slow networks or playback stalls
    preloaderOuterSafetyTimer = window.setTimeout(() => {
      siteReadyForReveal = true;
      preloaderMinTimeElapsed = true;
      revealInitialPage();
    }, 7500);

    if (!preloaderVideo || reducedMotionQuery.matches) {
      showPreloaderFallback();
      preloaderMinTimeElapsed = true;
      tryRevealInitialPage();
      return;
    }

    preloaderVideo.muted = true;
    preloaderVideo.playsInline = true;
    applyPreloaderRate();
    preloaderVideo.addEventListener("loadedmetadata", applyPreloaderRate);
    preloaderVideo.addEventListener("loadeddata", onPreloaderVideoReady);
    preloaderVideo.addEventListener("canplay", onPreloaderVideoReady);
    preloaderVideo.addEventListener("playing", onPreloaderVideoReady);
    preloaderVideo.addEventListener("ended", onPreloaderVideoEnded);
    preloaderVideo.addEventListener("error", showPreloaderFallback);

    preloaderMinTimer = window.setTimeout(() => {
      preloaderMinTimeElapsed = true;
      tryRevealInitialPage();
    }, PRELOADER_MIN_DISPLAY_MS);

    if (preloaderVideo.readyState >= 2) {
      onPreloaderVideoReady();
    } else {
      preloaderFallbackTimer = window.setTimeout(() => {
        if (!preloaderVideo || preloaderVideo.readyState < 2) {
          showPreloaderFallback();
        }
      }, 450);
    }

    try {
      const playPromise = preloaderVideo.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => showPreloaderFallback());
      }
    } catch {
      showPreloaderFallback();
    }
  }

  function revealInitialPage() {
    if (initialPageRevealed) return;
    initialPageRevealed = true;
    preloaderFinished = true;
    if (preloaderMinTimer) {
      window.clearTimeout(preloaderMinTimer);
      preloaderMinTimer = null;
    }
    if (preloaderOuterSafetyTimer) {
      window.clearTimeout(preloaderOuterSafetyTimer);
      preloaderOuterSafetyTimer = null;
    }
    document.documentElement.classList.remove("is-initial-loading");
    document.body.classList.remove("is-initial-loading");
    // Wait two paint frames so the hero/route renders visibly before fading out the video overlay
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (preloaderEl) preloaderEl.classList.add("is-hidden");
        preloaderCleanupTimer = window.setTimeout(cleanupPreloaderVideo, 550);
      });
    });
  }

  async function startFramePreloading(withOverlay) {
    if (framePool.streamingStarted) return;
    framePool.streamingStarted = true;

    const totalHero = CFG.frames.hero.count;
    const batchCount = Math.min(CFG.frames.preloadBatchHero || 16, totalHero);
    const seenHero = new Set();
    const initialHeroIndices = [];
    const addInitial = (idx) => {
      if (idx >= 0 && idx < totalHero && !seenHero.has(idx)) {
        seenHero.add(idx);
        initialHeroIndices.push(idx);
      }
    };

    // Phase A: opening frame first, then initial b1 sequence + evenly spaced anchors across v1 & v2
    addInitial(0);
    for (let i = 1; i < batchCount; i++) addInitial(i);
    for (let k = 1; k <= 10; k++) {
      addInitial(Math.round((k / 10) * (totalHero - 1)));
    }

    if (withOverlay && !preloaderStarted && !initialPageRevealed && !reducedMotionQuery.matches) {
      preloaderStarted = true;
      if (preloaderEl) preloaderEl.classList.remove("is-hidden");

      await loadHeroFrame(0);
      const restInit = initialHeroIndices.slice(1).map((idx) => () => loadHeroFrame(idx));
      await Promise.race([
        runQueuedLoads(restInit, 6),
        new Promise((resolve) => window.setTimeout(resolve, 5500))
      ]);
      markSiteReadyForReveal();
    } else {
      await loadHeroFrame(0);
      markSiteReadyForReveal();
      await runQueuedLoads(initialHeroIndices.slice(1).map((idx) => () => loadHeroFrame(idx)), 6);
    }

    // Phase B: finish loading pinned anchors (including shutter bridge) + warm dismantle frames
    const pinnedTasks = Array.from(heroCache.pinned)
      .filter((idx) => !heroCache.map.has(idx))
      .map((idx) => () => loadHeroFrame(idx));

    const totalDis = CFG.frames.dismantle.count;
    const seenDis = new Set();
    const dismantleTasks = [];
    const queueDis = (idx) => {
      if (idx >= 0 && idx < totalDis && !seenDis.has(idx)) {
        seenDis.add(idx);
        dismantleTasks.push(() => loadSingleFrame("dismantle", idx));
      }
    };
    queueDis(0);
    [16, 8, 4, 2, 1].forEach((stride) => {
      for (let i = 0; i < totalDis; i += stride) queueDis(i);
    });
    queueDis(totalDis - 1);

    prefetchHeroWindow(0);
    await Promise.all([runQueuedLoads(pinnedTasks, 4), runQueuedLoads(dismantleTasks, 6)]);
  }

  let dismantlePrefetchActive = false;
  function prefetchDismantleWindow(centerIdx) {
    if (dismantlePrefetchActive) return;
    const total = CFG.frames.dismantle.count;
    const start = Math.max(0, centerIdx - 6);
    const end = Math.min(total - 1, centerIdx + 12);
    const tasks = [];
    for (let i = start; i <= end; i++) {
      if (!framePool.dismantleLoaded[i] && !framePool.dismantleFailed[i]) {
        tasks.push(() => loadSingleFrame("dismantle", i));
      }
    }
    if (!tasks.length) return;
    dismantlePrefetchActive = true;
    runQueuedLoads(tasks, 4).finally(() => {
      dismantlePrefetchActive = false;
    });
  }

  function findNearestLoadedImage(kind, targetIndex) {
    const arr = kind === "hero" ? framePool.hero : framePool.dismantle;
    const loaded = kind === "hero" ? framePool.heroLoaded : framePool.dismantleLoaded;
    if (loaded[targetIndex] && arr[targetIndex]) return arr[targetIndex];
    for (let offset = 1; offset < arr.length; offset++) {
      const prev = targetIndex - offset;
      if (prev >= 0 && loaded[prev] && arr[prev]) return arr[prev];
      const next = targetIndex + offset;
      if (next < arr.length && loaded[next] && arr[next]) return arr[next];
    }
    return null;
  }

  function smoothstep01(t) {
    const c = clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
  }

  function smootherstep01(t) {
    const c = clamp(t, 0, 1);
    return c * c * c * (c * (c * 6 - 15) + 10);
  }

  // Sub-pixel measured pylon tracking keyframes (shield center relative to b2/001)
  const PYLON_BASE = {
    nx: 1698 / 1920,
    ny: 200 / 1080,
    nw: 198 / 1920,
    nh: 468 / 1080,
    cx: 0.92636,
    cy: 0.23527
  };
  const B2_PYLON_KEYS = [
    [0, 0.0, 0.0, 1.0],
    [24, 0.00029, -0.00023, 1.0],
    [49, 0.00176, -0.00113, 1.0],
    [74, 0.00398, -0.00474, 1.0],
    [99, 0.00452, -0.00616, 1.0],
    [124, 0.00344, -0.00632, 1.0],
    [149, 0.00339, -0.00666, 1.0],
    [174, 0.00315, -0.00748, 1.0],
    [192, 0.00348, -0.00742, 1.0]
  ];
  const B1_PYLON_KEYS = [
    [0, 0.01200, -0.00267, 1.000],
    [4, 0.01299, -0.00314, 1.002],
    [9, 0.01405, -0.00481, 1.005],
    [14, 0.01620, -0.00701, 1.010],
    [19, 0.01900, -0.00952, 1.018],
    [24, 0.02300, -0.01186, 1.024],
    [29, 0.02800, -0.01525, 1.032],
    [34, 0.03292, -0.01765, 1.042],
    [39, 0.03822, -0.02460, 1.055],
    [44, 0.04326, -0.02993, 1.068],
    [49, 0.04907, -0.03566, 1.080],
    [54, 0.05568, -0.04108, 1.092],
    [59, 0.06200, -0.04600, 1.105]
  ];

  function interpPylonSpec(keys, frameIdx, alpha) {
    let a = keys[0];
    let b = keys[keys.length - 1];
    for (let i = 0; i < keys.length - 1; i++) {
      if (frameIdx >= keys[i][0] && frameIdx <= keys[i + 1][0]) {
        a = keys[i];
        b = keys[i + 1];
        break;
      }
    }
    const span = Math.max(1, b[0] - a[0]);
    const t = clamp((frameIdx - a[0]) / span, 0, 1);
    const dx = a[1] + (b[1] - a[1]) * t;
    const dy = a[2] + (b[2] - a[2]) * t;
    const sc = a[3] + (b[3] - a[3]) * t;
    // Scale around the orange shield center so the authentic logo & plaques stay locked
    const nw = PYLON_BASE.nw * sc;
    const nh = PYLON_BASE.nh * sc;
    const nx = PYLON_BASE.cx + dx - (PYLON_BASE.cx - PYLON_BASE.nx) * sc;
    const ny = PYLON_BASE.cy + dy - (PYLON_BASE.cy - PYLON_BASE.ny) * sc;
    return { nx, ny, nw, nh, alpha };
  }

  function computeB1PylonTransform(idx1) {
    if (idx1 >= 62) return null;
    const alpha = idx1 <= 50 ? 1.0 : 1.0 - smoothstep01((idx1 - 50) / 12);
    return interpPylonSpec(B1_PYLON_KEYS, idx1, alpha);
  }

  function computeB2PylonTransform(b2Local) {
    return interpPylonSpec(B2_PYLON_KEYS, b2Local, 1.0);
  }

  // Exact camera alignment mapping b2 (wide 1.0x) onto b1's zoomed-in shutter-closed framing
  const HERO_SEAM_CAM_KEYS = [
    [205, 1.4030, -0.1578, -0.3000],
    [214, 1.4350, -0.1703, -0.3222],
    [224, 1.4590, -0.1797, -0.3389],
    [232, 1.4765, -0.1885, -0.3510],
    [239, 1.4870, -0.1953, -0.3583]
  ];

  function interpSeamCamera(b1Float) {
    let a = HERO_SEAM_CAM_KEYS[0];
    let b = HERO_SEAM_CAM_KEYS[HERO_SEAM_CAM_KEYS.length - 1];
    for (let i = 0; i < HERO_SEAM_CAM_KEYS.length - 1; i++) {
      if (b1Float >= HERO_SEAM_CAM_KEYS[i][0] && b1Float <= HERO_SEAM_CAM_KEYS[i + 1][0]) {
        a = HERO_SEAM_CAM_KEYS[i];
        b = HERO_SEAM_CAM_KEYS[i + 1];
        break;
      }
    }
    const span = Math.max(1, b[0] - a[0]);
    const t = clamp((b1Float - a[0]) / span, 0, 1);
    return {
      S: a[1] + (b[1] - a[1]) * t,
      tx: a[2] + (b[2] - a[2]) * t,
      ty: a[3] + (b[3] - a[3]) * t
    };
  }

  function computeHeroBaseRect(W, H, sw, sh, isCompact, yAnchor = 0.25) {
    let drawW, drawH, drawX, drawY;
    if (isCompact) {
      const scale = Math.max(W / sw, H / sh);
      drawW = sw * scale;
      drawH = sh * scale;
      drawX = (W - drawW) * 0.5;
      drawY = (H - drawH) * 0.5;
    } else {
      const viewRatio = W / H;
      const imgRatio = sw / sh;
      if (viewRatio <= imgRatio) {
        const scale = H / sh;
        drawW = sw * scale;
        drawH = sh * scale;
        drawX = (W - drawW) * 0.5;
        drawY = (H - drawH) * 0.5;
      } else {
        // Full-bleed edge-to-edge width with gentle ultrawide proportion guard (<= 1.075x)
        // so both the native HUNTERZ canopy and Fortuner remain visible with zero side bars.
        drawW = W;
        const aspectGuard = viewRatio > 2.08 ? Math.min(1.075, viewRatio / 2.08) : 1.0;
        drawH = Math.max(H, drawW / (imgRatio * aspectGuard));
        drawX = (W - drawW) * 0.5;
        drawY = (H - drawH) * clamp(yAnchor, 0, 1);
      }
    }
    return { drawX, drawY, drawW, drawH };
  }

  function applySeamCameraRect(baseRect, cam) {
    return {
      drawX: baseRect.drawX + cam.tx * baseRect.drawW,
      drawY: baseRect.drawY + cam.ty * baseRect.drawH,
      drawW: baseRect.drawW * cam.S,
      drawH: baseRect.drawH * cam.S
    };
  }

  function drawHeroLayerRect(ctx, bmp, W, H, rect, alpha, pylonSpec = null) {
    if (!bmp || !rect) return;
    const { drawX, drawY, drawW, drawH } = rect;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(bmp, drawX, drawY, drawW, drawH);

    // Draw crisp authentic standing pylon logo + service plaques locked to pylon keyframes
    if (
      pylonSpec &&
      pylonSpec.alpha > 0.01 &&
      heroAuthenticPylon.complete &&
      heroAuthenticPylon.naturalWidth > 0
    ) {
      ctx.globalAlpha = alpha * pylonSpec.alpha;
      ctx.drawImage(
        heroAuthenticPylon,
        drawX + pylonSpec.nx * drawW,
        drawY + pylonSpec.ny * drawH,
        pylonSpec.nw * drawW,
        pylonSpec.nh * drawH
      );
    }
    ctx.restore();

    if (alpha > 0.55) {
      removeCornerSparkle(ctx, drawX, drawY, drawW, drawH, W, H);
    }
  }

  function getBitmapDims(bmp) {
    return {
      sw: bmp.width || bmp.naturalWidth || bmp.videoWidth || 16,
      sh: bmp.height || bmp.naturalHeight || bmp.videoHeight || 9
    };
  }

  function renderHeroTimeline(canvas, timelinePos) {
    if (!canvas) return { exact: false, key: "none" };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return { exact: false, key: "empty" };
    const W = Math.max(1, Math.round(rect.width * dpr));
    const H = Math.max(1, Math.round(rect.height * dpr));

    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return { exact: false, key: "noctx" };

    const isCompact =
      window.innerWidth < 768 ||
      (window.innerWidth <= 1024 && window.innerHeight > window.innerWidth);
    const n1 = CFG.frames.hero.clips[0].count; // 240 (b1 / v1)
    const n2 = CFG.frames.hero.clips[1].count; // 193 (b2 / v2)
    const b1End = CFG.frames.hero.b1ActiveEnd || 232;
    const bridge = CFG.frames.hero.bridgeFrames || 18;
    const b1BridgeStart = b1End - bridge; // 214
    const pullBackEndB2 = CFG.frames.hero.pullBackEndB2 || 64;
    const totalSpan = b1BridgeStart + (n2 - 1); // 406
    const t = clamp(timelinePos, 0, 1) * totalSpan;

    ctx.fillStyle = "#0A0B0D";
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    if (t < b1BridgeStart) {
      // Phase 1: Video 1 (v1 / b1) solo — approach, enter, shutter closes completely
      const idx1 = clamp(Math.round(t), 0, b1BridgeStart);
      prefetchHeroWindow(idx1);
      const res1 = findNearestHeroBitmap(idx1);
      const yAnchor1 = 0.0 + smoothstep01((t - 16) / 140) * 0.44;
      const pylon1 = computeB1PylonTransform(idx1);
      if (res1.bmp) {
        const d1 = getBitmapDims(res1.bmp);
        const r1 = computeHeroBaseRect(W, H, d1.sw, d1.sh, isCompact, yAnchor1);
        drawHeroLayerRect(ctx, res1.bmp, W, H, r1, 1.0, pylon1);
      }
      return { exact: res1.exact, key: `v1:${idx1}` };
    } else if (t <= b1End) {
      // Phase 2: Pixel-locked closed-shutter match-dissolve (b1 214..232 -> b2 0..18)
      const local = clamp((t - b1BridgeStart) / Math.max(1, bridge), 0, 1);
      const blend = smootherstep01(local);
      const idx1 = clamp(Math.round(t), b1BridgeStart, b1End);
      const b2Local = clamp(Math.round(t - b1BridgeStart), 0, bridge);
      const idx2 = n1 + b2Local;
      prefetchHeroWindow(idx2);
      const res1 = findNearestHeroBitmap(idx1);
      const res2 = findNearestHeroBitmap(idx2);
      const cam = interpSeamCamera(t);
      const baseRect1 = computeHeroBaseRect(W, H, 16, 9, isCompact, 0.44);
      const rect2 = applySeamCameraRect(baseRect1, cam);
      if (res1.bmp) drawHeroLayerRect(ctx, res1.bmp, W, H, baseRect1, 1.0, null);
      if (res2.bmp) drawHeroLayerRect(ctx, res2.bmp, W, H, rect2, blend, computeB2PylonTransform(b2Local));
      return { exact: res1.exact && res2.exact, key: `b:${idx1}:${idx2}:${Math.round(local * 240)}` };
    } else {
      // Phase 3: Video 2 (v2 / b2) solo — C² smooth camera pull-back while shutter opens, then full wide exit
      const b2Float = clamp(t - b1BridgeStart, bridge, n2 - 1);
      const b2Local = clamp(Math.round(b2Float), bridge, n2 - 1);
      const idx2 = n1 + b2Local;
      prefetchHeroWindow(idx2);
      const res2 = findNearestHeroBitmap(idx2);
      const yAnchor2 = 0.0 + smoothstep01(b2Float / Math.max(1, n2 - 1)) * 0.16;
      const rectTarget = computeHeroBaseRect(W, H, 16, 9, isCompact, yAnchor2);
      if (b2Float < pullBackEndB2) {
        const baseAtEnd = computeHeroBaseRect(W, H, 16, 9, isCompact, 0.44);
        const rectStart = applySeamCameraRect(baseAtEnd, interpSeamCamera(b1End));
        const u = smootherstep01((b2Float - bridge) / Math.max(1, pullBackEndB2 - bridge));
        const rectDraw = {
          drawX: rectStart.drawX + (rectTarget.drawX - rectStart.drawX) * u,
          drawY: rectStart.drawY + (rectTarget.drawY - rectStart.drawY) * u,
          drawW: rectStart.drawW + (rectTarget.drawW - rectStart.drawW) * u,
          drawH: rectStart.drawH + (rectTarget.drawH - rectStart.drawH) * u
        };
        if (res2.bmp) drawHeroLayerRect(ctx, res2.bmp, W, H, rectDraw, 1.0, computeB2PylonTransform(b2Local));
        return { exact: res2.exact, key: `v2p:${idx2}:${Math.round(u * 360)}` };
      }
      if (res2.bmp) drawHeroLayerRect(ctx, res2.bmp, W, H, rectTarget, 1.0, computeB2PylonTransform(b2Local));
      return { exact: res2.exact, key: `v2:${idx2}` };
    }
  }

  // Localized bottom-right Gemini sparkle removal on rendered video frames
  function removeCornerSparkle(ctx, drawX, drawY, drawW, drawH, canvasW, canvasH) {
    if (drawW < 40 || drawH < 40) return;

    const px0 = Math.floor(drawX + drawW * 0.880);
    const py0 = Math.floor(drawY + drawH * 0.790);
    const px1 = Math.ceil(drawX + drawW * 0.931);
    const py1 = Math.ceil(drawY + drawH * 0.874);

    const x0 = Math.max(0, px0);
    const y0 = Math.max(0, py0);
    const x1 = Math.min(canvasW, px1);
    const y1 = Math.min(canvasH, py1);
    const pw = x1 - x0;
    const ph = y1 - y0;
    if (pw < 2 || ph < 2) return;

    const padX = Math.max(8, Math.round(pw * 0.4));
    const padY = Math.max(6, Math.round(ph * 0.3));
    const rx = Math.max(0, x0 - padX);
    const rxEnd = Math.min(canvasW, x1 + padX);
    const ry = Math.max(0, y0 - padY);
    const ryEnd = Math.min(canvasH, y1 + padY);
    const rw = rxEnd - rx;
    const rh = ryEnd - ry;

    const leftSpan = x0 - rx;
    const rightSpan = rxEnd - x1;
    const topSpan = y0 - ry;
    const bottomSpan = ryEnd - y1;
    if ((leftSpan < 2 && rightSpan < 2) || (topSpan < 2 && bottomSpan < 2)) return;

    const imgData = ctx.getImageData(rx, ry, rw, rh);
    const d = imgData.data;
    const localStartX = x0 - rx;
    const localEndX = x1 - rx;
    const localStartY = y0 - ry;
    const localEndY = y1 - ry;
    const cx = localStartX + pw * 0.5;
    const cy = localStartY + ph * 0.5;
    const halfW = Math.max(1, pw * 0.5);
    const halfH = Math.max(1, ph * 0.5);

    for (let ly = localStartY; ly < localEndY; ly++) {
      const rowOff = ly * rw * 4;
      const ny = Math.abs((ly + 0.5 - cy) / halfH);
      const envHalfX = Math.max(0, Math.floor(halfW * Math.pow(Math.max(0, 1.25 - Math.pow(ny, 0.82)), 1 / 0.82)));
      const cleanLeft = Math.max(0, Math.round(cx - envHalfX) - 1);
      const cleanRight = Math.min(rw - 1, Math.round(cx + envHalfX) + 1);

      for (let lx = localStartX; lx < localEndX; lx++) {
        const nx = Math.abs((lx + 0.5 - cx) / halfW);
        const starDist = Math.pow(nx, 0.82) + Math.pow(ny, 0.82);
        if (starDist >= 1.25) continue;

        const alpha = smoothstep01((1.25 - starDist) / 0.22);
        const envHalfY = Math.max(0, Math.floor(halfH * Math.pow(Math.max(0, 1.25 - Math.pow(nx, 0.82)), 1 / 0.82)));
        const cleanTop = Math.max(0, Math.round(cy - envHalfY) - 1);
        const cleanBottom = Math.min(rh - 1, Math.round(cy + envHalfY) + 1);

        const spanU = cleanRight > cleanLeft ? (lx - cleanLeft) / (cleanRight - cleanLeft) : 0.5;
        const spanV = cleanBottom > cleanTop ? (ly - cleanTop) / (cleanBottom - cleanTop) : 0.5;
        const outIdx = rowOff + lx * 4;

        const sampL = leftSpan >= 2 ? Math.max(0, cleanLeft - Math.min(leftSpan - 1, Math.max(0, lx - cleanLeft))) : cleanRight;
        const sampR = rightSpan >= 2 ? Math.min(rw - 1, cleanRight + Math.min(rightSpan - 1, Math.max(0, cleanRight - lx))) : cleanLeft;
        const sampT = topSpan >= 2 ? Math.max(0, cleanTop - Math.min(topSpan - 1, Math.max(0, ly - cleanTop))) : cleanBottom;
        const sampB = bottomSpan >= 2 ? Math.min(rh - 1, cleanBottom + Math.min(bottomSpan - 1, Math.max(0, cleanBottom - ly))) : cleanTop;

        const sLIdx = rowOff + sampL * 4;
        const sRIdx = rowOff + sampR * 4;
        const eLIdx = rowOff + cleanLeft * 4;
        const eRIdx = rowOff + cleanRight * 4;

        const sTIdx = (sampT * rw + lx) * 4;
        const sBIdx = (sampB * rw + lx) * 4;
        const eTIdx = (cleanTop * rw + lx) * 4;
        const eBIdx = (cleanBottom * rw + lx) * 4;

        for (let c = 0; c < 3; c++) {
          const hRecon = (d[sLIdx + c] * (1 - spanU) + d[sRIdx + c] * spanU) * 0.6 +
            (d[eLIdx + c] * (1 - spanU) + d[eRIdx + c] * spanU) * 0.4;
          const vRecon = (d[sTIdx + c] * (1 - spanV) + d[sBIdx + c] * spanV) * 0.6 +
            (d[eTIdx + c] * (1 - spanV) + d[eBIdx + c] * spanV) * 0.4;
          const recon = hRecon * 0.5 + vRecon * 0.5;
          d[outIdx + c] = Math.round(d[outIdx + c] * (1 - alpha) + recon * alpha);
        }
      }
    }

    ctx.putImageData(imgData, rx, ry);
  }

  function drawFrameToCanvas(canvas, img, dismantleProgress = 0) {
    if (!canvas || !img || !img.naturalWidth) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isDismantle = canvas.id === "dismantle-canvas";
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, targetW, targetH);

    const isPortrait = rect.height > rect.width;
    const isMobileCanvas = window.innerWidth < CFG.frames.mobileBreakpoint || isPortrait;
    const imgRatio = img.naturalWidth / img.naturalHeight;

    let drawW, drawH, drawX, drawY;
    if (isDismantle) {
      // c1/f1 LOOK CLOSER sequence: prominent framing, subtle orange showroom ambience & floor reflections
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const p = smoothstep01(dismantleProgress);
      if (isMobileCanvas) {
        const baseScale = Math.min(targetW / img.naturalWidth, targetH / img.naturalHeight);
        const zoom = 1.03 + p * 0.06;
        drawW = Math.round(img.naturalWidth * baseScale * zoom);
        drawH = Math.round(img.naturalHeight * baseScale * zoom);
        drawX = Math.round((targetW - drawW) / 2);
        drawY = Math.round(Math.min(0, (targetH - drawH) * (0.28 + 0.22 * p)));
      } else {
        const baseScale = Math.max(targetW / img.naturalWidth, targetH / img.naturalHeight);
        const zoom = 1.03 + p * 0.09;
        drawW = Math.round(img.naturalWidth * baseScale * zoom);
        drawH = Math.round(img.naturalHeight * baseScale * zoom);
        drawX = Math.round((targetW - drawW) / 2);
        drawY = Math.round(-drawH * (0.008 + 0.032 * p));
      }
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      removeCornerSparkle(ctx, drawX, drawY, drawW, drawH, targetW, targetH);

      ctx.save();
      // 1. Subtle grounded contact shadow strictly beneath the wheelbase as the car assembles
      const contactAlpha = smoothstep01((p - 0.42) / 0.48) * 0.34;
      if (contactAlpha > 0.005) {
        ctx.save();
        ctx.translate(drawX + drawW * 0.495, drawY + drawH * 0.568);
        ctx.rotate(-0.085);
        ctx.scale(1, 0.16);
        const shGrad = ctx.createRadialGradient(0, 0, drawW * 0.04, 0, 0, drawW * 0.27);
        shGrad.addColorStop(0, `rgba(0, 0, 0, ${contactAlpha.toFixed(3)})`);
        shGrad.addColorStop(0.65, `rgba(0, 0, 0, ${(contactAlpha * 0.45).toFixed(3)})`);
        shGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = shGrad;
        ctx.fillRect(-drawW * 0.35, -drawW * 0.35, drawW * 0.7, drawW * 0.7);
        ctx.restore();
      }

      // 2. Additive/screen showroom lighting & floor reflections (no darkening at borders)
      ctx.globalCompositeOperation = "screen";

      // Subtle burnt-orange ambient backlight behind the vehicle silhouette
      const rimCx = drawX + drawW * 0.50;
      const rimCy = drawY + drawH * 0.42;
      const rimR = drawW * 0.44;
      const rimGrad = ctx.createRadialGradient(rimCx, rimCy, drawW * 0.04, rimCx, rimCy, rimR);
      rimGrad.addColorStop(0, `rgba(240, 90, 0, ${(0.12 + p * 0.045).toFixed(3)})`);
      rimGrad.addColorStop(0.45, `rgba(204, 85, 0, ${(0.05 + p * 0.022).toFixed(3)})`);
      rimGrad.addColorStop(1, "rgba(204, 85, 0, 0)");
      ctx.fillStyle = rimGrad;
      ctx.fillRect(0, 0, targetW, targetH);

      // Subtle upper-right studio key warmth for depth
      const keyX = drawX + drawW * 0.75;
      const keyY = drawY + drawH * 0.16;
      const keyGrad = ctx.createRadialGradient(keyX, keyY, 0, keyX, keyY, drawW * 0.36);
      keyGrad.addColorStop(0, "rgba(255, 132, 46, 0.065)");
      keyGrad.addColorStop(0.55, "rgba(240, 90, 0, 0.02)");
      keyGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = keyGrad;
      ctx.fillRect(0, 0, targetW, targetH);

      // Realistic angled floor reflections beneath the car (metallic bounce + warm orange sheen)
      ctx.save();
      ctx.translate(drawX + drawW * 0.50, drawY + drawH * 0.645);
      ctx.rotate(-0.085);
      ctx.scale(1, 0.24);

      // Metallic silver/headlight floor bounce
      const specAlpha = 0.06 + p * 0.105;
      const specGrad = ctx.createRadialGradient(-drawW * 0.03, 0, 0, -drawW * 0.03, 0, drawW * 0.33);
      specGrad.addColorStop(0, `rgba(220, 228, 240, ${specAlpha.toFixed(3)})`);
      specGrad.addColorStop(0.48, `rgba(185, 198, 214, ${(specAlpha * 0.36).toFixed(3)})`);
      specGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = specGrad;
      ctx.fillRect(-drawW * 0.42, -drawW * 0.42, drawW * 0.84, drawW * 0.84);

      // Warm orange underbody reflection pool
      const floorOrange = 0.105 + p * 0.065;
      const fOrgGrad = ctx.createRadialGradient(-drawW * 0.02, drawW * 0.02, 0, -drawW * 0.02, drawW * 0.02, drawW * 0.37);
      fOrgGrad.addColorStop(0, `rgba(240, 90, 0, ${floorOrange.toFixed(3)})`);
      fOrgGrad.addColorStop(0.5, `rgba(204, 85, 0, ${(floorOrange * 0.32).toFixed(3)})`);
      fOrgGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = fOrgGrad;
      ctx.fillRect(-drawW * 0.46, -drawW * 0.46, drawW * 0.92, drawW * 0.92);

      // Crisp reflected showroom highlight streak along the polished floor
      const streakGrad = ctx.createLinearGradient(-drawW * 0.28, 0, drawW * 0.26, 0);
      streakGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
      streakGrad.addColorStop(0.32, `rgba(255, 148, 72, ${(0.08 + p * 0.07).toFixed(3)})`);
      streakGrad.addColorStop(0.54, `rgba(235, 240, 248, ${(0.08 + p * 0.06).toFixed(3)})`);
      streakGrad.addColorStop(0.78, `rgba(240, 90, 0, ${(0.06 + p * 0.05).toFixed(3)})`);
      streakGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = streakGrad;
      ctx.fillRect(-drawW * 0.28, -drawW * 0.022, drawW * 0.54, drawW * 0.044);
      ctx.restore();

      ctx.restore();
    } else if (!isPortrait) {
      // Hero landscape (desktop): full-bleed cover-fit edge-to-edge
      const boxRatio = targetW / targetH;
      if (boxRatio > imgRatio) {
        drawW = targetW;
        drawH = targetW / imgRatio;
      } else {
        drawH = targetH;
        drawW = targetH * imgRatio;
      }
      drawX = (targetW - drawW) / 2;
      drawY = (targetH - drawH) / 2;
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      removeCornerSparkle(ctx, drawX, drawY, drawW, drawH, targetW, targetH);
    } else {
      // Hero portrait (mobile): full 100% uncropped car cleanly scaled + feathered into warm studio glow & reflection
      ctx.clearRect(0, 0, targetW, targetH);

      drawW = Math.round(targetW * 1.22);
      drawH = Math.round(drawW / imgRatio);
      drawX = Math.round((targetW - drawW) / 2);
      drawY = Math.round(Math.max(138, targetH * 0.265));

      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      removeCornerSparkle(ctx, drawX, drawY, drawW, drawH, targetW, targetH);

      // Softly dissolve top and bottom edges of the 16:9 frame into transparency (zero box seams)
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";

      const topMaskH = Math.round(drawH * 0.22);
      const topMask = ctx.createLinearGradient(0, drawY - 1, 0, drawY + topMaskH);
      topMask.addColorStop(0, "rgba(0, 0, 0, 1)");
      topMask.addColorStop(0.35, "rgba(0, 0, 0, 0.72)");
      topMask.addColorStop(0.7, "rgba(0, 0, 0, 0.25)");
      topMask.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = topMask;
      ctx.fillRect(0, drawY - 1, targetW, topMaskH + 2);

      const botMaskH = Math.round(drawH * 0.20);
      const botMaskStart = drawY + drawH - botMaskH;
      const botMask = ctx.createLinearGradient(0, botMaskStart, 0, drawY + drawH + 1);
      botMask.addColorStop(0, "rgba(0, 0, 0, 0)");
      botMask.addColorStop(0.35, "rgba(0, 0, 0, 0.22)");
      botMask.addColorStop(0.7, "rgba(0, 0, 0, 0.70)");
      botMask.addColorStop(1, "rgba(0, 0, 0, 1)");
      ctx.fillStyle = botMask;
      ctx.fillRect(0, botMaskStart, targetW, botMaskH + 2);

      // Paint continuous studio atmosphere & wet floor ember glow behind the feathered car
      ctx.globalCompositeOperation = "destination-over";

      const floorGlowY = drawY + Math.round(drawH * 0.88);
      const floorSheen = ctx.createRadialGradient(
        targetW * 0.5,
        floorGlowY,
        targetW * 0.04,
        targetW * 0.5,
        floorGlowY + targetH * 0.08,
        targetW * 0.85
      );
      floorSheen.addColorStop(0, "rgba(214, 88, 6, 0.24)");
      floorSheen.addColorStop(0.45, "rgba(130, 44, 4, 0.11)");
      floorSheen.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = floorSheen;
      ctx.fillRect(0, Math.max(0, floorGlowY - 60), targetW, targetH - Math.max(0, floorGlowY - 60));

      const haloY = drawY + Math.round(drawH * 0.52);
      const skyHalo = ctx.createRadialGradient(
        targetW * 0.5,
        haloY,
        targetW * 0.06,
        targetW * 0.5,
        haloY,
        targetW * 0.96
      );
      skyHalo.addColorStop(0, "rgba(204, 85, 0, 0.28)");
      skyHalo.addColorStop(0.5, "rgba(120, 42, 4, 0.13)");
      skyHalo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = skyHalo;
      ctx.fillRect(0, 0, targetW, targetH);

      const topSpot = ctx.createRadialGradient(
        targetW * 0.5,
        targetH * 0.14,
        targetW * 0.05,
        targetW * 0.5,
        targetH * 0.18,
        targetW * 0.92
      );
      topSpot.addColorStop(0, "rgba(191, 196, 201, 0.14)");
      topSpot.addColorStop(0.5, "rgba(52, 58, 64, 0.18)");
      topSpot.addColorStop(1, "rgba(23, 26, 30, 0)");
      ctx.fillStyle = topSpot;
      ctx.fillRect(0, 0, targetW, targetH);

      const showroomBg = ctx.createLinearGradient(0, 0, 0, targetH);
      showroomBg.addColorStop(0, "#171A1E");
      showroomBg.addColorStop(0.55, "#292D32");
      showroomBg.addColorStop(0.82, "#343A40");
      showroomBg.addColorStop(1, "#171A1E");
      ctx.fillStyle = showroomBg;
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.restore();
    }
  }

  function syncDismantleConnectors() {
    const layer = document.getElementById("dismantle-callouts");
    const svg = document.getElementById("dismantle-svg");
    if (!layer || !svg) return;
    const W = layer.clientWidth;
    const H = layer.clientHeight;
    if (W < 10 || H < 10) return;

    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    const wx = parseFloat(layer.style.getPropertyValue("--w-x")) || 0;
    const wy = parseFloat(layer.style.getPropertyValue("--w-y")) || 0;
    const ww = parseFloat(layer.style.getPropertyValue("--w-w")) || W;
    const wh = parseFloat(layer.style.getPropertyValue("--w-h")) || H;

    const lines = Array.from(svg.querySelectorAll(".callout-line"));
    const cards = Array.from(layer.querySelectorAll(".callout-card-btn"));

    lines.forEach((line, i) => {
      const dotX = parseFloat(line.getAttribute("data-dot-x") || "50");
      const dotY = parseFloat(line.getAttribute("data-dot-y") || "50");
      const edge = line.getAttribute("data-edge") || "top";
      const sx = wx + (dotX / 100) * ww;
      const sy = wy + (dotY / 100) * wh;

      const cardBtn = cards[i];
      if (!cardBtn) return;
      const cardInner = cardBtn.querySelector(".callout-card") || cardBtn;
      const cLeft = cardBtn.offsetLeft;
      const cTop = cardBtn.offsetTop;
      const cW = cardInner.offsetWidth || cardBtn.offsetWidth;
      const cH = cardInner.offsetHeight || cardBtn.offsetHeight;
      if (cW < 2 || cH < 2) return;

      const pad = Math.min(18, cW * 0.2);
      const ex = clamp(sx, cLeft + pad, cLeft + cW - pad);
      const ey = edge === "bottom" ? cTop : cTop + cH;

      if (Math.abs(ex - sx) > 6) {
        const elbowY = edge === "bottom" ? Math.max(sy + 14, ey - 22) : Math.min(sy - 14, ey + 22);
        line.setAttribute(
          "points",
          `${sx.toFixed(1)},${sy.toFixed(1)} ${sx.toFixed(1)},${elbowY.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`
        );
      } else {
        line.setAttribute("points", `${sx.toFixed(1)},${sy.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`);
      }
    });
  }

  // ---- Home Effects (Scrollytelling RAF) ----
  function startGrain() {
    if (grainCanvas) {
      grainCanvas.style.display = "none";
    }
  }

  function stopHomeEffects() {
    homeEffectsActive = false;
    if (heroScrollTrigger) {
      try { heroScrollTrigger.kill(); } catch { }
      heroScrollTrigger = null;
    }
    if (dismantleScrollTrigger) {
      try { dismantleScrollTrigger.kill(); } catch { }
      dismantleScrollTrigger = null;
    }
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (grainTimer !== null) {
      clearInterval(grainTimer);
      grainTimer = null;
    }
  }

  // ---- Home Page Render ----
  function renderHome() {
    const featuredServices = CFG.services.filter((s) => s.featured);
    const moreServices = CFG.services.filter((s) => !s.featured);
    const featuredProducts = PRODUCTS.filter((p) => p.featured).slice(0, 4);
    const statementWords = "We enhance the way you experience your car".split(" ");

    const isReduced = reducedMotionQuery.matches;

    appEl.innerHTML = `
      <!-- SECTION 1 — TWO-PART CINEMATIC HERO TRANSFORMATION (v1/b1 -> v2/b2) -->
      <section id="section-hero" class="pinned-wrapper" style="height: ${CFG.sections.heroHeightVh}vh;" aria-label="Hunterz Automotive Accessories Showcase">
        <div class="sticky-stage">
          <div class="hero-tagline-bar" aria-hidden="true">
            ${CFG.heroShowcase.stages
        .map(
          (st, idx) => `
                <span class="hero-tagline-item ${idx === 0 ? "is-active" : ""}" data-hero-tagline="${idx}">
                  <span class="hero-tagline-dot" aria-hidden="true"></span>
                  <span class="hero-tagline-text">${escapeHtml(st.taglineLead)} <span class="accent-word">${escapeHtml(st.taglineAccent)}</span></span>
                </span>`
        )
        .join("")}
          </div>

          <!-- Full-Viewport Seamless Two-Part Canvas (v1/b1 -> v2/b2) -->
          <div class="hero-media-stage">
            ${isReduced
        ? `<div class="rm-hero-video-wrap">
                   <div class="rm-hero-grid">
                     <video class="rm-hero-video" src="${escapeHtml(CFG.frames.hero.videoSrc)}" poster="${escapeHtml(CFG.heroShowcase.poster)}" controls playsinline muted preload="metadata"></video>
                     <video class="rm-hero-video" src="${escapeHtml(CFG.frames.hero.videoSrc2)}" poster="${escapeHtml(CFG.heroShowcase.poster2)}" controls playsinline muted preload="metadata"></video>
                   </div>
                   <div class="rm-hero-captions">
                     ${CFG.heroShowcase.stages.map((st) => `<span class="mono-label orange">${escapeHtml(st.code)}</span>`).join("")}
                   </div>
                 </div>`
        : `<canvas id="hero-canvas" class="scrub-canvas" aria-label="Hunterz transformation animation from stock arrival to custom build"></canvas>`
      }
          </div>
          <div class="hero-bottom-scrim" aria-hidden="true"></div>

          <!-- 4 Stage Story Overlays (Left Side on Desktop / Immediately Below Car on Mobile) -->
          <div class="hero-chapters">
            ${CFG.heroShowcase.stages
        .map((st, idx) => {
          const headingTag = idx === 0 ? "h1" : "h2";
          const headingAttrs = idx === 0 ? ' data-page-heading tabindex="-1"' : "";
          const headlineHtml = st.inline
            ? `${escapeHtml(st.line1)} <span class="hero-accent-highlight">${escapeHtml(st.accent)}</span>`
            : `<span class="hero-line">${escapeHtml(st.line1)}</span><span class="hero-line"><span class="hero-accent-highlight">${escapeHtml(st.accent)}</span></span>`;
          const ctasHtml = st.showHeroCtas
            ? `<div class="hero-stage-ctas">
                       <a href="#/shop" class="btn hero-cta-primary" data-cursor="VIEW">EXPLORE ACCESSORIES &rarr;</a>
                       <a href="#/services" class="btn hero-cta-secondary" data-scroll-target="services" data-cursor="VIEW">VIEW SERVICES &rarr;</a>
                     </div>`
            : "";
          const linksHtml = st.showClosingLinks
            ? `<div class="hero-stage-links">
                       <a href="#/shop" class="text-link-orange" data-cursor="VIEW">EXPLORE ACCESSORIES &rarr;</a>
                       <a href="#/services" class="text-link-orange" data-scroll-target="services" data-cursor="VIEW">VIEW SERVICES &rarr;</a>
                     </div>`
            : "";
          return `
                  <div class="hero-stage-copy is-${escapeHtml(st.align)} ${idx === 0 ? "is-active" : ""}" data-hero-stage="${idx}">
                    <span class="hero-stage-kicker mono-label">
                      ${idx === 0 || idx === 3 ? renderBrandLogoHtml("hero") : `<span class="hero-kicker-bar" aria-hidden="true"></span>`}
                      <span>${escapeHtml(st.code)}</span>
                    </span>
                    <${headingTag} class="display-home hero-stage-title"${headingAttrs}>${headlineHtml}</${headingTag}>
                    <p class="hero-stage-sub">${escapeHtml(st.subcopy)}</p>
                    ${ctasHtml}
                    ${linksHtml}
                  </div>`;
        })
        .join("")}
          </div>
          <div class="hero-vignette" aria-hidden="true"></div>
          <div id="hero-curtain" class="hero-fade-curtain" aria-hidden="true"></div>

          <!-- Mobile & Portrait-Tablet Persistent Actions & Studio Highlights (hidden on desktop) -->
          <div class="hero-mobile-actions">
            <a href="#/shop" class="btn hero-cta-primary" data-cursor="VIEW">EXPLORE ACCESSORIES &rarr;</a>
            <a href="#/services" class="btn hero-cta-secondary" data-scroll-target="services" data-cursor="VIEW">VIEW SERVICES &rarr;</a>
          </div>
          <div class="hero-mobile-meta" aria-label="Hunterz capabilities">
            <div class="hero-meta-cell">
              <span class="hero-meta-kicker">PROTECTION</span>
              <span class="hero-meta-val">PPF &amp; Ceramic</span>
            </div>
            <div class="hero-meta-cell">
              <span class="hero-meta-kicker">FITMENT</span>
              <span class="hero-meta-val">Alloys &amp; 4&times;4</span>
            </div>
            <div class="hero-meta-cell">
              <span class="hero-meta-kicker">BESPOKE</span>
              <span class="hero-meta-val">Interior &amp; Audio</span>
            </div>
          </div>

          <!-- Subtle Scroll Cue (fades out once scrolled) -->
          <div id="hero-scroll-hint" class="hero-scroll-hint">
            <span class="mono-label">SCROLL TO EXPLORE</span>
            <span class="hero-scroll-line"></span>
          </div>

          <div class="stage-progress-track" aria-hidden="true">
            <div id="hero-progress-fill" class="stage-progress-fill"></div>
          </div>
        </div>
      </section>

      <!-- SECTION 2 — THE HUNTERZ EXPERIENCE (Cinematic Storytelling) -->
      <section id="section-statement" class="statement-section" aria-label="The Hunterz Experience">
        <div class="statement-visual-layer" aria-hidden="true">
          <div class="exp-media-left">
            <img src="assets/images/services/ppf-pro.jpg" alt="" loading="lazy" />
          </div>
          <div class="exp-media-right">
            <img src="assets/images/services/interior.png" alt="" loading="lazy" />
          </div>
          <div class="exp-glow-wash"></div>
        </div>

        <div class="statement-inner">
          <div class="exp-kicker-row">
            <span class="exp-sweep-line" aria-hidden="true"></span>
            <span class="mono-label orange">THE HUNTERZ EXPERIENCE</span>
            <span class="exp-sweep-line exp-sweep-right" aria-hidden="true"></span>
          </div>

          <p id="statement-headline" class="statement-headline">
            ${statementWords
        .map(
          (w, wIdx) =>
            `<span class="statement-word" style="--w-idx: ${wIdx};">${escapeHtml(w)}</span>`
        )
        .join(" ")}
          </p>

          <p id="statement-subcopy" class="body-copy statement-subcopy">
            A premium automotive customization destination in Vijayawada, bringing together protection, styling, comfort, technology and performance solutions for modern vehicles.
          </p>

          <div id="statement-pillars" class="statement-pillars">
            <div class="exp-pillar">
              <span class="mono-label orange">PROTECTION</span>
              <span class="exp-pillar-text">Self-healing PPF &amp; ceramic gloss shield</span>
            </div>
            <div class="exp-pillar">
              <span class="mono-label orange">CRAFTSMANSHIP</span>
              <span class="exp-pillar-text">Bespoke 4&times;4 builds &amp; leather interiors</span>
            </div>
            <div class="exp-pillar">
              <span class="mono-label orange">PRECISION</span>
              <span class="exp-pillar-text">Engineering-grade fit &amp; wheel alignment</span>
            </div>
          </div>
        </div>
      </section>

      <!-- SECTION 3 — ALLOY WHEELS & TYRES (c1.mp4 / f1 Scroll-Controlled Showcase) -->
      <section id="section-dismantle" class="pinned-wrapper" style="height: ${CFG.sections.dismantleHeightVh}vh;" aria-label="Alloy Wheels and Tyres Showcase">
        <div class="sticky-stage">
          <div class="dismantle-studio-ambient" aria-hidden="true"></div>

          <div class="dismantle-header">
            <span class="mono-label orange">ALLOY WHEELS &amp; TYRES</span>
            <h2 class="display-store reveal-headline">
              <span class="line-mask"><span class="line-inner">Look <span class="accent-word">closer</span></span></span>
            </h2>
            <span class="dismantle-accent-rule" aria-hidden="true"></span>
            <p class="dismantle-subcopy">Precision fitment, forged stance &amp; OEM-grade assembly.</p>
          </div>

          <div class="dismantle-tech-frame" aria-hidden="true">
            <div class="dismantle-phase-hud">
              <span class="dismantle-phase-eyebrow">PRECISION ASSEMBLY</span>
              <span class="dismantle-phase-row">
                <span class="dismantle-phase-dot"></span>
                <span id="dismantle-phase-label" class="dismantle-phase-label">${isReduced ? "SHOWROOM READY" : "COMPONENT BREAKDOWN"}</span>
              </span>
              <span class="dismantle-phase-line"></span>
            </div>
            <span class="dismantle-corner dismantle-corner--tl"></span>
            <span class="dismantle-corner dismantle-corner--tr"></span>
            <span class="dismantle-side-rail">
              <span></span><span></span><span class="is-accent"></span><span></span><span></span>
            </span>
          </div>

          ${isReduced
        ? `<div class="rm-dismantle-video-wrap">
               <video class="rm-dismantle-video" src="${escapeHtml(CFG.frames.dismantle.videoSrc)}" poster="${escapeHtml(CFG.frames.dismantle.poster)}" controls playsinline muted preload="metadata"></video>
             </div>`
        : `<canvas id="dismantle-canvas" class="scrub-canvas" aria-label="Scroll-controlled alloy wheels and automotive assembly animation"></canvas>`
      }

          <div class="dismantle-specs-bar" aria-label="Technical highlights">
            <span class="dismantle-specs-hairline" aria-hidden="true"></span>
            <div class="dismantle-specs-list">
              <span class="dismantle-spec-item">FORGED ALLOYS</span>
              <span class="dismantle-spec-sep" aria-hidden="true"></span>
              <span class="dismantle-spec-item">OEM FITMENT</span>
              <span class="dismantle-spec-sep" aria-hidden="true"></span>
              <span class="dismantle-spec-item">DYNAMIC BALANCE</span>
              <span class="dismantle-spec-sep" aria-hidden="true"></span>
              <span class="dismantle-spec-item">SHOWROOM FINISH</span>
            </div>
          </div>

          <div class="stage-progress-track" aria-hidden="true">
            <div id="dismantle-progress-fill" class="stage-progress-fill"></div>
          </div>
        </div>
      </section>

      <!-- SECTION 4 — ALL 13 SERVICES -->
      <section id="section-services" class="services-section" aria-label="Hunterz Services">
        <div class="container">
          <div class="section-header">
            <span class="mono-label orange">WHAT WE DO</span>
            <h2 class="display-store reveal-headline">
              <span class="line-mask"><span class="line-inner">Complete automotive <span class="accent-word">solutions</span></span></span>
              <span class="line-mask" data-stagger="1"><span class="line-inner">under one roof</span></span>
            </h2>
          </div>
        </div>

        <!-- Part 1: 8 Featured Services Hover Accordion -->
        <div id="services-accordion" class="services-accordion" role="region" aria-label="Featured studio services">
          ${featuredServices
        .map((srv, idx) => {
          const isOpen = idx === 0;
          return `
              <div id="service-${escapeHtml(srv.id)}" class="service-slide ${isOpen ? "is-open" : ""}"
                   data-index="${idx}"
                   data-service-name="${escapeHtml(srv.name)}"
                   role="button"
                   tabindex="0"
                   aria-expanded="${isOpen ? "true" : "false"}"
                   aria-label="${escapeHtml(srv.num + " " + srv.name)}"
                   style="transition-delay: ${idx * 0.08}s">
                <div class="service-slide-media">
                  ${mediaSlotHtml({
            src: srv.image,
            alt: srv.alt,
            fallbackName: srv.name,
            lazy: false
          })}
                </div>

                <div class="service-slide-closed-ui">
                  <span class="num-badge">${escapeHtml(srv.num)}</span>
                  <span class="service-closed-title">${escapeHtml(srv.name)}</span>
                </div>

                <div class="service-slide-open-ui">
                  <div class="service-open-top">
                    <span class="mono-label orange service-open-cat">${escapeHtml(srv.num + " · " + srv.category)}</span>
                    <h3 class="service-open-title">${escapeHtml(srv.name)}</h3>
                  </div>

                  <div class="service-open-bottom">
                    <p class="body-copy service-open-line" data-stagger="1">${escapeHtml(srv.description)}</p>
                    <div class="service-meta-grid service-open-line" data-stagger="2">
                      <div class="service-meta-cell">
                        <span class="mono-label orange">CATEGORY</span>
                        <span class="service-meta-val">${escapeHtml(srv.category)}</span>
                      </div>
                      <div class="service-meta-cell">
                        <span class="mono-label orange">STARTING FROM</span>
                        <span class="service-meta-val">${escapeHtml(srv.startingFrom)}</span>
                      </div>
                      <div class="service-meta-cell">
                        <span class="mono-label orange">SUITS</span>
                        <span class="service-meta-val">${escapeHtml(srv.suits)}</span>
                      </div>
                    </div>
                    <div class="service-open-actions service-open-line" data-stagger="3">
                      <button type="button" class="btn btn-primary btn-enquire-service" data-service="${escapeHtml(srv.name)}" data-cursor="ENQUIRE">Enquire &rarr;</button>
                      ${srv.shopLink
              ? `<a href="${escapeHtml(srv.shopLink)}" class="text-link-orange" data-cursor="VIEW">${escapeHtml(srv.shopLinkLabel)}</a>`
              : ""
            }
                    </div>
                  </div>
                </div>
              </div>
            `;
        })
        .join("")}
        </div>

        <!-- Part 2: "And more" (Services 09-13) -->
        <div class="container services-more">
          <div class="services-more-head">
            <span class="mono-label orange">AND MORE</span>
          </div>
          <div class="hairline-list">
            ${moreServices
        .map(
          (srv) => `
              <div id="service-${escapeHtml(srv.id)}" class="hairline-row">
                <span class="num-badge">${escapeHtml(srv.num)}</span>
                <span class="hairline-row-title">${escapeHtml(srv.name)}</span>
                <span class="hairline-row-desc">${escapeHtml(srv.description)}</span>
                <span class="hairline-row-price">${escapeHtml(srv.startingFrom)}</span>
                <button type="button" class="text-link-orange hairline-row-cta btn-enquire-service" data-service="${escapeHtml(srv.name)}" data-cursor="ENQUIRE">Enquire &rarr;</button>
              </div>
            `
        )
        .join("")}
          </div>
        </div>
      </section>

      <!-- SECTION 5 — PRICING -->
      <section id="section-pricing" class="pricing-section section-pad" aria-label="Pricing Guide">
        <div class="container">
          <div class="section-header">
            <span class="mono-label orange">PRICING</span>
            <h2 class="display-store reveal-headline">
              <span class="line-mask"><span class="line-inner"><span class="accent-word">Honest</span> prices, starting points</span></span>
            </h2>
          </div>

          <div class="pricing-table-wrap">
            <table class="pricing-table">
              <thead>
                <tr>
                  <th scope="col" class="col-num">No.</th>
                  <th scope="col">Service</th>
                  <th scope="col" class="col-price">Hatchback / Sedan</th>
                  <th scope="col" class="col-price">SUV / Pickup</th>
                </tr>
              </thead>
              <tbody>
                ${CFG.pricing
        .map((row, idx) => {
          const pillCls = (val) => {
            const low = String(val || "").toLowerCase();
            if (low === "on enquiry") return "gloss-pill is-enquiry";
            if (low === "not applicable") return "gloss-pill is-na";
            return "gloss-pill";
          };
          return `
                  <tr>
                    <td class="col-num">${String(idx + 1).padStart(2, "0")}</td>
                    <td class="col-service">${escapeHtml(row.service)}</td>
                    <td class="price-cell col-price" data-label="Hatchback / Sedan"><span class="${pillCls(row.hatchSedan)}">${escapeHtml(row.hatchSedan)}</span></td>
                    <td class="price-cell col-price" data-label="SUV / Pickup"><span class="${pillCls(row.suvPickup)}">${escapeHtml(row.suvPickup)}</span></td>
                  </tr>
                `;
        })
        .join("")}
              </tbody>
            </table>
          </div>

          <p class="mono-label pricing-footnote">FINAL PRICE DEPENDS ON VEHICLE MODEL AND OPTIONS</p>
        </div>
      </section>

      <!-- SECTION 6 — FEATURED ACCESSORIES TEASER -->
      <section id="section-featured-shop" class="teaser-section section-pad" aria-label="Featured Car Accessories">
        <div class="container">
          <div class="section-header">
            <span class="mono-label orange">SHOP</span>
            <h2 class="display-store reveal-headline">
              <span class="line-mask"><span class="line-inner"><span class="accent-word">Accessories</span>, delivered</span></span>
            </h2>
          </div>

          <div class="product-grid">
            ${featuredProducts.map((p) => renderProductCardHtml(p)).join("")}
          </div>

          <div class="teaser-footer">
            <a href="#/shop" class="btn btn-primary" data-cursor="VIEW">Shop all accessories</a>
          </div>
        </div>
      </section>

      <!-- SECTION 7 — VISIT & BOOK (100vh) -->
      <section id="section-visit" class="visit-section section-pad" aria-label="Visit and Book">
        <div class="container">
          <div class="visit-grid">
            <div>
              <span class="mono-label orange">GET IN TOUCH</span>
              <h2 class="display-store reveal-headline" style="margin-top: 12px;">
                <span class="line-mask"><span class="line-inner">Let's talk about your <span class="accent-word">car</span></span></span>
              </h2>
              <p class="body-copy" style="margin-top: 18px;">
                Looking for the right upgrade, protection solution or customization for your vehicle? Talk to the Hunterz team and let us help you find the right solution.
              </p>

              <div class="visit-contact-list">
                <div class="visit-contact-row">
                  <span class="mono-label orange">CALL US</span>
                  <span class="visit-contact-val">
                    <a href="tel:${escapeHtml(CFG.contact.phoneTel)}" data-cursor="VIEW">${escapeHtml(CFG.contact.phoneDisplay)}</a>
                  </span>
                </div>
                <div class="visit-contact-row">
                  <span class="mono-label orange">WHATSAPP</span>
                  <span class="visit-contact-val">
                    <a href="${escapeHtml(whatsappUrl("Hi Hunterz Car Accessories, I'd like to discuss an upgrade."))}" target="_blank" rel="noopener noreferrer" data-cursor="BOOK">Chat With Us</a>
                  </span>
                </div>
                <div class="visit-contact-row">
                  <span class="mono-label orange">EMAIL</span>
                  <span class="visit-contact-val">
                    <a href="mailto:${escapeHtml(CFG.contact.email)}" data-cursor="VIEW">${escapeHtml(CFG.contact.email)}</a>
                  </span>
                </div>
                <div class="visit-contact-row">
                  <span class="mono-label orange">VISIT US</span>
                  <span class="visit-contact-val">${escapeHtml(CFG.contact.address)}</span>
                </div>
                <div class="visit-contact-row">
                  <span class="mono-label orange">HOURS</span>
                  <span class="visit-contact-val">${escapeHtml(CFG.contact.hours)}</span>
                </div>
              </div>

              <div class="visit-map-links">
                <a href="${escapeHtml(CFG.contact.mapsUrl)}" target="_blank" rel="noopener noreferrer" class="text-link-orange" data-cursor="VIEW">View on Google Maps &rarr;</a>
                <a href="${escapeHtml(CFG.contact.mapsUrl)}" target="_blank" rel="noopener noreferrer" class="text-link-orange" data-cursor="VIEW">Get directions &rarr;</a>
              </div>

              <div class="shopfront-wrap">
                <div class="bracket-frame">
                  <div class="bracket-inner shopfront-media">
                    ${mediaSlotHtml({
          src: CFG.images.shopfront,
          alt: "Hunterz Car Accessories studio shopfront in Vijayawada",
          fallbackName: "shopfront.jpg",
          lazy: true
        })}
                  </div>
                </div>
                <span class="mono-label shopfront-caption">VIJAYAWADA</span>
              </div>
            </div>

            <div id="enquiry-form" class="enquiry-panel">
              <h3 class="display-sub">Tell us what <span class="accent-word">your car needs</span></h3>
              <form id="home-enquiry-form" class="form-stack" novalidate>
                <div class="field">
                  <label for="enq-name" class="field-label">Your name</label>
                  <input id="enq-name" name="name" type="text" class="input" required autocomplete="name" />
                  <span class="field-error" id="err-enq-name" aria-live="polite"></span>
                </div>

                <div class="field">
                  <label for="enq-phone" class="field-label">Phone number</label>
                  <div class="input-group">
                    <span class="input-prefix">+91</span>
                    <input id="enq-phone" name="phone" type="tel" class="input" inputmode="numeric" maxlength="10" placeholder="9876543210" required autocomplete="tel-national" />
                  </div>
                  <span class="field-error" id="err-enq-phone" aria-live="polite"></span>
                </div>

                <div class="field">
                  <label for="enq-vehicle" class="field-label">Vehicle make and model</label>
                  <input id="enq-vehicle" name="vehicle" type="text" class="input" placeholder="e.g. Mahindra Thar ROXX / Hyundai Creta" required />
                  <span class="field-error" id="err-enq-vehicle" aria-live="polite"></span>
                </div>

                <div class="field">
                  <label for="enq-service" class="field-label">Service needed</label>
                  <select id="enq-service" name="service" class="select">
                    ${CFG.services
        .map((s) => `<option value="${escapeHtml(s.name)}">${escapeHtml(s.num + " — " + s.name)}</option>`)
        .join("")}
                  </select>
                </div>

                <div class="field">
                  <label for="enq-msg" class="field-label">Message</label>
                  <textarea id="enq-msg" name="message" class="textarea" placeholder="Tell us your goals, preferred timeline, or questions."></textarea>
                </div>

                <button type="submit" class="btn btn-primary btn-full" data-cursor="BOOK">Send Enquiry</button>
                <div id="enq-feedback" aria-live="polite"></div>
              </form>
            </div>
          </div>
        </div>
      </section>
    `;

    initHomeBehavior();
  }

  function initHomeBehavior() {
    homeEffectsActive = true;
    const isReduced = reducedMotionQuery.matches;

    // 1. Reduced-motion uses native HTML5 video controls for both Hero and LOOK CLOSER
    if (isReduced) {
      const heroGal = document.getElementById("rm-hero-gallery");
      void heroGal;
    }

    // 2. Headline & accordion entrance IntersectionObservers
    const revealObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            revealObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.25 }
    );
    document.querySelectorAll(".reveal-headline").forEach((el) => revealObs.observe(el));

    const accordionEl = document.getElementById("services-accordion");
    if (accordionEl) {
      const accObs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              accordionEl.classList.add("is-entered");
              accObs.unobserve(accordionEl);
            }
          });
        },
        { threshold: 0.15 }
      );
      accObs.observe(accordionEl);
      setupServicesAccordion(accordionEl);
      accordionEl.querySelectorAll(".service-slide-media img").forEach((img) => {
        if (typeof img.decode === "function") {
          if (img.complete) img.decode().catch(() => { });
          else img.addEventListener("load", () => img.decode().catch(() => { }), { once: true });
        }
      });
    }

    // 3. Enquiry buttons -> scroll + preselect service
    document.querySelectorAll(".btn-enquire-service").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const srv = btn.getAttribute("data-service");
        const select = document.getElementById("enq-service");
        if (select && srv) select.value = srv;
        const target = document.getElementById("enquiry-form");
        if (target) {
          scrollToWithNavOffset(target);
          const nameInput = document.getElementById("enq-name");
          if (nameInput) window.setTimeout(() => nameInput.focus({ preventScroll: true }), 650);
        }
      });
    });

    // 4. WhatsApp Enquiry Form
    const enqForm = document.getElementById("home-enquiry-form");
    if (enqForm) {
      enqForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const nameEl = document.getElementById("enq-name");
        const phoneEl = document.getElementById("enq-phone");
        const vehEl = document.getElementById("enq-vehicle");
        const srvEl = document.getElementById("enq-service");
        const msgEl = document.getElementById("enq-msg");
        const fbEl = document.getElementById("enq-feedback");

        const errName = document.getElementById("err-enq-name");
        const errPhone = document.getElementById("err-enq-phone");
        const errVeh = document.getElementById("err-enq-vehicle");

        errName.textContent = "";
        errPhone.textContent = "";
        errVeh.textContent = "";
        nameEl.classList.remove("is-invalid");
        phoneEl.classList.remove("is-invalid");
        vehEl.classList.remove("is-invalid");

        let firstInvalid = null;
        if (!nameEl.value.trim()) {
          errName.textContent = "PLEASE ENTER YOUR NAME";
          nameEl.classList.add("is-invalid");
          firstInvalid = firstInvalid || nameEl;
        }
        if (!STORE.validateMobile(phoneEl.value)) {
          errPhone.textContent = "ENTER A VALID 10-DIGIT INDIAN MOBILE NUMBER";
          phoneEl.classList.add("is-invalid");
          firstInvalid = firstInvalid || phoneEl;
        }
        if (!vehEl.value.trim()) {
          errVeh.textContent = "ENTER YOUR VEHICLE MAKE AND MODEL";
          vehEl.classList.add("is-invalid");
          firstInvalid = firstInvalid || vehEl;
        }

        if (firstInvalid) {
          firstInvalid.focus();
          return;
        }

        const cleanPhone = STORE.normalizeMobile(phoneEl.value);
        const waText =
          "Hi Hunterz Car Accessories,\n" +
          "Name: " + nameEl.value.trim() + "\n" +
          "Phone: +91 " + cleanPhone + "\n" +
          "Vehicle: " + vehEl.value.trim() + "\n" +
          "Service: " + srvEl.value +
          (msgEl.value.trim() ? "\nNotes: " + msgEl.value.trim() : "");

        const url = whatsappUrl(waText);
        window.open(url, "_blank", "noopener,noreferrer");
        fbEl.innerHTML = `<div class="inline-banner is-ok">ENQUIRY PREPARED — WHATSAPP OPENED FOR ${escapeHtml(srvEl.value.toUpperCase())}.</div>`;
      });
    }

    // 5. Bind landing page featured product quick-add buttons using shared cart logic
    bindQuickAddButtons(appEl);

    // 6. Start canvas loop (desktop & standard motion; grain disabled for pure #000000 black)
    if (!isReduced) {
      startHomeCanvasLoop();
    }
  }

  function setupServicesAccordion(accordionEl) {
    const slides = Array.from(accordionEl.querySelectorAll(".service-slide"));
    let hoverTimer = null;

    function openSlide(index) {
      slides.forEach((slide, i) => {
        const active = i === index;
        slide.classList.toggle("is-open", active);
        slide.setAttribute("aria-expanded", active ? "true" : "false");
      });
    }

    slides.forEach((slide, idx) => {
      slide.addEventListener("mouseenter", () => {
        if (window.innerWidth < 768) return;
        if (Date.now() < Number(accordionEl.dataset.hoverLockUntil || 0)) return;
        clearTimeout(hoverTimer);
        hoverTimer = window.setTimeout(() => openSlide(idx), 80); // 80ms debounce
      });

      slide.addEventListener("mouseleave", () => {
        clearTimeout(hoverTimer);
      });

      slide.addEventListener("click", (e) => {
        if (e.target.closest("a, button.btn-enquire-service")) return;
        openSlide(idx);
      });

      slide.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          if (e.target === slide) {
            e.preventDefault();
            openSlide(idx);
          }
        } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          const next = (idx + 1) % slides.length;
          openSlide(next);
          slides[next].focus();
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          const prev = (idx - 1 + slides.length) % slides.length;
          openSlide(prev);
          slides[prev].focus();
        }
      });
    });
  }

  function startHomeCanvasLoop() {
    const heroWrapper = document.getElementById("section-hero");
    const heroStage = heroWrapper ? heroWrapper.querySelector(".sticky-stage") : null;
    const heroCanvas = document.getElementById("hero-canvas");
    const heroProgressFill = document.getElementById("hero-progress-fill");
    const heroScrollHint = document.getElementById("hero-scroll-hint");
    const heroCurtain = document.getElementById("hero-curtain");
    const heroStageCopies = Array.from(document.querySelectorAll(".hero-stage-copy"));
    const heroTaglineItems = Array.from(document.querySelectorAll(".hero-tagline-item"));
    const heroStagesCfg = CFG.heroShowcase.stages;

    const dismantleWrapper = document.getElementById("section-dismantle");
    const dismantleStage = dismantleWrapper ? dismantleWrapper.querySelector(".sticky-stage") : null;
    const dismantleCanvas = document.getElementById("dismantle-canvas");
    const dismantleProgressFill = document.getElementById("dismantle-progress-fill");
    const dismantlePhaseLabel = document.getElementById("dismantle-phase-label");

    const statementEl = document.getElementById("section-statement");
    const statementWords = Array.from(document.querySelectorAll(".statement-word"));

    let heroCurrent = 0;
    let heroLastKey = "";
    let heroLastDrawnExact = false;
    let lastTickMs = performance.now();
    let dismantleCurrent = CFG.frames.dismantle.reverse ? CFG.frames.dismantle.count - 1 : 0;
    let dismantleLastDrawn = -1;
    let dismantleLastDrawnExact = false;
    let forceRedraw = true;
    let lastSeenFrameTick = -1;
    let wasMobileView = window.innerWidth < CFG.frames.mobileBreakpoint;
    let lastHeroProgress = -1;
    let lastHeroTaglineIdx = -1;
    let lastStProgress = -1;
    let lastDisProgress = -1;
    let lastCalloutMask = -1;

    // Register GSAP ScrollTrigger for bidirectional scrubbed timelines (graceful native fallback if offline)
    const gsapScrollState = { progress: 0 };
    const dismantleScrollState = { progress: 0 };
    const useGsapScroll = Boolean(heroWrapper && window.gsap && window.ScrollTrigger);
    const useDismantleGsap = Boolean(dismantleWrapper && window.gsap && window.ScrollTrigger);
    if (useGsapScroll || useDismantleGsap) {
      window.gsap.registerPlugin(window.ScrollTrigger);
    }
    if (useGsapScroll) {
      if (heroScrollTrigger) {
        try { heroScrollTrigger.kill(); } catch { }
        heroScrollTrigger = null;
      }
      heroScrollTrigger = window.ScrollTrigger.create({
        trigger: heroWrapper,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.45,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          gsapScrollState.progress = clamp(self.progress, 0, 1);
        }
      });
      gsapScrollState.progress = clamp(heroScrollTrigger.progress || 0, 0, 1);
    }
    if (useDismantleGsap) {
      if (dismantleScrollTrigger) {
        try { dismantleScrollTrigger.kill(); } catch { }
        dismantleScrollTrigger = null;
      }
      dismantleScrollTrigger = window.ScrollTrigger.create({
        trigger: dismantleWrapper,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.35,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          dismantleScrollState.progress = clamp(self.progress, 0, 1);
        }
      });
      dismantleScrollState.progress = clamp(dismantleScrollTrigger.progress || 0, 0, 1);
    }

    const onResize = () => {
      syncFrameResolutionForViewport();
      const isMobileNow = window.innerWidth < CFG.frames.mobileBreakpoint;
      if (isMobileNow !== wasMobileView) {
        wasMobileView = isMobileNow;
        if (heroCurtain) heroCurtain.style.opacity = "0";
      }
      if (useGsapScroll && window.ScrollTrigger) {
        try { window.ScrollTrigger.refresh(); } catch { }
      }
      forceRedraw = true;
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);

    function tick(nowMs) {
      if (!homeEffectsActive) {
        window.removeEventListener("resize", onResize);
        window.removeEventListener("orientationchange", onResize);
        return;
      }

      const ts = nowMs || performance.now();
      const dt = clamp((ts - lastTickMs) / 1000, 0.001, 0.05);
      lastTickMs = ts;

      const vh = window.innerHeight;
      const isMobileView = window.innerWidth < CFG.frames.mobileBreakpoint;
      const framesUpdated = frameLoadedTick !== lastSeenFrameTick;
      lastSeenFrameTick = frameLoadedTick;

      // 1. Scroll-controlled v1/b1 -> v2/b2 two-part Hero Canvas (GSAP ScrollTrigger + RAF)
      if (heroWrapper && heroCanvas) {
        const heroRect = heroWrapper.getBoundingClientRect();
        const heroNear = forceRedraw || (heroRect.bottom > -120 && heroRect.top < vh + 120);
        if (heroNear) {
          const heroStageH = heroStage ? heroStage.offsetHeight : vh;
          const padTop = parseFloat(window.getComputedStyle(heroWrapper).paddingTop) || 0;
          const denom = Math.max(1, heroWrapper.offsetHeight - padTop - heroStageH);
          const targetProgress = useGsapScroll
            ? gsapScrollState.progress
            : clamp(-heroRect.top / denom, 0, 1);

          // Frame-rate-independent damping for silky forward/reverse scrubbing
          const dampAlpha = 1 - Math.exp(-13 * dt);
          heroCurrent =
            Math.abs(targetProgress - heroCurrent) < 0.00025
              ? targetProgress
              : heroCurrent + (targetProgress - heroCurrent) * dampAlpha;

          const n1 = CFG.frames.hero.clips[0].count;
          const n2 = CFG.frames.hero.clips[1].count;
          const b1End = CFG.frames.hero.b1ActiveEnd || 232;
          const bridge = CFG.frames.hero.bridgeFrames || 18;
          const b1BridgeStart = b1End - bridge;
          const pullBackEndB2 = CFG.frames.hero.pullBackEndB2 || 64;
          const totalSpan = b1BridgeStart + (n2 - 1);
          const tFrame = clamp(heroCurrent, 0, 1) * totalSpan;
          let estKey;
          if (tFrame < b1BridgeStart) {
            estKey = `v1:${clamp(Math.round(tFrame), 0, b1BridgeStart)}`;
          } else if (tFrame <= b1End) {
            const local = clamp((tFrame - b1BridgeStart) / Math.max(1, bridge), 0, 1);
            const idx1 = clamp(Math.round(tFrame), b1BridgeStart, b1End);
            const idx2 = n1 + clamp(Math.round(tFrame - b1BridgeStart), 0, bridge);
            estKey = `b:${idx1}:${idx2}:${Math.round(local * 240)}`;
          } else {
            const b2Float = clamp(tFrame - b1BridgeStart, bridge, n2 - 1);
            const idx2 = n1 + clamp(Math.round(b2Float), bridge, n2 - 1);
            if (b2Float < pullBackEndB2) {
              const u = smootherstep01((b2Float - bridge) / Math.max(1, pullBackEndB2 - bridge));
              estKey = `v2p:${idx2}:${Math.round(u * 360)}`;
            } else {
              estKey = `v2:${idx2}`;
            }
          }

          const needHeroUpgrade = framesUpdated && !heroLastDrawnExact;
          if (estKey !== heroLastKey || forceRedraw || needHeroUpgrade) {
            const drawRes = renderHeroTimeline(heroCanvas, heroCurrent);
            heroLastKey = drawRes.key;
            heroLastDrawnExact = drawRes.exact;
          }

          if (Math.abs(heroCurrent - lastHeroProgress) > 0.0003 || forceRedraw) {
            lastHeroProgress = heroCurrent;
            if (heroProgressFill) heroProgressFill.style.transform = `scaleX(${heroCurrent})`;
            if (heroScrollHint) heroScrollHint.classList.toggle("is-hidden", heroCurrent > 0.03);

            // Seamless fade transition from final frame into #section-statement
            if (heroCurtain) {
              const fadeStart = CFG.sections.heroFadeOutStart;
              const fadeAlpha = heroCurrent >= fadeStart ? smootherstep01((heroCurrent - fadeStart) / Math.max(0.001, 1 - fadeStart)) : 0;
              heroCurtain.style.opacity = String(fadeAlpha * 0.92);
            }

            // Continuous scroll-linked opacity & vertical glide envelopes per stage
            let activeTaglineIdx = 0;
            let bestOp = -1;
            heroStagesCfg.forEach((st, idx) => {
              const el = heroStageCopies[idx];
              const pStart = st.peakStart != null ? st.peakStart : st.start;
              const pEnd = st.peakEnd != null ? st.peakEnd : st.end;
              let op = 0;
              let yPx = 18;

              if (heroCurrent >= st.start && heroCurrent <= st.end) {
                if (heroCurrent < pStart && pStart > st.start) {
                  const t = smootherstep01((heroCurrent - st.start) / (pStart - st.start));
                  op = t;
                  yPx = (1 - t) * 16;
                } else if (heroCurrent > pEnd && st.end > pEnd) {
                  const t = smootherstep01((st.end - heroCurrent) / (st.end - pEnd));
                  op = t;
                  yPx = -(1 - t) * 12;
                } else {
                  op = 1;
                  yPx = 0;
                }
              }

              if (op > bestOp) {
                bestOp = op;
                activeTaglineIdx = idx;
              }

              if (el) {
                el.style.opacity = op.toFixed(3);
                el.style.transform = `translate3d(0, ${yPx.toFixed(1)}px, 0)`;
                el.style.pointerEvents = op > 0.35 ? "auto" : "none";
                el.classList.toggle("is-active", op > 0.35);
              }
            });

            if (bestOp <= 0.01) {
              activeTaglineIdx = heroStagesCfg.reduce((best, st, idx) => {
                const center = (st.start + st.end) * 0.5;
                const bestCenter = (heroStagesCfg[best].start + heroStagesCfg[best].end) * 0.5;
                return Math.abs(heroCurrent - center) < Math.abs(heroCurrent - bestCenter) ? idx : best;
              }, 0);
            }

            if (activeTaglineIdx !== lastHeroTaglineIdx || forceRedraw) {
              lastHeroTaglineIdx = activeTaglineIdx;
              heroTaglineItems.forEach((item, idx) => {
                item.classList.toggle("is-active", idx === activeTaglineIdx);
              });
            }
          }
        }
      }

      // 2. Statement SplitText-style progressive word, blur-to-sharp & parallax reveal
      if (statementEl && statementWords.length) {
        const rect = statementEl.getBoundingClientRect();
        if (forceRedraw || (rect.bottom > -120 && rect.top < vh + 120)) {
          const ramp = isMobileView ? vh * 0.48 : vh * 0.65;
          const stProgress = clamp((vh * 0.98 - rect.top) / ramp, 0, 1);
          if (Math.abs(stProgress - lastStProgress) > 0.004 || forceRedraw) {
            lastStProgress = stProgress;
            statementEl.style.setProperty("--exp-p", stProgress.toFixed(3));
            statementEl.classList.toggle("is-story-active", stProgress > 0.08);
            const litCount = stProgress * (statementWords.length + 0.6);
            statementWords.forEach((wEl, i) => {
              const t = clamp(litCount - i, 0, 1);
              const eased = t * t * (3 - 2 * t);
              const wordAlpha = 0.28 + eased * 0.72;
              const liftY = (1 - eased) * 20;
              const slideX = (1 - eased) * ((i % 2 === 0 ? -8 : 8));
              const blurPx = (1 - eased) * 4;
              wEl.style.opacity = wordAlpha.toFixed(2);
              wEl.style.transform = `translate3d(${slideX.toFixed(1)}px, ${liftY.toFixed(1)}px, 0)`;
              wEl.style.filter = blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : "none";
            });
          }
        }
      }

      // 3. LOOK CLOSER (c1.mp4 / f1) Bidirectional Scroll-Scrubbed Canvas
      if (dismantleWrapper && dismantleCanvas) {
        const disRect = dismantleWrapper.getBoundingClientRect();
        const disNear = forceRedraw || (disRect.bottom > -120 && disRect.top < vh + 120);
        if (disNear) {
          let progress;
          if (isMobileView) {
            const navH = navEl ? navEl.offsetHeight : 64;
            const canvasRect = dismantleCanvas.getBoundingClientRect();
            progress = clamp((vh * 0.92 - canvasRect.top) / Math.max(1, vh * 0.92 - (navH + 24)), 0, 1);
          } else {
            const disStageH = dismantleStage ? dismantleStage.offsetHeight : vh;
            const denom = Math.max(1, dismantleWrapper.offsetHeight - disStageH);
            progress = useDismantleGsap
              ? dismantleScrollState.progress
              : clamp(-disRect.top / denom, 0, 1);
          }

          const maxIdx = CFG.frames.dismantle.count - 1;
          const targetFrame = CFG.frames.dismantle.reverse
            ? maxIdx - progress * maxIdx
            : progress * maxIdx;

          // Frame-rate-independent exponential damping for silky scroll scrubbing
          const disAlpha = 1 - Math.exp(-15 * dt);
          dismantleCurrent =
            Math.abs(targetFrame - dismantleCurrent) < 0.05
              ? targetFrame
              : dismantleCurrent + (targetFrame - dismantleCurrent) * disAlpha;
          const roundedDis = clamp(Math.round(dismantleCurrent), 0, maxIdx);

          prefetchDismantleWindow(roundedDis);

          const needDisUpgrade = framesUpdated && !dismantleLastDrawnExact && framePool.dismantleLoaded[roundedDis];
          if (roundedDis !== dismantleLastDrawn || forceRedraw || needDisUpgrade) {
            const img = findNearestLoadedImage("dismantle", roundedDis);
            if (img) {
              drawFrameToCanvas(dismantleCanvas, img, progress);
              dismantleLastDrawn = roundedDis;
              dismantleLastDrawnExact = Boolean(framePool.dismantleLoaded[roundedDis]);
            }
          }

          if (Math.abs(progress - lastDisProgress) > 0.001 || forceRedraw) {
            lastDisProgress = progress;
            if (dismantleProgressFill) dismantleProgressFill.style.transform = `scaleX(${progress})`;
            const phaseIdx = progress < 0.36 ? 0 : progress < 0.74 ? 1 : 2;
            if (phaseIdx !== lastCalloutMask || forceRedraw) {
              lastCalloutMask = phaseIdx;
              if (dismantlePhaseLabel) {
                dismantlePhaseLabel.textContent =
                  phaseIdx === 0 ? "COMPONENT BREAKDOWN" : phaseIdx === 1 ? "CHASSIS INTEGRATION" : "SHOWROOM READY";
              }
            }
          }
        }
      }

      forceRedraw = false;
      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
  }

  // ---- Shared Store UI Renderers ----
  function renderProductCardHtml(product) {
    const offPct = STORE.discountPercent(product.mrpPaise, product.pricePaise);
    const outOfStock = product.stock <= 0;
    return `
      <article class="product-card">
        <a href="#/product/${escapeHtml(product.id)}" class="product-card-link" data-cursor="VIEW">
          <div class="product-card-media">
            ${mediaSlotHtml({
      src: product.image,
      alt: product.name,
      fallbackName: product.image.split("/").pop(),
      lazy: true
    })}
          </div>
          <div class="product-card-body">
            <span class="mono-label orange">${escapeHtml(product.brand)}</span>
            <h3 class="product-card-title">${escapeHtml(product.name)}</h3>
            <div class="price-row">
              <span class="price-selling">${STORE.formatINR(product.pricePaise)}</span>
              ${product.mrpPaise > product.pricePaise ? `<span class="price-mrp">${STORE.formatINR(product.mrpPaise)}</span>` : ""}
              ${offPct > 0 ? `<span class="price-off-tag">${offPct}% OFF</span>` : ""}
            </div>
          </div>
        </a>
        <div class="product-card-footer">
          <button type="button"
                  class="btn btn-primary btn-full btn-quick-add"
                  data-product-id="${escapeHtml(product.id)}"
                  ${outOfStock ? "disabled" : ""}
                  data-cursor="BOOK">
            ${outOfStock ? "OUT OF STOCK" : "Add to cart"}
          </button>
        </div>
      </article>
    `;
  }

  let cartToastTimer = null;
  function showCartToast(message, isError = false) {
    let toast = document.getElementById("cart-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "cart-toast";
      toast.className = "cart-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.classList.toggle("is-error", Boolean(isError));
    toast.innerHTML = `<span class="cart-toast-badge">${isError ? "!" : "&#10003;"}</span><span class="cart-toast-text">${escapeHtml(message)}</span>`;
    void toast.offsetWidth;
    toast.classList.add("is-visible");
    window.clearTimeout(cartToastTimer);
    cartToastTimer = window.setTimeout(() => {
      toast.classList.remove("is-visible");
    }, 2400);
  }

  function bindQuickAddButtons(root = document) {
    if (!root) return;
    root.querySelectorAll(".btn-quick-add").forEach((btn) => {
      if (btn.dataset.quickAddBound === "1") return;
      btn.dataset.quickAddBound = "1";
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (btn.dataset.adding === "1" || btn.disabled) return;
        const id = btn.getAttribute("data-product-id");
        if (!id) return;
        const prod = STORE.getProduct(id);
        const res = STORE.addToCart(id, 1);
        if (!res.ok) {
          showCartToast(res.reason || "Unable to add item to cart", true);
          return;
        }
        btn.dataset.adding = "1";
        updateCartBadges();
        triggerCartTruckAnimation();
        const itemLabel = prod ? prod.name : "Item";
        showCartToast(
          res.clamped
            ? `Added to cart (max ${res.maxAllowed} per order): ${itemLabel}`
            : `Added to cart: ${itemLabel}`
        );
        const orig = btn.dataset.origLabel || btn.textContent.trim();
        btn.dataset.origLabel = orig;
        btn.textContent = "ADDED";
        btn.disabled = true;
        window.setTimeout(() => {
          btn.textContent = orig;
          btn.disabled = false;
          delete btn.dataset.adding;
        }, 850);
        openCartDrawer();
      });
    });
  }

  function renderCouponBoxHtml(summary) {
    const notice = STORE.getCouponNotice();
    const bannerCls = notice.ok ? "is-ok" : "is-error";
    return `
      <div class="coupon-box">
        <span class="mono-label">COUPON CODE</span>
        ${summary.couponCode
        ? `<div class="coupon-chip">
                 <span>${escapeHtml(summary.couponCode)}</span>
                 <button type="button" class="btn-remove-coupon" aria-label="Remove coupon">&times;</button>
               </div>`
        : `<form class="coupon-form">
                 <label class="sr-only" for="coupon-input-${Math.random().toString(36).slice(2, 6)}">Coupon code</label>
                 <input type="text" class="input coupon-code-input" placeholder="e.g. HUNTERZ10" autocomplete="off" />
                 <button type="submit" class="btn btn-ghost">Apply</button>
               </form>`
      }
        ${notice.text
        ? `<div class="inline-banner ${bannerCls}" aria-live="polite">${escapeHtml(notice.text)}</div>`
        : ""
      }
      </div>
    `;
  }

  function renderSummaryBoxHtml(summary, { showCoupon = true, showCheckoutBtn = false } = {}) {
    const freeMsg =
      summary.items.length > 0 && summary.deliveryMode !== "pickup"
        ? summary.freeDeliveryRemainingPaise > 0
          ? `<div class="inline-banner is-orange">ADD ${STORE.formatINR(summary.freeDeliveryRemainingPaise)} MORE FOR FREE DELIVERY.</div>`
          : `<div class="inline-banner is-ok">ELIGIBLE FOR FREE DELIVERY.</div>`
        : "";

    return `
      <div class="summary-box">
        ${freeMsg}
        ${showCoupon ? renderCouponBoxHtml(summary) : ""}
        <div class="summary-lines">
          <div class="summary-line">
            <span>Subtotal</span>
            <span class="mono-label" style="color: var(--white);">${STORE.formatINR(summary.subtotalPaise)}</span>
          </div>
          ${summary.discountPaise > 0
        ? `<div class="summary-line" style="color: var(--ok);">
                   <span>Coupon (${escapeHtml(summary.couponCode)})</span>
                   <span class="mono-label" style="color: var(--ok);">-${STORE.formatINR(summary.discountPaise)}</span>
                 </div>`
        : ""
      }
          <div class="summary-line">
            <span>Delivery (${summary.deliveryMode === "pickup" ? "Store pickup" : "Standard"})</span>
            <span class="mono-label" style="color: var(--white);">${summary.deliveryPaise === 0 ? "FREE" : STORE.formatINR(summary.deliveryPaise)}</span>
          </div>
          <div class="summary-line">
            <span>GST (incl. 18% GST)</span>
            <span class="mono-label">${STORE.formatINR(summary.gstIncludedPaise)}</span>
          </div>
          <div class="summary-line total">
            <span>Total</span>
            <span>${STORE.formatINR(summary.totalPaise)}</span>
          </div>
        </div>
        ${showCheckoutBtn
        ? `<a href="#/checkout" class="btn btn-primary btn-full btn-go-checkout">Proceed to Checkout</a>`
        : ""
      }
      </div>
    `;
  }

  function bindCartItemAndCouponHandlers(container, onUpdate) {
    container.querySelectorAll(".btn-qty-dec").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const cur = Number(btn.getAttribute("data-qty"));
        STORE.updateQty(id, cur - 1);
        updateCartBadges();
        onUpdate();
      });
    });

    container.querySelectorAll(".btn-qty-inc").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const cur = Number(btn.getAttribute("data-qty"));
        STORE.updateQty(id, cur + 1);
        updateCartBadges();
        onUpdate();
      });
    });

    container.querySelectorAll(".btn-remove-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        STORE.removeItem(btn.getAttribute("data-id"));
        updateCartBadges();
        onUpdate();
      });
    });

    container.querySelectorAll(".coupon-form").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = form.querySelector(".coupon-code-input");
        STORE.applyCoupon(input ? input.value : "");
        onUpdate();
      });
    });

    container.querySelectorAll(".btn-remove-coupon").forEach((btn) => {
      btn.addEventListener("click", () => {
        STORE.removeCoupon();
        onUpdate();
      });
    });
  }

  function renderCartItemsListHtml(summary) {
    return `
      <div class="cart-items-list">
        ${summary.items
        .map((item) => {
          const maxAllowed = Math.min(item.stock, CFG.store.maxQtyPerLine);
          return `
            <div class="cart-item-row">
              <a href="#/product/${escapeHtml(item.id)}" class="cart-item-thumb">
                ${mediaSlotHtml({
            src: item.image,
            alt: item.name,
            fallbackName: item.id,
            lazy: true
          })}
              </a>
              <div>
                <span class="mono-label orange">${escapeHtml(item.brand)}</span>
                <p class="cart-item-title"><a href="#/product/${escapeHtml(item.id)}">${escapeHtml(item.name)}</a></p>
                <span class="mono-label">${STORE.formatINR(item.pricePaise)} each</span>
                <div class="cart-item-controls">
                  <div class="stepper">
                    <button type="button" class="btn-qty-dec" data-id="${escapeHtml(item.id)}" data-qty="${item.qty}" aria-label="Decrease quantity">&minus;</button>
                    <span class="stepper-val">${item.qty}</span>
                    <button type="button" class="btn-qty-inc" data-id="${escapeHtml(item.id)}" data-qty="${item.qty}" ${item.qty >= maxAllowed ? "disabled" : ""} aria-label="Increase quantity">+</button>
                  </div>
                  <button type="button" class="text-link-orange btn-remove-item" data-id="${escapeHtml(item.id)}">Remove</button>
                </div>
              </div>
              <div class="mono-label" style="color: var(--white);">${STORE.formatINR(item.lineTotalPaise)}</div>
            </div>
          `;
        })
        .join("")}
      </div>
    `;
  }

  // ---- Cart Drawer (Focus Trap + Escape) ----
  function renderCartDrawerContents() {
    const summary = STORE.calcSummary();
    if (summary.items.length === 0) {
      cartDrawerBody.innerHTML = `
        <div class="inline-banner">YOUR CART IS CURRENTLY EMPTY.</div>
        <a href="#/shop" id="drawer-go-shop" class="btn btn-primary btn-full">Browse Accessories</a>
      `;
      const goShop = document.getElementById("drawer-go-shop");
      if (goShop) goShop.addEventListener("click", () => closeCartDrawer());
      return;
    }

    cartDrawerBody.innerHTML = `
      ${renderCartItemsListHtml(summary)}
      ${renderSummaryBoxHtml(summary, { showCoupon: true, showCheckoutBtn: true })}
      <a href="#/cart" id="drawer-view-cart" class="btn btn-ghost btn-full">View full cart</a>
    `;

    bindCartItemAndCouponHandlers(cartDrawerBody, () => {
      renderCartDrawerContents();
      if (currentRoute === "cart") renderCartPage();
      if (currentRoute === "checkout") renderCheckoutPage();
    });

    cartDrawerBody.querySelectorAll(".btn-go-checkout, #drawer-view-cart, .cart-item-row a").forEach((link) => {
      link.addEventListener("click", () => closeCartDrawer());
    });
  }

  function openCartDrawer() {
    if (bookingDrawer && !bookingDrawer.hidden) closeBookingDrawer(true);
    lastFocusBeforeDrawer = document.activeElement;
    renderCartDrawerContents();
    cartBackdrop.hidden = false;
    cartDrawer.hidden = false;
    document.body.classList.add("drawer-open");
    cartDrawerClose.focus();
  }

  function closeCartDrawer(skipRestoreFocus = false) {
    cartBackdrop.hidden = true;
    cartDrawer.hidden = true;
    if (!bookingDrawer || bookingDrawer.hidden) {
      document.body.classList.remove("drawer-open");
    }
    if (!skipRestoreFocus && lastFocusBeforeDrawer && typeof lastFocusBeforeDrawer.focus === "function") {
      lastFocusBeforeDrawer.focus();
    }
  }

  // ---- Slide-in Quick Booking Drawer ----
  const bookingState = {
    size: "hatchSedan",
    pkgId: "ceramic",
    name: "",
    phone: "",
    vehicle: "",
    date: (() => {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      return d.toISOString().slice(0, 10);
    })(),
    confirmed: null
  };

  function getSelectedBookingPackage() {
    const pkgs = CFG.heroShowcase.bookingPackages;
    return pkgs.find((p) => p.id === bookingState.pkgId) || pkgs[0];
  }

  function renderBookingDrawerContents() {
    if (!bookingDrawerBody) return;
    const pkgs = CFG.heroShowcase.bookingPackages;
    const selPkg = getSelectedBookingPackage();
    const estPrice = bookingState.size === "suvPickup" ? selPkg.suvPickup : selPkg.hatchSedan;

    if (bookingState.confirmed) {
      const c = bookingState.confirmed;
      const waText =
        "Hi Hunterz Car Accessories,\n" +
        "I'd like to confirm my detailing booking:\n" +
        "Ref: " + c.ref + "\n" +
        "Name: " + c.name + "\n" +
        "Phone: +91 " + c.phone + "\n" +
        "Vehicle: " + c.vehicle + " (" + c.sizeLabel + ")\n" +
        "Package: " + c.packageName + "\n" +
        "Estimated Price: " + c.estimate + "\n" +
        "Preferred Date: " + c.date;
      bookingDrawerBody.innerHTML = `
        <div class="booking-confirm-box">
          <div class="booking-confirm-check" aria-hidden="true">&#10003;</div>
          <span class="mono-label orange">BOOKING REF #${escapeHtml(c.ref)}</span>
          <h3 class="display-sub">YOU'RE BOOKED, <span class="accent-word">${escapeHtml(c.firstName.toUpperCase())}.</span></h3>
          <p class="booking-confirm-note">We've saved your slot details below. Tap below to send directly to our Vijayawada studio on WhatsApp for instant confirmation.</p>

          <div class="booking-summary-list">
            <div class="booking-summary-row"><span>PACKAGE</span><strong>${escapeHtml(c.packageName)}</strong></div>
            <div class="booking-summary-row"><span>VEHICLE</span><strong>${escapeHtml(c.vehicle)}</strong></div>
            <div class="booking-summary-row"><span>CLASS</span><strong>${escapeHtml(c.sizeLabel)}</strong></div>
            <div class="booking-summary-row"><span>PREFERRED DATE</span><strong>${escapeHtml(c.date)}</strong></div>
            <div class="booking-summary-row"><span>ESTIMATE</span><strong class="accent-word">${escapeHtml(c.estimate)}</strong></div>
          </div>

          <a href="${escapeHtml(whatsappUrl(waText))}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-full" data-cursor="BOOK">
            SEND ON WHATSAPP &rarr;
          </a>
          <button type="button" id="booking-another-btn" class="btn btn-ghost btn-full">BOOK ANOTHER SLOT</button>
        </div>
      `;
      const anotherBtn = document.getElementById("booking-another-btn");
      if (anotherBtn) {
        anotherBtn.addEventListener("click", () => {
          bookingState.confirmed = null;
          renderBookingDrawerContents();
        });
      }
      return;
    }

    bookingDrawerBody.innerHTML = `
      <form id="quick-booking-form" class="booking-form" novalidate>
        <div class="booking-block">
          <span class="mono-label orange">1 · VEHICLE SIZE</span>
          <div class="booking-size-toggle" role="radiogroup" aria-label="Vehicle size">
            <button type="button" class="booking-size-btn ${bookingState.size === "hatchSedan" ? "is-selected" : ""}" data-booking-size="hatchSedan" role="radio" aria-checked="${bookingState.size === "hatchSedan" ? "true" : "false"}">
              HATCH / SEDAN
            </button>
            <button type="button" class="booking-size-btn ${bookingState.size === "suvPickup" ? "is-selected" : ""}" data-booking-size="suvPickup" role="radio" aria-checked="${bookingState.size === "suvPickup" ? "true" : "false"}">
              SUV / PICKUP
            </button>
          </div>
        </div>

        <div class="booking-block">
          <span class="mono-label orange">2 · SELECT PACKAGE</span>
          <div class="booking-pkg-grid" role="radiogroup" aria-label="Service package">
            ${pkgs
        .map((pkg) => {
          const selected = pkg.id === bookingState.pkgId;
          const price = bookingState.size === "suvPickup" ? pkg.suvPickup : pkg.hatchSedan;
          return `
                  <button type="button"
                          class="booking-pkg-card ${selected ? "is-selected" : ""}"
                          data-booking-pkg="${escapeHtml(pkg.id)}"
                          role="radio"
                          aria-checked="${selected ? "true" : "false"}">
                    <span class="booking-pkg-name">${escapeHtml(pkg.name)}</span>
                    <span class="booking-pkg-tag">${escapeHtml(pkg.tag)}</span>
                    <span class="booking-pkg-price">${escapeHtml(price)}</span>
                  </button>`;
        })
        .join("")}
          </div>
        </div>

        <div class="booking-block">
          <span class="mono-label orange">3 · YOUR DETAILS</span>
          <div class="booking-fields">
            <div class="field">
              <label for="bk-name" class="field-label">Your name</label>
              <input id="bk-name" type="text" class="input" placeholder="e.g. Karthik Reddy" value="${escapeHtml(bookingState.name)}" required autocomplete="name" />
              <span class="field-error" id="err-bk-name" aria-live="polite"></span>
            </div>
            <div class="field">
              <label for="bk-phone" class="field-label">Mobile number</label>
              <div class="input-group">
                <span class="input-prefix">+91</span>
                <input id="bk-phone" type="tel" class="input" inputmode="numeric" maxlength="10" placeholder="9876543210" value="${escapeHtml(bookingState.phone)}" required autocomplete="tel-national" />
              </div>
              <span class="field-error" id="err-bk-phone" aria-live="polite"></span>
            </div>
            <div class="booking-row-2">
              <div class="field">
                <label for="bk-vehicle" class="field-label">Vehicle model</label>
                <input id="bk-vehicle" type="text" class="input" placeholder="e.g. BMW M8 / Thar" value="${escapeHtml(bookingState.vehicle)}" required />
                <span class="field-error" id="err-bk-vehicle" aria-live="polite"></span>
              </div>
              <div class="field">
                <label for="bk-date" class="field-label">Preferred date</label>
                <input id="bk-date" type="date" class="input" value="${escapeHtml(bookingState.date)}" required />
              </div>
            </div>
          </div>
        </div>

        <div class="booking-estimate-bar">
          <div>
            <span class="mono-label">ESTIMATED STARTING PRICE</span>
            <p class="booking-estimate-note">No surprises — final quote confirmed before we start.</p>
          </div>
          <span class="booking-estimate-price">${escapeHtml(estPrice)}</span>
        </div>

        <button type="submit" class="btn btn-primary btn-full" data-cursor="BOOK">CONFIRM BOOKING &rarr;</button>
        <a href="#/visit" id="booking-visit-link" class="booking-visit-link">Prefer to visit or call? Go to contact &rarr;</a>
      </form>
    `;

    bookingDrawerBody.querySelectorAll("[data-booking-size]").forEach((btn) => {
      btn.addEventListener("click", () => {
        bookingState.size = btn.getAttribute("data-booking-size") || "hatchSedan";
        renderBookingDrawerContents();
      });
    });

    bookingDrawerBody.querySelectorAll("[data-booking-pkg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        bookingState.pkgId = btn.getAttribute("data-booking-pkg") || "ceramic";
        renderBookingDrawerContents();
      });
    });

    const syncInputs = () => {
      const n = document.getElementById("bk-name");
      const ph = document.getElementById("bk-phone");
      const v = document.getElementById("bk-vehicle");
      const dt = document.getElementById("bk-date");
      if (n) bookingState.name = n.value;
      if (ph) bookingState.phone = ph.value;
      if (v) bookingState.vehicle = v.value;
      if (dt) bookingState.date = dt.value;
    };
    ["bk-name", "bk-phone", "bk-vehicle", "bk-date"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", syncInputs);
    });

    const visitLink = document.getElementById("booking-visit-link");
    if (visitLink) {
      visitLink.addEventListener("click", (e) => {
        closeBookingDrawer(true);
        if (currentRoute === "home") {
          const visitEl = document.getElementById("section-visit");
          if (visitEl) {
            e.preventDefault();
            scrollToWithNavOffset(visitEl);
          }
        }
      });
    }

    const form = document.getElementById("quick-booking-form");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        syncInputs();
        const nameEl = document.getElementById("bk-name");
        const phoneEl = document.getElementById("bk-phone");
        const vehEl = document.getElementById("bk-vehicle");
        const errName = document.getElementById("err-bk-name");
        const errPhone = document.getElementById("err-bk-phone");
        const errVeh = document.getElementById("err-bk-vehicle");

        if (errName) errName.textContent = "";
        if (errPhone) errPhone.textContent = "";
        if (errVeh) errVeh.textContent = "";
        [nameEl, phoneEl, vehEl].forEach((el) => el && el.classList.remove("is-invalid"));

        let firstInvalid = null;
        if (!bookingState.name.trim()) {
          if (errName) errName.textContent = "ENTER YOUR NAME";
          if (nameEl) nameEl.classList.add("is-invalid");
          firstInvalid = firstInvalid || nameEl;
        }
        if (!STORE.validateMobile(bookingState.phone)) {
          if (errPhone) errPhone.textContent = "ENTER A VALID 10-DIGIT NUMBER";
          if (phoneEl) phoneEl.classList.add("is-invalid");
          firstInvalid = firstInvalid || phoneEl;
        }
        if (!bookingState.vehicle.trim()) {
          if (errVeh) errVeh.textContent = "ENTER VEHICLE MAKE & MODEL";
          if (vehEl) vehEl.classList.add("is-invalid");
          firstInvalid = firstInvalid || vehEl;
        }
        if (firstInvalid) {
          firstInvalid.focus();
          return;
        }

        const cleanPhone = STORE.normalizeMobile(bookingState.phone);
        const ref = "HZ-" + String(Date.now()).slice(-6);
        const sizeLabel = bookingState.size === "suvPickup" ? "SUV / Pickup" : "Hatchback / Sedan";
        const pkg = getSelectedBookingPackage();
        const estimate = bookingState.size === "suvPickup" ? pkg.suvPickup : pkg.hatchSedan;

        bookingState.confirmed = {
          ref,
          name: bookingState.name.trim(),
          firstName: bookingState.name.trim().split(/\s+/)[0] || "DRIVER",
          phone: cleanPhone,
          vehicle: bookingState.vehicle.trim(),
          date: bookingState.date || "Flexible",
          sizeLabel,
          packageName: pkg.name,
          estimate
        };

        try {
          const list = JSON.parse(sessionStorage.getItem("hunterz_quick_bookings") || "[]");
          list.push(bookingState.confirmed);
          sessionStorage.setItem("hunterz_quick_bookings", JSON.stringify(list));
        } catch { }

        renderBookingDrawerContents();
      });
    }
  }

  function openBookingDrawer() {
    if (!bookingDrawer || !bookingBackdrop) return;
    if (!cartDrawer.hidden) closeCartDrawer(true);
    closeMobileMenu();
    lastFocusBeforeDrawer = document.activeElement;
    renderBookingDrawerContents();
    bookingBackdrop.hidden = false;
    bookingDrawer.hidden = false;
    document.body.classList.add("drawer-open");
    if (bookingDrawerClose) bookingDrawerClose.focus();
  }

  function closeBookingDrawer(skipRestoreFocus = false) {
    if (!bookingDrawer || !bookingBackdrop) return;
    bookingBackdrop.hidden = true;
    bookingDrawer.hidden = true;
    if (cartDrawer.hidden) {
      document.body.classList.remove("drawer-open");
    }
    if (!skipRestoreFocus && lastFocusBeforeDrawer && typeof lastFocusBeforeDrawer.focus === "function") {
      lastFocusBeforeDrawer.focus();
    }
  }

  // ---- Store Route Views ----
  const shopFilterState = { search: "", category: "All", sort: "featured" };
  const shopReturnState = { visitedShop: false, scrollY: 0, restorePending: false };

  function renderShopPage() {
    const categories = [
      "All",
      "Alloy wheels & tyres",
      "4×4 & Thar mods",
      "Audio & electronics",
      "Interior & car care"
    ];
    appEl.innerHTML = `
      <div class="store-page">
        <div class="container">
          ${renderBackBarHtml("#/")}
          <div class="section-header" style="margin-bottom: 24px;">
            <span class="mono-label orange">SHOP — HUNTERZ ACCESSORIES</span>
            <h1 class="display-store" data-page-heading tabindex="-1"><span class="accent-word">Shop</span> accessories</h1>
          </div>

          <div class="shop-controls">
            <div class="shop-search-wrap">
              <label for="shop-search" class="sr-only">Search products by name or brand</label>
              <input id="shop-search" type="search" class="input" placeholder="Search alloy wheels, Thar mods, Pioneer audio, seat covers..." value="${escapeHtml(shopFilterState.search)}" />
            </div>

            <div class="shop-chips" role="group" aria-label="Filter by category">
              ${categories
        .map(
          (cat) => `
                <button type="button" class="chip-btn ${shopFilterState.category === cat ? "is-active" : ""}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>
              `
        )
        .join("")}
            </div>

            <div class="shop-sort-meta">
              <span id="shop-result-count" class="mono-label"></span>
              <label for="shop-sort" class="sr-only">Sort products</label>
              <select id="shop-sort" class="select">
                <option value="featured" ${shopFilterState.sort === "featured" ? "selected" : ""}>Featured</option>
                <option value="price-asc" ${shopFilterState.sort === "price-asc" ? "selected" : ""}>Price: Low to High</option>
                <option value="price-desc" ${shopFilterState.sort === "price-desc" ? "selected" : ""}>Price: High to Low</option>
              </select>
            </div>
          </div>

          <div id="shop-grid-mount"></div>
        </div>
      </div>
    `;

    const searchInput = document.getElementById("shop-search");
    const sortSelect = document.getElementById("shop-sort");
    const countEl = document.getElementById("shop-result-count");
    const gridMount = document.getElementById("shop-grid-mount");

    function updateGrid() {
      const q = shopFilterState.search.trim().toLowerCase();
      let list = PRODUCTS.filter((p) => {
        const matchCat = shopFilterState.category === "All" || p.category === shopFilterState.category;
        const matchQuery = !q || p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q);
        return matchCat && matchQuery;
      });

      if (shopFilterState.sort === "price-asc") {
        list = [...list].sort((a, b) => a.pricePaise - b.pricePaise);
      } else if (shopFilterState.sort === "price-desc") {
        list = [...list].sort((a, b) => b.pricePaise - a.pricePaise);
      } else {
        list = [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
      }

      countEl.textContent = list.length + (list.length === 1 ? " PRODUCT" : " PRODUCTS");

      if (list.length === 0) {
        gridMount.innerHTML = `
          <div class="summary-box" style="max-width: 560px;">
            <p class="body-copy">Nothing matches that. Try another word, or ask us on WhatsApp.</p>
            <div>
              <a href="${escapeHtml(whatsappUrl("Hi Hunterz, I'm looking for a car accessory: " + shopFilterState.search))}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">Ask on WhatsApp</a>
            </div>
          </div>
        `;
        return;
      }

      gridMount.innerHTML = `<div class="product-grid">${list.map((p) => renderProductCardHtml(p)).join("")}</div>`;
      bindQuickAddButtons(gridMount);
      gridMount.querySelectorAll(".product-card-link").forEach((cardLink) => {
        cardLink.addEventListener("click", () => {
          shopReturnState.visitedShop = true;
          shopReturnState.scrollY = window.scrollY;
        });
      });
    }

    searchInput.addEventListener("input", () => {
      shopFilterState.search = searchInput.value;
      updateGrid();
    });

    sortSelect.addEventListener("change", () => {
      shopFilterState.sort = sortSelect.value;
      updateGrid();
    });

    document.querySelectorAll(".shop-chips .chip-btn").forEach((chip) => {
      chip.addEventListener("click", () => {
        shopFilterState.category = chip.getAttribute("data-cat");
        document.querySelectorAll(".shop-chips .chip-btn").forEach((c) => c.classList.toggle("is-active", c === chip));
        updateGrid();
      });
    });

    updateGrid();
  }

  function renderProductPage(productId) {
    const product = STORE.getProduct(productId);
    if (!product) {
      appEl.innerHTML = `
        <div class="store-page">
          <div class="container">
            ${renderBackBarHtml("#/shop")}
            <h1 class="display-store" data-page-heading tabindex="-1">Product not <span class="accent-word">found</span></h1>
            <p class="body-copy" style="margin: 16px 0 24px;">This item may have moved or been removed from the catalogue.</p>
            <a href="#/shop" class="btn btn-primary">Back to Shop</a>
          </div>
        </div>
      `;
      return;
    }

    const offPct = STORE.discountPercent(product.mrpPaise, product.pricePaise);
    const maxQty = Math.min(product.stock, CFG.store.maxQtyPerLine);
    const outOfStock = product.stock <= 0;
    const sameCat = PRODUCTS.filter((p) => p.id !== product.id && p.category === product.category);
    const fallbackPool = PRODUCTS.filter((p) => p.id !== product.id && p.category !== product.category);
    const related = [...sameCat, ...fallbackPool].slice(0, 3);

    appEl.innerHTML = `
      <div class="store-page">
        <div class="container">
          <div class="pdp-top-nav">
            <button type="button" id="pdp-back-btn" class="page-back-btn" data-back-btn data-back-fallback="#/shop" aria-label="Go back">
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M13 8H3M3 8L7.5 3.5M3 8L7.5 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" />
              </svg>
              <span>BACK</span>
            </button>
            <nav class="breadcrumb mono-label" aria-label="Breadcrumb">
              <a href="#/shop">PRODUCTS</a>
              <span>/</span>
              <span>${escapeHtml(product.category)}</span>
              <span>/</span>
              <span style="color: var(--white);">${escapeHtml(product.brand)}</span>
            </nav>
          </div>

          <div class="product-detail-grid">
            <div class="bracket-frame">
              <div class="bracket-inner product-detail-media">
                ${mediaSlotHtml({
      src: product.image,
      alt: product.name,
      fallbackName: product.image.split("/").pop(),
      lazy: false
    })}
              </div>
            </div>

            <div class="product-detail-info">
              <span class="mono-label orange">${escapeHtml(product.brand + " · " + product.category)}</span>
              <h1 class="display-store pdp-title" data-page-heading tabindex="-1">${escapeHtml(product.name)}</h1>

              <div class="price-row pdp-price-row">
                <span class="price-selling" style="font-size: 26px;">${STORE.formatINR(product.pricePaise)}</span>
                ${product.mrpPaise > product.pricePaise ? `<span class="price-mrp" style="font-size: 16px;">${STORE.formatINR(product.mrpPaise)}</span>` : ""}
                ${offPct > 0 ? `<span class="price-off-tag">${offPct}% OFF</span>` : ""}
              </div>
              <span class="mono-label pdp-stock-label">${outOfStock ? "OUT OF STOCK" : "IN STOCK (" + product.stock + " AVAILABLE) · INCL. 18% GST"}</span>

              <p class="body-copy pdp-desc">${escapeHtml(product.description)}</p>

              <div class="pdp-qty-row">
                <span class="mono-label">QUANTITY</span>
                <div class="stepper">
                  <button type="button" id="pdp-qty-dec" aria-label="Decrease quantity" ${outOfStock ? "disabled" : ""}>&minus;</button>
                  <span id="pdp-qty-val" class="stepper-val">1</span>
                  <button type="button" id="pdp-qty-inc" aria-label="Increase quantity" ${outOfStock ? "disabled" : ""}>+</button>
                </div>
              </div>

              <div class="product-buy-actions">
                <button type="button" id="pdp-add-btn" class="btn btn-primary" ${outOfStock ? "disabled" : ""}>
                  ${outOfStock ? "OUT OF STOCK" : "Add to cart"}
                </button>
                <button type="button" id="pdp-buy-btn" class="btn btn-outline-orange" ${outOfStock ? "disabled" : ""}>
                  Buy now
                </button>
              </div>

              <div class="pdp-notes-grid">
                <div class="product-note-box">
                  <span class="mono-label orange">DELIVERY &amp; PICKUP</span>
                  <p class="body-copy">Free delivery above ₹2,000 · Pick up from our Vijayawada store</p>
                </div>

                <div class="product-note-box">
                  <span class="mono-label orange">FITMENT HELP</span>
                  <p class="body-copy">
                    Not sure it fits your car?
                    <a href="${escapeHtml(whatsappUrl("Hi Hunterz, will " + product.name + " fit my car?"))}" target="_blank" rel="noopener noreferrer" class="text-link-orange">Chat with us on WhatsApp &rarr;</a>
                  </p>
                  ${product.isAudio
        ? `<p class="body-copy">
                           Installation available at our Vijayawada store.
                           <a href="#/visit" id="pdp-audio-enq" class="text-link-orange">Book audio installation &rarr;</a>
                         </p>`
        : ""
      }
                </div>
              </div>
            </div>
          </div>

          <section class="related-section" aria-label="You may also like">
            <span class="mono-label orange">RELATED</span>
            <h2 class="display-sub" style="margin-top: 8px;">You may also <span class="accent-word">like</span></h2>
            <div class="related-grid">
              ${related.map((p) => renderProductCardHtml(p)).join("")}
            </div>
          </section>
        </div>
      </div>
    `;

    let qty = 1;
    const qtyVal = document.getElementById("pdp-qty-val");
    const decBtn = document.getElementById("pdp-qty-dec");
    const incBtn = document.getElementById("pdp-qty-inc");
    const addBtn = document.getElementById("pdp-add-btn");
    const buyBtn = document.getElementById("pdp-buy-btn");
    const audioEnq = document.getElementById("pdp-audio-enq");

    const syncQtyUI = () => {
      qtyVal.textContent = String(qty);
      decBtn.disabled = outOfStock || qty <= 1;
      incBtn.disabled = outOfStock || qty >= maxQty;
    };

    if (!outOfStock) {
      decBtn.addEventListener("click", () => {
        if (qty > 1) {
          qty--;
          syncQtyUI();
        }
      });
      incBtn.addEventListener("click", () => {
        if (qty < maxQty) {
          qty++;
          syncQtyUI();
        }
      });
      addBtn.addEventListener("click", () => {
        const res = STORE.addToCart(product.id, qty);
        if (!res.ok) {
          showCartToast(res.reason || "Unable to add item to cart", true);
          return;
        }
        updateCartBadges();
        triggerCartTruckAnimation();
        showCartToast(
          res.clamped
            ? `Added to cart (max ${res.maxAllowed} per order): ${product.name}`
            : `Added to cart: ${product.name}`
        );
        openCartDrawer();
      });
      buyBtn.addEventListener("click", () => {
        STORE.addToCart(product.id, qty);
        updateCartBadges();
        triggerCartTruckAnimation();
        window.location.hash = "#/checkout";
      });
      syncQtyUI();
    }

    if (audioEnq) {
      audioEnq.addEventListener("click", (e) => {
        e.preventDefault();
        window.location.hash = "#/visit";
        window.setTimeout(() => {
          const select = document.getElementById("enq-service");
          if (select) select.value = "Premium Car Audio";
        }, 120);
      });
    }

    bindQuickAddButtons(appEl);
  }

  function renderCartPage(bannerMessage = "") {
    const summary = STORE.calcSummary();
    appEl.innerHTML = `
      <div class="store-page">
        <div class="container">
          ${renderBackBarHtml("#/shop")}
          <div class="section-header" style="margin-bottom: 24px;">
            <span class="mono-label orange">CART — HUNTERZ STORE</span>
            <h1 class="display-store" data-page-heading tabindex="-1">Your <span class="accent-word">cart</span></h1>
          </div>

          ${bannerMessage ? `<div class="inline-banner is-orange" style="margin-bottom: 20px;">${escapeHtml(bannerMessage)}</div>` : ""}

          ${summary.items.length === 0
        ? `<div class="summary-box" style="max-width: 560px;">
                   <p class="body-copy">Your cart is empty. Explore alloy wheels, 4×4 Thar mods, car audio, seat covers and detailing gear.</p>
                   <div><a href="#/shop" class="btn btn-primary">Shop Accessories</a></div>
                 </div>`
        : `<div class="cart-layout" id="cart-page-layout">
                   <div>${renderCartItemsListHtml(summary)}</div>
                   <div>${renderSummaryBoxHtml(summary, { showCoupon: true, showCheckoutBtn: true })}</div>
                 </div>`
      }
        </div>
      </div>
    `;

    const layout = document.getElementById("cart-page-layout");
    if (layout) {
      bindCartItemAndCouponHandlers(appEl, () => renderCartPage());
    }
  }

  // ---- Auth Pages (#/login, #/register, #/account) ----
  function renderAuthShell(titleHtml, formHtml, fallbackHash = "#/") {
    return `
      <div class="store-page">
        <div class="container">
          ${renderBackBarHtml(fallbackHash)}
          <div class="auth-grid">
            <div class="auth-brand-panel">
              ${renderBrandLogoHtml("auth", "auth-logo")}
              <span class="mono-label orange">MEMBER GARAGE</span>
              <h2 class="display-sub">Your garage, <span class="accent-word">online</span></h2>
              <ul class="auth-bullets">
                <li>01 · Track orders</li>
                <li>02 · Save your details</li>
                <li>03 · Use member coupons</li>
              </ul>
            </div>

            <div class="auth-form-panel">
              <h1 class="display-store" data-page-heading tabindex="-1" style="margin-bottom: 18px;">${titleHtml}</h1>
              ${formHtml}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderLoginPage() {
    if (STORE.auth.getUser()) {
      window.location.hash = "#/account";
      return;
    }

    appEl.innerHTML = renderAuthShell(
      `Sign <span class="accent-word">in</span>`,
      `
      <form id="login-form" class="form-stack" novalidate>
        <div class="field">
          <label for="login-id" class="field-label">Email or 10-digit mobile</label>
          <input id="login-id" type="text" class="input" required autocomplete="username" />
          <span class="field-error" id="err-login-id" aria-live="polite"></span>
        </div>

        <div class="field">
          <label for="login-pw" class="field-label">Password</label>
          <div class="input-action-wrap">
            <input id="login-pw" type="password" class="input" required autocomplete="current-password" />
            <button type="button" class="input-inline-btn" id="toggle-login-pw">SHOW</button>
          </div>
          <span class="field-error" id="err-login-pw" aria-live="polite"></span>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
          <button type="button" id="forgot-pw-btn" class="text-link-orange">Forgot password?</button>
          <a href="#/register" class="text-link-orange">Create an account &rarr;</a>
        </div>

        <div id="login-info" aria-live="polite"></div>
        <button type="submit" class="btn btn-primary btn-full">Sign In</button>
      </form>
      `
    );

    const idEl = document.getElementById("login-id");
    const pwEl = document.getElementById("login-pw");
    const toggleBtn = document.getElementById("toggle-login-pw");
    const forgotBtn = document.getElementById("forgot-pw-btn");
    const infoEl = document.getElementById("login-info");

    toggleBtn.addEventListener("click", () => {
      const nextType = pwEl.type === "password" ? "text" : "password";
      pwEl.type = nextType;
      toggleBtn.textContent = nextType === "password" ? "SHOW" : "HIDE";
    });

    forgotBtn.addEventListener("click", () => {
      infoEl.innerHTML = `<div class="inline-banner is-orange">CONTACT US ON WHATSAPP (${escapeHtml(CFG.contact.phoneDisplay)}) TO RESET YOUR DEMO PASSWORD.</div>`;
    });

    const validateField = (field) => {
      if (field === "id") {
        const val = idEl.value.trim();
        const ok = STORE.validateEmail(val) || STORE.validateMobile(val);
        document.getElementById("err-login-id").textContent = ok ? "" : "ENTER A VALID EMAIL OR 10-DIGIT MOBILE NUMBER";
        idEl.classList.toggle("is-invalid", !ok);
        return ok;
      }
      const ok = pwEl.value.length > 0;
      document.getElementById("err-login-pw").textContent = ok ? "" : "ENTER YOUR PASSWORD";
      pwEl.classList.toggle("is-invalid", !ok);
      return ok;
    };

    idEl.addEventListener("blur", () => validateField("id"));
    pwEl.addEventListener("blur", () => validateField("pw"));

    document.getElementById("login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const okId = validateField("id");
      const okPw = validateField("pw");
      if (!okId) { idEl.focus(); return; }
      if (!okPw) { pwEl.focus(); return; }

      const res = await STORE.auth.login({ identifier: idEl.value, password: pwEl.value });
      if (!res.ok) {
        infoEl.innerHTML = `<div class="inline-banner is-error">${escapeHtml(res.error)}</div>`;
        pwEl.focus();
        return;
      }
      updateAuthLinks();
      const dest = postLoginRedirect || "#/account";
      postLoginRedirect = "#/account";
      window.location.hash = dest;
    });
  }

  function renderRegisterPage() {
    if (STORE.auth.getUser()) {
      window.location.hash = "#/account";
      return;
    }

    appEl.innerHTML = renderAuthShell(
      `Create <span class="accent-word">account</span>`,
      `
      <form id="register-form" class="form-stack" novalidate>
        <div class="field">
          <label for="reg-name" class="field-label">Full name</label>
          <input id="reg-name" type="text" class="input" required autocomplete="name" />
          <span class="field-error" id="err-reg-name" aria-live="polite"></span>
        </div>

        <div class="form-row-2">
          <div class="field">
            <label for="reg-email" class="field-label">Email address</label>
            <input id="reg-email" type="email" class="input" required autocomplete="email" />
            <span class="field-error" id="err-reg-email" aria-live="polite"></span>
          </div>

          <div class="field">
            <label for="reg-mobile" class="field-label">Mobile number</label>
            <div class="input-group">
              <span class="input-prefix">+91</span>
              <input id="reg-mobile" type="tel" class="input" inputmode="numeric" maxlength="10" required autocomplete="tel-national" />
            </div>
            <span class="field-error" id="err-reg-mobile" aria-live="polite"></span>
          </div>
        </div>

        <div class="field">
          <label for="reg-pw" class="field-label">Password (min 8 characters)</label>
          <div class="input-action-wrap">
            <input id="reg-pw" type="password" class="input" required autocomplete="new-password" />
            <button type="button" class="input-inline-btn" id="toggle-reg-pw">SHOW</button>
          </div>
          <span class="field-hint" id="reg-pw-strength">MINIMUM 8 CHARACTERS</span>
          <span class="field-error" id="err-reg-pw" aria-live="polite"></span>
        </div>

        <div class="field">
          <label for="reg-pw2" class="field-label">Confirm password</label>
          <input id="reg-pw2" type="password" class="input" required autocomplete="new-password" />
          <span class="field-error" id="err-reg-pw2" aria-live="polite"></span>
        </div>

        <label class="checkbox-row">
          <input type="checkbox" id="reg-terms" />
          <span>I agree to the Hunterz Car Accessories store terms &amp; privacy notice.</span>
        </label>
        <span class="field-error" id="err-reg-terms" aria-live="polite"></span>

        <div id="reg-info" aria-live="polite"></div>

        <button type="submit" class="btn btn-primary btn-full">Create Account</button>
        <div style="text-align: right;">
          <a href="#/login" class="text-link-orange">Already have an account? Sign in &rarr;</a>
        </div>
      </form>
      `,
      "#/login"
    );

    const nameEl = document.getElementById("reg-name");
    const emailEl = document.getElementById("reg-email");
    const mobEl = document.getElementById("reg-mobile");
    const pwEl = document.getElementById("reg-pw");
    const pw2El = document.getElementById("reg-pw2");
    const termsEl = document.getElementById("reg-terms");
    const strengthEl = document.getElementById("reg-pw-strength");
    const infoEl = document.getElementById("reg-info");

    document.getElementById("toggle-reg-pw").addEventListener("click", (e) => {
      const nextType = pwEl.type === "password" ? "text" : "password";
      pwEl.type = nextType;
      e.currentTarget.textContent = nextType === "password" ? "SHOW" : "HIDE";
    });

    pwEl.addEventListener("input", () => {
      const st = STORE.passwordStrength(pwEl.value);
      strengthEl.textContent = "STRENGTH: " + st.label;
      strengthEl.classList.toggle("is-ok", st.ok && st.label !== "EMPTY");
    });

    function check(which) {
      if (which === "name") {
        const ok = nameEl.value.trim().length >= 2;
        document.getElementById("err-reg-name").textContent = ok ? "" : "ENTER YOUR FULL NAME";
        nameEl.classList.toggle("is-invalid", !ok);
        return ok;
      }
      if (which === "email") {
        const ok = STORE.validateEmail(emailEl.value);
        document.getElementById("err-reg-email").textContent = ok ? "" : "ENTER A VALID EMAIL ADDRESS";
        emailEl.classList.toggle("is-invalid", !ok);
        return ok;
      }
      if (which === "mobile") {
        const ok = STORE.validateMobile(mobEl.value);
        document.getElementById("err-reg-mobile").textContent = ok ? "" : "ENTER A VALID 10-DIGIT INDIAN MOBILE";
        mobEl.classList.toggle("is-invalid", !ok);
        return ok;
      }
      if (which === "pw") {
        const ok = pwEl.value.length >= 8;
        document.getElementById("err-reg-pw").textContent = ok ? "" : "PASSWORD MUST BE AT LEAST 8 CHARACTERS";
        pwEl.classList.toggle("is-invalid", !ok);
        return ok;
      }
      if (which === "pw2") {
        const ok = pw2El.value === pwEl.value && pw2El.value.length > 0;
        document.getElementById("err-reg-pw2").textContent = ok ? "" : "PASSWORDS DO NOT MATCH";
        pw2El.classList.toggle("is-invalid", !ok);
        return ok;
      }
      if (which === "terms") {
        const ok = termsEl.checked;
        document.getElementById("err-reg-terms").textContent = ok ? "" : "PLEASE ACCEPT THE TERMS";
        return ok;
      }
      return true;
    }

    nameEl.addEventListener("blur", () => check("name"));
    emailEl.addEventListener("blur", () => check("email"));
    mobEl.addEventListener("blur", () => check("mobile"));
    pwEl.addEventListener("blur", () => check("pw"));
    pw2El.addEventListener("blur", () => check("pw2"));

    document.getElementById("register-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const order = [
        ["name", nameEl],
        ["email", emailEl],
        ["mobile", mobEl],
        ["pw", pwEl],
        ["pw2", pw2El],
        ["terms", termsEl]
      ];
      let firstBad = null;
      for (const [k, el] of order) {
        if (!check(k) && !firstBad) firstBad = el;
      }
      if (firstBad) {
        firstBad.focus();
        return;
      }

      const res = await STORE.auth.register({
        name: nameEl.value,
        email: emailEl.value,
        mobile: mobEl.value,
        password: pwEl.value
      });

      if (!res.ok) {
        infoEl.innerHTML = `<div class="inline-banner is-error">${escapeHtml(res.error)}</div>`;
        if (res.field === "email") emailEl.focus();
        else if (res.field === "mobile") mobEl.focus();
        return;
      }

      updateAuthLinks();
      const dest = postLoginRedirect || "#/account";
      postLoginRedirect = "#/account";
      window.location.hash = dest;
    });
  }

  function renderAccountPage() {
    const user = STORE.auth.getUser();
    if (!user) {
      postLoginRedirect = "#/account";
      window.location.hash = "#/login";
      return;
    }

    const orders = STORE.getOrdersForCurrentUser();
    const addr = user.address;

    appEl.innerHTML = `
      <div class="store-page">
        <div class="container">
          ${renderBackBarHtml("#/shop")}
          <div style="display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; margin-bottom: 32px;">
            <div>
              <span class="mono-label orange">MY ACCOUNT</span>
              <h1 class="display-store" data-page-heading tabindex="-1">Hello, <span class="accent-word">${escapeHtml(user.name.split(/\s+/)[0])}</span></h1>
            </div>
            <button type="button" id="logout-btn" class="btn btn-ghost">Log out</button>
          </div>

          <div class="account-grid">
            <div class="order-card" style="display: flex; flex-direction: column; gap: 18px;">
              <div>
                <span class="mono-label orange">PROFILE</span>
                <p style="margin: 8px 0 4px; color: var(--white); font-weight: 500;">${escapeHtml(user.name)}</p>
                <p class="mono-label">${escapeHtml(user.email)}</p>
                <p class="mono-label">+91 ${escapeHtml(user.mobile)}</p>
              </div>
              <div style="border-top: 1px solid var(--hairline); padding-top: 16px;">
                <span class="mono-label orange">SAVED ADDRESS</span>
                ${addr
        ? `<p style="margin: 8px 0 0; font-size: 14px; color: var(--white);">
                         ${escapeHtml(addr.address1)}${addr.address2 ? ", " + escapeHtml(addr.address2) : ""}<br />
                         ${escapeHtml(addr.city)}, ${escapeHtml(addr.state)} — ${escapeHtml(addr.pin)}
                       </p>`
        : `<p class="body-copy" style="margin-top: 8px;">Saved automatically on your first order.</p>`
      }
              </div>
            </div>

            <div class="order-card">
              <span class="mono-label orange">ORDER HISTORY (${orders.length})</span>
              ${orders.length === 0
        ? `<p class="body-copy" style="margin-top: 12px;">No orders placed yet.</p>
                     <a href="#/shop" class="btn btn-primary" style="margin-top: 16px;">Shop Accessories</a>`
        : `<div class="hairline-list" style="margin-top: 16px;">
                       ${orders
          .map(
            (o) => `
                         <div style="padding: 16px 0; border-bottom: 1px solid var(--hairline); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
                           <div>
                             <span class="mono-label orange">${escapeHtml(o.id)}</span>
                             <p style="margin: 4px 0; color: var(--white);">${o.items.length} item(s) · ${STORE.formatINR(o.totalPaise)}</p>
                             <span class="mono-label">${new Date(o.createdAt).toLocaleDateString("en-IN")} · ${escapeHtml(o.status)}</span>
                           </div>
                           <a href="#/order/${escapeHtml(o.id)}" class="btn btn-ghost btn-sm">View order</a>
                         </div>`
          )
          .join("")}
                     </div>`
      }
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById("logout-btn").addEventListener("click", () => {
      STORE.auth.logout();
      updateAuthLinks();
      window.location.hash = "#/login";
    });
  }

  // ---- Checkout Page (#/checkout) ----
  function renderCheckoutPage() {
    const summary = STORE.calcSummary();
    if (summary.items.length === 0) {
      renderCartPage("YOUR CART IS EMPTY. ADD ACCESSORIES BEFORE CHECKING OUT.");
      return;
    }

    const user = STORE.auth.getUser();
    const state = STORE.getCheckoutState();
    const d = state.details;
    const isDemo = CFG.store.PAYMENT_MODE === "demo";

    appEl.innerHTML = `
      <div class="store-page">
        <div class="container">
          ${renderBackBarHtml("#/cart")}
          <div class="section-header" style="margin-bottom: 20px;">
            <span class="mono-label orange">CHECKOUT — HUNTERZ STORE</span>
            <h1 class="display-store" data-page-heading tabindex="-1">Secure <span class="accent-word">checkout</span></h1>
          </div>

          ${isDemo
        ? `<div class="inline-banner is-orange" style="margin-bottom: 24px;">DEMO CHECKOUT — NO REAL PAYMENT IS TAKEN</div>`
        : ""
      }

          ${!user
        ? `<div class="summary-box" style="margin-bottom: 24px; flex-direction: row; justify-content: space-between; align-items: center; flex-wrap: wrap;">
                   <div>
                     <span class="mono-label orange">ACCOUNT OR GUEST</span>
                     <p class="body-copy" style="margin-top: 4px;">Sign in to use member coupons like WELCOME5, or continue below as a guest.</p>
                   </div>
                   <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                     <button type="button" id="chk-go-login" class="btn btn-ghost btn-sm">Login / Register</button>
                     <span class="chip-btn is-active" style="cursor: default;">Continuing as Guest</span>
                   </div>
                 </div>`
        : ""
      }

          <div class="checkout-stepper" role="tablist" aria-label="Checkout steps">
            <div class="step-pill ${state.step === 1 ? "is-active" : state.step > 1 ? "is-done" : ""}">
              <span class="num-badge">01</span> DETAILS
            </div>
            <div class="step-pill ${state.step === 2 ? "is-active" : state.step > 2 ? "is-done" : ""}">
              <span class="num-badge">02</span> PAYMENT
            </div>
            <div class="step-pill ${state.step === 3 ? "is-active" : ""}">
              <span class="num-badge">03</span> REVIEW
            </div>
          </div>

          <div class="checkout-grid">
            <div id="checkout-step-mount"></div>

            <aside class="checkout-summary-sticky">
              <button type="button" id="mobile-summary-btn" class="btn btn-ghost mobile-summary-toggle" aria-expanded="false">
                <span>Order Summary (${summary.itemCount} items)</span>
                <span>${STORE.formatINR(summary.totalPaise)}</span>
              </button>
              <div id="checkout-summary-content" class="checkout-summary-content is-collapsed">
                ${renderSummaryBoxHtml(summary, { showCoupon: true, showCheckoutBtn: false })}
              </div>
            </aside>
          </div>
        </div>
      </div>
    `;

    const loginBtn = document.getElementById("chk-go-login");
    if (loginBtn) {
      loginBtn.addEventListener("click", () => {
        postLoginRedirect = "#/checkout";
        window.location.hash = "#/login";
      });
    }

    const mobileToggle = document.getElementById("mobile-summary-btn");
    const summaryContent = document.getElementById("checkout-summary-content");
    if (mobileToggle && summaryContent) {
      mobileToggle.addEventListener("click", () => {
        const collapsed = summaryContent.classList.toggle("is-collapsed");
        mobileToggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
      });
    }

    bindCartItemAndCouponHandlers(document.querySelector(".checkout-summary-sticky"), () => renderCheckoutPage());

    const stepMount = document.getElementById("checkout-step-mount");
    if (state.step === 1) renderCheckoutStep1(stepMount, state);
    else if (state.step === 2) renderCheckoutStep2(stepMount, state, summary);
    else renderCheckoutStep3(stepMount, state, summary);
  }

  function renderCheckoutStep1(mount, state) {
    const d = state.details;
    mount.innerHTML = `
      <form id="chk-step1-form" class="enquiry-panel" novalidate>
        <h2 class="display-sub">01 — Billing &amp; <span class="accent-word">delivery</span> details</h2>
        <div class="form-stack">
          <div class="field">
            <span class="field-label">Delivery option</span>
            <div class="form-row-2">
              <label class="payment-panel ${d.deliveryMode === "delivery" ? "is-selected" : ""}" style="padding: 12px 14px; cursor: pointer;">
                <span class="radio-row" style="display:flex; align-items:center; gap:10px;">
                  <input type="radio" name="deliveryMode" value="delivery" ${d.deliveryMode === "delivery" ? "checked" : ""} />
                  <span>Delivery to this address</span>
                </span>
              </label>
              <label class="payment-panel ${d.deliveryMode === "pickup" ? "is-selected" : ""}" style="padding: 12px 14px; cursor: pointer;">
                <span class="radio-row" style="display:flex; align-items:center; gap:10px;">
                  <input type="radio" name="deliveryMode" value="pickup" ${d.deliveryMode === "pickup" ? "checked" : ""} />
                  <span>Pick up from store (Free)</span>
                </span>
              </label>
            </div>
          </div>

          <div class="field">
            <label for="chk-name" class="field-label">Full name</label>
            <input id="chk-name" type="text" class="input" value="${escapeHtml(d.name)}" required autocomplete="name" />
            <span class="field-error" id="err-chk-name" aria-live="polite"></span>
          </div>

          <div class="form-row-2">
            <div class="field">
              <label for="chk-mobile" class="field-label">Mobile number</label>
              <div class="input-group">
                <span class="input-prefix">+91</span>
                <input id="chk-mobile" type="tel" class="input" inputmode="numeric" maxlength="10" value="${escapeHtml(d.mobile)}" required autocomplete="tel-national" />
              </div>
              <span class="field-error" id="err-chk-mobile" aria-live="polite"></span>
            </div>

            <div class="field">
              <label for="chk-email" class="field-label">Email address</label>
              <input id="chk-email" type="email" class="input" value="${escapeHtml(d.email)}" required autocomplete="email" />
              <span class="field-error" id="err-chk-email" aria-live="polite"></span>
            </div>
          </div>

          <div class="field">
            <label for="chk-addr1" class="field-label">Address line 1</label>
            <input id="chk-addr1" type="text" class="input" value="${escapeHtml(d.address1)}" required autocomplete="address-line1" />
            <span class="field-error" id="err-chk-addr1" aria-live="polite"></span>
          </div>

          <div class="field">
            <label for="chk-addr2" class="field-label">Address line 2 (optional)</label>
            <input id="chk-addr2" type="text" class="input" value="${escapeHtml(d.address2)}" autocomplete="address-line2" />
          </div>

          <div class="form-row-2">
            <div class="field">
              <label for="chk-city" class="field-label">City</label>
              <input id="chk-city" type="text" class="input" value="${escapeHtml(d.city)}" required autocomplete="address-level2" />
              <span class="field-error" id="err-chk-city" aria-live="polite"></span>
            </div>

            <div class="field">
              <label for="chk-state" class="field-label">State / UT</label>
              <select id="chk-state" class="select">
                ${CFG.store.indianStates
        .map((st) => `<option value="${escapeHtml(st)}" ${d.state === st ? "selected" : ""}>${escapeHtml(st)}</option>`)
        .join("")}
              </select>
            </div>
          </div>

          <div class="form-row-2">
            <div class="field">
              <label for="chk-pin" class="field-label">PIN code (6 digits)</label>
              <input id="chk-pin" type="text" class="input" inputmode="numeric" maxlength="6" value="${escapeHtml(d.pin)}" required autocomplete="postal-code" />
              <span class="field-error" id="err-chk-pin" aria-live="polite"></span>
            </div>

            <div class="field">
              <label for="chk-gstin" class="field-label">GSTIN (optional, 15 chars)</label>
              <input id="chk-gstin" type="text" class="input" maxlength="15" value="${escapeHtml(d.gstin)}" placeholder="e.g. 37AAAAA0000A1Z5" />
              <span class="field-error" id="err-chk-gstin" aria-live="polite"></span>
            </div>
          </div>

          <label class="checkbox-row">
            <input type="checkbox" id="chk-billing-same" ${d.billingSame ? "checked" : ""} />
            <span>Billing address is same as delivery</span>
          </label>

          <div id="chk-billing-extra" style="display: ${d.billingSame ? "none" : "flex"}; flex-direction: column; gap: 14px; padding: 14px; border: 1px solid var(--hairline);">
            <span class="mono-label orange">BILLING ADDRESS</span>
            <div class="field">
              <label for="chk-b-addr1" class="field-label">Billing address line 1</label>
              <input id="chk-b-addr1" type="text" class="input" value="${escapeHtml(d.billingAddress1)}" />
              <span class="field-error" id="err-chk-b-addr1" aria-live="polite"></span>
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="chk-b-city" class="field-label">City</label>
                <input id="chk-b-city" type="text" class="input" value="${escapeHtml(d.billingCity)}" />
                <span class="field-error" id="err-chk-b-city" aria-live="polite"></span>
              </div>
              <div class="field">
                <label for="chk-b-pin" class="field-label">PIN code</label>
                <input id="chk-b-pin" type="text" class="input" inputmode="numeric" maxlength="6" value="${escapeHtml(d.billingPin)}" />
                <span class="field-error" id="err-chk-b-pin" aria-live="polite"></span>
              </div>
            </div>
          </div>

          <div class="field">
            <label for="chk-note" class="field-label">Order note (optional)</label>
            <textarea id="chk-note" class="textarea" placeholder="Vehicle model or delivery instructions">${escapeHtml(d.note)}</textarea>
          </div>

          <button type="submit" class="btn btn-primary btn-full">Continue to Payment &rarr;</button>
        </div>
      </form>
    `;

    mount.querySelectorAll('input[name="deliveryMode"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        STORE.saveCheckoutState({ details: { deliveryMode: radio.value } });
        renderCheckoutPage();
      });
    });

    const billingChk = document.getElementById("chk-billing-same");
    const billingExtra = document.getElementById("chk-billing-extra");
    billingChk.addEventListener("change", () => {
      billingExtra.style.display = billingChk.checked ? "none" : "flex";
    });

    document.getElementById("chk-step1-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("chk-name");
      const mobile = document.getElementById("chk-mobile");
      const email = document.getElementById("chk-email");
      const addr1 = document.getElementById("chk-addr1");
      const addr2 = document.getElementById("chk-addr2");
      const city = document.getElementById("chk-city");
      const stateSel = document.getElementById("chk-state");
      const pin = document.getElementById("chk-pin");
      const gstin = document.getElementById("chk-gstin");
      const note = document.getElementById("chk-note");
      const bAddr1 = document.getElementById("chk-b-addr1");
      const bCity = document.getElementById("chk-b-city");
      const bPin = document.getElementById("chk-b-pin");

      const checks = [
        [name, name.value.trim().length >= 2, "err-chk-name", "ENTER YOUR FULL NAME"],
        [mobile, STORE.validateMobile(mobile.value), "err-chk-mobile", "ENTER A VALID 10-DIGIT INDIAN MOBILE"],
        [email, STORE.validateEmail(email.value), "err-chk-email", "ENTER A VALID EMAIL ADDRESS"],
        [addr1, addr1.value.trim().length >= 4, "err-chk-addr1", "ENTER YOUR STREET ADDRESS"],
        [city, city.value.trim().length >= 2, "err-chk-city", "ENTER YOUR CITY"],
        [pin, STORE.validatePIN(pin.value), "err-chk-pin", "ENTER A VALID 6-DIGIT PIN CODE"],
        [gstin, STORE.validateGSTIN(gstin.value), "err-chk-gstin", "INVALID 15-CHARACTER GSTIN FORMAT"]
      ];

      if (!billingChk.checked) {
        checks.push(
          [bAddr1, bAddr1.value.trim().length >= 4, "err-chk-b-addr1", "ENTER BILLING ADDRESS"],
          [bCity, bCity.value.trim().length >= 2, "err-chk-b-city", "ENTER BILLING CITY"],
          [bPin, STORE.validatePIN(bPin.value), "err-chk-b-pin", "ENTER 6-DIGIT BILLING PIN"]
        );
      }

      let firstBad = null;
      for (const [el, ok, errId, msg] of checks) {
        document.getElementById(errId).textContent = ok ? "" : msg;
        el.classList.toggle("is-invalid", !ok);
        if (!ok && !firstBad) firstBad = el;
      }

      if (firstBad) {
        firstBad.focus();
        return;
      }

      const mode = mount.querySelector('input[name="deliveryMode"]:checked').value;
      STORE.saveCheckoutState({
        step: 2,
        details: {
          name: name.value.trim(),
          mobile: STORE.normalizeMobile(mobile.value),
          email: email.value.trim(),
          address1: addr1.value.trim(),
          address2: addr2.value.trim(),
          city: city.value.trim(),
          state: stateSel.value,
          pin: pin.value.trim(),
          gstin: gstin.value.trim().toUpperCase(),
          deliveryMode: mode,
          billingSame: billingChk.checked,
          billingAddress1: bAddr1.value.trim(),
          billingCity: bCity.value.trim(),
          billingPin: bPin.value.trim(),
          note: note.value.trim()
        }
      });

      renderCheckoutPage();
    });
  }

  function renderCheckoutStep2(mount, state, summary) {
    const pm = state.paymentMethod;
    const totalLabel = STORE.formatINR(summary.totalPaise);
    const meta = state.paymentMeta;

    mount.innerHTML = `
      <div class="enquiry-panel">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;">
          <h2 class="display-sub">02 — Payment <span class="accent-word">method</span></h2>
          <button type="button" id="chk-back-1" class="text-link-orange">&larr; Edit details</button>
        </div>

        <div class="payment-panels" role="radiogroup" aria-label="Payment method">
          <!-- 1. UPI -->
          <div class="payment-panel ${pm === "upi" ? "is-selected" : ""}" data-pm="upi">
            <div class="payment-panel-head">
              <label>
                <input type="radio" name="paymentMethod" value="upi" ${pm === "upi" ? "checked" : ""} />
                <span>UPI (Google Pay, PhonePe, Paytm, BHIM)</span>
              </label>
              <span class="mono-label orange">INSTANT</span>
            </div>
            <div class="payment-panel-body">
              <div class="form-stack" style="margin-top: 0;">
                <div class="shop-chips" role="group" aria-label="UPI apps">
                  ${CFG.store.upiApps
        .map(
          (app) => `
                    <button type="button" class="chip-btn upi-app-chip ${meta.upiApp === app ? "is-active" : ""}" data-app="${escapeHtml(app)}">${escapeHtml(app)}</button>
                  `
        )
        .join("")}
                </div>
                <div class="field">
                  <label for="pay-upi-id" class="field-label">UPI ID</label>
                  <input id="pay-upi-id" type="text" class="input" placeholder="yourname@okhdfcbank" value="${escapeHtml(meta.upiId)}" autocomplete="off" />
                  <span class="field-error" id="err-pay-upi" aria-live="polite"></span>
                </div>
                <button type="button" id="btn-pay-upi" class="btn btn-primary btn-full">Pay ${totalLabel}</button>

                <div class="upi-qr-demo">
                  <div class="upi-qr-box">DEMO QR PLACEHOLDER</div>
                  <span class="mono-label">SCAN WITH ANY UPI APP (DEMO ONLY — NO REAL CHARGE)</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 2. Netbanking -->
          <div class="payment-panel ${pm === "netbanking" ? "is-selected" : ""}" data-pm="netbanking">
            <div class="payment-panel-head">
              <label>
                <input type="radio" name="paymentMethod" value="netbanking" ${pm === "netbanking" ? "checked" : ""} />
                <span>Netbanking</span>
              </label>
              <span class="mono-label">INDIAN BANKS</span>
            </div>
            <div class="payment-panel-body">
              <div class="bank-grid">
                ${CFG.store.popularBanks
        .map(
          (bank) => `
                  <button type="button" class="bank-tile ${meta.bank === bank ? "is-selected" : ""}" data-bank="${escapeHtml(bank)}">${escapeHtml(bank)}</button>
                `
        )
        .join("")}
              </div>
              <div class="field" style="margin-bottom: 16px;">
                <label for="pay-other-bank" class="field-label">Other banks</label>
                <select id="pay-other-bank" class="select">
                  <option value="">Select another bank...</option>
                  ${CFG.store.otherBanks
        .map((b) => `<option value="${escapeHtml(b)}" ${meta.bank === b ? "selected" : ""}>${escapeHtml(b)}</option>`)
        .join("")}
                </select>
                <span class="field-error" id="err-pay-bank" aria-live="polite"></span>
              </div>
              <button type="button" id="btn-pay-netbanking" class="btn btn-primary btn-full">Pay ${totalLabel}</button>
            </div>
          </div>

          <!-- 3. Debit / Credit Card -->
          <div class="payment-panel ${pm === "card" ? "is-selected" : ""}" data-pm="card">
            <div class="payment-panel-head">
              <label>
                <input type="radio" name="paymentMethod" value="card" ${pm === "card" ? "checked" : ""} />
                <span>Debit / Credit Card</span>
              </label>
              <span class="mono-label" id="card-network-badge">VISA · MC · RUPAY · AMEX</span>
            </div>
            <div class="payment-panel-body">
              <form id="pay-card-form" class="form-stack" style="margin-top: 0;" novalidate>
                <div class="field">
                  <label for="cc-number" class="field-label">Card number</label>
                  <input id="cc-number" type="text" class="input" inputmode="numeric" maxlength="23" placeholder="0000 0000 0000 0000" autocomplete="cc-number" />
                  <span class="field-error" id="err-cc-number" aria-live="polite"></span>
                </div>
                <div class="field">
                  <label for="cc-name" class="field-label">Name on card</label>
                  <input id="cc-name" type="text" class="input" autocomplete="cc-name" />
                  <span class="field-error" id="err-cc-name" aria-live="polite"></span>
                </div>
                <div class="form-row-2">
                  <div class="field">
                    <label for="cc-exp" class="field-label">Expiry (MM/YY)</label>
                    <input id="cc-exp" type="text" class="input" inputmode="numeric" maxlength="5" placeholder="MM/YY" autocomplete="cc-exp" />
                    <span class="field-error" id="err-cc-exp" aria-live="polite"></span>
                  </div>
                  <div class="field">
                    <label for="cc-csc" class="field-label">CVV</label>
                    <input id="cc-csc" type="password" class="input" inputmode="numeric" maxlength="4" placeholder="•••" autocomplete="cc-csc" />
                    <span class="field-error" id="err-cc-csc" aria-live="polite"></span>
                  </div>
                </div>
                <button type="submit" class="btn btn-primary btn-full">Pay ${totalLabel}</button>
              </form>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById("chk-back-1").addEventListener("click", () => {
      STORE.saveCheckoutState({ step: 1 });
      renderCheckoutPage();
    });

    // Radio panel switching
    mount.querySelectorAll('input[name="paymentMethod"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        STORE.saveCheckoutState({ paymentMethod: radio.value });
        renderCheckoutPage();
      });
    });

    // UPI handlers
    const upiInput = document.getElementById("pay-upi-id");
    mount.querySelectorAll(".upi-app-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const app = chip.getAttribute("data-app");
        const hints = {
          "Google Pay": "name@okaxis",
          "PhonePe": "name@ybl",
          "Paytm": "name@paytm",
          "BHIM": "name@upi"
        };
        if (!upiInput.value.trim()) upiInput.placeholder = hints[app] || "name@bank";
        STORE.saveCheckoutState({ paymentMeta: { upiApp: app } });
        mount.querySelectorAll(".upi-app-chip").forEach((c) => c.classList.toggle("is-active", c === chip));
      });
    });

    document.getElementById("btn-pay-upi").addEventListener("click", () => {
      const val = upiInput.value.trim();
      const err = document.getElementById("err-pay-upi");
      if (!STORE.validateUPI(val)) {
        err.textContent = "ENTER A VALID UPI ID (FORMAT: NAME@BANK)";
        upiInput.classList.add("is-invalid");
        upiInput.focus();
        return;
      }
      err.textContent = "";
      upiInput.classList.remove("is-invalid");
      STORE.saveCheckoutState({
        step: 3,
        paymentMethod: "upi",
        paymentMeta: { upiId: val }
      });
      renderCheckoutPage();
    });

    // Netbanking handlers
    const otherBankSel = document.getElementById("pay-other-bank");
    let chosenBank = meta.bank || "SBI";

    mount.querySelectorAll(".bank-tile").forEach((tile) => {
      tile.addEventListener("click", () => {
        chosenBank = tile.getAttribute("data-bank");
        otherBankSel.value = "";
        mount.querySelectorAll(".bank-tile").forEach((t) => t.classList.toggle("is-selected", t === tile));
      });
    });

    otherBankSel.addEventListener("change", () => {
      if (otherBankSel.value) {
        chosenBank = otherBankSel.value;
        mount.querySelectorAll(".bank-tile").forEach((t) => t.classList.remove("is-selected"));
      }
    });

    document.getElementById("btn-pay-netbanking").addEventListener("click", () => {
      if (!chosenBank) {
        document.getElementById("err-pay-bank").textContent = "SELECT A BANK TO CONTINUE";
        return;
      }
      STORE.saveCheckoutState({
        step: 3,
        paymentMethod: "netbanking",
        paymentMeta: { bank: chosenBank }
      });
      renderCheckoutPage();
    });

    // Card handlers (never persist raw card number, CVV, or expiry)
    const ccNum = document.getElementById("cc-number");
    const ccName = document.getElementById("cc-name");
    const ccExp = document.getElementById("cc-exp");
    const ccCsc = document.getElementById("cc-csc");
    const netBadge = document.getElementById("card-network-badge");

    ccNum.addEventListener("input", () => {
      const digits = ccNum.value.replace(/\D/g, "").slice(0, 19);
      ccNum.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
      const net = STORE.detectCardNetwork(digits);
      netBadge.textContent = net || "CARD";
      netBadge.classList.toggle("orange", Boolean(net));
    });

    ccExp.addEventListener("input", () => {
      const digits = ccExp.value.replace(/\D/g, "").slice(0, 4);
      ccExp.value = digits.length > 2 ? digits.slice(0, 2) + "/" + digits.slice(2) : digits;
    });

    document.getElementById("pay-card-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const digits = ccNum.value.replace(/\D/g, "");
      const network = STORE.detectCardNetwork(digits);
      const expectedCvvLen = network === "AMEX" ? 4 : 3;
      const cvvDigits = ccCsc.value.replace(/\D/g, "");

      const checks = [
        [ccNum, STORE.luhnCheck(digits), "err-cc-number", "ENTER A VALID CARD NUMBER"],
        [ccName, ccName.value.trim().length >= 2, "err-cc-name", "ENTER THE NAME ON CARD"],
        [ccExp, STORE.validateCardExpiry(ccExp.value), "err-cc-exp", "ENTER A VALID FUTURE EXPIRY (MM/YY)"],
        [ccCsc, cvvDigits.length === expectedCvvLen, "err-cc-csc", `ENTER ${expectedCvvLen}-DIGIT CVV`]
      ];

      let firstBad = null;
      for (const [el, ok, errId, msg] of checks) {
        document.getElementById(errId).textContent = ok ? "" : msg;
        el.classList.toggle("is-invalid", !ok);
        if (!ok && !firstBad) firstBad = el;
      }

      if (firstBad) {
        firstBad.focus();
        return;
      }

      const last4 = digits.slice(-4);
      // Immediately clear sensitive card fields from DOM
      ccNum.value = "";
      ccExp.value = "";
      ccCsc.value = "";

      STORE.saveCheckoutState({
        step: 3,
        paymentMethod: "card",
        paymentMeta: {
          cardLast4: last4,
          cardNetwork: network || "CARD"
        }
      });
      renderCheckoutPage();
    });
  }

  function renderCheckoutStep3(mount, state, summary) {
    const d = state.details;
    let methodLine = "UPI";
    if (state.paymentMethod === "upi") methodLine = "UPI (" + (state.paymentMeta.upiId || "Demo") + ")";
    else if (state.paymentMethod === "netbanking") methodLine = "Netbanking (" + (state.paymentMeta.bank || "Bank") + ")";
    else if (state.paymentMethod === "card") {
      methodLine = "Card (" + (state.paymentMeta.cardNetwork || "Card") + " •••• " + (state.paymentMeta.cardLast4 || "XXXX") + ")";
    }

    mount.innerHTML = `
      <div class="enquiry-panel" id="chk-review-box">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;">
          <h2 class="display-sub">03 — Review &amp; <span class="accent-word">confirm</span></h2>
          <button type="button" id="chk-back-2" class="text-link-orange">&larr; Change payment</button>
        </div>

        <div class="hairline-list" style="margin-top: 20px;">
          <div style="padding: 14px 0; border-bottom: 1px solid var(--hairline);">
            <span class="mono-label orange">DELIVERY DETAILS</span>
            <p style="margin: 6px 0 0; color: var(--white);">
              ${escapeHtml(d.name)} · +91 ${escapeHtml(d.mobile)} · ${escapeHtml(d.email)}<br />
              ${escapeHtml(d.address1)}${d.address2 ? ", " + escapeHtml(d.address2) : ""}, ${escapeHtml(d.city)}, ${escapeHtml(d.state)} — ${escapeHtml(d.pin)}
              ${d.gstin ? "<br />GSTIN: " + escapeHtml(d.gstin) : ""}
            </p>
          </div>
          <div style="padding: 14px 0; border-bottom: 1px solid var(--hairline);">
            <span class="mono-label orange">PAYMENT METHOD</span>
            <p style="margin: 6px 0 0; color: var(--white);">${escapeHtml(methodLine)}</p>
          </div>
          <div style="padding: 14px 0; border-bottom: 1px solid var(--hairline);">
            <span class="mono-label orange">ITEMS (${summary.itemCount})</span>
            ${summary.items
        .map(
          (i) => `
              <div style="display:flex; justify-content:space-between; margin-top:8px; color:var(--white); font-size:14px;">
                <span>${escapeHtml(i.name)} &times; ${i.qty}</span>
                <span class="mono-label" style="color:var(--white);">${STORE.formatINR(i.lineTotalPaise)}</span>
              </div>
            `
        )
        .join("")}
          </div>
        </div>

        <div class="form-stack">
          <label class="checkbox-row">
            <input type="checkbox" id="chk-terms" />
            <span>I accept the Hunterz Car Accessories terms of sale and 7-day unused accessory return policy.</span>
          </label>
          <span class="field-error" id="err-chk-terms" aria-live="polite"></span>

          <div id="chk-process-status" aria-live="polite"></div>

          <button type="button" id="btn-place-order" class="btn btn-primary btn-full">Place order · ${STORE.formatINR(summary.totalPaise)}</button>
        </div>
      </div>
    `;

    document.getElementById("chk-back-2").addEventListener("click", () => {
      STORE.saveCheckoutState({ step: 2 });
      renderCheckoutPage();
    });

    const placeBtn = document.getElementById("btn-place-order");
    const termsChk = document.getElementById("chk-terms");
    const errTerms = document.getElementById("err-chk-terms");
    const statusBox = document.getElementById("chk-process-status");

    async function processOrder(simulateFailure = CFG.store.DEMO_SIMULATE_FAILURE) {
      if (!termsChk.checked) {
        errTerms.textContent = "PLEASE ACCEPT THE TERMS AND RETURN POLICY";
        termsChk.focus();
        return;
      }
      errTerms.textContent = "";
      placeBtn.disabled = true;

      if (CFG.store.PAYMENT_MODE === "live") {
        statusBox.innerHTML = `<div class="inline-banner is-orange">CONNECTING TO PAYMENT GATEWAY...</div>`;
        const liveRes = await STORE.startRealPayment({ state, summary });
        if (!liveRes.ok) {
          statusBox.innerHTML = `<div class="inline-banner is-error">${escapeHtml(liveRes.error)}</div>`;
          placeBtn.disabled = false;
        }
        return;
      }

      statusBox.innerHTML = `<div class="inline-banner is-orange">PROCESSING DEMO PAYMENT — PLEASE WAIT...</div>`;
      await new Promise((r) => window.setTimeout(r, CFG.store.DEMO_PROCESSING_MS));

      if (simulateFailure) {
        statusBox.innerHTML = `
          <div class="inline-banner is-error" style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
            <span>DEMO PAYMENT DECLINED — TEST FAILURE STATE.</span>
            <button type="button" id="btn-retry-pay" class="btn btn-primary btn-sm">Try again</button>
          </div>
        `;
        placeBtn.disabled = false;
        document.getElementById("btn-retry-pay").addEventListener("click", () => processOrder(false));
        return;
      }

      const order = STORE.createOrder(state);
      updateCartBadges();
      if (order) {
        window.location.hash = "#/order/" + order.id;
      }
    }

    placeBtn.addEventListener("click", () => processOrder(CFG.store.DEMO_SIMULATE_FAILURE));
  }

  // ---- Order Confirmation & Printable Invoice (#/order/<id>) ----
  function renderOrderPage(orderId) {
    const order = STORE.getOrderById(orderId);
    if (!order) {
      appEl.innerHTML = `
        <div class="store-page">
          <div class="container">
            ${renderBackBarHtml("#/shop")}
            <h1 class="display-store" data-page-heading tabindex="-1">Order not <span class="accent-word">found</span></h1>
            <p class="body-copy" style="margin: 16px 0 24px;">We could not find order ${escapeHtml(orderId)} in this browser.</p>
            <a href="#/shop" class="btn btn-primary">Continue shopping</a>
          </div>
        </div>
      `;
      return;
    }

    const firstName = (order.address.name || "Customer").split(/\s+/)[0];
    const waOrderMsg = "Hi Hunterz Car Accessories, regarding my order " + order.id + ".";

    appEl.innerHTML = `
      <div class="store-page">
        <div class="container">
          ${renderBackBarHtml("#/shop")}
          <div class="order-card" style="max-width: 820px;">
            ${renderBrandLogoHtml("order", "order-logo")}
            <span class="mono-label orange">ORDER ${escapeHtml(order.status.toUpperCase())}</span>
            <h1 class="display-store" data-page-heading tabindex="-1" style="margin-top: 8px;">Thank you, <span class="accent-word">${escapeHtml(firstName)}</span></h1>
            <p class="mono-label" style="margin-top: 12px; color: var(--white);">ORDER ID: ${escapeHtml(order.id)} · ${new Date(order.createdAt).toLocaleString("en-IN")}</p>

            <div class="hairline-list" style="margin-top: 24px;">
              ${order.items
        .map(
          (i) => `
                <div style="display:flex; justify-content:space-between; padding:12px 0; border-bottom:1px solid var(--hairline); color:var(--white);">
                  <span>${escapeHtml(i.name)} &times; ${i.qty}</span>
                  <span class="mono-label" style="color:var(--white);">${STORE.formatINR(i.lineTotalPaise)}</span>
                </div>
              `
        )
        .join("")}
            </div>

            <div class="summary-lines" style="margin-top: 16px;">
              <div class="summary-line"><span>Subtotal</span><span>${STORE.formatINR(order.subtotalPaise)}</span></div>
              ${order.discountPaise > 0
        ? `<div class="summary-line" style="color: var(--ok);"><span>Coupon (${escapeHtml(order.couponUsed)})</span><span>-${STORE.formatINR(order.discountPaise)}</span></div>`
        : ""
      }
              <div class="summary-line"><span>Delivery</span><span>${order.deliveryPaise === 0 ? "FREE" : STORE.formatINR(order.deliveryPaise)}</span></div>
              <div class="summary-line"><span>GST (incl. 18% GST)</span><span>${STORE.formatINR(order.gstIncludedPaise)}</span></div>
              <div class="summary-line total"><span>Total Paid (${escapeHtml(order.paymentMethod)})</span><span>${STORE.formatINR(order.totalPaise)}</span></div>
            </div>

            <div style="display: flex; flex-wrap: wrap; gap: 12px; margin-top: 28px;">
              <button type="button" id="btn-download-invoice" class="btn btn-primary">Download invoice</button>
              <a href="${escapeHtml(whatsappUrl(waOrderMsg))}" target="_blank" rel="noopener noreferrer" class="btn btn-outline-orange">Chat on WhatsApp about this order</a>
              <a href="#/shop" class="btn btn-ghost">Continue shopping</a>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById("btn-download-invoice").addEventListener("click", () => {
      const invMount = document.getElementById("print-invoice");
      invMount.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #000; padding-bottom:14px;">
          <div style="display:flex; align-items:center;">
            ${renderBrandLogoHtml("invoice", "invoice-logo")}
            <div>
              <h1 style="margin:0; font-size:22px;">HUNTERZ CAR ACCESSORIES</h1>
              <p style="margin:4px 0 0; font-size:12px;">${escapeHtml(CFG.contact.address)}</p>
              <p style="margin:2px 0 0; font-size:12px;">Phone: ${escapeHtml(CFG.contact.phoneDisplay)} · Email: ${escapeHtml(CFG.contact.email)}</p>
            </div>
          </div>
          <div style="text-align:right;">
            <strong>TAX INVOICE (DEMO)</strong><br />
            Order ID: ${escapeHtml(order.id)}<br />
            Date: ${new Date(order.createdAt).toLocaleDateString("en-IN")}
          </div>
        </div>
        <p style="margin-top:14px; font-size:13px;">
          <strong>Billed To:</strong> ${escapeHtml(order.address.name)} (+91 ${escapeHtml(order.address.mobile)})<br />
          ${escapeHtml(order.address.address1)}${order.address.address2 ? ", " + escapeHtml(order.address.address2) : ""}, ${escapeHtml(order.address.city)}, ${escapeHtml(order.address.state)} - ${escapeHtml(order.address.pin)}
          ${order.address.gstin ? "<br />GSTIN: " + escapeHtml(order.address.gstin) : ""}
        </p>
        <table class="inv-table">
          <thead>
            <tr><th>Item</th><th>Qty</th><th>Unit Price</th><th>Total</th></tr>
          </thead>
          <tbody>
            ${order.items
          .map(
            (i) => `
              <tr>
                <td>${escapeHtml(i.name)}</td>
                <td>${i.qty}</td>
                <td>${STORE.formatINR(i.pricePaise)}</td>
                <td>${STORE.formatINR(i.lineTotalPaise)}</td>
              </tr>`
          )
          .join("")}
          </tbody>
        </table>
        <p style="text-align:right; font-size:14px;">
          Subtotal: ${STORE.formatINR(order.subtotalPaise)}<br />
          ${order.discountPaise > 0 ? "Discount (" + escapeHtml(order.couponUsed) + "): -" + STORE.formatINR(order.discountPaise) + "<br />" : ""}
          Delivery: ${order.deliveryPaise === 0 ? "FREE" : STORE.formatINR(order.deliveryPaise)}<br />
          Included 18% GST: ${STORE.formatINR(order.gstIncludedPaise)}<br />
          <strong>Total: ${STORE.formatINR(order.totalPaise)}</strong><br />
          Payment: ${escapeHtml(order.paymentMethod)}
        </p>
      `;
      window.print();
    });
  }

  // ---- Router ----
  function resolveRoute() {
    const raw = window.location.hash || "#/";
    const path = raw.replace(/^#/, "") || "/";
    const parts = path.split("/").filter(Boolean);

    let restoreEntry = null;
    if (!initialRouteResolved) {
      initialRouteResolved = true;
      activeHash = raw;
    } else {
      const stHc =
        window.history.state && typeof window.history.state.hc === "number"
          ? window.history.state.hc
          : null;
      if (stHc !== null && stHc < activeHistoryIdx) {
        while (navHistoryStack.length > 0 && navHistoryStack[navHistoryStack.length - 1].hc > stHc) {
          navHistoryStack.pop();
        }
        if (navHistoryStack.length > 0 && navHistoryStack[navHistoryStack.length - 1].hc === stHc) {
          restoreEntry = navHistoryStack.pop();
        }
        activeHistoryIdx = stHc;
      } else if (stHc !== null && stHc > activeHistoryIdx) {
        navHistoryStack.push({ hash: activeHash, scrollY: lastScrollY, hc: activeHistoryIdx });
        activeHistoryIdx = stHc;
      } else {
        navHistoryStack.push({ hash: activeHash, scrollY: lastScrollY, hc: activeHistoryIdx });
        activeHistoryIdx = navHistoryStack.length;
        try {
          window.history.replaceState({ hc: activeHistoryIdx }, "", window.location.href);
        } catch { }
      }
      activeHash = raw;
    }

    stopHomeEffects();
    stopSmoothScroll();
    closeMobileMenu();

    const homeSectionAlias = {
      services: "section-services",
      pricing: "section-pricing",
      about: "section-statement",
      visit: "section-visit"
    };

    const isHomeRoute = path === "/" || Boolean(homeSectionAlias[parts[0]]);
    document.body.classList.toggle("is-home", isHomeRoute);
    navEl.classList.toggle("is-solid", !isHomeRoute);

    if (isHomeRoute) {
      currentRoute = "home";
      renderHome();
      startFramePreloading(landedOnHome && !preloaderStarted);

      if (restoreEntry && typeof restoreEntry.scrollY === "number") {
        const y = restoreEntry.scrollY;
        window.requestAnimationFrame(() => window.scrollTo(0, y));
      } else if (parts[0] && homeSectionAlias[parts[0]]) {
        const targetEl = document.getElementById(homeSectionAlias[parts[0]]);
        if (targetEl) {
          window.requestAnimationFrame(() => scrollToWithNavOffset(targetEl));
        }
      } else {
        window.scrollTo(0, 0);
      }
    } else {
      currentRoute = parts[0];

      if (!restoreEntry) {
        window.scrollTo(0, 0);
      }

      if (parts[0] === "shop" || parts[0] === "products") {
        renderShopPage();
      } else if (parts[0] === "product" && parts[1]) renderProductPage(parts[1]);
      else if (parts[0] === "cart") renderCartPage();
      else if (parts[0] === "login") renderLoginPage();
      else if (parts[0] === "register") renderRegisterPage();
      else if (parts[0] === "account") renderAccountPage();
      else if (parts[0] === "checkout") renderCheckoutPage();
      else if (parts[0] === "order" && parts[1]) renderOrderPage(parts[1]);
      else {
        window.location.hash = "#/";
        return;
      }

      if (restoreEntry && typeof restoreEntry.scrollY === "number") {
        const y = restoreEntry.scrollY;
        window.requestAnimationFrame(() => window.scrollTo(0, y));
      }
      markSiteReadyForReveal();
    }

    // Move keyboard focus to page heading after route render (unless restoring scroll position)
    const heading = appEl.querySelector("[data-page-heading]");
    if (heading && !restoreEntry) {
      heading.focus({ preventScroll: true });
    }
    syncNavScrollState();
  }

  // ---- Nav, Scroll, Mobile Menu & Drawer Events ----
  function syncNavScrollState() {
    const y = window.scrollY;
    if (currentRoute === "home") {
      navEl.classList.toggle("is-scrolled", y > 24);
    } else {
      navEl.classList.add("is-solid");
      navEl.classList.add("is-scrolled");
    }
    navEl.classList.remove("is-hidden");
    lastScrollY = y;

    if (backToTopBtn) {
      backToTopBtn.classList.toggle("is-visible", y > 420);
    }
  }

  function openMobileMenu() {
    mobileMenu.hidden = false;
    document.body.classList.add("menu-open");
    navMenuBtn.setAttribute("aria-expanded", "true");
    mobileMenuClose.focus();
  }

  function closeMobileMenu() {
    if (mobileMenu.hidden) return;
    mobileMenu.hidden = true;
    document.body.classList.remove("menu-open");
    navMenuBtn.setAttribute("aria-expanded", "false");
  }

  window.addEventListener("scroll", syncNavScrollState, { passive: true });
  window.addEventListener("hashchange", resolveRoute);

  navCartBtn.addEventListener("click", openCartDrawer);
  cartDrawerClose.addEventListener("click", () => closeCartDrawer());
  cartBackdrop.addEventListener("click", () => closeCartDrawer());
  if (bookingDrawerClose) bookingDrawerClose.addEventListener("click", () => closeBookingDrawer());
  if (bookingBackdrop) bookingBackdrop.addEventListener("click", () => closeBookingDrawer());
  if (navBookBtn) {
    navBookBtn.addEventListener("click", (e) => {
      e.preventDefault();
      openBookingDrawer();
    });
  }
  document.addEventListener("click", (e) => {
    const openBtn = e.target.closest("[data-open-booking-drawer]");
    if (!openBtn) return;
    e.preventDefault();
    openBookingDrawer();
  });
  navMenuBtn.addEventListener("click", openMobileMenu);
  mobileMenuClose.addEventListener("click", closeMobileMenu);
  if (mobileMenu) {
    mobileMenu.addEventListener("click", (e) => {
      if (e.target.closest("a")) closeMobileMenu();
    });
  }

  backToTopBtn.addEventListener("click", () => {
    smoothScrollToY(0);
  });

  const floatingHomeBtn = document.getElementById("floating-home");
  if (floatingHomeBtn) {
    floatingHomeBtn.addEventListener("click", (e) => {
      if (currentRoute === "home" && (window.location.hash === "#/" || !window.location.hash)) {
        e.preventDefault();
        smoothScrollToY(0);
      }
    });
  }

  // Delegated universal BACK button handler across all inner pages
  document.addEventListener("click", (e) => {
    const backBtn = e.target.closest("[data-back-btn]");
    if (!backBtn) return;
    e.preventDefault();
    goBackInRouter(backBtn.getAttribute("data-back-fallback"));
  });

  // Same-route smooth scroll for Services/Pricing/Visit links
  document.addEventListener("click", (e) => {
    const link = e.target.closest("[data-scroll-target]");
    if (!link) return;
    const targetKey = link.getAttribute("data-scroll-target");
    const idMap = {
      services: "section-services",
      pricing: "section-pricing",
      about: "section-statement",
      visit: "section-visit",
      "enquiry-form": "enquiry-form"
    };
    const targetId = idMap[targetKey];
    if (currentRoute === "home" && targetId) {
      e.preventDefault();
      closeMobileMenu();
      const el = document.getElementById(targetId);
      if (el) scrollToWithNavOffset(el);
    }
  });

  // Escape & Focus trap for Cart Drawer, Booking Drawer + Mobile Menu
  document.addEventListener("keydown", (e) => {
    const activeDrawer =
      bookingDrawer && !bookingDrawer.hidden
        ? bookingDrawer
        : !cartDrawer.hidden
          ? cartDrawer
          : null;
    if (e.key === "Escape") {
      if (bookingDrawer && !bookingDrawer.hidden) closeBookingDrawer();
      else if (!cartDrawer.hidden) closeCartDrawer();
      else if (!mobileMenu.hidden) closeMobileMenu();
    } else if (e.key === "Tab" && activeDrawer) {
      const focusables = activeDrawer.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])');
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  reducedMotionQuery.addEventListener("change", () => {
    updateMotionClasses();
    resolveRoute();
  });
  finePointerQuery.addEventListener("change", updateMotionClasses);

  // ---- Boot ----
  updateMotionClasses();
  initCustomCursor();
  initSmoothScroll();
  syncGlobalChrome();
  initPreloaderVideo();
  resolveRoute();
})();
