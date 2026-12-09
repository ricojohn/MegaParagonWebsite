/* ==========================================================
   LOCAL TEST SERVER - for testing the website on your own computer only
   Run:  node serve.js   then open http://localhost:8080/home
   (if 8080 is busy, set a different PORT before running it)

   The live website on Hostinger does NOT use this file. There, .htaccess
   handles the clean addresses and the PHP files in api/ talk to the portal.
   This file copies that behaviour so the site can be tested locally:
     1. Clean addresses: /about, /careers, /products ... open the right .html page
     2. Form and announcement requests (/api/...) are passed on to the company
        portal, using the portal addresses and keys stored in the .env file
     3. Everything else: only the pages and the CSS, JS and assets folders are
        sent; .env, backend/, Git files and other private files never are

   Differences from the live site:
     - the reCAPTCHA spam check is not run here, so test the full form path
       on the PHP host
     - /about.html style addresses open the page directly instead of redirecting

   Keep in sync: the page list below must match the clean-address rules in
   .htaccess. backend/server.js simply starts this file.
   Search "// ====" to jump between the parts.
   ========================================================== */
// Local dev server with clean URLs (mirrors .htaccess). Run: node serve.js  ->  http://localhost:8080/home
// ==========================================================
// 1. SETTINGS
// ==========================================================
// Built-in Node tools: web server, file reading and file paths
const http = require("http"),
  fs = require("fs"),
  path = require("path");
// The website folder (where this file is) and the port number (8080 unless PORT is set)
const root = __dirname,
  port = process.env.PORT || 8080;
// Clean addresses -> page files. Left: what comes after the slash in the address;
// right: the .html file name without ".html". "" is the bare address (/).
// Must match the rules in .htaccess. A new page needs a line here, a rule in
// .htaccess, and links in the menus/footers.
const pages = {
  "": "home",
  home: "home",
  about: "about",
  announcements: "announcements",
  contact: "contact",
  products: "prod-serv",
  careers: "join",
  ascent: "paragon-ascent",
  central: "paragon-central",
  belimitless: "paragon-blimitless",
  ironeagles: "paragon-iem",
};
// Kinds of files the server can send, so the browser knows what each file is.
// Add a line here if a new kind of file (for example .gif) is added to the site.
const types = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".ttf": "font/ttf",
  ".pdf": "application/pdf",
};

// ==========================================================
// 2. PORTAL CONNECTION (forms and announcements)
// ==========================================================
// Reads the .env file in the website folder (the reader tool, dotenv, is kept in
// backend/node_modules). The secret values are never printed or sent to the browser.
// Load secrets on the server only. The root .env path is independent of cwd.
require("./backend/node_modules/dotenv").config({
  path: path.join(root, ".env"),
});
// The addresses the website's scripts call. Each one lists: the allowed method, and
// the NAMES of the .env settings holding the portal address and key for it.
// Both versions (with and without .php) work, matching the live site's api/ files.
const routes = {
  "/api/join": ["POST", "JOIN_TEAM_ENDPOINT", "JOIN_TEAM_API_KEY"],
  "/api/join.php": ["POST", "JOIN_TEAM_ENDPOINT", "JOIN_TEAM_API_KEY"],
  "/api/inquiry": ["POST", "INQUIRIES_ENDPOINT", "INQUIRIES_API_KEY"],
  "/api/inquiry.php": ["POST", "INQUIRIES_ENDPOINT", "INQUIRIES_API_KEY"],
  "/api/announcements": [
    "GET",
    "ANNOUNCEMENTS_ENDPOINT",
    "ANNOUNCEMENTS_API_KEY",
  ],
  "/api/announcements.php": [
    "GET",
    "ANNOUNCEMENTS_ENDPOINT",
    "ANNOUNCEMENTS_API_KEY",
  ],
};

// Passes one request on to the portal, step by step:
//   1. Method check: the wrong method (e.g. opening a form address in the browser) -> 405
//   2. Settings check: portal address or key missing from .env -> 503
//   3. Size check: more than 10 MB -> 413
//   4. Forward: adds the secret key here on the server, sends the request to the portal,
//      waits up to 30 seconds, and refuses redirects so the key is never sent elsewhere
//   5. Reply: passes the portal's answer back to the browser (never cached).
//      If the portal cannot be reached -> 502 with a friendly message.
async function proxy(req, res, route) {
  const [method, endpointName, keyName] = route;
  // 1. Method check
  if (req.method !== method) {
    res.writeHead(405, { Allow: method });
    return res.end();
  }
  // 2. Settings check (values come from .env)
  const endpoint = process.env[endpointName]?.trim();
  const key = process.env[keyName]?.trim();
  if (!endpoint || !key) {
    res.writeHead(503, { "Content-Type": "application/json" });
    return res.end(
      JSON.stringify({ message: "Portal connection is not configured." }),
    );
  }
  try {
    // 3. Read the whole request, stopping if it goes over 10 MB
    // Passes the request on exactly as the browser sent it, without reading it as JSON.
    // (This would also keep a file upload intact. That is NOT IN USE: the Careers forms
    // have no file upload; it is only kept in case a CV upload is added in the future.)
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 10 * 1024 * 1024) {
        res.writeHead(413, { "Content-Type": "application/json" });
        return res.end(
          JSON.stringify({ message: "Submission exceeds the 10 MB limit." }),
        );
      }
      chunks.push(chunk);
    }
    // 4. Forward to the portal, with the secret key added here on the server
    const headers = { "X-API-Key": key, Accept: "application/json" };
    if (req.headers["content-type"])
      headers["Content-Type"] = req.headers["content-type"];
    const upstream = await fetch(endpoint, {
      method,
      headers,
      ...(method === "POST" ? { body: Buffer.concat(chunks) } : {}),
      signal: AbortSignal.timeout(30000),
      redirect: "error",
    });
    // 5. Send the portal's answer back to the browser
    const body = await upstream.text();
    res.writeHead(upstream.status, {
      "Content-Type":
        upstream.headers.get("content-type") || "application/json",
      "Cache-Control": "no-store",
    });
    res.end(body);
  // Portal unreachable, too slow or redirecting: only the type of error is logged,
  // never the form contents
  } catch (error) {
    console.error("Portal request failed:", error.name);
    res.writeHead(502, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        message: "Unable to connect to the portal. Please try again later.",
      }),
    );
  }
}

// ==========================================================
// 3. HANDLING EACH REQUEST
// ==========================================================
// Runs for every request the browser makes
const server = http.createServer((req, res) => {
  // Clean up the address: drop anything after "?" and the slashes at both ends.
  // An address that cannot be read gives 400.
  let p;
  try {
    p = decodeURIComponent(req.url.split("?")[0])
      .replace(/\/+$/, "")
      .replace(/^\/+/, "");
  } catch {
    res.writeHead(400);
    return res.end("Invalid URL");
  }
  // /api/... addresses go to the portal connection (part 2)
  if (Object.hasOwn(routes, "/" + p)) return proxy(req, res, routes["/" + p]);
  // Everything else can only be read: other methods get 405
  if (!["GET", "HEAD"].includes(req.method)) {
    res.writeHead(405, { Allow: "GET, HEAD" });
    return res.end();
  }
  // Serve only public pages and asset folders, never .env, backend, or Git files.
  // Work out the file: a clean address (/careers) or a page's own file name (/join)
  // both open that .html page
  const isPage = Object.hasOwn(pages, p);
  let file = isPage ? pages[p] + ".html" : p;
  if (!isPage && Object.values(pages).includes(p)) file = p + ".html";
  // Allowed: one of the site's pages...
  const publicPage = Object.values(pages).some(
    (name) => file === name + ".html",
  );
  // ...or a file inside CSS/, JS/ or assets/ (never hidden files or folders starting with a dot)
  const publicAsset =
    /^(CSS|JS|assets)\//.test(file) &&
    !file.split(/[\\/]/).some((part) => part.startsWith("."));
  // The file's full location on the computer
  const full = path.resolve(root, file);
  // Not allowed, outside the website folder (for example "../" tricks), missing,
  // or a folder instead of a file -> 404
  if (
    (!publicPage && !publicAsset) ||
    !full.startsWith(root + path.sep) ||
    !fs.existsSync(full) ||
    !fs.statSync(full).isFile()
  ) {
    res.writeHead(404);
    return res.end("Not found");
  }
  // Send the file with its file type (a HEAD request gets only the headers)
  res.writeHead(200, {
    "Content-Type":
      types[path.extname(full).toLowerCase()] || "application/octet-stream",
  });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(full)
    .on("error", () => res.destroy())
    .pipe(res);
});
// ==========================================================
// 4. STARTING THE SERVER
// ==========================================================
// (backend/server.js also loads this file)
// Export for local integration checks without starting a second listener.
module.exports = server;
// Start only when run directly with "node serve.js", then print the address to open
if (require.main === module) {
  server.listen(process.env.PORT || 8080, () =>
    console.log(`http://localhost:${process.env.PORT || 8080}/home`),
  );
}
