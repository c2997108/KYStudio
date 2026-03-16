import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(process.cwd());
const port = Number(process.env.PORT || 4173);

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mafft": "text/plain; charset=utf-8",
  ".fa": "text/plain; charset=utf-8",
  ".fasta": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

export function createStaticServer() {
  return createServer(async (request, response) => {
    try {
      const url = new URL(request.url || "/", "http://localhost");
      const requestPath =
        url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
      const targetPath = normalize(join(root, requestPath));

      if (!targetPath.startsWith(root)) {
        response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Forbidden");
        return;
      }

      const body = await readFile(targetPath);
      const contentType =
        MIME_TYPES[extname(targetPath).toLowerCase()] || "application/octet-stream";
      response.writeHead(200, { "Content-Type": contentType });
      response.end(body);
    } catch (error) {
      const statusCode = error.code === "ENOENT" ? 404 : 500;
      response.writeHead(statusCode, { "Content-Type": "text/plain; charset=utf-8" });
      response.end(statusCode === 404 ? "Not Found" : "Internal Server Error");
    }
  });
}

export function startServer(listenPort = port) {
  const server = createStaticServer();
  server.listen(listenPort, () => {
    console.log(`KYSeqStudio viewer is available at http://localhost:${listenPort}`);
  });
  return server;
}

const isDirectRun =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  startServer();
}
