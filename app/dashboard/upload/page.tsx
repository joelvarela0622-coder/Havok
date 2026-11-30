"use client";

import { useEffect, useState } from "react";

function BuildCard({
  title,
  kind,
  meta,
  onDone,
}: {
  title: string;
  kind: "cheat" | "driver";
  meta: any;
  onDone: () => void;
}) {
  const [version, setVersion] = useState("1.0.0");
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload() {
    if (!file) {
      setMsg("Pick a file first");
      return;
    }
    setBusy(true);
    setMsg("Uploading...");
    try {
      const CHUNK = 512 * 1024;
      const buf = await file.arrayBuffer();
      const total = buf.byteLength;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      let offset = 0;
      let done = false;
      while (offset < total && !done) {
        const slice = buf.slice(offset, Math.min(offset + CHUNK, total));
        const r = await fetch("/api/admin/upload/chunk", {
          method: "POST",
          headers: {
            "x-upload-id": id,
            "x-offset": String(offset),
            "x-total": String(total),
            "x-name": file.name,
            "x-version": version,
            "x-kind": kind,
            "Content-Type": "application/octet-stream",
          },
          body: slice,
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.ok) {
          setMsg(d.error || `Upload failed at ${offset}`);
          setBusy(false);
          return;
        }
        offset += slice.byteLength;
        done = !!d.done;
      }
      setMsg(`Uploaded ${file.name} (${(total / 1024 / 1024).toFixed(2)} MB)`);
      onDone();
    } catch (e: any) {
      setMsg(e?.message || "Upload failed");
    }
    setBusy(false);
  }

  return (
    <div className="card">
      <h3>{title}</h3>
      {!meta && <div className="empty">Nothing uploaded yet</div>}
      {meta && (
        <div style={{ fontSize: 14, lineHeight: 1.8, marginBottom: 14 }}>
          <div>
            <strong>Version:</strong> {meta.version}
          </div>
          <div>
            <strong>File:</strong> {meta.filename}
          </div>
          <div>
            <strong>Size:</strong> {(meta.size / 1024 / 1024).toFixed(2)} MB
          </div>
          <div>
            <strong>Uploaded:</strong> {new Date(meta.uploadedAt).toLocaleString()} by{" "}
            {meta.uploadedBy}
          </div>
        </div>
      )}
      <div className="toolbar">
        <input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="Version" />
        <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        <button className="btn btn-primary" onClick={upload} disabled={busy}>
          {busy ? "Uploading…" : "Upload"}
        </button>
      </div>
      {msg && <div style={{ marginTop: 10, fontSize: 13 }}>{msg}</div>}
    </div>
  );
}

export default function UploadPage() {
  const [cheat, setCheat] = useState<any>(null);
  const [driver, setDriver] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);

  function load() {
    fetch("/api/admin/upload")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) {
          setCheat(d.cheat);
          setDriver(d.driver);
          setHistory(Array.isArray(d.history) ? d.history : []);
        }
      });
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <>
      <div className="page-title">Upload</div>
      <div className="page-sub">Upload the latest HAVOK AIO. The loader downloads it silently after a valid key.</div>
      <BuildCard title="HAVOK AIO EXE" kind="cheat" meta={cheat} onDone={load} />
      <BuildCard title="Driver" kind="driver" meta={driver} onDone={load} />
      <div className="card">
        <h3>Upload changelog</h3>
        {!history.length && <div className="empty">No uploads recorded yet</div>}
        {history.map((h: any) => (
          <div key={`${h.kind}-${h.uploadedAt}-${h.version}`} style={{ fontSize: 13, lineHeight: 1.7, borderBottom: "1px solid rgba(255,255,255,.08)", padding: "6px 0" }}>
            <strong>{h.kind === "cheat" ? "AIO" : "Driver"} v{h.version}</strong> — {h.filename}
            <span style={{ opacity: .65 }}> · {(h.size / 1024 / 1024).toFixed(2)} MB · {new Date(h.uploadedAt).toLocaleString()} by {h.uploadedBy}</span>
          </div>
        ))}
      </div>
    </>
  );
}
