import { useEffect, useState } from "react";
import { confirmRename, scanLibrary, type RenameCandidate, type ScanResult } from "./api";

interface ScannerPanelProps {
  libraryPath: string;
}

export function ScannerPanel({ libraryPath }: ScannerPanelProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);

  async function handleScan() {
    setBusy(true);
    setError(null);
    try {
      setResult(await scanLibrary(libraryPath));
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  // Roda sozinho sempre que a biblioteca fica pronta (abertura do app ou
  // troca de pasta) - deixar isso manual induzia o usuário a esquecer de
  // atualizar o catálogo. O botão abaixo continua disponível pra re-scan
  // sob demanda (ex: usuário acabou de copiar arquivos novos).
  useEffect(() => {
    handleScan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libraryPath]);

  async function handleConfirm(candidate: RenameCandidate) {
    try {
      await confirmRename(libraryPath, candidate.missingVideoId, candidate.newPath);
      setResult((prev) =>
        prev
          ? {
              ...prev,
              renameCandidates: prev.renameCandidates.filter(
                (c) => c.missingVideoId !== candidate.missingVideoId,
              ),
            }
          : prev,
      );
    } catch (err) {
      setError(String(err));
    }
  }

  return (
    <section className="panel">
      <h2>Sincronização</h2>
      <p className="panel-hint">
        A pasta <code>videos/</code> é varrida automaticamente ao abrir a
        biblioteca: adiciona vídeos novos, marca como ausentes os que
        sumiram e sugere reconexão para arquivos que parecem ter sido
        renomeados ou movidos.
      </p>

      <div className="inline-form">
        <button onClick={handleScan} disabled={busy}>
          {busy ? "Buscando..." : "Buscar novamente"}
        </button>
      </div>

      {error && <p className="error-text">{error}</p>}

      {result && (
        <div className="scan-summary">
          <p className="panel-hint">
            {result.added.length} novo(s), {result.markedMissing.length} marcado(s)
            como ausente(s), {result.renameCandidates.length} possível(is)
            renomeio(s).
          </p>

          {result.renameCandidates.length > 0 && (
            <ul className="video-list">
              {result.renameCandidates.map((candidate) => (
                <li key={candidate.missingVideoId} className="category-row">
                  <span>
                    {candidate.missingPath} → {candidate.newPath}
                  </span>
                  <button onClick={() => handleConfirm(candidate)}>
                    Confirmar renomeio
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
