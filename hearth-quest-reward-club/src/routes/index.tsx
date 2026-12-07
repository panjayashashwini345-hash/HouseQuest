import { createFileRoute } from "@tanstack/react-router";
import { Check, Flame, Gift, Plus, Shuffle, Sparkles, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";

import {
  cardClass,
  chipClass,
  EmptyCard,
  eyebrowClass,
  LoadingCards,
  NoFamilyCard,
  PageHeader,
  PillLink,
  ProgressBar,
  StreakBadge,
} from "@/components/homequest/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useHomeQuest } from "@/hooks/use-homequest";
import { cn } from "@/lib/utils";
import { homequestApi } from "@/services/homequestApi";
import {
  canSpin,
  currentStreak,
  DIFFICULTY_POINTS,
  earnsStreakBonus,
  isDoneToday,
  type Chore,
  type Difficulty,
  type Member,
  type Reward,
} from "@/services/homequestLocal";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Quest Board — HomeQuest" },
      {
        name: "description",
        content: "Today's household quests: complete chores, earn points and keep your streak.",
      },
      { property: "og:title", content: "Quest Board — HomeQuest" },
      {
        property: "og:description",
        content: "Today's household quests: complete chores, earn points and keep your streak.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QuestsPage,
});

const DIFFICULTIES: { value: Difficulty; label: string; className: string }[] = [
  { value: "quick", label: "Quick", className: "bg-tint-sage text-success-foreground" },
  { value: "medium", label: "Medium", className: "bg-tint-amber text-gold-foreground" },
  { value: "big", label: "Big", className: "bg-tint-coral text-primary" },
];

function QuestsPage() {
  const { state, now, activeMember, act } = useHomeQuest();
  const [drawnId, setDrawnId] = useState<string | null>(null);

  if (!state || !now) {
    return (
      <div className="space-y-6">
        <PageHeader title="Today's quests" subtitle="Loading your board…" />
        <LoadingCards count={4} />
      </div>
    );
  }

  const visible = state.chores.filter(
    (c) =>
      !activeMember ||
      !c.assigneeId ||
      c.assigneeId === activeMember.id ||
      (isDoneToday(c, now) && c.completion?.memberId === activeMember.id),
  );
  const open = visible.filter((c) => !isDoneToday(c, now));
  const done = visible.filter((c) => isDoneToday(c, now));

  async function complete(chore: Chore, member: Member) {
    const res = await act(() => homequestApi.completeChore(chore.id, member.id));
    if (!res) return;
    const { awarded, bonus, streak } = res.result;
    setDrawnId(null);
    toast.success(`+${awarded} points for ${member.name}!`, {
      description:
        bonus > 0
          ? `Includes a +${bonus} streak bonus. ${streak} days in a row!`
          : `"${chore.title}" is done.`,
    });
  }

  async function undo(chore: Chore) {
    const res = await act(() => homequestApi.undoChore(chore.id));
    if (res) toast(`"${chore.title}" is back on the board.`);
  }

  async function pickForMe() {
    const res = await act(() => homequestApi.drawQuest(activeMember?.id ?? null));
    if (!res) return;
    if (!res.result) {
      toast("Nothing left to pick. The board is clear!");
      return;
    }
    setDrawnId(res.result.id);
    toast(`How about: ${res.result.title}?`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Today's quests"
        subtitle={
          activeMember ? `${activeMember.name}'s board for today` : "The whole household's board"
        }
      >
        <Button
          variant="outline"
          className="h-11 rounded-full bg-card px-5"
          onClick={pickForMe}
          disabled={open.length === 0}
        >
          <Shuffle aria-hidden="true" />
          Pick one for me
        </Button>
        <NewQuestDialog />
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          {visible.length > 0 && (
            <div className={cn(cardClass, "p-4 sm:p-5")}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold text-foreground">
                  {open.length === 0 ? "Board cleared!" : "Today's progress"}
                </p>
                <p className="text-sm font-semibold text-success-foreground tabular-nums">
                  {done.length} of {visible.length} done
                </p>
              </div>
              <ProgressBar
                className="mt-3"
                tone="sage"
                value={done.length}
                max={visible.length}
                label="Quests done today"
              />
            </div>
          )}

          {state.members.length === 0 && (
            <NoFamilyCard>Quests need someone to do them.</NoFamilyCard>
          )}

          {visible.length === 0 ? (
            <EmptyCard emoji="🗺️" title="The quest board is empty">
              Tap "New quest" to add the first chore.
            </EmptyCard>
          ) : (
            <div className="space-y-8">
              <section aria-labelledby="open-quests" className="space-y-3">
                <h2 id="open-quests" className={eyebrowClass}>
                  To do · <span className="tabular-nums">{open.length}</span>
                </h2>
                {open.length === 0 ? (
                  <EmptyCard emoji="🎉" title="All done for today!">
                    Every quest is complete. Time for a reward.
                  </EmptyCard>
                ) : (
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {open.map((chore) => (
                      <li key={chore.id}>
                        <QuestCard
                          chore={chore}
                          members={state.members}
                          activeMember={activeMember}
                          now={now}
                          highlighted={chore.id === drawnId}
                          onComplete={(member) => complete(chore, member)}
                          onRemove={() => act(() => homequestApi.removeChore(chore.id))}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {done.length > 0 && (
                <section aria-labelledby="done-quests" className="space-y-3">
                  <h2 id="done-quests" className={eyebrowClass}>
                    Completed today · <span className="tabular-nums">{done.length}</span>
                  </h2>
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {done.map((chore) => (
                      <li key={chore.id}>
                        <DoneCard
                          chore={chore}
                          members={state.members}
                          onUndo={() => undo(chore)}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>

        {state.members.length > 0 && (
          <aside aria-label="Player summary" className="space-y-4 lg:sticky lg:top-40">
            {activeMember ? (
              <PlayerCard member={activeMember} rewards={state.rewards} now={now} />
            ) : (
              <Leaderboard members={state.members} now={now} />
            )}
          </aside>
        )}
      </div>
    </div>
  );
}

function PlayerCard({ member, rewards, now }: { member: Member; rewards: Reward[]; now: Date }) {
  const streak = currentStreak(member, now);
  const sorted = [...rewards].sort((a, b) => a.cost - b.cost);
  const goal = sorted.find((r) => r.cost > member.points) ?? null;
  const ready = sorted.filter((r) => r.cost <= member.points).length;
  const spinReady = canSpin(member, now);

  return (
    <div className={cn(cardClass, "overflow-hidden")}>
      <div className="flex items-center gap-4 bg-tint-coral p-5">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-card text-4xl">
          {member.avatar}
        </span>
        <div className="min-w-0">
          <p className={eyebrowClass}>Playing now</p>
          <p className="truncate font-display text-2xl font-bold text-foreground">{member.name}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 divide-x divide-border border-y border-border">
        <div className="p-4">
          <p className="font-display text-3xl font-bold text-foreground tabular-nums">
            {member.points}
          </p>
          <p className="text-xs font-medium text-muted-foreground">points to spend</p>
        </div>
        <div className="p-4">
          <p className="flex items-center gap-1.5 font-display text-3xl font-bold text-gold-foreground tabular-nums">
            <Flame className="size-6" aria-hidden="true" />
            {streak}
          </p>
          <p className="text-xs font-medium text-muted-foreground">
            day streak{earnsStreakBonus(member, now) ? " · bonus on" : ""}
          </p>
        </div>
      </div>
      <div className="space-y-4 p-5">
        {rewards.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No rewards in the shop yet. Add one to give {member.name} a goal.
          </p>
        ) : goal ? (
          <div>
            <p className={eyebrowClass}>Next reward</p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="min-w-0 truncate font-semibold text-foreground">
                <span aria-hidden="true">{goal.icon}</span> {goal.title}
              </p>
              <p className="shrink-0 text-sm font-semibold text-primary tabular-nums">
                {member.points} / {goal.cost}
              </p>
            </div>
            <ProgressBar
              className="mt-2"
              value={member.points}
              max={goal.cost}
              label={`Progress toward ${goal.title}`}
            />
            <p className="mt-2 text-sm text-muted-foreground tabular-nums">
              {goal.cost - member.points} more points to go
              {ready > 0 ? ` · ${ready} ready now` : ""}
            </p>
          </div>
        ) : (
          <p className="rounded-xl bg-tint-sage p-3 text-sm font-semibold text-success-foreground">
            {member.name} can afford everything in the shop!
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <PillLink to="/rewards">
            <Gift className="size-4" aria-hidden="true" />
            Shop
          </PillLink>
          <PillLink to="/spin">
            <Sparkles className="size-4 text-gold-foreground" aria-hidden="true" />
            {spinReady ? "Spin is ready" : "Spun today"}
          </PillLink>
        </div>
      </div>
    </div>
  );
}

function Leaderboard({ members, now }: { members: Member[]; now: Date }) {
  const ranked = [...members].sort((a, b) => b.points - a.points);
  const top = Math.max(1, ranked[0]?.points ?? 0);
  return (
    <div className={cn(cardClass, "p-5")}>
      <p className={eyebrowClass}>Household standings</p>
      <ol className="mt-4 space-y-4">
        {ranked.map((m, i) => {
          const streak = currentStreak(m, now);
          return (
            <li key={m.id}>
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-xl">
                  {m.avatar}
                </span>
                <p className="flex min-w-0 items-center gap-2 font-semibold text-foreground">
                  <span className="truncate">
                    <span className="text-muted-foreground tabular-nums">{i + 1}.</span> {m.name}
                  </span>
                  {streak > 0 && <StreakBadge days={streak} />}
                </p>
                <p className="font-display font-bold text-foreground tabular-nums">
                  {m.points} <span className="text-xs font-medium text-muted-foreground">pts</span>
                </p>
              </div>
              <ProgressBar
                className="mt-2 h-1.5"
                tone={i === 0 ? "amber" : "coral"}
                value={m.points}
                max={top}
                label={`${m.name}'s points`}
              />
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-sm text-muted-foreground">
        Pick a player in the bar above to see their goals.
      </p>
    </div>
  );
}

function DifficultyTag({ difficulty }: { difficulty: Difficulty }) {
  const info = DIFFICULTIES.find((d) => d.value === difficulty);
  return (
    <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", info?.className)}>
      {info?.label}
    </span>
  );
}

function QuestCard({
  chore,
  members,
  activeMember,
  now,
  highlighted,
  onComplete,
  onRemove,
}: {
  chore: Chore;
  members: Member[];
  activeMember: Member | null;
  now: Date;
  highlighted: boolean;
  onComplete: (member: Member) => void;
  onRemove: () => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const assignee = members.find((m) => m.id === chore.assigneeId) ?? null;
  const doer = assignee ?? activeMember;
  const bonusOn = doer !== null && chore.streakBonus > 0 && earnsStreakBonus(doer, now);

  return (
    <article
      className={cn(
        cardClass,
        "flex h-full flex-col gap-4 p-4 transition-shadow sm:p-5",
        highlighted && "animate-quest-pop border-gold ring-3 ring-gold/30",
      )}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h3 className="text-lg leading-snug font-semibold text-foreground">{chore.title}</h3>
        <span className="rounded-full bg-tint-coral px-3 py-1 font-display text-base font-bold text-primary tabular-nums">
          +{chore.points} <span className="text-xs font-semibold">pts</span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <DifficultyTag difficulty={chore.difficulty} />
        {chore.streakBonus > 0 && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold tabular-nums",
              bonusOn
                ? "bg-gold text-foreground"
                : "border border-dashed border-gold/60 text-gold-foreground",
            )}
          >
            <Flame className="size-3" aria-hidden="true" />+{chore.streakBonus}{" "}
            {bonusOn ? "streak bonus on" : "on a streak"}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        {assignee ? (
          <>
            <span className="flex size-7 items-center justify-center rounded-full bg-secondary text-base">
              {assignee.avatar}
            </span>
            <span>
              For <span className="font-semibold text-foreground">{assignee.name}</span>
            </span>
          </>
        ) : (
          <>
            <span className="flex -space-x-2" aria-hidden="true">
              {members.slice(0, 4).map((m) => (
                <span
                  key={m.id}
                  className="flex size-7 items-center justify-center rounded-full border-2 border-card bg-secondary text-sm"
                >
                  {m.avatar}
                </span>
              ))}
            </span>
            <span>Anyone can do it</span>
          </>
        )}
      </div>

      {choosing && (
        <div className="rounded-xl bg-secondary p-3">
          <p className="mb-2 text-sm font-semibold text-foreground">Who did it?</p>
          <div className="flex flex-wrap gap-2">
            {members.map((member) => (
              <button
                key={member.id}
                type="button"
                className={chipClass(false)}
                onClick={() => {
                  setChoosing(false);
                  onComplete(member);
                }}
              >
                <span aria-hidden="true">{member.avatar}</span>
                {member.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-auto flex gap-2">
        <Button
          className="h-12 min-w-0 flex-1 rounded-xl text-base font-semibold"
          disabled={members.length === 0}
          onClick={() => (doer ? onComplete(doer) : setChoosing((v) => !v))}
        >
          <Check aria-hidden="true" />
          <span className="truncate">{doer ? `Complete as ${doer.name}` : "Complete quest"}</span>
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="size-12 rounded-xl text-muted-foreground"
          aria-label={`Remove ${chore.title}`}
          onClick={onRemove}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </article>
  );
}

function DoneCard({
  chore,
  members,
  onUndo,
}: {
  chore: Chore;
  members: Member[];
  onUndo: () => void;
}) {
  const completion = chore.completion;
  const member = members.find((m) => m.id === completion?.memberId);
  return (
    <article className="animate-celebrate grid h-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-success/30 bg-tint-sage p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-success text-primary-foreground">
        <Check className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h3 className="truncate text-base font-semibold text-foreground line-through decoration-success/60">
          {chore.title}
        </h3>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm font-medium text-success-foreground tabular-nums">
          <span>{member ? `${member.avatar} ${member.name}` : "Someone"}</span>
          <span className="rounded-full bg-card px-2 py-0.5 text-xs font-bold">
            +{completion?.awarded ?? 0} pts
          </span>
          {completion && completion.bonus > 0 && (
            <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-gold-foreground">
              <Flame className="size-3" aria-hidden="true" />+{completion.bonus} streak
            </span>
          )}
        </p>
      </div>
      <Button
        variant="outline"
        className="h-11 rounded-xl bg-card"
        aria-label={`Undo ${chore.title}`}
        onClick={onUndo}
      >
        <Undo2 aria-hidden="true" />
        Undo
      </Button>
    </article>
  );
}

function NewQuestDialog() {
  const { state, act } = useHomeQuest();
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("quick");
  const [points, setPoints] = useState(String(DIFFICULTY_POINTS.quick));
  const [streakBonus, setStreakBonus] = useState("2");
  const [assigneeId, setAssigneeId] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const res = await act(() =>
      homequestApi.addChore({
        title,
        difficulty,
        points: Number(points),
        streakBonus: Number(streakBonus),
        assigneeId,
      }),
    );
    if (!res) return;
    setTitle("");
    setIsOpen(false);
    toast.success("Quest added to the board.");
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button className="h-11 rounded-full px-5 font-semibold">
          <Plus aria-hidden="true" />
          New quest
        </Button>
      </DialogTrigger>
      <DialogContent className="rounded-2xl">
        <DialogHeader>
          <DialogTitle>New quest</DialogTitle>
          <DialogDescription>Add a chore and decide what it's worth.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="quest-title">Quest name</Label>
            <Input
              id="quest-title"
              className="h-11"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Feed the cat"
              maxLength={60}
              required
            />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Size</p>
            <div role="group" aria-label="Size" className="flex flex-wrap gap-2">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  aria-pressed={difficulty === d.value}
                  className={chipClass(difficulty === d.value)}
                  onClick={() => {
                    setDifficulty(d.value);
                    setPoints(String(DIFFICULTY_POINTS[d.value]));
                  }}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="quest-points">Points</Label>
              <Input
                id="quest-points"
                className="h-11 tabular-nums"
                type="number"
                inputMode="numeric"
                min={1}
                max={500}
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="quest-bonus">Streak bonus</Label>
              <Input
                id="quest-bonus"
                className="h-11 tabular-nums"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={streakBonus}
                onChange={(e) => setStreakBonus(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Who is it for?</p>
            <div role="group" aria-label="Who is it for?" className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={assigneeId === null}
                className={chipClass(assigneeId === null)}
                onClick={() => setAssigneeId(null)}
              >
                Anyone
              </button>
              {state?.members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={assigneeId === m.id}
                  className={chipClass(assigneeId === m.id)}
                  onClick={() => setAssigneeId(m.id)}
                >
                  <span aria-hidden="true">{m.avatar}</span>
                  {m.name}
                </button>
              ))}
            </div>
          </div>
          <Button type="submit" className="h-12 w-full rounded-xl text-base font-semibold">
            Add quest
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
