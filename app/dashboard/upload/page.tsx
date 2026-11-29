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
    setMsg("");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("version", version);
    fd.append("kind", kind);
    const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const d = await r.json();
    setBusy(false);
    if (d.ok) {
      setMsg(`Uploaded ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`);
      onDone();
    } else {
      setMsg(d.error || "Upload failed");
    }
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

  function load() {
    fetch("/api/admin/upload")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) {
          setCheat(d.cheat);
          setDriver(d.driver);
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
    </>
  );
}
