import { useEffect } from "react";
import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useGiftStore, Phase } from "../store/useGiftStore.ts";
import { STAR_MESSAGES } from "../data";
import { StarGame } from "./StarGame.tsx";

const EASE = [0.22, 0.9, 0.3, 1] as const;

const HINTS: Record<Phase, { main: string; sub?: string } | null> = {
  closed: { main: "The ribbon is tied.", sub: "untie the ribbon" },
  untied: { main: "The ribbon is off.", sub: "lift the lid" },
  opening: null,
  open: { main: "Four little keepsakes — choose one to open." },
};

function Sprig() {
  return (
    <svg width="72" height="18" viewBox="0 0 72 18" fill="none" aria-hidden className="mx-auto">
      <path d="M6 12 C 22 4, 44 4, 66 10" stroke="#8b9a7d" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M18 8.6 C 21 5.4, 25 5.6, 26.4 8 C 24 10.4, 20 10.6, 18 8.6 Z" fill="#a8b39a" />
      <path d="M34 6.4 C 37 3.4, 41 3.8, 42 6.2 C 39.4 8.4, 35.6 8.4, 34 6.4 Z" fill="#8b9a7d" />
      <path d="M50 7 C 53 4.4, 56.6 5, 57.4 7.2 C 55 9.2, 51.4 9, 50 7 Z" fill="#a8b39a" />
      <circle cx="66" cy="10" r="2.6" fill="#e8c7cb" stroke="#722f40" strokeWidth="0.7" />
    </svg>
  );
}

function CloseButton({ label = "return it to the box" }: { label?: string }) {
  return (
    <button
      onClick={() => useGiftStore.getState().blur()}
      className="caps mt-5 inline-flex items-center gap-2 rounded-full border border-[#722f40]/35 px-4 py-2 text-[#722f40] transition-colors duration-200 hover:bg-[#722f40] hover:text-[#f7f0e3] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#722f40]/40"
    >
      <span aria-hidden>✕</span>
      {label}
    </button>
  );
}

function Card({
  children,
  className = "",
  rotate = 0,
}: {
  children: ReactNode;
  className?: string;
  rotate?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 26, rotate: rotate - 1.2 }}
      animate={{ opacity: 1, y: 0, rotate }}
      exit={{ opacity: 0, y: 18, rotate: rotate - 0.6 }}
      transition={{ duration: 0.55, ease: EASE }}
      className={`pointer-events-auto card-paper rounded-2xl border border-[#722f40]/15 ${className}`}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------ header + intro ----------------------------- */

function GiftIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8" />
      <path d="M12 8v13" />
      <path d="M12 8c-1.6-3.6-5.4-3.8-5.4-1.4C6.6 8 8.8 8 12 8Z" />
      <path d="M12 8c1.6-3.6 5.4-3.8 5.4-1.4C17.4 8 15.2 8 12 8Z" />
    </svg>
  );
}

function Header() {
  return (
    <div className="absolute inset-x-0 top-0 flex items-start justify-between px-5 pt-5 sm:px-14 sm:pt-6">
      <div className="flex items-center gap-2.5 text-[#722f40]">
        <GiftIcon />
        <p className="caps tracking-[0.22em] my-2">made with care</p>
      </div>
      <button
        onClick={() => useGiftStore.getState().reset()}
        className="pointer-events-auto font-display border-b border-[#722f40]/30 pb-1.5 text-lg italic text-[#8a4a58] transition-colors duration-200 hover:border-[#722f40] hover:text-[#722f40] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#722f40]/40"
      >
        Start again
      </button>
    </div>
  );
}

function Intro() {
  const show = useGiftStore((s) => s.phase === "closed" && s.focused === null);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="intro"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.7, ease: EASE }}
          className="absolute left-5 right-5 top-24 sm:left-[6.2rem] sm:right-auto sm:top-[17vh] sm:max-w-[30rem]"
        >
          <p className="caps tracking-[0.22em] text-[#722f40]">
            for you · a few things left unsaid
          </p>
          <h1 className="font-display mt-4 text-[2.5rem] font-light leading-[0.92] tracking-[-0.01em] text-[#722f40] sm:text-[5.6rem]">
            A little something, <em className="font-normal">tucked away.</em>
          </h1>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------------------------- hint --------------------------------- */

function Hint() {
  const phase = useGiftStore((s) => s.phase);
  const focused = useGiftStore((s) => s.focused);
  const hint = focused ? null : HINTS[phase];

  return (
    <div className="absolute inset-x-0 bottom-6 flex justify-center px-6 sm:px-20">
      <AnimatePresence mode="wait">
        {hint && (
          <motion.div
            key={hint.main}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="text-center"
          >
            <p className="font-display text-lg italic leading-tight text-[#5c4148] sm:text-xl md:text-2xl my-2">
              {hint.main}
            </p>
            {hint.sub && (
              <p className="caps pulse-soft mt-2 text-[#722f40]">{hint.sub}</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* --------------------------------- letter -------------------------------- */

function LetterPanel() {
  return (
    <div className="absolute inset-x-3 bottom-3 md:inset-x-auto md:right-8 md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:w-[25rem]">
      <Card className="panel-scroll max-h-[60vh] overflow-y-auto px-6 py-6 md:max-h-[80vh]" rotate={-0.6}>
        <p className="caps text-center text-[#a08b7a]">a quiet night of December</p>
        <p className="caps text-center text-[#a08b7a]">(scroll to read)</p>
        <div className="my-3">
          <Sprig />
        </div>
        <div className="font-hand space-y-4 text-[1.2rem] leading-[1.65] text-[#41343a]">
          <p>There is something I've wanted to tell you for a while.</p>
          <p>
            I've wondered more than once how to put it into words, whether I should say it at all, and whether I'd ever gather enough courage to do so. But eventually, I realized that I didn't want to keep not saying it.
          </p>
          <p>
            I'm no longer afraid of being honest about <strong>something that has meant so much to me</strong>. So, here I am, finally choosing honesty over hesitation.
          </p>
          <p>
            I know we've barely spoken. We shared a seat once, exchanged a few words, and crossed paths here and there. It's not as though we have years of memories together. And perhaps that's what makes this feeling a little difficult to explain. Somehow, through all those ordinary moments, you quietly became someone rather special to me.
          </p>
          <p>
            I still remember a certain rainy day when our eyes met. It was a fleeting moment, probably nothing extraordinary to anyone else. But I remember it, and somehow, little moments like that stayed with me.
          </p>
          <p>
            Your presence, the kindness you show, the cheerfulness you bring, your manners, your eyes, <strong>your beautiful smile</strong>. And all the little details that make you who you are. I noticed more than I ever found the words to say.
          </p>
          <p>
            Without knowing it, you became a muse of mine. You inspired me to create things I might never have made otherwise. You found your way into my art, my passing thoughts, and moments when I least expected to think of you. You slowly, quietly became my favorite thought. And all those butterflies? You probably never knew you were the reason behind them.
          </p>
          <p>
            There are still so many things I don't know about you. I may not know your favorite flowers or your favorite songs, but I'd genuinely like to. I'd be happy to know you beyond the few conversations and passing moments we've shared if life ever gives us the opportunity. 
          </p>
          <p>
            But for now, there's something I simply want you to know
          </p>
          <p>
            I love you.
          </p>
          <p>
            Not as a question, and not as an expectation. You don't have to say anything back. I don't want you to feel that there's an answer you're supposed to give. I just wanted to let you know, sincerely and without hiding behind my hesitation anymore.
          </p>
          <p>
            Whatever you feel, I genuinely wish you the best. <strong>I hope life is kind to you, that you find happiness in what you pursue, and that many wonderful things find their way to you.</strong>
          </p>
          <p>
            I'm glad I found the courage to tell you this. And I'm glad that you became someone who inspired me to create, to notice little things, and keep a few ordinary moments close.
          </p>
          <p>Sincerely.</p>
        </div>
        <div className="text-center">
          <CloseButton />
        </div>
      </Card>
    </div>
  );
}

/* -------------------------------- bouquet -------------------------------- */

function BouquetCaption() {
  return (
    <div className="absolute inset-x-0 bottom-6 flex justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 14 }}
        transition={{ duration: 0.5, ease: EASE }}
        className="pointer-events-auto card-paper flex max-w-xl items-center gap-4 rounded-full border border-[#722f40]/15 px-5 py-5"
      >
        
        <p className="font-hand text-center text-lg leading-snug text-[#41343a] sm:text-xl">
          Virtual flowers for you. Beyond all the feelings, simply because you deserve them.
        </p>
        <button
          onClick={() => useGiftStore.getState().blur()}
          aria-label="return the bouquet to the box"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#722f40]/35 text-sm text-[#722f40] transition-colors hover:bg-[#722f40] hover:text-[#f7f0e3]"
        >
          ✕
        </button>
      </motion.div>
    </div>
  );
}

/* ---------------------------------- jar ---------------------------------- */

function JarPanel() {
  const selected = useGiftStore((s) => s.selectedStar);
  const readStars = useGiftStore((s) => s.readStars);
  const total = STAR_MESSAGES.length;
  const read = readStars.length;
  const message = selected === null ? null : (STAR_MESSAGES[selected] ?? null);

  return (
    <div className="absolute inset-x-0 bottom-4 flex justify-center px-3 sm:px-6">
      <Card className="w-[min(34rem,calc(100vw-1.5rem))] px-5 py-5 text-center" rotate={0.5}>
        <p className="caps text-[#a08b7a]">the memory jar</p>

        {/* progress: how many notes are read, how many are left */}
        <div className="mt-3 flex flex-col items-center gap-2" aria-live="polite">
          <div className="flex items-center gap-1.5" aria-hidden>
            {STAR_MESSAGES.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
                  readStars.includes(i) ? "bg-[#722f40]" : "bg-[#722f40]/20"
                }`}
              />
            ))}
          </div>
          <p className="caps text-[#722f40]">
            {read} of {total} read
          </p>
        </div>

        <div className="mt-4 flex min-h-[4rem] items-center justify-center">
          <AnimatePresence mode="wait">
            {message === null ? (
              <motion.p
                key="hint"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
                className="font-display text-[0.98rem] italic text-[#7a665c]"
              >
                tap a star in the jar — each one holds things I noticed.
              </motion.p>
            ) : (
              <motion.div
                key={selected}
                initial={{ opacity: 0, y: 10, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.5, ease: EASE }}
                className="flex flex-col items-center"
              >
                <p className="font-hand max-w-[26rem] text-xl leading-snug text-[#41343a] sm:text-2xl">
                  “{message.text}”
                </p>
                <p className="font-display mt-3 text-[0.9rem] italic text-[#7a665c]">
                  {read === total ? "that was the last one." : "tap another star in the jar."}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div>
          <CloseButton label="close the jar" />
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------- star game ------------------------------- */

function StarsPanel() {
  return (
    <div className="absolute inset-x-3 bottom-3 md:inset-x-auto md:right-8 md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:w-[26rem]">
      <Card className="px-5 py-5 text-center" rotate={-0.5}>
        <p className="caps text-[#a08b7a]">catch the stars</p>
        <div className="mt-3">
          <StarGame />
        </div>
        <div>
          <CloseButton label="put the tin back" />
        </div>
      </Card>
    </div>
  );
}

/* -------------------------------- overlay -------------------------------- */

export function Overlays() {
  const focused = useGiftStore((s) => s.focused);
  const phase = useGiftStore((s) => s.phase);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") useGiftStore.getState().blur();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      <nav aria-label="Gift controls" className="gift-keyboard-controls pointer-events-auto">
        {phase === "closed" && <button onClick={() => useGiftStore.getState().untie()}>untie the ribbon</button>}
        {phase === "untied" && <button onClick={() => useGiftStore.getState().openBox()}>lift the lid</button>}
        {phase === "open" && !focused && (["letter", "bouquet", "jar", "stars"] as const).map((id) => <button key={id} onClick={() => useGiftStore.getState().focus(id)}>hold the {id}</button>)}
      </nav>
      <Header />
      <Intro />
      <Hint />

      {/* soft focus dim */}
      <AnimatePresence>
        {focused && (
          <motion.div
            key="dim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse at 50% 44%, rgba(46,28,32,0) 40%, rgba(46,28,32,0.36) 100%)",
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {focused === "letter" && <LetterPanel key="letter" />}
        {focused === "bouquet" && <BouquetCaption key="bouquet" />}
        {focused === "jar" && <JarPanel key="jar" />}
        {focused === "stars" && <StarsPanel key="stars" />}
      </AnimatePresence>

      {/* page-wide paper grain */}
      <div className="paper-grain absolute inset-0 opacity-[0.045] mix-blend-multiply" />
    </div>
  );
}