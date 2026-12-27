const http = require("http");

const PORT = process.env.PORT || 10000;

const corsHeaders = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders);
    return res.end();
  }

  if (req.method === "GET") {
    res.writeHead(200, corsHeaders);
    return res.end(JSON.stringify({ ok: true, status: "Render Translator Worker Online" }));
  }

  if (req.method !== "POST") {
    res.writeHead(405, corsHeaders);
    return res.end(JSON.stringify({ ok: false, error: "Method Not Allowed" }));
  }

  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const rawBody = Buffer.concat(chunks).toString("utf8");
    const body = JSON.parse(rawBody || "{}");

    const q = typeof body.q === "string" ? body.q : "";
    const sl = body.sl || "auto";
    const tl = body.tl || "hi";

    if (!q.trim()) {
      res.writeHead(200, corsHeaders);
      return res.end(JSON.stringify({ ok: true, text: q }));
    }

    const params = new URLSearchParams({ client: "gtx", sl, tl, dt: "t", q });
    const upstream = await fetch("https://translate.googleapis.com/translate_a/single", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
      },
      body: params.toString(),
    });

    if (upstream.status === 429) {
      res.writeHead(429, corsHeaders);
      return res.end(JSON.stringify({ ok: false, error: "429_RateLimit" }));
    }

    if (!upstream.ok) {
      res.writeHead(upstream.status, corsHeaders);
      return res.end(JSON.stringify({ ok: false, error: `HTTP_${upstream.status}` }));
    }

    const data = await upstream.json();
    const translated = data[0]
      .filter((p) => Array.isArray(p) && typeof p[0] === "string")
      .map((p) => p[0])
      .join("");

    res.writeHead(200, corsHeaders);
    return res.end(JSON.stringify({ ok: true, text: translated }));
  } catch (err) {
    res.writeHead(500, corsHeaders);
    return res.end(JSON.stringify({ ok: false, error: err?.message || "RenderError" }));
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Render Translator Worker running on port ${PORT}`);
});
