/* ==========================================================
   ABOUT PAGE - DISTRICT MANAGER PHOTO STRIP - loaded by about.html
   (about.html also loads JS/about-prof.js for the rest of the page)
   Moving strip of District Manager photos in the Meet the Team part:
   copies the photos so the strip loops without a gap, works out how far
   it moves, updates that on resize, and pauses while the mouse is over it.
   Related: about.html, CSS/about-team.css (the moving animation itself)
   ========================================================== */
const gallery = document.querySelector("[data-gallery-carousel]");

if (gallery) {
  const viewport = gallery.querySelector(".district-gallery-viewport");
  const track = gallery.querySelector(".district-gallery-track");
  const originalItems = [...track.children];

  // Duplicate the original sequence so the CSS animation can loop continuously.
  originalItems.forEach((item) => track.append(item.cloneNode(true)));
  // Works out how far the strip moves before it repeats (photo widths plus gaps)
  const updateLoopDistance = () => {
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const sequenceWidth = originalItems.reduce(
      (total, item) => total + item.getBoundingClientRect().width,
      0,
    );
    track.style.setProperty(
      "--district-gallery-loop-distance",
      `${sequenceWidth + originalItems.length * gap}px`,
    );
  };

  // Recalculate the loop distance when the viewport changes size.
  updateLoopDistance();
  window.addEventListener("resize", updateLoopDistance);
  // Pause while the mouse is over the strip, continue when it leaves
  viewport.addEventListener("mouseenter", () => {
    track.classList.add("is-paused");
  });
  viewport.addEventListener("mouseleave", () => {
    track.classList.remove("is-paused");
  });
}
