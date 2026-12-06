const escape = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

// SVG units are millimetres: the selected book and A5 reference share
// one coordinate system. preserveAspectRatio fits both axes uniformly.
export function sizeComparison(planner) {
  const { width, height } = planner;
  const maxWidth = Math.max(148, width), maxHeight = Math.max(210, height);
  const left = 12, top = 18, bottom = top + maxHeight;
  const referenceTop = bottom - 210, bookTop = bottom - height;
  return `<div class="proportion-mat">
    <svg class="size-comparison" viewBox="0 0 ${maxWidth + 42} ${maxHeight + 58}"
      preserveAspectRatio="xMidYMid meet" role="img"
      aria-label="${escape(planner.name)}: ${width} by ${height} millimetres, compared at the same scale with A5, 148 by 210 millimetres.">
      <rect class="measured-outline" x="${left}" y="${bookTop}" width="${width}" height="${height}" fill="${escape(planner.color)}" fill-opacity=".2" stroke="${escape(planner.color)}" stroke-width="1"/>
      <rect class="a5-outline" x="${left}" y="${referenceTop}" width="148" height="210" fill="none" stroke="#f9faed" stroke-width=".8" stroke-dasharray="3 2"/>
      <g class="size-measurements" fill="#35452e" font-size="6" text-anchor="middle">
        <path d="M${left} ${bookTop - 5} v-3 M${left} ${bookTop - 6.5} h${width} M${left + width} ${bookTop - 5} v-3" fill="none" stroke="currentColor" stroke-width=".4"/>
        <text x="${left + width / 2}" y="${bookTop - 10}">${width} mm</text>
        <path d="M${left + maxWidth + 5} ${bookTop} h3 M${left + maxWidth + 6.5} ${bookTop} v${height} M${left + maxWidth + 5} ${bottom} h3" fill="none" stroke="currentColor" stroke-width=".4"/>
        <text transform="translate(${left + maxWidth + 15} ${bookTop + height / 2}) rotate(90)">${height} mm</text>
        <text x="${left + width / 2}" y="${bookTop + height / 2}" font-weight="700">${escape(planner.size)}</text>
        <text x="${left + 74}" y="${bottom + 13}">Dashed outline: A5</text>
        <text x="${left + 74}" y="${bottom + 22}">148 × 210 mm</text>
      </g>
    </svg>
  </div>`;
}
