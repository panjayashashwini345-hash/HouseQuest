import { Link } from "@tanstack/react-router";
import { Gift, ListChecks, Sparkles, UserPlus, Users } from "lucide-react";
import type { ReactNode } from "react";

import { AddMemberDialog, MemberSwitcher } from "@/components/homequest/shared";
import { Button } from "@/components/ui/button";
import { useHomeQuest } from "@/hooks/use-homequest";

const NAV = [
  { to: "/", label: "Quests", icon: ListChecks },
  { to: "/rewards", label: "Shop", icon: Gift },
  { to: "/spin", label: "Spin", icon: Sparkles },
  { to: "/family", label: "Family", icon: Users },
] as const;

function Logo() {
  return (
    <Link to="/" className="press flex shrink-0 items-center gap-2.5">
      <svg viewBox="0 0 64 64" className="size-9 shrink-0" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="var(--primary)" />
        <path d="M32 14 12 31h6v19h11V38h6v12h11V31h6z" fill="var(--primary-foreground)" />
        <path d="m47 8 1.8 4.2L53 14l-4.2 1.8L47 20l-1.8-4.2L41 14l4.2-1.8z" fill="var(--gold)" />
      </svg>
      <span className="font-display text-xl font-bold text-foreground">HomeQuest</span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { mode } = useHomeQuest();

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex h-16 items-center justify-between gap-3">
            <Logo />
            <nav
              aria-label="Main"
              className="hidden items-center gap-1 rounded-full border border-border bg-card p-1 md:flex"
            >
              {NAV.map(({ to, label, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  activeOptions={{ exact: true }}
                  className="press flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold text-muted-foreground hover:text-foreground"
                  activeProps={{
                    className: "bg-tint-coral text-primary hover:text-primary",
                  }}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {label}
                </Link>
              ))}
            </nav>
            <AddMemberDialog>
              <Button variant="outline" className="h-10 rounded-full bg-card px-4 font-semibold">
                <UserPlus aria-hidden="true" />
                Add member
              </Button>
            </AddMemberDialog>
          </div>
          <MemberSwitcher />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 md:pb-16">
        {children}
        {mode === "demo" && (
          <p className="mt-10 text-center text-xs text-muted-foreground">
            Saved on this device until your household server answers.
          </p>
        )}
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 px-2">
          {NAV.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: true }}
              className="group press flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted-foreground"
              activeProps={{ className: "text-primary" }}
            >
              <span className="flex h-8 w-14 items-center justify-center rounded-full transition-colors group-data-[status=active]:bg-tint-coral">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              {label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
