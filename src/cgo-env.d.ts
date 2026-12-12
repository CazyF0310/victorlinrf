import type { CloseAction } from "@/lib/types";

declare global {
  interface Window {
    cgo?: {
      getCloseAction: () => Promise<CloseAction>;
      setCloseAction: (action: CloseAction) => Promise<CloseAction>;
      loadLibrary: () => Promise<unknown>;
      saveLibrary: (data: unknown) => Promise<boolean>;
      importFile: (payload: {
        name: string;
        type: string;
        bytes: ArrayBuffer;
      }) => Promise<{
        url: string;
        name: string;
        type: string;
        bytes: number;
      }>;
      revealFile: (fileUrl: string) => Promise<boolean>;
    };
  }
}

export {};
