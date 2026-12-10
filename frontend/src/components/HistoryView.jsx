import { useCallback, useEffect, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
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
  const [loading, setLoading] = useState(true);

  const loadInstitutions = useCallback(async () => {
    try {
      const list = await getInstitutions();
      setInstitutions(list);
      setSelected((cur) => (cur && list.includes(cur) ? cur : list[0] ?? ""));
      setError("");
      if (list.length === 0) setLoading(false);
    } catch (e) {
      setError(e.message);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInstitutions();
  }, [loadInstitutions, refreshKey]);

  const loadHistory = useCallback(async () => {
    if (!selected) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setData(await getHistory(selected));
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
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

  if (loading && !data) {
    return (
      <section className="panel empty" aria-live="polite">
        <span className="spinner large" aria-hidden="true" />
        <p className="muted">Loading assessment history…</p>
      </section>
    );
  }

  if (institutions.length === 0) {
    return (
      <section className="panel empty">
        <span className="empty-mark" aria-hidden="true">↗</span>
        <p className="eyebrow">Your progress</p>
        <h2>No saved assessments yet</h2>
        <p className="muted">
          Save an assessment or upload a CSV with multiple months. Your trend graph will appear
          here once data is available.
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
        <div>
          <p className="eyebrow">Your campus story</p>
          <h2 id="h-hist">Progress &amp; trends</h2>
        </div>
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
        <p className={`trend trend-${forecast.trend}`}>
          <span className="trend-indicator" aria-hidden="true">●</span>
          Trend is <strong>{TREND_TEXT[forecast.trend]}</strong> (
          {forecast.slope_per_month > 0 ? "+" : ""}
          {forecast.slope_per_month} points per month). Dashed line is a simple linear projection,
          not a seasonal forecast.
        </p>
      ) : (
        <p className="note small">
          Add at least 3 months of assessments to unlock the trend direction and 3-month projection.
        </p>
      )}

      <div className="chart-box history-chart" role="img" aria-label="Eco Score over time">
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={chartData} margin={{ left: 0, right: 20, top: 16, bottom: 4 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 5" />
            <XAxis dataKey="period" axisLine={false} tickLine={false} tickMargin={12} tick={{ fill: "var(--muted)", fontSize: 12 }} />
            <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tickMargin={10} tick={{ fill: "var(--muted)", fontSize: 12 }} />
            <Tooltip
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: 10,
                boxShadow: "0 8px 24px rgba(23, 38, 28, 0.1)",
              }}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="actual"
              name="Eco Score"
              stroke="var(--accent)"
              strokeWidth={3.5}
              dot={{ r: 4, fill: "var(--surface)", strokeWidth: 2.5 }}
              activeDot={{ r: 6, stroke: "var(--surface)", strokeWidth: 2 }}
              connectNulls
            />
            <Line
              type="monotone"
              dataKey="projected"
              name="Projected"
              stroke="var(--accent)"
              strokeWidth={2.5}
              strokeDasharray="6 5"
              dot={{ r: 4, fill: "var(--surface)", strokeWidth: 2 }}
              connectNulls
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="table-wrap">
        <div className="table-heading">
          <h3>Monthly assessments</h3>
          <span className="muted small">{records.length} month{records.length === 1 ? "" : "s"}</span>
        </div>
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
