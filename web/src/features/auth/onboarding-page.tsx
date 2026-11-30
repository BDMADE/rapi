import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, Eye, EyeOff, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { z } from "zod";

import { RapiMark } from "@/components/rapi-logo";
import { useAuthStore } from "@/features/auth/auth-store";
import { getInterfaceLanguage, setInterfaceLanguage, t } from "@/i18n";
import { LANGUAGE_OPTIONS, type Locale } from "@/i18n/locales";
import { api } from "@/lib/api";

const ROLE_OPTIONS = [
  "Front-end developer",
  "Back-end developer",
  "Full-stack developer",
  "Content Manager",
  "Content Creator",
  "Other",
] as const;

type Role = (typeof ROLE_OPTIONS)[number];

const accountSchema = z
  .object({
    firstname: z.string().min(1, "First name is required"),
    lastname: z.string().optional(),
    email: z.string().email("Enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Include at least one uppercase letter")
      .regex(/[a-z]/, "Include at least one lowercase letter")
      .regex(/[0-9]/, "Include at least one number"),
    confirmPassword: z.string(),
    newsletter: z.boolean().optional(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type AccountValues = z.infer<typeof accountSchema>;

const inputClass =
  "h-10 w-full rounded-[3px] border border-[#32324d] bg-[#181826] px-3.5 text-[13px] text-[#f6f6f9] placeholder:text-[#8e8ea9] outline-none transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]/40";

const labelClass = "mb-1.5 block text-[12px] font-semibold text-[#f6f6f9]";

const primaryButtonClass =
  "flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[3px] bg-[#b7410e] text-[13px] font-semibold text-white transition-colors hover:bg-[#9a350a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff9a6b] disabled:cursor-not-allowed disabled:opacity-60";

function LanguageSelector() {
  const [locale, setLocale] = useState<Locale>(() => getInterfaceLanguage());
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const current =
    LANGUAGE_OPTIONS.find((option) => option.code === locale) ?? LANGUAGE_OPTIONS[0];

  return (
    <div ref={rootRef} className="absolute top-5 right-5 z-30 sm:top-6 sm:right-6">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 min-w-[106px] cursor-pointer items-center justify-between gap-3 rounded-[3px] border border-[#32324d] bg-[#212134] px-3 text-[12px] text-[#f6f6f9] transition-colors hover:border-[#b7410e] focus-visible:outline-2 focus-visible:outline-[#b7410e]"
      >
        <span>{current.nativeLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#8e8ea9] transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={t("Interface language")}
          className="absolute top-[calc(100%+6px)] right-0 max-h-64 w-44 overflow-y-auto rounded-[3px] border border-[#32324d] bg-[#2c2c42] py-1 shadow-[0_12px_32px_rgba(0,0,0,0.4)]"
        >
          {LANGUAGE_OPTIONS.map((option) => (
            <li key={option.code}>
              <button
                type="button"
                role="option"
                aria-selected={option.code === locale}
                onClick={() => {
                  setInterfaceLanguage(option.code);
                  setLocale(option.code);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-[12px] transition-colors hover:bg-[#3a3a52] ${
                  option.code === locale ? "text-[#ff9a6b]" : "text-[#f6f6f9]"
                }`}
              >
                {option.nativeLabel}
                {option.code === locale && <span aria-hidden="true">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RoleSelect({
  value,
  onChange,
  invalid,
}: {
  value: Role | "";
  onChange: (role: Role) => void;
  invalid: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const choose = (role: Role) => {
    onChange(role);
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!open && (event.key === "Enter" || event.key === " " || event.key === "ArrowDown")) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (event.key === "ArrowDown" && open) {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % ROLE_OPTIONS.length);
    } else if (event.key === "ArrowUp" && open) {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? ROLE_OPTIONS.length - 1 : index - 1));
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      choose(ROLE_OPTIONS[activeIndex < 0 ? 0 : activeIndex]);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={onKeyDown}
        className={`flex h-10 w-full cursor-pointer items-center justify-between rounded-[3px] border bg-[#181826] px-3.5 text-left text-[13px] outline-none transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]/40 ${
          invalid ? "border-[#ff6b5e]" : "border-[#32324d]"
        }`}
      >
        <span className={value ? "text-[#f6f6f9]" : "text-[#8e8ea9]"}>
          {value || t("Select an option")}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-[#8e8ea9]" />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute top-[calc(100%+6px)] right-0 left-0 z-20 max-h-[168px] overflow-y-auto rounded-[3px] border border-[#32324d] bg-[#2c2c42] py-1 shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
        >
          {ROLE_OPTIONS.map((role, index) => (
            <li key={role} role="option" aria-selected={value === role}>
              <button
                type="button"
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(role)}
                className={`flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-[13px] transition-colors ${
                  index === activeIndex ? "bg-[#3a3a52] text-white" : "text-[#c8c8d6]"
                }`}
              >
                {role}
                {value === role && <span className="text-[#ff9a6b]">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const queryClient = useQueryClient();

  const [step, setStep] = useState<"account" | "role">("account");
  const [account, setAccount] = useState<AccountValues | null>(null);
  const [role, setRole] = useState<Role | "">("");
  const [roleError, setRoleError] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AccountValues>({
    resolver: zodResolver(accountSchema),
  });

  useEffect(() => {
    document.title = "Welcome to RAPI! - RAPI Admin";
  }, []);

  const registerMutation = useMutation({
    mutationFn: api.registerAdmin,
    onSuccess: (data) => {
      setSession(data);
      queryClient.invalidateQueries();
      navigate("/", { replace: true });
    },
    onError: (error: Error) => {
      setServerError(error.message);
      setStep("account");
    },
  });

  const onAccountSubmit = (values: AccountValues) => {
    setServerError(null);
    setAccount(values);
    setStep("role");
  };

  const onFinish = () => {
    if (!role) {
      setRoleError(true);
      return;
    }
    setRoleError(false);
    setServerError(null);

    if (!account) {
      setStep("account");
      return;
    }

    registerMutation.mutate({
      email: account.email,
      password: account.password,
      firstname: account.firstname,
      lastname: account.lastname ?? "",
    });
  };

  return (
    <div className="relative flex min-h-screen items-start justify-center bg-[#181826] px-4 py-12 sm:py-[72px]">
      <LanguageSelector />

      <main className="w-full max-w-[500px] rounded-[4px] border border-[#32324d] bg-[#212134] px-6 py-9 shadow-[0_16px_48px_rgba(0,0,0,0.18)] sm:px-12 sm:py-10">
        <div className="flex flex-col items-center">
          <RapiMark className="h-11 w-11" title={t("RAPI")} />

          {step === "account" ? (
            <>
              <h1 className="mt-5 text-center text-[24px] leading-8 font-bold tracking-[-0.01em] text-white">
                {t("Welcome to RAPI!")}
              </h1>
              <p className="mt-3 max-w-[360px] text-center text-[13px] leading-[21px] text-[#a5a5ba]">
                {t(
                  "Credentials are only used to authenticate in RAPI. All saved data will be stored in your database.",
                )}
              </p>
            </>
          ) : (
            <h1 className="mt-5 text-center text-[24px] leading-8 font-bold tracking-[-0.01em] text-white">
              {t("Tell us a bit more")}
              <br />
              {t("about yourself")}
            </h1>
          )}
        </div>

        {serverError && (
          <div
            role="alert"
            className="mt-6 rounded-[3px] border border-[#7a3540] bg-[#3a2029] px-3.5 py-2.5 text-[12px] text-[#ff9b9b]"
          >
            {serverError}
          </div>
        )}

        {step === "account" ? (
          <form onSubmit={handleSubmit(onAccountSubmit)} className="mt-8 space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="firstname" className={labelClass}>
                  {t("First name")}
                  <span className="ml-0.5 text-[#ff6b5e]">*</span>
                </label>
                <input id="firstname" className={inputClass} {...register("firstname")} />
                {errors.firstname && (
                  <p className="mt-1 text-[11px] text-[#ff6b5e]">{errors.firstname.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="lastname" className={labelClass}>
                  {t("Last name")}
                </label>
                <input id="lastname" className={inputClass} {...register("lastname")} />
              </div>
            </div>

            <div>
              <label htmlFor="ob-email" className={labelClass}>
                {t("Email")}
                <span className="ml-0.5 text-[#ff6b5e]">*</span>
              </label>
              <input id="ob-email" type="email" className={inputClass} {...register("email")} />
              {errors.email && (
                <p className="mt-1 text-[11px] text-[#ff6b5e]">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="ob-password" className={labelClass}>
                {t("Password")}
                <span className="ml-0.5 text-[#ff6b5e]">*</span>
              </label>
              <div className="relative">
                <input
                  id="ob-password"
                  type={showPassword ? "text" : "password"}
                  className={`${inputClass} pr-10`}
                  {...register("password")}
                />
                <button
                  type="button"
                  aria-label={showPassword ? t("Hide password") : t("Show password")}
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[#8e8ea9] hover:text-white"
                >
                  {showPassword ? (
                    <Eye className="h-4 w-4" />
                  ) : (
                    <EyeOff className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-[11px] text-[#ff6b5e]">{errors.password.message}</p>
              )}
              <p className="mt-1.5 text-[11px] leading-4 text-[#8e8ea9]">
                {t("Must be at least 8 characters, 1 uppercase, 1 lowercase & 1 number")}
              </p>
            </div>

            <div>
              <label htmlFor="ob-confirm" className={labelClass}>
                {t("Confirm Password")}
                <span className="ml-0.5 text-[#ff6b5e]">*</span>
              </label>
              <div className="relative">
                <input
                  id="ob-confirm"
                  type={showConfirmPassword ? "text" : "password"}
                  className={`${inputClass} pr-10`}
                  {...register("confirmPassword")}
                />
                <button
                  type="button"
                  aria-label={showConfirmPassword ? t("Hide password") : t("Show password")}
                  onClick={() => setShowConfirmPassword((value) => !value)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[#8e8ea9] hover:text-white"
                >
                  {showConfirmPassword ? (
                    <Eye className="h-4 w-4" />
                  ) : (
                    <EyeOff className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="mt-1 text-[11px] text-[#ff6b5e]">{errors.confirmPassword.message}</p>
              )}
            </div>

            <label className="flex cursor-pointer items-start gap-2 pt-1">
              <span className="relative mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                <input
                  type="checkbox"
                  {...register("newsletter")}
                  className="peer h-4 w-4 cursor-pointer appearance-none rounded-[3px] border border-[#454560] bg-[#181826] checked:border-[#b7410e] checked:bg-[#b7410e] focus-visible:outline-2 focus-visible:outline-[#b7410e]"
                />
                <Check className="pointer-events-none absolute h-3 w-3 text-white opacity-0 peer-checked:opacity-100" />
              </span>
              <span className="text-[12px] leading-[18px] text-[#a5a5ba]">
                {t(
                  "Keep me updated about new features & upcoming improvements (by doing this you accept the",
                )}{" "}
                <a
                  href="#"
                  onClick={(event) => event.preventDefault()}
                  className="text-[#f6f6f9] underline underline-offset-2 hover:text-[#ff9a6b]"
                >
                  {t("terms")}
                </a>{" "}
                {t("and the")}{" "}
                <a
                  href="#"
                  onClick={(event) => event.preventDefault()}
                  className="text-[#f6f6f9] underline underline-offset-2 hover:text-[#ff9a6b]"
                >
                  {t("privacy policy")}
                </a>
                {t(").")}
              </span>
            </label>

            <button type="submit" className={`${primaryButtonClass} mt-1`}>
              {t("Let's start")}
            </button>
          </form>
        ) : (
          <div className="mt-10">
            <label className={labelClass}>{t("What type of work do you do?")}</label>
            <RoleSelect
              value={role}
              invalid={roleError}
              onChange={(value) => {
                setRole(value);
                setRoleError(false);
              }}
            />
            {roleError && (
              <p className="mt-1.5 text-[11px] text-[#ff6b5e]">{t("Please select an option")}</p>
            )}

            <button
              type="button"
              onClick={onFinish}
              disabled={registerMutation.isPending}
              className={`${primaryButtonClass} mt-6`}
            >
              {registerMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {registerMutation.isPending ? t("Creating account...") : t("Continue")}
            </button>

            <button
              type="button"
              onClick={() => setStep("account")}
              className="mx-auto mt-4 block cursor-pointer text-[12px] text-[#8e8ea9] hover:text-white"
            >
              {t("Back")}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
