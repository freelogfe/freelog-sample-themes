import qrCode from './qrcode.mjs';
import './share.css';

export function openGameShare(host, { title, exhibitId }) {
  host.querySelector('dialog.gs-panel')?.close();
  const url = new URL('/', location.origin);
  if (exhibitId) url.searchParams.set('theme', '/#work%M2' + exhibitId);
  const dialog = document.createElement('dialog');
  dialog.className = 'gs-panel';
  dialog.setAttribute('aria-label', '分享');
  dialog.innerHTML = `<header><h2></h2><button type="button" class="gs-close" aria-label="关闭分享">×</button></header>
    <section class="gs-link"><strong></strong><input readonly>
      <footer><button type="button" class="gs-wechat">微信扫码</button><button type="button" class="gs-copy">复制链接</button></footer>
      <span role="status"></span></section>
    <section class="gs-code" hidden><canvas aria-label="分享二维码" role="img"></canvas>
      <p>使用微信扫一扫，打开后可转发给好友</p><button type="button">返回分享链接</button></section>`;
  const get = selector => dialog.querySelector(selector);
  const link = get('input');
  link.value = url.href;
  link.setAttribute('aria-label', exhibitId ? '游戏链接' : '节点链接');
  get('strong').textContent = title;
  function showQR(show) {
    get('h2').textContent = show ? '分享到微信' : exhibitId ? '分享游戏' : '分享节点';
    get('.gs-link').hidden = show;
    get('.gs-code').hidden = !show;
    if (show) {
      const code = qrCode(0, 'M');
      code.addData(url.href);
      code.make();
      const n = code.getModuleCount(), cell = 8;
      const canvas = get('canvas');
      canvas.width = canvas.height = (n + 8) * cell;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#111';
      for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
        if (code.isDark(y,x)) ctx.fillRect((x+4)*cell,(y+4)*cell,cell,cell);
      }
      get('.gs-code button').focus();
    }
  }
  get('.gs-copy').onclick = async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(url.href);
      copied = true;
    } catch {
      link.focus();
      link.select();
      try { copied = document.execCommand('copy'); } catch {}
    }
    get('[role=status]').textContent = copied ? '链接已复制' : '请长按或按 Ctrl/Cmd+C 复制选中的链接';
  };
  get('.gs-wechat').onclick = () => showQR(true);
  get('.gs-code button').onclick = () => { showQR(false); get('.gs-wechat').focus(); };
  get('.gs-close').onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  };
  host.append(dialog);
  showQR(false);
  dialog.showModal();
}
