/*
  Wu Haoyang — personal site behaviour.

  Everything here is progressive enhancement:
  the page is complete and readable with this file missing. The module only adds
  the Fluent theme switch, scroll-spy for the app bar, the nav highlight, a
  scroll reveal, the copy-email affordance, the back-to-top button and print
  expansion for the accordions.
*/

(() => {
  "use strict";

  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ------------------------------------------------------------- theming --- */

  const THEME_KEY = "wu-theme";
  const themeToggle = document.getElementById("themeToggle");
  const themeColor = document.getElementById("themeColor");
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

  const readStoredTheme = () => {
    try {
      const value = localStorage.getItem(THEME_KEY);
      return value === "light" || value === "dark" ? value : null;
    } catch (error) {
      return null;
    }
  };

  const writeStoredTheme = (value) => {
    try {
      localStorage.setItem(THEME_KEY, value);
    } catch (error) {
      /* Private mode or blocked storage: the theme still applies for this page. */
    }
  };

  const paintThemeMeta = (isDark) => {
    if (themeColor) {
      themeColor.setAttribute("content", isDark ? "#141414" : "#f3f3f3");
    }
  };

  const applyTheme = (mode, persist) => {
    const isDark = mode === "dark";
    root.dataset.theme = isDark ? "dark" : "light";
    root.style.colorScheme = isDark ? "dark" : "light";
    paintThemeMeta(isDark);

    if (themeToggle) {
      themeToggle.setAttribute("aria-pressed", String(isDark));
      const label = isDark ? "Switch to light theme" : "Switch to dark theme";
      themeToggle.setAttribute("aria-label", label);
      themeToggle.setAttribute("title", label);

      const visibleLabel = themeToggle.querySelector(".theme-toggle-label");
      if (visibleLabel) {
        visibleLabel.textContent = isDark ? "Light" : "Dark";
      }
    }

    if (persist) {
      writeStoredTheme(isDark ? "dark" : "light");
    }
  };

  applyTheme(readStoredTheme() || (systemDark.matches ? "dark" : "light"), false);

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      applyTheme(next, true);
    });
  }

  const handleSystemTheme = (event) => {
    if (!readStoredTheme()) {
      applyTheme(event.matches ? "dark" : "light", false);
    }
  };

  if (typeof systemDark.addEventListener === "function") {
    systemDark.addEventListener("change", handleSystemTheme);
  } else if (typeof systemDark.addListener === "function") {
    systemDark.addListener(handleSystemTheme);
  }

  /* --------------------------------------------------------- app bar lift --- */

  const appbar = document.getElementById("appbar");

  if (appbar) {
    let ticking = false;
    const syncAppbar = () => {
      appbar.classList.toggle("is-scrolled", window.scrollY > 4);
      ticking = false;
    };

    syncAppbar();
    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(syncAppbar);
        }
      },
      { passive: true }
    );
  }

  /* --------------------------------------------------------- back to top --- */

  const toTop = document.getElementById("toTop");
  const footer = document.querySelector(".footer");
  const TO_TOP_THRESHOLD = 240;
  const TO_TOP_FOOTER_GAP = 16;

  if (toTop) {
    let ticking = false;
    const syncToTop = () => {
      const show = window.scrollY > TO_TOP_THRESHOLD;
      toTop.classList.toggle("is-visible", show);

      if (footer && show) {
        const lift = window.innerHeight - footer.getBoundingClientRect().top + TO_TOP_FOOTER_GAP;
        if (lift > 0) {
          toTop.style.setProperty("--to-top-lift", `${lift}px`);
        } else {
          toTop.style.removeProperty("--to-top-lift");
        }
      } else {
        toTop.style.removeProperty("--to-top-lift");
      }

      ticking = false;
    };

    const requestSync = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(syncToTop);
      }
    };

    syncToTop();
    window.addEventListener("scroll", requestSync, { passive: true });
    window.addEventListener("resize", requestSync);
  }

  /* ------------------------------------------------------------ scroll spy --- */

  const navLinks = Array.from(document.querySelectorAll('.nav-link[href^="#"]'));
  /*
    Only sections in the main column take part in the scroll spy. The sidebar
    cards (Skills, Contact) sit beside the main column and stay on screen next to
    Education/Experience, so letting them compete for the highlight would make
    the underline jump to a card the reader is not actually reading.
  */
  const navTargets = navLinks
    .map((link) => ({ link, section: document.querySelector(link.getAttribute("href")) }))
    .filter((item) => item.section && item.section.closest(".col-main"));

  if (navTargets.length) {
    let spyFrame = 0;

    const setCurrent = (section) => {
      navLinks.forEach((link) => {
        if (section && link.getAttribute("href") === `#${section.id}`) {
          link.setAttribute("aria-current", "location");
        } else {
          link.removeAttribute("aria-current");
        }
      });
    };

    const syncSpy = () => {
      spyFrame = 0;
      const line = window.scrollY + 150;
      const ordered = navTargets
        .map((item) => ({
          section: item.section,
          top: item.section.getBoundingClientRect().top + window.scrollY,
        }))
        .sort((a, b) => a.top - b.top);

      let current = null;
      ordered.forEach((item) => {
        if (item.top <= line) {
          current = item.section;
        }
      });

      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom && ordered.length) {
        current = ordered[ordered.length - 1].section;
      }

      setCurrent(current);
    };

    const requestSpy = () => {
      if (!spyFrame) {
        spyFrame = window.requestAnimationFrame(syncSpy);
      }
    };

    syncSpy();
    window.addEventListener("scroll", requestSpy, { passive: true });
    window.addEventListener("resize", requestSpy);

    navLinks.forEach((link) => {
      link.addEventListener("click", () => {
        setCurrent(document.querySelector(link.getAttribute("href")));
      });
    });
  }

  /* ------------------------------------------------------- nav highlight --- */

  /*
    One tint for the whole app bar. It rests on the section the scroll spy has
    marked, moves to whatever the pointer or keyboard focus is on, and returns
    to the marked section when the bar is left — the bar reads as one surface
    instead of a label lighting up on its own.

    CSS cannot move a single background between siblings, which is the only
    reason this module exists: it reads the marked item (aria-current), lays the
    highlight over that item's box, and re-measures when the bar reflows. It
    never decides what is current.
  */
  const appbarInner = document.querySelector(".appbar-inner");
  const navPill = appbarInner && appbarInner.querySelector(".nav-pill");
  const pillItems = appbarInner
    ? Array.from(appbarInner.querySelectorAll(".brand, .nav-link"))
    : [];

  if (appbarInner && navPill && pillItems.length) {
    /* The stylesheet hands hover back to the links when this class is absent,
       so it tracks this module having run, not the page having any script. */
    root.classList.add("has-nav-pill");

    /* The pointer and the keyboard are tracked apart so one cannot clear the
       other: hovering a link while another has focus should still mark the
       hovered one, and moving focus away should not pull the mark off a link
       the pointer is resting on. */
    let hoverItem = null;
    let focusItem = null;
    let shown = false;
    let measureFrame = 0;

    const held = () => hoverItem || focusItem;

    const currentItem = () =>
      appbarInner.querySelector('.nav-link[aria-current="location"]');

    /*
      Lay the highlight over an item. Answers false when the item has no box to
      measure: a marked item is not necessarily a visible one, because the bar
      drops its links below 860px.
    */
    const place = (item, opacity) => {
      const host = appbarInner.getBoundingClientRect();
      const rect = item.getBoundingClientRect();

      if (!rect.width || !rect.height) {
        return false;
      }

      navPill.style.width = `${rect.width}px`;
      navPill.style.height = `${rect.height}px`;
      navPill.style.transform = `translate(${rect.left - host.left}px, ${rect.top - host.top}px)`;
      navPill.style.opacity = opacity;
      return true;
    };

    const hide = () => {
      navPill.style.opacity = "0";
      shown = false;
    };

    /*
      Appearing is a fade; moving is a slide. A highlight that has no box yet
      and animated to its item would sweep in from the bar's corner — motion
      that means nothing — so the first placement is applied without a
      transition and only the fade is seen. The slide earns its keep when it
      travels between two items the reader can compare.
    */
    const show = (item) => {
      if (shown && place(item, "1")) {
        return;
      }

      navPill.style.transition = "none";
      const placed = place(item, "0");
      void navPill.offsetWidth;
      navPill.style.transition = "";
      if (placed) {
        navPill.style.opacity = "1";
        shown = true;
      } else {
        hide();
      }
    };

    /* Hover and focus hold the mark where the reader is; the scroll spy's
       choice is what it falls back to. Above the first section nothing is
       current, so the bar is plain. */
    const settle = () => {
      const target = held() || currentItem();
      if (target) {
        show(target);
      } else {
        hide();
      }
    };

    /*
      The bar can rewrap or lose its links when the window changes, so the box
      is recomputed rather than animated across a reflow.
    */
    const remeasure = () => {
      measureFrame = 0;
      const target = held() || currentItem();
      navPill.style.transition = "none";
      if (target && place(target, "1")) {
        shown = true;
      } else {
        hide();
      }
      void navPill.offsetWidth;
      navPill.style.transition = "";
    };

    pillItems.forEach((item) => {
      item.addEventListener("pointerenter", () => {
        hoverItem = item;
        show(item);
      });
      /* Keyboard focus gets the same feedback as the pointer. */
      item.addEventListener("focus", () => {
        focusItem = item;
        show(item);
      });
    });

    appbarInner.addEventListener("pointerleave", () => {
      hoverItem = null;
      settle();
    });

    /* A keyboard user leaving the bar deserves the same return as a pointer
       user: moving between items inside the bar keeps the mark, leaving it
       lets the current section have it back. */
    appbarInner.addEventListener("focusout", (event) => {
      if (!appbarInner.contains(event.relatedTarget)) {
        focusItem = null;
        settle();
      }
    });

    /* The scroll spy rewrites aria-current as the reader moves; the mark
       follows it, unless the pointer or keyboard is already holding it
       somewhere else. */
    new MutationObserver(() => {
      if (!held()) {
        settle();
      }
    }).observe(appbarInner, {
      attributes: true,
      attributeFilter: ["aria-current"],
      subtree: true,
    });

    /* First paint: nothing is drawn until the first settle, so a page that
       opens mid-document fades its mark in where it belongs, and a page that
       opens at the top starts with a plain bar. */
    window.requestAnimationFrame(settle);

    window.addEventListener("resize", () => {
      if (!measureFrame) {
        measureFrame = window.requestAnimationFrame(remeasure);
      }
    });
    window.addEventListener("load", remeasure, { once: true });
  }

  /* ---------------------------------------------------------------- reveal --- */

  const revealItems = Array.from(document.querySelectorAll(".reveal"));

  if (!revealItems.length) {
    /* Nothing to do. */
  } else if (!("IntersectionObserver" in window) || reduceMotion.matches) {
    revealItems.forEach((item) => item.classList.add("is-inview"));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-inview");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 }
    );

    revealItems.forEach((item) => revealObserver.observe(item));
  }

  /* ------------------------------------------------------------- copy mail --- */

  const copyButtons = Array.from(document.querySelectorAll("[data-copy]"));
  const copyStatus = document.getElementById("copyStatus");

  const announce = (message) => {
    if (copyStatus) {
      copyStatus.textContent = message;
    }
  };

  const legacyCopy = (text) => {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.top = "-1000px";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();

    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (error) {
      copied = false;
    }

    document.body.removeChild(field);
    return copied;
  };

  copyButtons.forEach((button) => {
    const value = button.getAttribute("data-copy") || "";

    button.addEventListener("click", async () => {
      let copied = false;

      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(value);
          copied = true;
        } catch (error) {
          copied = legacyCopy(value);
        }
      } else {
        copied = legacyCopy(value);
      }

      if (copied) {
        button.classList.add("is-copied");
        announce("Email address copied to clipboard.");
        window.setTimeout(() => button.classList.remove("is-copied"), 1800);
      } else {
        announce("Copy failed — select the address to copy it manually.");
      }
    });
  });

  /* ---------------------------------------------------------------- print --- */

  const closedDetails = [];

  window.addEventListener("beforeprint", () => {
    closedDetails.length = 0;
    document.querySelectorAll("details:not([open])").forEach((detail) => {
      closedDetails.push(detail);
      detail.open = true;
    });
  });

  window.addEventListener("afterprint", () => {
    closedDetails.forEach((detail) => {
      detail.open = false;
    });
    closedDetails.length = 0;
  });
})();
