<?php
/* ==========================================================
   SHARED PORTAL CONNECTION - used by join.php, inquiry.php and announcements.php
   The website never talks to the company portal directly. The browser sends
   to these PHP files, and this file passes the request on with the secret key,
   so the key never reaches visitors.

   What happens to each request, in order:
     1. Method check     - forms must POST, announcements must GET (else 405)
     2. Read settings    - portal addresses and keys come from the .env file
     3. Settings checks  - missing settings, non-HTTPS address or no cURL (503)
     4. Size check       - anything over 10 MB is refused (413)
     5. Forms only       - reCAPTCHA spam check, remove the reCAPTCHA pass,
                           tidy the fields
     6. Forward          - send to the portal with the key (30 second limit)
     7. Reply            - pass the portal's answer back to the browser

   Every error reply is short JSON, so the forms can show a friendly message.
   Host needs: PHP 8+ with the cURL and fileinfo extensions.
   Related: JS/forms.js and JS/announcements.js (the callers), .htaccess
   (blocks access to .env), serve.js (the local test version of this file).
   Search "// ====" to jump between the parts.
   ========================================================== */
// Shared server-side portal proxy. Secrets are never returned to the browser.
declare(strict_types=1);

// ==========================================================
// 1. HELPERS
// ==========================================================
// Stops here and sends a short JSON error message with the given status code.
// The reply is marked "do not cache" so an old error is never shown again.
function fail_request(int $status, string $message): void
{
    http_response_code($status);
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    echo json_encode(['message' => $message]);
    exit;
}

// ==========================================================
// 2. reCAPTCHA SPAM CHECK (forms only)
// ==========================================================
// Asks Google whether the visitor passed the invisible reCAPTCHA check.
// Stops the request at the first problem:
//   - no pass token sent by the browser          -> 422
//   - secret key missing from the settings       -> 503
//   - Google could not be reached                -> 502
//   - Google's answer could not be read          -> 502
//   - Google said the check failed               -> 422
// Only error codes are written to the server log, never the token or secret.
function verify_recaptcha($token, array $values): void
{
    // No pass token: the visitor did not complete the check (or a bot skipped it)
    if (!is_string($token) || trim($token) === '') {
        error_log('[reCAPTCHA] Missing or invalid response token.');
        fail_request(422, 'Please complete the reCAPTCHA check and try again.');
    }

    // The secret key: the server's own setting first, then the .env file
    $secret = trim(getenv('RECAPTCHA_SECRET_KEY') ?: ($values['RECAPTCHA_SECRET_KEY'] ?? ''));
    if ($secret === '') {
        error_log('[reCAPTCHA] RECAPTCHA_SECRET_KEY is not configured.');
        fail_request(503, 'reCAPTCHA is not configured on the server.');
    }

    // Ask Google to check the token (10 seconds to connect, 15 seconds in total)
    $curl = curl_init('https://www.google.com/recaptcha/api/siteverify');
    curl_setopt_array($curl, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query([
            'secret' => $secret,
            'response' => trim($token),
        ]),
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 15,
    ]);
    $response = curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
    $curlErrorNumber = curl_errno($curl);
    curl_close($curl);

    // Google could not be reached or answered with an error
    if ($response === false || $status !== 200) {
        error_log('[reCAPTCHA] Verification request failed: ' . json_encode([
            'http_status' => $status,
            'curl_errno' => $curlErrorNumber,
        ]));
        fail_request(502, 'Unable to verify reCAPTCHA. Please try again later.');
    }

    // Google's answer must be readable
    $result = json_decode($response);
    if (!is_object($result)) {
        error_log('[reCAPTCHA] Verification returned an invalid JSON object.');
        fail_request(502, 'Google reCAPTCHA returned an unexpected response.');
    }
    if (($result->success ?? false) !== true) {
        // Log only diagnostic codes, never the secret, token or full response.
        $errorCodes = $result->{'error-codes'} ?? [];
        error_log('[reCAPTCHA] Verification rejected: ' . json_encode([
            'error_codes' => is_array($errorCodes)
                ? array_values(array_filter($errorCodes, 'is_string'))
                : [],
        ]));
        fail_request(422, 'reCAPTCHA verification failed. Please try again.');
    }
}

// ==========================================================
// 3. PASSING REQUESTS TO THE PORTAL
// ==========================================================
// Runs the whole flow for one request. $type is 'join', 'inquiry' or
// 'announcements', set by the small PHP file that was called.
function portal_request(string $type): void
{
    // For each type: allowed method, and the NAMES of the .env settings that
    // hold its portal address and key
    $routes = [
        'join' => ['POST', 'JOIN_TEAM_ENDPOINT', 'JOIN_TEAM_API_KEY'],
        'inquiry' => ['POST', 'INQUIRIES_ENDPOINT', 'INQUIRIES_API_KEY'],
        'announcements' => ['GET', 'ANNOUNCEMENTS_ENDPOINT', 'ANNOUNCEMENTS_API_KEY'],
    ];
    [$method, $endpointName, $keyName] = $routes[$type];
    // Step 1: method check (opening a form address in a browser gives 405)
    if ($_SERVER['REQUEST_METHOD'] !== $method) {
        header('Allow: ' . $method);
        fail_request(405, 'Method not allowed.');
    }

    // Step 2: read the .env file. The folder above the website is checked first
    // because files there can never be downloaded; the website folder is the backup.
    // Prefer .env outside the deployed website. The root fallback is protected by .htaccess.
    $root = dirname(__DIR__);
    $values = [];
    foreach ([dirname($root) . '/.env', $root . '/.env'] as $envPath) {
        if (!is_readable($envPath)) continue;
        foreach (file($envPath, FILE_IGNORE_NEW_LINES) as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#' || strpos($line, '=') === false) continue;
            [$name, $value] = explode('=', $line, 2);
            $values[trim($name)] = trim(trim($value), "\"'");
        }
        break;
    }
    // The server's own settings win over the .env file
    $endpoint = trim(getenv($endpointName) ?: ($values[$endpointName] ?? ''));
    $key = trim(getenv($keyName) ?: ($values[$keyName] ?? ''));
    // Step 3: settings checks (missing values, address must be HTTPS so the key
    // is always encrypted, cURL must be switched on)
    if ($endpoint === '' || $key === '') fail_request(503, 'Portal connection is not configured.');
    if (!filter_var($endpoint, FILTER_VALIDATE_URL) || parse_url($endpoint, PHP_URL_SCHEME) !== 'https') {
        fail_request(503, 'Portal endpoint must be a valid HTTPS URL.');
    }
    if (!function_exists('curl_init')) fail_request(503, 'PHP cURL must be enabled on the host.');
    // Step 4: size limit, the same 10 MB as the local test server
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 10 * 1024 * 1024) fail_request(413, 'Submission exceeds the 10 MB limit.');

    // The secret key is added here, on the server only
    $headers = ['Accept: application/json', 'X-API-Key: ' . $key];
    $body = null;
    // Step 5a: Careers form. Check reCAPTCHA, drop the reCAPTCHA pass, rename
    // "name" to "full_name", and accept only plain text fields
    if ($type === 'join') {
        verify_recaptcha($_POST['g-recaptcha-response'] ?? null, $values);
        // PHP has already read the form fields; copy them across for the portal
        // (this includes the "source" label added by JS/forms.js for lead routing)
        $body = [];
        foreach ($_POST as $name => $value) {
            if ($name === 'g-recaptcha-response') continue;
            if (!is_string($value)) fail_request(422, 'Invalid form field.');
            $body[$name === 'name' ? 'full_name' : $name] = $value;
        }
        // NOT IN USE: CV upload. The Careers forms currently have no file upload, so
        // nothing below runs. It is kept in case a CV upload is added in the future:
        // the commented-out lines would make a CV required, and the loop under them
        // would accept only one file named "cv" in PDF, DOC or DOCX format.
        // Require a CV even when browser form validation is bypassed.
        // if (!isset($_FILES['cv']) || ($_FILES['cv']['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        //     fail_request(422, 'Please upload your CV.');
        // }
        foreach ($_FILES as $name => $upload) {
            if ($name !== 'cv') fail_request(422, 'Unsupported file field.');
            if (is_array($upload['error'])) fail_request(422, 'Invalid CV upload.');
            if ($upload['error'] === UPLOAD_ERR_NO_FILE) continue;
            if ($upload['error'] === UPLOAD_ERR_INI_SIZE || $upload['error'] === UPLOAD_ERR_FORM_SIZE) fail_request(413, 'CV exceeds the server upload limit.');
            if ($upload['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($upload['tmp_name'])) fail_request(422, 'CV upload failed.');
            $extension = strtolower(pathinfo($upload['name'], PATHINFO_EXTENSION));
            if (!in_array($extension, ['pdf', 'doc', 'docx'], true)) fail_request(422, 'Upload a PDF, DOC or DOCX CV.');
            $mime = (new finfo(FILEINFO_MIME_TYPE))->file($upload['tmp_name']);
            $body['cv'] = new CURLFile($upload['tmp_name'], $mime ?: 'application/octet-stream', basename($upload['name']));
        }
    // Step 5b: Products inquiry. Must be valid JSON; check reCAPTCHA, then drop
    // the reCAPTCHA pass before forwarding. All other fields, including the
    // "source" label from JS/forms.js, are passed on unchanged.
    } elseif ($type === 'inquiry') {
        $body = file_get_contents('php://input');
        $decoded = json_decode($body);
        if (!is_object($decoded) || json_last_error() !== JSON_ERROR_NONE) fail_request(400, 'Invalid JSON submission.');
        verify_recaptcha($decoded->{'g-recaptcha-response'} ?? null, $values);
        unset($decoded->{'g-recaptcha-response'});
        $body = json_encode($decoded);
        if ($body === false) fail_request(400, 'Invalid JSON submission.');
        $headers[] = 'Content-Type: application/json';
    }

    // Step 6: forward to the portal (10 seconds to connect, 30 in total).
    // Redirects are not followed, so the key can never be sent to another address.
    $curl = curl_init($endpoint);
    curl_setopt_array($curl, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 30,
        CURLOPT_FOLLOWLOCATION => false,
    ]);
    if ($method === 'POST') {
        curl_setopt($curl, CURLOPT_POST, true);
        curl_setopt($curl, CURLOPT_POSTFIELDS, $body);
    }
    $response = curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
    curl_close($curl);
    // Portal could not be reached at all
    if ($response === false || $status === 0) fail_request(502, 'Unable to connect to the portal. Please try again later.');
    // Never return a portal HTML error page to the form UI.
    $decoded = json_decode($response);
    if ($status >= 300 && $status < 400) fail_request(502, 'The portal endpoint returned a redirect. Check its configured URL.');
    if (json_last_error() !== JSON_ERROR_NONE) fail_request(502, 'The portal returned an unexpected response. Check its configured URL.');
    // Step 7: pass the portal's JSON answer and status back to the browser, never cached
    http_response_code($status);
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    echo $response;
}
