import type { ProjectResults } from "@/content/schema";

/*
 * Small, accessible results chart for a case study.
 *   bars  length from zero, for values on a natural scale (accuracy, R²)
 *   dots  position on a min–max axis, for values that sit close together
 *         (a dot plot does not need a zero baseline to stay honest)
 * Rendered as a table so the numbers are readable without the graphics.
 * Every value is printed; colour only repeats what the text already says.
 */
export function ResultsChart({ chart, id }: { chart: ProjectResults; id: string }) {
  const max = chart.max ?? Math.max(...chart.items.map((item) => item.value));
  const min = chart.type === "dots" ? chart.min : 0;
  const span = max - min || 1;
  const format = (value: number) => `${value.toFixed(chart.decimals)}${chart.unit}`;
  const position = (value: number) => Math.min(1, Math.max(0, (value - min) / span));
  const ticks = chart.type === "dots" ? [min, min + span / 2, max] : [];

  return (
    <figure className="results-chart" aria-labelledby={`${id}-chart-title`}>
      <figcaption>
        <p id={`${id}-chart-title`} className="t-small text-fg">
          {chart.title}
        </p>
        {chart.caption && <p className="t-small mt-1 text-muted">{chart.caption}</p>}
      </figcaption>

      <table className="mt-5 w-full border-collapse">
        <thead className="sr-only">
          <tr>
            <th scope="col">Configuration</th>
            <th scope="col">Value</th>
          </tr>
        </thead>
        <tbody>
          {chart.items.map((item) => (
            <tr key={item.label} className="results-row" data-highlight={item.highlight}>
              <th scope="row" className="t-small w-[42%] py-2.5 pr-4 text-left align-middle font-normal">
                <span className={item.highlight ? "text-fg" : "text-muted"}>{item.label}</span>
                {item.note && <span className="block text-[0.75rem] text-faint">{item.note}</span>}
              </th>
              <td className="py-2.5 align-middle">
                <div className="flex items-center gap-3">
                  <div className="results-track relative h-2 flex-1" aria-hidden="true">
                    {chart.type === "bars" ? (
                      <div
                        className="results-bar absolute inset-y-0 left-0 origin-left"
                        data-bar
                        style={{ width: `${position(item.value) * 100}%` }}
                      />
                    ) : (
                      <div className="results-dot absolute top-1/2" data-bar style={{ left: `${position(item.value) * 100}%` }} />
                    )}
                  </div>
                  <span className={`t-data w-[4.5rem] shrink-0 text-right tabular-nums ${item.highlight ? "text-accent-text" : "text-muted"}`}>
                    {format(item.value)}
                  </span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {ticks.length > 0 && (
        <div className="mt-1 flex items-center gap-3" aria-hidden="true">
          <span className="w-[42%] shrink-0" />
          <div className="t-data relative flex flex-1 justify-between text-[0.6875rem] text-faint">
            {ticks.map((tick) => (
              <span key={tick}>{tick.toFixed(chart.decimals > 2 ? 2 : chart.decimals)}</span>
            ))}
          </div>
          <span className="w-[4.5rem] shrink-0" />
        </div>
      )}
    </figure>
  );
}
