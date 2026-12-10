import { initFreelogApp } from 'freelog-runtime';

const PAGE_SIZE = 48;
let mountSequence = 0;

export function platform() {
  const { freelogApp } = initFreelogApp();
  if (!freelogApp || typeof freelogApp.getExhibitListByPage !== 'function') {
    throw new Error('请从 Freelog 节点或节点的主题预览入口打开游戏馆。');
  }
  return freelogApp;
}

function payload(response, message) {
  const body = response?.data;
  if (!body || (body.errCode != null && body.errCode !== 0) || body.data == null) {
    throw new Error(message);
  }
  return body.data;
}

function isPlayable(row) {
  const article = row?.articleInfo;
  if (!row?.exhibitId || row.onlineStatus !== 1 || !article || article.status === 2) return false;
  if (article.resourceTypeCode) return ['RT033','RT007001'].includes(article.resourceTypeCode);
  const type = article.resourceType;
  return ['网页作品','红白机'].includes(Array.isArray(type) ? type.at(-1) : type);
}

/** Fetch all on-shelf games. The host scopes its SDK to the current node. */
export async function listWorks() {
  const sdk = platform();
  const works = new Map();
  let skip = 0;
  let total;
  do {
    const response = await sdk.getExhibitListByPage({
      skip, limit: PAGE_SIZE, onlineStatus: 1, isLoadPolicyInfo: 1,
      sort: 'createDate:-1',
    });
    const page = payload(response, '无法读取节点作品列表，请稍后重试。');
    if (!Array.isArray(page.dataList) || !Number.isSafeInteger(page.totalItem) || page.totalItem < 0) {
      throw new Error('平台返回的作品列表不完整。');
    }
    total = page.totalItem;
    for (const item of page.dataList.filter(isPlayable)) {
      const article = item.articleInfo;
      works.set(item.exhibitId, {
        id: item.exhibitId,
        policies: item.policies,
        tags: item.tags,
        isCollection: [4,5].includes(Number(item.exhibitSubjectType)) || [2,3].includes(Number(article.articleType)),
        createDate: item.createDate,
        updateDate: item.updateDate,
        title: item.exhibitTitle || item.exhibitName,
        intro: item.exhibitIntro || article.intro || '',
        cover: item.coverImages?.[0] || article.coverImages?.[0] || '',
        author: article.articleOwnerName || '',
      });
    }
    if (!page.dataList.length) break;
    skip += page.dataList.length;
  } while (skip < total);
  return Array.from(works.values());
}

async function nesDependency(sdk) {
  const deps = await (sdk.getSelfDepForTheme?.() ?? sdk.getSelfDependencyTree());
  return deps.find(row => row.articleId === '6b18ba25822269002fb32ea1');
}

export async function showNesEntry(sdk) {
  const dep = await nesDependency(sdk);
  if (!dep?.nid) return false;
  const result = await sdk.getExhibitDepInfo(sdk.getTopExhibitId(), {articleNids:dep.nid});
  const row = payload(result,'无法读取模拟器入口设置。').find(item => item.nid === dep.nid);
  return !!row && row.articleProperty?.options_galleryEntry !== '关闭';
}

export class VisitorAuthorizationRequired extends Error {}

export async function requestWorkAuthorization(id, signal) {
  signal.throwIfAborted();
  const sdk = platform();
  const close = () => sdk.closeAuth?.();
  signal.addEventListener('abort', close, { once: true });
  try {
    const choice = await sdk.addAuth(id, { immediate: true });
    signal.throwIfAborted();
    if (choice?.status === sdk.resultType.USER_CANCEL) return false;
    if (choice?.status !== sdk.resultType.SUCCESS) throw new Error('授权处理未完成，请重试。');
    return true;
  } finally {
    signal.removeEventListener('abort', close);
  }
}

/** Mount through the authorized Freelog widget lifecycle, never through a raw file URL. */
export async function mountWork(work, element, signal) {
  const sdk = platform();
  const id = work.id;
  signal?.throwIfAborted();
  const local = id === 'nes-local';
  let nativeNes = local;
  if (!local) {
    const current = payload(await sdk.getExhibitById(id), '无法读取游戏详情。');
    if (current.exhibitId !== id || !isPlayable(current)) throw new Error('这个游戏已下架或无法访问。');
    signal?.throwIfAborted();
    const rows = payload(await sdk.getExhibitAuthStatus(id), '无法确认游戏的授权状态。');
    signal?.throwIfAborted();
    const auth = rows.find(row => row.exhibitId === id);
    if (!auth) throw new Error('无法确认这个游戏的授权状态，请重试。');
    if (auth.defaulterIdentityType === 4) throw new VisitorAuthorizationRequired();
    if (auth.defaulterIdentityType !== 0 || auth.isAuth === false) throw new Error('此游戏当前不可用，请联系节点运营者。');

    nativeNes = current.articleInfo.resourceTypeCode === 'RT007001' || current.articleInfo.resourceType?.includes('红白机');
  }
  const surface = document.createElement('div');
  surface.className = 'arc-player-surface';
  if (nativeNes) surface.classList.add('arc-player-surface--nes');
  surface.style.cssText = 'display:block;width:100%;height:100%;min-height:0;overflow:auto;isolation:isolate';
  element.appendChild(surface);
  let controller;
  let cleanup;
  function dispose() {
    signal?.removeEventListener('abort', abort);
    if (typeof controller?.unmount !== 'function') {
      surface.remove();
      return Promise.resolve();
    }
    // An SDK mount may finish after the user has returned to the gallery.
    cleanup ??= controller.unmount({ destroy: true }).finally(() => surface.remove());
    return cleanup;
  }
  function abort() {
    dispose().catch(error => console.error('无法卸载游戏', error));
  }
  signal?.addEventListener('abort', abort, { once: true });
  try {
    if (nativeNes) {
      const plugin = await nesDependency(sdk);
      if (!plugin?.nid || !plugin.parentNid) throw Error('红白机模拟器依赖尚未就绪。');
      const data = {};
      if (!local) {
        const result = await sdk.getExhibitFileStream(id,{config:{responseType:'arraybuffer'}});
        const binary = result?.data ?? result;
        const buffer = typeof binary?.arrayBuffer === 'function' ? await binary.arrayBuffer() : binary;
        const bytes = new Uint8Array(buffer);
        if (bytes[0] !== 78 || bytes[1] !== 69 || bytes[2] !== 83 || bytes[3] !== 26)
          throw Error('展品未返回有效的 NES 卡带。');
        const chunks = [];
        for (let i=0; i<bytes.length; i+=16384) chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));
        data.romBase64 = btoa(chunks.join(''));
        data.name = work.title;
      }
      signal?.throwIfAborted();
      controller = await sdk.mountArticleWidget({
        articleId:plugin.articleId, parentNid:plugin.parentNid, nid:plugin.nid, topExhibitId:sdk.getTopExhibitId(),
        seq:++mountSequence, container:surface,
        renderWidgetOptions:{'router-mode':'pure',iframe:true,destroy:true,data},
      });
    } else controller = await sdk.mountExhibitWidget({
      exhibitId: id, seq: ++mountSequence, container: surface,
      renderWidgetOptions: { 'router-mode': 'pure', iframe: true, destroy: true },
    });
    signal?.throwIfAborted();
    if (!controller?.success) throw new Error('游戏加载失败，请返回游戏馆后重试。');
    return dispose;
  } catch (error) {
    await dispose();
    throw error;
  }
}
