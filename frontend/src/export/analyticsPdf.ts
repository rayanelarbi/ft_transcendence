import type { TFunction } from 'i18next'
import { jsPDF } from 'jspdf'
import 'svg2pdf.js'
import { chartColors } from '../components/analytics/chartTheme'
import { formatDay, formatDuration } from '../components/analytics/format'
import { insightSentences, kpiItems } from '../components/analytics/summary'
import type { AnalyticsReport } from '../services/analyticsApi'
import { PDF_FONTS, bytesToBase64, woffToTtf } from './fonts'

// A4 in pt
const PAGE_W = 595.28
const PAGE_H = 841.89
const MARGIN = 36
const WIDTH = PAGE_W - 2 * MARGIN
const FOOTER = 54

const COLORS = {
  page: '#090C0A',
  card: chartColors.surface,
  raised: chartColors.surfaceRaised,
  text: chartColors.text,
  muted: chartColors.muted,
  line: chartColors.grid,
  accent: '#4FD37B',
  brand: '#123A26',
}

type LegendItem = { label: string; color: string; value?: string | number }

type Options = {
  report: AnalyticsReport
  // id = data-chart attribute on the page, round = pie chart (smaller, legend on the side)
  charts: { id: string; title: string; legend: LegendItem[]; round?: boolean }[]
  t: TFunction
  language: string
}

async function addFonts(doc: jsPDF) {
  for (const { url, family, style } of PDF_FONTS) {
    const file = `${family}-${style}.ttf`
    const ttf = await woffToTtf(await (await fetch(url)).arrayBuffer())
    doc.addFileToVFS(file, bytesToBase64(ttf))
    doc.addFont(file, family, style)
  }
}

// recharts draws svg, so we can copy it as is in the pdf (stays sharp)
function chartSvg(id: string) {
  return document.querySelector<SVGSVGElement>(`[data-chart="${id}"] svg.recharts-surface`)
}

export async function analyticsPdf({ report, charts, t, language }: Options) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  await addFonts(doc)
  doc.setProperties({ title: `Peerly - ${t('analytics.pdf.title')}` })

  const longDate = (day: string) =>
    formatDay(day, language, { day: 'numeric', month: 'long', year: 'numeric' })

  const background = () => {
    doc.setFillColor(COLORS.page)
    doc.rect(0, 0, PAGE_W, PAGE_H, 'F')
  }
  type TextOptions = {
    font?: string
    style?: string
    size?: number
    color?: string
    align?: 'left' | 'right'
  }
  const text = (
    value: string,
    x: number,
    y: number,
    { font = 'DM Sans', style = 'normal', size = 10, color = COLORS.text, align }: TextOptions = {},
  ) => {
    doc.setFont(font, style)
    doc.setFontSize(size)
    doc.setTextColor(color)
    doc.text(value, x, y, { align, baseline: 'top' })
  }
  const card = (x: number, y: number, w: number, h: number, fill: string = COLORS.card) => {
    doc.setFillColor(fill)
    doc.setDrawColor(COLORS.line)
    doc.roundedRect(x, y, w, h, 8, 8, 'FD')
  }
  const legend = (items: LegendItem[], x: number, y: number, maxX: number) => {
    let left = x
    let top = y
    for (const { label, color, value } of items) {
      const content = value === undefined ? label : `${label}  ${value}`
      doc.setFont('DM Sans', 'normal')
      doc.setFontSize(8)
      const width = 11 + doc.getTextWidth(content) + 14
      if (left + width > maxX && left > x) {
        left = x
        top += 13
      }
      doc.setFillColor(color)
      doc.roundedRect(left, top + 1, 7, 7, 2, 2, 'F')
      text(content, left + 11, top, { size: 8, color: COLORS.muted })
      left += width
    }
    return top + 13 - y
  }

  // title
  background()
  text('Peerly', MARGIN, MARGIN, { font: 'Titan One', size: 22, color: COLORS.accent })
  text(t('analytics.pdf.title'), MARGIN, MARGIN + 28, { font: 'Titan One', size: 16 })
  text(
    t('analytics.filters.range', { from: longDate(report.from), to: longDate(report.to) }),
    MARGIN,
    MARGIN + 50,
    { color: COLORS.muted },
  )
  const sources = report.sources.map((source) => t(`analytics.filters.${source}`)).join(' + ')
  text(t('analytics.pdf.sources', { sources }), PAGE_W - MARGIN, MARGIN + 38, {
    size: 8,
    color: COLORS.muted,
    align: 'right',
  })
  text(
    t('analytics.pdf.generatedOn', {
      date: new Date().toLocaleString(language, { dateStyle: 'long', timeStyle: 'short' }),
    }),
    PAGE_W - MARGIN,
    MARGIN + 52,
    { size: 8, color: COLORS.muted, align: 'right' },
  )

  // numbers, 4 per row
  let y = MARGIN + 76
  const kpis = kpiItems(report, t)
  const perRow = Math.min(4, kpis.length)
  const kpiW = (WIDTH - (perRow - 1) * 8) / perRow
  // some labels don't fit on one line (spanish...)
  const labels = kpis.map(
    ({ label }) =>
      doc
        .setFont('DM Sans', 'normal')
        .setFontSize(8)
        .splitTextToSize(label, kpiW - 20) as string[],
  )
  const kpiH = 34 + Math.max(...labels.map((label) => label.length)) * 10
  kpis.forEach(({ value }, index) => {
    const x = MARGIN + (index % perRow) * (kpiW + 8)
    const top = y + Math.floor(index / perRow) * (kpiH + 8)
    card(x, top, kpiW, kpiH)
    text(value, x + 10, top + 9, { style: 'bold', size: 16 })
    labels[index].forEach((line, lineIndex) =>
      text(line, x + 10, top + 29 + lineIndex * 10, { size: 8, color: COLORS.muted }),
    )
  })
  y += Math.ceil(kpis.length / perRow) * (kpiH + 8) + 4

  // "in short"
  const sentences = insightSentences(report, t, language)
  const lines =
    sentences.length > 0
      ? sentences.map((sentence) => `• ${sentence}`)
      : [t('analytics.insights.empty')]
  const wrapped = lines.flatMap(
    (line) =>
      doc
        .setFont('DM Sans', 'normal')
        .setFontSize(10)
        .splitTextToSize(line, WIDTH - 24) as string[],
  )
  card(MARGIN, y, WIDTH, 32 + wrapped.length * 14, COLORS.brand)
  text(t('analytics.insights.title'), MARGIN + 12, y + 10, {
    font: 'Titan One',
    size: 11,
    color: COLORS.accent,
  })
  wrapped.forEach((line, index) => text(line, MARGIN + 12, y + 28 + index * 14))
  y += 44 + wrapped.length * 14

  const newPage = () => {
    doc.addPage()
    background()
    return MARGIN
  }

  // charts, new page if it doesn't fit
  for (const { id, title, legend: items, round } of charts) {
    const svg = chartSvg(id)
    if (!svg) continue
    const box = svg.getBoundingClientRect()
    const chartW = round ? 150 : WIDTH - 24
    const chartH = (chartW * box.height) / box.width
    const legendH = round ? 0 : items.length > 1 ? 16 : 0
    const cardH = 40 + legendH + Math.max(chartH, round ? items.length * 14 : 0) + 12
    if (y + cardH > PAGE_H - FOOTER) y = newPage()

    card(MARGIN, y, WIDTH, cardH)
    text(title, MARGIN + 12, y + 12, { font: 'Titan One', size: 11 })
    if (round) {
      await doc.svg(svg, { x: MARGIN + 12, y: y + 36, width: chartW, height: chartH })
      items.forEach(({ label, color, value }, index) => {
        const top = y + 40 + chartH / 2 - (items.length * 14) / 2 + index * 14
        doc.setFillColor(color)
        doc.roundedRect(MARGIN + chartW + 36, top + 1, 7, 7, 2, 2, 'F')
        text(`${label}  ${value ?? ''}`, MARGIN + chartW + 48, top, { size: 9 })
      })
    } else {
      if (items.length > 1) legend(items, MARGIN + 12, y + 32, MARGIN + WIDTH - 12)
      await doc.svg(svg, { x: MARGIN + 12, y: y + 36 + legendH, width: chartW, height: chartH })
    }
    y += cardH + 12
  }

  // table, newest day first, header again on each page
  const app = report.sources.includes('app')
  const intra = report.sources.includes('intra')
  const columns: [string, number][] = [
    [t('analytics.table.day'), 1.6],
    ...(app
      ? ([
          [t('analytics.series.minutesOnline'), 1],
          [t('analytics.series.logins'), 1],
          [t('analytics.series.tasksCompleted'), 1],
          [t('analytics.series.friendsAdded'), 1],
          [t('analytics.series.messagesSent'), 1],
        ] as [string, number][])
      : []),
    ...(intra ? ([[t('analytics.series.logtimeMinutes'), 1.2]] as [string, number][]) : []),
  ]
  const unit = WIDTH / columns.reduce((total, [, weight]) => total + weight, 0)
  const row = (values: string[], top: number, fill: string) => {
    doc.setFillColor(fill)
    doc.rect(MARGIN, top, WIDTH, 18, 'F')
    let x = MARGIN
    values.forEach((value, index) => {
      const width = columns[index][1] * unit
      if (index === 0) text(value, x + 8, top + 5, { size: 8 })
      else text(value, x + width - 8, top + 5, { size: 8, align: 'right' })
      x += width
    })
  }
  const tableHeader = () => {
    text(t('analytics.table.title'), MARGIN, y, { font: 'Titan One', size: 14 })
    const titles = columns.map(
      ([label], index) =>
        doc
          .setFont('DM Sans', 'bold')
          .setFontSize(8)
          .splitTextToSize(label, columns[index][1] * unit - 12) as string[],
    )
    const height = 10 + Math.max(...titles.map((title) => title.length)) * 10
    doc.setFillColor(COLORS.raised)
    doc.rect(MARGIN, y + 26, WIDTH, height, 'F')
    let x = MARGIN
    titles.forEach((title, index) => {
      const width = columns[index][1] * unit
      title.forEach((line, lineIndex) =>
        text(line, index === 0 ? x + 8 : x + width - 8, y + 31 + lineIndex * 10, {
          style: 'bold',
          size: 8,
          align: index === 0 ? 'left' : 'right',
        }),
      )
      x += width
    })
    y += 26 + height
  }
  // new page only if we can't even fit a few rows
  if (y + 140 > PAGE_H - FOOTER) y = newPage()
  else y += 8
  tableHeader()
  ;[...report.days].reverse().forEach((day, index) => {
    if (y + 18 > PAGE_H - FOOTER) {
      y = newPage()
      tableHeader()
    }
    row(
      [
        formatDay(day.day, language, {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        ...(app
          ? [
              formatDuration(day.minutesOnline ?? 0),
              String(day.logins),
              String(day.tasksCompleted),
              String(day.friendsAdded),
              String(day.messagesSent),
            ]
          : []),
        ...(intra ? [formatDuration(day.logtimeMinutes ?? 0)] : []),
      ],
      y,
      index % 2 ? COLORS.page : COLORS.card,
    )
    y += 18
  })

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    text('Peerly', MARGIN, PAGE_H - 30, { size: 8, color: COLORS.muted })
    text(`${page} / ${pages}`, PAGE_W - MARGIN, PAGE_H - 30, {
      size: 8,
      color: COLORS.muted,
      align: 'right',
    })
  }

  return doc.output('blob')
}
