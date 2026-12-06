// This is a public API address. Database credentials stay in the Python backend.
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

async function get(path, parameters = {}, expectList = true) {
  // A local design preview, removed from production builds. No database outage needed.
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('preview') === 'closed') {
    const error = new Error('Paper Room is temporarily closed.');
    error.status = 503;
    throw error;
  }
  const url = new URL(path, API_BASE);
  for (const [name, value] of Object.entries(parameters)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(name, value);
    }
  }

  // A stopped or unreachable backend should not leave the panel loading forever.
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw new Error('The catalogue took too long to respond. Please try again.');
    }
    throw new Error('Could not reach the catalogue. Check that the API is running and allows this site.');
  }

  // fetch rejects network failures, but HTTP errors need an explicit check.
  if (!response.ok) {
    const error = new Error(`The catalogue returned HTTP ${response.status}. Please try again.`);
    error.status = response.status;
    throw error;
  }

  const data = await response.json();
  if (expectList ? !Array.isArray(data) : !data || Array.isArray(data) || typeof data !== 'object' || !Array.isArray(data.sections)) {
    throw new Error('The catalogue returned an unexpected response.');
  }
  return data;
}

export function getSizes() {
  return get('/api/sizes');
}

export function getPlanners(sizeId) {
  return get('/api/planners', { size_id: sizeId });
}

export function getPlanner(id) {
  return get(`/api/planners/${encodeURIComponent(id)}`, {}, false);
}
