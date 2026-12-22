import { useLayoutEffect, useState } from "react";
import { ScanFace, Loader2 } from "lucide-react";
import { LIGHT, FONT_DISPLAY, FONT_UI } from "../lib/constants";
import { verifyFaceId } from "../lib/webauthn";
import { L } from "../lib/i18n";
import { closeOpening, INK_SHEET, sealTop, statusColor } from "../lib/opening";

export default function LockScreen({ credentialId, onUnlock, t = LIGHT }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [top] = useState(sealTop);
  useLayoutEffect(() => { if (t.lux) { statusColor(INK_SHEET); closeOpening(true); } }, [t.lux]);

  const handleUnlock = async () => {
    setBusy(true);
    setError(null);
    try {
      const ok = await verifyFaceId(credentialId);
      if (ok) onUnlock();
      else setError(L("Couldn't verify. Try again.", "مقدرتش أتأكد. جرّب تاني."));
    } catch (e) {
      setError(L("Cancelled or not recognized. Try again.", "اتلغى أو متعرفش عليك. جرّب تاني."));
    } finally {
      setBusy(false);
    }
  };
  const label = busy ? L("Verifying\u2026", "بيتأكد\u2026") : L("Unlock with Face ID", "افتح بـ Face ID");

  // the opening sheet itself, seal in the same place: locking and opening are one picture
  if (t.lux) return (
    <div className="ink-sheet fixed inset-0 z-50" data-no-tr style={{ fontFamily: FONT_UI }}>
      <h1><img className="ink-seal" src="/launch/seal.webp" alt="Mega Ledger" style={{ top }} /></h1>
      <div className="absolute inset-x-0 mx-auto px-6" style={{ maxWidth: 400, bottom: "calc(env(safe-area-inset-bottom) + 36px)", animation: "ml-fadein .5s .1s both" }}>
        <div className="mb-3 text-center text-[14px]" role="status" style={{ minHeight: 20, color: "#F0C4CD" }}>{error}</div>
        <button onClick={handleUnlock} disabled={busy} className="l-btn w-full flex items-center justify-center gap-2.5 active:opacity-70" style={{ background: "#FAFBF8", color: "#1C2C54" }}>
          {busy ? <Loader2 size={20} className="animate-spin" /> : <ScanFace size={22} />}<span>{label}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center px-8" style={{ background: t.ink }}>
      <div className="w-16 h-16 rounded-full flex items-center justify-center mb-6" style={{ background: "rgba(246,243,236,0.1)" }}>
        <ScanFace size={30} color={t.bg} />
      </div>
      <div style={{ fontFamily: FONT_DISPLAY, fontSize: 22, color: t.bg }} className="mb-1">Mega Ledger</div>
      <div className="text-[13px] mb-8" style={{ color: "rgba(246,243,236,0.6)" }}>{L("Locked for your privacy", "مقفول لخصوصيتك")}</div>

      <button
        onClick={handleUnlock}
        disabled={busy}
        className="flex items-center gap-2 px-6 py-3 rounded-full active:opacity-70"
        style={{ background: t.bg, color: t.ink }}
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <ScanFace size={16} />}
        <span className="text-[14px] font-medium">{label}</span>
      </button>

      {error && <div className="mt-4 text-[12.5px]" style={{ color: t.red }}>{error}</div>}
    </div>
  );
}
