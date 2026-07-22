const https = require('https');

// Minimal dependency-free JSON GET helper (avoids adding an HTTP client
// dependency just for the two outbound calls the real ingestion sources
// make). Sends a browser-like User-Agent since some endpoints (e.g. Yahoo
// Finance's chart API) reject requests without one.
function httpGetJson(url, { timeoutMs = 20000, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        timeout: timeoutMs,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MutualFundAnalyzer/1.0)', ...headers },
      },
      (res) => {
        if (res.statusCode && res.statusCode >= 400) {
          res.resume();
          reject(new Error(`GET ${url} failed with status ${res.statusCode}`));
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(new Error(`GET ${url}: failed to parse JSON response (${err.message})`));
          }
        });
      },
    );
    req.on('timeout', () => req.destroy(new Error(`GET ${url} timed out after ${timeoutMs}ms`)));
    req.on('error', reject);
  });
}

module.exports = httpGetJson;
