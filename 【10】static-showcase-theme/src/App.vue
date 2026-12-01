<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { PAGE_SIZE, getWork, listWorks, requestAccess, type Work } from './catalog';
import { checkPreviewAccess, createPreviewFrame, gradioServiceUrl, preparePreview, PreviewError } from './preview';
import './style.css';

const page = ref(1);
const total = ref(0);
const works = ref<Work[]>([]);
const loading = ref(true);
const listError = ref(false);
const selection = ref('');
const selectedWork = ref<Work | null>(null);
const frameHost = ref<HTMLElement | null>(null);
const localWidgetTrial = import.meta.env.MODE === 'node-local';
const defaultPreviewMode = 'widget';
const previewMode = ref<'iframe' | 'widget'>(defaultPreviewMode);
const stage = ref<HTMLElement | null>(null);
const backLink = ref<HTMLAnchorElement | null>(null);
const heading = ref<HTMLElement | null>(null);
const full = ref(false);
const fullscreenError = ref('');
const supportsFullscreen = Boolean(document.fullscreenEnabled);
const previewState = ref<'loading' | 'mounting' | 'authorization' | 'cancelled' | 'error' | 'open' | 'missing' | 'gradio-unconfigured'>('loading');
const gradioUrl = ref('');
const errorMessage = ref('');
const authorizing = ref(false);
let listRequest = 0;
let previewRequest: AbortController | undefined;
let lastWorkId = '';

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)));

async function loadList() {
  const request = ++listRequest;
  loading.value = true;
  listError.value = false;
  try {
    const result = await listWorks(page.value);
    if (request !== listRequest) return;
    works.value = result.items;
    total.value = result.total;
    if (page.value > pageCount.value) page.value = pageCount.value;
  } catch {
    if (request === listRequest) listError.value = true;
  } finally {
    if (request === listRequest) loading.value = false;
  }
}

function resetFrame() {
  previewRequest?.abort();
  frameHost.value?.replaceChildren();
  gradioUrl.value = '';
  fullscreenError.value = '';
  authorizing.value = false;
}

async function openPreview(useLocalGradio = false) {
  resetFrame();
  const id = selection.value;
  if (!id) return;
  const request = new AbortController();
  previewRequest = request;
  previewState.value = 'loading';
  errorMessage.value = '';
  try {
    const work = await getWork(id);
    if (request.signal.aborted) return;
    selectedWork.value = work;
    if (!work) {
      previewState.value = 'missing';
      return;
    }
    if (work.deploymentFramework === 'gradio') {
      await checkPreviewAccess(id, request.signal);
      if (request.signal.aborted) return;
      if (work.gradioAppUrl) {
        gradioUrl.value = gradioServiceUrl(work.gradioAppUrl);
      } else if (import.meta.env.MODE === 'node-local' && useLocalGradio === true) {
        gradioUrl.value = 'http://127.0.0.1:7860/';
      } else {
        previewState.value = 'gradio-unconfigured';
        return;
      }
      previewState.value = 'open';
      return;
    }
    if (previewMode.value === 'widget') {
      const { mountWorkWidget } = await import('./widget-preview');
      if (request.signal.aborted) return;
      previewState.value = 'mounting';
      await nextTick();
      if (request.signal.aborted || !frameHost.value) return;
      await mountWorkWidget(id, frameHost.value, request.signal);
      if (!request.signal.aborted) previewState.value = 'open';
      return;
    }
    const url = await preparePreview(work.id, request.signal);
    if (request.signal.aborted) return;
    previewState.value = 'open';
    await nextTick();
    if (!request.signal.aborted && frameHost.value) {
      frameHost.value.replaceChildren(createPreviewFrame(url, work.title));
    }
  } catch (error) {
    if (request.signal.aborted) return;
    previewState.value = error instanceof PreviewError && error.code === 'authorization' ? 'authorization' : 'error';
    errorMessage.value = error instanceof PreviewError ? error.message : '暂时无法打开作品，请稍后重试。';
  }
}

function changePreviewMode(mode: 'iframe' | 'widget') {
  if (previewMode.value === mode) return;
  previewMode.value = mode;
  void openPreview();
}

async function authorize() {
  const request = previewRequest;
  if (!request || authorizing.value) return;
  authorizing.value = true;
  try {
    const result = await requestAccess(selection.value);
    if (request.signal.aborted) return;
    if (result === 'available') await openPreview();
    else if (result === 'cancelled') previewState.value = 'cancelled';
    else if (result === 'unavailable') {
      errorMessage.value = '当前作品不可访问，请稍后再试。';
      previewState.value = 'error';
    } else previewState.value = 'authorization';
  } catch {
    if (!request.signal.aborted) {
      previewState.value = 'error';
      errorMessage.value = '暂时无法确认访问权限，请重试。';
    }
  } finally {
    if (!request.signal.aborted) authorizing.value = false;
  }
}

function selectWork(id: string) {
  if (selection.value === id) return;
  selection.value = id;
  previewMode.value = defaultPreviewMode;
  selectedWork.value = null;
  if (id) {
    lastWorkId = id;
    void openPreview();
    void nextTick(() => {
      stage.value?.scrollIntoView({ block: 'start' });
      backLink.value?.focus({ preventScroll: true });
    });
  } else {
    resetFrame();
    void nextTick(() => {
      const card = document.getElementById('work-' + lastWorkId);
      (card || heading.value)?.focus();
    });
  }
}

function syncLocation() {
  const id = new URLSearchParams(window.location.hash.slice(1)).get('work') || '';
  selectWork(id);
}

function navigate(id: string) {
  if (selection.value === id) return;
  const { pathname, search } = window.location;
  const hash = id ? '#work=' + encodeURIComponent(id) : '';
  // The node runtime maps the theme's history into the host URL. A native
  // anchor click changes the host fragment without notifying the theme.
  window.history.pushState(null, '', pathname + search + hash);
  selectWork(id);
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await stage.value?.requestFullscreen();
  } catch {
    fullscreenError.value = '当前浏览器未允许全屏。';
  }
}

function onFullscreenChange() { full.value = Boolean(document.fullscreenElement); }

watch(page, loadList);
onMounted(() => {
  window.addEventListener('popstate', syncLocation);
  window.addEventListener('hashchange', syncLocation);
  document.addEventListener('fullscreenchange', onFullscreenChange);
  void loadList();
  syncLocation();
});
onBeforeUnmount(() => {
  listRequest++;
  resetFrame();
  window.removeEventListener('popstate', syncLocation);
  window.removeEventListener('hashchange', syncLocation);
  document.removeEventListener('fullscreenchange', onFullscreenChange);
});
</script>

<template>
  <div class="showcase" :class="{ 'showcase-detail': selection }">
    <header class="sitebar"><div class="sitebar-inner">
      <a class="brand" href="#" aria-label="展集首页" @click.prevent="navigate('')"><i class="brand-mark" aria-hidden="true"></i>展集</a>
      <span class="brand-divider"></span><span class="brand-section">作品展厅</span>
    </div></header>
    <main v-if="!selection" class="layout catalog">
      <section class="intro">
        <h1 ref="heading" tabindex="-1">作品展厅<span aria-hidden="true">.</span></h1>
      </section>
      <div class="collection-bar">
        <span>网页作品</span>
        <span v-if="!loading && !listError" class="count" aria-live="polite">{{ total }} 件作品</span>
      </div>
      <section class="results" aria-label="作品列表" :aria-busy="loading">
        <div v-if="loading" class="notice" role="status">正在读取作品…</div>
        <div v-else-if="listError" class="notice" role="status"><h2>作品列表加载失败</h2><button @click="loadList">重新加载</button></div>
        <div v-else-if="!works.length" class="notice" role="status"><h2>该页暂无已上线的网页作品</h2></div>
        <div v-else class="work-grid">
          <a v-for="work in works" :id="'work-' + work.id" :key="work.id" class="work-card"
            :href="'#work=' + encodeURIComponent(work.id)" @click.prevent="navigate(work.id)">
            <div v-if="work.cover" class="artboard" aria-hidden="true">
              <img :key="work.cover" :src="work.cover" alt="" loading="lazy" @error="($event.target as HTMLImageElement).hidden = true" />
            </div>
            <div class="card-body"><div v-if="work.author" class="card-meta"><span>{{ work.author }}</span></div>
              <div class="card-title"><h2>{{ work.title }}</h2><i class="card-arrow" aria-hidden="true">↗</i></div>
              <p v-if="work.description">{{ work.description }}</p>
            </div>
          </a>
        </div>
      </section>
      <nav v-if="!loading && !listError && pageCount > 1" class="pages" aria-label="作品分页">
        <button :disabled="page <= 1" @click="page--">上一页</button>
        <span>{{ page }} / {{ pageCount }}</span>
        <button :disabled="page >= pageCount" @click="page++">下一页</button>
      </nav>
    </main>
    <main v-else class="layout detail">
      <a ref="backLink" class="back" href="#" @click.prevent="navigate('')">← 返回展厅</a>
      <div class="detail-heading">
        <h1 ref="heading" tabindex="-1">{{ selectedWork?.title || '作品预览' }}</h1>
        <span v-if="selectedWork?.author" class="detail-author">{{ selectedWork.author }}</span>
      </div>
      <p v-if="selectedWork?.description" class="detail-desc">{{ selectedWork.description }}</p>
      <section ref="stage" class="stage" aria-label="作品运行区域">
        <div class="stage-bar"><span><i aria-hidden="true"></i>作品预览</span>
          <div v-if="localWidgetTrial && selectedWork" class="preview-modes" role="group" aria-label="本地预览方式">
            <button :aria-pressed="previewMode === 'iframe'" @click="changePreviewMode('iframe')">iframe 预览</button>
            <button :aria-pressed="previewMode === 'widget'" @click="changePreviewMode('widget')">运行时挂载</button>
          </div>
          <div v-if="previewState === 'open'">
          <button @click="openPreview()">重新载入</button><button v-if="supportsFullscreen" @click="toggleFullscreen">{{ full ? '退出全屏' : '全屏' }}</button></div></div>
        <p v-if="fullscreenError" role="status">{{ fullscreenError }}</p>
        <p v-if="previewState === 'mounting'" role="status">正在挂载作品…</p>
        <div v-if="gradioUrl" class="frame-host">
          <iframe :src="gradioUrl" :title="selectedWork?.title || 'Gradio 应用'" sandbox="allow-scripts allow-forms allow-same-origin" referrerpolicy="no-referrer"></iframe>
          <a class="gradio-link" :href="gradioUrl" target="_blank" rel="noopener noreferrer">独立打开应用 ↗</a>
        </div>
        <div v-else-if="previewState === 'open' || previewState === 'mounting'" ref="frameHost" class="frame-host"
          :class="{ 'widget-host': previewMode === 'widget' }" :aria-busy="previewState === 'mounting'" :inert="previewState === 'mounting'"></div>
        <div v-else class="notice stage-notice" role="status">
          <template v-if="previewState === 'loading'">正在打开作品…</template>
          <template v-else-if="previewState === 'missing'"><h2>作品已下架或不属于这个展厅</h2><a href="#" @click.prevent="navigate('')">返回展厅</a></template>
          <template v-else-if="previewState === 'gradio-unconfigured'">
            <h2>尚未配置 Gradio 服务地址</h2>
            <p>请在部署 Python 应用后，将其 HTTPS 地址填入此展示版本的 gradioAppUrl 属性。</p>
            <button v-if="localWidgetTrial" @click="openPreview(true)">联调本机 7860</button>
          </template>
          <template v-else-if="previewState === 'authorization' || previewState === 'cancelled'">
            <h2>{{ previewState === 'cancelled' ? '已取消授权' : '这个作品需要授权' }}</h2>
            <button :disabled="authorizing" @click="authorize">{{ authorizing ? '正在获取授权…' : '获取授权' }}</button>
          </template>
          <template v-else><h2>作品暂时无法打开</h2><p>{{ errorMessage }}</p><button @click="openPreview()">重试</button></template>
        </div>
      </section>
    </main>
    <footer class="sitefoot"><span>展集</span><span>Freelog</span></footer>
  </div>
</template>
