import { getPlanner, getPlanners, getSizes } from './api.js';
import { closedShopNotice } from './closed-shop.js';
import './live-catalogue.css';

// Mount outside #stage: the bookshelf replaces that element whenever it renders.
export function mountLiveCatalogue() {
  const opener = document.createElement('button');
  opener.type = 'button';
  opener.className = 'live-catalogue-open';
  opener.textContent = 'Live catalogue';
  opener.setAttribute('aria-haspopup', 'dialog');
  document.querySelector('.shop-shell header').insertBefore(
    opener, document.querySelector('.bag-button')
  );

  const dialog = document.createElement('dialog');
  dialog.className = 'live-catalogue';
  dialog.setAttribute('aria-labelledby', 'live-catalogue-title');
  dialog.setAttribute('aria-describedby', 'live-catalogue-intro');
  dialog.innerHTML = `
    <div class="live-catalogue-heading">
      <span class="live-catalogue-stamp">CATALOGUE / LIVE</span>
      <button type="button" class="live-catalogue-close" aria-label="Close live catalogue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
    </div>
    <button type="button" class="live-catalogue-back" hidden>← Back to results</button>
    <h2 id="live-catalogue-title">Find your format.</h2>
    <p id="live-catalogue-intro">Browse the collection by size.</p>
    <div class="live-catalogue-controls">
      <label for="live-size">Size</label>
      <select id="live-size" disabled><option value="">All sizes</option></select>
    </div>
    <div class="live-catalogue-feedback">
      <p class="live-catalogue-status" role="status" aria-live="polite"></p>
      <button type="button" class="live-catalogue-retry" hidden>Try again</button>
    </div>
    <ul class="live-catalogue-results" aria-label="Matching planners" aria-busy="false"></ul>
    <section class="live-catalogue-detail" aria-label="Planner details" tabindex="-1" hidden></section>
    <p class="live-catalogue-footnote">The same shelf collection, in a simple list.</p>
  `;
  document.body.append(dialog);

  const select = dialog.querySelector('select');
  const status = dialog.querySelector('.live-catalogue-status');
  const results = dialog.querySelector('.live-catalogue-results');
  const retry = dialog.querySelector('.live-catalogue-retry');
  const controls = dialog.querySelector('.live-catalogue-controls');
  const detail = dialog.querySelector('.live-catalogue-detail');
  const back = dialog.querySelector('.live-catalogue-back');
  const title = dialog.querySelector('h2');
  const intro = dialog.querySelector('#live-catalogue-intro');
  let sizesLoaded = false;
  let busy = false;
  let cachedPlanners = [];
  let selectedId = null;
  let resultsScroll = 0;
  // Returning or closing invalidates pending responses so they cannot replace a newer view.
  let requestVersion = 0;

  function textElement(tag, text, className) {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function showResults() {
    resetClosedNotice();
    controls.hidden = false;
    results.hidden = false;
    detail.hidden = true;
    back.hidden = true;
    title.textContent = 'Find your format.';
    intro.textContent = 'Browse the collection by size.';
  }

  function resetClosedNotice() {
    if (dialog.classList.contains('is-closed')) detail.replaceChildren();
    dialog.classList.remove('is-closed');
    title.hidden = false;
    intro.hidden = false;
    status.hidden = false;
    retry.textContent = 'Try again';
    dialog.querySelector('.live-catalogue-footnote').hidden = false;
    dialog.querySelector('.live-catalogue-stamp').textContent = 'CATALOGUE / LIVE';
    detail.setAttribute('aria-label', 'Planner details');
  }

  function showClosedNotice() {
    dialog.classList.add('is-closed');
    title.textContent = 'Paper Room is closed';
    title.hidden = true;
    intro.hidden = true;
    controls.hidden = true;
    results.hidden = true;
    detail.hidden = false;
    detail.innerHTML = closedShopNotice();
    detail.setAttribute('aria-label', 'Paper Room is closed');
    status.textContent = '';
    status.hidden = true;
    retry.textContent = 'Check again';
    dialog.querySelector('.live-catalogue-footnote').hidden = true;
    dialog.querySelector('.live-catalogue-stamp').textContent = 'BACK SOON';
  }

  function renderPlanners(planners) {
    cachedPlanners = planners;
    results.replaceChildren();
    for (const planner of planners) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'live-planner-button';
      button.dataset.plannerId = planner.id;
      button.setAttribute('aria-label', `View details for ${planner.name}`);
      button.append(
        textElement('span', planner.brand, 'live-planner-brand'),
        textElement('strong', planner.name, 'live-planner-name'),
        textElement('span', `${planner.size} · ${planner.width_mm} × ${planner.height_mm} mm`, 'live-planner-dimensions'),
        textElement('span', 'View details →', 'live-planner-action')
      );
      button.addEventListener('click', () => {
        resultsScroll = results.scrollTop;
        openDetail(planner.id);
      });
      item.append(button);
      results.append(item);
    }
    status.textContent = planners.length
      ? `${planners.length} ${planners.length === 1 ? 'planner' : 'planners'} found.`
      : 'No planners match this size.';
  }

  async function load() {
    if (busy) return;
    busy = true;
    const version = ++requestVersion;
    selectedId = null;
    showResults();
    select.disabled = true;
    retry.hidden = true;
    status.textContent = 'Loading catalogue…';
    status.dataset.state = 'loading';
    results.setAttribute('aria-busy', 'true');
    results.replaceChildren();

    try {
      // The initial requests are independent, so load them together.
      if (!sizesLoaded) {
        const [sizes, planners] = await Promise.all([getSizes(), getPlanners()]);
        if (version !== requestVersion) return;
        select.replaceChildren(new Option('All sizes', ''));
        for (const size of sizes) {
          select.add(new Option(size.name, String(size.id)));
        }
        sizesLoaded = true;
        renderPlanners(planners);
      } else {
        const sizeId = select.value === '' ? undefined : Number(select.value);
        const planners = await getPlanners(sizeId);
        if (version !== requestVersion) return;
        renderPlanners(planners);
      }
      status.dataset.state = 'success';
    } catch (error) {
      if (version !== requestVersion) return;
      status.textContent = error.message;
      status.dataset.state = 'error';
      retry.hidden = false;
      if (error.status === 503) showClosedNotice();
    } finally {
      if (version === requestVersion) {
        busy = false;
        select.disabled = !sizesLoaded;
        results.setAttribute('aria-busy', 'false');
      }
    }
  }

  function renderDetail(planner) {
    title.textContent = planner.name;
    intro.textContent = planner.brand;
    detail.replaceChildren();
    const facts = document.createElement('dl');
    const measurements = [
      ['Size', planner.size],
      ['Dimensions', `${planner.width_mm} × ${planner.height_mm} mm`],
      ['Thickness', planner.thickness_mm == null ? 'Not verified' : `${planner.thickness_mm} mm`],
      ['Paper', planner.paper || 'Not verified'],
      ['Edition', planner.variant_description || planner.edition_year || 'Not verified'],
      ['Weight', planner.weight_grams == null ? 'Not verified' : `${planner.weight_approximate ? 'Approx. ' : ''}${planner.weight_grams} g`],
      ['Total pages', planner.total_pages ?? 'Not verified'],
      ['Brand country', planner.brand_country || 'Not verified'],
      ['Manufactured in', planner.manufactured_in || 'Not verified'],
      ['Last source check', planner.verification?.checkedOn || 'Not verified']
    ];
    for (const [label, value] of measurements) {
      const pair = document.createElement('div');
      pair.append(textElement('dt', label), textElement('dd', value));
      facts.append(pair);
    }
    detail.append(facts, textElement('h3', 'Inside the planner'));
    if (planner.sections.length === 0) {
      detail.append(textElement('p', 'No section information available.'));
    } else {
      const sections = document.createElement('ol');
      // The endpoint returns sections in their published display order.
      for (const section of planner.sections) {
        const item = document.createElement('li');
        item.append(textElement('h4', section.name));
        if (section.description) item.append(textElement('p', section.description));
        sections.append(item);
      }
      detail.append(sections);
    }
  }

  async function openDetail(id) {
    if (busy) return;
    busy = true;
    const version = ++requestVersion;
    selectedId = id;
    resetClosedNotice();
    controls.hidden = true;
    results.hidden = true;
    detail.hidden = false;
    back.hidden = false;
    detail.replaceChildren();
    detail.scrollTop = 0;
    detail.setAttribute('aria-busy', 'true');
    title.textContent = 'Planner details';
    intro.textContent = 'Specifications and page sections.';
    status.textContent = 'Loading planner…';
    status.dataset.state = 'loading';
    retry.hidden = true;
    back.focus();
    try {
      const planner = await getPlanner(id);
      if (version !== requestVersion) return;
      renderDetail(planner);
      status.textContent = '';
      status.dataset.state = 'success';
    } catch (error) {
      if (version !== requestVersion) return;
      status.textContent = error.status === 404
        ? 'This planner is no longer available. Return to results or try again.'
        : error.message;
      status.dataset.state = 'error';
      retry.hidden = false;
      if (error.status === 503) showClosedNotice();
    } finally {
      if (version === requestVersion) {
        busy = false;
        detail.setAttribute('aria-busy', 'false');
      }
    }
  }

  back.addEventListener('click', () => {
    const previousId = selectedId;
    requestVersion++;
    busy = false;
    selectedId = null;
    retry.hidden = true;
    detail.setAttribute('aria-busy', 'false');
    results.setAttribute('aria-busy', 'false');
    showResults();
    renderPlanners(cachedPlanners);
    status.dataset.state = 'success';
    results.scrollTop = resultsScroll;
    select.disabled = false;
    const previousButton = [...results.querySelectorAll('button')]
      .find(button => button.dataset.plannerId === String(previousId));
    (previousButton || select).focus({ preventScroll: true });
  });

  opener.addEventListener('click', () => {
    dialog.showModal();
    load();
  });
  dialog.querySelector('.live-catalogue-close').addEventListener('click', () => dialog.close());
  // Keep the shop's global Escape/quiz shortcuts out of this modal interaction.
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('close', () => {
    requestVersion++;
    busy = false;
    opener.focus();
  });
  select.addEventListener('change', load);
  retry.addEventListener('click', () => selectedId === null ? load() : openDetail(selectedId));
}
