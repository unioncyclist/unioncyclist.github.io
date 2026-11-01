/*
  Wu Haoyang — personal site behaviour.

  Everything here is progressive enhancement:
  the page is complete and readable with this file missing. The module only adds
  the Fluent theme switch, scroll-spy for the app bar, a scroll reveal, the
  copy-email affordance and print expansion for the accordions.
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
