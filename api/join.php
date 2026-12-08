<?php
/* ==========================================================
   CAREERS FORM ADDRESS - the Join / Careers forms send here
   Used by: join.html (top and bottom forms), through JS/forms.js
   Only accepts POST. The actual work is done in portal.php:
   reCAPTCHA check, adding the secret key and passing the
   application to the company portal.
   ========================================================== */
// Load the shared portal code
require __DIR__ . '/portal.php';
// Handle this request as a Careers application
portal_request('join');
