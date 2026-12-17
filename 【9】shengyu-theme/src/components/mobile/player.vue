<script setup>
import { computed, ref, watch } from "vue";
import { useGlobalStore } from "@/store/global";
import { artist, detailLocation, entryKey, isPodcast, properties } from "@/api/shengyu";
import { secondsToHMS } from "@/utils/common";
import { podcastRates } from "@/utils/podcast-playback";
import { themeAssets } from "@/assets/theme";
import { authErrorIcon, freezeIcon } from "@/utils/status-icons";
import PlayStatus from "../play-status.vue";

const props = defineProps({
  rate: Number, modeIcon: String, collected: Boolean, duration: Number, emptyIcon: String
});
const emit = defineEmits(["toggle", "previous", "next", "seek", "skip", "update:rate",
  "mode", "collect", "share", "select", "remove", "clear"]);
const store = useGlobalStore();
const track = computed(() => store.playingInfo);
const queue = computed(() => store.playList || []);
const podcast = computed(() => track.value && isPodcast(track.value));
const album = computed(() => track.value?.albumName || (track.value && properties(track.value).album_name)
  || (podcast.value ? "单集" : "单曲"));
const title = item => item.itemTitle || item.exhibitTitle;
const cover = item => item.coverImages?.[0] || themeAssets.defaultCover;
const current = item => track.value && entryKey(track.value) === entryKey(item);
const unavailable = item => item.articleInfo?.status === 2 || item.onlineStatus === 0 || ![0, 4].includes(item.defaulterIdentityType);
const preview = ref(null);
const elapsed = computed(() => preview.value ?? store.progress ?? 0);
const percent = computed(() => props.duration > 0 ? Math.min(100, Math.max(0, elapsed.value / props.duration * 100)) : 0);
const full = ref();
const list = ref();
const rates = ref();
const confirm = ref();
const icons = {};
const files = import.meta.glob("../../assets/design/player-*.svg", { eager: true, query: "?raw", import: "default" });
for (const [file, svg] of Object.entries(files)) {
  icons[file.split("player-").pop().slice(0, -4)] = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
const checkMask = 'url("' + icons.done + '")';

function collapse() {
  rates.value?.close();
  full.value?.close();
  preview.value = null;
}
watch(() => track.value && entryKey(track.value), () => {
  preview.value = null;
  if (!track.value) collapse();
  else if (!podcast.value) rates.value?.close();
});
function clearQueue() {
  confirm.value.close();
  list.value.close();
  collapse();
  emit("clear");
}
function select(item) {
  if (item.defaulterIdentityType === 4 || unavailable(item)) {
    list.value.close();
    collapse();
  }
  emit("select", item);
}
function seek(event) {
  emit("seek", Number(event.target.value));
  preview.value = null;
}

let start;
function touchStart(event) {
  start = event.touches.length === 1 ? event.touches[0] : null;
}
function preventScroll(event) {
  if (event.cancelable && !event.target.matches("input")) event.preventDefault();
}
function touchEnd(event, panel) {
  if (!start) return;
  const dx = event.changedTouches[0].clientX - start.clientX;
  const dy = event.changedTouches[0].clientY - start.clientY;
  start = null;
  if (panel === "mini") {
    if (queue.value.length > 1 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      if (event.cancelable) event.preventDefault();
      emit(dx < 0 ? "next" : "previous");
    }
  } else if (dy > 55 && dy > Math.abs(dx)) {
    if (event.cancelable) event.preventDefault();
    if (panel === "queue") list.value.close();
    else collapse();
  }
}
</script>

<template>
  <div class="mobile-player-wrapper">
    <div v-if="track || queue.length" class="player show" @click="track && full.showModal()"
      @touchstart="touchStart" @touchend="touchEnd($event, 'mini')" @touchcancel="start = null">
      <button class="now" aria-label="展开播放器" :disabled="!track">
        <span class="disc">
          <template v-if="track">
            <img :src="cover(track)" :class="{ spinning: store.playing }" alt="" />
            <svg viewBox="0 0 50 50" aria-hidden="true">
              <circle cx="25" cy="25" r="24" fill="none" stroke="var(--sy-brand)" stroke-width="2"
                pathLength="100" :stroke-dasharray="percent + ' 100'" transform="rotate(-90 25 25)" />
            </svg>
          </template>
          <img v-else class="empty-icon" :src="emptyIcon" alt="" />
        </span>
        <span v-if="track" class="copy">
          <span>{{ title(track) }}</span><small v-if="artist(track)">{{ artist(track) }}</small>
        </span>
        <span v-else class="copy"><small>暂无播放的声音</small></span>
      </button>
      <button :aria-label="store.playing ? '暂停' : '播放'" @click.stop="emit('toggle')">
        <i v-if="store.playing" class="freelog fl-icon-zanting-daibiankuang" />
        <img v-else :src="icons.miniPlay" alt="" />
      </button>
      <button aria-label="播放列表" @click.stop="list.showModal()"><img :src="icons.list" alt="" /></button>
    </div>

    <dialog ref="full" class="full" aria-label="全屏播放器" @touchstart="touchStart" @touchmove="preventScroll"
      @touchend="touchEnd($event, 'full')" @touchcancel="start = null" @close="preview = null">
      <template v-if="track">
        <button class="handle" aria-label="收起播放器" @click="collapse" />
        <img class="art" :src="cover(track)" alt="" />
        <div class="details">
          <RouterLink :to="detailLocation(track)" @click="collapse">{{ title(track) }}</RouterLink>
          <span v-if="artist(track)">{{ artist(track) }}</span>
          <RouterLink v-if="track.itemId" :to="{ path: '/detail', query: { id: track.exhibitId } }" @click="collapse">{{ album }}</RouterLink>
          <span v-else>{{ album }}</span>
        </div>
        <div class="transport">
          <button aria-label="上一首" :disabled="queue.length < 2" @click="emit('previous')"><img :src="icons.prev" alt="" /></button>
          <button v-if="podcast" aria-label="后退15秒" @click="emit('skip', -15)"><img :src="icons.back" alt="" /></button>
          <button :aria-label="store.playing ? '暂停' : '播放'" @click="emit('toggle')">
            <img v-if="store.playing" :src="icons.pause" alt="" />
            <i v-else class="freelog fl-icon-bofang2" />
          </button>
          <button v-if="podcast" aria-label="前进15秒" @click="emit('skip', 15)"><img :src="icons.forward" alt="" /></button>
          <button aria-label="下一首" :disabled="queue.length < 2" @click="emit('next')"><img :src="icons.next" alt="" /></button>
        </div>
        <div class="timeline">
          <span>{{ secondsToHMS(elapsed * 1000) }}/{{ secondsToHMS(duration * 1000) }}</span>
          <button v-if="podcast" aria-label="调整倍速" @click="rates.showModal()">{{ rate }}x</button>
        </div>
        <input class="seek" type="range" aria-label="播放进度" min="0" :max="duration" step="any"
          :value="elapsed" :style="{ '--played': percent + '%' }" @input="preview = Number($event.target.value)"
          @change="seek" @touchcancel="preview = null" />
        <div class="utilities">
          <button aria-label="播放模式" @click="emit('mode')">
            <img v-if="!store.playMode || store.playMode === 'NORMAL'" :src="icons.list" alt="" />
            <i v-else class="freelog" :class="modeIcon" />
          </button>
          <button :aria-label="collected ? '取消收藏' : '收藏'" @click="emit('collect')">
            <i v-if="collected" class="freelog fl-icon-shoucangxiaoshuoyishoucang" />
            <img v-else :src="icons.collect" alt="" />
          </button>
          <button aria-label="分享" @click="emit('share')"><img :src="icons.share" alt="" /></button>
          <button aria-label="播放列表" @click="list.showModal()"><img :src="icons.list" alt="" /></button>
        </div>
      </template>
    </dialog>

    <dialog ref="list" class="sheet queue" aria-label="播放列表" @click.self="list.close()"
      @touchstart="touchStart" @touchend="touchEnd($event, 'queue')" @touchcancel="start = null">
      <header>
        播放列表
        <button v-if="queue.length && !store.playListLoading" @click="confirm.showModal()">
          <i class="freelog fl-icon-icon_clear" aria-hidden="true" />清空
        </button>
      </header>
      <div class="rows" @touchstart="$event.currentTarget.scrollTop > 0 && $event.stopPropagation()">
        <el-skeleton v-if="store.playListLoading" :rows="8" animated />
        <div v-else-if="!queue.length" class="empty">暂无播放内容</div>
        <div v-else v-for="item in queue" :key="entryKey(item)" class="row" :class="{ current: current(item), unavailable: unavailable(item) }">
          <button class="song" @click="select(item)">
            <img class="thumb" :src="cover(item)" alt="" />
            <span class="copy">
              <span>
                <img v-if="item.articleInfo?.status === 2" class="status" :src="freezeIcon" alt="封禁" />
                <template v-else-if="item.onlineStatus === 0">已下架 </template>
                <i v-else-if="item.defaulterIdentityType === 4" class="freelog fl-icon-suoding" />
                <img v-else-if="unavailable(item)" class="status" :src="authErrorIcon" alt="授权链异常" />
                {{ title(item) }}
              </span>
              <small v-if="artist(item)">{{ artist(item) }}</small>
            </span>
            <PlayStatus v-if="current(item)" :playing="store.playing" :status-text="false" color="var(--sy-brand)" />
          </button>
          <button class="remove" :aria-label="'移除 ' + title(item)" @click="emit('remove', item.exhibitId, item.itemId)"><img :src="icons.remove" alt="" /></button>
        </div>
      </div>
      <button class="close" @click="list.close()">关闭</button>
    </dialog>
    <dialog ref="rates" class="sheet rates" aria-label="调整倍速" @click.self="rates.close()">
      <button v-for="value in podcastRates" :key="value" :aria-pressed="rate === value"
        @click="emit('update:rate', value); rates.close()">
        {{ value }}x<span v-if="rate === value" :style="{ maskImage: checkMask }" />
      </button>
      <button class="close" @click="rates.close()">取消</button>
    </dialog>
    <dialog ref="confirm" class="confirm" aria-label="清空列表">
      清空列表会移除播放列表中的全部声音
      <div><button @click="confirm.close()">取消</button><button @click="clearQueue">清空</button></div>
    </dialog>
  </div>
</template>

<style scoped src="../../assets/css/mobile/player.css"></style>
