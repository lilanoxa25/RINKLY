import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Edit3,
  Mail,
  MoreHorizontal,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, buildQuery } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { initials } from "@/lib/utils";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  Checkbox,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
} from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Pagination } from "@/components/shared/pagination";
import { TableSkeleton } from "@/components/shared/chart-card";
import type { Coach, ListResponse, Team } from "@/types";

const coachSchema = z.object({
  firstName: z.string().min(2, "Минимум 2 символа"),
  lastName: z.string().min(2, "Минимум 2 символа"),
  email: z.string().email("Некорректный email").optional().or(z.literal("")),
  phone: z.string().optional(),
  specialization: z.string().optional(),
  licenseLevel: z.string().optional(),
  experienceYears: z.string().optional(),
  photoUrl: z.string().optional(),
  bio: z.string().optional(),
});

type CoachForm = z.infer<typeof coachSchema>;

export function CoachesPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole("ADMIN", "COACH");
  const canDelete = hasRole("ADMIN");
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Coach | null>(null);
  const [deleting, setDeleting] = useState<Coach | null>(null);
  const [assigning, setAssigning] = useState<Coach | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["coaches", { search, page }],
    queryFn: () => api<ListResponse<Coach>>(`/coaches${buildQuery({ search, page, pageSize: 12 })}`),
  });

  const { data: teams } = useQuery({
    queryKey: ["teams", "options"],
    queryFn: () => api<ListResponse<Team>>("/teams?pageSize=100"),
  });

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await api(`/coaches/${deleting.id}`, { method: "DELETE" });
      toast.success("Тренер удалён");
      setDeleting(null);
      await queryClient.invalidateQueries({ queryKey: ["coaches"] });
      await queryClient.invalidateQueries({ queryKey: ["teams"] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось удалить тренера");
    } finally {
      setDeleteLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Тренеры"
        description="Тренерский штаб клуба, лицензии и закреплённые команды."
        actions={
          canEdit ? (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus />
              Добавить тренера
            </Button>
          ) : null
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-dim" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Имя, фамилия или email…"
            className="pl-8"
            aria-label="Поиск тренеров"
          />
        </div>
        <p className="text-[11.5px] text-ink-dim">{data?.meta.total ?? 0} в штабе</p>
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-border bg-card p-2">
          <TableSkeleton />
        </div>
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          icon={<Users />}
          title="Тренеры не найдены"
          description="Добавьте тренера и назначьте ему команды."
          action={
            canEdit ? (
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus /> Добавить тренера
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Тренер</TableHead>
                <TableHead className="hidden md:table-cell">Специализация</TableHead>
                <TableHead className="hidden lg:table-cell">Контакты</TableHead>
                <TableHead>Команды</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Тренировки</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.map((coach) => (
                <TableRow key={coach.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <Avatar className="size-9">
                        {coach.photoUrl ? <AvatarImage src={coach.photoUrl} alt="" /> : null}
                        <AvatarFallback>{initials(coach.firstName, coach.lastName)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="font-medium">
                          {coach.lastName} {coach.firstName}
                        </p>
                        <p className="flex items-center gap-1.5 text-[10.5px] text-ink-dim">
                          {coach.licenseLevel ? (
                            <>
                              <ShieldCheck className="size-3" />
                              Лицензия {coach.licenseLevel}
                            </>
                          ) : (
                            "Лицензия не указана"
                          )}
                          {coach.experienceYears ? ` · ${coach.experienceYears} лет опыта` : ""}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-[12px] text-ink-soft md:table-cell">
                    {coach.specialization ?? "—"}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <div className="space-y-0.5 text-[11.5px] text-ink-soft">
                      {coach.email ? (
                        <span className="flex items-center gap-1.5">
                          <Mail className="size-3 text-ink-dim" /> {coach.email}
                        </span>
                      ) : null}
                      {coach.phone ? (
                        <span className="flex items-center gap-1.5">
                          <Phone className="size-3 text-ink-dim" /> {coach.phone}
                        </span>
                      ) : null}
                      {!coach.email && !coach.phone ? <span className="text-ink-dim">—</span> : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {coach.teams.length === 0 ? (
                        <span className="text-[11.5px] text-ink-dim">Не назначен</span>
                      ) : (
                        coach.teams.map((team) => (
                          <Badge key={team.id} variant="outline" className="gap-1">
                            <span
                              className="size-1.5 rounded-full"
                              style={{ backgroundColor: team.color ?? "#4CC2FF" }}
                            />
                            {team.name}
                          </Badge>
                        ))
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="tabular hidden text-right text-[12px] text-ink-soft sm:table-cell">
                    {coach._count?.trainings ?? 0}
                  </TableCell>
                  <TableCell>
                    {canEdit ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label="Действия с тренером">
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setAssigning(coach)}>
                            <Users /> Назначить команды
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setEditing(coach);
                              setFormOpen(true);
                            }}
                          >
                            <Edit3 /> Редактировать
                          </DropdownMenuItem>
                          {canDelete ? (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem className="text-destructive" onClick={() => setDeleting(coach)}>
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
            <Pagination meta={data.meta} onPageChange={setPage} />
          </div>
        </div>
      )}

      <CoachFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        coach={editing}
        onSaved={async () => {
          setFormOpen(false);
          await queryClient.invalidateQueries({ queryKey: ["coaches"] });
        }}
      />

      <AssignTeamsDialog
        coach={assigning}
        onOpenChange={(open) => !open && setAssigning(null)}
        teams={teams?.data ?? []}
        onSaved={async () => {
          setAssigning(null);
          await queryClient.invalidateQueries({ queryKey: ["coaches"] });
          await queryClient.invalidateQueries({ queryKey: ["teams"] });
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Удалить тренера?"
        description={
          deleting
            ? `${deleting.firstName} ${deleting.lastName} будет удалён. Команды и тренировки останутся без тренера.`
            : undefined
        }
        loading={deleteLoading}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function CoachFormDialog({
  open,
  onOpenChange,
  coach,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  coach: Coach | null;
  onSaved: () => Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CoachForm>({
    resolver: zodResolver(coachSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      specialization: "",
      licenseLevel: "",
      experienceYears: "",
      photoUrl: "",
      bio: "",
    },
  });

  const key = coach?.id ?? "new";
  useEffect(() => {
    reset(
      coach
        ? {
            firstName: coach.firstName,
            lastName: coach.lastName,
            email: coach.email ?? "",
            phone: coach.phone ?? "",
            specialization: coach.specialization ?? "",
            licenseLevel: coach.licenseLevel ?? "",
            experienceYears: coach.experienceYears ? String(coach.experienceYears) : "",
            photoUrl: coach.photoUrl ?? "",
            bio: coach.bio ?? "",
          }
        : {
            firstName: "",
            lastName: "",
            email: "",
            phone: "",
            specialization: "",
            licenseLevel: "",
            experienceYears: "",
            photoUrl: "",
            bio: "",
          },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, open]);

  async function onSubmit(values: CoachForm) {
    try {
      const payload = {
        ...values,
        email: values.email || null,
        phone: values.phone || null,
        specialization: values.specialization || null,
        licenseLevel: values.licenseLevel || null,
        experienceYears: values.experienceYears ? Number(values.experienceYears) : null,
        photoUrl: values.photoUrl || null,
        bio: values.bio || null,
      };
      if (coach) {
        await api(`/coaches/${coach.id}`, { method: "PATCH", body: payload });
        toast.success("Данные тренера обновлены");
      } else {
        await api("/coaches", { method: "POST", body: payload });
        toast.success("Тренер добавлен в штаб");
      }
      await onSaved();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось сохранить тренера");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{coach ? "Редактирование тренера" : "Новый тренер"}</DialogTitle>
          <DialogDescription>Контактные данные, специализация и лицензия тренера.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Имя" htmlFor="coach-first" error={errors.firstName?.message}>
              <Input id="coach-first" placeholder="Дмитрий" {...register("firstName")} />
            </FormField>
            <FormField label="Фамилия" htmlFor="coach-last" error={errors.lastName?.message}>
              <Input id="coach-last" placeholder="Ковалёв" {...register("lastName")} />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Email" htmlFor="coach-email" error={errors.email?.message}>
              <Input id="coach-email" type="email" placeholder="coach@club.ru" {...register("email")} />
            </FormField>
            <FormField label="Телефон" htmlFor="coach-phone" error={errors.phone?.message}>
              <Input id="coach-phone" placeholder="+7 999 000-00-00" {...register("phone")} />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="Специализация" htmlFor="coach-spec" error={errors.specialization?.message}>
              <Input id="coach-spec" placeholder="Тренер вратарей" {...register("specialization")} />
            </FormField>
            <FormField label="Лицензия" htmlFor="coach-license" error={errors.licenseLevel?.message}>
              <Input id="coach-license" placeholder="PRO / A / B" {...register("licenseLevel")} />
            </FormField>
            <FormField label="Опыт, лет" htmlFor="coach-exp" error={errors.experienceYears?.message}>
              <Input id="coach-exp" type="number" placeholder="8" {...register("experienceYears")} />
            </FormField>
          </div>

          <FormField label="Фото (URL)" htmlFor="coach-photo" error={errors.photoUrl?.message}>
            <Input id="coach-photo" placeholder="https://…" {...register("photoUrl")} />
          </FormField>

          <FormField label="О тренере" htmlFor="coach-bio" error={errors.bio?.message}>
            <Textarea id="coach-bio" placeholder="Опыт работы, достижения, методика…" {...register("bio")} />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {coach ? "Сохранить" : "Добавить тренера"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AssignTeamsDialog({
  coach,
  onOpenChange,
  teams,
  onSaved,
}: {
  coach: Coach | null;
  onOpenChange: (open: boolean) => void;
  teams: Team[];
  onSaved: () => Promise<void>;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSelected(coach?.teams.map((team) => team.id) ?? []);
  }, [coach]);

  async function save() {
    if (!coach) return;
    setSaving(true);
    try {
      await api(`/coaches/${coach.id}/teams`, { method: "PUT", body: { teamIds: selected } });
      toast.success("Назначение команд обновлено");
      await onSaved();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось назначить команды");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={Boolean(coach)} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Команды тренера</DialogTitle>
          <DialogDescription>
            {coach ? `${coach.firstName} ${coach.lastName}` : ""} — выберите команды, которые ведёт тренер.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          {teams.length === 0 ? (
            <p className="text-[12.5px] text-ink-dim">В клубе пока нет команд.</p>
          ) : (
            teams.map((team) => {
              const checked = selected.includes(team.id);
              return (
                <label
                  key={team.id}
                  className="flex cursor-pointer items-center gap-3 rounded-md border border-border px-3 py-2.5 transition-colors hover:bg-surface/50"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(value) =>
                      setSelected((current) =>
                        value === true
                          ? [...current, team.id]
                          : current.filter((id) => id !== team.id),
                      )
                    }
                  />
                  <span className="flex-1">
                    <span className="block text-[12.5px] font-medium">{team.name}</span>
                    <span className="block text-[10.5px] text-ink-dim">
                      {team._count?.players ?? 0} игроков
                    </span>
                  </span>
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: team.color ?? "#4CC2FF" }}
                  />
                </label>
              );
            })
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Отмена
          </Button>
          <Button onClick={save} loading={saving} disabled={teams.length === 0}>
            Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
