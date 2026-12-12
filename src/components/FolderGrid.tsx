import { useEffect, useState } from "react";
import type { DragEvent, MouseEvent } from "react";
import type { Asset, Folder } from "@/lib/types";
import { coverForFolder } from "@/lib/library";
import { FolderCard } from "./FolderCard";

const ASSET_DRAG_TYPE = "application/x-musebox-assets";
const FOLDER_DRAG_TYPE = "application/x-musebox-folder";

interface FolderGridProps {
  folders: Folder[];
  assets: Asset[];
  parentId: string | null;
  onOpen: (id: string) => void;
  onContextMenu: (folder: Folder, event: MouseEvent) => void;
  onDropAssets: (folderId: string, assetIds: string[]) => void;
  onExternalDrop: (folderId: string, dataTransfer: DataTransfer) => void;
  onDropFolder: (dragId: string, targetId: string) => void;
}

export function FolderGrid({
  folders,
  assets,
  parentId,
  onOpen,
  onContextMenu,
  onDropAssets,
  onExternalDrop,
  onDropFolder,
}: FolderGridProps) {
  const children = folders.filter((folder) => folder.parentId === parentId);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  useEffect(() => {
    const clear = () => setDropTarget(null);
    window.addEventListener("dragend", clear);
    window.addEventListener("drop", clear);
    return () => {
      window.removeEventListener("dragend", clear);
      window.removeEventListener("drop", clear);
    };
  }, []);

  return (
    <div className="folder-grid">
      {children.map((folder) => {
        const cover = coverForFolder(folders, assets, folder.id);
        return (
          <FolderCard
            key={folder.id}
            folder={folder}
            cover={cover}
            onOpen={onOpen}
            onContextMenu={onContextMenu}
            isDropTarget={dropTarget === folder.id}
            onDragStart={(event) => {
              event.stopPropagation();
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData(FOLDER_DRAG_TYPE, folder.id);
              event.currentTarget.classList.add("is-dragging");
            }}
            onDragEnd={(event) => {
              event.currentTarget.classList.remove("is-dragging");
              setDropTarget(null);
            }}
            onDragOver={(event) => {
              const folderDrag = event.dataTransfer.types.includes(FOLDER_DRAG_TYPE);
              const assetDrag = event.dataTransfer.types.includes(ASSET_DRAG_TYPE);
              const externalDrag = event.dataTransfer.types.includes("Files");
              if (!folderDrag && !assetDrag && !externalDrag) return;
              event.preventDefault();
              event.stopPropagation();
              event.dataTransfer.dropEffect = "move";
              setDropTarget(folder.id);
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setDropTarget((current) => (current === folder.id ? null : current));
              }
            }}
            onDrop={(event) => {
              const assetRaw = event.dataTransfer.getData(ASSET_DRAG_TYPE);
              const folderId = event.dataTransfer.getData(FOLDER_DRAG_TYPE);
              const hasExternalFiles =
                event.dataTransfer.types.includes("Files") ||
                event.dataTransfer.files.length > 0;
              if (!assetRaw && !folderId && !hasExternalFiles) return;
              event.preventDefault();
              event.stopPropagation();
              if (!assetRaw && !folderId) {
                onExternalDrop(folder.id, event.dataTransfer);
                setDropTarget(null);
                return;
              }
              if (assetRaw) {
                try {
                  const ids = JSON.parse(assetRaw) as string[];
                  if (Array.isArray(ids) && ids.length) onDropAssets(folder.id, ids);
                } catch {
                  /* ignore malformed drag payload */
                }
              } else if (folderId) {
                onDropFolder(folderId, folder.id);
              }
              setDropTarget(null);
            }}
          />
        );
      })}
    </div>
  );
}
