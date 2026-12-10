/* ==========================================================
   FORM SENDING SCRIPT (shared) - loaded by join.html and prod-serv.html
   Handles every join and inquiry form (each page has two: top and bottom).
     1. Cleans the typed values (removes HTML tags; phone numbers keep digits only)
     2. Runs Google's invisible reCAPTCHA check to block spam bots
     3. Sends the form to the website's own server files:
          Careers forms  -> api/join.php
          Products forms -> api/inquiry.php
        Each form also gets a "source" label (see LEAD SOURCE in part 4), which tells
        the portal that the lead came from this TMP website. The portal uses it to send
        TMP leads to the TMP leaders (Paragon Central's website sends its own label).
        Those PHP files add the secret key and pass the form on to the company portal.
     4. Shows a success or error message, records a "Lead" in the Meta Pixel
        (JS/meta-pixel.js) and clears the form
   Secret API keys must never be added to browser JavaScript; they live only on the server.
   Related: api/portal.php, the forms in join.html and prod-serv.html, and the
   message styles in CSS/styles.css.
   Search "// ====" to jump between the parts.
   ========================================================== */

// ==========================================================
// 1. CLEANING THE TYPED VALUES
// ==========================================================
// Removes anything that looks like an HTML tag and trims spaces
function sanitizeInput(input) {
  if (typeof input !== "string") return input;
  // Remove HTML tags and trim whitespace
  return input.replace(/<[^>]*>/g, "").trim();
}

// ==========================================================
// 2. SUCCESS / ERROR MESSAGE
// ==========================================================
// Shows a small on-screen message for 5 seconds (tick icon for success, warning icon for errors).
// The message box is created the first time it is needed.
function showFormToast(type, message) {
  let toast = document.getElementById("formToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "formToast";
    toast.className = "form-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.append(toast);
  }

  toast.className = `form-toast ${type}`;
  toast.replaceChildren();
  const icon = document.createElement("i");
  icon.className = `fa-solid ${type === "success" ? "fa-circle-check" : "fa-circle-exclamation"}`;
  icon.setAttribute("aria-hidden", "true");
  const text = document.createElement("span");
  text.textContent = message;
  toast.append(icon, text);
  requestAnimationFrame(() => toast.classList.add("is-visible"));
  window.clearTimeout(toast.dismissTimer);
  toast.dismissTimer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 5000);
}

// ==========================================================
// 3. GOOGLE reCAPTCHA (spam protection)
// ==========================================================
// Google's script is loaded only once, the first time someone sends a form
let recaptchaApiPromise;
const recaptchaWidgets = new WeakMap();

// Loads Google's reCAPTCHA script (or reuses it if it is already loaded)
function loadRecaptcha() {
  if (window.grecaptcha && typeof window.grecaptcha.ready === "function") {
    return Promise.resolve(window.grecaptcha);
  }

  if (!recaptchaApiPromise) {
    recaptchaApiPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://www.google.com/recaptcha/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (
          !window.grecaptcha ||
          typeof window.grecaptcha.ready !== "function"
        ) {
          recaptchaApiPromise = null;
          reject(new Error("Google reCAPTCHA did not initialize."));
          return;
        }
        window.grecaptcha.ready(() => resolve(window.grecaptcha));
      };
      script.onerror = () => {
        recaptchaApiPromise = null;
        reject(new Error("Google reCAPTCHA could not be loaded."));
      };
      document.head.appendChild(script);
    });
  }

  return recaptchaApiPromise;
}

// Runs the invisible check for one form and returns Google's pass token.
// The public site key is read from the form's reCAPTCHA box in the HTML.
function getRecaptchaToken(form) {
  const container = form.querySelector("[data-recaptcha]");
  const sitekey = container && container.dataset.sitekey;
  if (!sitekey) {
    return Promise.reject(
      new Error("The reCAPTCHA site key is not configured."),
    );
  }

  return loadRecaptcha().then((grecaptcha) => {
    let state = recaptchaWidgets.get(form);
    if (!state) {
      state = { widgetId: null, pending: null };
      state.widgetId = grecaptcha.render(container, {
        sitekey,
        size: "invisible",
        callback: (token) => {
          if (!state.pending) return;
          state.pending.resolve(token);
          state.pending = null;
        },
        "error-callback": () => {
          if (!state.pending) return;
          state.pending.reject(
            new Error("Google reCAPTCHA verification failed."),
          );
          state.pending = null;
        },
        "expired-callback": () => {
          if (!state.pending) return;
          state.pending.reject(
            new Error("Google reCAPTCHA expired. Please try again."),
          );
          state.pending = null;
        },
      });
      recaptchaWidgets.set(form, state);
    }

    return new Promise((resolve, reject) => {
      state.pending = { resolve, reject };
      try {
        grecaptcha.reset(state.widgetId);
        grecaptcha.execute(state.widgetId);
        // Any failure: show a friendly error (a special message after too many attempts)
      } catch (error) {
        state.pending = null;
        reject(error);
      }
    });
  });
}

// ==========================================================
// 4. SENDING A FORM
// ==========================================================
// Sets up one form: what kind it is, where it is sent, and what happens on submit
function setupForm(form) {
  const formType = form.dataset.formType || form.id.replace("Form", "");
  const submitButton = form.querySelector("[type=submit]");
  const originalButtonContent = submitButton.innerHTML;
  const phoneInput = form.querySelector('input[name="phone"]');

  // Phone box: removes anything that is not a digit while typing
  if (phoneInput) {
    phoneInput.addEventListener("input", () => {
      phoneInput.value = phoneInput.value.replace(/\D/g, "");
    });
  }

  // Determine portal endpoint based on form type
  const endpoints = {
    join: "/api/join.php",
    inquiry: "/api/inquiry.php",
  };

  // LEAD SOURCE: the label sent with every lead so the portal knows it came from
  // this TMP website and routes it to the TMP leaders. Values were given by the
  // portal devs; change them only if the devs say so. Each value must be unique to
  //  this website so the portal can route its leads separately. (Paragon Central sends "pc-join" / "pc-inquiry").
  //   Careers forms (join.html)       -> "tmp-join"
  //   Products forms (prod-serv.html) -> "tmp-inquiry"
  const leadSources = {
    join: "tmp-join",
    inquiry: "tmp-inquiry",
  };

  const endpoint = endpoints[formType];
  if (!endpoint) {
    console.error("Unknown form type:", formType);
    return;
  }

  // On submit: lock the button, get the reCAPTCHA pass, package the form and send it
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submitButton.disabled = true;

    try {
      const recaptchaToken = await getRecaptchaToken(form);
      let payload;
      const isJoinForm = formType === "join";

      if (isJoinForm) {
        // Careers forms are sent as form data. The line below can also pass a file
        // through; that is NOT IN USE (no form has a file upload) and is only kept
        // in case a CV upload is added in the future.
        const formData = new FormData(form);
        payload = new FormData();

        // Map form fields to API field names
        for (let [key, value] of formData.entries()) {
          if (key === "name") {
            payload.append("full_name", sanitizeInput(String(value)));
          } else {
            payload.append(
              key,
              value instanceof File ? value : sanitizeInput(String(value)),
            );
          }
        }
        // Tag the lead as coming from the TMP Careers forms (see LEAD SOURCE above)
        payload.append("source", leadSources.join);
        payload.append("g-recaptcha-response", recaptchaToken);
      } else {
        // Handle JSON payload for inquiries (map name -> full_name)
        const formData = new FormData(form);
        payload = {};
        for (let [key, value] of formData.entries()) {
          if (key === "name") {
            payload["full_name"] = sanitizeInput(String(value));
          } else {
            payload[key] = sanitizeInput(String(value));
          }
        }
        // Tag the lead as coming from the TMP Products forms (see LEAD SOURCE above)
        payload["source"] = leadSources.inquiry;
        payload["g-recaptcha-response"] = recaptchaToken;
      }

      // The PHP proxy adds X-API-Key; the browser sends only public form data.
      const headers = { Accept: "application/json" };

      // Add Content-Type only for JSON payloads
      if (!isJoinForm) {
        headers["Content-Type"] = "application/json";
      }

      // Send the form to the PHP file
      const response = await fetch(endpoint, {
        method: "POST",
        body: isJoinForm ? payload : JSON.stringify(payload),
        headers: headers,
      });

      // Read the reply. A reply that is not JSON usually means the PHP files are
      // missing on the server.
      const responseText = await response.text();
      let data = {};

      if (responseText) {
        try {
          data = JSON.parse(responseText);
        } catch {
          throw new Error(
            "The form endpoint returned an unexpected response. Check that the PHP API files are deployed.",
          );
        }
      }

      // The server reported a problem: treat it as a failure
      if (!response.ok) {
        const error = new Error(
          data.error || data.message || "Submission failed",
        );
        error.status = response.status;
        throw error;
      }

      // Success: the button shows "Sent" and a success message appears
      submitButton.classList.add("is-sent");
      submitButton.innerHTML =
        '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Sent';
      showFormToast(
        "success",
        data.message || "Your message was sent successfully.",
      );

      // Fire Meta Pixel event on success
      if (typeof window.fbq === "function") {
        window.fbq("track", "Lead", {
          content_name: formType === "join" ? "Recruitment" : "Sales",
        });
      }

      // Reset form after delay
      setTimeout(() => {
        form.reset();
        submitButton.classList.remove("is-sent");
        submitButton.innerHTML = originalButtonContent;
      }, 2000);
    } catch (error) {
      console.error(`${formType} form submission failed:`, error);
      showFormToast(
        "error",
        error.status === 429
          ? "Too many attempts. Please wait a few minutes and try again."
          : "We could not submit your form. Please try again.",
      );
      // Either way, the button can be clicked again
    } finally {
      submitButton.disabled = false;
    }
  });
}

// Initialize all forms with data-form-type attribute
document.querySelectorAll("form[data-form-type]").forEach(setupForm);
