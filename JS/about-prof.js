/* ==========================================================
   ABOUT PAGE SCRIPT - loaded by about.html (together with JS/about-team.js)
     1. Welcome photo carousel
     2. Scroll animations and card glow
     3. Pause/resume of the Meet the Team video
     4. Smooth scrolling
   Related: about.html, CSS/about-prof.css, CSS/about-team.css
   ========================================================== */

// 1. Welcome photo carousel (about.html): arrows, dots, and a new photo every 5 seconds.
const welcomeCarousel = document.querySelector("[data-welcome-carousel]");
if (welcomeCarousel) {
  const welcomeTrack = welcomeCarousel.querySelector("[data-welcome-track]");
  const welcomeDots = document.querySelector("[data-welcome-dots]");
  const welcomeSlideCount = welcomeTrack.children.length;
  let welcomeIndex = 0;
  let welcomeTimer;

  // Creates one dot per photo
  for (let k = 0; k < welcomeSlideCount; k++) {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("aria-label", `Photo ${k + 1}`);
    dot.addEventListener("click", () => goWelcome(k));
    welcomeDots.appendChild(dot);
  }

  // Shows photo number k, marks its dot and schedules the next one
  // (no auto-play for visitors who prefer less motion)
  function goWelcome(k) {
    welcomeIndex = (k + welcomeSlideCount) % welcomeSlideCount;
    welcomeTrack.style.transform = `translateX(-${welcomeIndex * 100}%)`;
    [...welcomeDots.children].forEach((dot, j) =>
      dot.setAttribute("aria-current", j === welcomeIndex),
    );
    clearTimeout(welcomeTimer);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      welcomeTimer = setTimeout(() => goWelcome(welcomeIndex + 1), 5000);
    }
  }

  // Previous and next arrows
  document
    .querySelector("[data-welcome-prev]")
    .addEventListener("click", () => goWelcome(welcomeIndex - 1));
  document
    .querySelector("[data-welcome-next]")
    .addEventListener("click", () => goWelcome(welcomeIndex + 1));
  goWelcome(0);
}

// 2. Scroll animations: items fade in as they scroll into view (skipped for less motion).
const aboutRevealItems = document.querySelectorAll("[data-rv]");
if (
  aboutRevealItems.length &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
  "IntersectionObserver" in window
) {
  document.documentElement.classList.add("rv-ready");
  const aboutRevealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("rv-in");
        aboutRevealObserver.unobserve(entry.target);
      });
    },
    { threshold: 0.15, rootMargin: "0px 0px -6% 0px" },
  );
  aboutRevealItems.forEach((el) => aboutRevealObserver.observe(el));
}

// Soft glow that follows the mouse over the value cards
document.querySelectorAll(".a6-val, .a6-band").forEach((card) => {
  card.addEventListener("pointermove", (event) => {
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    card.style.setProperty("--my", `${event.clientY - rect.top}px`);
  });
});

// 3. Pauses the Meet the Team video when it scrolls away and resumes it when it
// returns, but only if it was playing when it left the screen.
const teamVideoFrame = document.querySelector(".a6-vplace iframe");
if (teamVideoFrame && "IntersectionObserver" in window) {
  let teamVideoPlayer = null;
  let resumeOnReturn = false;

  const createTeamVideoPlayer = () => {
    if (teamVideoPlayer || !window.YT || !window.YT.Player) return;
    teamVideoPlayer = new window.YT.Player(teamVideoFrame);
  };

  // Connects to the YouTube video once YouTube's script is ready (loaded at the bottom of about.html)
  const previousApiReady = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => {
    if (previousApiReady) previousApiReady();
    createTeamVideoPlayer();
  };
  createTeamVideoPlayer();

  // Pause when less than a quarter is visible; resume when half is back on screen
  new IntersectionObserver(
    ([entry]) => {
      if (!teamVideoPlayer || typeof teamVideoPlayer.pauseVideo !== "function") {
        return;
      }
      if (entry.intersectionRatio < 0.25) {
        resumeOnReturn =
          teamVideoPlayer.getPlayerState() === window.YT.PlayerState.PLAYING;
        if (resumeOnReturn) teamVideoPlayer.pauseVideo();
      } else if (entry.intersectionRatio >= 0.5 && resumeOnReturn) {
        resumeOnReturn = false;
        teamVideoPlayer.playVideo();
      }
    },
    { threshold: [0, 0.25, 0.5] },
  ).observe(teamVideoFrame);
}

// 4. Smooth scrolling for mouse users (Lenis, loaded at the bottom of about.html).
// In-page links glide to their target, leaving room for the fixed header.
(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) return;

  let smoothScroller = null;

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
  });
})();

