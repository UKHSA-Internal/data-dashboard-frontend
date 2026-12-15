'use client'

import { Data, Layout } from 'plotly.js'
import { ReactElement, type RefObject, useCallback, useMemo, useRef, useState } from 'react'
import Plot, { Figure } from 'react-plotly.js'
import { useIntersectionObserver, useResizeObserver, useWindowSize } from 'usehooks-ts'

import { FigureConfig } from '@/api/requests/charts/getCharts'
import { chartSizes, singleColumnLayoutBreakpoint } from '@/config/constants'
import { logger } from '@/lib/logger'

import { getLegendYPositionBelowXAxis, PlotlyGraphElement } from './legendPosition'

interface ChartInteractiveProps {
  fallbackUntilLoaded: ReactElement
  figure: Figure
  chartHeight: number
  figureConfig?: FigureConfig
}

type DynamicChartConfig = {
  data: Data[]
  layout: Partial<Layout>
  height: number
}

type ChartDisplayMode = keyof FigureConfig

type LegendPositionAdjustment = {
  source: DynamicChartConfig
  chartWidth: number | undefined
  y: number
}

export default function ChartInteractive({
  fallbackUntilLoaded,
  figure: { data, layout },
  chartHeight,
  figureConfig,
}: ChartInteractiveProps) {
  const [loaded, setLoaded] = useState(false)
  const [legendPositionAdjustment, setLegendPositionAdjustment] = useState<LegendPositionAdjustment>()
  const chartContainerRef = useRef<HTMLDivElement>(null)
  const plotlyGraphRef = useRef<PlotlyGraphElement>(null)
  const { width: chartWidth } = useResizeObserver<HTMLDivElement>({
    ref: chartContainerRef as RefObject<HTMLDivElement>,
  })
  const { width: viewportWidth } = useWindowSize()
  const isCompactChart = chartWidth === undefined || chartWidth < chartSizes.wide.width
  const isCompactRotatedChart = viewportWidth > 0 && viewportWidth < singleColumnLayoutBreakpoint
  const displayMode: ChartDisplayMode = isCompactRotatedChart ? 'compact_rotated' : isCompactChart ? 'compact' : 'full'

  const baseDynamicChartConfig = useMemo<DynamicChartConfig>(() => {
    const unModified: DynamicChartConfig = { data, layout, height: chartHeight }

    if (!figureConfig) return unModified

    const { data: dataOverrides = null, layout: layoutOverrides = null } = figureConfig[displayMode]

    if (!dataOverrides || dataOverrides?.length !== data.length) {
      logger.error("Chart rendering error: data overides don't match chart data size")
      return unModified
    }

    const compactHeight = layoutOverrides?.height
    const responsiveHeight =
      isCompactChart && typeof compactHeight === 'number' && compactHeight > 0 ? compactHeight : chartHeight
    const mergedLayout: Partial<Layout> =
      layoutOverrides && Object.keys(layoutOverrides).length > 0 ? { ...layout, ...layoutOverrides } : { ...layout }

    return {
      data: data.map((plot, idx) => ({ ...plot, ...dataOverrides[idx] }) as Data),
      layout: mergedLayout,
      height: responsiveHeight,
    }
  }, [chartHeight, data, layout, figureConfig, isCompactChart, displayMode])

  const dynamicChartConfig = useMemo<DynamicChartConfig>(() => {
    if (
      legendPositionAdjustment?.source !== baseDynamicChartConfig ||
      legendPositionAdjustment.chartWidth !== chartWidth ||
      displayMode === 'compact_rotated'
    ) {
      return baseDynamicChartConfig
    }

    return {
      ...baseDynamicChartConfig,
      layout: {
        ...baseDynamicChartConfig.layout,
        legend: {
          ...baseDynamicChartConfig.layout.legend,
          y: legendPositionAdjustment.y,
          yanchor: 'top',
          yref: 'paper',
        },
      },
    }
  }, [baseDynamicChartConfig, chartWidth, displayMode, legendPositionAdjustment])

  const adjustLegendPosition = useCallback(
    (graphDiv: PlotlyGraphElement) => {
      if (displayMode === 'compact_rotated') return

      const adjustedY = getLegendYPositionBelowXAxis(graphDiv)
      if (adjustedY === undefined) return

      setLegendPositionAdjustment((currentAdjustment) => {
        if (
          currentAdjustment?.source === baseDynamicChartConfig &&
          currentAdjustment.chartWidth === chartWidth &&
          currentAdjustment.y === adjustedY
        ) {
          return currentAdjustment
        }

        return { source: baseDynamicChartConfig, chartWidth, y: adjustedY }
      })
    },
    [baseDynamicChartConfig, chartWidth, displayMode]
  )

  const handleAfterPlot = useCallback(() => {
    if (plotlyGraphRef.current) adjustLegendPosition(plotlyGraphRef.current)
  }, [adjustLegendPosition])

  const { isIntersecting, ref } = useIntersectionObserver({
    freezeOnceVisible: true,
  })

  return (
    <div ref={chartContainerRef}>
      <div ref={ref}>
        {!loaded ? fallbackUntilLoaded : null}
        {isIntersecting ? (
          <Plot
            onAfterPlot={handleAfterPlot}
            onInitialized={(_, graphDiv) => {
              const plotlyGraph = graphDiv as PlotlyGraphElement
              plotlyGraphRef.current = plotlyGraph
              setLoaded(true)
              adjustLegendPosition(plotlyGraph)
            }}
            data={dynamicChartConfig.data}
            layout={dynamicChartConfig.layout}
            style={{ width: '100%', height: `${dynamicChartConfig.height}px` }}
            config={{
              displayModeBar: false,
              scrollZoom: false,
              responsive: true,
            }}
            useResizeHandler
          />
        ) : null}
      </div>
    </div>
  )
}
