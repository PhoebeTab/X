import { useEffect, useState } from "react";
import { Footer, Header } from "./components/Header";
import { SettingsModal } from "./components/SettingsModal";
import { SettingsProvider } from "./components/SettingsContext";
import { UpdateNotice } from "./components/UpdateNotice";
import { VersionProvider } from "./lib/useVersionCheck";
import { Home } from "./pages/Home";
import { Module01 } from "./pages/Module01";
import { Module02 } from "./pages/Module02";
import { Module03 } from "./pages/Module03";
import { Module04 } from "./pages/Module04";
import { Module05 } from "./pages/Module05";
import { Module06 } from "./pages/Module06";
import { Module07 } from "./pages/Module07";

function useHashRoute() {
  const [hash, setHash] = useState(() => window.location.hash || "#/");
  useEffect(() => {
    const on = () => {
      setHash(window.location.hash || "#/");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return hash;
}

function Routes() {
  const hash = useHashRoute();
  if (hash.startsWith("#/01")) return <Module01 />;
  if (hash.startsWith("#/02")) return <Module02 />;
  if (hash.startsWith("#/03")) return <Module03 />;
  if (hash.startsWith("#/04")) return <Module04 />;
  if (hash.startsWith("#/05")) return <Module05 />;
  if (hash.startsWith("#/06")) return <Module06 />;
  if (hash.startsWith("#/07")) return <Module07 />;
  return <Home />;
}

export default function App() {
  return (
    <SettingsProvider>
      <VersionProvider>
      <Header />
      <UpdateNotice />
      <Routes />
      <Footer />
      <SettingsModal />
      </VersionProvider>
    </SettingsProvider>
  );
}
