import { useCallback, useEffect, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { deleteRecord, getHistory, getInstitutions } from "../api.js";
import { colorForScore } from "../constants.js";

const TREND_TEXT = {
  improving: "Improving",
  declining: "Declining",
  stable: "Stable",
};

export default function HistoryView({ refreshKey }) {
  const [institutions, setInstitutions] = useState([]);
  const [selected, setSelected] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const loadInstitutions = useCallback(async () => {
    try {
      const list = await getInstitutions();
      setInstitutions(list);
      setSelected((cur) => (cur && list.includes(cur) ? cur : list[0] ?? ""));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    loadInstitutions();
  }, [loadInstitutions, refreshKey]);

  const loadHistory = useCallback(async () => {
    if (!selected) {
      setData(null);
      return;
    }
    try {
      setData(await getHistory(selected));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, [selected]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, refreshKey]);

  async function remove(id) {
    if (!window.confirm("Delete this month's assessment?")) return;
    try {
      await deleteRecord(id);
      await loadInstitutions();
      await loadHistory();
    } catch (e) {
      setError(e.message);
    }
  }

  if (error) return <p className="error" role="alert">{error}</p>;

  if (institutions.length === 0) {
    return (
      <section className="panel empty">
        <h2>No saved assessments yet</h2>
        <p className="muted">
          Calculate an Eco Score with “Save to history” ticked, or run{" "}
          <code>python -m scripts.seed_demo</code> in the backend folder to load 12 months of demo
          data.
        </p>
      </section>
    );
  }

  const records = data?.records ?? [];
  const forecast = data?.forecast;
  const lastRecord = records[records.length - 1];

  const chartData = records.map((r) => ({ period: r.period, actual: r.eco_score }));
  if (forecast && lastRecord) {
    // Start the projected line at the last actual point so the two connect.
    chartData[chartData.length - 1].projected = lastRecord.eco_score;
    forecast.projected.forEach((p) => chartData.push({ period: p.period, projected: p.eco_score }));
  }

  return (
    <section className="panel" aria-labelledby="h-hist">
      <div className="panel-head">
        <h2 id="h-hist">Trend</h2>
        <label className="inline">
          <span className="sr-only">Institution</span>
          <select value={selected} onChange={(e) => setSelected(e.target.value)}>
            {institutions.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>

      {forecast ? (
        <p className="trend">
          Trend: <strong>{TREND_TEXT[forecast.trend]}</strong> (
          {forecast.slope_per_month > 0 ? "+" : ""}
          {forecast.slope_per_month} points per month). Dashed line is a simple linear projection,
          not a seasonal forecast.
        </p>
      ) : (
        <p className="muted small">Save at least 3 months to see a trend and projection.</p>
      )}

      <div className="chart-box" role="img" aria-label="Eco Score over time">
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={chartData} margin={{ left: 0, right: 16, top: 8 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis dataKey="period" tick={{ fill: "var(--muted)", fontSize: 12 }} />
            <YAxis domain={[0, 100]} tick={{ fill: "var(--muted)", fontSize: 12 }} />
            {[40, 60, 80].map((y) => (
              <ReferenceLine key={y} y={y} stroke="var(--border)" />
            ))}
            <Tooltip
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: 8,
              }}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="actual"
              name="Eco Score"
              stroke="var(--accent)"
              strokeWidth={2.5}
              dot={{ r: 3 }}
              connectNulls
            />
            <Line
              type="monotone"
              dataKey="projected"
              name="Projected"
              stroke="var(--accent)"
              strokeWidth={2}
              strokeDasharray="6 5"
              dot={{ r: 3, fill: "var(--surface)" }}
              connectNulls
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Month</th>
              <th className="num">Eco Score</th>
              <th>Category</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {[...records].reverse().map((r) => (
              <tr key={r.id}>
                <td>{r.period}</td>
                <td className="num">{r.eco_score.toFixed(1)}</td>
                <td style={{ color: colorForScore(r.eco_score) }}>{r.category}</td>
                <td className="num">
                  <button
                    type="button"
                    className="link"
                    onClick={() => remove(r.id)}
                    aria-label={`Delete ${r.period}`}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
