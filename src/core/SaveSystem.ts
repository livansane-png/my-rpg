export interface SaveData {
  version: number;
  player: { x: number; y: number; z: number; hp: number; level: number; xp: number };
  inventory: Array<{ id: string; count: number }>;
  quests: Record<string, number>;
  timestamp: number;
}

const CURRENT_VERSION = 1;
const KEY = 'rpg_save_v1';

export class SaveSystem {
  static save(data: Omit<SaveData, 'version' | 'timestamp'>): void {
    const full: SaveData = { ...data, version: CURRENT_VERSION, timestamp: Date.now() };
    localStorage.setItem(KEY, JSON.stringify(full));
  }

  static load(): SaveData | null {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    try {
      const data = JSON.parse(raw) as SaveData;
      return this.migrate(data);
    } catch {
      return null;
    }
  }

  static clear(): void {
    localStorage.removeItem(KEY);
  }

  private static migrate(data: SaveData): SaveData {
    let d = data;
    if (d.version < 1) {
      d = { ...d, version: 1, quests: d.quests ?? {} };
    }
    return d;
  }
}
