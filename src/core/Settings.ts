export interface SettingsData {
  volume: number;
  quality: 'low' | 'mid' | 'high';
  shadows: boolean;
  fpsLimit: 30 | 60 | 120;
  sensitivity: number;
}

const KEY = 'rpg_settings_v3';
export class Settings {
  static data: SettingsData = {
    volume: 0.7,
    quality: 'mid',
    shadows: true,
    fpsLimit: 60,
    sensitivity: 1,
  };
  static load(): void {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    try { Settings.data = { ...Settings.data, ...JSON.parse(raw) }; } catch {}
  }
  static save(): void { localStorage.setItem(KEY, JSON.stringify(Settings.data)); }
}
