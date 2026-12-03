import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button, FormField, Input, Separator } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { api, ApiError } from "@/lib/api";

const loginSchema = z.object({
  email: z.string().email("Введите корректный email"),
  password: z.string().min(1, "Введите пароль"),
});

const registerSchema = z.object({
  firstName: z.string().min(2, "Минимум 2 символа"),
  lastName: z.string().min(2, "Минимум 2 символа"),
  email: z.string().email("Введите корректный email"),
  password: z.string().min(8, "Минимум 8 символов"),
  clubName: z.string().min(2, "Укажите название клуба"),
  city: z.string().optional(),
});

const forgotSchema = z.object({
  email: z.string().email("Введите корректный email"),
});

const resetSchema = z
  .object({
    password: z.string().min(8, "Минимум 8 символов"),
    confirm: z.string(),
  })
  .refine((data) => data.password === data.confirm, {
    message: "Пароли не совпадают",
    path: ["confirm"],
  });

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: z.infer<typeof loginSchema>) {
    try {
      await login(values);
      toast.success("Добро пожаловать в RINKLY");
      navigate("/", { replace: true });
    } catch (error) {
      const message = error instanceof ApiError ? error.message : "Не удалось войти";
      setError("password", { message });
      toast.error(message);
    }
  }

  return (
    <AuthLayout
      title="Вход в клуб"
      subtitle="Введите данные аккаунта, чтобы продолжить работу."
      footer={
        <>
          Нет аккаунта?{" "}
          <Link to="/register" className="font-medium text-primary hover:underline">
            Создать клуб
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField label="Email" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="coach@club.ru"
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
          />
        </FormField>

        <FormField label="Пароль" htmlFor="password" error={errors.password?.message}>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              aria-invalid={Boolean(errors.password)}
              className="pr-10"
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-dim hover:text-foreground"
              aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </FormField>

        <div className="flex items-center justify-between">
          <Link to="/forgot-password" className="text-[12px] text-ink-soft hover:text-primary">
            Забыли пароль?
          </Link>
          <span className="text-[11px] text-ink-dim">Сессия 7 дней</span>
        </div>

        <Button type="submit" className="w-full" loading={isSubmitting}>
          Войти
          <ArrowRight />
        </Button>
      </form>

      <Separator className="my-6" />

      <div className="rounded-lg border border-dashed border-border bg-surface/40 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-[12px] font-medium">
              <Sparkles className="size-3.5 text-primary" />
              Демо-доступ
            </p>
            <p className="mt-0.5 text-[11px] text-ink-dim">demo@rinkly.app / demo1234</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setValue("email", "demo@rinkly.app", { shouldValidate: true });
              setValue("password", "demo1234", { shouldValidate: true });
            }}
          >
            Подставить
          </Button>
        </div>
      </div>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { firstName: "", lastName: "", email: "", password: "", clubName: "", city: "" },
  });

  async function onSubmit(values: z.infer<typeof registerSchema>) {
    try {
      await registerAccount(values);
      toast.success("Клуб создан. Добро пожаловать!");
      navigate("/", { replace: true });
    } catch (error) {
      const message = error instanceof ApiError ? error.message : "Не удалось создать клуб";
      setError("email", { message });
      toast.error(message);
    }
  }

  return (
    <AuthLayout
      title="Создать клуб"
      subtitle="Зарегистрируйте аккаунт владельца и настройте клуб за минуту."
      footer={
        <>
          Уже есть аккаунт?{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Войти
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Имя" htmlFor="firstName" error={errors.firstName?.message}>
            <Input id="firstName" placeholder="Артём" {...register("firstName")} />
          </FormField>
          <FormField label="Фамилия" htmlFor="lastName" error={errors.lastName?.message}>
            <Input id="lastName" placeholder="Соколов" {...register("lastName")} />
          </FormField>
        </div>

        <FormField label="Название клуба" htmlFor="clubName" error={errors.clubName?.message}>
          <Input id="clubName" placeholder="Северные Волки" {...register("clubName")} />
        </FormField>

        <FormField label="Город" htmlFor="city" error={errors.city?.message} hint="Необязательно">
          <Input id="city" placeholder="Москва" {...register("city")} />
        </FormField>

        <FormField label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="owner@club.ru" {...register("email")} />
        </FormField>

        <FormField
          label="Пароль"
          htmlFor="password"
          error={errors.password?.message}
          hint="Минимум 8 символов"
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            {...register("password")}
          />
        </FormField>

        <Button type="submit" className="w-full" loading={isSubmitting}>
          Создать клуб
          <ArrowRight />
        </Button>

        <p className="text-[11px] leading-relaxed text-ink-dim">
          Создавая аккаунт, вы получаете роль владельца клуба с полным доступом
          к управлению командами, финансами и настройками.
        </p>
      </form>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState<{ token?: string } | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: z.infer<typeof forgotSchema>) {
    try {
      const result = await api<{ sent: boolean; token?: string }>("/auth/forgot-password", {
        method: "POST",
        body: values,
      });
      setSent(result);
      toast.success("Если аккаунт существует, ссылка сформирована");
    } catch {
      toast.error("Не удалось отправить запрос");
    }
  }

  return (
    <AuthLayout
      title="Восстановление пароля"
      subtitle="Укажите email аккаунта — мы сформируем ссылку для смены пароля."
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 text-ink-soft hover:text-primary">
          <ArrowLeft className="size-3.5" />
          Вернуться к входу
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4 rounded-lg border border-border bg-card p-4">
          <p className="text-[13px] text-ink-soft">
            Если аккаунт с таким email существует, ссылка для восстановления готова.
          </p>
          {sent.token ? (
            <>
              <p className="text-[11px] leading-relaxed text-ink-dim">
                Демо-режим без SMTP: используйте ссылку ниже, чтобы задать новый пароль.
              </p>
              <Button asChild className="w-full">
                <Link to={`/reset-password?token=${sent.token}`}>
                  <KeyRound />
                  Открыть форму сброса
                </Link>
              </Button>
            </>
          ) : (
            <p className="text-[11px] text-ink-dim">
              Проверьте почту. Ссылка действует в течение часа.
            </p>
          )}
          <Button variant="outline" className="w-full" onClick={() => setSent(null)}>
            Отправить ещё раз
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField label="Email" htmlFor="forgot-email" error={errors.email?.message}>
            <Input
              id="forgot-email"
              type="email"
              placeholder="owner@club.ru"
              {...register("email")}
            />
          </FormField>
          <Button type="submit" className="w-full" loading={isSubmitting}>
            Сформировать ссылку
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") ?? "";
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirm: "" },
  });

  async function onSubmit(values: z.infer<typeof resetSchema>) {
    try {
      await api("/auth/reset-password", {
        method: "POST",
        body: { token, password: values.password },
      });
      toast.success("Пароль обновлён. Войдите с новым паролем.");
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось сменить пароль");
    }
  }

  return (
    <AuthLayout
      title="Новый пароль"
      subtitle="Задайте новый пароль для входа в клуб."
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 text-ink-soft hover:text-primary">
          <ArrowLeft className="size-3.5" />
          Вернуться к входу
        </Link>
      }
    >
      {!token ? (
        <div className="rounded-lg border border-warning/30 bg-warning/5 p-4 text-[12.5px] text-warning">
          Ссылка недействительна: отсутствует токен. Запросите восстановление заново.
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField label="Новый пароль" htmlFor="new-password" error={errors.password?.message}>
            <Input id="new-password" type="password" autoComplete="new-password" {...register("password")} />
          </FormField>
          <FormField label="Повторите пароль" htmlFor="confirm-password" error={errors.confirm?.message}>
            <Input id="confirm-password" type="password" autoComplete="new-password" {...register("confirm")} />
          </FormField>
          <Button type="submit" className="w-full" loading={isSubmitting}>
            Сохранить пароль
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
