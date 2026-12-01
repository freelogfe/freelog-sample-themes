import { freelogApp } from 'freelog-runtime'
import { getAccess } from './catalog'

type PreviewFailure = 'authorization' | 'unavailable' | 'entry' | 'network'

export class PreviewError extends Error {
  constructor(readonly code: PreviewFailure, message: string) {
    super(message)
    this.name = 'PreviewError'
  }
}

// The SDK's package endpoint preserves this directory as the base for relative assets.
function entryURL(value: unknown): URL {
  if (typeof value !== 'string') {
    throw new PreviewError('entry', '文件服务未返回有效的入口地址。')
  }
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new PreviewError('entry', '文件服务返回的入口地址无效。')
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new PreviewError('entry', '入口地址需要可直接访问的文件路径。入口查询参数无法传递给相对引用的资源。')
  }
  return url
}

function isPackageEntry(url: URL): boolean {
  return url.protocol === 'https:' && /^\/exhibits\/[\w-]+\/packages\/index\.html$/.test(url.pathname)
}

export function gradioServiceUrl(value: string): string {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new PreviewError('entry', 'gradioAppUrl 需要填写完整的 HTTPS 应用地址。')
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  if (url.protocol !== 'https:' || url.username || url.password || url.origin === window.location.origin ||
      host === 'localhost' || host.endsWith('.localhost') || /^127\./.test(host) || host === '[::1]' || host === '0.0.0.0') {
    throw new PreviewError('entry', '请使用部署服务的独立 HTTPS 应用地址。')
  }
  return url.href
}

export async function checkPreviewAccess(exhibitId: string, signal?: AbortSignal): Promise<void> {
  let access: Awaited<ReturnType<typeof getAccess>>
  try {
    access = await getAccess(exhibitId)
  } catch {
    throw new PreviewError('network', '未能核验展品授权，请稍后重试。')
  }
  signal?.throwIfAborted()
  if (access === 'requires-auth') {
    throw new PreviewError('authorization', '请先获取此展品的授权。')
  }
  if (access !== 'available') {
    throw new PreviewError('unavailable', '此展品当前不可访问，请联系节点运营者。')
  }
}

export async function preparePreview(exhibitId: string, signal?: AbortSignal): Promise<string> {
  if (!/^[\w-]+$/.test(exhibitId)) {
    throw new PreviewError('entry', '展品标识无效。')
  }
  await checkPreviewAccess(exhibitId, signal)

  let value: unknown
  try {
    value = await freelogApp.getExhibitFileStream(exhibitId, { subFilePath: 'index.html', returnUrl: true })
  } catch {
    throw new PreviewError('entry', '未能取得此展品的 index.html 入口。')
  }
  const url = entryURL(value)
  if (!isPackageEntry(url) || url.pathname !== `/exhibits/${exhibitId}/packages/index.html`) {
    throw new PreviewError('entry', '文件服务未返回当前展品包内的 HTTPS 入口。')
  }

  // returnUrl only formats a URL. Check the file response itself before navigation.
  // Only the host makes this credentialed request to the SDK-provided endpoint.
  let response: Response
  try {
    response = await fetch(url.href, {
      method: 'GET', credentials: 'include', redirect: 'error', cache: 'no-store',
      referrerPolicy: 'no-referrer', signal,
    })
  } catch {
    signal?.throwIfAborted()
    throw new PreviewError('network', '无法检查入口。请检查文件服务的网络、跨域设置或重定向。')
  }
  // Headers suffice. Do not load the whole document or execute it in the host.
  void response.body?.cancel().catch(() => {})
  if (response.status === 401 || response.status === 403) {
    throw new PreviewError('unavailable', '文件服务拒绝了入口请求。请检查登录状态及文件访问权限后重试。')
  }
  if (!response.ok) {
    throw new PreviewError('entry', `入口请求失败（HTTP ${response.status}）。请确认 ZIP 根目录包含 index.html。`)
  }
  if (response.headers.get('x-frame-options')?.trim().toLowerCase() === 'deny') {
    throw new PreviewError('entry', '文件服务禁止在页面内嵌入此入口。')
  }
  const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (mime !== 'text/html' || /^attachment\b/i.test(response.headers.get('content-disposition') || '')) {
    throw new PreviewError('entry', '文件服务必须以内联 text/html 返回 index.html。请检查包结构和响应类型。')
  }
  return url.href
}

export function createPreviewFrame(entryUrl: string, title: string): HTMLIFrameElement {
  const url = entryURL(entryUrl)
  if (!isPackageEntry(url)) {
    throw new PreviewError('entry', '预览地址无效。')
  }
  const frame = document.createElement('iframe')
  frame.title = title
  frame.setAttribute('sandbox', 'allow-scripts')
  frame.referrerPolicy = 'no-referrer'
  frame.src = url.href
  return frame
}
