import { useState } from "react";
import "./App.css";
import Home from "./pages/consumidor/Home";
import HomeVendedor from "./pages/vendedor/HomeVendedor";

function App() {
  const [role, setRole] = useState("comprador");

  return (
    <main className="mobile-app">
      {role === "vendedor" ? (
        <HomeVendedor role={role} setRole={setRole} />
      ) : (
        <Home role={role} setRole={setRole} />
      )}
    </main>
  );
}

export default App;
