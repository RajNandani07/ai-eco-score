/** Anomalies, recommendations and strengths for one assessment. */
export default function Insights({ result }) {
  const { recommendations, strengths, anomalies, multivariate_anomaly, carbon_estimated } = result;
  const modelScored = result.scoring_method?.startsWith("xgboost-");

  return (
    <div className="insights">
      {carbon_estimated && (
        <p className="note">
          Carbon footprint was <strong>estimated</strong> from grid electricity and landfilled waste
          using default emission factors. Enter a measured value for a more accurate score.
        </p>
      )}

      {(anomalies?.length > 0 || multivariate_anomaly) && (
        <section aria-labelledby="h-anom">
          <h3 id="h-anom">Unusual readings</h3>
          <ul className="cards">
            {anomalies.map((a) => (
              <li key={a.indicator} className="card warn">
                <strong>{a.label}</strong>
                <p>{a.message}</p>
              </li>
            ))}
            {multivariate_anomaly && (
              <li className="card warn">
                <strong>Overall pattern</strong>
                <p>
                  Taken together, this month's indicators look unlike this institution's earlier
                  months (Isolation Forest). Please double-check the inputs.
                </p>
              </li>
            )}
          </ul>
        </section>
      )}

      <section aria-labelledby="h-rec">
        <h3 id="h-rec">Recommendations</h3>
        {modelScored && <p className="muted small">Actions follow the indicator benchmarks. Their priority does not measure a predicted increase in the model’s Eco Score.</p>}
        {recommendations.length === 0 ? (
          <p className="muted">No weak indicators — every indicator scores 60 or above. Keep it up.</p>
        ) : (
          <ol className="cards">
            {recommendations.map((r) => (
              <li key={r.indicator} className="card">
                <div className="card-head">
                  <strong>{r.label}</strong>
                  <span className={`chip chip-${r.priority}`}>{r.priority} priority</span>
                  {!modelScored && <span className="chip chip-gain">+{r.potential_gain} pts possible</span>}
                </div>
                <p>{r.message}</p>
                <small className="muted">Current indicator score: {r.score} / 100</small>
              </li>
            ))}
          </ol>
        )}
      </section>

      {strengths.length > 0 && (
        <section aria-labelledby="h-str">
          <h3 id="h-str">Strengths</h3>
          <ul className="strengths">
            {strengths.map((s) => (
              <li key={s.indicator} className="chip chip-good">
                {s.label} · {s.score}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
