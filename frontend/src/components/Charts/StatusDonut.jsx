import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";

const COLORS = ["#3b82f6", "#64748b", "#ef4444", "#a855f7", "#22c55e", "#f59e0b", "#eab308"];

export default function StatusDonut({ data }) {
  const rows = (data || []).map((d) => ({ name: d.status, value: d.count }));
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={rows} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
            {rows.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155" }} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
