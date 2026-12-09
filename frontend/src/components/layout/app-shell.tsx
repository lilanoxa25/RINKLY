import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Bell,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Radar,
  Search,
  Settings,
  ShieldCheck,
  Snowflake,
  Trophy,
  UserCheck,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api, buildQuery } from "@/lib/api";
import { currentSeason, formatRelative, ROLE_LABELS } from "@/lib/format";
import { initials, cn } from "@/lib/utils";
import { PageTransition } from "@/components/shared/motion";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Separator,
} from "@/components/ui";
import { RinklyLogo } from "@/components/brand/logo";
import type { NotificationItem, Role, SearchResults } from "@/types";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  roles?: Role[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV: NavGroup[] = [
  {
    title: "Обзор",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/pulse", label: "RINKLY PULSE", icon: Radar },
    ],
  },
  {
    title: "Управление",
    items: [
      { to: "/teams", label: "Команды", icon: Users, roles: ["ADMIN", "COACH"] },
      { to: "/players", label: "Игроки", icon: UserRound },
      { to: "/coaches", label: "Тренеры", icon: ClipboardList, roles: ["ADMIN", "COACH"] },
    ],
  },
  {
    title: "Операции",
    items: [
      { to: "/schedule", label: "Расписание", icon: CalendarDays },
      { to: "/matches", label: "Матчи", icon: Trophy },
      { to: "/smart-ice", label: "SMART ICE", icon: Snowflake, roles: ["ADMIN", "COACH"] },
      { to: "/attendance", label: "Посещаемость", icon: UserCheck, roles: ["ADMIN", "COACH"] },
    ],
  },
  {
    title: "Аналитика",
    items: [
      { to: "/stats", label: "Статистика", icon: BarChart3 },
      { to: "/finance", label: "Финансы", icon: Wallet, roles: ["ADMIN"] },
      { to: "/reports", label: "Отчёты", icon: FileSpreadsheet, roles: ["ADMIN", "COACH"] },
    ],
  },
  {
    title: "Система",
    items: [{ to: "/settings", label: "Настройки", icon: Settings, roles: ["ADMIN"] }],
  },
];

function useVisibleNav() {
  const { role } = useAuth();
  return useMemo(
    () =>
      NAV.map((group) => ({
        ...group,
        items: group.items.filter(
          (item) => !item.roles || (role ? role === "OWNER" || item.roles.includes(role) : false),
        ),
      })).filter((group) => group.items.length > 0),
    [role],
  );
}

export function AppShell() {
  const { me } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[252px_1fr]">
      <div className="ambient-glow" aria-hidden />
      <Sidebar className="sticky top-0 hidden h-screen lg:flex" />
      <div className="flex min-h-screen flex-col">
        <Topbar
          onOpenMobile={() => setMobileOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
        />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
          <PageTransition pageKey={location.pathname}>
            <Outlet />
          </PageTransition>
        </main>
        <footer className="border-t border-border/60 px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-2 text-[11px] text-ink-dim sm:flex-row sm:items-center">
            <span>
              RINKLY © {new Date().getFullYear()} · Платформа управления хоккейным клубом
            </span>
            <span className="tabular">
              {me?.club.name} · сезон {currentSeason()}
              <ShieldCheck className="ml-1 inline size-3 text-success" /> защищённая сессия
            </span>
          </div>
        </footer>
      </div>

      <MobileNav open={mobileOpen} onOpenChange={setMobileOpen} />
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}

function Sidebar({ className }: { className?: string }) {
  const groups = useVisibleNav();
  const { me } = useAuth();

  return (
    <aside
      className={cn(
        "flex w-[252px] shrink-0 flex-col border-r border-border bg-[#080C11]/80",
        className,
      )}
    >
      <div className="flex h-16 items-center gap-2 border-b border-border/70 px-4">
        <Link to="/" aria-label="RINKLY — на главную">
          <RinklyLogo />
        </Link>
      </div>

      <div className="px-3 py-3">
        <Link
          to="/settings"
          className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface/60 px-3 py-2 transition-colors hover:bg-surface"
        >
          <span className="min-w-0">
            <span className="block truncate text-[12.5px] font-medium">{me?.club.name}</span>
            <span className="block text-[10.5px] uppercase tracking-[0.14em] text-ink-dim">
              {me?.club.city ?? "Хоккейный клуб"}
            </span>
          </span>
          <ChevronDown className="size-3.5 shrink-0 text-ink-dim" />
        </Link>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Основная навигация">
        {groups.map((group) => (
          <div key={group.title}>
            <p className="px-2 pb-1.5 text-[9.5px] font-semibold uppercase tracking-[0.2em] text-ink-dim/80">
              {group.title}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        "group relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
                        isActive
                          ? "bg-primary/10 text-foreground"
                          : "text-ink-soft hover:bg-secondary/70 hover:text-foreground",
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={cn(
                            "absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full transition-all",
                            isActive ? "bg-primary opacity-100" : "opacity-0",
                          )}
                          aria-hidden
                        />
                        <item.icon
                          className={cn(
                            "size-4 shrink-0 transition-colors",
                            isActive ? "text-primary" : "text-ink-dim group-hover:text-ink-soft",
                          )}
                        />
                        {item.label}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-border/70 p-3">
        <div className="flex items-center gap-2.5 rounded-md px-1 py-1">
          <Avatar className="size-8">
            {me?.user.avatarUrl ? <AvatarImage src={me.user.avatarUrl} alt="" /> : null}
            <AvatarFallback>{initials(me?.user.firstName, me?.user.lastName)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-medium">
              {me?.user.firstName} {me?.user.lastName}
            </p>
            <p className="text-[10.5px] text-ink-dim">
              {me ? ROLE_LABELS[me.membership.role] : ""}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}

function Topbar({
  onOpenMobile,
  onOpenSearch,
}: {
  onOpenMobile: () => void;
  onOpenSearch: () => void;
}) {
  const { me } = useAuth();
  const location = useLocation();
  const title = useMemo(() => {
    const flat = NAV.flatMap((group) => group.items);
    const exact = flat.find((item) => item.to === location.pathname);
    return exact?.label ?? (location.pathname === "/profile" ? "Профиль" : "RINKLY");
  }, [location.pathname]);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/70 bg-background/80 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div
        className="ice-line pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-60"
        aria-hidden
      />
      <Button
        variant="ghost"
        size="icon-sm"
        className="lg:hidden"
        onClick={onOpenMobile}
        aria-label="Открыть меню"
      >
        <Menu />
      </Button>

      <div className="min-w-0">
        <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-ink-dim">
          {me?.club.name}
        </p>
        <h2 className="truncate font-display text-[15px] font-semibold leading-tight">{title}</h2>
      </div>

      <button
        type="button"
        onClick={onOpenSearch}
        className="ml-auto hidden h-9 w-64 items-center gap-2 rounded-md border border-border bg-surface/50 px-3 text-left text-[12.5px] text-ink-dim transition-colors hover:bg-surface md:flex"
      >
        <Search className="size-3.5" />
        <span className="flex-1">Поиск по клубу…</span>
        <kbd className="tabular rounded border border-border bg-background px-1.5 py-0.5 text-[10px] text-ink-dim">
          ⌘K
        </kbd>
      </button>
      <Button
        variant="ghost"
        size="icon-sm"
        className="ml-auto md:ml-0"
        onClick={onOpenSearch}
        aria-label="Поиск"
      >
        <Search />
      </Button>

      <NotificationsMenu />
      <UserMenu />
    </header>
  );
}

function NotificationsMenu() {
  const { me } = useAuth();
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["notifications"],
    queryFn: () =>
      api<{ data: NotificationItem[]; unread: number }>("/notifications"),
    refetchInterval: 60_000,
  });
  const unread = data?.unread ?? 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="relative" aria-label="Уведомления">
          <Bell />
          {unread > 0 ? (
            <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[340px] p-0" align="end">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <p className="font-display text-[13px] font-semibold">Уведомления</p>
            <p className="text-[11px] text-ink-dim">
              {unread > 0 ? `${unread} непрочитанных` : "Нет новых"}
            </p>
          </div>
          {unread > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await api("/notifications/read-all", { method: "POST" });
                await queryClient.invalidateQueries({ queryKey: ["notifications"] });
              }}
            >
              Прочитать
            </Button>
          ) : null}
        </div>
        <div className="max-h-80 overflow-y-auto">
          {!data || data.data.length === 0 ? (
            <div className="px-4 py-8 text-center text-[12.5px] text-ink-dim">
              Уведомлений пока нет
            </div>
          ) : (
            data.data.slice(0, 6).map((item) => (
              <Link
                key={item.id}
                to={item.link ?? "/"}
                onClick={() => {
                  if (!item.read) {
                    void api(`/notifications/${item.id}/read`, { method: "POST" }).then(() =>
                      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
                    );
                  }
                }}
                className={cn(
                  "block border-b border-border/60 px-4 py-3 transition-colors last:border-0 hover:bg-surface/60",
                  !item.read && "bg-primary/[0.04]",
                )}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className={cn(
                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                      item.type === "danger"
                        ? "bg-destructive"
                        : item.type === "warning"
                          ? "bg-warning"
                          : item.type === "success"
                            ? "bg-success"
                            : "bg-primary",
                    )}
                  />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-medium leading-snug">{item.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11.5px] text-muted-foreground">
                      {item.message}
                    </p>
                    <p className="mt-1 text-[10.5px] text-ink-dim">{formatRelative(item.createdAt)}</p>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
        <div className="border-t border-border px-4 py-2.5">
          <p className="text-[10.5px] text-ink-dim">
            {me ? `Клуб: ${me.club.name}` : ""}
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function UserMenu() {
  const { me, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 rounded-md p-1 pr-1.5 transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Меню пользователя"
        >
          <Avatar className="size-8">
            {me?.user.avatarUrl ? <AvatarImage src={me.user.avatarUrl} alt="" /> : null}
            <AvatarFallback>{initials(me?.user.firstName, me?.user.lastName)}</AvatarFallback>
          </Avatar>
          <ChevronDown className="hidden size-3.5 text-ink-dim sm:block" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <span className="block text-[12.5px] font-medium normal-case tracking-normal text-foreground">
            {me?.user.firstName} {me?.user.lastName}
          </span>
          <span className="mt-0.5 block truncate text-[10.5px] font-normal normal-case tracking-normal text-ink-dim">
            {me?.user.email}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate("/profile")}>
          <UserRound />
          Профиль
        </DropdownMenuItem>
        {me && (me.membership.role === "OWNER" || me.membership.role === "ADMIN") ? (
          <DropdownMenuItem onClick={() => navigate("/settings")}>
            <Settings />
            Настройки клуба
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => void handleLogout()} className="text-destructive">
          <LogOut />
          Выйти
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MobileNav({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideClose
        className="!left-0 !top-0 h-full max-h-none w-[280px] !translate-x-0 !translate-y-0 gap-0 overflow-y-auto rounded-none rounded-r-xl border-y-0 border-l-0 p-0 data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left"
      >
        <DialogTitle className="sr-only">Навигация</DialogTitle>
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          <RinklyLogo compact />
          <Button variant="ghost" size="icon-sm" onClick={() => onOpenChange(false)} aria-label="Закрыть меню">
            <X />
          </Button>
        </div>
        <div className="p-3">
          <SidebarInner />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SidebarInner() {
  const groups = useVisibleNav();
  const { me } = useAuth();
  return (
    <div className="space-y-5">
      <div className="rounded-md border border-border bg-surface/60 px-3 py-2">
        <p className="truncate text-[12.5px] font-medium">{me?.club.name}</p>
        <p className="text-[10px] uppercase tracking-[0.14em] text-ink-dim">
          {me ? ROLE_LABELS[me.membership.role] : ""}
        </p>
      </div>
      {groups.map((group) => (
        <div key={group.title}>
          <p className="px-2 pb-1.5 text-[9.5px] font-semibold uppercase tracking-[0.2em] text-ink-dim">
            {group.title}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium",
                      isActive
                        ? "bg-primary/10 text-foreground"
                        : "text-ink-soft hover:bg-secondary",
                    )
                  }
                >
                  <item.icon className="size-4 text-ink-dim" />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [term, setTerm] = useState("");
  const [debounced, setDebounced] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(term.trim()), 250);
    return () => clearTimeout(timer);
  }, [term]);

  useEffect(() => {
    if (!open) setTerm("");
  }, [open]);

  const { data, isFetching } = useQuery({
    queryKey: ["search", debounced],
    queryFn: () => api<SearchResults>(`/search${buildQuery({ q: debounced })}`),
    enabled: open && debounced.length >= 2,
  });

  const hasResults =
    data &&
    (data.players.length > 0 ||
      data.teams.length > 0 ||
      data.coaches.length > 0 ||
      data.trainings.length > 0 ||
      data.matches.length > 0);

  function go(path: string) {
    onOpenChange(false);
    navigate(path);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl gap-0 overflow-hidden p-0" hideClose>
        <DialogTitle className="sr-only">Поиск по клубу</DialogTitle>
        <div className="flex items-center gap-2 border-b border-border px-4">
          <Search className="size-4 text-ink-dim" />
          <input
            autoFocus
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Игрок, команда, тренер, матч…"
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-dim"
          />
          <Badge variant="muted">ESC</Badge>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {debounced.length < 2 ? (
            <p className="px-3 py-6 text-center text-[12px] text-ink-dim">
              Введите минимум 2 символа для поиска
            </p>
          ) : isFetching && !data ? (
            <p className="px-3 py-6 text-center text-[12px] text-ink-dim">Поиск…</p>
          ) : !hasResults ? (
            <p className="px-3 py-6 text-center text-[12px] text-ink-dim">
              Ничего не найдено по запросу «{debounced}»
            </p>
          ) : (
            <div className="space-y-3">
              {data.players.length > 0 ? (
                <SearchGroup title="Игроки">
                  {data.players.map((player) => (
                    <SearchRow
                      key={player.id}
                      onClick={() => go("/players")}
                      icon={<UserRound className="size-4" />}
                      title={`${player.firstName} ${player.lastName}`}
                      meta={`${player.team?.name ?? "Без команды"} · #${player.jerseyNumber ?? "—"}`}
                    />
                  ))}
                </SearchGroup>
              ) : null}
              {data.teams.length > 0 ? (
                <SearchGroup title="Команды">
                  {data.teams.map((team) => (
                    <SearchRow
                      key={team.id}
                      onClick={() => go("/teams")}
                      icon={<Users className="size-4" />}
                      title={team.name}
                      meta={`${team._count.players} игроков`}
                    />
                  ))}
                </SearchGroup>
              ) : null}
              {data.coaches.length > 0 ? (
                <SearchGroup title="Тренеры">
                  {data.coaches.map((coach) => (
                    <SearchRow
                      key={coach.id}
                      onClick={() => go("/coaches")}
                      icon={<ClipboardList className="size-4" />}
                      title={`${coach.firstName} ${coach.lastName}`}
                      meta="Тренер"
                    />
                  ))}
                </SearchGroup>
              ) : null}
              {data.matches.length > 0 ? (
                <SearchGroup title="Матчи">
                  {data.matches.map((match) => (
                    <SearchRow
                      key={match.id}
                      onClick={() => go("/matches")}
                      icon={<Trophy className="size-4" />}
                      title={`vs ${match.opponent}`}
                      meta={formatRelative(match.startsAt)}
                    />
                  ))}
                </SearchGroup>
              ) : null}
            </div>
          )}
        </div>
        <Separator />
        <div className="flex items-center justify-between px-4 py-2 text-[10.5px] text-ink-dim">
          <span>Поиск по данным клуба</span>
          <span className="tabular">Ctrl / ⌘ + K</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SearchGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
        {title}
      </p>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function SearchRow({
  icon,
  title,
  meta,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  meta: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-secondary"
    >
      <span className="flex size-8 items-center justify-center rounded-md border border-border bg-card text-ink-dim">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12.5px] font-medium">{title}</span>
        <span className="block truncate text-[11px] text-ink-dim">{meta}</span>
      </span>
    </button>
  );
}
