/* ==========================================================
   JOIN / CAREERS PAGE SCRIPT - loaded by join.html only
   Parts, in order:
     1. Hero background pattern
     2. Smooth scrolling
     3. Scroll animations
     4. Counting numbers in the hero
     5. Success story videos (section 8, "Stories of success")
     6. Team photo carousel (section 5, "Life with us")
     7. Floating "Start Your Journey" bar at the bottom of the screen
     8. Card glow and magnetic buttons
     9. Back-to-top button
   The application forms are handled by JS/forms.js, not this file.
   Related: join.html, CSS/join.css. Libraries loaded at the bottom of join.html:
   Trianglify (hero pattern) and Lenis (smooth scrolling).
   Search "// ====" to jump between the parts.
   ========================================================== */
// Everything below runs inside this wrapper so its names don't clash with other scripts
(() => {
  // Page pieces used below: the hero, its background box and the main application form (section 10)
  const hero = document.querySelector(".hero");
  const heroBackground = document.getElementById("heroBg");
  const form = document.getElementById("joinFormBottom");
  // Visitors who prefer less motion get no smooth scrolling and no counting animation
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const smoothScrollEnabled = !reducedMotion;
  let smoothScroller = null;

  // ==========================================================
  // 1. HERO BACKGROUND PATTERN
  // ==========================================================
  // Draws the navy-to-gold triangle pattern behind the hero (Trianglify library).
  // The colours are listed below.
  const renderHeroPattern = () => {
    if (!hero || !heroBackground || typeof window.trianglify !== "function") return;

    const width = hero.clientWidth;
    const height = hero.clientHeight;
    const pattern = window.trianglify({
      width,
      height,
      cellSize: Math.max(80, width / 14),
      variance: 0.8,
      seed: "mega-paragon",
      xColors: ["#071b33", "#143a63", "#2a669c", "#6f7c80", "#c9a45c"],
      yColors: "match",
      strokeWidth: 0,
    });
    const svg = pattern.toSVG();
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
    svg.classList.add("poly");
    const veil = document.createElement("div");
    veil.className = "veil";
    heroBackground.replaceChildren(svg, veil);
  };

  // Draw it now, and redraw it when the window is resized
  renderHeroPattern();
  window.addEventListener("resize", renderHeroPattern, { passive: true });

  // ==========================================================
  // 2. SMOOTH SCROLLING (mouse users only)
  // ==========================================================
  // Turns smooth scrolling on (Lenis library)
  const startSmoothScroll = () => {
    if (
      smoothScroller ||
      !smoothScrollEnabled ||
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

  // Starts after the page loads. In-page links glide to their target; links to the
  // application form also put the cursor in the Name box.
  if (smoothScrollEnabled) {
    window.addEventListener("load", startSmoothScroll);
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
      if (target === form) {
        window.setTimeout(() => {
          form.elements.namedItem("name")?.focus({ preventScroll: true });
        }, 700);
      }
    });
  }

  // ==========================================================
  // 3. SCROLL ANIMATIONS
  // ==========================================================
  // Items fade in as they scroll into view, staggered in groups of three
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("on");
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.15 },
  );
  document.querySelectorAll(".rv").forEach((element, index) => {
    element.style.transitionDelay = `${(index % 3) * 80}ms`;
    revealObserver.observe(element);
  });

  // ==========================================================
  // 4. COUNTING NUMBERS (hero stats)
  // ==========================================================
  // Each number counts up from 0 when it scrolls into view (shown straight away for
  // visitors who prefer less motion). The final number and its ending, like "+",
  // are set on each number in join.html.
  document.querySelectorAll("[data-to]").forEach((element) => {
    const target = Number(element.dataset.to);
    const suffix = element.dataset.suf || "";
    if (reducedMotion) {
      element.textContent = `${target}${suffix}`;
      return;
    }

    const counterObserver = new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const started = performance.now();
      const update = (time) => {
        const progress = Math.min((time - started) / 1400, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        element.textContent = `${Math.round(target * eased)}${progress === 1 ? suffix : ""}`;
        if (progress < 1) window.requestAnimationFrame(update);
      };
      window.requestAnimationFrame(update);
    });
    counterObserver.observe(element);
  });

  // ==========================================================
  // 5. SUCCESS STORY VIDEOS (section 8, "Stories of success")
  // ==========================================================
  // Sideways row of video cards with dots and previous/next arrows
  const track = document.getElementById("vtrack");
  const slides = track ? [...track.children] : [];
  const dots = document.getElementById("vdots");
  let currentSlide = 0;

  // Marks which card and dot are active
  const setActiveSlide = (index) => {
    currentSlide = Math.max(0, Math.min(slides.length - 1, index));
    dots?.querySelectorAll("button").forEach((dot, dotIndex) => {
      dot.setAttribute("aria-current", String(dotIndex === currentSlide));
    });
    slides.forEach((slide, slideIndex) => {
      slide.classList.toggle("on", slideIndex === currentSlide);
    });
  };

  // Scrolls the row so the chosen card sits in the middle
  const goToSlide = (index) => {
    if (!track || !slides.length) return;
    setActiveSlide(index);
    const slide = slides[currentSlide];
    track.scrollTo({
      left: slide.offsetLeft + slide.offsetWidth / 2 - track.clientWidth / 2,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  // For each card: create its dot, and load the YouTube video when Play is pressed.
  // A card whose video id starts with "VIDEO_ID_" is a placeholder, so its Play is disabled.
  // To add a video, put its YouTube id on the card in join.html.
  slides.forEach((slide, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("aria-label", `Go to video ${index + 1}`);
    dot.onclick = () => goToSlide(index);
    dots?.append(dot);

    const videoId = slide.dataset.id;
    const playButton = slide.querySelector(".vplay");
    if (!videoId || videoId.startsWith("VIDEO_ID_")) {
      playButton?.setAttribute("disabled", "true");
      return;
    }
    playButton?.addEventListener("click", () => {
      const frame = slide.querySelector(".vframe");
      const title = slide.querySelector("h3")?.textContent || "Testimonial video";
      const iframe = document.createElement("iframe");
      iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`;
      iframe.title = title;
      iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      iframe.allowFullscreen = true;
      frame?.replaceChildren(iframe);
    });
  });
  // Start on the first card; when the visitor swipes the row, the nearest card becomes active
  goToSlide(0);
  track?.addEventListener(
    "scroll",
    () => {
      if (!slides.length) return;
      const center = track.scrollLeft + track.clientWidth / 2;
      let closest = 0;
      let distance = Number.POSITIVE_INFINITY;
      slides.forEach((slide, index) => {
        const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
        const difference = Math.abs(slideCenter - center);
        if (difference < distance) {
          distance = difference;
          closest = index;
        }
      });
      if (closest !== currentSlide) setActiveSlide(closest);
    },
    { passive: true },
  );

  // ==========================================================
  // 6. TEAM PHOTO CAROUSEL (section 5, "Life with us")
  // ==========================================================
  // Shows one photo at a time with previous/next arrows (loops around at the ends)
  const teamTrack = document.getElementById("teamCarouselTrack");
  const teamSlides = teamTrack ? [...teamTrack.children] : [];
  const teamPrevious = document.querySelector(
    ".team-carousel-control.previous",
  );
  const teamNext = document.querySelector(".team-carousel-control.next");
  let teamSlideIndex = 0;

  const showTeamSlide = (index) => {
    if (!teamTrack || !teamSlides.length) return;
    teamSlideIndex =
      (index + teamSlides.length) % teamSlides.length;
    teamTrack.style.transform = `translateX(-${teamSlideIndex * 100}%)`;
  };

  teamPrevious?.addEventListener("click", () => {
    showTeamSlide(teamSlideIndex - 1);
  });
  teamNext?.addEventListener("click", () => {
    showTeamSlide(teamSlideIndex + 1);
  });
  showTeamSlide(0);
  // Previous/next arrows for the success story videos (part 5)
  const previousButton = document.getElementById("vprev");
  const nextButton = document.getElementById("vnext");
  if (previousButton) previousButton.onclick = () => goToSlide(currentSlide - 1);
  if (nextButton) nextButton.onclick = () => goToSlide(currentSlide + 1);

  // ==========================================================
  // 7. FLOATING "START YOUR JOURNEY" BAR
  // ==========================================================
  // Shows the bar only when neither the hero nor the application form is on screen
  const sticky = document.getElementById("sticky");
  if (sticky && hero && form && "IntersectionObserver" in window) {
    const visible = new Set();
    const stickyObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target);
        });
        sticky.classList.toggle("show", visible.size === 0);
      },
      { threshold: 0.15 },
    );
    stickyObserver.observe(hero);
    stickyObserver.observe(form);
  }

  // ==========================================================
  // 8. CARD GLOW AND MAGNETIC BUTTONS
  // ==========================================================
  // Soft glow that follows the mouse on the trait cards and the benefit cards
  document.addEventListener("pointermove", (event) => {
    const card = event.target.closest?.(".c,.tr");
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    card.style.setProperty("--my", `${event.clientY - rect.top}px`);
  });

  // Buttons that lean toward the mouse (mouse users who allow motion only)
  if (!reducedMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.querySelectorAll(".mag").forEach((el) => {
      el.addEventListener("pointermove", (event) => {
        const b = el.getBoundingClientRect();
        el.style.transform = `translate(${(event.clientX - b.left - b.width / 2) * 0.25}px,${(event.clientY - b.top - b.height / 2) * 0.35}px)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transform = "";
      });
    });
  }

  // ==========================================================
  // 9. BACK-TO-TOP BUTTON
  // ==========================================================
  // Shows the button after scrolling down a little (JS/scroll-state.js also handles this button)
  const backToTop = document.querySelector(".back-to-top");
  if (backToTop) {
    const updateBackToTopVisibility = () => {
      backToTop.classList.toggle("is-visible", window.scrollY > 240);
    };
    window.addEventListener("scroll", updateBackToTopVisibility, { passive: true });
    updateBackToTopVisibility();
  }

})();
