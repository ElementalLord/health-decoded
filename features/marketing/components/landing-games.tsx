"use client";

import { animate, stagger, type JSAnimation } from "animejs";
import { ArrowDown } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { prefersReducedMotion } from "@/features/marketing/components/landing-motion";
import { sketchStyles } from "@/features/marketing/components/landing-sketch";
import { cn } from "@/lib/utils";

type GameId = "myth" | "label" | "explain";

type Game = {
  readonly id: GameId;
  readonly title: ReactNode;
  readonly heading: string;
  readonly body: string;
  readonly visual: ReactNode;
};

const games: readonly Game[] = [
  {
    id: "myth",
    title: (
      <>
        Myth Buster
        <br />
        Demo
      </>
    ),
    heading: "Test what you've heard",
    body: "After a diagnosis, everyone has advice. Check these claims against the ADA and CDC.",
    visual: (
      <span className="flex flex-wrap justify-center gap-2" aria-hidden="true">
        {["Myth", "Fact", "It depends"].map((label) => (
          <span
            className="rounded-[8px] border border-[#d9cabd] bg-[#fffdf8] px-3 py-1 text-xs font-semibold text-[#6b5b52]"
            key={label}
          >
            {label}
          </span>
        ))}
      </span>
    ),
  },
  {
    id: "label",
    title: (
      <>
        Decode the
        <br />
        Label Demo
      </>
    ),
    heading: "Read labels with confidence",
    body: "Nutrition labels are easier once you know where to look.",
    visual: (
      <span
        aria-hidden="true"
        className="mx-auto grid w-40 gap-1 border-2 border-[#382c26] bg-[#fffdf8] p-2 text-left text-[10px] leading-tight text-[#382c26]"
      >
        <span className="border-b-4 border-[#382c26] pb-0.5 font-serif-display text-sm font-bold">
          Nutrition Facts
        </span>
        <span className="flex justify-between border-b border-[#382c26]/40">
          <b>Total Carbohydrate</b> <span>15g</span>
        </span>
        <span className="flex justify-between border-b border-[#382c26]/40 pl-2">
          <span>Total Sugars</span> <span>12g</span>
        </span>
        <span className="flex justify-between pl-4">
          <span>Added Sugars</span> <span>9g</span>
        </span>
      </span>
    ),
  },
  {
    id: "explain",
    title: (
      <>
        Explain it
        <br />
        Back Demo
      </>
    ),
    heading: "Put it in your own words",
    body: "Test your knowledge with our AI, with custom feedback for every response.",
    visual: (
      <span aria-hidden="true" className="mx-auto grid w-44 gap-2 text-left text-[11px]">
        <span className="rounded-[12px] rounded-bl-sm bg-[#fffdf8] px-3 py-2 text-[#6b5b52] shadow-sm">
          Blood glucose is the sugar in your blood…
        </span>
        <span className="ml-auto rounded-[12px] rounded-br-sm bg-[#6f947a] px-3 py-2 font-semibold text-[#fffaf3]">
          You got the idea.
        </span>
      </span>
    ),
  },
];

/** Stops every animation in the list, and forgets them. */
function stopAll(running: JSAnimation[]) {
  running.splice(0).forEach((animation) => animation.pause());
}

export function LandingGames({ demos }: { demos: Record<GameId, ReactNode> }) {
  const [openId, setOpenId] = useState<GameId | null>(null);
  // The demo that is actually on screen. During a swap it lags behind `openId` until the old demo
  // has faded out, so the panel never shows two demos or an empty gap.
  const [shownId, setShownId] = useState<GameId | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Partial<Record<GameId, HTMLButtonElement | null>>>({});
  // The demo the visitor chose last, readable straight away so fast clicks never use stale state.
  const targetRef = useRef<GameId | null>(null);
  const shownRef = useRef<GameId | null>(null);
  // Everything currently animating in the panel, so the next click can stop it before starting.
  const running = useRef<JSAnimation[]>([]).current;
  // The height the next "grow" starts from: 0 when opening, the old height when swapping.
  const growFromRef = useRef(0);
  // Lets a callback from an interrupted transition recognise that it is out of date.
  const tokenRef = useRef(0);

  useEffect(() => () => stopAll(running), [running]);

  const transitionTo = (next: GameId | null) => {
    const panel = panelRef.current;
    const content = contentRef.current;
    const token = (tokenRef.current += 1);
    const shown = shownRef.current;
    stopAll(running);

    if (!panel || prefersReducedMotion()) {
      if (panel) panel.style.height = next ? "auto" : "0px";
      growFromRef.current = 0;
      setShownId(next);
      return;
    }

    // Wherever the panel is right now (possibly halfway through an earlier animation) is where
    // the next movement starts from, so nothing ever jumps.
    const from = panel.getBoundingClientRect().height;
    const stillCurrent = () => tokenRef.current === token;

    if (next === shown) {
      if (next === null || !content) return;
      // Chosen again while its swap or close was still under way: bring it back.
      panel.style.height = `${from}px`;
      running.push(
        animate(content, { opacity: 1, duration: 200, ease: "outQuad" }),
        animate(panel, {
          height: content.offsetHeight,
          duration: 350,
          ease: "outExpo",
          onComplete: () => {
            if (stillCurrent()) panel.style.height = "auto";
          },
        }),
      );
      return;
    }

    if (shown === null) {
      growFromRef.current = 0;
      setShownId(next);
      return;
    }

    panel.style.height = `${from}px`;
    if (next === null) {
      // Close: fade the demo while the panel folds away.
      if (content) running.push(animate(content, { opacity: 0, duration: 220, ease: "outQuad" }));
      running.push(
        animate(panel, {
          height: 0,
          duration: 520,
          ease: "inOutQuart",
          onComplete: () => {
            if (stillCurrent()) setShownId(null);
          },
        }),
      );
      return;
    }

    // Swap: fade the old demo out, then the panel resizes straight to the new demo's height.
    growFromRef.current = from;
    if (!content) {
      setShownId(next);
      return;
    }
    running.push(
      animate(content, {
        opacity: 0,
        duration: 160,
        ease: "outQuad",
        onComplete: () => {
          if (stillCurrent()) setShownId(next);
        },
      }),
    );
  };

  // Whenever a new demo appears: grow (or resize) the panel to fit it, then bring in its pieces.
  useLayoutEffect(() => {
    shownRef.current = shownId;
    const panel = panelRef.current;
    const content = contentRef.current;
    if (!panel) return;
    if (!shownId || !content) {
      panel.style.height = "0px";
      return;
    }
    if (prefersReducedMotion()) {
      panel.style.height = "auto";
      return;
    }

    const token = tokenRef.current;
    const from = growFromRef.current;
    growFromRef.current = 0;
    const target = content.offsetHeight;
    const pieces = Array.from(content.querySelectorAll<HTMLElement>(":scope > * > *"));
    // Hidden before the first paint, so nothing flashes at full strength and then fades in.
    pieces.forEach((piece) => {
      piece.style.opacity = "0";
    });

    panel.style.height = `${from}px`;
    running.push(
      animate(panel, {
        height: target,
        duration: from === 0 ? 650 : 420,
        ease: "outExpo",
        onComplete: () => {
          if (tokenRef.current === token) panel.style.height = "auto";
        },
      }),
      animate(pieces, {
        opacity: [0, 1],
        y: [24, 0],
        duration: 700,
        delay: stagger(80, { start: 100 }),
        ease: "outExpo",
      }),
    );

    // Only when opening from closed: bring the panel into view if it opens below the fold.
    if (from === 0) {
      const top = panel.getBoundingClientRect().top;
      if (top > window.innerHeight * 0.75) {
        window.scrollBy({ top: top - window.innerHeight * 0.3, behavior: "smooth" });
      }
    }
  }, [shownId, running]);

  const choose = (id: GameId) => {
    const card = cardRefs.current[id];
    if (card && !prefersReducedMotion()) {
      animate(card, { scale: [1, 0.96, 1], duration: 420, ease: "outBack" });
    }
    const next = targetRef.current === id ? null : id;
    targetRef.current = next;
    setOpenId(next);
    transitionTo(next);
  };

  return (
    <div>
      <ul
        className="grid gap-10 md:grid-cols-[1fr_1.25fr_1fr] md:gap-8"
        data-reveal="up"
        data-reveal-stagger=""
      >
        {games.map((game) => {
          const isOpen = game.id === openId;
          return (
            <li className="flex flex-col" key={game.id}>
              <button
                aria-controls="landing-game-panel"
                aria-expanded={isOpen}
                className={cn(
                  sketchStyles.sketchFrame,
                  "group flex min-h-60 flex-col items-center justify-center gap-5 px-5 py-8 text-center transition-[background-color,translate] duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c97860] focus-visible:ring-offset-4 md:min-h-[19rem]",
                  isOpen && "bg-[#f4ede4]",
                )}
                onClick={() => choose(game.id)}
                ref={(element) => {
                  cardRefs.current[game.id] = element;
                }}
                type="button"
              >
                <span className="font-serif-display text-3xl leading-tight text-[#382c26] sm:text-4xl">
                  {game.title}
                </span>
                {game.visual}
                <span
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 rounded-[12px] px-5 text-base font-semibold shadow-[0_2px_0_#211814] transition-colors duration-300",
                    isOpen
                      ? "bg-[#fffaf3] text-[#382c26] ring-1 ring-[#382c26]"
                      : "bg-[#382c26] text-[#fffaf3] group-hover:bg-[#4b3931]",
                  )}
                >
                  {isOpen ? "Close demo" : "Try it"}
                  <ArrowDown
                    aria-hidden="true"
                    className={cn(
                      "size-4 transition-transform duration-500",
                      isOpen && "rotate-180",
                    )}
                  />
                </span>
              </button>
              <div className="mt-5 text-center">
                <h3 className="font-serif-display text-2xl text-[#382c26]">{game.heading}</h3>
                <p className="mx-auto mt-2 max-w-xs leading-7 text-[#6b5b52]">{game.body}</p>
              </div>
            </li>
          );
        })}
      </ul>

      <div
        className="scroll-mt-28 overflow-hidden"
        id="landing-game-panel"
        ref={panelRef}
        style={{ height: 0 }}
      >
        {shownId ? (
          <div className="pt-10" key={shownId} ref={contentRef}>
            {demos[shownId]}
          </div>
        ) : null}
      </div>
    </div>
  );
}
