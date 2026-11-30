import { freelogApp, type WidgetController } from 'freelog-runtime'
import { getAccess } from './catalog'
import { PreviewError } from './preview'
import { localizeWidgetStyles } from './widget-styles'

let widgetSequence = 0

export async function mountWorkWidget(
  exhibitId: string,
  container: HTMLElement,
  signal: AbortSignal,
): Promise<() => Promise<void>> {
  signal.throwIfAborted()
  const slot = document.createElement('div')
  slot.className = 'work-widget-mount'
  // Keep micro-app's own selector/asset processing inside a separate style tree.
  const shadow = slot.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = `
    :host { display: block; }
    .viewport {
      all: initial; display: flow-root; min-height: 100vh; min-height: 100dvh;
      background: Canvas; color: CanvasText;
    }
    :where(micro-app) { display: flow-root; min-height: inherit; }
    :where(micro-app-head) { display: none; }
    :where(micro-app-body) { display: block; margin: 8px; }
  `
  const viewport = document.createElement('div')
  viewport.className = 'viewport'
  shadow.replaceChildren(style, viewport)
  let controller: WidgetController | undefined
  let unmounting: Promise<void> | undefined
  let stopWaiting: (reason: unknown) => void
  const aborted = new Promise<never>((_, reject) => { stopWaiting = reject })

  function dispose(): Promise<void> {
    signal.removeEventListener('abort', onAbort)
    if (!controller) {
      slot.remove()
      return Promise.resolve()
    }
    unmounting ??= controller.unmount({ destroy: true }).then(() => {}).finally(() => slot.remove())
    return unmounting
  }

  function onAbort() {
    stopWaiting(signal.reason)
    void dispose().catch(error => console.error('展品插件卸载失败', error))
  }

  async function mount() {
    console.log('111111', exhibitId)
    const access = await getAccess(exhibitId)
    signal.throwIfAborted()
    if (access === 'requires-auth') throw new PreviewError('authorization', '请先获取此展品的授权。')
    if (access !== 'available') throw new PreviewError('unavailable', '此展品当前不可访问。')

    container.appendChild(slot)
    controller = await freelogApp.mountExhibitWidget({
      exhibitId,
      container: viewport,
      seq: ++widgetSequence,
      renderWidgetOptions: { 'router-mode': 'pure', destroy: true },
    })
    // The SDK may deliver the controller after the visitor has already left.
    if (signal.aborted) {
      await dispose()
      signal.throwIfAborted()
    }
    if (!controller?.success) throw new PreviewError('entry', '运行时未能挂载此展品插件。')
    const app = viewport.querySelector<HTMLElement>('micro-app')
    if (app) localizeWidgetStyles(app, { fitToContainer: false })
    return dispose
  }

  signal.addEventListener('abort', onAbort, { once: true })
  try {
    return await Promise.race([mount(), aborted])
  } catch (error) {
    await dispose()
    if (signal.aborted || error instanceof PreviewError) throw error
    throw new PreviewError('entry', '展品插件加载失败，请检查授权状态和插件入口。')
  }
}
