import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

export default function ThemeSwitch() {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      className="bb-theme-switch"
      role="switch"
      aria-label="Modo oscuro"
      aria-checked={isDark}
      onClick={toggleTheme}
    >
      <span className="bb-theme-thumb">
        {isDark ? <Moon size={13} /> : <Sun size={13} />}
      </span>
    </button>
  );
}