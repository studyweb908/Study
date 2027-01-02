"use client";

import { useEffect, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function SafeChartBox({
  className,
  style,
  children,
}: {
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const ok = el.clientWidth > 0 && el.clientHeight > 0;
      setReady((prev) => (prev === ok ? prev : ok));
    };
    update();
    if (typeof ResizeObserver === "undefined") {
      setReady(true);
      return;
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={className} style={style}>
      {ready ? children : null}
    </div>
  );
}

const tooltipStyle = {
  background: "var(--dropdown-bg)",
  border: "1px solid var(--dropdown-border)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--foreground)",
  boxShadow: "0 12px 32px rgba(0, 0, 0, 0.14)",
};

export function MiniSparkline({ data }: { data: number[] }) {
  const chartData = data.map((v, i) => ({ i, v }));
  return (
    <SafeChartBox className="h-10 w-20">
      <ResponsiveContainer width="100%" minWidth={0} height="100%">
        <LineChart data={chartData}>
          <Line
            type="monotone"
            dataKey="v"
            stroke="var(--chart-stroke)"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </SafeChartBox>
  );
}

export function WeeklyActivityChart({
  data,
}: {
  data?: { day: string; value: number }[];
}) {
  const chartData = (data && data.length ? data : []).map((item) => ({
    day: item.day,
    value: item.value,
  }));
  return (
    <SafeChartBox className="h-[220px] w-full min-w-0">
      <ResponsiveContainer width="100%" minWidth={0} height="100%">
        <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-fill-start)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--chart-fill-end)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--panel-divider)" vertical={false} />
          <XAxis dataKey="day" stroke="var(--muted)" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis width={36} stroke="var(--muted)" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Area
            type="monotone"
            dataKey="value"
            stroke="var(--chart-stroke)"
            fill="url(#activityFill)"
            strokeWidth={2.2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </SafeChartBox>
  );
}

export function StudyOverviewDonut({
  data = [],
}: {
  data?: { name: string; value: number; color: string }[];
}) {
  return (
    <SafeChartBox className="h-[200px] w-full min-w-0">
      <ResponsiveContainer width="100%" minWidth={0} height="100%">
        <PieChart>
          <Pie
            data={data}
            innerRadius={55}
            outerRadius={78}
            paddingAngle={4}
            dataKey="value"
            stroke="none"
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
        </PieChart>
      </ResponsiveContainer>
    </SafeChartBox>
  );
}

export function WeeklyStudyBar({
  data,
}: {
  data?: { day: string; value: number }[];
}) {
  const chartData = (data && data.length ? data : []).map((item) => ({
    day: item.day,
    value: item.value,
  }));
  return (
    <SafeChartBox className="h-[220px] w-full min-w-0">
      <ResponsiveContainer width="100%" minWidth={0} height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid stroke="var(--panel-divider)" vertical={false} />
          <XAxis dataKey="day" stroke="var(--muted)" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis width={36} stroke="var(--muted)" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="value" fill="var(--chart-bar)" fillOpacity={0.86} radius={[8, 8, 2, 2]} />
        </BarChart>
      </ResponsiveContainer>
    </SafeChartBox>
  );
}

export function GroupProgressOverview({
  progress,
  tasksDone,
  tasksTotal,
  quizzes,
  files,
  members,
}: {
  progress: number;
  tasksDone: number;
  tasksTotal: number;
  quizzes: number;
  files: number;
  members: number;
}) {
  const taskSlice =
    tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : Math.min(100, tasksDone * 15);
  const data = [
    { name: "Tasks", value: Math.max(taskSlice, 8), color: "#334155" },
    { name: "Quizzes", value: Math.max(Math.min(quizzes * 12, 100), 8), color: "#0f766e" },
    { name: "Notes", value: Math.max(Math.min(files * 8, 100), 8), color: "#3f6212" },
    { name: "Active members", value: Math.max(Math.min(members * 10, 100), 8), color: "#9a3412" },
  ];

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-center">
      <div className="relative h-[196px] w-[196px] shrink-0">
        <SafeChartBox className="h-full w-full">
          <ResponsiveContainer width="100%" minWidth={0} height="100%">
            <PieChart>
              <Pie
                data={data}
                innerRadius={60}
                outerRadius={82}
                paddingAngle={3}
                dataKey="value"
                stroke="none"
              >
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
        </SafeChartBox>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-3xl font-bold tabular-nums text-foreground">
            {progress}%
          </span>
          <span className="text-[11px] uppercase tracking-[0.1em] text-muted">Overall</span>
        </div>
      </div>
      <ul className="grid w-full max-w-[200px] gap-2.5 text-sm sm:w-auto">
        {data.map((d) => (
          <li key={d.name} className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
            <span className="text-muted">{d.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProgressRing({ value, label = "Overall" }: { value: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  const data = [
    { name: "done", value: clamped },
    { name: "rest", value: 100 - clamped },
  ];
  return (
    <div className="relative h-36 w-36 sm:h-40 sm:w-40">
      <SafeChartBox className="h-full w-full">
        <ResponsiveContainer width="100%" minWidth={0} height="100%">
          <PieChart>
            <Pie
              data={data}
              innerRadius={54}
              outerRadius={68}
              startAngle={90}
              endAngle={-270}
              dataKey="value"
              stroke="none"
              animationDuration={350}
            >
              <Cell fill="var(--chart-stroke)" />
              <Cell fill="var(--panel-border)" />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </SafeChartBox>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
          {clamped}%
        </span>
        <span className="text-[11px] uppercase tracking-[0.1em] text-muted">{label}</span>
      </div>
    </div>
  );
}

export function WorkspaceScoreBarChart({
  data,
}: {
  data: { label: string; score: number }[];
}) {
  return (
    <SafeChartBox className="h-[220px] w-full min-w-0">
      <ResponsiveContainer width="100%" minWidth={0} height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid stroke="var(--panel-divider)" vertical={false} />
          <XAxis dataKey="label" stroke="var(--muted)" fontSize={11} tickLine={false} />
          <YAxis
            domain={[0, 100]}
            width={36}
            stroke="var(--muted)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="score" fill="var(--chart-bar)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </SafeChartBox>
  );
}
