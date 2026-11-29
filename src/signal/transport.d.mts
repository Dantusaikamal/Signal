import type { DeveloperSnapshot } from "./intelligence";
export function compactSnapshot(snapshot: DeveloperSnapshot): DeveloperSnapshot;
export function snapshotInput(
  snapshot: DeveloperSnapshot,
  requestKey: string,
): { snapshotJson: string; requestKey: string };
