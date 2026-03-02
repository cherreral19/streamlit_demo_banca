import { useEffect, useRef, useCallback } from 'react';
import * as d3 from 'd3';
import type { ChartData } from '../types';

type Row = Record<string, string | number | null>;

const C1 = '#00a651';
const C2 = '#008a42';
const PALETTE = [C1, '#33c47a', C2, '#66d49a', '#004d27', '#99e4ba', '#00cc66', '#b3f0cc'];

function fmtVal(v: number): string {
  const a = Math.abs(v);
  if (a >= 1_000_000) return `S/${(v / 1_000_000).toFixed(1)}M`;
  if (a >= 1_000) return `S/${(v / 1_000).toFixed(1)}k`;
  return `S/${v.toFixed(0)}`;
}

// ─── PIE ──────────────────────────────────────────────────────────────────────
function drawPie(
  root: d3.Selection<SVGSVGElement, unknown, null, undefined>,
  rows: Row[],
  chart: ChartData,
  W: number,
  H: number,
) {
  const r = Math.min(W * 0.38, (H - 60) / 2);
  const g = root
    .append('g')
    .attr('transform', `translate(${W / 2},${H / 2 + 14})`);

  const pie = d3
    .pie<Row>()
    .value((row) => Math.abs(Number(row[chart.y_key] ?? 0)))
    .sort(null);

  const arc = d3
    .arc<d3.PieArcDatum<Row>>()
    .innerRadius(r * 0.42)
    .outerRadius(r);

  const midArc = d3
    .arc<d3.PieArcDatum<Row>>()
    .innerRadius(r * 0.74)
    .outerRadius(r * 0.74);

  const slices = pie(rows);
  const total = d3.sum(rows, (row) => Math.abs(Number(row[chart.y_key] ?? 0)));

  g.selectAll<SVGPathElement, d3.PieArcDatum<Row>>('path')
    .data(slices)
    .join('path')
    .attr('d', arc)
    .attr('fill', (_, i) => PALETTE[i % PALETTE.length])
    .attr('stroke', '#fff')
    .attr('stroke-width', 2);

  g.selectAll<SVGTextElement, d3.PieArcDatum<Row>>('text.pct')
    .data(slices)
    .join('text')
    .attr('class', 'pct')
    .attr('transform', (d) => `translate(${midArc.centroid(d)})`)
    .attr('text-anchor', 'middle')
    .attr('font-family', 'Inter,sans-serif')
    .attr('font-size', 9)
    .attr('font-weight', 700)
    .attr('fill', '#fff')
    .text((d) => {
      const pct = (Math.abs(Number(d.data[chart.y_key] ?? 0)) / total) * 100;
      return pct > 4 ? `${pct.toFixed(1)}%` : '';
    });
}

// ─── BAR ──────────────────────────────────────────────────────────────────────
function drawBar(
  g: d3.Selection<SVGGElement, unknown, null, undefined>,
  rows: Row[],
  chart: ChartData,
  w: number,
  h: number,
) {
  const xs = rows.map((r) => String(r[chart.x_key] ?? ''));
  const ys = rows.map((r) => Number(r[chart.y_key] ?? 0));
  const yMax = d3.max(ys) ?? 0;
  const yMin = Math.min(0, d3.min(ys) ?? 0);
  const ySpan = Math.abs(yMax - yMin) || Math.abs(yMax) || 1;
  const yTop = yMax + ySpan * 0.12;

  const xScale = d3.scaleBand().domain(xs).range([0, w]).padding(0.32);
  const yScale = d3.scaleLinear().domain([yMin, yTop]).range([h, 0]).nice();

  // grid
  g.append('g')
    .call(d3.axisLeft(yScale).tickSize(-w).tickFormat(() => ''))
    .call((ax) => {
      ax.selectAll('line').attr('stroke', '#ececec').attr('stroke-dasharray', '4,3');
      ax.select('.domain').remove();
    });

  // bars
  g.selectAll<SVGRectElement, Row>('rect.bar')
    .data(rows)
    .join('rect')
    .attr('class', 'bar')
    .attr('x', (r) => xScale(String(r[chart.x_key] ?? '')) ?? 0)
    .attr('y', (r) => yScale(Math.max(0, Number(r[chart.y_key] ?? 0))))
    .attr('width', xScale.bandwidth())
    .attr('height', (r) =>
      Math.abs(yScale(Number(r[chart.y_key] ?? 0)) - yScale(0)),
    )
    .attr('fill', C1)
    .attr('rx', 4)
    .on('mouseover', function () {
      d3.select(this).attr('fill', C2);
    })
    .on('mouseout', function () {
      d3.select(this).attr('fill', C1);
    });

  // x axis
  g.append('g')
    .attr('transform', `translate(0,${h})`)
    .call(d3.axisBottom(xScale).tickSize(0))
    .call((ax) => {
      ax.select('.domain').attr('stroke', '#ddd');
      ax.selectAll<SVGTextElement, unknown>('text')
        .attr('font-size', 10)
        .attr('fill', '#666')
        .attr('transform', 'rotate(-35)')
        .attr('text-anchor', 'end')
        .attr('dy', '0.35em')
        .attr('dx', '-0.4em');
    });

  // y axis
  g.append('g')
    .call(d3.axisLeft(yScale).ticks(5).tickFormat((d) => fmtVal(Number(d))))
    .call((ax) => {
      ax.select('.domain').attr('stroke', '#ddd');
      ax.selectAll('text').attr('font-size', 10).attr('fill', '#666');
    });
}

// ─── LINE ─────────────────────────────────────────────────────────────────────
function drawLine(
  g: d3.Selection<SVGGElement, unknown, null, undefined>,
  rows: Row[],
  chart: ChartData,
  w: number,
  h: number,
) {
  const xs = rows.map((r) => String(r[chart.x_key] ?? ''));
  const ys = rows.map((r) => Number(r[chart.y_key] ?? 0));
  const yMax = d3.max(ys) ?? 0;
  const yMin = Math.min(0, d3.min(ys) ?? 0);
  const ySpan = Math.abs(yMax - yMin) || Math.abs(yMax) || 1;
  const yTop = yMax + ySpan * 0.12;

  const xScale = d3.scalePoint().domain(xs).range([0, w]).padding(0.15);
  const yScale = d3.scaleLinear().domain([yMin, yTop]).range([h, 0]).nice();

  // grid
  g.append('g')
    .call(d3.axisLeft(yScale).tickSize(-w).tickFormat(() => ''))
    .call((ax) => {
      ax.selectAll('line').attr('stroke', '#ececec').attr('stroke-dasharray', '4,3');
      ax.select('.domain').remove();
    });

  // area fill
  g.append('path')
    .datum(rows)
    .attr('fill', `${C1}22`)
    .attr(
      'd',
      d3
        .area<Row>()
        .x((r) => xScale(String(r[chart.x_key] ?? '')) ?? 0)
        .y0(yScale(0))
        .y1((r) => yScale(Number(r[chart.y_key] ?? 0)))
        .curve(d3.curveMonotoneX),
    );

  // line
  g.append('path')
    .datum(rows)
    .attr('fill', 'none')
    .attr('stroke', C1)
    .attr('stroke-width', 2.5)
    .attr(
      'd',
      d3
        .line<Row>()
        .x((r) => xScale(String(r[chart.x_key] ?? '')) ?? 0)
        .y((r) => yScale(Number(r[chart.y_key] ?? 0)))
        .curve(d3.curveMonotoneX),
    );

  // dots
  g.selectAll<SVGCircleElement, Row>('circle.dot')
    .data(rows)
    .join('circle')
    .attr('class', 'dot')
    .attr('cx', (r) => xScale(String(r[chart.x_key] ?? '')) ?? 0)
    .attr('cy', (r) => yScale(Number(r[chart.y_key] ?? 0)))
    .attr('r', 4)
    .attr('fill', '#fff')
    .attr('stroke', C1)
    .attr('stroke-width', 2);

  // x axis
  g.append('g')
    .attr('transform', `translate(0,${h})`)
    .call(d3.axisBottom(xScale).tickSize(0))
    .call((ax) => {
      ax.select('.domain').attr('stroke', '#ddd');
      ax.selectAll<SVGTextElement, unknown>('text')
        .attr('font-size', 10)
        .attr('fill', '#666')
        .attr('transform', 'rotate(-35)')
        .attr('text-anchor', 'end')
        .attr('dy', '0.35em')
        .attr('dx', '-0.4em');
    });

  // y axis
  g.append('g')
    .call(d3.axisLeft(yScale).ticks(5).tickFormat((d) => fmtVal(Number(d))))
    .call((ax) => {
      ax.select('.domain').attr('stroke', '#ddd');
      ax.selectAll('text').attr('font-size', 10).attr('fill', '#666');
    });
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export function D3Chart({ chart }: { chart: ChartData }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const draw = useCallback(() => {
    const svgEl = svgRef.current;
    const boxEl = boxRef.current;
    if (!svgEl || !boxEl || !chart.data.length) return;

    const W = boxEl.clientWidth || 360;
    const H = 300;

    const root = d3
      .select(svgEl)
      .attr('viewBox', `0 0 ${W} ${H}`)
      .attr('width', W)
      .attr('height', H);

    root.selectAll('*').remove();

    // Title
    root
      .append('text')
      .attr('x', W / 2)
      .attr('y', 22)
      .attr('text-anchor', 'middle')
      .attr('font-family', 'Inter,sans-serif')
      .attr('font-size', 13)
      .attr('font-weight', 600)
      .attr('fill', '#111')
      .text(chart.title);

    const rows = chart.data as Row[];

    if (chart.type === 'pie') {
      drawPie(root, rows, chart, W, H);
      return;
    }

    const m = { top: 40, right: 20, bottom: 68, left: 72 };
    const w = W - m.left - m.right;
    const h = H - m.top - m.bottom;
    const g = root
      .append('g')
      .attr('transform', `translate(${m.left},${m.top})`);

    if (chart.type === 'barras') {
      drawBar(g, rows, chart, w, h);
    } else {
      drawLine(g, rows, chart, w, h);
    }
  }, [chart]);

  useEffect(() => {
    draw();
    const obs = new ResizeObserver(draw);
    if (boxRef.current) obs.observe(boxRef.current);
    return () => obs.disconnect();
  }, [draw]);

  return (
    <div ref={boxRef} className="chart-card">
      <svg
        ref={svgRef}
        style={{ display: 'block', width: '100%', height: 300 }}
      />
    </div>
  );
}
