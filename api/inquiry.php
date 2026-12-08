<?php
/* ==========================================================
   PRODUCTS INQUIRY ADDRESS - the Products page forms send here
   Used by: prod-serv.html (top and bottom forms), through JS/forms.js
   Only accepts POST (sent as JSON). The actual work is done in
   portal.php: reCAPTCHA check, adding the secret key and passing
   the inquiry to the company portal.
   ========================================================== */
// Load the shared portal code
require __DIR__ . '/portal.php';
// Handle this request as a Products inquiry
portal_request('inquiry');
