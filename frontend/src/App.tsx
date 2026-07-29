import { DesignModeProvider, useDesignMode } from "./lib/designMode";
import { ClassicApp } from "./design/classic/ClassicApp";
import { MaterialApp } from "./design/material/MaterialApp";

function AppShell() {
  const { mode } = useDesignMode();
  return mode === "material" ? <MaterialApp /> : <ClassicApp />;
}

function App() {
  return (
    <DesignModeProvider>
      <AppShell />
    </DesignModeProvider>
  );
}

export default App;
