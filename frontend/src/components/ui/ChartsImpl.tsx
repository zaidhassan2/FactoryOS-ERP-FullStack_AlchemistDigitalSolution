"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface TargetVsActualPoint {
  label: string;
  target: number;
  actual: number;
}

export interface DefectTrendPoint {
  date: string;
  defective_units: number;
  inspected_units: number;
  defect_rate: number;
}

interface TargetVsActualChartProps {
  data: TargetVsActualPoint[];
  xAxisLabel?: string;
  yAxisLabel?: string;
}

const TOOLTIP_STYLE = {
  backgroundColor: "#F8F5EE",
  border: "1px solid #D8D2C4",
  borderRadius: "14px",
  color: "#1A1A1A",
  fontSize: "12px",
};

export function TargetVsActualChart({
  data,
  xAxisLabel = "Period",
  yAxisLabel = "Units",
}: TargetVsActualChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, left: 4, bottom: 28 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#D8D2C4" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: "#666157", fontSize: 11 }}
          axisLine={{ stroke: "#D8D2C4" }}
          tickLine={false}
          label={{
            value: xAxisLabel,
            position: "insideBottom",
            offset: -16,
            fill: "#666157",
            fontSize: 11,
          }}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fill: "#666157", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          label={{
            value: yAxisLabel,
            angle: -90,
            position: "insideLeft",
            fill: "#666157",
            fontSize: 11,
          }}
        />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          labelStyle={{ color: "#1A1A1A", fontWeight: 500 }}
          cursor={{ fill: "rgba(26, 26, 26, 0.04)" }}
        />
        <Legend wrapperStyle={{ fontSize: 12, color: "#666157" }} />
        <Bar dataKey="target" name="Target" fill="#B7B0A2" radius={[4, 4, 0, 0]} maxBarSize={36} />
        <Bar dataKey="actual" name="Actual" fill="#FF4B1F" radius={[4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}

interface DefectTrendChartProps {
  data: DefectTrendPoint[];
  xAxisLabel?: string;
  yAxisLabel?: string;
}

export function DefectTrendChart({
  data,
  xAxisLabel = "Date",
  yAxisLabel = "Defective units",
}: DefectTrendChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 4, bottom: 28 }}>
        <defs>
          <linearGradient id="defectAmberFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F5B82E" stopOpacity={0.32} />
            <stop offset="100%" stopColor="#F5B82E" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#D8D2C4" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fill: "#666157", fontSize: 11 }}
          axisLine={{ stroke: "#D8D2C4" }}
          tickLine={false}
          label={{
            value: xAxisLabel,
            position: "insideBottom",
            offset: -16,
            fill: "#666157",
            fontSize: 11,
          }}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fill: "#666157", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          label={{
            value: yAxisLabel,
            angle: -90,
            position: "insideLeft",
            fill: "#666157",
            fontSize: 11,
          }}
        />
        <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#1A1A1A", fontWeight: 500 }} />
        <Area
          type="monotone"
          dataKey="defective_units"
          name="Defective units"
          stroke="#D99A12"
          strokeWidth={2.5}
          fill="url(#defectAmberFill)"
          dot={{ r: 2.5, fill: "#D99A12", strokeWidth: 0 }}
          activeDot={{ r: 4 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
