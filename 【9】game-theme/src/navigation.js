import { mobileDrawer } from './mobile-drawer.js';
import './mobile-drawer.css';
export function buildNavigation(header, sdk, navigate, changed, shareHome) {
  header.className = 'gallery-nav';
  let searchRoute;
  function syncSearchLayout() {
    const hash = window.location.hash;
    if (hash === searchRoute) return;
    searchRoute = hash;
    const params = new URLSearchParams(hash.slice(1));
    const view = params.get('view') || '';
    const collapsible = !params.get('work') && !params.get('q') && ['', 'shelf', 'signed'].includes(view);
    header.classList.toggle('gn-collapsible-search', collapsible);
    header.classList.remove('gn-searching');
  }
  syncSearchLayout();
  header.innerHTML = `<nav class="gn-inner" aria-label="主导航">
    <button class="gn-brand" type="button"></button>
    <form class="gn-search" role="search"><button aria-label="提交搜索" class="gn-glass"></button><input type="search" aria-label="搜索游戏" autocomplete="off" maxlength="100"></form>
    <div class="gn-right"><div class="gn-visitor"><button class="gn-login">登录</button><button class="gn-register">注册</button></div>
    <div class="gn-member" hidden><button data-view="home">首页</button><button data-view="shelf">我的游戏</button><button class="gn-avatar" aria-label="账号菜单" aria-expanded="false"><img alt="" hidden><span></span></button></div></div>
    <div class="gn-tools"><button class="gn-glass" aria-label="搜索游戏"></button><button class="gn-share" aria-label="分享节点">↗</button><button class="gn-menu" aria-label="导航菜单" aria-expanded="false"><i></i></button></div>
    <div class="gn-pop" hidden></div></nav>`;
  const get = s => header.querySelector(s);
  const pop=get('.gn-pop'), input=get('input'), form=get('form');
  const info=sdk.nodeInfo;
  get('.gn-brand').textContent=info?.nodeTitle || info?.nodeName || '网页可运行主题';
  get('.gn-brand').title=get('.gn-brand').textContent;
  let user,open='',alive=true,closeTimer;
  const drawer = mobileDrawer(header, get('.gn-menu'), { setAvatar, go, login, logout: () => sdk.callLoginOut() });
  function close(){
    drawer.close();
    clearTimeout(closeTimer);
    open='';pop.hidden=true;pop.classList.remove('gn-profile-pop');pop.replaceChildren();header.classList.remove('gn-searching');
    get('.gn-menu').setAttribute('aria-expanded','false');get('.gn-avatar').setAttribute('aria-expanded','false');
  }
  function go(view){close();navigate(view)}
  function login(){close();sdk.callLogin(sync)}
  function register(){
    close();
    if(location.hostname.endsWith('.devfreelog.com')){
      window.open('https://user.devfreelog.com/logon','_blank','noopener');
    }else if(typeof sdk.callRegister==='function')sdk.callRegister();
    else sdk.callLogin(sync);
  }
  function button(text,fn){
    const item=document.createElement('button');item.textContent=text;item.onclick=fn;pop.append(item);
  }
  function setAvatar(img,initial){
    initial.textContent=Array.from(user?.username || '')[0] || '';
    if(user?.headImage && /^https?:\/\//i.test(user.headImage)){
      img.onerror=()=>{img.hidden=true};
      if(img.getAttribute('src')!==user.headImage){img.hidden=false;img.src=user.headImage}
    }else{img.hidden=true;img.removeAttribute('src')}
  }
  function showProfile(){
    close();open='profile';pop.classList.add('gn-profile-pop');pop.hidden=false;
    get('.gn-avatar').setAttribute('aria-expanded','true');
    if(user){
      const row=document.createElement('div');row.className='gn-profile-row';
      const portrait=document.createElement('span');portrait.className='gn-portrait';
      const initial=document.createElement('span'),img=document.createElement('img');
      img.alt='';setAvatar(img,initial);portrait.append(initial,img);
      const who=document.createElement('strong');who.textContent=user.username;
      row.append(portrait,who);pop.append(row);
    }
    if(user){
      button('已签约游戏',()=>go('signed'));
      button('登出',()=>{close();sdk.callLoginOut()});
    }else{button('登录',login);button('注册',register)}
  }
  function sync(){
    if(!alive)return;
    const previous=user?.username;user=sdk.getCurrentUser();
    get('.gn-visitor').hidden=!!user?.username;get('.gn-member').hidden=!user?.username;
    setAvatar(get('.gn-avatar img'),get('.gn-avatar span'));
    if(previous!==user?.username){close();changed()}
  }
  get('.gn-brand').onclick=()=>go('home');
  get('.gn-login').onclick=login;get('.gn-register').onclick=register;
  header.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>go(b.dataset.view));
  const avatar=get('.gn-avatar');
  avatar.onpointerenter=e=>{
    if(e.pointerType!=='mouse')return;
    clearTimeout(closeTimer);
    if(open!=='profile')showProfile();
  };
  function leave(e){
    if(e.pointerType==='mouse'&&open==='profile')closeTimer=setTimeout(close,140);
  }
  avatar.onpointerleave=leave;pop.onpointerleave=leave;
  pop.onpointerenter=()=>clearTimeout(closeTimer);
  avatar.onclick=e=>{
    if(open!=='profile')showProfile();
    else if(e.detail===0||e.pointerType==='touch')close();
  };
  get('.gn-menu').onclick=()=>{close();drawer.show(user)};
  get('.gn-tools .gn-glass').onclick=()=>{
    const collapse = header.classList.contains('gn-collapsible-search') && header.classList.contains('gn-searching');
    close();
    if (collapse) return;
    header.classList.add('gn-searching');
    input.focus();
  };
  form.onsubmit=e=>{e.preventDefault();const q=input.value.trim();close();navigate('search',q)};
  get('.gn-share').onclick=()=>{
    if(open==='share'){close();return}
    close();
    if(shareHome){shareHome();return}
    open='share';pop.hidden=false;
    const link=document.createElement('input');link.readOnly=true;link.value=location.origin+'/';link.setAttribute('aria-label','节点链接');pop.append(link);
    button('复制节点链接',async()=>{try{await navigator.clipboard.writeText(link.value);close()}catch{link.focus();link.select()}});
  };
  function outside(e){if(!header.contains(e.target))close()}
  function escape(e){if(e.key==='Escape')close()}
  document.addEventListener('click',outside);document.addEventListener('keydown',escape);
  window.addEventListener('focus',sync);document.addEventListener('visibilitychange',sync);
  sdk.onUserChange(sync);sync();
  return {login, setShareVisible:visible=>{get('.gn-share').hidden=!visible}, setDetail:active=>header.classList.toggle('gn-in-game',active), syncSearchLayout, setSearch:q=>{
    if (!header.classList.contains('gn-collapsible-search') || !header.classList.contains('gn-searching')) input.value=q||'';
  },dispose:()=>{
    alive=false;drawer.dispose();clearTimeout(closeTimer);window.removeEventListener('focus',sync);document.removeEventListener('visibilitychange',sync);
    document.removeEventListener('click',outside);document.removeEventListener('keydown',escape);
  }};
}
