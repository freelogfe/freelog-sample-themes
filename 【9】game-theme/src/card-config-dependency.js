export function connectCardConfig(sdk, shell, changed, onLoadError) {
  const host = document.createElement('div');
  host.hidden = true;
  shell.append(host);
  let disposed = false, mounting, controller, settings, exhibits = [], signature = '';
  let loadingTimer;
  function reportFailure(error) {
    clearTimeout(loadingTimer);
    if (disposed || signature) return;
    console.warn('卡片配置加载失败', error);
    onLoadError();
  }
  function receive(event) {
    const data = event?.detail?.data ?? event?.data ?? event;
    const result = data?.cardConfigResult;
    if (disposed || !result || !Array.isArray(result.cards)) return;
    const next = JSON.stringify(result);
    if (next === signature) return;
    clearTimeout(loadingTimer);
    signature = next;
    changed({cover:result.cover, intro:result.intro, columns:result.columns, cards:new Map(result.cards.map(card => [card.id, card]))});
  }
  const input = () => ({cardConfigInput:{settings, exhibits}});
  async function mount() {
    const deps = await (sdk.getSelfDepForTheme?.() ?? sdk.getSelfDependencyTree());
    const dep = deps.find(row => row.parentNid && (row.articleId === '6b192144822269002fb3e501' || row.articleName === 'freelog-test9/卡片配置'));
    if (disposed) return;
    if (!dep) {
      clearTimeout(loadingTimer);
      changed(null);
      return;
    }
    const topExhibitId = sdk.getTopExhibitId();
    const response = await sdk.getExhibitDepInfo(topExhibitId,{articleNids:dep.nid});
    settings = response?.data?.data?.find(row => row.nid === dep.nid)?.articleProperty;
    if (disposed) return;
    if (!settings) throw new Error('未能读取卡片配置');
    controller = await sdk.mountArticleWidget({articleId:dep.articleId, nid:dep.nid, parentNid:dep.parentNid,
      topExhibitId, seq:1, container:host, renderWidgetOptions:{iframe:true, destroy:true,
        'router-mode':'pure', data:input(), onDataChange:receive}});
    if (disposed) { await controller?.unmount?.({destroy:true}); return; }
    if (!controller?.success) throw new Error('卡片配置插件未能启动');
    controller.addDataListener?.(receive,true);
    controller.setData(input());
  }
  return {
    update(works) {
      exhibits = works.map(({id, tags, policies, isCollection}) => ({
        id, tags, isCollection, policies:(policies || []).map(({status,policyName}) => ({status,policyName}))
      }));
      if (controller?.success) controller.setData(input());
      else if (!mounting) {
        loadingTimer = setTimeout(() => reportFailure(new Error('等待卡片配置超时')), 15000);
        mounting = mount().catch(reportFailure);
      }
    },
    dispose() {
      disposed = true;
      clearTimeout(loadingTimer);
      controller?.removeDataListener?.(receive);
      controller?.unmount?.({destroy:true})?.catch(console.warn);
      host.remove();
    }
  };
}
