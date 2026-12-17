<script setup lang="ts">
import { computed, onDeactivated, ref } from "vue";
import { themeAssets } from "@/assets/theme";
import { detailLocation, isPodcast, unplayable, type AudioEntry } from "@/api/shengyu";
import { useMyCollection } from "@/utils/hooks";

const emit = defineEmits<{ play: [item: AudioEntry]; queue: [item: AudioEntry]; collect: [item: AudioEntry] }>();
const sheet = ref<HTMLDialogElement>();
const item = ref<AudioEntry>();
const podcast = computed(() => item.value && isPodcast(item.value));
const collected = computed(() => item.value && useMyCollection.ifExist(item.value));
function open(entry: AudioEntry) {
  item.value = entry;
  sheet.value?.showModal();
}
function close() { sheet.value?.close(); }
onDeactivated(close);
defineExpose({ open });
</script>

<template>
  <dialog ref="sheet" class="actions" aria-label="更多操作" @click.self="close">
    <div v-if="item" class="options" @click="($event.target as Element).closest('button, a') && close()">
      <button :disabled="unplayable(item)" @click="emit('play', item)">
        <span><img :src="themeAssets.play" alt="" /></span>播放
      </button>
      <button :disabled="unplayable(item)" @click="emit('queue', item)">
        <span><img :src="themeAssets.queue" alt="" /></span>加入播放列表
      </button>
      <RouterLink :to="detailLocation(item)">
        <span><img :src="themeAssets.play" alt="" /></span>查看{{ podcast ? '节目' : '音乐' }}详情
      </RouterLink>
      <RouterLink v-if="item.itemId && item.exhibitId" :to="{ path: '/detail', query: { id: item.exhibitId } }">
        <span><img :src="themeAssets.play" alt="" /></span>{{ podcast ? '查看播客详情' : '查看专辑' }}
      </RouterLink>
      <button @click="emit('collect', item)">
        <span><i v-if="collected" class="freelog fl-icon-shoucangxiaoshuoyishoucang" />
          <img v-else :src="themeAssets.collect" alt="" /></span>{{ collected ? '取消收藏' : '收藏' }}
      </button>
    </div>
    <button class="close" @click="close">关闭</button>
  </dialog>
</template>

<style scoped>
.actions {
  margin: auto 0 0; border: none; width: 100%; max-width: none; padding: 0 0 env(safe-area-inset-bottom);
  background: var(--sy-bg); color: var(--sy-text); overscroll-behavior: contain;
}
.actions::backdrop { background: rgb(0 0 0 / 40%); }
.options { padding: 30px 15px 40px; min-height: 250px; display: grid; align-content: start; grid-template-columns: repeat(4, 1fr); row-gap: 20px; }
.actions button { padding: 0; background: none; }
.options > * { display: flex; flex-direction: column; align-items: center; gap: 5px; font-size: 12px; line-height: 20px; }
.options span { display: grid; place-items: center; width: 60px; height: 60px; border-radius: 10px; background: var(--sy-card); }
.options img { width: 24px; height: 24px; filter: brightness(0) invert(1); }
[data-theme="light"] .options img { filter: brightness(0); }
.options i { font-size: 24px; color: var(--sy-brand); }
.close { border-top: 1px solid var(--sy-border); height: 70px; width: 100%; }
</style>
