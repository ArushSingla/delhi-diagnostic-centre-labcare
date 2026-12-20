import { Readable, Writable, PassThrough } from "node:stream";
import app from "../../../server/src/app.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function createNodeRequest(webReq, bodyBuf) {
  const url = new URL(webReq.url);
  const pathWithQuery = `${url.pathname}${url.search}`;

  const headers = {};
  webReq.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });
  if (bodyBuf && bodyBuf.length > 0 && !headers["content-length"]) {
    headers["content-length"] = String(bodyBuf.length);
  }

  const req = new Readable({
    read() {
      if (bodyBuf && bodyBuf.length > 0) this.push(bodyBuf);
      this.push(null);
    },
  });

  const sock = new PassThrough();
  const forwardedFor = headers["x-forwarded-for"];
  sock.remoteAddress = forwardedFor ? forwardedFor.split(",")[0].trim() : "127.0.0.1";
  sock.encrypted = url.protocol === "https:";

  req.method = webReq.method;
  req.url = pathWithQuery;
  req.originalUrl = pathWithQuery;
  req.headers = headers;
  req.socket = sock;
  req.connection = sock;
  req.httpVersion = "1.1";
  req.httpVersionMajor = 1;
  req.httpVersionMinor = 1;

  return req;
}

function runExpress(webReq, bodyBuf) {
  return new Promise((resolve, reject) => {
    const req = createNodeRequest(webReq, bodyBuf);
    const resHeaders = new Headers();
    const rawHeaderMap = new Map();
    const chunks = [];
    let resolved = false;

    const setHeader = (name, value) => {
      const key = String(name).toLowerCase();
      rawHeaderMap.set(key, value);
      resHeaders.delete(key);
      if (Array.isArray(value)) {
        for (const v of value) resHeaders.append(key, String(v));
      } else if (value !== undefined && value !== null) {
        resHeaders.set(key, String(value));
      }
    };

    const appendHeader = (name, value) => {
      const key = String(name).toLowerCase();
      const prev = rawHeaderMap.get(key);
      const next =
        prev === undefined ? [value] : Array.isArray(prev) ? [...prev, value] : [prev, value];
      rawHeaderMap.set(key, next);
      if (Array.isArray(value)) {
        for (const v of value) resHeaders.append(key, String(v));
      } else if (value !== undefined && value !== null) {
        resHeaders.append(key, String(value));
      }
    };

    const res = new Writable({
      write(chunk, _encoding, callback) {
        if (chunk !== undefined && chunk !== null && chunk.length > 0) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        res.headersSent = true;
        callback();
      },
      final(callback) {
        res.headersSent = true;
        if (!resolved) {
          resolved = true;
          const body =
            webReq.method === "HEAD" || res.statusCode === 204 || res.statusCode === 304
              ? null
              : Buffer.concat(chunks);
          if (body === null) resHeaders.delete("content-length");
          resolve(
            new Response(body, {
              status: res.statusCode,
              headers: resHeaders,
            }),
          );
        }
        callback();
      },
    });

    res.statusCode = 200;
    res.statusMessage = "OK";
    res.headersSent = false;
    res.locals = {};
    res.setHeader = setHeader;
    res.getHeader = (name) => rawHeaderMap.get(String(name).toLowerCase());
    res.getHeaders = () => Object.fromEntries(rawHeaderMap);
    res.hasHeader = (name) => rawHeaderMap.has(String(name).toLowerCase());
    res.removeHeader = (name) => {
      const key = String(name).toLowerCase();
      rawHeaderMap.delete(key);
      resHeaders.delete(key);
    };
    res.append = appendHeader;
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.writeHead = (code, statusOrHeaders, maybeHeaders) => {
      res.statusCode = code;
      const hdrs =
        typeof statusOrHeaders === "object" && statusOrHeaders !== null
          ? statusOrHeaders
          : maybeHeaders;
      if (hdrs) {
        for (const [k, v] of Object.entries(hdrs)) setHeader(k, v);
      }
      res.headersSent = true;
      return res;
    };
    res.flushHeaders = () => {
      res.headersSent = true;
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
        if (!res.writableEnded) {
          res.statusCode = 404;
          setHeader("content-type", "application/json; charset=utf-8");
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
  const hasBody = webReq.method !== "GET" && webReq.method !== "HEAD";
  const bodyBuf = hasBody ? Buffer.from(await webReq.arrayBuffer()) : null;
  return await runExpress(webReq, bodyBuf);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
export const HEAD = handle;
