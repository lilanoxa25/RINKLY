import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Building2,
  Check,
  Crown,
  Info,
  Palette,
  Settings2,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, ROLE_LABELS } from "@/lib/format";
import { cn, initials } from "@/lib/utils";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FormField,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import type { ClubInfoResponse, ClubMember, Role } from "@/types";

const clubSchema = z.object({
  name: z.string().min(2, "Минимум 2 символа").max(80),
  city: z.string().optional(),
  logoUrl: z.string().url("Некорректный URL").optional().or(z.literal("")),
  foundedYear: z.string().optional(),
  description: z.string().optional(),
  primaryColor: z.string().regex(/^#([0-9a-fA-F]{6})$/, "Формат #RRGGBB"),
});

type ClubForm = z.infer<typeof clubSchema>;

const ROLE_ORDER: Role[] = ["OWNER", "ADMIN", "COACH", "PLAYER"];

export function SettingsPage() {
  const { role, me, refresh } = useAuth();
  const allowed = role === "OWNER" || role === "ADMIN";
  const queryClient = useQueryClient();
  const [savingMember, setSavingMember] = useState<string | null>(null);

  const { data: club, isLoading } = useQuery({
    queryKey: ["club"],
    queryFn: () => api<ClubInfoResponse>("/club"),
    enabled: allowed,
  });

  const { data: members, isLoading: membersLoading } = useQuery({
    queryKey: ["club", "members"],
    queryFn: () => api<{ data: ClubMember[] }>("/club/members"),
    enabled: allowed,
  });

  async function changeRole(member: ClubMember, nextRole: Role) {
    if (member.user.id === me?.user.id) return;
    setSavingMember(member.id);
    try {
      await api(`/club/members/${member.id}`, {
        method: "PATCH",
        body: { role: nextRole },
      });
      toast.success(`Роль ${member.user.firstName} ${member.user.lastName} обновлена`);
      await queryClient.invalidateQueries({ queryKey: ["club"] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось изменить роль");
    } finally {
      setSavingMember(null);
    }
  }

  if (!allowed) {
    return (
      <EmptyState
        icon={<Settings2 />}
        title="Настройки доступны администраторам"
        description="Управление клубом и ролями участников — зона ответственности владельца и администратора."
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={club ? `Клуб ${club.club.slug}` : undefined}
        title="Настройки"
        description="Профиль клуба, фирменный цвет и роли участников. Изменения применяются сразу."
        actions={
          club ? (
            <Badge variant="outline" className="gap-1.5">
              <ShieldCheck className="size-3.5 text-success" />
              {club.counts.members} участников
            </Badge>
          ) : null
        }
      />

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-10 w-72 rounded-md" />
          <Skeleton className="h-72 rounded-lg" />
        </div>
      ) : !club ? (
        <EmptyState icon={<Building2 />} title="Не удалось загрузить клуб" />
      ) : (
        <Tabs defaultValue="club" className="space-y-3">
          <TabsList>
            <TabsTrigger value="club">
              <Building2 className="size-3.5" />
              Клуб
            </TabsTrigger>
            <TabsTrigger value="members">
              <Users className="size-3.5" />
              Участники
            </TabsTrigger>
            <TabsTrigger value="system">
              <Info className="size-3.5" />
              Система
            </TabsTrigger>
          </TabsList>

          <TabsContent value="club" className="mt-0">
            <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
              <ClubForm
                club={club}
                onSaved={async () => {
                  await queryClient.invalidateQueries({ queryKey: ["club"] });
                  await refresh();
                }}
              />

              <div className="space-y-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle>Сводка клуба</CardTitle>
                    <CardDescription>Данные, которые видит вся команда</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 pt-1">
                    {[
                      { label: "Команды", value: club.counts.teams },
                      { label: "Игроки", value: club.counts.players },
                      { label: "Тренеры", value: club.counts.coaches },
                      { label: "Участники", value: club.counts.members },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between rounded-md border border-border bg-surface/30 px-3 py-2"
                      >
                        <span className="text-[12px] text-ink-soft">{item.label}</span>
                        <span className="tabular text-[14px] font-semibold">{item.value}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2">
                      <Palette className="size-4 text-primary" />
                      Фирменный стиль
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-1">
                    <div className="flex items-center gap-3 rounded-md border border-border p-3">
                      <span
                        className="size-10 rounded-md border border-white/10"
                        style={{ backgroundColor: club.club.primaryColor }}
                      />
                      <div>
                        <p className="tabular text-[12.5px] font-medium">{club.club.primaryColor}</p>
                        <p className="text-[11px] text-ink-dim">
                          Акцент интерфейса и цвет по умолчанию для новых команд
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="members" className="mt-0">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Участники клуба</CardTitle>
                <CardDescription>
                  Роль определяет доступ к разделам. В клубе всегда остаётся минимум один владелец.
                </CardDescription>
              </CardHeader>
              <CardContent className="px-0 pb-0">
                {membersLoading ? (
                  <div className="space-y-2 px-4 pb-4">
                    {Array.from({ length: 4 }).map((_, index) => (
                      <Skeleton key={index} className="h-12 rounded-md" />
                    ))}
                  </div>
                ) : (
                  <div className="border-t border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Участник</TableHead>
                          <TableHead className="hidden md:table-cell">Email</TableHead>
                          <TableHead>Роль</TableHead>
                          <TableHead className="hidden sm:table-cell">В клубе с</TableHead>
                          <TableHead className="text-right">Доступ</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(members?.data ?? []).map((member) => {
                          const isSelf = member.user.id === me?.user.id;
                          return (
                            <TableRow key={member.id}>
                              <TableCell>
                                <div className="flex items-center gap-2.5">
                                  <Avatar className="size-8">
                                    {member.user.avatarUrl ? (
                                      <AvatarImage src={member.user.avatarUrl} alt="" />
                                    ) : null}
                                    <AvatarFallback>
                                      {initials(member.user.firstName, member.user.lastName)}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div>
                                    <p className="flex items-center gap-1.5 text-[12.5px] font-medium">
                                      {member.user.firstName} {member.user.lastName}
                                      {member.role === "OWNER" ? (
                                        <Crown className="size-3 text-warning" />
                                      ) : null}
                                    </p>
                                    <p className="text-[10.5px] text-ink-dim md:hidden">
                                      {member.user.email}
                                    </p>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="hidden text-[12px] text-ink-soft md:table-cell">
                                {member.user.email}
                              </TableCell>
                              <TableCell>
                                {isSelf ? (
                                  <Badge variant="primary">{ROLE_LABELS[member.role]}</Badge>
                                ) : (
                                  <Select
                                    value={member.role}
                                    onValueChange={(value) => void changeRole(member, value as Role)}
                                    disabled={savingMember === member.id}
                                  >
                                    <SelectTrigger className="h-8 w-36 text-[12px]">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {ROLE_ORDER.map((roleOption) => (
                                        <SelectItem key={roleOption} value={roleOption}>
                                          {ROLE_LABELS[roleOption]}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                )}
                              </TableCell>
                              <TableCell className="tabular hidden text-[12px] text-ink-soft sm:table-cell">
                                {formatDate(member.createdAt)}
                              </TableCell>
                              <TableCell className="text-right">
                                {member.status === "ACTIVE" ? (
                                  <Badge variant="success">
                                    <Check className="size-3" /> Активен
                                  </Badge>
                                ) : (
                                  <Badge variant="warning">{member.status}</Badge>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="system" className="mt-0">
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle>Системная информация</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 pt-1">
                  {[
                    { label: "Идентификатор клуба", value: club.club.id, mono: true },
                    { label: "Slug", value: club.club.slug, mono: true },
                    { label: "Основан", value: club.club.foundedYear ? String(club.club.foundedYear) : "—" },
                    { label: "Ваша роль", value: ROLE_LABELS[club.membership?.role ?? role ?? "PLAYER"] },
                    { label: "В клубе с", value: club.membership ? formatDate(club.membership.joinedAt) : "—" },
                  ].map((item) => (
                    <div key={item.label} className="flex items-start justify-between gap-3 border-b border-border/60 py-2 last:border-0">
                      <span className="text-[11.5px] text-ink-dim">{item.label}</span>
                      <span
                        className={cn(
                          "text-right text-[12px] text-ink-soft",
                          item.mono && "tabular text-[11px]",
                        )}
                      >
                        {item.value}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2">
                    <UserCog className="size-4 text-primary" />
                    Доступ по ролям
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 pt-1">
                  {[
                    { role: "OWNER", text: "Полный доступ: финансы, роли, настройки, все данные клуба." },
                    { role: "ADMIN", text: "Управление командами, игроками, финансами и участниками." },
                    { role: "COACH", text: "Тренировки, матчи, статистика, посещаемость, отчёты." },
                    { role: "PLAYER", text: "Свой профиль, расписание, матчи и лидерборд клуба." },
                  ].map((item) => (
                    <div key={item.role} className="rounded-md border border-border bg-surface/30 p-2.5">
                      <div className="flex items-center gap-2">
                        <Badge variant={item.role === "OWNER" ? "primary" : "outline"}>
                          {ROLE_LABELS[item.role]}
                        </Badge>
                      </div>
                      <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
                        {item.text}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function ClubForm({
  club,
  onSaved,
}: {
  club: ClubInfoResponse;
  onSaved: () => Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ClubForm>({
    resolver: zodResolver(clubSchema),
    defaultValues: {
      name: club.club.name,
      city: club.club.city ?? "",
      logoUrl: club.club.logoUrl ?? "",
      foundedYear: club.club.foundedYear ? String(club.club.foundedYear) : "",
      description: club.club.description ?? "",
      primaryColor: club.club.primaryColor,
    },
  });

  const color = watch("primaryColor");

  useEffect(() => {
    reset({
      name: club.club.name,
      city: club.club.city ?? "",
      logoUrl: club.club.logoUrl ?? "",
      foundedYear: club.club.foundedYear ? String(club.club.foundedYear) : "",
      description: club.club.description ?? "",
      primaryColor: club.club.primaryColor,
    });
  }, [club, reset]);

  async function onSubmit(values: ClubForm) {
    try {
      await api("/club", {
        method: "PATCH",
        body: {
          name: values.name,
          city: values.city || "",
          logoUrl: values.logoUrl || "",
          foundedYear: values.foundedYear ? Number(values.foundedYear) : "",
          description: values.description || "",
          primaryColor: values.primaryColor,
        },
      });
      toast.success("Настройки клуба сохранены");
      await onSaved();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось сохранить настройки");
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>Профиль клуба</CardTitle>
        <CardDescription>Название, город и фирменные цвета видны в шапке и документах.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField label="Название клуба" htmlFor="club-name" error={errors.name?.message}>
            <Input id="club-name" {...register("name")} />
          </FormField>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Город" htmlFor="club-city" error={errors.city?.message}>
              <Input id="club-city" placeholder="Москва" {...register("city")} />
            </FormField>
            <FormField label="Год основания" htmlFor="club-founded" error={errors.foundedYear?.message}>
              <Input id="club-founded" type="number" min={1900} max={2100} placeholder="2012" {...register("foundedYear")} />
            </FormField>
          </div>

          <FormField label="Логотип (URL)" htmlFor="club-logo" error={errors.logoUrl?.message}>
            <Input id="club-logo" placeholder="https://…/logo.png" {...register("logoUrl")} />
          </FormField>

          <FormField label="Фирменный цвет" htmlFor="club-color" error={errors.primaryColor?.message}>
            <div className="flex items-center gap-2">
              <input
                id="club-color-picker"
                type="color"
                value={color}
                onChange={(event) => setValue("primaryColor", event.target.value, { shouldValidate: true })}
                className="h-9 w-12 cursor-pointer rounded-md border border-input bg-background p-1"
                aria-label="Выбрать цвет"
              />
              <Input id="club-color" className="tabular max-w-[140px]" {...register("primaryColor")} />
              <span className="flex size-8 items-center justify-center rounded-md border border-border">
                <span className="size-4 rounded-sm" style={{ backgroundColor: color }} />
              </span>
            </div>
          </FormField>

          <FormField label="Описание клуба" htmlFor="club-description" error={errors.description?.message}>
            <Textarea
              id="club-description"
              placeholder="История, достижения, принципы клуба…"
              {...register("description")}
            />
          </FormField>

          <div className="flex justify-end">
            <Button type="submit" loading={isSubmitting}>
              Сохранить изменения
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
