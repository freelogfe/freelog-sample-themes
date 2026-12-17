<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { useGlobalStore } from "@/store/global";
import { themeAssets } from "@/assets/theme";
import { artist, entryCategory, entryKey, isCollection, properties, sortByRelease, unplayable, type AudioEntry } from "@/api/shengyu";
import { musicDetailFields, musicDetailIntro, podcastDetailFields } from "@/utils/shengyu-detail";
import { useMyCollection, useMyPlay } from "@/utils/hooks";
import Entry from "@/components/mobile/entry.vue";
import EntryActions from "@/components/mobile/entry-actions.vue";
import EntryRail from "@/components/mobile/entry-rail.vue";
import MobileSort from "@/components/mobile/sort.vue";

const props = defineProps<{
  item: AudioEntry;
  tracks: AudioEntry[];
  recommendations: AudioEntry[];
  recommendationTitle: string;
  recommendationPath: string;
  recommendationError: boolean;
  allEpisodes: boolean;
}>();
const emit = defineEmits<{
  play: [item: AudioEntry, startOnly?: boolean, episodeSort?: string]; queue: [item: AudioEntry]; collect: [item: AudioEntry];
  authorize: [item: AudioEntry]; retry: [];
}>();
const route = useRoute();
const store = useGlobalStore();
const actions = ref<InstanceType<typeof EntryActions>>();
const kind = computed(() => entryCategory(props.item));
const podcast = computed(() => kind.value === "podcasts");
const collection = computed(() => isCollection(props.item));
const label = computed(() => podcast.value ? "播客" : kind.value === "albums" ? "专辑" : "歌单");
const owner = computed(() => kind.value === "playlists" ? store.nodeInfo.ownerUserName || artist(props.item) : artist(props.item));
const tags = computed<string[]>(() => props.item.tags || props.item.articleInfo?.articleTags || []);
const intro = computed(() => musicDetailIntro(props.item));
const expanded = ref(false);
const sort = ref("updateDate:-1");
const playDetail = () => emit("play", props.item, false, podcast.value && collection.value ? sort.value : undefined);
const isCurrent = (track: AudioEntry) => !!store.playingInfo && entryKey(store.playingInfo) === entryKey(track);
const visibleTracks = computed(() => {
  if (!podcast.value) return props.tracks;
  const sorted = sortByRelease(props.tracks, sort.value);
  return props.allEpisodes ? sorted : sorted.slice(0, 5);
});
const playing = computed(() => store.playing && store.playingInfo && (collection.value
  ? store.playingInfo.exhibitId === props.item.exhibitId
  : entryKey(store.playingInfo) === entryKey(props.item)));
const collected = computed(() => useMyCollection.ifExist(props.item));
const queued = computed(() => !collection.value && useMyPlay.ifExist(props.item));
const fields = computed(() => {
  const item = props.item;
  const resource = item.articleInfo?.resourceType;
  const type = (Array.isArray(resource) ? resource.at(-1) : resource) || (collection.value ? label.value : podcast.value ? "播客" : "音乐");
  const values = podcast.value ? podcastDetailFields(item) : musicDetailFields(item, store.nodeInfo.ownerUserName);
  const result = new Map<string, string>([["资源类型", type]]);
  if (owner.value) result.set(kind.value === "playlists" ? "创建人" : "艺人", owner.value);
  for (const [name, value] of values) {
    if (name !== "资源类型" && value) result.set(!collection.value && name === "总时长" ? "时长" : name, value);
  }
  const album = item.albumName || properties(item).album_name;
  if (!collection.value && album) result.set(podcast.value ? "所属播客" : "收录于", album);
  return Array.from(result);
});
</script>

<template>
  <div class="detail">
    <template v-if="!allEpisodes">
      <button class="cover" :disabled="unplayable(item)" :aria-label="unplayable(item) ? '无法播放' : playing ? '暂停' : '播放'" @click="playDetail">
        <img :src="item.coverImages?.[0] || themeAssets.defaultCover" :alt="item.exhibitTitle" />
      </button>
      <div class="info">
        <div v-if="collection || item.defaulterIdentityType === 4" class="badges">
          <button v-if="item.defaulterIdentityType === 4" aria-label="授权" @click="emit('authorize', item)">
            <img :src="themeAssets.lock" alt="" />
          </button>
          <span v-if="collection">{{ label }}</span>
        </div>
        <h1 :class="{ episode: podcast && !collection }">{{ item.exhibitTitle }}</h1>
        <p v-if="owner" class="owner">{{ owner }}</p>
        <div v-if="collection && tags.length" class="tags">
          <RouterLink v-for="tag in tags" :key="tag" :to="{path: '/search-list', query: { q: tag }}">{{ tag }}</RouterLink>
        </div>
        <button v-if="collection && intro" class="intro" :class="{ expanded }" :aria-expanded="expanded" @click="expanded = true">{{ intro }}</button>
      </div>
      <div class="controls">
        <button :aria-pressed="collected" :aria-label="collected ? '取消收藏' : '收藏'" @click="emit('collect', item)">
          <i v-if="collected" class="freelog fl-icon-shoucangxiaoshuoyishoucang" />
          <img v-else :src="themeAssets.collect" alt="" />
        </button>
        <button class="play" :disabled="unplayable(item)" @click="playDetail">
          <i v-if="unplayable(item)" class="freelog fl-icon-wufabofang" aria-hidden="true" />
          <i v-else-if="playing" class="freelog fl-icon-zanting-daibiankuang" aria-hidden="true" />
          <img v-else :src="themeAssets.play" alt="" />
          {{ unplayable(item) ? '无法播放' : playing ? '暂停' : collection ? '播放全部' : '播放' }}
        </button>
        <button :aria-label="queued ? '已在播放列表' : '加入播放列表'" :disabled="queued || unplayable(item)" @click="emit('queue', item)">
          <img :src="themeAssets.queue" alt="" />
        </button>
      </div>
    </template>

    <div v-if="collection" class="track-list" :class="{ full: allEpisodes }">
      <div v-if="allEpisodes" class="sort-line">
        <MobileSort :value="sort" :disabled="false" @change="sort = $event" />
        <span>共 {{ props.tracks.length }} 集</span>
      </div>
      <Entry v-for="(track, index) in visibleTracks" :key="entryKey(track)" :item="track"
        :kind="podcast ? 'episodes' : 'songs'" :track-number="kind === 'albums' ? index + 1 : undefined"
        :episode-detail="podcast" multiline :current="isCurrent(track)"
        @play="emit('play', track)" @authorize="emit('authorize', track)" @more="actions?.open(track)" />
      <p v-if="!visibleTracks.length" class="empty">{{ podcast ? '暂无单集' : '暂无音乐' }}</p>
      <RouterLink v-if="podcast && !allEpisodes && props.tracks.length > 5" class="all"
        :to="{ path: route.path, query: route.query, hash: '#episodes' }">
        查看全部 {{ props.tracks.length }} 集 <span aria-hidden="true" />
      </RouterLink>
    </div>

    <template v-if="!allEpisodes">
      <section class="metadata">
        <div v-if="!collection && tags.length" class="tags">
          <RouterLink v-for="tag in tags" :key="tag" :to="{path: '/search-list', query: { q: tag }}">{{ tag }}</RouterLink>
        </div>
        <dl>
          <div v-for="[name, value] in fields" :key="name">
            <dt>{{ name }}：</dt>
            <dd>
              <RouterLink v-if="item.itemId && (name === '收录于' || name === '所属播客')" :to="{path: '/detail', query: { id: item.exhibitId }}">{{ value }}</RouterLink>
              <template v-else>{{ value }}</template>
            </dd>
          </div>
        </dl>
        <p v-if="!collection && intro" class="intro">{{ intro }}</p>
      </section>
      <section v-if="recommendations.length || recommendationError" class="recommended">
        <div class="heading">
          <h2>{{ podcast ? '推荐播客' : recommendationTitle }}</h2>
          <RouterLink :to="recommendationPath">更多<img :src="themeAssets.moreArrow" alt="" /></RouterLink>
        </div>
        <EntryRail v-if="recommendations.length" :items="recommendations" :kind="kind"
          @play="emit('play', $event)" @authorize="emit('authorize', $event)" @more="actions?.open($event)" />
        <button v-if="recommendationError" class="sy-link" @click="emit('retry')">重新加载推荐</button>
      </section>
    </template>
    <EntryActions ref="actions" @play="emit('play', $event)" @queue="emit('queue', $event)" @collect="emit('collect', $event)" />
  </div>
</template>

<style scoped src="./mobile.css"></style>
