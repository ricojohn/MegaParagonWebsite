<?php
/* ==========================================================
   ANNOUNCEMENTS ADDRESS - gives the website its announcements
   Used by: JS/announcements.js on home.html (banner and latest cards)
   and announcements.html (full list)
   Only accepts GET (reading). No reCAPTCHA, because nothing is sent.
   The actual work is done in portal.php: adding the secret key and
   fetching the announcements from the company portal.
   ========================================================== */
// Load the shared portal code
require __DIR__ . '/portal.php';
// Handle this request as an announcements read
portal_request('announcements');
