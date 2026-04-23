import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { TABLEAU, chartAxisTick, chartGridStroke, chartTooltipStyle } from "../../styles/tableauTheme.js";

export default function TimelineChart({ data }) {
  const chart = (data || []).slice(-30);
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chart}>
          <CartesianGrid strokeDasharray="3 3" stroke={chartGridStroke} vertical={false} />
          <XAxis dataKey="date" tick={chartAxisTick} tickLine={false} axisLine={{ stroke: chartGridStroke }} />
          <YAxis tick={chartAxisTick} tickLine={false} axisLine={{ stroke: chartGridStroke }} allowDecimals={false} />
          <Tooltip contentStyle={chartTooltipStyle} />
          <Line type="monotone" dataKey="count" stroke={TABLEAU.blue} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
