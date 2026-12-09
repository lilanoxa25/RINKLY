import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Activity,
  ArrowDownUp,
  Dna,
  Edit3,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  UserRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api, ApiError, buildQuery } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  formatDate,
  formatNumber,
  POSITION_LABELS,
  STATUS_LABELS,
} from "@/lib/format";
import { initials } from "@/lib/utils";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  FormField,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  statusVariant,
} from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Pagination } from "@/components/shared/pagination";
import { PageSkeleton, TableSkeleton } from "@/components/shared/chart-card";
import type { ListResponse, PlayerDetail, PlayerListItem, Team } from "@/types";

const playerSchema = z.object({
  firstName: z.string().min(2, "Минимум 2 символа"),
  lastName: z.string().min(2, "Минимум 2 символа"),
  birthDate: z.string().min(1, "Укажите дату рождения"),
  jerseyNumber: z.string().optional(),
  position: z.enum(["GOALIE", "DEFENSE", "FORWARD"]),
  status: z.enum(["ACTIVE", "INJURED", "INACTIVE"]),
  teamId: z.string().optional(),
  heightCm: z.string().optional(),
  weightKg: z.string().optional(),
  shoots: z.enum(["LEFT", "RIGHT", "none"]).optional(),
  nationality: z.string().optional(),
  photoUrl: z.string().optional(),
  bio: z.string().optional(),
});

type PlayerForm = z.infer<typeof playerSchema>;

export function PlayersPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole("ADMIN", "COACH");
  const canDelete = hasRole("ADMIN");
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [teamId, setTeamId] = useState("");
  const [position, setPosition] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("lastName");
  const [dir, setDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PlayerListItem | null>(null);
  const [deleting, setDeleting] = useState<PlayerListItem | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["players", { search, teamId, position, status, sort, dir, page }],
    queryFn: () =>
      api<ListResponse<PlayerListItem>>(
        `/players${buildQuery({
          search,
          teamId,
          status,
          sort,
          dir,
          page,
          pageSize: 20,
        })}`,
      ),
  });

  const { data: teams } = useQuery({
    queryKey: ["teams", "options"],
    queryFn: () => api<ListResponse<Team>>("/teams?pageSize=100"),
  });

  const filtered = (data?.data ?? []).filter((player) =>
    position ? player.position === position : true,
  );

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await api(`/players/${deleting.id}`, { method: "DELETE" });
      toast.success("Игрок удалён");
      setDeleting(null);
      await queryClient.invalidateQueries({ queryKey: ["players"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось удалить игрока");
    } finally {
      setDeleteLoading(false);
    }
  }

  function toggleSort(column: "lastName" | "jersey" | "birthDate") {
    if (sort === column) {
      setDir(dir === "asc" ? "desc" : "asc");
    } else {
      setSort(column);
      setDir("asc");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Игроки"
        description="Единая картотека клуба: профили, амплуа, игровые номера и статистика."
        actions={
          canEdit ? (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus />
              Добавить игрока
            </Button>
          ) : null
        }
      />

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative w-full lg:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-dim" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Имя или фамилия…"
            className="pl-8"
            aria-label="Поиск игроков"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex">
          <Select
            value={teamId || "all"}
            onValueChange={(value) => {
              setTeamId(value === "all" ? "" : value);
              setPage(1);
            }}
          >
            <SelectTrigger className="lg:w-40">
              <SelectValue placeholder="Команда" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все команды</SelectItem>
              {(teams?.data ?? []).map((team) => (
                <SelectItem key={team.id} value={team.id}>
                  {team.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={position || "all"}
            onValueChange={(value) => {
              setPosition(value === "all" ? "" : value);
              setPage(1);
            }}
          >
            <SelectTrigger className="lg:w-36">
              <SelectValue placeholder="Амплуа" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все амплуа</SelectItem>
              <SelectItem value="GOALIE">Вратари</SelectItem>
              <SelectItem value="DEFENSE">Защитники</SelectItem>
              <SelectItem value="FORWARD">Нападающие</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={status || "all"}
            onValueChange={(value) => {
              setStatus(value === "all" ? "" : value);
              setPage(1);
            }}
          >
            <SelectTrigger className="lg:w-36">
              <SelectValue placeholder="Статус" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все статусы</SelectItem>
              <SelectItem value="ACTIVE">В строю</SelectItem>
              <SelectItem value="INJURED">Травма</SelectItem>
              <SelectItem value="INACTIVE">Не активен</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            onClick={() => {
              setSearch("");
              setTeamId("");
              setPosition("");
              setStatus("");
              setPage(1);
            }}
            disabled={!search && !teamId && !position && !status}
          >
            Сбросить
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-border bg-card p-2">
          <TableSkeleton />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<UserRound />}
          title="Игроки не найдены"
          description="Измените фильтры или добавьте нового игрока в клуб."
          action={
            canEdit ? (
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus /> Добавить игрока
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => toggleSort("lastName")}
                    className="inline-flex items-center gap-1 uppercase tracking-[0.12em] hover:text-foreground"
                  >
                    Игрок <ArrowDownUp className="size-3" />
                  </button>
                </TableHead>
                <TableHead className="hidden md:table-cell">Команда</TableHead>
                <TableHead>Амплуа</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Возраст</TableHead>
                <TableHead className="text-right">И</TableHead>
                <TableHead className="text-right">Г</TableHead>
                <TableHead className="text-right">П</TableHead>
                <TableHead className="text-right">О</TableHead>
                <TableHead className="hidden text-right lg:table-cell">Штр</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((player) => (
                <TableRow key={player.id} className="cursor-pointer" onClick={() => setProfileId(player.id)}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <Avatar className="size-8">
                        {player.photoUrl ? <AvatarImage src={player.photoUrl} alt="" /> : null}
                        <AvatarFallback>{initials(player.firstName, player.lastName)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 font-medium">
                          <span className="truncate">
                            {player.lastName} {player.firstName}
                          </span>
                          <span className="tabular text-[10.5px] text-ink-dim">
                            #{player.jerseyNumber ?? "—"}
                          </span>
                        </p>
                        <p className="text-[10.5px] text-ink-dim md:hidden">
                          {player.team?.name ?? "Без команды"}
                        </p>
                      </div>
                      {player.status !== "ACTIVE" ? (
                        <Badge variant={statusVariant(player.status)} className="hidden sm:inline-flex">
                          {STATUS_LABELS[player.status]}
                        </Badge>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {player.team ? (
                      <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-soft">
                        <span
                          className="size-1.5 rounded-full"
                          style={{ backgroundColor: player.team.color ?? "#4CC2FF" }}
                        />
                        {player.team.name}
                      </span>
                    ) : (
                      <span className="text-[12px] text-ink-dim">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="text-[12px] text-ink-soft">{POSITION_LABELS[player.position]}</span>
                  </TableCell>
                  <TableCell className="tabular hidden text-right text-[12px] text-ink-soft sm:table-cell">
                    {player.age}
                  </TableCell>
                  <TableCell className="tabular text-right">{player.stats.games}</TableCell>
                  <TableCell className="tabular text-right">{player.stats.goals}</TableCell>
                  <TableCell className="tabular text-right">{player.stats.assists}</TableCell>
                  <TableCell className="tabular text-right font-semibold text-primary">
                    {player.stats.points}
                  </TableCell>
                  <TableCell className="tabular hidden text-right text-ink-soft lg:table-cell">
                    {player.stats.penaltyMinutes}
                  </TableCell>
                  <TableCell>
                    {canEdit ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Действия с игроком"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
                          <DropdownMenuItem onClick={() => setProfileId(player.id)}>
                            <UserRound /> Профиль
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setEditing(player);
                              setFormOpen(true);
                            }}
                          >
                            <Edit3 /> Редактировать
                          </DropdownMenuItem>
                          {canDelete ? (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem className="text-destructive" onClick={() => setDeleting(player)}>
                                <Trash2 /> Удалить
                              </DropdownMenuItem>
                            </>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="px-3 pb-3">
            <Pagination meta={data?.meta} onPageChange={setPage} />
          </div>
        </div>
      )}

      <PlayerFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        player={editing}
        teams={teams?.data ?? []}
        onSaved={async () => {
          setFormOpen(false);
          await queryClient.invalidateQueries({ queryKey: ["players"] });
          await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
          await queryClient.invalidateQueries({ queryKey: ["teams"] });
        }}
      />

      <PlayerProfileDialog
        id={profileId}
        onOpenChange={(open) => !open && setProfileId(null)}
        onEdit={(player) => {
          setProfileId(null);
          setEditing(player);
          setFormOpen(true);
        }}
        canEdit={canEdit}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Удалить игрока?"
        description={
          deleting
            ? `${deleting.lastName} ${deleting.firstName} будет удалён из клуба вместе со статистикой и отметками посещаемости.`
            : undefined
        }
        loading={deleteLoading}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function PlayerFormDialog({
  open,
  onOpenChange,
  player,
  teams,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  player: PlayerListItem | null;
  teams: Team[];
  onSaved: () => Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PlayerForm>({
    resolver: zodResolver(playerSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      birthDate: "",
      jerseyNumber: "",
      position: "FORWARD",
      status: "ACTIVE",
      teamId: "",
      heightCm: "",
      weightKg: "",
      shoots: "none",
      nationality: "",
      photoUrl: "",
      bio: "",
    },
  });

  const position = watch("position");
  const status = watch("status");
  const teamId = watch("teamId");
  const shoots = watch("shoots");

  const key = player?.id ?? "new";
  useEffect(() => {
    reset(
      player
        ? {
            firstName: player.firstName,
            lastName: player.lastName,
            birthDate: player.birthDate.slice(0, 10),
            jerseyNumber: player.jerseyNumber ? String(player.jerseyNumber) : "",
            position: player.position,
            status: player.status,
            teamId: player.teamId ?? "",
            heightCm: player.heightCm ? String(player.heightCm) : "",
            weightKg: player.weightKg ? String(player.weightKg) : "",
            shoots: player.shoots ?? "none",
            nationality: player.nationality ?? "",
            photoUrl: player.photoUrl ?? "",
            bio: player.bio ?? "",
          }
        : {
            firstName: "",
            lastName: "",
            birthDate: "",
            jerseyNumber: "",
            position: "FORWARD",
            status: "ACTIVE",
            teamId: "",
            heightCm: "",
            weightKg: "",
            shoots: "none",
            nationality: "",
            photoUrl: "",
            bio: "",
          },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, open]);

  async function onSubmit(values: PlayerForm) {
    try {
      const payload = {
        firstName: values.firstName,
        lastName: values.lastName,
        birthDate: values.birthDate,
        position: values.position,
        status: values.status,
        teamId: values.teamId || null,
        jerseyNumber: values.jerseyNumber ? Number(values.jerseyNumber) : null,
        heightCm: values.heightCm ? Number(values.heightCm) : null,
        weightKg: values.weightKg ? Number(values.weightKg) : null,
        shoots: values.shoots === "none" || !values.shoots ? null : values.shoots,
        nationality: values.nationality || null,
        photoUrl: values.photoUrl || null,
        bio: values.bio || null,
      };
      if (player) {
        await api(`/players/${player.id}`, { method: "PATCH", body: payload });
        toast.success("Профиль игрока обновлён");
      } else {
        await api("/players", { method: "POST", body: payload });
        toast.success("Игрок добавлен");
      }
      await onSaved();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось сохранить игрока");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{player ? "Редактирование игрока" : "Новый игрок"}</DialogTitle>
          <DialogDescription>
            Заполните профиль спортсмена. Игровой номер должен быть уникален внутри команды.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Фамилия" htmlFor="lastName" error={errors.lastName?.message}>
              <Input id="lastName" placeholder="Орлов" {...register("lastName")} />
            </FormField>
            <FormField label="Имя" htmlFor="firstName" error={errors.firstName?.message}>
              <Input id="firstName" placeholder="Максим" {...register("firstName")} />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="Дата рождения" htmlFor="birthDate" error={errors.birthDate?.message}>
              <Input id="birthDate" type="date" {...register("birthDate")} />
            </FormField>
            <FormField label="Игровой номер" htmlFor="jerseyNumber" error={errors.jerseyNumber?.message}>
              <Input id="jerseyNumber" type="number" min={1} max={99} placeholder="17" {...register("jerseyNumber")} />
            </FormField>
            <FormField label="Амплуа" error={errors.position?.message}>
              <Select value={position} onValueChange={(value) => setValue("position", value as PlayerForm["position"])}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="GOALIE">Вратарь</SelectItem>
                  <SelectItem value="DEFENSE">Защитник</SelectItem>
                  <SelectItem value="FORWARD">Нападающий</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="Команда" error={errors.teamId?.message}>
              <Select
                value={teamId || "none"}
                onValueChange={(value) => setValue("teamId", value === "none" ? "" : value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Без команды" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Без команды</SelectItem>
                  {teams.map((team) => (
                    <SelectItem key={team.id} value={team.id}>
                      {team.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Статус" error={errors.status?.message}>
              <Select value={status} onValueChange={(value) => setValue("status", value as PlayerForm["status"])}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">В строю</SelectItem>
                  <SelectItem value="INJURED">Травма</SelectItem>
                  <SelectItem value="INACTIVE">Не активен</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Хват" error={errors.shoots?.message}>
              <Select value={shoots} onValueChange={(value) => setValue("shoots", value as PlayerForm["shoots"])}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Не указан</SelectItem>
                  <SelectItem value="LEFT">Левый</SelectItem>
                  <SelectItem value="RIGHT">Правый</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <FormField label="Рост, см" htmlFor="heightCm" error={errors.heightCm?.message}>
              <Input id="heightCm" type="number" placeholder="182" {...register("heightCm")} />
            </FormField>
            <FormField label="Вес, кг" htmlFor="weightKg" error={errors.weightKg?.message}>
              <Input id="weightKg" type="number" placeholder="84" {...register("weightKg")} />
            </FormField>
            <FormField label="Гражданство" htmlFor="nationality" error={errors.nationality?.message}>
              <Input id="nationality" placeholder="Россия" {...register("nationality")} />
            </FormField>
            <FormField label="Фото (URL)" htmlFor="photoUrl" error={errors.photoUrl?.message}>
              <Input id="photoUrl" placeholder="https://…" {...register("photoUrl")} />
            </FormField>
          </div>

          <FormField label="Информация об игроке" htmlFor="bio" error={errors.bio?.message}>
            <Textarea id="bio" placeholder="Сильные стороны, достижения, заметки тренера…" {...register("bio")} />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {player ? "Сохранить" : "Добавить игрока"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PlayerProfileDialog({
  id,
  onOpenChange,
  onEdit,
  canEdit,
}: {
  id: string | null;
  onOpenChange: (open: boolean) => void;
  onEdit: (player: PlayerListItem) => void;
  canEdit: boolean;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["player", id],
    queryFn: () => api<PlayerDetail>(`/players/${id}`),
    enabled: Boolean(id),
  });

  return (
    <Dialog open={Boolean(id)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        {isLoading ? (
          <PageSkeleton />
        ) : !data ? (
          <EmptyState compact title="Игрок не найден" />
        ) : (
          <>
            <DialogHeader>
              <div className="flex items-center gap-3">
                <Avatar className="size-14 rounded-lg">
                  {data.photoUrl ? <AvatarImage src={data.photoUrl} alt="" /> : null}
                  <AvatarFallback className="rounded-lg text-base">
                    {initials(data.firstName, data.lastName)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <DialogTitle>
                    {data.firstName} {data.lastName}
                  </DialogTitle>
                  <DialogDescription>
                    #{data.jerseyNumber ?? "—"} · {POSITION_LABELS[data.position]} · {data.team?.name ?? "Без команды"}
                  </DialogDescription>
                </div>
                <div className="ml-auto flex items-center gap-2">
                  <Badge variant={statusVariant(data.status)}>{STATUS_LABELS[data.status]}</Badge>
                  <Button variant="secondary" size="sm" asChild>
                    <Link to={`/players/${data.id}`}>
                      <Dna /> DNA
                    </Link>
                  </Button>
                  {canEdit ? (
                    <Button variant="outline" size="sm" onClick={() => onEdit(data)}>
                      <Edit3 /> Изменить
                    </Button>
                  ) : null}
                </div>
              </div>
            </DialogHeader>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Матчи", value: data.totals.games },
                { label: "Голы", value: data.totals.goals },
                { label: "Передачи", value: data.totals.assists },
                { label: "Очки", value: data.totals.points, accent: true },
              ].map((item) => (
                <div key={item.label} className="rounded-md border border-border bg-surface/30 px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-ink-dim">{item.label}</p>
                  <p
                    className={
                      item.accent
                        ? "tabular mt-1 text-[19px] font-semibold text-primary"
                        : "tabular mt-1 text-[19px] font-semibold"
                    }
                  >
                    {formatNumber(item.value)}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-border p-3">
                <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                  Данные игрока
                </p>
                <dl className="space-y-1.5 text-[12px]">
                  <ProfileRow label="Дата рождения" value={formatDate(data.birthDate)} />
                  <ProfileRow label="Возраст" value={`${data.age} лет`} />
                  <ProfileRow label="Рост / вес" value={`${data.heightCm ?? "—"} см / ${data.weightKg ?? "—"} кг`} />
                  <ProfileRow label="Хват" value={data.shoots === "LEFT" ? "Левый" : data.shoots === "RIGHT" ? "Правый" : "—"} />
                  <ProfileRow label="Гражданство" value={data.nationality ?? "—"} />
                  <ProfileRow label="Посещаемость" value={`${data.attendanceRate}%`} />
                </dl>
              </div>

              <div className="rounded-md border border-border p-3">
                <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                  Последние отметки
                </p>
                {data.attendance.length === 0 ? (
                  <p className="text-[12px] text-ink-dim">Отметок пока нет</p>
                ) : (
                  <ul className="space-y-1.5">
                    {data.attendance.slice(0, 5).map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="truncate">{item.training.title}</span>
                        <Badge variant={statusVariant(item.status)} className="shrink-0">
                          {item.status === "PRESENT" ? "Был" : item.status === "ABSENT" ? "Нет" : "Уваж."}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {data.bio ? (
              <div className="rounded-md border border-border bg-surface/30 p-3">
                <p className="mb-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                  Заметки
                </p>
                <p className="text-[12.5px] leading-relaxed text-ink-soft">{data.bio}</p>
              </div>
            ) : null}

            <div className="rounded-md border border-border">
              <div className="flex items-center justify-between border-b border-border px-3 py-2">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-dim">
                  <Activity className="size-3.5" /> История статистики
                </p>
                <span className="text-[11px] text-ink-dim">{data.statistics.length} записей</span>
              </div>
              {data.statistics.length === 0 ? (
                <p className="px-3 py-4 text-[12px] text-ink-dim">Статистика ещё не внесена</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Сезон / матч</TableHead>
                      <TableHead className="text-right">И</TableHead>
                      <TableHead className="text-right">Г</TableHead>
                      <TableHead className="text-right">П</TableHead>
                      <TableHead className="text-right">+/-</TableHead>
                      <TableHead className="text-right">Штр</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.statistics.slice(0, 8).map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>
                          <p className="text-[12px] font-medium">
                            {row.match ? `vs ${row.match.opponent}` : `Сезон ${row.season}`}
                          </p>
                          <p className="text-[10.5px] text-ink-dim">
                            {row.match ? formatDate(row.match.startsAt) : "Сводная"}
                          </p>
                        </TableCell>
                        <TableCell className="tabular text-right">{row.gamesPlayed}</TableCell>
                        <TableCell className="tabular text-right">{row.goals}</TableCell>
                        <TableCell className="tabular text-right">{row.assists}</TableCell>
                        <TableCell className="tabular text-right">{row.plusMinus}</TableCell>
                        <TableCell className="tabular text-right">{row.penaltyMinutes}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-ink-dim">{label}</dt>
      <dd className="text-right text-ink-soft">{value}</dd>
    </div>
  );
}
