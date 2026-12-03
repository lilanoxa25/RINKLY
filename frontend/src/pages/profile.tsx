import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  KeyRound,
  Mail,
  MapPin,
  Shield,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatRelative, POSITION_LABELS, ROLE_LABELS } from "@/lib/format";
import { initials } from "@/lib/utils";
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
  Separator,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";

const profileSchema = z.object({
  firstName: z.string().min(2, "Минимум 2 символа").max(50),
  lastName: z.string().min(2, "Минимум 2 символа").max(50),
  phone: z.string().max(30).optional(),
  avatarUrl: z.string().url("Некорректный URL").optional().or(z.literal("")),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Введите текущий пароль"),
    newPassword: z.string().min(8, "Минимум 8 символов").max(72),
    confirm: z.string(),
  })
  .refine((data) => data.newPassword === data.confirm, {
    message: "Пароли не совпадают",
    path: ["confirm"],
  });

type ProfileForm = z.infer<typeof profileSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;

export function ProfilePage() {
  const { me, refresh } = useAuth();
  const [tab, setTab] = useState("profile");

  if (!me) return null;

  const role = me.membership.role;
  const roleVariant = role === "OWNER" ? "primary" : role === "ADMIN" ? "success" : "outline";

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Аккаунт"
        title="Профиль"
        description="Личные данные, безопасность и роль в клубе."
      />

      <div className="grid gap-4 xl:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-col items-center p-5 text-center">
              <Avatar className="size-20 rounded-xl">
                {me.user.avatarUrl ? <AvatarImage src={me.user.avatarUrl} alt="" /> : null}
                <AvatarFallback className="rounded-xl text-xl">
                  {initials(me.user.firstName, me.user.lastName)}
                </AvatarFallback>
              </Avatar>
              <h2 className="mt-3 font-display text-[19px] font-semibold">
                {me.user.firstName} {me.user.lastName}
              </h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-ink-dim">
                <Mail className="size-3.5" />
                {me.user.email}
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                <Badge variant={roleVariant as "primary" | "success" | "outline"}>
                  <Shield className="size-3" />
                  {ROLE_LABELS[role]}
                </Badge>
                <Badge variant="outline">
                  <Users className="size-3" />
                  {me.club.name}
                </Badge>
              </div>

              <Separator className="my-4" />

              <dl className="w-full space-y-2 text-left">
                <Row icon={<MapPin />} label="Город клуба" value={me.club.city ?? "—"} />
                <Row
                  icon={<CalendarDays />}
                  label="Аккаунт создан"
                  value={me.user.createdAt ? formatDate(me.user.createdAt) : "—"}
                />
                <Row
                  icon={<ShieldCheck />}
                  label="Последний вход"
                  value={me.user.lastLoginAt ? formatRelative(me.user.lastLoginAt) : "—"}
                />
              </dl>

              {me.user.playerProfile ? (
                <div className="mt-4 w-full rounded-md border border-border bg-surface/40 p-3 text-left">
                  <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                    <UserRound className="size-3.5" /> Игровой профиль
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[12px]">
                    <span className="text-ink-soft">{POSITION_LABELS[me.user.playerProfile.position]}</span>
                    <span className="tabular">#{me.user.playerProfile.jerseyNumber ?? "—"}</span>
                  </div>
                  <Button variant="outline" size="sm" className="mt-2.5 w-full" asChild>
                    <Link to="/players">Открыть картотеку</Link>
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <Tabs value={tab} onValueChange={setTab} className="space-y-3">
          <TabsList>
            <TabsTrigger value="profile">Личные данные</TabsTrigger>
            <TabsTrigger value="security">Безопасность</TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="mt-0">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Как вас видят в клубе</CardTitle>
                <CardDescription>
                  Имя и фамилия отображаются в журнале действий, отметках посещаемости и ленте.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ProfileForm me={me} onSaved={refresh} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="security" className="mt-0">
            <div className="grid gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2">
                    <KeyRound className="size-4 text-primary" />
                    Смена пароля
                  </CardTitle>
                  <CardDescription>
                    Сессия хранится в HttpOnly cookie. После смены пароля текущая сессия остаётся активной.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <PasswordForm />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle>Защита аккаунта</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2 sm:grid-cols-2">
                  {[
                    { title: "Пароль", value: "bcrypt, 12 раундов", ok: true },
                    { title: "Сессия", value: "JWT, HttpOnly cookie", ok: true },
                    { title: "Изоляция", value: "Данные только вашего клуба", ok: true },
                    { title: "Роль", value: ROLE_LABELS[role], ok: true },
                  ].map((item) => (
                    <div key={item.title} className="rounded-md border border-border bg-surface/30 p-3">
                      <p className="flex items-center gap-1.5 text-[10.5px] uppercase tracking-[0.12em] text-ink-dim">
                        <ShieldCheck className="size-3 text-success" />
                        {item.title}
                      </p>
                      <p className="mt-1 text-[12px] text-ink-soft">{item.value}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-[11.5px]">
      <dt className="flex items-center gap-1.5 text-ink-dim [&_svg]:size-3">
        {icon}
        {label}
      </dt>
      <dd className="text-right text-ink-soft">{value}</dd>
    </div>
  );
}

function ProfileForm({ me, onSaved }: { me: NonNullable<ReturnType<typeof useAuth>["me"]>; onSaved: () => Promise<void> }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: me.user.firstName,
      lastName: me.user.lastName,
      phone: me.user.phone ?? "",
      avatarUrl: me.user.avatarUrl ?? "",
    },
  });

  useEffect(() => {
    reset({
      firstName: me.user.firstName,
      lastName: me.user.lastName,
      phone: me.user.phone ?? "",
      avatarUrl: me.user.avatarUrl ?? "",
    });
  }, [me, reset]);

  async function onSubmit(values: ProfileForm) {
    try {
      await api("/auth/profile", {
        method: "PATCH",
        body: {
          firstName: values.firstName,
          lastName: values.lastName,
          phone: values.phone || "",
          avatarUrl: values.avatarUrl || "",
        },
      });
      toast.success("Профиль обновлён");
      await onSaved();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось обновить профиль");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Имя" htmlFor="profile-first" error={errors.firstName?.message}>
          <Input id="profile-first" {...register("firstName")} />
        </FormField>
        <FormField label="Фамилия" htmlFor="profile-last" error={errors.lastName?.message}>
          <Input id="profile-last" {...register("lastName")} />
        </FormField>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Телефон" htmlFor="profile-phone" error={errors.phone?.message}>
          <Input id="profile-phone" placeholder="+7 999 000-00-00" {...register("phone")} />
        </FormField>
        <FormField label="Фото (URL)" htmlFor="profile-avatar" error={errors.avatarUrl?.message}>
          <Input id="profile-avatar" placeholder="https://…" {...register("avatarUrl")} />
        </FormField>
      </div>

      <div className="flex justify-end">
        <Button type="submit" loading={isSubmitting}>
          Сохранить профиль
        </Button>
      </div>
    </form>
  );
}

function PasswordForm() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirm: "" },
  });

  async function onSubmit(values: PasswordForm) {
    try {
      await api("/auth/change-password", {
        method: "POST",
        body: {
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        },
      });
      toast.success("Пароль изменён");
      reset();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось изменить пароль");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormField
        label="Текущий пароль"
        htmlFor="current-password"
        error={errors.currentPassword?.message}
      >
        <Input
          id="current-password"
          type="password"
          autoComplete="current-password"
          {...register("currentPassword")}
        />
      </FormField>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Новый пароль" htmlFor="new-password" error={errors.newPassword?.message}>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            {...register("newPassword")}
          />
        </FormField>
        <FormField label="Повторите пароль" htmlFor="confirm-password" error={errors.confirm?.message}>
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            {...register("confirm")}
          />
        </FormField>
      </div>

      <div className="flex justify-end">
        <Button type="submit" variant="secondary" loading={isSubmitting}>
          Обновить пароль
        </Button>
      </div>
    </form>
  );
}
