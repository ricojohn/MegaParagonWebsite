/* ==========================================================
   META (FACEBOOK) PIXEL - loaded by join.html and prod-serv.html
   Advertising measurement from Meta. The first block is Meta's standard setup
   code (do not edit it); it loads Meta's tracking script. The last two lines
   connect to the company's Pixel account and record a page visit.
   JS/forms.js also records a "Lead" when a form is sent successfully.
   Do not add new tracking without the owner's approval.
   ========================================================== */

!(function (window, document, scriptUrl, scriptTag, firstScript) {
  if (window.fbq) return;

  scriptTag = window.fbq = function () {
    scriptTag.callMethod
      ? scriptTag.callMethod.apply(scriptTag, arguments)
      : scriptTag.queue.push(arguments);
  };
  if (!window._fbq) window._fbq = scriptTag;
  scriptTag.push = scriptTag;
  scriptTag.loaded = true;
  scriptTag.version = "2.0";
  scriptTag.queue = [];
  firstScript = document.createElement("script");
  firstScript.async = true;
  firstScript.src = scriptUrl;
  document.head.appendChild(firstScript);
})(window, document, "https://connect.facebook.net/en_US/fbevents.js");

// Connects to the company's Pixel account and records a page visit
fbq("init", "2892785514438427");
fbq("track", "PageView");
