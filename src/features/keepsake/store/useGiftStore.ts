import { create } from "zustand";

export type Phase = "closed" | "untied" | "opening" | "open";
export type KeepsakeId = "letter" | "bouquet" | "jar" | "stars";

interface GiftState {
  ready: boolean;
  sceneReady: boolean;
  setSceneReady: () => void;
  phase: Phase;
  focused: KeepsakeId | null;
  selectedStar: number | null;
  /** Indices of the stars (notes) the visitor has already opened. */
  readStars: number[];
  /** True once the star-catching game has been won (the tin on the table glows). */
  starsWon: boolean;
  setReady: () => void;
  untie: () => void;
  openBox: () => void;
  finishOpen: () => void;
  focus: (id: KeepsakeId) => void;
  blur: () => void;
  selectStar: (index: number | null) => void;
  setStarsWon: () => void;
  reset: () => void;
}

export const useGiftStore = create<GiftState>((set, get) => ({
  ready: false,
  sceneReady: false,
  setSceneReady: () => set({ sceneReady: true }),
  phase: "closed",
  focused: null,
  selectedStar: null,
  readStars: [],
  starsWon: false,
  setReady: () => set({ ready: true }),
  untie: () => {
    if (get().phase === "closed") set({ phase: "untied" });
  },
  openBox: () => {
    if (get().phase === "untied") set({ phase: "opening" });
  },
  finishOpen: () => {
    if (get().phase === "opening" || get().phase === "untied") set({ phase: "open" });
  },
  focus: (id) => {
    const s = get();
    if (s.phase === "open" && s.focused === null) set({ focused: id });
  },
  blur: () => {
    set({ focused: null, selectedStar: null });
  },
  selectStar: (index) =>
    set((st) => ({
      selectedStar: index,
      readStars: index === null || st.readStars.includes(index) ? st.readStars : [...st.readStars, index],
    })),
  reset: () => {
    set({ phase: "closed", focused: null, selectedStar: null, readStars: [], starsWon: false });
  },
  setStarsWon: () => set({ starsWon: true }),
}));