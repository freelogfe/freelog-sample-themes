<script setup lang="ts">
import { onDeactivated, ref } from "vue";

const props = defineProps<{ value: string; disabled: boolean }>();
const emit = defineEmits<{ change: [value: string] }>();
const sheet = ref<HTMLDialogElement>();
const options = [
  { value: "updateDate:-1", label: "最新发布" },
  { value: "updateDate:1", label: "最早发布" }
];
function choose(value: string) {
  sheet.value?.close();
  if (!props.disabled && props.value !== value) emit("change", value);
}
onDeactivated(() => sheet.value?.close());
</script>

<template>
  <div class="sort">
    <button class="trigger" :disabled="disabled" aria-haspopup="dialog" @click="sheet?.showModal()">
      <i class="freelog fl-icon-a-shunxubofang1" :class="{ reverse: value === 'updateDate:1' }" aria-hidden="true" />
      {{ options.find(option => option.value === value)?.label }}
    </button>
    <dialog ref="sheet" aria-label="排序方式" @click.self="sheet?.close()">
      <button v-for="option in options" :key="option.value" class="option"
        :aria-pressed="option.value === value" @click="choose(option.value)">
        <i class="freelog fl-icon-a-shunxubofang1" :class="{ reverse: option.value === 'updateDate:1' }" aria-hidden="true" />
        {{ option.label }}
        <svg v-if="option.value === value" class="check" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M.5 8l7 7 12-10" />
        </svg>
      </button>
      <button class="cancel" @click="sheet?.close()">取消</button>
    </dialog>
  </div>
</template>

<style scoped>
.sort button { display: flex; padding: 0; align-items: center; gap: 5px; font: 400 16px/20px Inter, sans-serif; background: transparent; }
.sort .freelog { width: 16px; font-size: 16px; line-height: 16px; color: inherit; }
.reverse { transform: scaleY(-1); }
dialog { width: 100%; max-width: none; margin: auto 0 0; padding: 0 0 env(safe-area-inset-bottom); border: 0; background: var(--sy-bg); color: var(--sy-text); }
dialog::backdrop { background: rgb(0 0 0 / 40%); }
.sort .option { position: relative; width: calc(100% - 40px); margin: 0 20px; justify-content: center; gap: 10px; height: 100px; }
.option + .option, .cancel { border-top: 1px solid var(--sy-border); }
.option[aria-pressed="true"] { color: var(--sy-brand); }
.check { position: absolute; right: 10px; width: 20px; height: 20px; fill: none; stroke: currentColor; }
.sort .cancel { width: 100%; height: 70px; justify-content: center; font-size: 14px; }
</style>
