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
    // Джойстик
    this.container = document.createElement('div');
    Object.assign(this.container.style, {
      position: 'fixed', bottom: '24px', left: '24px', width: '120px', height: '120px',
      borderRadius: '50%', background: 'rgba(255,255,255,0.12)',
      border: '2px solid rgba(255,255,255,0.25)', touchAction: 'none', zIndex: '30'
    });
    this.knob = document.createElement('div');
    Object.assign(this.knob.style, {
      position: 'absolute', top: '35px', left: '35px', width: '50px', height: '50px',
      borderRadius: '50%', background: 'rgba(255,255,255,0.5)'
    });
    this.container.appendChild(this.knob);
    document.body.appendChild(this.container);
    this.uiElements.push(this.container);

    let active = false;
    const maxDist = 35;
    const update = (cx: number, cy: number) => {
      const r = this.container.getBoundingClientRect();
      const dx = cx - (r.left + r.width / 2);
      const dy = cy - (r.top + r.height / 2);
      const dist = Math.min(Math.hypot(dx, dy), maxDist);
      const angle = Math.atan2(dy, dx);
      this.knob.style.left = `${35 + Math.cos(angle) * dist}px`;
      this.knob.style.top = `${35 + Math.sin(angle) * dist}px`;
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
      active = false; this.knob.style.left = '35px'; this.knob.style.top = '35px';
      this.state.x = 0; this.state.z = 0;
      e.stopPropagation();
    };
    this.container.addEventListener('touchend', end);
    this.container.addEventListener('touchcancel', end);

    // Камера — только по свободной зоне, не по UI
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
      if (this.camTouchId === null && t.clientX > innerWidth * 0.3) {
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

    // Кнопки
    this.buttons = document.createElement('div');
    Object.assign(this.buttons.style, {
      position: 'fixed', bottom: '24px', right: '24px', display: 'flex',
      flexDirection: 'column', gap: '10px', zIndex: '30', alignItems: 'flex-end'
    });
    document.body.appendChild(this.buttons);
    this.uiElements.push(this.buttons);

    this.makeButton('⚔️', () => this.onAttack?.(), '76px', 0xcc3333);
    this.makeButton('🏃', (down) => { this.running = down; this.onRun?.(down); }, '56px', 0x2d6cdf, true);
    this.makeButton('⬆️', () => this.onJump?.(), '60px');
    this.makeButton('⬇️', (down) => this.onCrouch?.(down), '56px', 0x333333, true);

    const top = document.createElement('div');
    Object.assign(top.style, { position: 'fixed', top: '16px', right: '16px', display: 'flex', gap: '10px', zIndex: '30' });
    document.body.appendChild(top);
    this.uiElements.push(top);
    top.appendChild(this.topButton('🎒', () => this.onInventory?.()));
    top.appendChild(this.topButton('⚙️', () => this.onMenu?.()));

    const interactBtn = document.createElement('button');
    interactBtn.textContent = '💬';
    Object.assign(interactBtn.style, {
      position: 'fixed', bottom: '110px', right: '24px', width: '64px', height: '64px',
      borderRadius: '50%', border: '2px solid #ffd700', background: 'rgba(255,215,0,0.25)',
      color: '#fff', fontSize: '26px', display: 'none', zIndex: '31'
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
      width: size, height: size, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.4)',
      background: bg === 0xffffff ? 'rgba(255,255,255,0.15)' : hex + '66', color: '#fff', fontSize: '24px',
      touchAction: 'none', zIndex: '30'
    });
    // ГЛАВНОЕ: остановка всплытия, чтобы камера не ловила касание кнопки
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
      width: '54px', height: '54px', borderRadius: '50%', border: '2px solid rgba(255,255,255,0.4)',
      background: 'rgba(255,255,255,0.15)', color: '#fff', fontSize: '24px'
    });
    btn.addEventListener('touchstart', e => {
      e.stopPropagation();
      action();
      e.preventDefault();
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
