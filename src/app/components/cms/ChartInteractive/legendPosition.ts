const LEGEND_GAP_PX = 8
const MINIMUM_LEGEND_Y = -2

type PlotSize = {
  t: number
  h: number
}

export type PlotlyGraphElement = HTMLElement & {
  _fullLayout?: {
    _size?: Partial<PlotSize>
  }
}

const rectanglesOverlap = (first: DOMRect, second: DOMRect) =>
  first.left < second.right && first.right > second.left && first.top < second.bottom && first.bottom > second.top

/**
 * Return a paper-relative legend y-position when the rendered legend overlaps
 * content beneath the x-axis. The new position keeps the legend below the
 * lowest tick label, axis title, or below-plot annotation.
 */
export const getLegendYPositionBelowXAxis = (graphDiv: PlotlyGraphElement): number | undefined => {
  const legend = graphDiv.querySelector<SVGGraphicsElement>('.legend')
  const plotSize = graphDiv._fullLayout?._size

  if (!legend || typeof plotSize?.t !== 'number' || typeof plotSize.h !== 'number' || plotSize.h <= 0) {
    return undefined
  }

  const graphBounds = graphDiv.getBoundingClientRect()
  const plotBottom = graphBounds.top + plotSize.t + plotSize.h
  const legendBounds = legend.getBoundingClientRect()
  const xAxisItems = Array.from(
    graphDiv.querySelectorAll<SVGGraphicsElement>(
      '.xaxislayer-above text, g[class^="g-x"][class$="title"] text, .annotation-text'
    )
  )
    .map((element) => element.getBoundingClientRect())
    .filter((bounds) => bounds.width > 0 && bounds.height > 0 && bounds.bottom > plotBottom)

  if (!xAxisItems.some((bounds) => rectanglesOverlap(legendBounds, bounds))) {
    return undefined
  }

  const xAxisContentBottom = Math.max(...xAxisItems.map((bounds) => bounds.bottom))
  const desiredLegendTop = xAxisContentBottom + LEGEND_GAP_PX
  const legendY = (plotBottom - desiredLegendTop) / plotSize.h

  return Math.max(MINIMUM_LEGEND_Y, Math.round(legendY * 1000) / 1000)
}
