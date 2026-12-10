import { openGameShare } from './share.js';

function mount() {
  const root = document.getElementById('game-share-widget');
  if (!root) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '分享给好友';
  button.onclick = () => {
    const data = window.microApp?.getData?.() || {};
    openGameShare(root, {
      title: data.exhibit?.exhibitTitle || data.title || '游戏展厅',
      exhibitId: data.exhibit?.exhibitId || data.exhibitId,
    });
  };
  root.replaceChildren(button);
}
window.mount = mount;
window.unmount = () => document.getElementById('game-share-widget')?.replaceChildren();
if (!window.__MICRO_APP_ENVIRONMENT__) mount();
