export interface LevelRecord {
  solved: boolean;
  bestTime: number;
  bestParts: number;
}

export interface ProgressData {
  records: Record<string, LevelRecord>;
  lastLevelId: string;
  muted: boolean;
  bgmMuted: boolean;
}

const STORAGE_KEY = 'tim2_remake_progress_v1';

function createDefaultProgress(): ProgressData {
  return {
    records: {},
    lastLevelId: 't1-dropping-ball',
    muted: false,
    bgmMuted: false,
  };
}

export function loadProgress(): ProgressData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<ProgressData>;
    return {
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      lastLevelId: typeof parsed.lastLevelId === 'string' ? parsed.lastLevelId : 't1-dropping-ball',
      muted: Boolean(parsed.muted),
      bgmMuted: Boolean(parsed.bgmMuted),
    };
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(data: ProgressData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or sandboxed iframe restriction
  }
}

export function recordLevelWin(
  data: ProgressData,
  levelId: string,
  elapsed: number,
  partsUsed: number
): ProgressData {
  const prev = data.records[levelId];
  const nextRecord: LevelRecord = {
    solved: true,
    bestTime: prev ? Math.min(prev.bestTime, elapsed) : elapsed,
    bestParts: prev ? Math.min(prev.bestParts, partsUsed) : partsUsed,
  };
  const next: ProgressData = {
    ...data,
    records: {
      ...data.records,
      [levelId]: nextRecord,
    },
  };
  saveProgress(next);
  return next;
}
