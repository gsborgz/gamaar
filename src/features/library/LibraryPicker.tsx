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
    <div className="field">
      <label className="field-label">Pasta da biblioteca</label>
      <input
        className="input"
        type="text"
        readOnly
        value={libraryPath ?? ""}
        placeholder="Nenhuma pasta selecionada"
        style={{ marginTop: 6 }}
      />
      <button
        type="button"
        className="btn btn-secondary btn-block"
        onClick={handleChoose}
        disabled={busy}
        style={{ marginTop: 10 }}
      >
        {busy ? "Selecionando..." : "Selecionar pasta..."}
      </button>
      {error && <p className="error-text">{error}</p>}
      {status && (
        <p className="panel-hint">
          {status.catalogCreated
            ? "catalog.json criado nessa pasta."
            : "catalog.json existente carregado."}
        </p>
      )}
    </div>
  );
}
