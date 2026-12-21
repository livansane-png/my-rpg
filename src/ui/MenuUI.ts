import { Settings } from '../core/Settings';
import { bus } from '../core/EventBus';
import { audio } from '../audio/AudioManager';

export class MenuUI {
  private el: HTMLDivElement;
  constructor() {
    this.el = document.createElement('div');
    Object.assign(this.el.style, {
      position: 'fixed', top: '0', left: '0', width: '100vw', height: '100vh',
      background: 'rgba(0,0,0,0.75)', display: 'none', justifyContent: 'center',
      alignItems: 'center', zIndex: '60', fontFamily: 'sans-serif'
    });
    const panel = document.createElement('div');
    Object.assign(panel.style, {
      background: '#1e1e2f', padding: '22px', borderRadius: '16px',
      border: '2px solid #444', width: 'min(90vw, 440px)', color: '#fff',
      maxHeight: '90vh', overflowY: 'auto'
    });
    panel.innerHTML = `<h2 style="margin:0 0 16px;text-align:center">⚙️ Настройки</h2>`;

    // Громкость
    panel.appendChild(this.label('🔊 Громкость'));
    const vol = document.createElement('input');
    vol.type = 'range'; vol.min = '0'; vol.max = '100'; vol.value = String(Settings.data.volume * 100);
    Object.assign(vol.style, { width: '100%', marginBottom: '14px' });
    vol.oninput = () => { Settings.data.volume = Number(vol.value) / 100; Settings.save(); audio.ui(); };
    panel.appendChild(vol);

    // Качество
    panel.appendChild(this.label('🎨 Качество графики'));
    const q = document.createElement('select');
    Object.assign(q.style, { width: '100%', padding: '10px', borderRadius: '8px', marginBottom: '14px', fontSize: '15px' });
    q.innerHTML = `<option value="low">Низкое</option><option value="mid">Среднее</option><option value="high">Высокое</option>`;
    q.value = Settings.data.quality;
    q.onchange = () => { Settings.data.quality = q.value as any; Settings.save(); bus.emit('settings:quality', q.value); audio.ui(); };
    panel.appendChild(q);

    // FPS лимит
    panel.appendChild(this.label('🎞 Лимит FPS'));
    const fps = document.createElement('select');
    Object.assign(fps.style, { width: '100%', padding: '10px', borderRadius: '8px', marginBottom: '14px', fontSize: '15px' });
    fps.innerHTML = `<option value="30">30 FPS (экономия батареи)</option>
                     <option value="60">60 FPS (сбалансировано)</option>
                     <option value="120">120 FPS (максимум)</option>`;
    fps.value = String(Settings.data.fpsLimit);
    fps.onchange = () => {
      Settings.data.fpsLimit = Number(fps.value) as any;
      Settings.save();
      bus.emit('settings:fps', Settings.data.fpsLimit);
      audio.ui();
    };
    panel.appendChild(fps);

    // Тени
    const shWrap = document.createElement('label');
    Object.assign(shWrap.style, { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', fontSize: '15px' });
    const sh = document.createElement('input'); sh.type = 'checkbox'; sh.checked = Settings.data.shadows;
    sh.onchange = () => { Settings.data.shadows = sh.checked; Settings.save(); bus.emit('settings:shadows', sh.checked); audio.ui(); };
    shWrap.appendChild(sh); shWrap.appendChild(document.createTextNode('Тени'));
    panel.appendChild(shWrap);

    // Полный экран
    const fs = document.createElement('button');
    fs.textContent = '⛶ Полный экран';
    Object.assign(fs.style, { width: '100%', padding: '12px', borderRadius: '8px', background: '#2d6cdf', color: '#fff', border: 'none', fontSize: '16px', marginBottom: '10px' });
    fs.onclick = () => { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
    panel.appendChild(fs);

    // Закрыть
    const close = document.createElement('button');
    close.textContent = 'Закрыть';
    Object.assign(close.style, { width: '100%', padding: '12px', borderRadius: '8px', background: '#3a5fb3', color: '#fff', border: 'none', fontSize: '16px' });
    close.onclick = () => this.hide();
    panel.appendChild(close);

    this.el.appendChild(panel);
    document.body.appendChild(this.el);
  }
  private label(text: string): HTMLLabelElement {
    const l = document.createElement('label'); l.textContent = text;
    Object.assign(l.style, { display: 'block', marginBottom: '6px', fontSize: '15px' });
    return l;
  }
  show(): void { this.el.style.display = 'flex'; }
  hide(): void { this.el.style.display = 'none'; }
  toggle(): void { this.el.style.display === 'flex' ? this.hide() : this.show(); }
}
