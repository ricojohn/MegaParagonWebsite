/* ==========================================================
   MENU BUTTON SCRIPT (shared) - loaded by home, about, contact and join
   On phones and small screens (760px and below):
     - the menu button opens and closes the navigation
     - the Login link moves inside the About menu
   Pages without a top menu are not affected.
   Related: CSS/styles.css (menu styles). The 760px here must match the menu
   breakpoint in CSS/styles.css.
   ========================================================== */

// The menu button, the navigation, the Login link and the About drop-down menu
const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");
const loginLink = mainNav?.querySelector(":scope > .login-link");
const aboutDropdown = mainNav?.querySelector(".about-dropdown");
// Phone/small-screen size (must match CSS/styles.css)
const mobileBreakpoint = window.matchMedia("(max-width: 760px)");

// Moves the Login link into the About menu on small screens, and back on wider screens
function placeLoginLink() {
  if (!loginLink || !aboutDropdown) {
    return;
  }

  if (mobileBreakpoint.matches) {
    aboutDropdown.append(loginLink);
  } else {
    mainNav.append(loginLink);
  }
}

// Menu button: opens or closes the navigation (and tells screen readers whether it is open)
if (menuToggle) {
  menuToggle.addEventListener("click", () => {
    const open = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!open));
    mainNav.classList.toggle("open", !open);
  });
}

// Place the Login link now, and again whenever the screen size crosses 760px
placeLoginLink();
mobileBreakpoint.addEventListener("change", placeLoginLink);
