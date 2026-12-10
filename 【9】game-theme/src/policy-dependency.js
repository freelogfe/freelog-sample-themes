export function connectPolicyFilter(sdk, host, onSelect) {
  let disposed = false, mounting, controller, settings, exhibits = [];
  let previous = '';
  function receive(event) {
    const raw = event?.detail?.data ?? event?.data ?? event;
    const result = raw?.policyFilterResult;
    if (disposed || !result || !['all', 'free', 'paid'].includes(result.mode)) return;
    host.hidden = !result.visible;
    if (Number.isFinite(result.height) && result.height > 0) host.style.height = Math.ceil(result.height) + 'px';
    const active = result.height !== undefined || result.mode !== 'all';
    const ids = result.visible && active && Array.isArray(result.ids) ? result.ids : null;
    const signature = JSON.stringify([result.mode, ids]);
    if (signature === previous) return;
    previous = signature;
    onSelect(ids ? new Map(ids.map((id,index) => [id,index])) : null);
  }
  const input = () => ({policyFilterInput:{settings, exhibits, }});
  async function mount() {
    const deps = await (sdk.getSelfDepForTheme?.() ?? sdk.getSelfDependencyTree());
    const dep = deps.find(row => row.parentNid && (row.articleId === '6b191b95822269002fb3dec5' || row.articleName === 'freelog-test9/付费与免费筛选'));
    if (!dep || disposed) return;
    const topExhibitId = sdk.getTopExhibitId();
    const response = await sdk.getExhibitDepInfo(topExhibitId, {articleNids:dep.nid});
    settings = response?.data?.data?.find(row => row.nid === dep.nid)?.articleProperty;
    if (!settings || disposed) return;
    controller = await sdk.mountArticleWidget({
      articleId:dep.articleId, nid:dep.nid, parentNid:dep.parentNid, topExhibitId, seq:1, container:host,
      renderWidgetOptions:{iframe:true, destroy:true, 'router-mode':'pure', data:input(), onDataChange:receive}
    });
    if (disposed) { await controller?.unmount?.({destroy:true}); return; }
    if (!controller?.success) return;
    controller.addDataListener?.(receive);
    controller.setData(input());
  }
  return {
    update(items) {
      exhibits = items.map(({id,policies,tags,createDate,updateDate}) => ({id,policies,tags,createDate,updateDate}));
      if (controller?.success) controller.setData(input());
      else mounting ??= mount().catch(error => console.warn('价格筛选加载失败', error));
    },
    dispose() {
      disposed = true;
      controller?.removeDataListener?.(receive);
      controller?.unmount?.({destroy:true})?.catch(console.warn);
    }
  };
}