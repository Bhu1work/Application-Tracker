import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { TABLEAU_SERIES, chartAxisTick, chartGridStroke, chartTooltipStyle } from "../../styles/tableauTheme.js";

export default function FunnelChart({ data }) {
  const rows = data || [];
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart layout="vertical" data={rows} margin={{ left: 8, right: 16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={chartGridStroke} horizontal={false} />
          <XAxis type="number" tick={chartAxisTick} tickLine={false} axisLine={{ stroke: chartGridStroke }} />
          <YAxis type="category" dataKey="stage" width={88} tick={chartAxisTick} tickLine={false} axisLine={{ stroke: chartGridStroke }} />
          <Tooltip
            formatter={(value, _n, props) => [`${value} (${props.payload.pct}%)`, "count"]}
            contentStyle={chartTooltipStyle}
          />
          <Bar dataKey="count" radius={[0, 3, 3, 0]}>
            {rows.map((_, i) => (
              <Cell key={i} fill={TABLEAU_SERIES[i % TABLEAU_SERIES.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
