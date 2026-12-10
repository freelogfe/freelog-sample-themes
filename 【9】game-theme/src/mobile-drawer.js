const paths = {
  home: 'M2 11 12 2l10 9 M5 10v11h5v-7h4v7h5V10',
  shelf: 'M7 7h10c2 0 3 2 4 5l1 5c.5 3-2 4-4 2l-3-3H9l-3 3c-2 2-4.5 1-4-2l1-5c1-3 2-5 4-5z M6 11v4m-2-2h4m7-2h1m2 3h1',
  signed: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z M12 6v7h5',
  logout: 'M14 4H4v16h10 M10 12h12m-4-4 4 4-4 4',
};

export function mobileDrawer(header, trigger, { setAvatar, go, login, logout }) {
  const drawer = document.createElement('dialog');
  drawer.className = 'gn-drawer';
  drawer.setAttribute('aria-label', '游戏导航');
  const icon = key => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
  drawer.innerHTML = `<div class="gn-drawer-head">
    <button class="gn-drawer-close" aria-label="关闭导航" autofocus>×</button>
    <div class="gn-portrait"><span></span><img alt="" hidden></div><strong></strong>
    </div><nav class="gn-drawer-links" aria-label="游戏页面">
    <button data-page="home">${icon('home')}首页</button>
    <button data-page="shelf">${icon('shelf')}我的游戏</button>
    <button data-page="signed">${icon('signed')}签约记录</button></nav>
    <footer><button class="gn-drawer-login">立即登录</button><button class="gn-drawer-logout">${icon('logout')}退出登录</button></footer>`;
  header.append(drawer);
  const get = selector => drawer.querySelector(selector);
  let member = false;
  function close() {
    if (drawer.open) drawer.close();
    trigger.setAttribute('aria-expanded','false');
  }
  function show(user) {
    member = !!user?.username;
    get('strong').textContent = member ? user.username : '未登录';
    get('.gn-drawer-login').hidden = member;
    get('.gn-drawer-logout').hidden = !member;
    const initial = get('.gn-portrait span');
    setAvatar(get('img'), initial);
    get('.gn-portrait').classList.toggle('gn-guest-portrait', !member);
    drawer.showModal();
    trigger.setAttribute('aria-expanded','true');
  }
  get('.gn-drawer-close').onclick = close;
  drawer.addEventListener('click', event => {
    if (event.target === drawer && event.clientX >= drawer.getBoundingClientRect().right) close();
  });
  drawer.addEventListener('close', () => trigger.setAttribute('aria-expanded',String(drawer.open)));
  get('.gn-drawer-links').onclick = event => {
    const page = event.target.closest('button')?.dataset.page;
    if (!page) return;
    close();
    go(page);
    if (!member && page !== 'home') login();
  };
  get('.gn-drawer-login').onclick = () => { close(); login(); };
  get('.gn-drawer-logout').onclick = () => { close(); logout(); };
  const viewport = window.matchMedia('(max-width:760px), (hover:none) and (pointer:coarse)');
  const onResize = () => { if (!viewport.matches) close(); };
  viewport.addEventListener('change', onResize);
  return { show, close, dispose() { viewport.removeEventListener('change', onResize); close(); drawer.remove(); } };
}
