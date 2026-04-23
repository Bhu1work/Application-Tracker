import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { TABLEAU_SERIES, chartTooltipStyle } from "../../styles/tableauTheme.js";

export default function StatusDonut({ data }) {
  const rows = (data || []).map((d) => ({ name: d.status, value: d.count }));
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={rows} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={1}>
            {rows.map((_, i) => (
              <Cell key={i} fill={TABLEAU_SERIES[i % TABLEAU_SERIES.length]} stroke="#fff" strokeWidth={1} />
            ))}
          </Pie>
          <Tooltip contentStyle={chartTooltipStyle} />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
