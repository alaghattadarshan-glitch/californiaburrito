import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

type Scheme = "light" | "dark";

function getSystemScheme(): Scheme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getRenderedScheme(): Scheme {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  const content = meta?.content;
  if (content === "light" || content === "dark") return content;
  return getSystemScheme();
}

export function DarkModeToggle() {
  const [rendered, setRendered] = useState<Scheme>(getRenderedScheme);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setRendered(getRenderedScheme());
    mq.addEventListener("change", sync);
    window.addEventListener("storage", sync);
    return () => {
      mq.removeEventListener("change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const toggle = () => {
    const current = getRenderedScheme();
    const target: Scheme = current === "dark" ? "light" : "dark";
    const system = getSystemScheme();
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');

    try {
      if (target === system) {
        localStorage.removeItem("color-scheme");
        if (meta) meta.content = "light dark";
      } else {
        localStorage.setItem("color-scheme", target);
        if (meta) meta.content = target;
      }
    } catch {
      if (meta) meta.content = target;
    }
    setRendered(target);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={rendered === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      title={rendered === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className="inline-flex items-center justify-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] p-2 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    >
      {rendered === "dark" ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}
