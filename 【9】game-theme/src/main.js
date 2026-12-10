import './styles.css';
import { connectCardConfig } from './card-config-dependency.js';
import { connectPolicyFilter } from './policy-dependency.js';
import { showNesEntry, listWorks, mountWork, platform, requestWorkAuthorization, VisitorAuthorizationRequired } from './runtime.js';
import { buildNavigation } from './navigation.js';
import './navigation.css';
import { createShareLauncher } from './share-dependency.js';

import { connectPositionWidget } from './position-dependency.js';

let unmountCurrent;

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function makeCover(work) {
  const art = element('div', 'arcade-art');
  function placeholder() {
    const fallback = element('span', 'arcade-placeholder', work.title.slice(0, 1));
    fallback.setAttribute('aria-hidden', 'true');
    art.prepend(fallback);
  }
  if (work.cover) {
    const img = element('img');
    img.alt = '';
    img.decoding = 'async';
    img.addEventListener('error', () => { img.remove(); placeholder(); }, { once: true });
    img.src = work.cover;
    art.append(img);
  } else {
    placeholder();
  }
  const play = element('span', 'arcade-play', '▶');
  play.setAttribute('aria-hidden', 'true');
  art.append(play);
  return art;
}

function makeCard(work, shareCard, config) {
  const link = element('a', 'arcade-card');
  link.href = '#work=' + encodeURIComponent(work.id);
  link.dataset.work = work.id;
  link.setAttribute('aria-label', work.title);
  const body = element('div', 'arcade-card-body');
  body.append(element('h2', '', work.title));
  if (work.intro && config?.intro !== false) body.append(element('p', '', work.intro));
  const fields = config?.cards.get(work.id);
  if (fields?.collection) body.append(element('span', 'arcade-card-collection', fields.collection));
  if (fields?.tags.length) {
    const tags = element('div','arcade-card-tags');
    tags.setAttribute('aria-label','展品标签');
    for (const name of fields.tags) tags.append(element('span','',name));
    body.append(tags);
  }
  if (fields?.policies.length) {
    const policies = element('div','arcade-card-policies');
    policies.append(element('span','','授权策略'), document.createTextNode(fields.policies.join('、')));
    body.append(policies);
  }
  if (config?.cover !== false) link.append(makeCover(work));
  link.append(body);
  const cell = element('div','arcade-card-cell');
  cell.append(link);
  if (config?.cover === false && shareCard) cell.classList.add('arcade-text-card-with-share');
  if (shareCard) {
    const button = element('button','arcade-card-share','分享');
    button.type = 'button';
    button.setAttribute('aria-label','分享《'+work.title+'》');
    button.onclick = () => shareCard(work);
    cell.append(button);
  }
  return cell;
}

function mount() {
  if (unmountCurrent) unmountCurrent();
  const root = document.getElementById('arcade-root');
  if (!root) return;
  const shell = element('div', 'arcade-shell');
  const header = element('header', 'arcade-header');

  const catalog = element('main', 'arcade-catalog');
  catalog.setAttribute('aria-label', '游戏列表');
  catalog.tabIndex = 0;
  const inner = element('div', 'arcade-inner');
  const heading = element('div', 'arcade-heading');
  const count = element('span', 'arcade-count');
  const shareNode = element('button', 'arcade-back arcade-share-node', '分享节点');
  const nesButton = element('button','arcade-back','红白机模拟器');
  nesButton.type = 'button';
  nesButton.hidden = true;
  nesButton.onclick = () => {
    window.location.hash = 'work=nes-local';
    routeTo('nes-local');
  };
  heading.append(element('h1', '', '游戏展厅'), count, nesButton, shareNode);
  const grid = element('div', 'arcade-grid');
  const catalogState = element('div', 'arcade-state');
  catalogState.setAttribute('role','status');
  const filterHost = element('div', 'arcade-policy-filter');
  filterHost.hidden = true;
  inner.append(heading, filterHost, catalogState, grid);
  catalog.append(inner);

  const detail = element('section', 'arcade-detail');
  detail.hidden = true;
  const toolbar = element('div', 'arcade-detailbar');
  const back = element('button', 'arcade-back', '← 返回展厅');
  back.type = 'button';
  const title = element('h2');
  const save = element('button','arcade-back','加入我的游戏');
  const shareGame = element('button', 'arcade-back', '分享游戏');
  toolbar.append(back, title, shareGame, save);
  const stage = element('div', 'arcade-stage');
  detail.append(toolbar, stage);
  shell.append(header, catalog, detail);
  root.replaceChildren(shell);

  let alive = true;
  let items;
  let currentId = '';
  let active;
  let disposeGame;
  let scrollPosition = 0;
  let focusedId = '';
  let catalogRequest = 0;
  const sdk = platform();
  let filterRank = null;
  const policyFilter = connectPolicyFilter(sdk, filterHost, rank => {
    filterRank = rank;
    if (alive && items && !currentId) renderList();
  });
  let cardSettings, cardWidget;
  function loadCardSettings() {
    cardWidget?.dispose();
    showMessage(catalogState, '正在加载展厅布局…');
    cardWidget = connectCardConfig(sdk, shell, next => {
      cardSettings = next;
      grid.style.setProperty('--arcade-pc-columns', String(next?.columns ?? 3));
      if (alive && !currentId) renderList();
    }, () => showMessage(catalogState, '展厅布局加载失败，请重试。', loadCardSettings));
    cardWidget.update(items);
  }
  const positionWidget = connectPositionWidget(sdk, shell);
  let visit = history.state?.arcadeVisit;
  let returning;
  function positionContext(route) {
    const params = new URLSearchParams(route.slice(1));
    return {route, user:sdk.getCurrentUser()?.username || '', page:params.get('q') ? 'search' : params.get('view') || 'home'};
  }
  function restorePosition(token) {
    if (!returning || returning.route !== location.hash) return;
    const entry = returning;
    const context = positionContext(location.hash);
    entry.result ??= positionWidget.request('restore', {...context, visit:entry.id});
    entry.result.then(reply => {
      if (!alive || currentId || token !== listing || returning !== entry || location.hash !== context.route) return;
      returning = undefined;
      if (positionContext(location.hash).user !== context.user) return;
      if (!reply) { catalog.scrollTop = scrollPosition; return; }
      if (reply.clearSearch && context.page === 'search') {
        catalog.scrollTop = 0;
        void replaceListRoute('');
        return;
      }
      const anchor = reply.anchor;
      if (!anchor) { catalog.scrollTop = 0; return; }
      const card = Array.from(grid.querySelectorAll('a.arcade-card')).find(item => item.dataset.work === anchor.work);
      if (!card) { catalog.scrollTop = anchor.scroll; return; }
      const offset = Math.min(Math.max(anchor.offset, 1-card.offsetHeight), catalog.clientHeight-1);
      catalog.scrollTop += card.getBoundingClientRect().top - catalog.getBoundingClientRect().top - offset;
      card.focus({preventScroll:true});
    });
  }
  showNesEntry(sdk).then(visible => {
    if (alive) nesButton.hidden = !visible;
  }).catch(error => console.warn('读取模拟器入口设置失败', error));
  const ownerShare = sdk.nodeInfo?.ownerUserName === 'freelog-test9' || location.hostname === '2321sdfsdf.devfreelog.com';
  shareNode.hidden = shareGame.hidden = true;
  const share = createShareLauncher(sdk, shell);
  let config = {card:false,node:false,buttons:false};
  const shareHome = () => {if(config.buttons && config.node) share.open({title: sdk.nodeInfo?.nodeTitle || '游戏展厅'});};
  const shareCard = work => {if(config.buttons && config.card) share.open({title:work.title,exhibitId:work.id});};
  shareNode.onclick = shareHome;
  shareGame.onclick = () => shareCard({title:title.textContent,id:currentId});
  let shelf=[],personalRequest=0,saving=false,shelfError=false,reading=false,listing=0;
  let lockRequest = 0;
  const nav=buildNavigation(header,sdk,(view,q)=>{
    const params=new URLSearchParams();
    if(view==='search' && q)params.set('q',q);
    if(view==='shelf'||view==='signed')params.set('view',view);
    window.location.hash=params.toString();route();
  },()=>{void loadShelf()},ownerShare ? shareHome : undefined);
  function updateShareConfig() {
    if (!ownerShare) return;
    nav.setShareVisible(false);
    share.settings().then(value => {
      if (!alive) return;
      config = value;
      shareNode.hidden = !(config.buttons && config.node);
      shareGame.hidden = currentId === 'nes-local' || !(config.buttons && config.card);
      nav.setShareVisible(!shareNode.hidden);
      if (items && !currentId) renderList();
    }).catch(error => console.warn('读取分享配置失败',error));
  }
  updateShareConfig();
  function unpack(response){
    const body=response?.data;
    if(!body || (body.errCode!=null&&body.errCode!==0) || (body.ret!=null&&body.ret!==0))throw Error('读取失败');
    return body.data;
  }
  function syncSave(){
    save.hidden=!currentId||!items?.some(w=>w.id===currentId);
    save.disabled=saving||reading;
    save.textContent=shelfError?'重新加载我的游戏':shelf.includes(currentId)?'移出我的游戏':'加入我的游戏';
  }
  async function fetchShelf(){
    const value=unpack(await sdk.getUserData('shelf'))??[];
    if(!Array.isArray(value))throw Error('我的游戏列表格式异常');
    return value;
  }
  async function loadShelf(){
    const token=++personalRequest;
    shelf=[];shelfError=false;reading=!!sdk.getCurrentUser()?.username;syncSave();
    try{if(reading){const ids=await fetchShelf();if(alive&&token===personalRequest)shelf=ids}}
    catch{if(token===personalRequest)shelfError=true}
    finally{if(alive&&token===personalRequest){reading=false;syncSave();if(items&&!currentId)renderList()}}
  }
  save.onclick=async()=>{
    const owner=sdk.getCurrentUser()?.username,id=currentId;
    if(!owner){nav.login();return}
    if(shelfError){await loadShelf();return}
    if(saving||reading||!id)return;
    saving=true;syncSave();
    try{
      const ids=await fetchShelf();if(sdk.getCurrentUser()?.username!==owner)return;
      const next=ids.includes(id)?ids.filter(x=>x!==id):[...ids,id];
      unpack(await sdk.setUserData('shelf',next));
      if(sdk.getCurrentUser()?.username===owner)shelf=next;
    }catch{if(sdk.getCurrentUser()?.username===owner)shelfError=true}
    finally{saving=false;if(alive){syncSave();if(!currentId)renderList()}}
  };
  async function refreshCardLocks() {
    if (!alive || currentId || document.hidden) return;
    const request = ++lockRequest;
    const user = sdk.getCurrentUser()?.username;
    const cards = Array.from(grid.querySelectorAll('a.arcade-card'));
    for (let start = 0; start < cards.length; start += 40) {
      const batch = cards.slice(start, start + 40);
      try {
        const ids = batch.map(card => card.dataset.work);
        const states = unpack(await sdk.getExhibitAuthStatus(ids.join(',')));
        if (!alive || currentId || request !== lockRequest || user !== sdk.getCurrentUser()?.username) return;
        const byId = new Map(states.map(row => [row.exhibitId, row]));
        for (const card of batch) {
          const state = byId.get(card.dataset.work);
          if (!state) continue;
          if (state.defaulterIdentityType === 4) card.setAttribute('aria-description', '未授权');
          else card.removeAttribute('aria-description');
        }
      } catch {
        // The list stays usable if the status service is temporarily unavailable.
      }
    }
  }
  async function renderList(){
    if(!items || currentId || cardSettings === undefined) return;
    const token=++listing,params=new URLSearchParams(window.location.hash.slice(1)),q=params.get('q')||'',view=params.get('view');
    nav.syncSearchLayout();
    nav.setSearch(q);
    heading.querySelector('h1').textContent=view==='shelf'?'我的游戏':view==='signed'?'签约记录':q?'搜索结果':'游戏展厅';
    let rows=items;
    try{
      if(view==='shelf'||view==='signed'){
        if(!sdk.getCurrentUser()?.username){grid.replaceChildren();count.textContent='';catalogState.hidden=false;showMessage(catalogState,'请先登录 Freelog。');return}
        if(view==='shelf'&&shelfError)throw Error();
        if(view==='signed') {const signed=unpack(await sdk.getSignStatistics({keywords:''}))||[];rows=items.filter(w=>signed.some(s=>s.subjectId===w.id))}
        else rows=items.filter(w=>shelf.includes(w.id));
      }else if(q)rows=items.filter(w=>(w.title+' '+w.intro).toLowerCase().includes(q.toLowerCase()));
      if(!alive||currentId||token!==listing)return;
      if (filterRank) rows = rows.filter(work => filterRank.has(work.id)).sort((a,b) => filterRank.get(a.id) - filterRank.get(b.id));
      grid.replaceChildren(...rows.map(work => makeCard(work,config.card && config.buttons ? shareCard : null, cardSettings)));count.textContent=rows.length+' 款游戏';catalogState.hidden=rows.length>0;
      restorePosition(token);
      void refreshCardLocks();
      if(!rows.length)showMessage(catalogState,filterRank?'当前列表没有符合筛选条件的游戏。':view==='shelf'?'你还没有添加游戏。进入游戏后可点击「加入我的游戏」。':view==='signed'?'暂无游戏签约记录。':q?'未找到匹配的游戏。':'当前节点还没有上架的网页游戏。');
    }catch{if(alive&&!currentId&&token===listing){grid.replaceChildren();count.textContent='';catalogState.hidden=false;showMessage(catalogState,'列表读取失败，请重试。',view==='shelf'?loadShelf:renderList)}}
  }

  function stopGame() {
    active?.abort();
    active = undefined;
    if (disposeGame) disposeGame();
    disposeGame = undefined;
    stage.replaceChildren();
  }

  function showMessage(target, text, retry) {
    target.replaceChildren(element('p', '', text));
    if (retry) {
      const button = element('button', 'arcade-action', '重试');
      button.type = 'button';
      button.addEventListener('click', retry, {once:true});
      target.append(button);
    }
  }

  function showLockedGame(note,id,owner,autoPrompt) {
    note.classList.add('arcade-locked');
    const lock=element('span','arcade-lock-icon');
    lock.setAttribute('aria-hidden','true');
    const message=element('p','','展品未开放授权，继续游戏请签约并获取授权。');
    const obtain=element('button','arcade-action','获得授权');
    obtain.type='button';
    note.replaceChildren(lock,message,obtain);
    async function openDrawer(){
      if(obtain.disabled||owner.signal.aborted)return;
      obtain.disabled=true;
      try{
        const completed=await requestWorkAuthorization(id,owner.signal);
        if(completed&&!owner.signal.aborted)await enter(id,false);
      }catch{
        if(!owner.signal.aborted)message.textContent='授权处理未完成，可点击「获得授权」重试。';
      }finally{if(!owner.signal.aborted)obtain.disabled=false}
    }
    obtain.addEventListener('click',openDrawer);
    if(autoPrompt)void openDrawer();
  }

  async function enter(id,autoPrompt=true) {
    stopGame();
    currentId = id;
    catalog.hidden = true;
    nav.syncSearchLayout();
    nav.setDetail(true);
    syncSave();
    detail.hidden = false;
    const work = id === 'nes-local' ? {id, title:'红白机模拟器'} : items?.find(w => w.id === id);
    shareGame.hidden = id === 'nes-local' || !(config.buttons && config.card);
    title.textContent = work?.title || '作品详情';
    const note = element('div', 'arcade-state', '正在打开作品…');
    note.setAttribute('role','status');
    stage.append(note);
    if (!work) {
      showMessage(note, '这件作品已下架，或不在当前展厅。');
      return;
    }
    const owner = new AbortController();
    active = owner;
    const host = element('div', 'arcade-player');
    host.style.cssText = 'width:100%;height:100%;min-height:0;overflow:hidden';
    stage.append(host);
    note.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:1';
    try {
      const cleanup = await mountWork(work, host, owner.signal);
      if (!alive || active !== owner) {
        if (typeof cleanup === 'function') cleanup();
        return;
      }
      disposeGame = typeof cleanup === 'function' ? cleanup : undefined;
      note.remove();
    } catch (error) {
      if (!alive || active !== owner || owner.signal.aborted) return;
      host.remove();
      note.style.cssText = '';
      if (error instanceof VisitorAuthorizationRequired) {
        showLockedGame(note,id,owner,autoPrompt);
        return;
      }
      showMessage(note, error instanceof Error ? error.message : '作品加载失败，请重试。', () => enter(id));
    }
  }

  function routeTo(requested) {
    if (!alive || !items) return;
    if (requested === currentId) return;
    if (requested) {
      if (!currentId) scrollPosition = catalog.scrollTop;
      visit = history.state?.arcadeVisit;
      enter(requested);
    } else {
      stopGame();
      currentId = '';
      detail.hidden = true;
      header.hidden = false;
      nav.setDetail(false);
      catalog.hidden = false;
      returning = visit && visit.route === location.hash ? {id:visit.id, route:visit.route} : undefined;
      catalog.scrollTop = visit ? 0 : scrollPosition;
      visit = undefined;
      const focusTarget = Array.from(grid.querySelectorAll('a.arcade-card')).find(el => el.dataset.work === focusedId);
      if (focusTarget) focusTarget.focus({preventScroll:true});
    }
  }
  function route() {
    share.dismiss();
    routeTo(new URLSearchParams(window.location.hash.slice(1)).get('work') || '');
    if(!currentId)renderList();
  }

  async function refresh() {
    const request = ++catalogRequest;
    catalogState.hidden = false;
    showMessage(catalogState, '正在加载游戏…');
    try {
      const result = await listWorks();
      if (!alive || request !== catalogRequest) return;
      items = result;
      policyFilter.update(items);
      loadCardSettings();
      route();
    } catch {
      if (!alive || request !== catalogRequest) return;
      showMessage(catalogState, '游戏列表加载失败，请重试。', refresh);
    }
  }
  grid.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const card = event.target.closest('a.arcade-card');
    if (!card) return;
    event.preventDefault();
    scrollPosition = catalog.scrollTop;
    focusedId = card.dataset.work;
    returning = undefined;
    const route = location.hash;
    const nextVisit = {id:crypto.randomUUID(), route};
    const anchor = {work:focusedId, scroll:scrollPosition, offset:card.getBoundingClientRect().top - catalog.getBoundingClientRect().top};
    void positionWidget.request('save', {...positionContext(route), visit:nextVisit.id, anchor, time:Date.now()});
    window.location.hash = 'work=' + encodeURIComponent(focusedId);
    visit = nextVisit;
    history.replaceState({...history.state, arcadeVisit:visit}, '');
    routeTo(focusedId);
  });
  // Keep the node URL in sync with the list that will be shown on reload.
  async function replaceListRoute(listHash) {
    const path = location.pathname + location.search + listHash;
    const router = window.microApp?.router;
    const name = window.__MICRO_APP_NAME__;
    if (name && router?.replace) {
      await router.replace({name, path});
    } else {
      history.replaceState(history.state, '', path);
    }
    if (alive) route();
  }
  back.addEventListener('click', () => replaceListRoute(visit?.route || ''));
  let lastEventRoute;
  function onRouteChange() {
    if (location.hash === lastEventRoute) return;
    lastEventRoute = location.hash;
    route();
  }
  window.addEventListener('hashchange', onRouteChange);
  window.addEventListener('popstate', onRouteChange);
  document.addEventListener('visibilitychange', refreshCardLocks);
  const lockTimer = window.setInterval(refreshCardLocks, 30000);
  unmountCurrent = () => {
    share.dismiss();
    alive = false;
    nav.dispose();
    cardWidget?.dispose();
    policyFilter.dispose();
    positionWidget.dispose();
    window.clearInterval(lockTimer);
    document.removeEventListener('visibilitychange', refreshCardLocks);
    window.removeEventListener('hashchange', onRouteChange);
    window.removeEventListener('popstate', onRouteChange);
    stopGame();
    root.replaceChildren();
    unmountCurrent = undefined;
  };
  refresh();
}

window.mount = mount;
window.unmount = () => unmountCurrent?.();
if (!window.__MICRO_APP_ENVIRONMENT__) mount();
