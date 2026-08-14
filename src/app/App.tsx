import { useEffect, useState } from "react";
import { bootstrapLibrary, getLastLibraryPath } from "../features/library/api";
import { LibraryPicker } from "../features/library/LibraryPicker";
import { CategoriesManager } from "../features/categories/CategoriesManager";
import "./App.css";

function App() {
  const [libraryPath, setLibraryPath] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const last = await getLastLibraryPath();
        if (last) {
          await bootstrapLibrary(last);
          setLibraryPath(last);
        }
      } catch (err) {
        setRestoreError(String(err));
      } finally {
        setRestoring(false);
      }
    })();
  }, []);

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1>JustWatch</h1>
      </header>

      {restoring ? (
        <p className="panel-hint">Carregando...</p>
      ) : (
        <>
          {restoreError && <p className="error-text">{restoreError}</p>}
          <LibraryPicker libraryPath={libraryPath} onLibraryReady={setLibraryPath} />
          {libraryPath && <CategoriesManager libraryPath={libraryPath} />}
        </>
      )}
    </main>
  );
}

export default App;
