import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { applyTheme, getTheme } from "../services/theme";

const OPTIONS = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

/** Light / Dark / System switch. Applies immediately and stays in sync across instances. */
export default function ThemeSelector({ compact = false }) {
  const [pref, setPref] = useState(getTheme);

  useEffect(() => {
    const sync = () => setPref(getTheme());
    window.addEventListener("themechange", sync);
    return () => window.removeEventListener("themechange", sync);
  }, []);

  return (
    <div role="radiogroup" aria-label="Theme" className="flex gap-1 p-1 rounded-xl bg-slate-100">
      {OPTIONS.map((opt) => {
        const { value, label } = opt;
        const Icon = opt.Icon;
        const active = pref === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => applyTheme(value)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg ${compact ? "px-2 py-1.5 text-xs" : "px-3 py-2 text-sm"} font-medium transition ${
              active ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-white"
            }`}
          >
            <Icon size={compact ? 13 : 15} />
            {label}
          </button>
        );
      })}
    </div>
  );
}
