export interface JoystickState { x: number; z: number; }

export class MobileControls {
  state: JoystickState = { x: 0, z: 0 };
  cameraDelta = { x: 0, y: 0 };
  pinchDelta = 0;
  onJump?: () => void;
  onCrouch?: (down: boolean) => void;
  onAttack?: () => void;
  onRun?: (down: boolean) => void;
  onInventory?: () => void;
  onMenu?: () => void;
  onInteract?: () => void;
  running = false;
  private container: HTMLDivElement;
  private knob: HTMLDivElement;
  private buttons: HTMLDivElement;
  private camTouchId: number | null = null;
  private camLast = { x: 0, y: 0 };
  private pinchStartDist = 0;
  private pinchTouchIds: number[] = [];
  private uiElements: HTMLElement[] = [];

  constructor() {
    this.container = document.createElement('div');
    Object.assign(this.container.style, {
      position: 'fixed', bottom: '30px', left: '30px', width: '130px', height: '130px',
      borderRadius: '50%', background: 'rgba(255,255,255,0.12)',
      border: '2px solid rgba(255,255,255,0.3)', touchAction: 'none', zIndex: '30'
    });
    this.knob = document.createElement('div');
    Object.assign(this.knob.style, {
      position: 'absolute', top: '40px', left: '40px', width: '50px', height: '50px',
      borderRadius: '50%', background: 'rgba(255,255,255,0.55)'
    });
    this.container.appendChild(this.knob);
    document.body.appendChild(this.container);
    this.uiElements.push(this.container);

    let active = false;
    const maxDist = 40;
    const update = (cx: number, cy: number) => {
      const r = this.container.getBoundingClientRect();
      const dx = cx - (r.left + r.width / 2);
      const dy = cy - (r.top + r.height / 2);
      const dist = Math.min(Math.hypot(dx, dy), maxDist);
      const angle = Math.atan2(dy, dx);
      this.knob.style.left = `${40 + Math.cos(angle) * dist}px`;
      this.knob.style.top = `${40 + Math.sin(angle) * dist}px`;
      this.state.x = (Math.cos(angle) * dist) / maxDist;
      this.state.z = (Math.sin(angle) * dist) / maxDist;
    };
    this.container.addEventListener('touchstart', e => {
      active = true; update(e.touches[0].clientX, e.touches[0].clientY);
      e.stopPropagation(); e.preventDefault();
    }, { passive: false });
    this.container.addEventListener('touchmove', e => {
      if (!active) return; update(e.touches[0].clientX, e.touches[0].clientY);
      e.stopPropagation(); e.preventDefault();
    }, { passive: false });
    const end = (e: TouchEvent) => {
      active = false; this.knob.style.left = '40px'; this.knob.style.top = '40px';
      this.state.x = 0; this.state.z = 0;
      e.stopPropagation();
    };
    this.container.addEventListener('touchend', end);
    this.container.addEventListener('touchcancel', end);

    const isUI = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      if (target.closest('button')) return true;
      return this.uiElements.some(el => el.contains(target));
    };

    document.body.addEventListener('touchstart', e => {
      if (isUI(e.target)) return;
      const touches = Array.from(e.changedTouches);
      if (touches.length >= 2) {
        this.pinchTouchIds = touches.map(t => t.identifier);
        this.pinchStartDist = Math.hypot(
          touches[0].clientX - touches[1].clientX,
          touches[0].clientY - touches[1].clientY
        );
        return;
      }
      const t = touches[0];
      if (this.camTouchId === null && t.clientX > innerWidth * 0.5) {
        this.camTouchId = t.identifier;
        this.camLast = { x: t.clientX, y: t.clientY };
      }
    }, { passive: true });

    document.body.addEventListener('touchmove', e => {
      if (this.pinchTouchIds.length >= 2) {
        const a = e.touches[0], b = e.touches[1];
        if (a && b) {
          const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
          this.pinchDelta += this.pinchStartDist - dist;
          this.pinchStartDist = dist;
        }
        return;
      }
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.camTouchId) {
          this.cameraDelta.x += t.clientX - this.camLast.x;
          this.cameraDelta.y += t.clientY - this.camLast.y;
          this.camLast = { x: t.clientX, y: t.clientY };
        }
      }
    }, { passive: true });

    document.body.addEventListener('touchend', e => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.camTouchId) this.camTouchId = null;
      }
      this.pinchTouchIds = this.pinchTouchIds.filter(id =>
        !Array.from(e.changedTouches).some(t => t.identifier === id)
      );
    });

    this.buttons = document.createElement('div');
    Object.assign(this.buttons.style, {
      position: 'fixed', bottom: '30px', right: '30px', display: 'flex',
      flexDirection: 'column', gap: '14px', zIndex: '30', alignItems: 'flex-end'
    });
    document.body.appendChild(this.buttons);
    this.uiElements.push(this.buttons);

    this.makeButton('⚔️', () => this.onAttack?.(), '84px', 0xcc3333);
    this.makeButton('🏃', (down) => { this.running = down; this.onRun?.(down); }, '64px', 0x2d6cdf, true);
    this.makeButton('⬆️', () => this.onJump?.(), '68px');
    this.makeButton('⬇️', (down) => this.onCrouch?.(down), '64px', 0x333333, true);

    const top = document.createElement('div');
    Object.assign(top.style, { position: 'fixed', top: '16px', right: '16px', display: 'flex', gap: '12px', zIndex: '30' });
    document.body.appendChild(top);
    this.uiElements.push(top);
    top.appendChild(this.topButton('🎒', () => this.onInventory?.()));
    top.appendChild(this.topButton('⚙️', () => this.onMenu?.()));

    const interactBtn = document.createElement('button');
    interactBtn.textContent = '💬';
    Object.assign(interactBtn.style, {
      position: 'fixed', bottom: '130px', right: '30px', width: '76px', height: '76px',
      borderRadius: '50%', border: '2px solid #ffd700', background: 'rgba(255,215,0,0.3)',
      color: '#fff', fontSize: '30px', display: 'none', zIndex: '31'
    });
    interactBtn.addEventListener('touchstart', e => {
      this.onInteract?.(); e.stopPropagation(); e.preventDefault();
    }, { passive: false });
    document.body.appendChild(interactBtn);
    this.uiElements.push(interactBtn);
    (window as any).__interactBtn = interactBtn;
  }

  private makeButton(text: string, action: (down: boolean) => void, size: string, bg = 0xffffff, hold = false): void {
    const btn = document.createElement('button');
    btn.textContent = text;
    const hex = '#' + bg.toString(16).padStart(6, '0');
    Object.assign(btn.style, {
      width: size, height: size, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.45)',
      background: bg === 0xffffff ? 'rgba(255,255,255,0.18)' : hex + '77', color: '#fff', fontSize: '28px',
      touchAction: 'none', zIndex: '30'
    });
    btn.addEventListener('touchstart', e => {
      e.stopPropagation();
      action(true);
      e.preventDefault();
    }, { passive: false });
    if (hold) {
      btn.addEventListener('touchend', e => { e.stopPropagation(); action(false); e.preventDefault(); }, { passive: false });
      btn.addEventListener('touchcancel', e => { e.stopPropagation(); action(false); });
    }
    this.buttons.appendChild(btn);
  }

  private topButton(text: string, action: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.textContent = text;
    Object.assign(btn.style, {
      width: '64px', height: '64px', borderRadius: '50%', border: '2px solid rgba(255,255,255,0.45)',
      background: 'rgba(255,255,255,0.18)', color: '#fff', fontSize: '28px'
    });
    btn.addEventListener('touchstart', e => {
      e.stopPropagation(); action(); e.preventDefault();
    }, { passive: false });
    btn.addEventListener('click', action);
    return btn;
  }

  consumeCameraDelta(): { x: number; y: number } {
    const d = { x: this.cameraDelta.x, y: this.cameraDelta.y };
    this.cameraDelta.x = 0; this.cameraDelta.y = 0;
    return d;
  }
  consumePinchDelta(): number {
    const d = this.pinchDelta; this.pinchDelta = 0; return d;
  }
}
