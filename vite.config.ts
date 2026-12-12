import { fileURLToPath, URL } from "node:url";
import fs from "node:fs";
import { promises as fsp } from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import type { IncomingMessage, ServerResponse } from "node:http";
import { defineConfig } from "vite";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function openInExplorerPlugin(): Plugin {
  const coversRoot = fileURLToPath(new URL("./public/covers", import.meta.url));
  const rootPrefix = `${path.resolve(coversRoot)}${path.sep}`;

  const handler = (req: IncomingMessage, res: ServerResponse) => {
    if (req.method !== "POST") {
      res.statusCode = 405;
      res.end("Method Not Allowed");
      return;
    }
    let raw = "";
    req.on("data", (chunk: Buffer) => {
      raw += chunk.toString();
      if (raw.length > 2048) req.destroy();
    });
    req.on("end", () => {
      try {
        const payload = JSON.parse(raw) as { file?: unknown };
        if (typeof payload.file !== "string" || !payload.file.startsWith("/covers/")) {
          throw new Error("invalid file");
        }
        const relative = decodeURIComponent(payload.file.replace(/^\/covers\//, ""));
        const target = path.resolve(coversRoot, relative);
        if (
          !target.startsWith(rootPrefix) ||
          !fs.existsSync(target) ||
          !fs.statSync(target).isFile()
        ) {
          throw new Error("file not found");
        }
        if (process.platform === "win32") {
          spawn("explorer.exe", ["/select,", target], {
            detached: true,
            stdio: "ignore",
          }).unref();
        } else if (process.platform === "darwin") {
          spawn("open", ["-R", target], { detached: true, stdio: "ignore" }).unref();
        } else {
          spawn("xdg-open", [path.dirname(target)], {
            detached: true,
            stdio: "ignore",
          }).unref();
        }
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true }));
      } catch {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false }));
      }
    });
  };

  return {
    name: "muse-open-in-explorer",
    configureServer(server) {
      server.middlewares.use("/api/open-in-explorer", handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use("/api/open-in-explorer", handler);
    },
  };
}

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

function importImagePlugin(): Plugin {
  const importsRoot = fileURLToPath(new URL("./public/imports", import.meta.url));
  const extByType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/avif": "avif",
  };
  const typeByExt: Record<string, string> = {
    jpg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    avif: "image/avif",
  };

  const serveHandler = (req: IncomingMessage, res: ServerResponse) => {
    if (req.method !== "GET") {
      res.statusCode = 405;
      res.end("Method Not Allowed");
      return;
    }
    try {
      const name = decodeURIComponent(
        (req.url ?? "")
          .split("?")[0]
          .replace(/^\/api\/imported\//, "")
          .replace(/^\//, ""),
      );
      if (!name || name.includes("/") || name.includes("\\")) throw new Error("bad name");
      const target = path.resolve(importsRoot, name);
      if (
        !target.startsWith(`${path.resolve(importsRoot)}${path.sep}`) ||
        !fs.existsSync(target) ||
        !fs.statSync(target).isFile()
      ) {
        throw new Error("not found");
      }
      const ext = name.split(".").pop()?.toLowerCase() ?? "";
      res.statusCode = 200;
      res.setHeader("Content-Type", typeByExt[ext] ?? "application/octet-stream");
      res.setHeader("Cache-Control", "no-store");
      fs.createReadStream(target).pipe(res);
    } catch {
      res.statusCode = 404;
      res.end("Not Found");
    }
  };

  const handler = (req: IncomingMessage, res: ServerResponse) => {
    if (req.method !== "POST") {
      res.statusCode = 405;
      res.end("Method Not Allowed");
      return;
    }
    let raw = "";
    req.on("data", (chunk: Buffer) => {
      raw += chunk.toString();
      if (raw.length > 16_384) req.destroy();
    });
    req.on("end", async () => {
      const reply = (status: number, payload: unknown) => {
        res.statusCode = status;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(payload));
      };
      try {
        const payload = JSON.parse(raw) as { url?: unknown };
        if (typeof payload.url !== "string") throw new Error("missing url");
        const source = new URL(payload.url);
        if (
          (source.protocol !== "http:" && source.protocol !== "https:") ||
          source.username ||
          source.password ||
          isPrivateHost(source.hostname)
        ) {
          throw new Error("unsupported url");
        }

        const response = await fetch(source, {
          redirect: "follow",
          signal: AbortSignal.timeout(15_000),
          headers: {
            Accept: "image/avif,image/webp,image/png,image/jpeg,image/gif,image/*;q=0.8",
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36",
          },
        });
        if (!response.ok) throw new Error(`remote ${response.status}`);
        const contentType = (response.headers.get("content-type") ?? "")
          .split(";")[0]
          .trim()
          .toLowerCase();
        const ext = extByType[contentType];
        if (!ext) throw new Error("not a supported image");
        const buffer = Buffer.from(await response.arrayBuffer());
        if (!buffer.length || buffer.length > 25 * 1024 * 1024) {
          throw new Error("image too large");
        }

        const base =
          decodeURIComponent(source.pathname.split("/").pop() ?? "")
            .replace(/\.[a-z0-9]+$/i, "")
            .replace(/[^\w\u3400-\u9fff.-]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 48) || "browser-image";
        const name = `${base}.${ext}`;
        const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${name}`;
        await fsp.mkdir(importsRoot, { recursive: true });
        await fsp.writeFile(path.join(importsRoot, filename), buffer);
        reply(200, {
          ok: true,
          file: {
            url: `/api/imported/${encodeURIComponent(filename)}`,
            name,
            type: contentType,
            bytes: buffer.length,
          },
        });
      } catch {
        reply(400, { ok: false, error: "无法读取这张网页图片" });
      }
    });
  };

  return {
    name: "muse-import-browser-image",
    configureServer(server) {
      server.middlewares.use("/api/import-image", handler);
      server.middlewares.use("/api/imported", serveHandler);
    },
    configurePreviewServer(server) {
      server.middlewares.use("/api/import-image", handler);
      server.middlewares.use("/api/imported", serveHandler);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), openInExplorerPlugin(), importImagePlugin()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    watch: {
      // Atomic editor writes create short-lived temp dirs; watching them can
      // throw EBUSY on Windows and take the dev server down.
      usePolling: true,
      interval: 200,
      ignored: ["**/*.tmpdir/**", "**/*.tmp/**", "**/dist/**"],
    },
  },
});
