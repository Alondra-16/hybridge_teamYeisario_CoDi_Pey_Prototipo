import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, ScanLine } from "lucide-react";
import "./EscanerQR.css";

export const pickupCode = (id) => `BITEBACK-RECOGIDA:${id}`;

export default function EscanerQR({ onVerify, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const frameRef = useRef(0);
  const session = useRef(0);
  const verifyRef = useRef(onVerify);
  verifyRef.current = onVerify;

  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [message, setMessage] = useState("");
  const [code, setCode] = useState("");

  const stop = () => {
    session.current++;
    cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  useEffect(
    () => () => {
      session.current++;
      cancelAnimationFrame(frameRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    },
    []
  );

  const verify = async (value) => {
    stop();
    setActive(false);
    setBusy(false);
    setVerifying(true);
    setMessage("");
    try {
      const error = await verifyRef.current(value.trim());
      if (error) setMessage(error);
    } finally {
      setVerifying(false);
    }
  };

  const start = async () => {
    stop();
    const token = session.current;
    setBusy(true);
    setMessage("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (token !== session.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();
      if (token !== session.current) return;
      setActive(true);
      setBusy(false);

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const scan = () => {
        if (token !== session.current) return;
        if (video.readyState >= 2 && video.videoWidth && ctx) {
          const scale = Math.min(1, 640 / video.videoWidth);
          canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
          canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const result = jsQR(pixels.data, pixels.width, pixels.height);
          if (result?.data) {
            verify(result.data);
            return;
          }
        }
        frameRef.current = requestAnimationFrame(scan);
      };
      frameRef.current = requestAnimationFrame(scan);
    } catch {
      if (token !== session.current) return;
      stop();
      setBusy(false);
      setActive(false);
      setMessage(
        "No se pudo abrir la cámara. Introduce el código de 6 caracteres manualmente."
      );
    }
  };

  return (
    <div className="pd-modal-overlay">
      <div
        className="pd-modal bb-qr"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bb-qr-title"
      >
        <h3 id="bb-qr-title">Verificar recogida</h3>
        <p>Introduce el código de 6 caracteres que recibió el comprador al pagar.</p>

        <div className="bb-qr-view" hidden={!active && !busy}>
          <video ref={videoRef} muted playsInline />
          <div className="bb-qr-frame" />
        </div>

        <button
          type="button"
          className="pd-action"
          disabled={busy || verifying}
          onClick={
            active
              ? () => {
                  stop();
                  setActive(false);
                }
              : start
          }
        >
          <Camera size={18} />{" "}
          {busy ? "Abriendo cámara…" : active ? "Detener cámara" : "Abrir cámara"}
        </button>

        <label className="bb-qr-label">
          Código de recolección
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Ej. K7M9P2"
            maxLength={32}
          />
        </label>

        <button
          type="button"
          className="pd-action"
          disabled={!code.trim() || verifying}
          onClick={() => verify(code)}
        >
          <ScanLine size={18} />{" "}
          {verifying ? "Validando..." : "Verificar código"}
        </button>

        {message && (
          <p className="bb-qr-error" role="alert">
            {message}
          </p>
        )}

        <button
          type="button"
          className="pd-cancel-btn bb-qr-close"
          onClick={() => {
            stop();
            onClose();
          }}
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}