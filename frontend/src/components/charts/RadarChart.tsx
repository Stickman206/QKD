"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { DimensionScores } from "@/types";
import { DIMENSION_LABELS } from "@/lib/constants";

interface RadarChartProps {
  dimensions: DimensionScores;
  size?: number;
}

export function RadarChart({ dimensions, size = 320 }: RadarChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    chartInstance.current = echarts.init(chartRef.current, "dark");

    const indicator = [
      { name: DIMENSION_LABELS.technical_depth, max: 100 },
      { name: DIMENSION_LABELS.communication, max: 100 },
      { name: DIMENSION_LABELS.problem_solving, max: 100 },
      { name: DIMENSION_LABELS.code_quality, max: 100 },
      { name: DIMENSION_LABELS.system_design, max: 100 },
    ];

    const values = [
      dimensions.technical_depth,
      dimensions.communication,
      dimensions.problem_solving,
      dimensions.code_quality,
      dimensions.system_design,
    ];

    chartInstance.current.setOption({
      backgroundColor: "transparent",
      radar: {
        indicator,
        center: ["50%", "52%"],
        radius: "68%",
        axisName: {
          color: "rgba(255,255,255,0.6)",
          fontSize: 11,
        },
        splitLine: {
          lineStyle: {
            color: "rgba(255,255,255,0.08)",
          },
        },
        splitArea: {
          areaStyle: {
            color: ["rgba(255,255,255,0.01)", "rgba(255,255,255,0.03)"],
          },
        },
        axisLine: {
          lineStyle: {
            color: "rgba(255,255,255,0.08)",
          },
        },
      },
      series: [
        {
          type: "radar",
          data: [
            {
              value: values,
              name: "评分",
              areaStyle: {
                color: new echarts.graphic.RadialGradient(0.5, 0.5, 1, [
                  { offset: 0, color: "rgba(6, 182, 212, 0.15)" },
                  { offset: 1, color: "rgba(139, 92, 246, 0.25)" },
                ]),
              },
              lineStyle: {
                color: "rgba(6, 182, 212, 0.8)",
                width: 2,
              },
              itemStyle: {
                color: "rgba(6, 182, 212, 1)",
                borderColor: "rgba(255,255,255,0.3)",
                borderWidth: 2,
              },
              symbolSize: 6,
            },
          ],
        },
      ],
    });

    const handleResize = () => chartInstance.current?.resize();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chartInstance.current?.dispose();
    };
  }, [dimensions]);

  return (
    <div
      ref={chartRef}
      style={{ width: "100%", height: size }}
      className="flex items-center justify-center"
    />
  );
}
