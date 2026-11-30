import { getInterfaceLanguage, setInterfaceLanguage, t } from "@/i18n";
import { RapiMark } from "@/components/rapi-logo";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setRememberSession, useAuthStore } from "@/features/auth/auth-store";
import { api } from "@/lib/api";

const loginSchema = z.object({
  email: z.string().email("Enter a valid administrator email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type LoginValues = z.infer<typeof loginSchema>;

function GoogleLogoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.24-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function GitHubLogoIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="#212134" className="h-[18px] w-[18px]" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.475 2 2 6.588 2 12.253c0 4.533 2.862 8.374 6.838 9.73.5.095.682-.221.682-.494 0-.243-.008-.888-.013-1.742-2.781.618-3.368-1.375-3.368-1.375-.454-1.183-1.11-1.498-1.11-1.498-.907-.636.069-.623.069-.623 1.003.072 1.531 1.057 1.531 1.057.892 1.566 2.34 1.114 2.911.851.091-.663.349-1.116.635-1.373-2.22-.259-4.555-1.138-4.555-5.069 0-1.12.39-2.035 1.029-2.753-.103-.259-.446-1.303.098-2.716 0 0 .839-.275 2.75 1.051A9.35 9.35 0 0 1 12 6.954c.85.004 1.705.118 2.505.345 1.909-1.326 2.746-1.051 2.746-1.051.546 1.413.203 2.457.1 2.716.641.718 1.029 1.633 1.029 2.753 0 3.941-2.339 4.807-4.567 5.061.359.318.679.946.679 1.907 0 1.377-.012 2.487-.012 2.804 0 .275.18.594.688.493C19.14 20.623 22 16.784 22 12.253 22 6.588 17.523 2 12 2z"
      />
    </svg>
  );
}


function applyLanguageAfterLogin(language?: string) {
  if (language && getInterfaceLanguage() !== language) {
    setInterfaceLanguage(language);
    // Module-level copy (nav items, command palette, page titles) is resolved
    // at import time, so reload to render the whole shell in the new language.
    window.location.reload();
    return true;
  }
  return false;
}

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  useEffect(() => {
    document.title = "Login - RAPI Admin";
  }, []);

  const ssoProvidersQuery = useQuery({
    queryKey: ["public-sso-providers"],
    queryFn: api.listPublicSsoProviders,
    retry: false,
  });

  const ssoExchangeMut = useMutation({
    mutationFn: api.exchangeSsoCode,
    onSuccess: (data) => {
      setRememberSession(rememberMe);
      setSession(data);
      if (!applyLanguageAfterLogin(data.user.interfaceLanguage)) {
        queryClient.invalidateQueries();
        navigate("/", { replace: true });
      }
    },
    onError: (err: Error) => {
      setServerError(err.message);
    },
  });

  useEffect(() => {
    const ssoCode = searchParams.get("sso_code");
    const ssoError = searchParams.get("sso_error");
    if (ssoError) {
      setServerError(ssoError);
      setSearchParams({}, { replace: true });
      return;
    }
    if (ssoCode && !ssoExchangeMut.isPending && !ssoExchangeMut.isSuccess) {
      setSearchParams({}, { replace: true });
      ssoExchangeMut.mutate(ssoCode);
    }
  }, [searchParams, setSearchParams, ssoExchangeMut]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const loginMutation = useMutation({
    mutationFn: api.login,
    onSuccess: (data) => {
      setSession(data);
      if (!applyLanguageAfterLogin(data.user.interfaceLanguage)) {
        queryClient.invalidateQueries();
        navigate("/", { replace: true });
      }
    },
    onError: (err: Error) => {
      setServerError(err.message);
    },
  });

  const onSubmit = (values: LoginValues) => {
    setServerError(null);
    loginMutation.mutate(values);
  };

  const enabledProviders = new Set(
    (ssoProvidersQuery.data ?? []).map((p) => p.provider),
  );

  const handleSsoClick = (provider: "google" | "github") => {
    setServerError(null);
    if (!enabledProviders.has(provider)) {
      const label = provider === "google" ? "Google" : "GitHub";
      setServerError(
        `${label} SSO is not configured yet. Sign in with Email & Password and configure it in Settings → Single Sign-On.`,
      );
      return;
    }
    window.location.href = `/api/admin/connect/${provider}`;
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f6f6f9] px-4 py-10">
      <div className="w-full max-w-[460px] rounded-[4px] border border-[#eaeaef] bg-white px-10 py-10 shadow-[0_1px_6px_rgba(33,33,52,0.06)]">
        {/* RAPI brand mark */}
        <RapiMark className="mx-auto h-12 w-12" title={t("RAPI")} />

        <h1 className="mt-5 text-center text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
          {t("Welcome back!")}
        </h1>
        <p className="mt-1.5 text-center text-[14px] text-[#666687]">
          {t("Login to your RAPI account")}
        </p>

        {serverError && (
          <div className="mt-5 rounded-[4px] border border-[#f5c0b8] bg-[#fcecea] px-3.5 py-2.5 text-xs text-[#d02b20]">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-4" noValidate>
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
            >
              {t("Email")}<span className="ml-0.5 text-[#d02b20]">*</span>
            </label>
            <input
              id="email"
              type="email"
              placeholder={t("e.g kai@doe.com")}
              className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#8e8ea9] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
              {...register("email")}
            />
            {errors.email && (
              <p className="mt-1 text-[11px] text-[#d02b20]">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
            >
              {t("Password")}<span className="ml-0.5 text-[#d02b20]">*</span>
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white pr-10 pl-4 text-[13px] text-[#32324d] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-[#666687] hover:text-[#32324d] cursor-pointer"
              >
                {showPassword ? (
                  <Eye className="h-4 w-4" />
                ) : (
                  <EyeOff className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-[11px] text-[#d02b20]">{errors.password.message}</p>
            )}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#32324d]">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-[#dcdce4] accent-[#b7410e]"
            />
            <span>{t("Remember me")}</span>
          </label>

          <button
            type="submit"
            disabled={loginMutation.isPending || ssoExchangeMut.isPending}
            className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-[4px] bg-[#b7410e] text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-60 cursor-pointer"
          >
            {(loginMutation.isPending || ssoExchangeMut.isPending) && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            <span>
              {ssoExchangeMut.isPending
                ? "Completing SSO login..."
                : loginMutation.isPending
                  ? "Logging in..."
                  : "Login"}
            </span>
          </button>
        </form>

        {/* OR LOGIN WITH Divider + Enabled SSO Buttons */}
        {enabledProviders.size > 0 && (
          <>
            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#eaeaef]" />
              <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                {t("OR LOGIN WITH")}
              </span>
              <div className="h-px flex-1 bg-[#eaeaef]" />
            </div>

            <div
              className={
                enabledProviders.size === 1 ? "grid grid-cols-1 gap-3" : "grid grid-cols-2 gap-3"
              }
            >
              {enabledProviders.has("google") && (
                <button
                  type="button"
                  onClick={() => handleSsoClick("google")}
                  aria-label={t("Login with Google")}
                  className="flex h-10 items-center justify-center gap-2 rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
                >
                  <GoogleLogoIcon />
                  <span>{t("Google")}</span>
                </button>
              )}

              {enabledProviders.has("github") && (
                <button
                  type="button"
                  onClick={() => handleSsoClick("github")}
                  aria-label={t("Login with GitHub")}
                  className="flex h-10 items-center justify-center gap-2 rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
                >
                  <GitHubLogoIcon />
                  <span>{t("GitHub")}</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <div className="mt-5 flex items-center gap-4 text-[13px]">
        <Link to="/forgot-password" className="text-[#b7410e] hover:underline">
          {t("Forgot password?")}
        </Link>
      </div>
    </div>
  );
}

const forgotSchema = z.object({
  email: z.string().email("Enter a valid administrator email"),
});

export function ForgotPasswordPage() {
  const [sent, setSent] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ email: string }>({
    resolver: zodResolver(forgotSchema),
  });

  useEffect(() => {
    document.title = "Password Recovery - RAPI Admin";
  }, []);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#f6f6f9] px-4 py-12">
      {/* Top-right language selector */}
      <div className="absolute top-6 right-6">
        <div className="relative">
          <select
            aria-label={t("Interface language")}
            defaultValue="en"
            className="h-9 appearance-none rounded-[4px] border border-[#dcdce4] bg-white pr-8 pl-3 text-xs font-medium text-[#32324d] shadow-[0_1px_2px_rgba(33,33,52,0.04)] focus:border-[#b7410e] focus:outline-none cursor-pointer"
          >
            <option value="en">{t("English")}</option>
          </select>
          <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[10px] text-[#666687]">
            ▾
          </span>
        </div>
      </div>

      {/* Centered Card */}
      <div className="w-full max-w-[490px] rounded-[4px] border border-[#eaeaef] bg-white px-10 py-11 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
        <div className="flex flex-col items-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-[8px] bg-[#b7410e] text-white shadow-sm">
            <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
              <path d="M5 4h14v5h-5v11H9v-6H5V4zm5 5v2h4V9h-4z" />
            </svg>
          </div>
          <h1 className="mt-5 text-[26px] leading-8 font-bold tracking-[-0.02em] text-[#32324d]">
            {t("Password Recovery")}
          </h1>
        </div>

        {sent && (
          <div className="mt-5 rounded-[4px] border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
            {sent}
          </div>
        )}

        <form
          onSubmit={handleSubmit((d) =>
            setSent(`If an account exists for ${d.email}, a recovery link will be dispatched.`),
          )}
          className="mt-7 space-y-5"
          noValidate
        >
          <div>
            <label htmlFor="fp-email" className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
              {t("Email")}<span className="text-[#d02b20]">*</span>
            </label>
            <input
              id="fp-email"
              type="email"
              placeholder={t("e.g. kai@doe.com")}
              {...register("email")}
              className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] placeholder:text-[#8e8ea9] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
            />
            {errors.email && (
              <p className="mt-1 text-[11px] text-[#d02b20]">{errors.email.message}</p>
            )}
          </div>

          <button
            type="submit"
            className="flex h-10 w-full items-center justify-center rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] cursor-pointer"
          >
            {t("Send Email")}
          </button>
        </form>
      </div>

      <div className="mt-5 text-[13px]">
        <Link to="/login" className="text-[#b7410e] hover:underline">
          {t("Ready to sign in?")}
        </Link>
      </div>
    </div>
  );
}

const onboardingSchema = z
  .object({
    firstname: z.string().min(1, "First name is required"),
    lastname: z.string().optional(),
    email: z.string().email("Enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Include at least one uppercase letter")
      .regex(/[0-9]/, "Include at least one number"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: t("Passwords do not match"),
  });

type OnboardingValues = z.infer<typeof onboardingSchema>;

export function OnboardingPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
  });

  const registerMutation = useMutation({
    mutationFn: api.registerAdmin,
    onSuccess: (data) => {
      setSession(data);
      if (!applyLanguageAfterLogin(data.user.interfaceLanguage)) {
        queryClient.invalidateQueries();
        navigate("/", { replace: true });
      }
    },
    onError: (err: Error) => {
      setServerError(err.message);
    },
  });

  const onSubmit = (values: OnboardingValues) => {
    setServerError(null);
    registerMutation.mutate({
      email: values.email,
      password: values.password,
      firstname: values.firstname,
      lastname: values.lastname ?? "",
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
      <div className="w-full max-w-md rounded-md border border-zinc-200 bg-white p-6">
        <div className="mb-4 flex items-center gap-2 text-indigo-700">
          <ShieldCheck className="h-4 w-4" />
          <span className="text-xs font-semibold">{t("Initial Super Admin Registration")}</span>
        </div>

        <h1 className="text-base font-semibold text-zinc-900">{t("Create your first administrator")}</h1>
        <p className="mt-1 text-xs text-zinc-600">
          {t("This account receives the built-in")} <code className="font-mono">{t("strapi-super-admin")}</code>{" "}
          role seeded in SQLite.
        </p>

        {serverError && (
          <div className="mt-4 rounded border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-3.5" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="firstname" className="mb-1 block text-xs font-medium text-zinc-700">
                {t("First name")}
              </label>
              <Input id="firstname" placeholder={t("Ada")} {...register("firstname")} />
              {errors.firstname && (
                <p className="mt-1 text-[11px] text-rose-600">{errors.firstname.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="lastname" className="mb-1 block text-xs font-medium text-zinc-700">
                {t("Last name")}
              </label>
              <Input id="lastname" placeholder={t("Lovelace")} {...register("lastname")} />
            </div>
          </div>

          <div>
            <label htmlFor="ob-email" className="mb-1 block text-xs font-medium text-zinc-700">
              {t("Email")}
            </label>
            <Input
              id="ob-email"
              type="email"
              placeholder={t("ada@rapi.local")}
              {...register("email")}
            />
            {errors.email && (
              <p className="mt-1 text-[11px] text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ob-password"
                className="mb-1 block text-xs font-medium text-zinc-700"
              >
                {t("Password")}
              </label>
              <Input id="ob-password" type="password" {...register("password")} />
              {errors.password && (
                <p className="mt-1 text-[11px] text-rose-600">{errors.password.message}</p>
              )}
            </div>
            <div>
              <label
                htmlFor="confirmPassword"
                className="mb-1 block text-xs font-medium text-zinc-700"
              >
                {t("Confirm password")}
              </label>
              <Input id="confirmPassword" type="password" {...register("confirmPassword")} />
              {errors.confirmPassword && (
                <p className="mt-1 text-[11px] text-rose-600">{errors.confirmPassword.message}</p>
              )}
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={registerMutation.isPending}>
            {registerMutation.isPending ? "Creating account..." : "Initialize administrator"}
          </Button>
        </form>

        <div className="mt-4 text-center text-xs text-zinc-500">
          <Link to="/login" className="hover:text-zinc-900">
            {t("Already have an account? Sign in")}
          </Link>
        </div>
      </div>
    </div>
  );
}

const resetSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: t("Passwords do not match"),
  });

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const code = searchParams.get("code") ?? "";
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ password: string; confirmPassword: string }>({
    resolver: zodResolver(resetSchema),
  });

  useEffect(() => {
    document.title = "Reset Password - RAPI Admin";
  }, []);

  const mutation = useMutation({
    mutationFn: (values: { password: string; confirmPassword: string }) =>
      api.resetPassword({
        code,
        password: values.password,
        passwordConfirmation: values.confirmPassword,
      }),
    onSuccess: () => setDone(true),
    onError: (e: Error) => setError(e.message),
  });

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f6f6f9] px-4 py-12">
      <div className="w-full max-w-[490px] rounded-[4px] border border-[#eaeaef] bg-white px-10 py-11 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
        <div className="flex flex-col items-center">
          <RapiMark className="h-12 w-12" />
          <h1 className="mt-5 text-[26px] leading-8 font-bold tracking-[-0.02em] text-[#32324d]">
            {t("Reset Password")}
          </h1>
        </div>

        {done ? (
          <div className="mt-7 space-y-4 text-center">
            <p className="text-[13px] text-[#4a4a6a]">
              {t("Your password has been reset successfully.")}
            </p>
            <Button className="w-full" onClick={() => navigate("/login", { replace: true })}>
              {t("Sign in")}
            </Button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit((values) => mutation.mutate(values))}
            className="mt-7 space-y-5"
            noValidate
          >
            {!code && (
              <p className="rounded-[4px] border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {t("Missing or invalid reset code. Open the link from your recovery email.")}
              </p>
            )}
            {error && (
              <p className="rounded-[4px] border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {error}
              </p>
            )}
            <div>
              <label htmlFor="rp-password" className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                {t("New password")}
              </label>
              <input
                id="rp-password"
                type="password"
                autoComplete="new-password"
                {...register("password")}
                className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
              />
              {errors.password && (
                <p className="mt-1 text-[11px] text-[#d02b20]">{errors.password.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="rp-confirm" className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                {t("Confirm password")}
              </label>
              <input
                id="rp-confirm"
                type="password"
                autoComplete="new-password"
                {...register("confirmPassword")}
                className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-[11px] text-[#d02b20]">{errors.confirmPassword.message}</p>
              )}
            </div>
            <Button type="submit" className="w-full" disabled={!code || mutation.isPending}>
              {mutation.isPending ? t("Resetting...") : t("Reset password")}
            </Button>
          </form>
        )}
      </div>
      <div className="mt-5 text-[13px]">
        <Link to="/login" className="text-[#b7410e] hover:underline">
          {t("Ready to sign in?")}
        </Link>
      </div>
    </div>
  );
}
