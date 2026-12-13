import { useTheme } from "../../context/ThemeContext";
import "./Logo.css";

export default function Logo() {
  const { isDark } = useTheme();

  return (
    <div className="bb-logo-container">
      <span
        style={{
          fontWeight: 800,
          fontSize: "1.4rem",
          letterSpacing: "-0.02em",
          color: isDark ? "#ffffff" : "#1a1a1a",
        }}
      >
        Bite·Back
      </span>
    </div>
  );
}
