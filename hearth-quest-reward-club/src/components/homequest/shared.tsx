import { Link } from "@tanstack/react-router";
import { Flame, UserPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, FormEvent, ReactNode } from "react";
import { toast } from "sonner";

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
import { AVATARS, currentStreak, type Member } from "@/services/homequestLocal";

export const cardClass = "rounded-2xl border border-border bg-card shadow-soft";

/** Small uppercase label above a group of cards or controls. */
export const eyebrowClass = "text-xs font-semibold tracking-wider text-muted-foreground uppercase";

export const chipClass = (selected: boolean) =>
  cn(
    "press inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-semibold",
    selected
      ? "border-primary bg-tint-coral text-primary"
      : "border-border bg-card text-foreground hover:bg-secondary",
  );

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold text-foreground sm:text-4xl">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground tabular-nums sm:text-base">{subtitle}</p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function LoadingCards({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={cn(cardClass, "h-24 animate-pulse bg-secondary")} />
      ))}
    </div>
  );
}

export function EmptyCard({
  emoji,
  title,
  children,
}: {
  emoji: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-10 text-center">
      <div
        className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-tint-amber text-3xl"
        aria-hidden="true"
      >
        {emoji}
      </div>
      <h2 className="mt-4 text-lg font-semibold text-foreground">{title}</h2>
      {children && <div className="mt-2 text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

const TONES = {
  coral: { track: "bg-tint-coral", fill: "bg-primary" },
  sage: { track: "bg-tint-sage", fill: "bg-success" },
  amber: { track: "bg-tint-amber", fill: "bg-gold" },
} as const;

/** Smoothly animated bar toward a goal. */
export function ProgressBar({
  value,
  max,
  tone = "coral",
  label,
  className,
}: {
  value: number;
  max: number;
  tone?: keyof typeof TONES;
  label: string;
  className?: string;
}) {
  const percent = max <= 0 ? 0 : Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      className={cn("h-2.5 overflow-hidden rounded-full", TONES[tone].track, className)}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none",
          TONES[tone].fill,
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export function StreakBadge({ days, className }: { days: number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-tint-amber px-2 py-0.5 text-xs font-semibold text-gold-foreground tabular-nums",
        className,
      )}
    >
      <Flame className="size-3" aria-hidden="true" />
      {days}
      <span className="sr-only"> day streak</span>
    </span>
  );
}

export function AvatarPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (avatar: string) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Avatar</p>
      <div role="group" aria-label="Avatar" className="grid grid-cols-6 gap-2">
        {AVATARS.map((a) => (
          <button
            key={a}
            type="button"
            aria-pressed={value === a}
            aria-label={`Avatar ${a}`}
            onClick={() => onChange(a)}
            className={cn(
              "press flex aspect-square cursor-pointer items-center justify-center rounded-xl border text-2xl",
              value === a
                ? "border-primary bg-tint-coral"
                : "border-border bg-card hover:bg-secondary",
            )}
          >
            {a}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Name + avatar fields for a new family member; the new person joins through the API. */
export function AddMemberForm({ onAdded, idPrefix }: { onAdded?: () => void; idPrefix: string }) {
  const { act } = useHomeQuest();
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState(AVATARS[0] ?? "🦊");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const res = await act(() => homequestApi.joinRoom({ name, avatar }));
    if (!res) return;
    toast.success(`${name.trim()} joined the household!`);
    setName("");
    onAdded?.();
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-name`}>Name</Label>
        <Input
          id={`${idPrefix}-name`}
          className="h-11"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name"
          maxLength={30}
          required
        />
      </div>
      <AvatarPicker value={avatar} onChange={setAvatar} />
      <Button type="submit" className="h-12 w-full rounded-xl text-base font-semibold">
        <UserPlus aria-hidden="true" />
        Add to household
      </Button>
    </form>
  );
}

export function AddMemberDialog({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="rounded-2xl">
        <DialogHeader>
          <DialogTitle>Add a family member</DialogTitle>
          <DialogDescription>They start at 0 points and can play right away.</DialogDescription>
        </DialogHeader>
        <AddMemberForm idPrefix="quick-member" onAdded={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

/** Shown while nobody has joined: add someone, or try the optional sample household. */
export function NoFamilyCard({
  children,
  showAddButton = true,
}: {
  children?: ReactNode;
  showAddButton?: boolean;
}) {
  const { act } = useHomeQuest();

  async function loadSample() {
    const res = await act(() => homequestApi.loadSample());
    if (res) toast.success("Sample household loaded. Change or remove anything you like.");
  }

  return (
    <EmptyCard emoji="👋" title="Add your family first">
      {children}
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {showAddButton && (
          <AddMemberDialog>
            <Button className="h-11 rounded-full px-5 font-semibold">
              <UserPlus aria-hidden="true" />
              Add a family member
            </Button>
          </AddMemberDialog>
        )}
        <Button variant="outline" className="h-11 rounded-full px-5" onClick={loadSample}>
          Load sample household
        </Button>
      </div>
    </EmptyCard>
  );
}

/** Reports the latest change of a number for a moment, so it can be celebrated. */
function usePointChange(points: number) {
  const previous = useRef(points);
  const [change, setChange] = useState<{ amount: number; key: number } | null>(null);

  useEffect(() => {
    if (points === previous.current) return;
    const amount = points - previous.current;
    previous.current = points;
    setChange((old) => ({ amount, key: (old?.key ?? 0) + 1 }));
    const timer = window.setTimeout(() => setChange(null), 1600);
    return () => window.clearTimeout(timer);
  }, [points]);

  return change;
}

function MemberPill({
  member,
  streak,
  selected,
  onSelect,
}: {
  member: Member;
  streak: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const change = usePointChange(member.points);
  const gained = (change?.amount ?? 0) > 0;

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "press relative inline-flex h-14 shrink-0 cursor-pointer items-center gap-2.5 rounded-full border py-1 pr-4 pl-1.5 text-sm font-semibold",
        selected
          ? "border-primary bg-tint-coral shadow-soft"
          : "border-border bg-card hover:bg-secondary",
      )}
    >
      <span
        key={`avatar-${change?.key ?? 0}`}
        style={{ "--flash": gained ? "var(--success)" : "var(--primary)" } as CSSProperties}
        className={cn(
          "flex size-11 items-center justify-center rounded-full text-2xl",
          selected ? "bg-card" : "bg-secondary",
          change && "animate-highlight-flash",
        )}
        aria-hidden="true"
      >
        {member.avatar}
      </span>
      <span className="text-left leading-tight">
        <span className={cn("block", selected ? "text-primary" : "text-foreground")}>
          {member.name}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground tabular-nums">
          <span className="min-w-[4ch]">{member.points} pts</span>
          {streak > 0 && <StreakBadge days={streak} className="px-1.5 py-0" />}
        </span>
      </span>
      {change && (
        <span
          key={`burst-${change.key}`}
          className={cn(
            "animate-point-burst pointer-events-none absolute -top-2 right-2 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums shadow-soft",
            gained ? "bg-success text-primary-foreground" : "bg-primary text-primary-foreground",
          )}
        >
          {gained ? "+" : "−"}
          {Math.abs(change.amount)}
        </span>
      )}
    </button>
  );
}

/** Header strip of family members: switches who is playing, with live points and streaks. */
export function MemberSwitcher() {
  const { state, now, activeMemberId, setActiveMemberId } = useHomeQuest();

  if (!state || !now) {
    return (
      <div className="flex gap-2 py-3" role="status" aria-label="Loading family">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-14 w-32 animate-pulse rounded-full bg-secondary" />
        ))}
      </div>
    );
  }

  if (state.members.length === 0) {
    return (
      <p className="py-3 text-sm text-muted-foreground">
        Nobody has joined yet. Add your first family member to start playing.
      </p>
    );
  }

  return (
    <div
      role="group"
      aria-label="Who's playing?"
      className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pt-3 pb-3"
    >
      <button
        type="button"
        aria-pressed={activeMemberId === null}
        onClick={() => setActiveMemberId(null)}
        className={cn(chipClass(activeMemberId === null), "h-14 px-5")}
      >
        Everyone
      </button>
      {state.members.map((member) => (
        <MemberPill
          key={member.id}
          member={member}
          streak={currentStreak(member, now)}
          selected={member.id === activeMemberId}
          onSelect={() => setActiveMemberId(member.id)}
        />
      ))}
    </div>
  );
}

/** Text link styled as a quiet pill, for cross-links between views. */
export function PillLink({
  to,
  children,
}: {
  to: "/" | "/rewards" | "/spin" | "/family";
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="press inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-secondary"
    >
      {children}
    </Link>
  );
}
