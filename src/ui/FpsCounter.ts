export class FpsCounter {
  private el: HTMLDivElement;
  private frames = 0;
  private lastTime = performance.now();
  private fps = 0;

  constructor() {
    this.el = document.createElement('div');
    Object.assign(this.el.style, {
      position: 'fixed',
      bottom: '10px',
      left: '50%',
      transform: 'translateX(-50%)',
      padding: '4px 10px',
      background: 'rgba(0,0,0,0.5)',
      color: '#00ffcc',
      fontFamily: 'monospace',
      fontSize: '13px',
      borderRadius: '6px',
      zIndex: '40',
      pointerEvents: 'none',
    });
    this.el.textContent = 'FPS: --';
    document.body.appendChild(this.el);
  }

  /** Вызывать каждый кадр */
  tick(): void {
    this.frames++;
    const now = performance.now();
    if (now - this.lastTime >= 500) {
      this.fps = Math.round((this.frames * 1000) / (now - this.lastTime));
      this.el.textContent = `FPS: ${this.fps}`;
      this.frames = 0;
      this.lastTime = now;
    }
  }

  getFps(): number { return this.fps; }
}
