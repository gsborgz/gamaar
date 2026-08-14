import { useState } from "react";
import {
  bootstrapLibrary,
  chooseLibraryFolder,
  setLastLibraryPath,
  type LibraryStatus,
} from "./api";

interface LibraryPickerProps {
  libraryPath: string | null;
  onLibraryReady: (path: string) => void;
}

export function LibraryPicker({ libraryPath, onLibraryReady }: LibraryPickerProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<LibraryStatus | null>(null);

  async function handleChoose() {
    setError(null);
    setBusy(true);
    try {
      const picked = await chooseLibraryFolder();
      if (!picked) return;
      const result = await bootstrapLibrary(picked);
      await setLastLibraryPath(picked);
      setStatus(result);
      onLibraryReady(picked);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>Biblioteca</h2>
      <p className="panel-hint">
        Selecione a pasta que contém (ou vai conter) as subpastas{" "}
        <code>videos/</code> e <code>images/</code>.
      </p>
      <div className="inline-form">
        <input
          type="text"
          readOnly
          value={libraryPath ?? ""}
          placeholder="Nenhuma pasta selecionada"
        />
        <button onClick={handleChoose} disabled={busy}>
          {busy ? "Selecionando..." : "Escolher pasta"}
        </button>
      </div>
      {error && <p className="error-text">{error}</p>}
      {status && (
        <p className="panel-hint">
          {status.catalogCreated
            ? "catalog.json criado nessa pasta."
            : "catalog.json existente carregado."}
        </p>
      )}
    </section>
  );
}
