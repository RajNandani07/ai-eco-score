import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { colorForScore } from "../constants.js";

function fmt(value) {
  if (value == null) return "—";
  return value >= 100 ? Math.round(value).toLocaleString() : value.toFixed(1);
}

export default function IndicatorChart({ indicators }) {
  const data = indicators.map((i) => ({ ...i, name: i.label }));
  const weighted = indicators.every((i) => i.contribution != null);
  return (
    <div>
      <div className="chart-box" role="img" aria-label="Indicator scores out of 100">
        <ResponsiveContainer width="100%" height={Math.max(260, data.length * 38)}>
          <BarChart data={data} layout="vertical" margin={{ left: 8, right: 24 }}>
            <XAxis type="number" domain={[0, 100]} tick={{ fill: "var(--muted)", fontSize: 12 }} />
            <YAxis
              type="category"
              dataKey="name"
              width={150}
              tick={{ fill: "var(--text)", fontSize: 13 }}
            />
            <Tooltip
              cursor={{ fill: "var(--hover)" }}
              formatter={(v) => [`${v} / 100`, "Score"]}
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: 8,
              }}
            />
            <Bar dataKey="score" radius={[0, 4, 4, 0]} background={{ fill: "var(--track)" }}>
              {data.map((d) => (
                <Cell key={d.key} fill={colorForScore(d.score)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Indicator</th>
              <th className="num">Measured</th>
              <th className="num">Score</th>
              {weighted && <th className="num">Weight</th>}
              {weighted && <th className="num">Points</th>}
            </tr>
          </thead>
          <tbody>
            {indicators.map((i) => (
              <tr key={i.key}>
                <td>{i.label}</td>
                <td className="num">
                  {fmt(i.value)} <span className="unit">{i.value != null ? i.unit : ""}</span>
                </td>
                <td className="num">{i.score.toFixed(1)}</td>
                {weighted && <td className="num">{Math.round(i.weight * 100)}%</td>}
                {weighted && <td className="num">{i.contribution.toFixed(1)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
