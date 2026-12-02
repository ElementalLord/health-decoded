"use client";

import { animate, type JSAnimation } from "animejs";
import { useEffect, useRef } from "react";

import { prefersReducedMotion } from "@/features/marketing/components/landing-motion";
import styles from "./landing-storybook.module.css";

export type StorybookPage = {
  readonly image: string;
  readonly imageAlt: string;
  readonly name: string;
  readonly title: string;
  readonly line: string;
};

/**
 * An open book whose pages turn on their own, always forward and never back. Each leaf shows a
 * story's illustration on the front and a line from the next story on the back, so the book flips
 * through every story in turn and keeps going round.
 *
 * To keep turning forever without ever flipping a page backwards, a leaf that has finished turning
 * is carried round to the bottom of the right-hand pile once a newer leaf covers it on the left.
 * Both places are hidden at that moment, so nothing visibly moves.
 */
export function LandingStorybook({ pages }: { pages: readonly StorybookPage[] }) {
  const leafRefs = useRef<(HTMLDivElement | null)[]>([]);
  const floatRef = useRef<HTMLDivElement>(null);
  const castRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const leaves = leafRefs.current.filter((leaf): leaf is HTMLDivElement => leaf !== null);
    if (leaves.length === 0) return;
    const count = leaves.length;
    // `turn` is how far a leaf has turned (0 = flat on the right, 1 = flat on the left). `seq` is
    // its place in the reading order; it grows each time a leaf is carried round to the back.
    const state = leaves.map((_, index) => ({ turn: 0, seq: index }));
    let nextSeq = count;

    const render = () => {
      // Stacking depth comes from each leaf's rank in the reading order, so it stays small forever.
      const ranks = state.map((leaf) => state.filter((other) => other.seq < leaf.seq).length);
      let moving = 0;
      let movingTurn = 0;
      state.forEach(({ turn }, index) => {
        const leaf = leaves[index];
        if (!leaf) return;
        const arc = Math.sin(Math.PI * turn);
        // Each leaf gets its own depth in its pile, so two pages never sit at the same depth and
        // flicker; a turning page lifts a little higher while it moves.
        const rank = ranks[index] ?? 0;
        const depth = (turn > 0.5 ? rank : count - rank) * 0.8 + 1 + arc * 18;
        leaf.style.transform = `translateZ(${depth.toFixed(2)}px) rotateY(${(-180 * turn).toFixed(2)}deg)`;
        leaf.style.setProperty("--shade", (arc * 0.45).toFixed(3));
        if (arc > moving) {
          moving = arc;
          movingTurn = turn;
        }
      });
      // The page in motion throws a soft shadow across the page beneath it.
      if (castRef.current) {
        castRef.current.style.opacity = (moving * 0.45).toFixed(3);
        castRef.current.style.transform = movingTurn < 0.5 ? "translateX(100%)" : "none";
      }
    };

    render();
    // With too few leaves to hide a page while it is carried round, or with reduced motion, the
    // book simply stays open.
    if (prefersReducedMotion() || count < 3) return;

    const float = floatRef.current
      ? animate(floatRef.current, {
          y: [0, -6, 0],
          duration: 7000,
          ease: "inOutSine",
          loop: true,
        })
      : null;

    let timer: number | undefined;
    let turning: JSAnimation | null = null;
    let stopped = false;

    const turnNext = () => {
      if (stopped) return;
      // The next leaf in reading order that is still flat on the right.
      const leaf = state
        .filter((candidate) => candidate.turn < 0.01)
        .sort((a, b) => a.seq - b.seq)[0];
      if (!leaf) return;
      turning = animate(leaf, {
        turn: [0, 1],
        duration: 1500,
        ease: "inOutQuart",
        onUpdate: render,
        onComplete: () => {
          // Once two leaves lie on the left, the older one is hidden under the newer one, so it
          // can be carried round to the bottom of the right-hand pile without being seen.
          const turned = state
            .filter((candidate) => candidate.turn > 0.99)
            .sort((a, b) => a.seq - b.seq);
          const oldest = turned[0];
          if (turned.length >= 2 && oldest) {
            oldest.turn = 0;
            oldest.seq = nextSeq;
            nextSeq += 1;
          }
          render();
          timer = window.setTimeout(turnNext, 1900);
        },
      });
    };

    timer = window.setTimeout(turnNext, 1200);

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      turning?.pause();
      float?.revert();
    };
  }, []);

  return (
    <div
      aria-label="An animated storybook turning through the stories"
      className={styles.stage}
      role="img"
    >
      <div className={styles.floater} ref={floatRef}>
        <div className={styles.book}>
          <div className={styles.cover} aria-hidden="true" />
          <div className={styles.stackLeft} aria-hidden="true" />
          <div className={styles.stackRight} aria-hidden="true" />
          <span className={styles.ribbon} aria-hidden="true" />
          <div className={`${styles.page} ${styles.leftPage}`} aria-hidden="true">
            <p className={styles.kicker}>Health Decoded</p>
            <p className={styles.bookTitle}>Stories for the moments that matter</p>
            <span className={styles.flourish} />
          </div>
          <div className={`${styles.page} ${styles.rightPage}`} aria-hidden="true" />

          {pages.map((page, index) => (
            <div
              aria-hidden="true"
              className={styles.leaf}
              key={page.title}
              ref={(element) => {
                leafRefs.current[index] = element;
              }}
            >
              <div className={`${styles.face} ${styles.front}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt="" className={styles.art} src={page.image} />
                <p className={styles.caption}>
                  <span>{page.name}</span>
                  {page.title}
                </p>
              </div>
              <div className={`${styles.face} ${styles.back}`}>
                {/* This side faces the next story's picture, so it carries that story's opening
                    line. After the last story the book goes round to the first again. */}
                <p className={styles.kicker}>{pages[(index + 1) % pages.length]?.name}</p>
                <p className={styles.quote}>{pages[(index + 1) % pages.length]?.line}</p>
                <span className={styles.pageNumber}>{index * 2 + 2}</span>
              </div>
            </div>
          ))}
          <div className={styles.cast} aria-hidden="true" ref={castRef} />
          <div className={styles.gutter} aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
