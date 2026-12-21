import { bus } from '../core/EventBus';
import questsData from '../data/quests.json';

export class QuestSystem {
  private progress: Record<string, number>;
  private active: Set<string> = new Set();

  constructor(savedProgress: Record<string, number> = {}) {
    this.progress = savedProgress;
    bus.on<{ questId: string; amount?: number }>('quest:progress', ({ questId, amount = 1 }) => {
      if (!this.active.has(questId)) return;
      this.progress[questId] = (this.progress[questId] ?? 0) + amount;
      const quest = (questsData as any)[questId];
      if (quest && this.progress[questId] >= quest.target) {
        bus.emit('quest:complete', { questId, reward: quest.reward });
        this.active.delete(questId);
      }
    });
  }

  start(questId: string): void {
    if (!(questsData as any)[questId]) return;
    if (this.progress[questId] >= (questsData as any)[questId].target) return;
    if (this.active.has(questId)) return;
    this.active.add(questId);
    bus.emit('quest:started', { questId });
  }

  getActive(): string[] { return [...this.active]; }
  getProgress(): Record<string, number> { return this.progress; }
  getProgressOf(id: string): number { return this.progress[id] ?? 0; }
  getDef(id: string): any { return (questsData as any)[id]; }
}
