import { Voice } from './voice.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

/** Bottom bar shared by every demo: mic, scripted demo, live caption. */
export async function mountHud({ demo, demoOptions, placeholder = '点亮麦克风，开口说话' }) {
  const forced = new URLSearchParams(location.search).has('sim');
  const live = !forced && (await fetch('/api/config').then((r) => r.json()).then((c) => c.live, () => false));
  const voice = new Voice({ live });

  const bar = el('div', 'hud');
  const home = el('a', 'hud-home', '←');
  home.href = '/';
  home.setAttribute('aria-label', '返回首页');
  const mic = el('button', 'hud-mic');
  mic.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  mic.setAttribute('aria-label', '麦克风');
  const caption = el('div', 'hud-caption');
  caption.setAttribute('aria-live', 'polite');
  const words = el('span', 'hud-hint', placeholder);
  caption.append(words);
  const play = el('button', 'hud-demo', '自动演示');
  bar.append(home, mic, caption, play);

  if (!live) {
    const form = el('form', 'hud-sim');
    const input = el('input');
    input.placeholder = '模拟模式：输入一句话并回车';
    input.setAttribute('aria-label', '模拟语音输入');
    form.append(input);
    form.onsubmit = (e) => {
      e.preventDefault();
      if (input.value.trim()) voice.simulate(input.value.trim());
      input.value = '';
    };
    caption.replaceWith(form);
    form.prepend(caption);
    mic.disabled = true;
    mic.title = '配置 Azure 后可用';
  }
  document.body.append(bar);

  const show = (text, cls) => {
    words.textContent = text;
    words.className = cls;
  };
  mic.onclick = () => (voice.state === 'idle' ? voice.startMic() : voice.stop());
  play.onclick = () => (voice.state === 'demo' ? voice.stop() : voice.perform(demo, demoOptions));
  voice.on('partial', ({ text }) => show(text, 'hud-partial'));
  voice.on('final', ({ text }) => text && show(text, 'hud-final'));
  voice.on('fault', ({ message }) => show(message, 'hud-fault'));
  voice.on('level', ({ value }) => bar.style.setProperty('--level', value.toFixed(3)));
  voice.on('state', ({ value }) => {
    bar.dataset.state = value;
    play.textContent = value === 'demo' ? '停止演示' : '自动演示';
    if (value === 'connecting') show('正在连接…', 'hud-hint');
    if (value === 'listening') show('我在听…', 'hud-hint');
  });
  window.__voice = voice;
  return voice;
}
