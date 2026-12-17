<script setup lang="ts">
import { computed, ref, watch, nextTick, onBeforeUnmount } from "vue";
import { useGlobalStore } from "@/store/global";
import { visibleInCatalog, type AudioEntry } from "@/api/shengyu";
import type { HomeActions } from "./types";
import PcHome from "./pc.vue";
import MobileHome from "./mobile.vue";

const props = defineProps<HomeActions & { groups: Record<string, AudioEntry[]>; showEmpty: boolean }>();
const store = useGlobalStore();
const expanded = ref(false);
const bannerDescription = ref<HTMLElement | null>(null);
const bannerOverflow = ref(false);
let bannerObserver: ResizeObserver | undefined;
function measureBannerDescription() {
  const element = bannerDescription.value;
  if (!element || !element.clientWidth) return;
  // Compare against the collapsed height even while the description is expanded.
  const collapsedHeight = parseFloat(getComputedStyle(element).lineHeight) * 5;
  bannerOverflow.value = element.scrollHeight > collapsedHeight + 1;
  if (!bannerOverflow.value) expanded.value = false;
}
watch(bannerDescription, element => {
  bannerObserver?.disconnect();
  if (!element) return;
  bannerObserver = new ResizeObserver(measureBannerDescription);
  bannerObserver.observe(element);
  measureBannerDescription();
}, { flush: "post" });
watch(() => store.nodeInfo.nodeShortDescription, async () => {
  await nextTick();
  measureBannerDescription();
});
onBeforeUnmount(() => bannerObserver?.disconnect());

const sections = [
  {
    key: "songs",
    title: "热门推荐",
    mode: "song",
    path: "/voice-list",
    grid: "songs"
  },
  {
    key: "albums",
    title: "新碟上架",
    mode: "album",
    path: "/album-list",
    grid: "albums"
  },
  {
    key: "playlists",
    title: "热门歌单",
    mode: "",
    path: "/play-list",
    grid: ""
  },
  {
    key: "podcasts",
    title: "热门节目",
    mode: "",
    path: "/podcast-list",
    grid: ""
  },
  {
    key: "episodes",
    title: "最近更新",
    mode: "episode",
    path: "/podcast-list",
    grid: "episodes"
  }
];
const visibleSections = computed(() => sections.map(section => ({
  ...section,
  items: props.groups[section.key].filter(visibleInCatalog)
})));
</script>

<template>
  <component :is="store.inMobile ? MobileHome : PcHome"
    :sections="visibleSections" :show-empty="showEmpty" :expanded="expanded"
    :play="play" :collect="collect" :authorize="authorize" :queue="queue">
    <p ref="bannerDescription">
      {{
        store.nodeInfo.nodeShortDescription ||
        "这里有音乐，也有播客\n与你分享生活的点点滴滴\n休闲\n娱乐\n每周日更新\n欢迎关注"
      }}
    </p>
    <button v-if="bannerOverflow && !expanded" class="sy-link" :aria-expanded="expanded" @click="expanded = true">
      更多
    </button>
  </component>
</template>
