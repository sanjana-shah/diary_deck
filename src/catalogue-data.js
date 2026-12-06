// Presentation only: planner facts are loaded from the API, never catalog.json.
const coverColors = {
  weeks: '#657457', cousin: '#c6b48a', common: '#967365', aura: '#465b4b',
  original: '#c7b291', jibun: '#82918b', biz: '#48565b', 'common-a5': '#b39570',
};
const previewKinds = new Set(['monthly', 'weekly', 'daily', 'notes', 'project']);
const numeric = value => value == null ? null : Number(value);
const text = (value, fallback = 'Not verified') => value == null || value === '' ? fallback : String(value);

function safeUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

export function adaptPlanner(record) {
  const width = numeric(record.width_mm);
  const height = numeric(record.height_mm);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('A catalogue record has invalid dimensions. Please check its database entry.');
  }
  const apiId = Number(record.id);
  if (!Number.isSafeInteger(apiId) || apiId <= 0) {
    throw new Error('A catalogue record has an invalid database ID.');
  }
  const id = /^[a-z0-9-]+$/i.test(record.catalogue_key || '')
    ? record.catalogue_key : `planner-${apiId}`;
  const sections = (record.sections || []).map(section => {
    const previewKind = previewKinds.has(section.preview_kind) ? section.preview_kind : null;
    const x = numeric(section.grid_mm_x), y = numeric(section.grid_mm_y);
    return {
      id: previewKind || section.key,
      typeKey: section.key,
      label: text(section.name, 'Section'),
      description: text(section.description, 'No description recorded.'),
      previewKind,
      gridMm: x > 0 && y > 0 ? { x, y } : null,
      pageCount: numeric(section.page_count),
      sourceUrl: safeUrl(section.source_url),
    };
  });
  const recommendation = record.recommendation || {};
  const url = safeUrl(record.product_url);
  const specUrl = safeUrl(record.specification_url) || url;
  return {
    apiId, id, width, height, sections,
    name: text(record.name, 'Unnamed planner'),
    brand: text(record.brand), size: text(record.size), sizeId: record.size_id,
    color: coverColors[id] || '#8b8879',
    edition: text(record.edition_year, ''),
    paper: text(record.paper), layout: text(record.layout_description, ''),
    summary: text(record.summary, 'No description recorded.'),
    caution: text(record.caution, 'No additional information recorded.'),
    quotes: typeof record.has_quotes === 'boolean' ? record.has_quotes : null,
    grid: text(record.grid_description), variant: text(record.variant_description),
    url, specUrl, sizeNote: text(record.size_note, ''),
    dimensions: `${width} × ${height} mm`,
    thicknessMm: numeric(record.thickness_mm),
    weightGrams: numeric(record.weight_grams), weightApproximate: record.weight_approximate,
    pageCount: record.total_pages, memoPageCount: record.memo_page_count,
    sheetCount: record.sheet_count, language: record.language,
    weekStart: record.week_start, startMonth: record.start_month,
    brandCountry: record.brand_country, manufacturedIn: record.manufactured_in,
    verification: record.verification,
    notes: recommendation.notes_amount,
    structure: recommendation.structure,
    daily: sections.some(section => section.typeKey === 'daily_page'),
    weekly: sections.some(section => section.typeKey === 'weekly_schedule'),
  };
}
