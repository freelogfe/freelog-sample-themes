<script setup lang="ts">
import { useGlobalStore } from "@/store/global";
import { themeAssets } from "@/assets/theme";
import { entryKey } from "@/api/shengyu";
import Card from "@/components/shengyu-card.vue";
import type { HomeLayout } from "./types";

defineProps<HomeLayout>();
const store = useGlobalStore();
</script>

<template>
  <section
    class="sy-banner"
    :class="{ expanded }"
    :style="{
      backgroundImage: store.nodeInfo.coverImage ? `url(${JSON.stringify(store.nodeInfo.coverImage)})` : 'none'
    }"
  >
    <div class="sy-banner-content">
      <h1>
        {{ store.nodeInfo.nodeTitle || store.nodeInfo.nodeName || "FREELOG NODE" }}
      </h1>
      <div class="sy-banner-description">
        <slot />
      </div>
    </div>
  </section>
  <template v-for="(section, index) in sections" :key="section.key">
    <div v-if="index === 0 || index === 3" class="sy-category">
      <h2>
        <img :src="index === 0 ? themeAssets.music : themeAssets.podcast" alt="" />{{
          index === 0 ? "音乐" : "播客"
        }}
      </h2>
    </div>
    <section class="sy-section">
      <div class="sy-heading">
        <h3>{{ section.title }}</h3>
        <RouterLink :to="section.path" class="sy-section-more">
          <span>更多</span>
          <img :src="themeAssets.moreArrow" class="sy-section-more-arrow" alt="" />
        </RouterLink>
      </div>
      <div class="sy-grid" :class="section.grid">
        <Card
          v-for="item in section.items"
          :key="entryKey(item)"
          :item="item"
          :mode="section.mode"
          @authorize="authorize"
          @play="play"
          @collect="collect"
        />
      </div>
      <p
        v-if="showEmpty && !section.items.length"
        class="sy-home-empty"
        role="status"
      >
        暂无任何{{ section.key === 'songs' ? '音乐' : section.key === 'albums' ? '专辑' : section.key === 'playlists' ? '歌单' : '播客' }}
      </p>
    </section>
  </template>
</template>
