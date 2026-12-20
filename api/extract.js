const UPSTREAM_BASE_URL = "https://api.apipanel.in/fap-api/extract";
const DEFAULT_TIMEOUT_MS = 55000;

const STATUS_MESSAGES = {
  400: "Missing or invalid video URL.",
  401: "Missing or invalid API token on server.",
  403: "API access is suspended or expired.",
  429: "Rate limit or plan quota reached. Please try again later.",
  502: "Video service temporarily unavailable (502). Retry later.",
  503: "Video service temporarily unavailable (503). Retry later.",
  504: "Video service timed out (504). Retry later.",
};

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function getTargetUrl(req) {
  if (req.method === "GET") {
    return typeof req.query?.url === "string" ? req.query.url.trim() : "";
  }
  if (req.method === "POST") {
    if (req.body && typeof req.body.url === "string") {
      return req.body.url.trim();
    }
    if (typeof req.body === "string") {
      try {
        const parsed = JSON.parse(req.body);
        return typeof parsed.url === "string" ? parsed.url.trim() : "";
      } catch {
        return "";
      }
    }
  }
  return "";
}

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({
      errno: 405,
      errmsg: "Method not allowed. Use GET or POST.",
      data: null,
    });
  }

  const token = process.env.FAP_API_TOKEN?.trim();
  if (!token) {
    return res.status(500).json({
      errno: 500,
      errmsg:
        "Server is not configured: FAP_API_TOKEN environment variable is missing.",
      data: null,
    });
  }

  const targetUrl = getTargetUrl(req);
  if (!targetUrl || !isValidHttpUrl(targetUrl)) {
    return res.status(400).json({
      errno: 4001,
      errmsg: "Please provide a valid http/https video page URL.",
      data: null,
    });
  }

  const upstreamUrl = new URL(UPSTREAM_BASE_URL);
  upstreamUrl.searchParams.set("url", targetUrl);

  const timeoutMs = Number(process.env.UPSTREAM_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;

  try {
    const upstreamRes = await fetch(upstreamUrl.toString(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    const rawText = await upstreamRes.text();
    let payload = null;
    try {
      payload = JSON.parse(rawText);
    } catch {
      payload = null;
    }

    if (!upstreamRes.ok) {
      const errmsg =
        payload?.errmsg ||
        STATUS_MESSAGES[upstreamRes.status] ||
        `Upstream request failed with status ${upstreamRes.status}.`;
      return res.status(upstreamRes.status).json({
        errno: payload?.errno ?? upstreamRes.status,
        errmsg,
        data: null,
      });
    }

    if (!payload || typeof payload !== "object") {
      return res.status(502).json({
        errno: 502,
        errmsg: "Invalid JSON response received from upstream API.",
        data: null,
      });
    }

    if (payload.errno !== 0) {
      return res.status(400).json({
        errno: payload.errno ?? 1,
        errmsg: payload.errmsg || "Failed to extract video streams.",
        data: null,
      });
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json(payload);
  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      return res.status(504).json({
        errno: 504,
        errmsg: "Upstream API request timed out. Please try again.",
        data: null,
      });
    }

    return res.status(502).json({
      errno: 502,
      errmsg: err?.message || "Failed to reach upstream API.",
      data: null,
    });
  }
}
