import { useState, type MouseEvent } from "react";
import { LibraryPicker } from "../library/LibraryPicker";
import type { RenameCandidate } from "../scanner/api";

interface SettingsDialogProps {
  libraryPath: string | null;
  onLibraryReady: (path: string) => void;
  videoCount: number;
  lastScanLabel: string;
  onRescan: () => Promise<void>;
  renameCandidates: RenameCandidate[];
  onConfirmRename: (candidate: RenameCandidate) => Promise<void>;
  onClose: () => void;
}

export function SettingsDialog({
  libraryPath,
  onLibraryReady,
  videoCount,
  lastScanLabel,
  onRescan,
  renameCandidates,
  onConfirmRename,
  onClose,
}: SettingsDialogProps) {
  const [rescanning, setRescanning] = useState(false);

  async function handleRescan() {
    setRescanning(true);
    try {
      await onRescan();
    } finally {
      setRescanning(false);
    }
  }

  function stopProp(event: MouseEvent) {
    event.stopPropagation();
  }

  return (
    <div className="dialog-backdrop" style={{ zIndex: 60 }} onClick={onClose}>
      <div className="dialog" onClick={stopProp}>
        <div className="dialog-title">Configurações</div>
        <div className="dialog-body">
          <LibraryPicker libraryPath={libraryPath} onLibraryReady={onLibraryReady} />

          {libraryPath && (
            <>
              <p className="panel-hint" style={{ margin: 0 }}>
                {videoCount} vídeo(s) catalogado(s) · Última verificação: {lastScanLabel}
              </p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleRescan}
                disabled={rescanning}
              >
                {rescanning ? "Escaneando..." : "Escanear novamente"}
              </button>
            </>
          )}

          {renameCandidates.length > 0 && (
            <div className="rename-candidates">
              <p className="field-label" style={{ marginBottom: 6 }}>
                Parecem ser arquivos renomeados/movidos
              </p>
              {renameCandidates.map((candidate) => (
                <div key={candidate.missingVideoId} className="rename-candidate-row">
                  <span className="panel-hint" style={{ margin: 0 }}>
                    {candidate.missingPath} → {candidate.newPath}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => onConfirmRename(candidate)}
                  >
                    Confirmar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
