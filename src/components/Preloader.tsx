import { useEffect, useRef, useState } from "react";
import styled, { createGlobalStyle } from "styled-components";
import PieceD from "../img/dacari-wm-d.png";
import PieceMid from "../img/dacari-wm-mid.png";
import PieceI from "../img/dacari-wm-i.png";

// The di mark's centre, as a fraction of its viewBox ("-20 -24 134 134"):
// the shapes span x[8,86] y[4,90] → centre (47,47) → (0.50, 0.53).
const FX = 0.5;
const FY = 0.53;

/**
 * Page-open splash (once per session):
 *   0  the real dacari wordmark appears — three slices of the actual logo art
 *   1  the middle ("acar") vanishes while the "d" and "i" slide together
 *   2  the "di" resolves into the geometric mark (centred)
 *   3  that same mark flies to the hero's di slot while the backdrop clears
 *   4  it hands off to the hero's real mark (identical geometry) and unmounts
 *
 * The letters are real logo art (sliced wordmark), so the collapse is the
 * brand's own typeface — not a lookalike font. The hero mark stays hidden
 * (html[data-splash]) until the flyer lands, so the handoff is one continuous
 * mark. On narrow screens the flight is skipped; reduced-motion and repeat
 * views skip the splash entirely.
 */
export default function Preloader() {
  const [show, setShow] = useState(false);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState(0);
  const [box, setBox] = useState<{ left: number; top: number; size: number } | null>(
    null
  );
  const [fly, setFly] = useState("translate(0px, 0px) scale(1)");
  const [midW, setMidW] = useState<number | null>(null);
  const midRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const reduce = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    let seen = false;
    try {
      seen = sessionStorage.getItem("dacari_splash") === "1";
    } catch (e) {}
    if (reduce || seen) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const S = Math.min(180, vw * 0.34, vh * 0.32);
    setBox({ left: vw / 2 - FX * S, top: vh / 2 - FY * S, size: S });

    setShow(true);
    document.body.style.overflow = "hidden";
    document.documentElement.setAttribute("data-splash", "1");

    const timers: number[] = [];
    let started = false;

    // measure the middle slice, then collapse it on the next frame so the
    // max-width transition has a concrete start value (no lag)
    const collapse = () => {
      const el = midRef.current;
      setMidW(el ? el.offsetWidth : 300);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => setPhase(1))
      );
    };

    const flyToHero = () => {
      const hero = document.querySelector<HTMLElement>(".hero-mark");
      if (hero && vw > 860) {
        const r = hero.getBoundingClientRect();
        const dx = r.left + FX * r.width - vw / 2;
        const dy = r.top + FY * r.height - vh / 2;
        const s = r.width / S;
        setFly(
          `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${s.toFixed(3)})`
        );
      }
      setPhase(3);
    };

    const run = () => {
      if (started) return;
      started = true;
      timers.push(window.setTimeout(() => setReady(true), 40));
      timers.push(window.setTimeout(collapse, 1200)); // "acar" out, d+i together
      timers.push(window.setTimeout(() => setPhase(2), 2050)); // di → mark
      timers.push(window.setTimeout(flyToHero, 2750)); // mark flies to hero
      timers.push(
        window.setTimeout(() => {
          document.documentElement.removeAttribute("data-splash");
          setPhase(4);
        }, 3500)
      );
      timers.push(
        window.setTimeout(() => {
          try {
            sessionStorage.setItem("dacari_splash", "1");
          } catch (e) {}
          setShow(false);
          document.body.style.overflow = "";
        }, 3950)
      );
    };

    // start once the logo slices have decoded, so nothing flashes in
    const srcs = [PieceD, PieceMid, PieceI];
    let loaded = 0;
    const tick = () => {
      if (++loaded >= srcs.length) run();
    };
    srcs.forEach((src) => {
      const im = new Image();
      im.onload = tick;
      im.onerror = tick;
      im.src = src;
      if (im.complete) tick();
    });
    timers.push(window.setTimeout(run, 700)); // safety net

    return () => {
      timers.forEach((t) => clearTimeout(t));
      document.body.style.overflow = "";
      document.documentElement.removeAttribute("data-splash");
    };
  }, []);

  if (!show) return null;

  return (
    <>
      <SplashGlobal />
      <Overlay
        className={phase >= 3 ? "clear" : ""}
        data-phase={phase}
        data-ready={ready ? "1" : "0"}
        aria-hidden="true"
      >
        <div className="word-stage">
          <div className="wm">
            <span className="pc">
              <img src={PieceD} alt="" draggable={false} />
            </span>
            <span
              className="pc mid"
              ref={midRef}
              style={midW != null ? { maxWidth: midW } : undefined}
            >
              <img src={PieceMid} alt="" draggable={false} />
            </span>
            <span className="pc">
              <img src={PieceI} alt="" draggable={false} />
            </span>
          </div>
        </div>

        {box && (
          <div
            className="flyer"
            style={{
              left: box.left,
              top: box.top,
              width: box.size,
              height: box.size,
              transform: fly,
            }}
          >
            <svg className="mark" viewBox="-20 -24 134 134" overflow="visible">
              <path
                className="pd"
                fill="#ECEAE4"
                d="M56 42 H32 A24 24 0 0 0 32 90 H56 Z"
              />
              <rect className="pi" fill="#ECEAE4" x="62" y="28" width="24" height="62" />
              <rect className="cur" fill="#C8F23C" x="62" y="4" width="24" height="18" />
            </svg>
          </div>
        )}
      </Overlay>
    </>
  );
}

/* Keep the hero's own mark invisible until the flyer lands on its slot. */
const SplashGlobal = createGlobalStyle`
  .hero-mark { transition: opacity 0.35s ease; }
  html[data-splash] .hero-mark { opacity: 0 !important; }
`;

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 9999;
  background-color: var(--void);
  transition: background-color 0.6s ease;

  &.clear {
    background-color: transparent;
    pointer-events: none;
  }

  /* ---- centred wordmark, built from real logo slices ---- */
  .word-stage {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
  }
  .wm {
    display: inline-flex;
    align-items: center;
    height: clamp(84px, 13vh, 118px);
    opacity: 0;
    transform: translateY(8px);
    transition: opacity 0.5s ease, transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
  }
  &[data-ready="1"] .wm {
    opacity: 1;
    transform: none;
  }
  .pc {
    height: 100%;
    display: block;
    overflow: hidden;
    flex: 0 0 auto;
  }
  .pc img {
    height: 100%;
    width: auto;
    display: block;
  }
  .pc.mid {
    transition: max-width 0.7s cubic-bezier(0.65, 0, 0.35, 1), opacity 0.45s ease;
  }
  &[data-phase="1"] .pc.mid,
  &[data-phase="2"] .pc.mid,
  &[data-phase="3"] .pc.mid,
  &[data-phase="4"] .pc.mid {
    max-width: 0 !important;
    opacity: 0;
  }
  /* once the di has formed, the real letters give way to the mark */
  &[data-phase="2"] .wm,
  &[data-phase="3"] .wm,
  &[data-phase="4"] .wm {
    opacity: 0;
  }

  /* ---- the flying di mark ---- */
  .flyer {
    position: fixed;
    transform-origin: 50% 53%;
    transition: transform 0.75s cubic-bezier(0.5, 0, 0.2, 1);
    will-change: transform;
  }
  &[data-phase="4"] .flyer {
    opacity: 0;
    transition: transform 0.75s cubic-bezier(0.5, 0, 0.2, 1), opacity 0.3s ease;
  }
  .mark {
    width: 100%;
    height: 100%;
    display: block;
    overflow: visible;
    opacity: 0;
    transform: scale(0.72);
    transition: opacity 0.5s ease,
      transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1);
  }
  &[data-phase="2"] .mark,
  &[data-phase="3"] .mark,
  &[data-phase="4"] .mark {
    opacity: 1;
    transform: none;
  }
  &[data-phase="2"] .cur,
  &[data-phase="3"] .cur {
    animation: cur-blink 1s steps(1) 0.9s infinite;
  }

  @keyframes cur-blink {
    50% {
      opacity: 0;
    }
  }
`;
