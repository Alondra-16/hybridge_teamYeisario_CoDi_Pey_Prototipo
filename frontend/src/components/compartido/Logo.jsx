import { useTheme } from "../../context/ThemeContext";
import logoLight from "../../assets/BiteBackClaro.png";
import logoDark from "../../assets/BiteBackOscuro.png";
import "./Logo.css";

export default function Logo() {
  const { isDark } = useTheme();

  return (
    <div className="bb-logo-container">
      <img
        className="bb-brand-logo"
        src={isDark ? logoDark : logoLight}
        alt="Bite·Back"
      />
    </div>
  );
}

