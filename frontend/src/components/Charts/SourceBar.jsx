import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { TABLEAU, chartAxisTick, chartGridStroke, chartTooltipStyle } from "../../styles/tableauTheme.js";

export default function SourceBar({ data }) {
  const rows = data || [];
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={chartGridStroke} vertical={false} />
          <XAxis dataKey="source" tick={chartAxisTick} tickLine={false} axisLine={{ stroke: chartGridStroke }} />
          <YAxis allowDecimals={false} tick={chartAxisTick} tickLine={false} axisLine={{ stroke: chartGridStroke }} />
          <Tooltip contentStyle={chartTooltipStyle} />
          <Bar dataKey="count" fill={TABLEAU.teal} radius={[2, 2, 0, 0]} maxBarSize={48} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
