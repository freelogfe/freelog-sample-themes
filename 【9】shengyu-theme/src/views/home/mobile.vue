<script setup lang="ts">
import { useGlobalStore } from "@/store/global";
import { themeAssets } from "@/assets/theme";
import EntryRail from "@/components/mobile/entry-rail.vue";
import EntryActions from "@/components/mobile/entry-actions.vue";
import { ref } from "vue";
import type { HomeLayout } from "./types";

defineProps<HomeLayout>();
const store = useGlobalStore();
const actions = ref<InstanceType<typeof EntryActions>>();
const categories: Record<string, string> = { songs: "音乐", albums: "专辑", playlists: "歌单", podcasts: "播客", episodes: "播客" };
</script>

<template>
  <div class="mobile-home">
    <section class="hero">
      <img v-if="store.nodeInfo.coverImage" :src="store.nodeInfo.coverImage" alt="" />
      <h1>{{ store.nodeInfo.nodeTitle || store.nodeInfo.nodeName || "FREELOG NODE" }}</h1>
    </section>
    <div class="intro" :class="{ expanded }"><slot /></div>
    <template v-for="section in sections" :key="section.key">
      <h2 v-if="section.key === 'songs' || section.key === 'podcasts'">
        <img :src="section.key === 'songs' ? themeAssets.music : themeAssets.podcast" alt="" />
        {{ categories[section.key] }}
      </h2>
      <section>
        <div class="heading">
          <h3>{{ section.title }}</h3>
          <RouterLink :to="section.path" :aria-label="'更多' + section.title">
            更多<img :src="themeAssets.moreArrow" width="12" height="12" alt="" />
          </RouterLink>
        </div>
        <EntryRail v-if="section.items.length" :items="section.items" :kind="section.key"
          @play="play" @authorize="authorize" @more="actions?.open($event)" />
        <p v-else-if="showEmpty" class="empty" role="status">暂无任何{{ categories[section.key] }}</p>
      </section>
    </template>
    <EntryActions ref="actions" @play="play" @queue="queue" @collect="collect" />
  </div>
</template>

<style scoped>
.mobile-home { display: grid; grid-template-columns: minmax(0, 1fr); gap: 40px; }
.hero { position: relative; display: flex; align-items: flex-end; aspect-ratio: 1; padding: 15px; }
.hero img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.hero h1 { position: relative; font-size: 36px; line-height: 42px; font-weight: 500; overflow-wrap: anywhere; }
.hero img + h1 { color: white; }
.hero h1, .intro:not(.expanded) :slotted(p) {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;
}
.intro, h2, .heading { padding-inline: 15px; }
.intro :slotted(p) { white-space: pre-line; overflow-wrap: anywhere; font-size: 14px; line-height: 20px; }
.intro:not(.expanded) :slotted(p) { -webkit-line-clamp: 5; }
.intro :slotted(button) { display: block; margin-top: 15px; line-height: 20px; background: none; }
h2, .heading, .heading a { display: flex; align-items: center; }
h2 { gap: 10px; font-size: 30px; line-height: 36px; font-weight: 400; }
h2 img { width: 30px; height: 30px; }
[data-theme="light"] h2 img, [data-theme="light"] .heading img { filter: invert(1); }
.heading { justify-content: space-between; margin-bottom: 20px; }
.heading h3 { font-size: 20px; line-height: 26px; font-weight: 400; }
.heading img { transform: rotate(90deg); }
.heading a { gap: 5px; font: 14px/17px Inter, sans-serif; }
.empty { color: var(--sy-muted); text-align: center; padding: 30px 0; }
</style>
