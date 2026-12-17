<script setup lang="ts">
import { computed } from "vue";
import PlayStatus from "@/components/play-status.vue";
import { useGlobalStore } from "@/store/global";
import { themeAssets } from "@/assets/theme";
import { artist, detailLocation, duration, podcastSubtitle, unplayable, type AudioEntry } from "@/api/shengyu";
import { musicCardMetadata, musicDetailIntro, podcastPublishedTime } from "@/utils/shengyu-detail";
import { formatDate } from "@/utils/common";
import { authErrorIcon, freezeIcon } from "@/utils/status-icons";

const store = useGlobalStore();
const props = defineProps<{ item: AudioEntry; kind: string; multiline?: boolean; trackNumber?: number; episodeDetail?: boolean; current?: boolean }>();
defineEmits<{ play: [item: AudioEntry]; authorize: [item: AudioEntry]; more: [item: AudioEntry] }>();
const row = computed(() => props.kind === "songs" || props.kind === "episodes");
const published = computed(() => {
  const date = new Date(props.item.updateDate);
  return props.item.updateDate && Number.isFinite(date.getTime()) ? formatDate(date, "YYYY/MM/DD hh:mm") : "";
});
</script>

<template>
  <article class="entry" :class="[kind, { row, multiline, current, 'episode-detail': episodeDetail, unavailable: row && unplayable(item) }]">
    <button v-if="trackNumber" class="number" :aria-label="'播放 ' + item.exhibitTitle" @click="$emit('play', item)">{{ trackNumber }}</button>
    <component v-else :is="row ? 'button' : 'RouterLink'" class="art"
      :to="row ? undefined : detailLocation(item)" :aria-label="(row ? '播放 ' : '') + item.exhibitTitle"
      @click="row && $emit('play', item)">
      <img :src="item.coverImages?.[0] || themeAssets.defaultCover" loading="lazy" alt="" />
    </component>
    <div class="copy">
      <small v-if="kind === 'episodes' && !episodeDetail">{{ item.albumName || '单集' }}</small>
      <div class="title">
        <img v-if="item.articleInfo?.status === 2" :src="freezeIcon" width="16" height="16" alt="封禁" />
        <small v-else-if="item.onlineStatus === 0" class="offline">已下架</small>
        <img v-else-if="item.defaulterIdentityType != null && ![0, 4].includes(item.defaulterIdentityType)" :src="authErrorIcon" width="16" height="16" alt="授权链异常" />
        <button v-else-if="item.defaulterIdentityType === 4" aria-label="授权" @click="$emit('authorize', item)">
          <i class="freelog fl-icon-suoding" />
        </button>
        <RouterLink :to="detailLocation(item)">{{ item.exhibitTitle }}</RouterLink>
      </div>
      <small v-if="kind === 'songs'">{{ item.subtitle || artist(item) }}</small>
      <small v-else-if="kind === 'albums'">{{ musicCardMetadata(item).author || artist(item) }}</small>
      <small v-else-if="kind === 'podcasts'">{{ podcastSubtitle(item) }}</small>
      <small v-else-if="episodeDetail" class="summary">{{ musicDetailIntro(item) }}</small>
      <small v-else-if="kind === 'episodes'" class="time">{{ duration(item) }}<span>{{ published }}</span></small>
    </div>
    <button v-if="row" class="more" :aria-label="'更多操作 ' + item.exhibitTitle" @click="$emit('more', item)">
      <img :src="themeAssets.episodeMore" width="18" alt="" />
    </button>
    <small v-if="episodeDetail" class="episode-meta">
      <template v-if="podcastPublishedTime(item)">
        <i class="freelog fl-icon-gengxinshijian" aria-hidden="true" />
        <span>{{ podcastPublishedTime(item) }}</span>
        <img :src="themeAssets.episodeDivider" alt="" />
      </template>
      <span class="bars">
        <PlayStatus v-if="current" :playing="store.playing" :status-text="false" color="var(--sy-brand)"
          :aria-label="store.playing ? '正在播放' : '已暂停'" />
        <img v-else :src="themeAssets.episodeBars" alt="" />
      </span>
      <span>{{ duration(item) }}</span>
    </small>
  </article>
</template>

<style scoped>
.entry { min-width: 0; font: 14px/20px Inter, sans-serif; }
.entry.unavailable { opacity: .4; }
.entry button { background: none; padding: 0; }
.art { display: block; width: 100%; aspect-ratio: 1; margin-bottom: 10px; }
.art img { width: 100%; height: 100%; border-radius: 10px; object-fit: cover; }
.copy { min-width: 0; flex: 1; }
.multiline.albums .title a, .multiline.playlists .title a, .multiline.albums .copy > small {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  white-space: normal; overflow-wrap: anywhere;
}
.multiline .art img { border: 1px solid var(--sy-border); }
.multiline .more { margin-inline: -7px; }
.title { display: flex; gap: 5px; align-items: center; }
.title img, .offline { flex: none; }
.title a, small { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
small { font-size: 12px; line-height: 18px; }
.title + small { margin-top: 5px; }
.row { display: flex; gap: 10px; align-items: center; font-size: 16px; line-height: 22px; }
.row .art { flex: none; width: 50px; height: 50px; margin: 0; }
.songs .title + small { margin-top: 3px; }
.episodes .art { width: 80px; height: 80px; }
.episodes .copy { display: flex; flex-direction: column; min-height: 80px; }
.episodes .title a { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; white-space: normal; overflow-wrap: anywhere; }
.episodes .time { margin-top: auto; display: flex; justify-content: space-between; }
.more { width: 38px; height: 44px; margin-inline: -5px -10px; display: grid; place-items: center; }
[data-theme="light"] .more img { filter: invert(1); }
.entry .number { width: 30px; height: 43px; font-weight: 600; color: var(--sy-muted); }
.entry.episode-detail { display: grid; grid-template-columns: 72px minmax(0, 1fr) 24px; row-gap: 3px; }
.episode-detail .art { width: 72px; height: 72px; }
.episode-detail .copy { min-height: 72px; justify-content: center; }
.episode-detail .summary {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  white-space: normal; overflow-wrap: anywhere; margin-top: 3px;
}
.episode-meta { grid-column: 2 / -1; display: flex; gap: 5px; align-items: center; color: var(--sy-secondary); font-weight: 400; }
.episode-meta .fl-icon-gengxinshijian { flex: none; width: 12px; font-size: 12px; line-height: 12px; color: inherit; }
.episode-meta img { flex: none; max-width: none; }
.episode-meta .bars { display: grid; place-content: center; flex: none; width: 12px; height: 12px; }
.episode-meta .play-status {
  --bar-short: 5px;
  --bar-tall: 9px;
  --bars-width: 10px;
  width: var(--bars-width);
  height: var(--bar-tall);
}
.episode-meta :deep(.play-text) { display: none; }
[data-theme="light"] .episode-meta img { filter: invert(1); }
</style>
