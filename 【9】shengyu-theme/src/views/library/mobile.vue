<script setup lang="ts">
import { ref } from "vue";
import { entryKey, type AudioEntry, type resourceTypes } from "@/api/shengyu";
import Entry from "@/components/mobile/entry.vue";
import EntryActions from "@/components/mobile/entry-actions.vue";
import MobileSort from "@/components/mobile/sort.vue";

type Kind = keyof typeof resourceTypes;
defineProps<{
  title: string;
  kind: Kind;
  catalog: boolean;
  tabs: readonly { value: Kind; label: string }[];
  counts: Record<string, number>;
  items: AudioEntry[];
  loading: boolean;
  skeleton: boolean;
  sort: string;
}>();
const emit = defineEmits<{
  select: [path: string];
  filter: [kind: Kind];
  sort: [value: string];
  play: [item: AudioEntry];
  authorize: [item: AudioEntry];
  collect: [item: AudioEntry];
  queue: [item: AudioEntry];
}>();
const paths = { songs: "/voice-list", albums: "/album-list", playlists: "/play-list", podcasts: "/podcast-list" };
const actions = ref<InstanceType<typeof EntryActions>>();
</script>

<template>
  <div class="library">
    <h1>{{ title }}</h1>
    <nav v-if="!catalog || kind !== 'podcasts'" aria-label="内容分类">
      <button v-for="tab in catalog ? tabs.slice(0, 3) : tabs" :key="tab.value"
        :aria-pressed="kind === tab.value"
        @click="catalog ? emit('select', paths[tab.value]) : emit('filter', tab.value)">
        {{ tab.label }}<template v-if="!catalog && !loading">({{ counts[tab.value] }})</template>
      </button>
    </nav>
    <MobileSort v-if="catalog" :value="sort" :disabled="loading" @change="emit('sort', $event)" />
    <div v-if="skeleton || items.length" class="results" :class="{ tracks: kind === 'songs' }" :aria-busy="loading">
      <template v-if="skeleton">
        <div v-for="n in kind === 'songs' ? 8 : 6" :key="n" class="placeholder" aria-hidden="true">
          <span /><div><i /><i v-if="kind !== 'playlists'" /></div>
        </div>
      </template>
      <Entry v-for="item in skeleton ? [] : items" :key="entryKey(item)" :item="item" :kind="kind" multiline
        @play="emit('play', item)" @authorize="emit('authorize', item)" @more="actions?.open(item)" />
    </div>
    <EntryActions ref="actions" @play="emit('play', $event)" @queue="emit('queue', $event)" @collect="emit('collect', $event)" />
  </div>
</template>

<style scoped>
.library { display: flex; flex-direction: column; gap: 30px; font-family: Inter, sans-serif; }
.library h1 { margin: 0; font: 400 36px/42px Inter, sans-serif; overflow-wrap: anywhere; }
nav { display: flex; box-shadow: inset 0 -1px var(--sy-border); }
nav button {
  flex: 1; min-width: 0; height: 30px; padding: 0 0 10px; background: transparent;
  font: 400 14px/20px Inter, sans-serif; color: var(--sy-secondary);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
nav button[aria-pressed="true"] { color: var(--sy-text); box-shadow: inset 0 -1px currentColor; }
.results { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 10px; }
.tracks { grid-template-columns: minmax(0, 1fr); gap: 15px; }
.placeholder { display: flex; flex-direction: column; gap: 10px; }
.placeholder span, .placeholder i { display: block; border-radius: 10px; background: var(--sy-card); }
.placeholder span { aspect-ratio: 1; width: 100%; }
.placeholder div { flex: 1; }
.placeholder i { width: 75%; height: 20px; border-radius: 4px; }
.placeholder i + i { width: 40%; height: 18px; margin-top: 5px; }
.tracks .placeholder { flex-direction: row; align-items: center; }
.tracks .placeholder span { width: 50px; }
</style>
