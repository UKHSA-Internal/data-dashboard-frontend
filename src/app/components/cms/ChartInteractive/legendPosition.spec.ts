import { getLegendYPositionBelowXAxis, PlotlyGraphElement } from './legendPosition'

const rectangle = ({ left, top, right, bottom }: { left: number; top: number; right: number; bottom: number }) =>
  ({
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
    x: left,
    y: top,
    toJSON: () => ({}),
  }) as DOMRect

const elementWithBounds = (bounds: DOMRect) =>
  ({
    getBoundingClientRect: () => bounds,
  }) as SVGGraphicsElement

const buildGraphDiv = ({ legendBounds, xAxisBounds = [] }: { legendBounds?: DOMRect; xAxisBounds?: DOMRect[] }) =>
  ({
    _fullLayout: { _size: { t: 20, h: 100 } },
    getBoundingClientRect: () => rectangle({ left: 0, top: 100, right: 700, bottom: 320 }),
    querySelector: () => (legendBounds ? elementWithBounds(legendBounds) : null),
    querySelectorAll: () => xAxisBounds.map(elementWithBounds),
  }) as unknown as PlotlyGraphElement

describe('getLegendYPositionBelowXAxis', () => {
  test('does not adjust a chart without a rendered legend', () => {
    expect(getLegendYPositionBelowXAxis(buildGraphDiv({}))).toBeUndefined()
  })

  test('does not adjust the legend when it does not overlap x-axis content', () => {
    const graphDiv = buildGraphDiv({
      legendBounds: rectangle({ left: 100, top: 260, right: 500, bottom: 290 }),
      xAxisBounds: [rectangle({ left: 100, top: 220, right: 200, bottom: 240 })],
    })

    expect(getLegendYPositionBelowXAxis(graphDiv)).toBeUndefined()
  })

  test('positions an overlapping legend below the lowest x-axis item', () => {
    const graphDiv = buildGraphDiv({
      legendBounds: rectangle({ left: 100, top: 225, right: 500, bottom: 270 }),
      xAxisBounds: [
        rectangle({ left: 100, top: 215, right: 200, bottom: 235 }),
        rectangle({ left: 250, top: 230, right: 350, bottom: 245 }),
        rectangle({ left: 200, top: 240, right: 400, bottom: 250 }),
      ],
    })

    // Plot bottom is 220px. The lowest item ends at 250px, followed by an
    // 8px gap: (220 - 258) / 100 = -0.38 in paper coordinates.
    expect(getLegendYPositionBelowXAxis(graphDiv)).toBe(-0.38)
  })

  test('ignores annotations and labels that remain inside the plot', () => {
    const graphDiv = buildGraphDiv({
      legendBounds: rectangle({ left: 100, top: 225, right: 500, bottom: 270 }),
      xAxisBounds: [rectangle({ left: 100, top: 180, right: 300, bottom: 210 })],
    })

    expect(getLegendYPositionBelowXAxis(graphDiv)).toBeUndefined()
  })
})
