"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/language";

type PasswordFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minLength?: number;
  required?: boolean;
  /** Spacing above the field, e.g. "mt-4". */
  wrapperClassName?: string;
};

/**
 * Password input with a show/hide toggle (owner, 2026-11-29):
 * the owner wants to SEE the password he types instead of dots.
 * The toggle only switches the input between type="password" and
 * type="text" — it does not touch any auth logic. Each field keeps
 * its own show/hide state.
 */
export default function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  minLength,
  required = true,
  wrapperClassName = "",
}: PasswordFieldProps) {
  const { t } = useLanguage();
  const [show, setShow] = useState(false);
  return (
    <div className={wrapperClassName}>
      <label className="block text-sm font-semibold text-navy" htmlFor={id}>
        {label}
      </label>
      <div className="relative mt-2">
        <input
          id={id}
          type={show ? "text" : "password"}
          required={required}
          minLength={minLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="current-password"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-16 text-sm text-slate-700"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? t("auth.hidePasswordLabel") : t("auth.showPasswordLabel")}
          aria-pressed={show}
          className="absolute inset-y-0 right-0 px-3 text-sm font-semibold text-cyan-dark hover:text-navy"
        >
          {show ? t("auth.hidePassword") : t("auth.showPassword")}
        </button>
      </div>
    </div>
  );
}
