import { createFileRoute } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { useState } from "react";

import {
  cardClass,
  eyebrowClass,
  LoadingCards,
  NoFamilyCard,
  PageHeader,
  PillLink,
  ProgressBar,
} from "@/components/homequest/shared";
import { Button } from "@/components/ui/button";
import { useHomeQuest } from "@/hooks/use-homequest";
import { cn } from "@/lib/utils";
import { homequestApi } from "@/services/homequestApi";
import { canSpin, SPIN_PRIZES, type SpinPrize } from "@/services/homequestLocal";

export const Route = createFileRoute("/spin")({
  head: () => ({
    meta: [
      { title: "Daily Mystery Spin — HomeQuest" },
      {
        name: "description",
        content: "Spin the wheel once a day for mystery bonus points or a fun bonus quest.",
      },
      { property: "og:title", content: "Daily Mystery Spin — HomeQuest" },
      {
        property: "og:description",
        content: "Spin the wheel once a day for mystery bonus points or a fun bonus quest.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SpinPage,
});

const SLICE = 360 / SPIN_PRIZES.length;
const SPIN_MS = 4200;
const SLICE_FILLS = ["var(--primary)", "var(--gold)", "var(--success)", "var(--gold)"];
const RIM_LIGHTS = SPIN_PRIZES.length * 2;

/** What can come up, with each prize's share of the wheel. */
const ODDS = (() => {
  const groups = new Map<string, { label: string; slices: number; bonus: boolean }>();
  for (const prize of SPIN_PRIZES) {
    const label = prize.bonusQuest ? "Bonus quest" : `+${prize.points} points`;
    const group = groups.get(label) ?? { label, slices: 0, bonus: prize.bonusQuest !== null };
    group.slices += 1;
    groups.set(label, group);
  }
  return [...groups.values()].sort((a, b) => b.slices - a.slices);
})();

function point(angle: number, radius: number): string {
  const rad = (angle * Math.PI) / 180;
  return `${(radius * Math.sin(rad)).toFixed(3)} ${(-radius * Math.cos(rad)).toFixed(3)}`;
}

function Wheel({ rotation, animate }: { rotation: number; animate: boolean }) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[19rem]">
      <svg
        viewBox="-104 -104 208 208"
        className="size-full"
        role="img"
        aria-label="Mystery prize wheel"
        style={{
          transform: `rotate(${rotation}deg)`,
          transition: animate ? `transform ${SPIN_MS}ms cubic-bezier(0.15, 0.8, 0.2, 1)` : "none",
        }}
      >
        <circle r="103" fill="var(--foreground)" />
        {SPIN_PRIZES.map((prize, i) => {
          const colored = i % 2 === 0;
          const fill = colored
            ? (SLICE_FILLS[(i / 2) % SLICE_FILLS.length] ?? "var(--card)")
            : "var(--card)";
          return (
            <g key={i}>
              <path
                d={`M0 0 L${point(i * SLICE, 93)} A93 93 0 0 1 ${point((i + 1) * SLICE, 93)} Z`}
                fill={fill}
                stroke="var(--foreground)"
                strokeWidth="1.5"
              />
              <text
                transform={`rotate(${i * SLICE + SLICE / 2 - 90}) translate(56 0)`}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={prize.bonusQuest ? 10 : 17}
                fontWeight="700"
                fontFamily="var(--font-display)"
                fill="var(--foreground)"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {prize.label}
              </text>
            </g>
          );
        })}
        {Array.from({ length: RIM_LIGHTS }, (_, i) => {
          const [x, y] = point((i * 360) / RIM_LIGHTS, 98).split(" ");
          return (
            <circle key={i} cx={x} cy={y} r="2.2" fill={i % 2 ? "var(--card)" : "var(--gold)"} />
          );
        })}
        <circle r="15" fill="var(--foreground)" />
        <circle r="7" fill="var(--gold)" />
      </svg>
      <svg
        viewBox="0 0 40 40"
        className="absolute -top-3 left-1/2 size-11 -translate-x-1/2"
        aria-hidden="true"
      >
        <path d="M20 36 6 8h28z" fill="var(--primary)" stroke="var(--card)" strokeWidth="3" />
      </svg>
    </div>
  );
}

function timeUntilTomorrow(now: Date): string {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const minutes = Math.max(1, Math.ceil((midnight.getTime() - now.getTime()) / 60_000));
  const h = String(Math.floor(minutes / 60)).padStart(2, "0");
  const m = String(minutes % 60).padStart(2, "0");
  return `${h}h ${m}m`;
}

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function SpinPage() {
  const { state, now, activeMember, act } = useHomeQuest();
  const [rotation, setRotation] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [win, setWin] = useState<{ memberId: string; name: string; prize: SpinPrize } | null>(null);

  async function handleSpin() {
    if (!activeMember || spinning) return;
    const { id, name } = activeMember;
    setWin(null);
    setSpinning(true);
    // The prize is decided by the API first; the household (and the points in the
    // header) only updates once the wheel has stopped, so the reveal is not spoiled.
    const res = await act(async () => {
      const spun = await homequestApi.spin(id);
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const landing = 360 - (spun.result.prizeIndex * SLICE + SLICE / 2);
      setAnimate(!reduced);
      setRotation((r) => r - (r % 360) + (reduced ? 0 : 360 * 5) + landing);
      await wait(reduced ? 150 : SPIN_MS);
      // Re-read the household so anything done while the wheel turned is kept.
      const latest = await homequestApi.loadHousehold().catch(() => spun);
      return { ...latest, result: spun.result };
    });
    setSpinning(false);
    if (res) setWin({ memberId: id, name, prize: res.result.prize });
  }

  const ready = activeMember && now ? canSpin(activeMember, now) : false;
  const shownWin = win && win.memberId === activeMember?.id ? win : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily mystery spin"
        subtitle="One spin per person each day. Win bonus points or a fun bonus quest."
      />

      {!state || !now ? (
        <LoadingCards count={2} />
      ) : state.members.length === 0 ? (
        <NoFamilyCard>The wheel needs someone to spin it.</NoFamilyCard>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <div className={cn(cardClass, "overflow-hidden")}>
            <div className="bg-tint-amber px-6 pt-9 pb-6">
              <Wheel rotation={rotation} animate={animate} />
            </div>

            <div className="space-y-4 border-t border-border p-5 text-center sm:p-6">
              <div aria-live="polite" className="flex min-h-28 flex-col justify-center">
                {spinning ? (
                  <p className="font-display text-2xl font-bold text-foreground">
                    Round and round…
                  </p>
                ) : shownWin ? (
                  <div
                    className={cn(
                      "animate-reveal-card rounded-2xl border p-5",
                      shownWin.prize.bonusQuest
                        ? "border-gold/50 bg-tint-amber"
                        : "border-success/30 bg-tint-sage",
                    )}
                  >
                    {shownWin.prize.bonusQuest ? (
                      <>
                        <p className={eyebrowClass}>{shownWin.name} landed on</p>
                        <p className="mt-1 font-display text-3xl font-bold text-gold-foreground">
                          Bonus quest!
                        </p>
                        <p className="mt-2 text-foreground">
                          "{shownWin.prize.bonusQuest}" is on {shownWin.name}'s board for 10 points.
                        </p>
                        <div className="mt-3 flex justify-center">
                          <PillLink to="/">See it on the board</PillLink>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className={eyebrowClass}>{shownWin.name} won</p>
                        <p className="mt-1 font-display text-5xl font-bold text-success-foreground tabular-nums">
                          +{shownWin.prize.points}
                        </p>
                        <p className="mt-1 text-foreground tabular-nums">
                          points, already added. New balance: {activeMember?.points ?? 0}.
                        </p>
                      </>
                    )}
                  </div>
                ) : !activeMember ? (
                  <p className="text-lg text-muted-foreground">
                    Pick a player in the bar above to unlock the wheel.
                  </p>
                ) : ready ? (
                  <p className="text-lg text-foreground">
                    <span aria-hidden="true">{activeMember.avatar}</span>{" "}
                    <span className="font-semibold">{activeMember.name}</span>, your spin is ready!
                  </p>
                ) : (
                  <div className="rounded-2xl bg-secondary p-5">
                    <p className="font-semibold text-foreground">
                      {activeMember.name} already spun today.
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      Next spin in{" "}
                      <span className="font-display text-xl font-bold text-foreground tabular-nums">
                        {timeUntilTomorrow(now)}
                      </span>
                    </p>
                  </div>
                )}
              </div>

              <Button
                className="h-14 w-full rounded-2xl bg-gold text-lg font-bold text-foreground hover:bg-gold/90"
                disabled={!ready || spinning}
                onClick={handleSpin}
              >
                <Sparkles className="size-5" aria-hidden="true" />
                {spinning
                  ? "Spinning…"
                  : ready || !activeMember
                    ? "Spin the wheel"
                    : "Come back tomorrow"}
              </Button>
            </div>
          </div>

          <aside className={cn(cardClass, "p-5")} aria-labelledby="odds-title">
            <h2 id="odds-title" className={eyebrowClass}>
              What's on the wheel
            </h2>
            <ul className="mt-4 space-y-3">
              {ODDS.map((entry) => (
                <li key={entry.label}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-semibold text-foreground tabular-nums">{entry.label}</p>
                    <p className="text-sm font-semibold text-muted-foreground tabular-nums">
                      {entry.slices} in {SPIN_PRIZES.length}
                    </p>
                  </div>
                  <ProgressBar
                    className="mt-1.5 h-1.5"
                    tone={entry.bonus ? "amber" : "sage"}
                    value={entry.slices}
                    max={SPIN_PRIZES.length}
                    label={`Chance of ${entry.label}`}
                  />
                </li>
              ))}
            </ul>
            <ul className="mt-5 space-y-2 border-t border-border pt-4 text-sm text-muted-foreground">
              <li>Every slice is equally likely.</li>
              <li>Points land in the spinner's balance straight away.</li>
              <li>A bonus quest goes on their board, worth 10 points.</li>
            </ul>
          </aside>
        </div>
      )}
    </div>
  );
}
