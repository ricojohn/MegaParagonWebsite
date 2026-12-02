const state = { step: "branches", bi: 0, ui: 0 };
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
// Unit IDs follow u{branch}-{unit}, matching data-unit-team and data-unit-agents in the HTML.
const unitId = () => `u${state.bi}-${state.ui}`;
const branchName = (bi) =>
  document.querySelector(`.branch-banner-card[data-branch="${bi}"] h3`)
    .textContent;
const unitName = (bi, ui) =>
  document.querySelector(
    `[data-branch-part="agents"][data-branch-key="${bi}"] .unit-pill[data-unit="${ui}"] strong`,
  ).textContent;
const agentCount = (prefix) =>
  document.querySelectorAll(`[data-unit-agents^="${prefix}"] .agent`).length;
// Branch totals include direct agents reporting to the Branch Manager.
const branchAgentCount = (bi) =>
  agentCount(`u${bi}-`) +
  document.querySelectorAll(`[data-direct-agents="${bi}"] .agent`).length;
function updateCounts() {
  document.querySelectorAll("[data-count-unit]").forEach((el) => {
    el.textContent = agentCount(el.dataset.countUnit);
  });
  document.querySelectorAll("[data-count-branch]").forEach((el) => {
    el.textContent = branchAgentCount(el.dataset.countBranch);
  });
}
// Missing portrait files fall back to the initials shown beneath the image.
document.addEventListener(
  "error",
  (e) => {
    if (e.target.matches?.(".portrait img")) e.target.remove();
  },
  true,
);
// Shows only the branch, unit and agent markup for the current step.
function showStep() {
  const bk = String(state.bi);
  $("branchTiles").hidden = state.step !== "branches";
  document.querySelectorAll("[data-branch-part]").forEach((el) => {
    el.hidden = !(
      el.dataset.branchKey === bk && el.dataset.step === state.step
    );
  });
  document
    .querySelectorAll("[data-unit-team], [data-unit-agents]")
    .forEach((el) => {
      const id = el.dataset.unitTeam ?? el.dataset.unitAgents;
      el.hidden = state.step !== "agents" || id !== unitId();
    });
  document
    .querySelectorAll(
      `[data-branch-part="agents"][data-branch-key="${bk}"] .unit-pill`,
    )
    .forEach((pill) => {
      const on = +pill.dataset.unit === state.ui;
      pill.classList.toggle("on", on);
      pill.setAttribute("aria-pressed", on);
    });
}
function render() {
  $("crumbs").innerHTML =
    `<button data-go="branches">Paragon Iron Eagles the Maximizer</button>${state.step !== "branches" ? `<span><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></span><button data-go="units">${esc(branchName(state.bi))}</button>` : ""}${state.step === "agents" ? `<span><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></span><strong>${esc(unitName(state.bi, state.ui))}</strong>` : ""}`;
  showStep();
  updateCounts();
  // Replay the reveal animation for the sections that are now visible.
  document.querySelectorAll("[data-reveal]").forEach((el) => {
    if (!el.closest("[hidden]")) el.classList.remove("revealed");
  });
  observeReveals();
}

// Scroll reveal: items marked data-reveal rise in once they enter the screen.
// Skipped when motion is reduced.
let revealObserver = null;
function observeReveals() {
  if (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    !("IntersectionObserver" in window)
  )
    return;
  document.documentElement.classList.add("reveal-ready");
  if (!revealObserver) {
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("revealed");
          revealObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -6% 0px" },
    );
  }
  document.querySelectorAll("[data-reveal]:not(.revealed)").forEach((el) => {
    revealObserver.observe(el);
  });
}

let smoothScroller = null;
function scrollToEl(el) {
  if (!smoothScroller) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  smoothScroller.scrollTo(el, {
    offset: -(parseFloat(getComputedStyle(el).scrollMarginTop) || 0),
  });
}
function changeStep(s) {
  state.step = s;
  render();
  scrollToEl($("team-explorer"));
}
document.addEventListener("click", (e) => {
  let t = e.target.closest("[data-branch]");
  if (t) {
    state.bi = +t.dataset.branch;
    state.ui = 0;
    changeStep("units");
    return;
  }
  t = e.target.closest("[data-unit]");
  if (t) {
    state.ui = +t.dataset.unit;
    changeStep("agents");
    return;
  }
  t = e.target.closest("[data-go]");
  if (t) changeStep(t.dataset.go);
});

$("pageBack").addEventListener("click", () => {
  if (state.step === "agents") {
    changeStep("units");
    return;
  }
  if (state.step === "units") {
    changeStep("branches");
    return;
  }
  if (history.length > 1) {
    history.back();
  } else {
    location.href = "about";
  }
});

const reducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;
if (
  !reducedMotion &&
  window.Lenis &&
  window.matchMedia("(hover: hover) and (pointer: fine)").matches
) {
  smoothScroller = new window.Lenis({ lerp: 0.1 });
  const frame = (time) => {
    smoothScroller.raf(time);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// In-page anchors never push a hash into history, so Back always returns to the previous page.
document.addEventListener("click", (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (!link) return;
  e.preventDefault();
  const href = link.getAttribute("href");
  if (href === "#") {
    if (smoothScroller) smoothScroller.scrollTo(0);
    else window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const target = document.querySelector(href);
  if (target) scrollToEl(target);
});

render();
