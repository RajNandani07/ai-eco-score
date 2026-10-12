import { useRef, useState } from "react";
import { uploadAssessments } from "../api.js";

const CSV_TEMPLATE = `institution,period,occupants,electricity_kwh,renewable_kwh,water_kl,waste_kg,recycled_kg,paper_reams,green_cover_pct,carbon_tco2e
Example Campus,2026-01,1000,20000,5000,2400,3000,1500,100,20,
`;

export default function CsvUpload({ onImported }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);

  function chooseFile(nextFile) {
    setError("");
    setMessage("");
    if (!nextFile) {
      setFile(null);
      return;
    }
    if (!nextFile.name.toLowerCase().endsWith(".csv")) {
      setFile(null);
      setError("Choose a file with the .csv extension.");
      return;
    }
    if (nextFile.size > 5 * 1024 * 1024) {
      setFile(null);
      setError("This file is larger than 5 MB. Choose a smaller CSV.");
      return;
    }
    setFile(nextFile);
  }

  async function submit(event) {
    event.preventDefault();
    if (!file) {
      setError("Choose a CSV file to upload.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await uploadAssessments(file);
      setMessage(
        `Saved ${result.imported} monthly assessment${result.imported === 1 ? "" : "s"} for ${result.institutions.join(", ")}. Open History to view the trend.`,
      );
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      onImported();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel csv-upload" aria-labelledby="h-csv-upload">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Import data</p>
          <h2 id="h-csv-upload">Upload a CSV file</h2>
        </div>
        <a
          className="template-link"
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(CSV_TEMPLATE)}`}
          download="eco-score-template.csv"
        >
          Download template <span aria-hidden="true">↓</span>
        </a>
      </div>
      <p className="muted small">
        Import up to 1,000 monthly assessments at once. Each row is checked and scored before it
        becomes part of your database-backed history.
      </p>
      <form onSubmit={submit}>
        <label
          className={`csv-drop${dragging ? " dragging" : ""}${file ? " has-file" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            chooseFile(event.dataTransfer.files[0]);
          }}
        >
          <input
            ref={inputRef}
            type="file"
            name="csv"
            accept=".csv,text/csv"
            onChange={(event) => chooseFile(event.target.files[0])}
          />
          <span className="upload-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v5h14v-5" />
            </svg>
          </span>
          <strong>{file ? "Change CSV file" : "Drop your CSV here"}</strong>
          <span className="muted small">
            {file ? "Or click to choose another file" : "or click to browse · CSV up to 5 MB"}
          </span>
        </label>
        {file && (
          <div className="selected-file">
            <span className="file-badge" aria-hidden="true">CSV</span>
            <span className="file-details">
              <strong>{file.name}</strong>
              <small className="muted">{(file.size / 1024).toFixed(1)} KB · ready to import</small>
            </span>
            <button
              type="button"
              className="remove-file"
              aria-label="Remove selected CSV"
              onClick={() => {
                setFile(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
            >
              ×
            </button>
          </div>
        )}
        <details className="csv-help">
          <summary>What columns does my CSV need?</summary>
          <p>
            Required: institution, period (YYYY-MM), occupants, electricity_kwh, renewable_kwh,
            water_kl, waste_kg, recycled_kg, paper_reams and green_cover_pct.
            <code>carbon_tco2e</code> is optional.
          </p>
        </details>
        <div className="actions">
          <button type="submit" className="primary" disabled={busy || !file}>
            {busy ? <><span className="spinner" aria-hidden="true" /> Uploading…</> : "Upload and save"}
          </button>
        </div>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {message && (
        <p className="success" role="status">
          <span aria-hidden="true">✓</span> {message}
        </p>
      )}
    </section>
  );
}
