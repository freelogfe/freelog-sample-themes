const pluginId = '6b17b49e841360002fe5648b';
let sequence = 0;

export function createShareLauncher(sdk, shell) {
  let active;
  async function dependency() {
    const deps = typeof sdk.getSelfDepForTheme === 'function'
      ? await sdk.getSelfDepForTheme() : await sdk.getSelfDependencyTree();
    const dep = deps.find(row => row.articleId === pluginId);
    if (!dep?.nid || !dep.parentNid) throw Error('分享插件依赖未就绪');
    return dep;
  }

  async function settings() {
    const dep = await dependency();
    const response = await sdk.getExhibitDepInfo(sdk.getTopExhibitId(), {articleNids:dep.nid});
    const row = response?.data?.data?.find(item => item.nid === dep.nid);
    if (!row?.articleProperty) throw Error('无法读取分享插件配置');
    const props = row.articleProperty;
    return {
      card: props.options_cardShare === '开启', node: props.options_nodeShare === '开启',
      buttons: props.options_showShare === '显示',
    };
  }

  function dismiss() {
    const previous = active;
    active = undefined;
    if (!previous) return;
    previous.host.remove();
    previous.controller?.unmount({destroy:true}).catch(console.error);
  }

  async function open(data) {
    dismiss();
    const host = document.createElement('div');
    shell.append(host);
    const session = {host};
    active = session;
    try {
      const dep = await dependency();
      if (active !== session) return;
      const controller = await sdk.mountArticleWidget({
        articleId:dep.articleId, parentNid:dep.parentNid, nid:dep.nid,
        topExhibitId:sdk.getTopExhibitId(), container:host, seq:++sequence,
        renderWidgetOptions:{
          'router-mode':'pure', iframe:true, destroy:true, data:{...data, openOnMount:true},
          onDataChange:event => { if (active === session && event?.closed) dismiss(); },
        },
      });
      if (active !== session) { await controller?.unmount?.({destroy:true}); return; }
      if (!controller?.success) throw Error('分享插件加载失败');
      session.controller = controller;
    } catch (error) {
      if (active !== session) return;
      console.error('分享插件加载失败', error);
      host.className = 'arcade-share-error';
      host.setAttribute('role','status');
      host.textContent = '分享插件暂时无法加载，请重试。';
      const close = document.createElement('button');
      close.textContent = '关闭';
      close.onclick = dismiss;
      host.append(close);
    }
  }
  return {open, dismiss, settings};
}
