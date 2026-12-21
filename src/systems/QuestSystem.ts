import { bus } from '../core/EventBus';
import questsData from '../data/quests.json';

export class QuestSystem {
  private progress: Record<string, number>;
  private active: Set<string> = new Set();
  private completed: Set<string> = new Set();

  constructor(savedProgress: Record<string, number> = {}) {
    this.progress = { ...savedProgress };
    // всё, что уже достигло target — считаем завершённым
    for (const [id, def] of Object.entries(questsData as any)) {
      if ((this.progress[id] ?? 0) >= (def as any).target) this.completed.add(id);
    }
    bus.on<{ questId: string; amount?: number }>('quest:progress', ({ questId, amount = 1 }) => {
      if (!this.active.has(questId)) return;
      this.progress[questId] = (this.progress[questId] ?? 0) + amount;
      const def = (questsData as any)[questId];
      if (def && this.progress[questId] >= def.target) {
        this.completed.add(questId);
        this.active.delete(questId);
        bus.emit('quest:complete', { questId, reward: def.reward });
      }
    });
  }

  start(questId: string): void {
    if (!(questsData as any)[questId]) return;
    if (this.completed.has(questId)) return;
    if (this.active.has(questId)) return;
    this.active.add(questId);
    bus.emit('quest:started', { questId });
  }

  getActive(): string[] { return [...this.active]; }
  getProgress(): Record<string, number> { return this.progress; }
  getProgressOf(id: string): number { return this.progress[id] ?? 0; }
  getDef(id: string): any { return (questsData as any)[id]; }
  isCompleted(id: string): boolean { return this.completed.has(id); }
}
