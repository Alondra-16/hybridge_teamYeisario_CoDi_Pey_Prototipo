// import { useTheme } from "../../context/ThemeContext";
// import logoLight from "../../assets/BiteBackClaro.png";
// import logoDark from "../../assets/BiteBackOscuro.png";
// import "./Logo.css";
//
// export default function Logo() {
//   const { isDark } = useTheme();
//
//   return (
//     <div className="bb-logo-container">
//       <img
//         className="bb-brand-logo"
//         src={isDark ? logoDark : logoLight}
//         alt="Bite·Back"
//       />
//     </div>
//   );
// }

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
