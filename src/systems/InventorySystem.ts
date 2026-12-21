import { bus } from '../core/EventBus';
import itemsData from '../data/items.json';

export interface Item { id: string; count: number; }
export type ItemsDict = typeof itemsData;

export class InventorySystem {
  private items: Item[];
  readonly maxSlots = 12;

  constructor(saved: Item[] = []) {
    this.items = saved;
    bus.on<Item>('item:add', ({ id, count }) => this.add(id, count));
    bus.on<string>('item:use', (id) => this.use(id));
  }

  add(id: string, count: number): void {
    const existing = this.items.find(i => i.id === id);
    if (existing) existing.count += count;
    else if (this.items.length < this.maxSlots) this.items.push({ id, count });
    bus.emit('inventory:changed', this.items);
  }

  remove(id: string, count = 1): void {
    const item = this.items.find(i => i.id === id);
    if (!item) return;
    item.count -= count;
    if (item.count <= 0) this.items = this.items.filter(i => i.id !== id);
    bus.emit('inventory:changed', this.items);
  }

  use(id: string): void {
    const item = this.items.find(i => i.id === id);
    if (!item) return;
    const def = (itemsData as any)[id];
    if (!def) return;
    if (def.type === 'consumable') {
      bus.emit('player:heal', { amount: def.value });
      this.remove(id, 1);
    } else {
      bus.emit('player:equip', { id, type: def.type, value: def.value });
    }
  }

  getItems(): Item[] { return this.items; }
  getDef(id: string): any { return (itemsData as any)[id]; }
}
