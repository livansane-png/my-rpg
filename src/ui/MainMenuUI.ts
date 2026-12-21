export class MainMenuUI {
  private overlay: HTMLDivElement;
  private onStart: () => void;
  private onSettings: () => void;

  constructor(onStart: () => void, onSettings: () => void) {
    this.onStart = onStart;
    this.onSettings = onSettings;

    this.overlay = document.createElement('div');
    Object.assign(this.overlay.style, {
      position: 'fixed', inset: '0',
      background: 'linear-gradient(180deg, rgba(10,15,30,0.92) 0%, rgba(20,30,60,0.96) 100%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      zIndex: '100', fontFamily: 'sans-serif', color: '#fff', gap: '14px', padding: '20px', boxSizing: 'border-box',
    });

    const title = document.createElement('h1');
    title.textContent = '3D RPG';
    Object.assign(title.style, {
      fontSize: '42px', margin: '0 0 6px',
      background: 'linear-gradient(90deg, #00ffcc, #3a7bd5)',
      WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
      letterSpacing: '2px',
    });
    this.overlay.appendChild(title);

    const subtitle = document.createElement('p');
    subtitle.textContent = 'Приключение в маленьком городке';
    Object.assign(subtitle.style, { margin: '0 0 24px', fontSize: '15px', color: '#99aabb', textAlign: 'center' });
    this.overlay.appendChild(subtitle);

    const btnStart = this.makeButton('▶ Играть', '#00b894', '#00ffcc');
    btnStart.onclick = () => { this.hide(); this.onStart(); };
    this.overlay.appendChild(btnStart);

    const btnSettings = this.makeButton('⚙ Настройки', '#2d6cdf', '#5a9bff');
    btnSettings.onclick = () => this.onSettings();
    this.overlay.appendChild(btnSettings);

    const credit = document.createElement('div');
    credit.textContent = 'created by livansane';
    Object.assign(credit.style, {
      position: 'absolute', bottom: '14px', fontSize: '11px', color: '#556677', letterSpacing: '1px',
    });
    this.overlay.appendChild(credit);

    document.body.appendChild(this.overlay);
  }

  private makeButton(text: string, bg: string, border: string): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.textContent = text;
    Object.assign(btn.style, {
      width: 'min(80vw, 300px)', padding: '14px 20px', fontSize: '18px', fontWeight: 'bold',
      color: '#fff', background: bg, border: `2px solid ${border}`, borderRadius: '12px',
      cursor: 'pointer', boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
    });
    return btn;
  }

  hide(): void { this.overlay.style.display = 'none'; }
  show(): void { this.overlay.style.display = 'flex'; }
}
