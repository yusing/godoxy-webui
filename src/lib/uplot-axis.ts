import type uPlot from 'uplot'

// uPlot rewrites `axis.font` at init into [font, sizePx, sizeCss], with the
// size scaled by devicePixelRatio, so measured widths are divided back to CSS px.
function measureLabelCss(self: uPlot, axis: uPlot.Axis, label: string): number {
  const font: unknown = axis.font
  const css = Array.isArray(font) ? font[0] : font
  if (typeof css === 'string') self.ctx.font = css
  return self.ctx.measureText(label).width / (window.devicePixelRatio || 1)
}

/**
 * Axis `size` callback that fits the widest tick label, so labels such as
 * `7.5 GB` or `1.2 MB/s` are not clipped at the canvas edge.
 */
export const fitAxisToLabels: uPlot.Axis.Size = (self, values, axisIdx) => {
  const axis = self.axes[axisIdx]!
  const size = (axis.ticks?.size ?? 10) + (axis.gap ?? 5)
  let widest = 0
  for (const v of values ?? []) {
    if (v) widest = Math.max(widest, measureLabelCss(self, axis, v))
  }
  return Math.ceil(size + widest + 2)
}

/**
 * Right plot padding that keeps the last x-axis label, which uPlot centers on
 * its tick, inside the canvas. `format` must match the x-axis `values` formatter.
 */
export function fitLastXLabel(format: (value: number) => string): uPlot.PaddingSide {
  return (self) => {
    const axis = self.axes[0]
    const max = self.scales.x?.max
    if (!axis || max === undefined || max === null) return 16
    return Math.ceil(measureLabelCss(self, axis, format(max)) / 2) + 4
  }
}
