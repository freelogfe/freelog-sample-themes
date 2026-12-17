import type { AudioEntry } from "@/api/shengyu";

export interface HomeActions {
  play: (item: AudioEntry) => void;
  authorize: (item: AudioEntry) => void;
  collect: (item: AudioEntry) => void;
  queue: (item: AudioEntry) => void;
}

export interface HomeLayout extends HomeActions {
  sections: {
    key: string;
    title: string;
    mode: string;
    path: string;
    grid: string;
    items: AudioEntry[];
  }[];
  showEmpty: boolean;
  expanded: boolean;
}
