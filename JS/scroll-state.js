/* ==========================================================
   SCROLL MEMORY AND BACK-TO-TOP BUTTON (shared) - loaded by every page
     1. When a visitor uses Back/Forward to return to a page, it scrolls back
        to where they were (remembered only for the current browser tab).
     2. Shows the round back-to-top button after scrolling down, and glides
        to the top when it is clicked.
   Related: CSS/styles.css (back-to-top button) and the back-to-top link near
   the bottom of every page.
   ========================================================== */
(() => {
  // Each page gets its own saved position in this browser tab
  const storageKey = `scroll-position:${window.location.pathname}${window.location.search}`;
  // Was this page opened with Back/Forward? Only then is the position restored.
  const navigationEntry = performance
    .getEntriesByType("navigation")
    .find((entry) => entry instanceof PerformanceNavigationTiming);
  const shouldRestore =
    navigationEntry?.type === "back_forward" || performance.getEntriesByType("navigation").length === 0;

  // Turns off the browser's own scroll restore so it doesn't conflict with this one
  if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }

  // Saves the current scroll position
  const saveScrollPosition = () => {
    sessionStorage.setItem(storageKey, String(window.scrollY));
  };

  // Shows the back-to-top button after scrolling down 240px
  const updateBackToTop = () => {
    const scrollStateBackToTop = document.querySelector(".back-to-top");
    if (scrollStateBackToTop) {
      scrollStateBackToTop.classList.toggle("is-visible", window.scrollY > 240);
    }
  };

  // Scrolls back to the saved spot. The page may still be growing while images and
  // content load, so it retries (up to 12 times, 150ms apart) until it is tall enough.
  const restoreScrollPosition = () => {
    if (!shouldRestore) {
      updateBackToTop();
      return;
    }

    const savedPosition = Number(sessionStorage.getItem(storageKey));
    if (!Number.isFinite(savedPosition) || savedPosition <= 0) {
      updateBackToTop();
      return;
    }

    let attempts = 0;
    const applySavedPosition = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll >= savedPosition || attempts >= 12) {
        window.scrollTo(0, Math.min(savedPosition, Math.max(0, maxScroll)));
        updateBackToTop();
        return;
      }

      attempts += 1;
      window.setTimeout(applySavedPosition, 150);
    };

    applySavedPosition();
  };

  // Save when leaving the page, update the button while scrolling, restore when the page shows
  window.addEventListener("pagehide", saveScrollPosition);
  window.addEventListener("scroll", updateBackToTop, { passive: true });
  window.addEventListener("pageshow", restoreScrollPosition);
  // Clicking back-to-top glides to the top of the page
  document.addEventListener("click", (event) => {
    const backToTop = event.target.closest(".back-to-top");
    if (!backToTop) {
      return;
    }

    event.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  updateBackToTop();
})();
