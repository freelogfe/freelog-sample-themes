// The independent widget owns the record and the operator's retention policy.
export function connectPositionWidget(sdk, shell) {
  const host = document.createElement('div');
  host.hidden = true;
  shell.append(host);
  let disposed = false, controller, sequence = 0, pending;
  function receive(event) {
    const reply = event?.detail?.data ?? event?.data ?? event;
    if (pending && reply?.positionReply === pending.id) pending.finish(reply);
  }
  async function mount() {
    const deps = await (sdk.getSelfDepForTheme?.() ?? sdk.getSelfDependencyTree());
    const dep = deps.find(row => row.parentNid && (row.articleId === '6b190e20822269002fb3ba9d' || row.articleName === 'freelog-test9/记住位置'));
    if (!dep || disposed) return;
    const exhibitId = sdk.getTopExhibitId();
    const response = await sdk.getExhibitDepInfo(exhibitId, {articleNids:dep.nid});
    const settings = response?.data?.data?.find(row => row.nid === dep.nid)?.articleProperty;
    if (!settings || disposed) return;
    controller = await sdk.mountArticleWidget({
      articleId:dep.articleId, nid:dep.nid, parentNid:dep.parentNid, topExhibitId:exhibitId,
      seq:1, container:host, renderWidgetOptions:{
        iframe:true, destroy:true, 'router-mode':'pure', data:{exhibitId, settings},
        onDataChange:receive,
      },
    });
    if (controller?.success && !disposed) controller.addDataListener?.(receive);
    if (disposed) await controller?.unmount?.({destroy:true});
  }
  const ready = mount().catch(error => console.warn('记住位置加载失败', error));
  let queue = ready;
  function request(action, data) {
    const task = queue.then(() => {
      if (disposed || !controller?.success) return undefined;
      return new Promise(resolve => {
        const id = ++sequence;
        const finish = value => {clearTimeout(timer); pending = undefined; resolve(value);};
        const timer = setTimeout(() => finish(undefined), 1200);
        pending = {id, finish};
        try { controller.setData({positionCommand:{...data, action, request:id}}); }
        catch { finish(undefined); }
      });
    });
    queue = task;
    return task;
  }
  return {request, dispose() {
    disposed = true;
    pending?.finish(undefined);
    controller?.removeDataListener?.(receive);
    controller?.unmount?.({destroy:true}).catch(console.warn);
    host.remove();
  }};
}
