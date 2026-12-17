<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { freelogApp } from "freelog-runtime";
import { useGlobalStore } from "@/store/global";
import { currentTheme, toggleTheme } from "@/utils/theme-manager";
import Search from "@/components/shengyu-search.vue";
import { themeAssets } from "@/assets/theme";
import defaultAvatar from "@/assets/images/default-user-avatar.png";

const props = defineProps<{ musicPath: string; episodeTitle?: string }>();
defineEmits<{ share: [] }>();
const store = useGlobalStore();
const route = useRoute(), router = useRouter();
const home = computed(() => route.path === "/home");
const drawer = ref<HTMLDialogElement>();
const searching = ref(false);
const toolbar = ref<HTMLElement>();
const pages = [
  ["首页", "/home", "fl-icon-shouye"],
  ["音乐", "/voice-list", "fl-icon-Music"],
  ["播客", "/podcast-list", "fl-icon-Podcast"],
  ["收藏", "/collection-list"],
  ["签约记录", "/signed-list"]
];
function back() {
  if (props.episodeTitle && !router.options.history.state.back) {
    router.replace({ path: route.path, query: route.query });
    return;
  }
  if (router.options.history.state.back) router.back();
  else router.push("/home");
}
async function search() {
  searching.value = true;
  await nextTick();
  toolbar.value?.querySelector("input")?.focus();
}
function register() {
  drawer.value?.close();
  (freelogApp as any).callRegister();
}
function account() {
  drawer.value?.close();
  if (store.userData.isLogin) freelogApp.callLoginOut();
  else freelogApp.callLogin();
}
watch(() => route.fullPath, () => {
  searching.value = false;
  drawer.value?.close();
});
</script>

<template>
  <header ref="toolbar" class="toolbar" :class="{ home, overlay: home && store.nodeInfo.coverImage && !searching }"
    @keydown.esc="searching = false">
    <template v-if="episodeTitle">
      <button aria-label="返回播客" @click="back">
        <svg viewBox="0 0 20 20"><path d="M10 1 1 10l9 9M1 10h19" /></svg>
      </button>
      <span class="episode-title">{{ episodeTitle }}</span>
    </template>
    <template v-else-if="searching">
      <Search />
      <button class="cancel" @click="searching = false">取消</button>
    </template>
    <template v-else>
      <RouterLink v-if="home && store.nodeInfo.nodeLogo" to="/home">
        <img class="logo" :src="store.nodeInfo.nodeLogo" alt="首页" />
      </RouterLink>
      <button v-else-if="!home" aria-label="返回" @click="back">
        <svg viewBox="0 0 20 20"><path d="M10 1 1 10l9 9M1 10h19" /></svg>
      </button>
      <button class="search" aria-label="打开搜索" @click="search">
        <svg viewBox="0 0 20 20"><circle cx="8.5" cy="8.5" r="7.7" /><path d="m14 14 5.5 5.5" /></svg>
      </button>
      <button :aria-label="route.path === '/detail' ? '分享作品' : '分享主页'" @click="$emit('share')"><img class="share" :src="themeAssets.share" alt="" /></button>
      <button aria-label="打开菜单" @click="drawer?.showModal()"><svg viewBox="0 0 20 20"><path d="M0 3h20M0 10h20M0 17h20" /></svg></button>
    </template>
  </header>
  <dialog ref="drawer" class="drawer" aria-label="主菜单" @click.self="drawer?.close()">
    <div class="menu">
      <button class="close" aria-label="关闭菜单" @click="drawer?.close()">
        <svg viewBox="0 0 20 20"><path d="M3 3l14 14M17 3 3 17"/></svg>
      </button>
      <button class="appearance" :aria-label="currentTheme === 'dark' ? '切换浅色模式' : '切换深色模式'"
        @click="toggleTheme(currentTheme === 'dark' ? 'light' : 'dark')">
        <svg v-if="currentTheme === 'dark'" viewBox="0 0 20 20">
          <circle cx="10" cy="10" r="4" /><path d="M10 0v3m0 14v3M0 10h3m14 0h3M3 3l2 2m10 10 2 2M3 17l2-2M15 5l2-2" />
        </svg>
        <svg v-else viewBox="0 0 20 20"><path d="M10 1a9 9 0 1 0 9 10A8 8 0 0 1 10 1Z" /></svg>
      </button>
      <div class="profile">
        <img :src="store.userData.headImage || defaultAvatar" alt="" />
        <strong v-if="store.userData.isLogin">{{ store.userData.username }}</strong>
        <div v-else class="auth"><button @click="account">登录</button><button @click="register">注册</button></div>
      </div>
      <nav>
        <RouterLink v-for="[label, path, icon] in pages" :key="path"
          :to="path === '/voice-list' ? musicPath : path" @click="drawer?.close()">
          <i v-if="icon" class="freelog" :class="icon" aria-hidden="true" />
          <svg v-else viewBox="0 0 20 20">
            <path v-if="path === '/collection-list'" d="M10 1l2.9 6 6.5 1-4.7 4.6 1.1 6.5L10 16l-5.8 3.1 1.1-6.5L.6 8l6.5-1z" />
            <g v-else><circle cx="10" cy="10" r="9.2"/><path d="M10 5v5h5" /></g>
          </svg>{{ label }}
        </RouterLink>
      </nav>
      <button v-if="store.userData.isLogin" class="logout" @click="account">
        <svg viewBox="0 0 20 20"><path d="M11 5V1H1v18h10v-4M7 10h12l-4-4m4 4-4 4" /></svg>退出登录
      </button>
    </div>
  </dialog>
</template>

<style scoped>
.toolbar { position: relative; display: flex; align-items: center; height: 70px; padding-inline: 5px; z-index: 40; background: var(--sy-bg); }
.toolbar.home { position: absolute; inset: 0 0 auto; }
.toolbar.overlay { color: white; background: transparent; }
.toolbar button, .drawer button { background: none; padding: 0; }
.toolbar button, .close, .appearance { display: grid; place-items: center; width: 40px; height: 44px; }
.toolbar .search { margin-left: auto; }
.episode-title { flex: 1; padding-inline: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 16px; line-height: 22px; }
.toolbar .logo { width: 80px; height: 45px; margin-left: 10px; object-fit: contain; }
svg, .share, nav .freelog { width: 20px; height: 20px; font-size: 20px; line-height: 20px; }
svg { fill: none; stroke: currentColor; stroke-width: 1.2; stroke-linejoin: round; }
[data-theme="light"] .toolbar:not(.overlay) .share { filter: invert(1); }
.toolbar :deep(.sy-search-wrap) { margin: 0 10px; flex: 1; min-width: 0; }
.toolbar :deep(.sy-search), .toolbar :deep(.sy-search-history) { width: 100%; }
.toolbar .cancel { margin-right: 10px; }
.drawer {
  color: var(--sy-text); background: var(--sy-bg); margin: 0; padding: 0; border: none;
  width: calc(100% - 50px); height: 100%; max-height: none; overscroll-behavior: contain;
}
.drawer::backdrop { background: rgb(0 0 0 / 40%); }
.menu { display: flex; flex-direction: column; min-height: 100%; font-size: 16px; line-height: 22px; }
.close { position: absolute; top: 16px; right: 18px; }
.appearance { position: absolute; top: 16px; left: 18px; }
.auth { display: flex; gap: 20px; }
.profile { display: grid; justify-items: center; gap: 20px; padding: 40px 15px; border-bottom: 1px solid var(--sy-border); }
.profile img { width: 80px; height: 80px; border-radius: 50%; object-fit: cover; }
.profile strong { font-weight: 500; overflow-wrap: anywhere; }
nav { padding: 15px; }
nav a, .menu .logout { display: flex; align-items: center; gap: 20px; padding-inline: 20px; height: 70px; border-radius: 10px; }
nav .router-link-active { background: var(--sy-card); }
.menu .logout { height: 100px; margin-top: auto; border-top: 1px solid var(--sy-border); padding-left: 30px; border-radius: 0; }
</style>
