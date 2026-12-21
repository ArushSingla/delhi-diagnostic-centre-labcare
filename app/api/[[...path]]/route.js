import http from "node:http";
import { PassThrough } from "node:stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let _appPromise = null;
function getExpressApp() {
  if (!_appPromise) {
    _appPromise = import("../../../server/src/app.js").then((m) => m.default);
  }
  return _appPromise;
}

function createIncomingMessage(webReq, bodyBuf) {
  const url = new URL(webReq.url);
  const pathWithQuery = `${url.pathname}${url.search}`;

  const socket = new PassThrough();
  const headers = {};
  webReq.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });
  // Let Next.js / Vercel handle response compression so headers and body always match
  delete headers["accept-encoding"];
  if (bodyBuf && bodyBuf.length > 0 && !headers["content-length"]) {
    headers["content-length"] = String(bodyBuf.length);
  }

  const useCloudflareIp = process.env.CLOUDFLARE_PROXY_ENABLED === "true";
  const cfIp = useCloudflareIp ? headers["cf-connecting-ip"] : null;
  const forwardedFor = headers["x-forwarded-for"];
  const realIp = headers["x-real-ip"];
  socket.remoteAddress = String(
    cfIp ||
      (forwardedFor ? forwardedFor.split(",")[0] : null) ||
      realIp ||
      "127.0.0.1",
  ).trim();
  socket.encrypted =
    url.protocol === "https:" || headers["x-forwarded-proto"] === "https";

  const req = new http.IncomingMessage(socket);
  req.method = webReq.method;
  req.url = pathWithQuery;
  req.originalUrl = pathWithQuery;
  req.headers = headers;
  req.httpVersion = "1.1";
  req.httpVersionMajor = 1;
  req.httpVersionMinor = 1;
  req.complete = true;

  if (bodyBuf && bodyBuf.length > 0) {
    req.push(bodyBuf);
  }
  req.push(null);

  return req;
}

function collectHeaders(res) {
  const out = new Headers();
  const names = res.getHeaderNames();
  for (const name of names) {
    const val = res.getHeader(name);
    if (val === undefined || val === null) continue;
    if (Array.isArray(val)) {
      for (const item of val) out.append(name, String(item));
    } else {
      out.set(name, String(val));
    }
  }
  return out;
}

function normalizeChunk(chunk, encoding) {
  if (chunk === undefined || chunk === null) return null;
  if (Buffer.isBuffer(chunk)) return chunk;
  if (chunk instanceof Uint8Array) return Buffer.from(chunk);
  return Buffer.from(String(chunk), typeof encoding === "string" ? encoding : "utf8");
}

function runExpress(app, webReq, bodyBuf) {
  return new Promise((resolve, reject) => {
    const req = createIncomingMessage(webReq, bodyBuf);
    const res = new http.ServerResponse(req);
    const chunks = [];
    let resolved = false;
    let headersSent = false;
    let ended = false;

    Object.defineProperty(res, "headersSent", {
      get: () => headersSent,
      configurable: true,
    });
    Object.defineProperty(res, "writableEnded", {
      get: () => ended,
      configurable: true,
    });
    Object.defineProperty(res, "writableFinished", {
      get: () => ended,
      configurable: true,
    });

    const finalize = () => {
      if (resolved) return;
      resolved = true;
      ended = true;
      headersSent = true;
      res.finished = true;

      const resHeaders = collectHeaders(res);
      const status = res.statusCode || 200;
      const noBody =
        webReq.method === "HEAD" || status === 204 || status === 304;
      const body = noBody ? null : Buffer.concat(chunks);
      if (noBody) {
        resHeaders.delete("content-length");
      }

      res.emit("finish");
      res.emit("close");
      resolve(new Response(body, { status, headers: resHeaders }));
    };

    res.flushHeaders = () => {
      headersSent = true;
    };

    res.writeHead = (statusCode, statusMessageOrHeaders, maybeHeaders) => {
      res.statusCode = statusCode;
      let hdrs = null;
      if (
        typeof statusMessageOrHeaders === "object" &&
        statusMessageOrHeaders !== null
      ) {
        hdrs = statusMessageOrHeaders;
      } else {
        if (typeof statusMessageOrHeaders === "string") {
          res.statusMessage = statusMessageOrHeaders;
        }
        if (typeof maybeHeaders === "object" && maybeHeaders !== null) {
          hdrs = maybeHeaders;
        }
      }
      if (hdrs) {
        for (const [k, v] of Object.entries(hdrs)) {
          if (v !== undefined) res.setHeader(k, v);
        }
      }
      headersSent = true;
      return res;
    };

    res.write = (chunk, encoding, callback) => {
      if (typeof encoding === "function") {
        callback = encoding;
        encoding = undefined;
      }
      headersSent = true;
      const buf = normalizeChunk(chunk, encoding);
      if (buf && buf.length > 0) chunks.push(buf);
      if (typeof callback === "function") callback();
      return true;
    };

    res.end = (chunk, encoding, callback) => {
      if (typeof chunk === "function") {
        callback = chunk;
        chunk = undefined;
        encoding = undefined;
      } else if (typeof encoding === "function") {
        callback = encoding;
        encoding = undefined;
      }
      if (!ended) {
        const buf = normalizeChunk(chunk, encoding);
        if (buf && buf.length > 0) chunks.push(buf);
        if (typeof callback === "function") callback();
        finalize();
      } else if (typeof callback === "function") {
        callback();
      }
      return res;
    };

    res.on("error", (err) => {
      if (!resolved) {
        resolved = true;
        reject(err);
      }
    });

    try {
      app.handle(req, res, (err) => {
        if (err) {
          if (!resolved) {
            resolved = true;
            reject(err);
          }
          return;
        }
        if (!ended) {
          res.statusCode = 404;
          res.setHeader("content-type", "application/json; charset=utf-8");
          res.end(
            JSON.stringify({
              error: `API route not found: ${req.method} ${req.originalUrl}`,
            }),
          );
        }
      });
    } catch (err) {
      if (!resolved) {
        resolved = true;
        reject(err);
      }
    }
  });
}

async function handle(webReq) {
  const app = await getExpressApp();
  const hasBody = webReq.method !== "GET" && webReq.method !== "HEAD";
  const bodyBuf = hasBody ? Buffer.from(await webReq.arrayBuffer()) : null;
  return await runExpress(app, webReq, bodyBuf);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
export const HEAD = handle;
