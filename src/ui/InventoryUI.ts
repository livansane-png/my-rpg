import { InventorySystem } from '../systems/InventorySystem';
import { bus } from '../core/EventBus';

export class InventoryUI {
  private el: HTMLDivElement;
  private inv: InventorySystem;
  private grid: HTMLDivElement;

  constructor(inv: InventorySystem) {
    this.inv = inv;
    this.el = document.createElement('div');
    Object.assign(this.el.style, {
      position: 'fixed', top: '0', left: '0', width: '100vw', height: '100vh',
      background: 'rgba(0,0,0,0.6)', display: 'none', justifyContent: 'center',
      alignItems: 'center', zIndex: '50', fontFamily: 'sans-serif'
    });
    const panel = document.createElement('div');
    Object.assign(panel.style, {
      background: '#1e1e2f', padding: '20px', borderRadius: '16px',
      border: '2px solid #444', width: 'min(90vw, 420px)', color: '#fff'
    });
    panel.innerHTML = `<h2 style="margin:0 0 12px;text-align:center">🎒 Инвентарь</h2>`;
    this.grid = document.createElement('div');
    Object.assign(this.grid.style, {
      display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px'
    });
    panel.appendChild(this.grid);
    const close = document.createElement('button');
    close.textContent = 'Закрыть';
    Object.assign(close.style, {
      marginTop: '14px', width: '100%', padding: '10px', borderRadius: '8px',
      background: '#3a5fb3', color: '#fff', border: 'none', fontSize: '16px'
    });
    close.onclick = () => this.hide();
    panel.appendChild(close);
    this.el.appendChild(panel);
    document.body.appendChild(this.el);

    bus.on('inventory:changed', () => this.render());
  }

  private render(): void {
    this.grid.innerHTML = '';
    const items = this.inv.getItems();
    for (let i = 0; i < this.inv.maxSlots; i++) {
      const slot = document.createElement('div');
      Object.assign(slot.style, {
        aspectRatio: '1', background: '#2a2a40', borderRadius: '8px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer', border: '1px solid #444', padding: '4px'
      });
      const it = items[i];
      if (it) {
        const def = this.inv.getDef(it.id);
        slot.innerHTML = `<div style="font-size:26px">${def?.icon ?? '❓'}</div>
          <div style="font-size:10px;text-align:center;margin-top:2px">${def?.name ?? it.id}</div>
          <div style="font-size:11px;opacity:.7">×${it.count}</div>`;
        slot.onclick = () => { bus.emit('item:use', it.id); };
      }
      this.grid.appendChild(slot);
    }
  }

  show(): void { this.render(); this.el.style.display = 'flex'; }
  hide(): void { this.el.style.display = 'none'; }
  toggle(): void { this.el.style.display === 'flex' ? this.hide() : this.show(); }
}
