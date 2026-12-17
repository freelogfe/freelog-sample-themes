<script setup lang="ts">
import { entryKey, type AudioEntry } from "@/api/shengyu";
import MobileEntry from "./entry.vue";

defineProps<{ kind: string; items: AudioEntry[] }>();
defineEmits<{ play: [item: AudioEntry]; authorize: [item: AudioEntry]; more: [item: AudioEntry] }>();
let swipe: { x: number; y: number; left: number; step: number; dragging: boolean } | undefined;

function startSwipe(event: TouchEvent) {
  const rail = event.currentTarget as HTMLElement;
  const next = rail.children[4];
  if (!next || event.touches.length !== 1) return;
  const step = next.getBoundingClientRect().left - rail.children[0].getBoundingClientRect().left;
  const { clientX: x, clientY: y } = event.touches[0];
  swipe = { x, y, left: rail.scrollLeft, step, dragging: false };
}

function moveSwipe(event: TouchEvent) {
  if (!swipe || event.touches.length !== 1) return;
  const rail = event.currentTarget as HTMLElement;
  const dx = swipe.x - event.touches[0].clientX;
  if (!swipe.dragging) {
    const dy = swipe.y - event.touches[0].clientY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
    if (Math.abs(dy) >= Math.abs(dx)) {
      swipe = undefined;
      return;
    }
    swipe.dragging = true;
    rail.classList.add("dragging");
  }
  if (event.cancelable) event.preventDefault();
  rail.scrollLeft = swipe.left + dx;
}

function endSwipe(event: TouchEvent) {
  const start = swipe;
  swipe = undefined;
  if (!start?.dragging) return;
  const rail = event.currentTarget as HTMLElement;
  const dx = start.x - event.changedTouches[0].clientX;
  const direction = event.type === "touchend" && Math.abs(dx) >= 20 ? Math.sign(dx) : 0;
  const page = Math.round(start.left / start.step) + direction;
  rail.classList.remove("dragging");
  rail.scrollTo({ left: page * start.step, behavior: "smooth" });
}

const swipeEvents = { touchstart: startSwipe, touchmove: moveSwipe, touchend: endSwipe, touchcancel: endSwipe };
</script>

<template>
  <div class="rail" :class="kind" :style="{ '--rows': Math.min(4, items.length) }"
    v-on="items.length > 4 && ['songs', 'episodes'].includes(kind) ? swipeEvents : {}">
    <MobileEntry v-for="item in items" :key="entryKey(item)" :item="item" :kind="kind"
      @play="$emit('play', item)" @authorize="$emit('authorize', item)" @more="$emit('more', item)" />
  </div>
</template>

<style scoped>
.rail {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: min(54vw, 300px);
  gap: 10px;
  padding-inline: 15px;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-snap-type: x proximity;
  scroll-padding-inline: 15px;
  scrollbar-width: none;
}
.rail::-webkit-scrollbar { display: none; }
.rail > * { scroll-snap-align: start; }
.songs, .episodes {
  grid-template-rows: repeat(var(--rows), auto);
  grid-auto-columns: var(--group-width);
  column-gap: 20px;
  /* Leave enough room for the last group to line up with the heading. */
  padding-right: calc(100% - 15px - var(--group-width));
  scroll-snap-type: x mandatory;
  touch-action: pan-y pinch-zoom;
}
.songs { --group-width: 85vw; }
.episodes { --group-width: calc(90vw - 27px); }
.rail.dragging { scroll-snap-type: none; }
</style>
