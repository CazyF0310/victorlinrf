interface EntryReader {
  readEntries: (
    success: (entries: Entry[]) => void,
    error?: (error: DOMException) => void,
  ) => void;
}

interface Entry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (success: (file: File) => void, error?: (error: DOMException) => void) => void;
  createReader?: () => EntryReader;
}

const MAX_FILES = 2000;

function readDirectory(reader: EntryReader): Promise<Entry[]> {
  return new Promise((resolve, reject) => {
    const all: Entry[] = [];
    const next = () => {
      reader.readEntries((entries) => {
        if (!entries.length) {
          resolve(all);
          return;
        }
        all.push(...entries);
        next();
      }, reject);
    };
    next();
  });
}

async function readEntry(entry: Entry, files: File[], onCount: (count: number) => void) {
  if (files.length >= MAX_FILES) return;
  if (entry.isFile && entry.file) {
    try {
      const file = await new Promise<File>((resolve, reject) => {
        entry.file?.(resolve, reject);
      });
      files.push(file);
      onCount(files.length);
    } catch {
      /* skip unreadable files */
    }
    return;
  }
  if (entry.isDirectory && entry.createReader) {
    try {
      const children = await readDirectory(entry.createReader());
      for (const child of children) {
        if (files.length >= MAX_FILES) break;
        await readEntry(child, files, onCount);
      }
    } catch {
      /* skip unreadable directories */
    }
  }
}

export async function collectDroppedFiles(
  dataTransfer: DataTransfer,
  onCount: (count: number) => void = () => undefined,
): Promise<File[]> {
  const files: File[] = [];
  const items = Array.from(dataTransfer.items ?? []);
  const entries: Entry[] = [];
  const fallbackFiles = Array.from(dataTransfer.files ?? []);

  // Capture all entries synchronously; DataTransferItems can be invalidated as
  // soon as the drop handler yields.
  for (const item of items) {
    if (item.kind !== "file") continue;
    const withEntry = item as DataTransferItem & {
      webkitGetAsEntry?: () => Entry | null;
    };
    const entry = withEntry.webkitGetAsEntry?.();
    if (entry) entries.push(entry);
    else {
      const file = item.getAsFile();
      if (file) {
        files.push(file);
        onCount(files.length);
      }
    }
  }

  for (const entry of entries) {
    if (files.length >= MAX_FILES) break;
    await readEntry(entry, files, onCount);
  }

  if (!files.length) {
    for (const file of fallbackFiles) {
      files.push(file);
      onCount(files.length);
    }
  }

  const seen = new Set<string>();
  return files.filter((file) => {
    const key = `${file.name}:${file.size}:${file.lastModified}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
