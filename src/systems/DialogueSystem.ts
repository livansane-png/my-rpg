import { bus } from '../core/EventBus';
import dialogues from '../data/dialogues.json';

export class DialogueSystem {
  private el: HTMLDivElement;
  private nameEl: HTMLDivElement;
  private textEl: HTMLDivElement;
  private btnEl: HTMLButtonElement;
  private currentLines: string[] = [];
  private lineIndex = 0;
  private onClose?: () => void;

  constructor() {
    this.el = document.createElement('div');
    Object.assign(this.el.style, {
      position: 'fixed', bottom: '0', left: '0', width: '100vw', height: '30vh',
      background: 'linear-gradient(transparent, rgba(10,15,30,0.95))', display: 'none',
      padding: '16px 20px', boxSizing: 'border-box', zIndex: '70',
      fontFamily: 'sans-serif', color: '#fff'
    });
    this.nameEl = document.createElement('div');
    Object.assign(this.nameEl.style, { fontSize: '18px', fontWeight: 'bold', color: '#ffd966', marginBottom: '6px' });
    this.textEl = document.createElement('div');
    Object.assign(this.textEl.style, { fontSize: '16px', lineHeight: '1.4', flex: '1' });
    this.btnEl = document.createElement('button');
    this.btnEl.textContent = 'Далее ▶';
    Object.assign(this.btnEl.style, {
      position: 'absolute', right: '20px', bottom: '16px', padding: '10px 18px',
      borderRadius: '10px', background: '#d4a017', color: '#111', border: 'none',
      fontSize: '15px', fontWeight: 'bold'
    });
    this.btnEl.onclick = () => this.next();
    this.el.appendChild(this.nameEl);
    this.el.appendChild(this.textEl);
    this.el.appendChild(this.btnEl);
    document.body.appendChild(this.el);

    bus.on<any>('dialogue:start', (data: { id: string; onClose?: () => void }) => {
      const d = (dialogues as any)[data.id];
      if (!d) return;
      this.currentLines = d.lines;
      this.nameEl.textContent = d.name;
      this.lineIndex = 0;
      this.textEl.textContent = this.currentLines[0];
      this.onClose = data.onClose;
      this.el.style.display = 'block';
      bus.emit('input:lock', true);
    });
  }

  private next(): void {
    this.lineIndex++;
    if (this.lineIndex >= this.currentLines.length) {
      this.el.style.display = 'none';
      bus.emit('input:lock', false);
      this.onClose?.();
    } else {
      this.textEl.textContent = this.currentLines[this.lineIndex];
    }
  }
}
