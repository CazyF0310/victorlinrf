const INTERNAL_TYPES = [
  "application/x-musebox-assets",
  "application/x-musebox-folder",
];

const IMAGE_URL = /^https?:\/\//i;
const DATA_IMAGE = /^data:image\//i;

function cleanUrl(value: string): string | null {
  const url = value.trim();
  if (!url || url.startsWith("#")) return null;
  if (url.startsWith("//")) return `https:${url}`;
  if (DATA_IMAGE.test(url) || IMAGE_URL.test(url)) return url;
  return null;
}

function firstUri(dataTransfer: DataTransfer): string | null {
  const raw = dataTransfer.getData("text/uri-list");
  for (const line of raw.split(/\r?\n/)) {
    const url = cleanUrl(line);
    if (url) return url;
  }
  return null;
}

function firstHtmlImage(dataTransfer: DataTransfer): string | null {
  const raw = dataTransfer.getData("text/html");
  if (!raw) return null;
  try {
    const document = new DOMParser().parseFromString(raw, "text/html");
    const image = document.querySelector("img");
    if (!image) return null;
    return (
      cleanUrl(image.getAttribute("src") ?? "") ??
      cleanUrl(image.getAttribute("data-src") ?? "") ??
      cleanUrl(image.getAttribute("data-original") ?? "")
    );
  } catch {
    return null;
  }
}

function firstPlainUrl(dataTransfer: DataTransfer): string | null {
  const raw = dataTransfer.getData("text/plain").trim();
  if (!raw) return null;
  return cleanUrl(raw) ?? cleanUrl(raw.match(/https?:\/\/\S+/)?.[0] ?? "");
}

export function isExternalImageDrag(dataTransfer: DataTransfer): boolean {
  const types = dataTransfer.types;
  if (INTERNAL_TYPES.some((type) => types.includes(type))) return false;
  return (
    types.includes("Files") ||
    types.includes("text/uri-list") ||
    types.includes("text/html")
  );
}

export function extractImageUrl(dataTransfer: DataTransfer): string | null {
  return (
    firstUri(dataTransfer) ??
    firstHtmlImage(dataTransfer) ??
    firstPlainUrl(dataTransfer)
  );
}

function nameFromUrl(url: string, type: string): string {
  const extension = type.split("/")[1]?.replace("jpeg", "jpg") || "png";
  try {
    const parsed = new URL(url);
    const base = decodeURIComponent(parsed.pathname.split("/").pop() ?? "")
      .replace(/\.[a-z0-9]+$/i, "")
      .replace(/[^\w\u3400-\u9fff.-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
    return `${base || "网页图片"}.${extension}`;
  } catch {
    return `网页图片.${extension}`;
  }
}

async function dataUrlToFile(url: string): Promise<File> {
  const response = await fetch(url);
  const blob = await response.blob();
  if (!blob.type.startsWith("image/")) throw new Error("不是图片");
  return new File([blob], nameFromUrl("", blob.type), { type: blob.type });
}

export async function fileFromBrowserDrop(
  dataTransfer: DataTransfer,
): Promise<File> {
  const url = extractImageUrl(dataTransfer);
  if (!url) throw new Error("没有识别到图片地址");
  if (DATA_IMAGE.test(url)) return dataUrlToFile(url);

  const response = await fetch("/api/import-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (response.ok) {
    const payload = (await response.json()) as {
      file?: { url?: string; name?: string; type?: string };
    };
    if (!payload.file?.url) throw new Error("下载失败");
    const local = await fetch(payload.file.url);
    if (!local.ok) throw new Error("下载失败");
    const blob = await local.blob();
    return new File(
      [blob],
      payload.file.name ?? nameFromUrl(url, blob.type),
      { type: payload.file.type ?? blob.type },
    );
  }

  // A static deployment has no Vite middleware. Try the image directly when
  // the remote host allows CORS.
  const direct = await fetch(url, { mode: "cors" });
  if (!direct.ok) throw new Error("下载失败");
  const blob = await direct.blob();
  if (!blob.type.startsWith("image/")) throw new Error("不是图片");
  return new File([blob], nameFromUrl(url, blob.type), { type: blob.type });
}
