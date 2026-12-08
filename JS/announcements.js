/* ==========================================================
   ANNOUNCEMENTS SCRIPT - loaded by home.html and announcements.html
   Gets the announcements from the website's own server file
   (api/announcements.php, which asks the company portal) and shows them:
     - home.html: the sliding banner and the 3 newest cards
     - announcements.html: the full list with search, filters and category buttons
   "Read More" opens a pop-up with the full announcement.
   Parts: 1 connection and helpers, 2 filter dropdowns, 3 cards, 4 home banner,
   5 pop-up and search, 6 loading, 7 smooth scrolling, 8 category buttons and effects.
   Search "// ====" to jump between the parts.
   Related: CSS/announcements.css, CSS/home.css, JS/home.js (home card effects).
   The note right below describes the portal's admin screens and API (reference only).
   ========================================================== */

/*
ADMIN SYSTEM: CREATE ANNOUNCEMENT FIELDS

- Category: dropdown containing existing categories
- Title: announcement title
- Body: announcement description/content
- Published at: publication date and time
- Location: event or announcement location
- Featured image: uploaded image file
- Actions: Cancel or Save

ADMIN SYSTEM: CATEGORY MANAGEMENT

- Name: category name
- Sort order: numeric display order; lower numbers appear first
- Actions when viewing a category: Edit category or Delete category
- Empty state: "No announcements in this category yet"

PUBLIC API AUTHENTICATION

X-API-key: (value)

PUBLIC API ENDPOINTS

Method | URL | Purpose

GET | /api/v1/announcements | Paginated List, newest first

GET | /api/v1/announcements/{id} | One published announcement

GET | /api/v1/announcements-categories | Categories that have published posts 

PUBLIC API SAMPLE CONNECTION

const res = await fetch('https://themegaparagon.net/api/v1/announcements',{
  headers: {
    'X-Api-Key':'X-Api-Key',
  },
});

const{data} = await res.json();

*/

// ==========================================================
// 1. CONNECTION AND SMALL HELPERS
// ==========================================================
// Shared announcement connection and rendering for home.html and announcements.html.
// Fetch through PHP so the announcement key stays on the server.
const announcementsApiUrl = "/api/announcements.php";

// Reads an announcement's category name (falls back to "Announcement")
function getAnnouncementCategory(announcement) {
  return announcement.category?.name || announcement.category || "Announcement";
}

// Picks the tag colour: event, news or general announcement
function getCategoryClass(category) {
  const normalizedCategory = category.toLowerCase();
  if (normalizedCategory.includes("event")) return "tag-event";
  if (normalizedCategory.includes("news")) return "tag-news";
  return "tag-announcement";
}

// Turns the publish date into a readable date and time
function formatAnnouncementDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

// ==========================================================
// 2. FILTER DROPDOWNS (announcements.html)
// ==========================================================
// Fills the category, month and year dropdowns from the loaded announcements
function populateAnnouncementFilters(announcements) {
  const categoryFilter = document.getElementById("filterCategory");
  const monthFilter = document.getElementById("filterMonth");
  const yearFilter = document.getElementById("filterYear");

  if (categoryFilter) {
    const categories = [
      ...new Map(
        announcements.map((announcement) => {
          const category = getAnnouncementCategory(announcement);
          return [category.toLowerCase(), category];
        }),
      ).entries(),
    ].sort((first, second) => first[1].localeCompare(second[1]));
    categoryFilter.replaceChildren(new Option("All Categories", "all"));
    categories.forEach(([value, label]) => {
      categoryFilter.add(new Option(label, value));
    });
  }

  if (monthFilter) {
    const months = [
      ...new Set(
        announcements.map((announcement) =>
          new Date(announcement.published_at).toLocaleString(undefined, {
            month: "long",
          }),
        ),
      ),
    ].sort((first, second) => first.localeCompare(second));
    monthFilter.replaceChildren(new Option("All Months", "all"));
    months.forEach((month) => monthFilter.add(new Option(month, month)));
  }

  if (yearFilter) {
    const years = [
      ...new Set(
        announcements.map((announcement) =>
          String(new Date(announcement.published_at).getFullYear()),
        ),
      ),
    ].sort((first, second) => Number(second) - Number(first));
    yearFilter.replaceChildren(new Option("All Years", "all"));
    years.forEach((year) => yearFilter.add(new Option(year, year)));
  }
}

// ==========================================================
// 3. BUILDING THE CARDS
// ==========================================================
// Logo shown when an announcement has no photo or its photo fails to load
const FALLBACK_ANNOUNCEMENT_IMAGE = "assets/mainlogo/TMP Logo with Outline.png";

// Creates the announcement photo, with the logo as backup
function createAnnouncementImage(announcement, className = "") {
  const image = document.createElement("img");
  if (className) image.className = className;
  image.src = announcement.featured_image_url || FALLBACK_ANNOUNCEMENT_IMAGE;
  image.alt = announcement.title || "Announcement image";
  image.loading = "lazy";
  if (!announcement.featured_image_url) image.classList.add("is-fallback");
  // If a real photo fails to load, show the fallback logo instead.
  image.addEventListener(
    "error",
    () => {
      image.src = FALLBACK_ANNOUNCEMENT_IMAGE;
      image.classList.add("is-fallback");
    },
    { once: true },
  );
  return image;
}

// Builds one card: photo, category tag, date, title, text and Read More.
// "compact" is the smaller card used on home.html.
function createAnnouncementCard(announcement, compact = false) {
  const category = getAnnouncementCategory(announcement);
  const card = document.createElement("article");
  card.className = compact ? "news-card" : "announcement-card";
  card.dataset.category = category.toLowerCase();
  card.dataset.month = new Date(announcement.published_at).toLocaleString(
    undefined,
    { month: "long" },
  );
  card.dataset.year = new Date(announcement.published_at).getFullYear();

  const tag = document.createElement("span");
  tag.className = `news-tag ${getCategoryClass(category)}`;
  tag.textContent = category;

  const date = document.createElement("span");
  date.className = "event-date";
  date.textContent = formatAnnouncementDate(announcement.published_at);

  const image = createAnnouncementImage(announcement, "announcement-featured-image");
  card.append(image);

  const title = document.createElement("h3");
  title.textContent = announcement.title || "Untitled announcement";

  const body = document.createElement("p");
  body.textContent = announcement.body || "";

  const action = document.createElement(compact ? "a" : "button");
  action.className = "read-more";
  action.append(document.createTextNode("Read More"));
  const actionIcon = document.createElement("i");
  actionIcon.className = "fa-solid fa-arrow-right";
  actionIcon.setAttribute("aria-hidden", "true");
  action.append(actionIcon);
  if (!compact) {
    action.type = "button";
  } else {
    action.href = "#";
  }

  card.append(tag, date, title, body, action);
  return card;
}

// Puts the cards on the page: all of them on announcements.html, the newest 3
// on home.html, then fills the home banner
function renderAnnouncements(announcements) {
  const fullGrid = document.querySelector("#announcementsGrid");
  const homeGrid = document.querySelector("#announcements .news-grid");

  if (fullGrid) {
    fullGrid.replaceChildren(
      ...announcements.map((announcement) =>
        createAnnouncementCard(announcement),
      ),
    );
    document.dispatchEvent(new CustomEvent("announcements:rendered"));
  }

  if (homeGrid) {
    homeGrid.replaceChildren(
      ...announcements
        .slice(0, 3)
        .map((announcement) => createAnnouncementCard(announcement, true)),
    );
  }

  renderHomeBanner(announcements);
}

// Remembers which Read More was clicked, so focus returns to it when the pop-up closes
let activeAnnouncementTrigger = null;

// ==========================================================
// 4. HOME BANNER (sliding announcements in the Latest Announcements section of home.html)
// ==========================================================
// Each slide stays for 6 seconds (6000 milliseconds)
const homeBannerDelay = 6000;
let homeBannerTimer = null;
let homeBannerIndex = 0;

// Waits, then moves to the next slide (no auto-play for visitors who prefer less motion)
function scheduleHomeBanner() {
  clearTimeout(homeBannerTimer);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  homeBannerTimer = setTimeout(
    () => showHomeBannerSlide(homeBannerIndex + 1),
    homeBannerDelay,
  );
}

// Shows one slide and marks its dot
function showHomeBannerSlide(index) {
  const banner = document.getElementById("newsBanner");
  if (!banner) return;
  const slides = banner.querySelectorAll(".sl");
  if (!slides.length) return;
  homeBannerIndex = (index + slides.length) % slides.length;
  slides.forEach((slide, i) =>
    slide.classList.toggle("on", i === homeBannerIndex),
  );
  document
    .querySelectorAll("#newsBannerDots button")
    .forEach((dot, i) =>
      dot.setAttribute("aria-current", String(i === homeBannerIndex)),
    );
  scheduleHomeBanner();
}

// Sets up the arrows once; auto-play pauses while the mouse is over the banner
function initHomeBannerControls(banner) {
  if (banner.dataset.ready) return;
  banner.dataset.ready = "true";
  document
    .getElementById("newsBannerPrev")
    ?.addEventListener("click", () => showHomeBannerSlide(homeBannerIndex - 1));
  document
    .getElementById("newsBannerNext")
    ?.addEventListener("click", () => showHomeBannerSlide(homeBannerIndex + 1));
  banner.addEventListener("pointerenter", () => clearTimeout(homeBannerTimer));
  banner.addEventListener("pointerleave", scheduleHomeBanner);
}

// Builds one slide: text with a "Read more" link to the Announcements page, plus the photo
function createBannerSlide(announcement, index) {
  const category = getAnnouncementCategory(announcement);
  const slide = document.createElement("div");
  slide.className = `sl s${(index % 3) + 1}`;

  const media = document.createElement("div");
  media.className = "im";
  media.append(createAnnouncementImage(announcement));

  const text = document.createElement("div");
  text.className = "tx";

  const chip = document.createElement("span");
  chip.className = "chip";
  chip.textContent = category;

  const title = document.createElement("h3");
  title.textContent = announcement.title || "Untitled announcement";

  const body = document.createElement("p");
  body.textContent = announcement.body || "";

  const link = document.createElement("a");
  link.className = "banner-link";
  link.href = "announcements";
  link.append(document.createTextNode("Read more"));
  const linkIcon = document.createElement("i");
  linkIcon.className = "fa-solid fa-arrow-right";
  linkIcon.setAttribute("aria-hidden", "true");
  link.append(linkIcon);

  text.append(chip, title, body, link);
  slide.append(text, media);
  return slide;
}

// Home banner: one slide per published announcement, newest first.
function renderHomeBanner(announcements) {
  const banner = document.getElementById("newsBanner");
  if (!banner) return;
  const dots = document.getElementById("newsBannerDots");
  banner.querySelectorAll(".sl").forEach((slide) => slide.remove());
  dots.replaceChildren();
  if (!announcements.length) {
    banner.hidden = true;
    return;
  }

  dots.before(
    ...announcements.map((announcement, index) =>
      createBannerSlide(announcement, index),
    ),
  );
  announcements.forEach((_, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("aria-label", `Show update ${index + 1}`);
    dot.addEventListener("click", () => showHomeBannerSlide(index));
    dots.append(dot);
  });

  banner.hidden = false;
  initHomeBannerControls(banner);
  showHomeBannerSlide(0);
}

// ==========================================================
// 5. READ MORE POP-UP, SEARCH AND FILTERS
// ==========================================================
// Opens the pop-up and copies the clicked card's photo, tag, date, title and text into it.
// home.html and announcements.html each have their own pop-up in the HTML.
function showAnnouncementModal(card, prefix) {
  const modalId = prefix ? `${prefix}AnnouncementModal` : "announcementModal";
  const modal = document.getElementById(modalId);
  if (!modal) return;
  const existingImage = modal.querySelector(".announcement-modal-image");
  existingImage?.remove();
  const cardImage = card.querySelector(".announcement-featured-image");
  if (cardImage) {
    const image = document.createElement("img");
    image.className = "announcement-modal-image";
    image.src = cardImage.src;
    image.alt = cardImage.alt;
    modal.querySelector("h2").before(image);
  }
  modal.querySelector(".news-tag").className =
    card.querySelector(".news-tag").className;
  modal.querySelector(".news-tag").textContent =
    card.querySelector(".news-tag").textContent;
  modal.querySelector(".event-date").textContent =
    card.querySelector(".event-date").textContent;
  modal.querySelector("h2").textContent = card.querySelector("h3").textContent;
  modal.querySelector("p").textContent = card.querySelector("p").textContent;
  modal.classList.add("is-open");
  document.body.classList.add("announcement-modal-open");
  // showModal() moves focus into the dialog, keeps Tab inside it, closes it on
  // Escape and makes the page behind it inert. Older browsers without it still
  // get the visual modal from the is-open class.
  if (typeof modal.showModal === "function" && !modal.open) modal.showModal();
}

// Connects the search box, filters, Read More buttons and the pop-up close button
function setupAnnouncementInteractions() {
  const fullGrid = document.querySelector("#announcementsGrid");
  const homeGrid = document.querySelector("#announcements .news-grid");
  const searchInput = document.getElementById("announcementSearch");
  const filters = [
    document.getElementById("filterCategory"),
    document.getElementById("filterMonth"),
    document.getElementById("filterYear"),
  ].filter(Boolean);
  const emptyState = document.getElementById("announcementsEmpty");

  // Shows only the cards that match the search text and every chosen filter;
  // shows the "no results" message when nothing matches
  function applyFilters() {
    if (!fullGrid) return;
    const query = searchInput?.value.trim().toLowerCase() || "";
    const category = document.getElementById("filterCategory")?.value || "all";
    const month = document.getElementById("filterMonth")?.value || "all";
    const year = document.getElementById("filterYear")?.value || "all";
    let visibleCount = 0;

    fullGrid.querySelectorAll(".announcement-card").forEach((card) => {
      const visible =
        (!query || card.textContent.toLowerCase().includes(query)) &&
        (category === "all" || card.dataset.category === category) &&
        (month === "all" || card.dataset.month === month) &&
        (year === "all" || card.dataset.year === year);
      card.hidden = !visible;
      if (visible) visibleCount += 1;
    });
    if (emptyState) emptyState.hidden = visibleCount !== 0;
  }

  // Re-filter whenever the search text or a dropdown changes
  [...filters, searchInput].filter(Boolean).forEach((control) => {
    control.addEventListener("input", applyFilters);
  });

  // Read More on any card opens the matching pop-up
  [fullGrid, homeGrid].filter(Boolean).forEach((grid) => {
    grid.addEventListener("click", (event) => {
      const action = event.target.closest(".read-more");
      if (!action) return;
      event.preventDefault();
      activeAnnouncementTrigger = action;
      showAnnouncementModal(
        action.closest("article"),
        grid === homeGrid ? "home" : "",
      );
    });
  });

  document.querySelectorAll(".announcement-modal").forEach((modal) => {
    // Shared cleanup for every way the dialog closes (close button or Escape).
    // Focus returns to the card's Read More control once the page is no longer inert.
    const resetModal = () => {
      modal.classList.remove("is-open");
      document.body.classList.remove("announcement-modal-open");
      activeAnnouncementTrigger?.focus();
      activeAnnouncementTrigger = null;
    };
    modal.addEventListener("close", resetModal);
    modal
      .querySelector(".announcement-modal-close")
      ?.addEventListener("click", () => {
        // close() fires the "close" event, which runs resetModal.
        if (modal.open && typeof modal.close === "function") modal.close();
        else resetModal();
      });
  });
}

// ==========================================================
// 6. LOADING
// ==========================================================
// Asks the server for the announcements, then fills the filters and cards.
// If it fails, the error only appears in the browser console.
async function loadAnnouncements() {
  try {
    const response = await fetch(announcementsApiUrl, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok)
      throw new Error(`Announcements API returned HTTP ${response.status}`);
    const result = await response.json();
    const announcements = Array.isArray(result.data) ? result.data : [];
    populateAnnouncementFilters(announcements);
    renderAnnouncements(announcements);
  } catch (error) {
    console.error("Announcements API connection failed:", error);
  }
}

// Runs as soon as the page loads this script
setupAnnouncementInteractions();
loadAnnouncements();

// ==========================================================
// 7. SMOOTH SCROLLING (Lenis, loaded at the bottom of each page)
// ==========================================================
// Note: this file is also loaded on home.html, which has its own smooth
// scrolling in JS/home.js.
(() => {
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (reducedMotion) return;

  let smoothScroller = null;

  // Turns smooth scrolling on for mouse users
  const startSmoothScroll = () => {
    if (
      smoothScroller ||
      !window.Lenis ||
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      return;
    }
    smoothScroller = new window.Lenis({ lerp: 0.1 });
    const frame = (time) => {
      if (!smoothScroller) return;
      smoothScroller.raf(time);
      window.requestAnimationFrame(frame);
    };
    window.requestAnimationFrame(frame);
  };

  const stopSmoothScroll = () => {
    if (!smoothScroller) return;
    smoothScroller.destroy();
    smoothScroller = null;
  };

  window.addEventListener("load", startSmoothScroll);

  // In-page links glide to their target, leaving room for the fixed header
  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || !smoothScroller) return;
    const target = document.querySelector(link.getAttribute("href"));
    if (!target) return;
    event.preventDefault();
    const offset =
      Number.parseFloat(window.getComputedStyle(target).scrollMarginTop) || 0;
    smoothScroller.scrollTo(
      target.getBoundingClientRect().top + window.scrollY - offset,
    );
  });

  // Stops smooth scrolling while the Read More pop-up is open, so the pop-up can scroll
  new MutationObserver(() => {
    if (document.body.classList.contains("announcement-modal-open")) {
      stopSmoothScroll();
    } else {
      startSmoothScroll();
    }
  }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
})();

// ==========================================================
// 8. CATEGORY BUTTONS, CARD ANIMATIONS AND GLOW (announcements.html)
// ==========================================================
/* ----Announcements Revamp ----
   Elements: #announcementsCats (quick category chips),
   .announcement-card (spotlight + reveal),
   .announcements-toolbar / #announcementsCats (reveal on scroll).
   Chips only drive the existing #filterCategory control; the existing filter code does the filtering. */
(() => {
  const grid = document.getElementById("announcementsGrid");
  const categorySelect = document.getElementById("filterCategory");
  const chipsHost = document.getElementById("announcementsCats");
  if (!grid) return;

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const finePointer = window.matchMedia(
    "(hover: hover) and (pointer: fine)",
  ).matches;
  const cards = () => grid.querySelectorAll(".announcement-card");

  // Highlights the category button that matches the dropdown
  function syncChips() {
    if (!chipsHost || !categorySelect) return;
    chipsHost.querySelectorAll(".announcements-chip").forEach((chip) => {
      chip.setAttribute(
        "aria-pressed",
        String(chip.dataset.value === categorySelect.value),
      );
    });
  }

  // Creates one button per category; clicking it sets the dropdown, which does the filtering
  function renderChips() {
    if (!chipsHost || !categorySelect) return;
    chipsHost.replaceChildren(
      ...[...categorySelect.options].map((option) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "announcements-chip";
        chip.dataset.value = option.value;
        chip.textContent = option.value === "all" ? "All" : option.textContent;
        chip.addEventListener("click", () => {
          categorySelect.value = option.value;
          categorySelect.dispatchEvent(new Event("input", { bubbles: true }));
          syncChips();
        });
        return chip;
      }),
    );
    syncChips();
  }

  // Fades items in as they scroll into view (skipped for visitors who prefer less motion)
  const revealObserver =
    reduceMotion || !("IntersectionObserver" in window)
      ? null
      : new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (!entry.isIntersecting) return;
              const el = entry.target;
              el.classList.add("revealed");
              revealObserver.unobserve(el);
              setTimeout(
                () => el.removeAttribute("data-reveal"),
                1400 + Number(el.dataset.delay || 0),
              );
            });
          },
          { threshold: 0.12, rootMargin: "0px 0px -5% 0px" },
        );

  // Marks one item to fade in, with an optional small delay
  function setupReveal(el, delay = 0) {
    if (!revealObserver || !el) return;
    el.setAttribute("data-reveal", "up");
    el.dataset.delay = String(delay);
    el.style.setProperty("--rd", `${delay / 1000}s`);
    revealObserver.observe(el);
  }

  // The search/filter bar and the category buttons fade in too
  if (revealObserver) {
    document.documentElement.classList.add("announcements-rv");
    setupReveal(document.querySelector(".announcements-toolbar"));
    setupReveal(chipsHost);
  }

  // Soft glow that follows the mouse across each card
  if (finePointer) {
    grid.addEventListener("pointermove", (event) => {
      const card = event.target.closest(".announcement-card");
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      card.style.setProperty("--my", `${event.clientY - rect.top}px`);
    });
  }

  // Keep the buttons in sync with the dropdown, and rebuild them when the categories load
  if (categorySelect) {
    categorySelect.addEventListener("input", syncChips);
    categorySelect.addEventListener("change", syncChips);
    new MutationObserver(renderChips).observe(categorySelect, {
      childList: true,
    });
  }

  // New cards fade in, staggered in groups of three
  new MutationObserver((records) => {
    records.forEach((record) => {
      record.addedNodes.forEach((node) => {
        if (
          node.nodeType === 1 &&
          node.classList.contains("announcement-card")
        ) {
          const index = [...cards()].indexOf(node);
          setupReveal(node, (Math.max(index, 0) % 3) * 90);
        }
      });
    });
  }).observe(grid, { childList: true, subtree: true });

  // First run for anything already on the page
  renderChips();
  cards().forEach((card, index) => setupReveal(card, (index % 3) * 90));
})();
