import { getState, clearState } from './state.js';
import {
  searchRestaurantsByWizardTags,
  hydrateRestaurantReviews
} from './services/searchService.js';
import { resolveWizardCriteria } from './config/wizardTagMapping.js';
import {
  renderLoadingSpinner,
  renderErrorMessage,
  renderSearchResults
} from './components/components.js';

const state = {
  results: [],
  allRanked: [],
  totalCount: 0,
  criteria: null,
  loading: false,
  loadingMore: false,
  error: null,
  searchQuery: '',
  matchCount: 5
};

let contentArea;

function render() {
  if (state.loading) {
    contentArea.innerHTML = renderLoadingSpinner();
  } else if (state.error) {
    contentArea.innerHTML = renderErrorMessage(state.error, true);
  } else {
    contentArea.innerHTML = renderSearchResults(state.results, state.searchQuery, state.loadingMore);
  }
}

async function performTagSearch() {
  const wizard = getState();
  const criteria = resolveWizardCriteria(wizard);

  state.error = null;
  state.loading = true;
  state.loadingMore = false;
  state.criteria = criteria;
  state.searchQuery = criteria.summaryText;
  render();

  try {
    const {
      results,
      allRanked,
      totalCount,
      criteria: resolvedCriteria
    } = await searchRestaurantsByWizardTags(wizard, state.matchCount);

    state.results = results;
    state.allRanked = allRanked;
    state.totalCount = totalCount;
    state.criteria = resolvedCriteria;
    state.searchQuery = resolvedCriteria.summaryText;

    // Store in session storage so result.html can access the selected restaurant
    sessionStorage.setItem('last_search_results', JSON.stringify(state.results));

    state.loading = false;
    render();
  } catch (err) {
    state.error = err.message || 'An unexpected error occurred during search';
    state.results = [];
    state.allRanked = [];
    state.totalCount = 0;
    state.loading = false;
    render();
  }
}

window.loadMoreSuggestions = async () => {
  if (state.loadingMore || state.results.length >= state.totalCount) {
    return;
  }

  state.matchCount += 5;
  state.loadingMore = true;
  render();

  try {
    const nextSlice = state.allRanked.slice(0, state.matchCount);
    const hydrated = await hydrateRestaurantReviews(nextSlice);

    state.allRanked = [
      ...hydrated,
      ...state.allRanked.slice(hydrated.length)
    ];
    state.results = hydrated;
    sessionStorage.setItem('last_search_results', JSON.stringify(state.results));
  } catch (err) {
    console.error('Failed to load more suggestions:', err);
  } finally {
    state.loadingMore = false;
    render();
  }
};

window.handleRetry = () => {
  performTagSearch();
};

window.resetSearch = () => {
  clearState();
  window.location.href = '/';
};

window.backToPreviousStep = () => {
  window.location.href = '/step4.html';
};

window.prevWizardStep = () => {
  window.location.href = '/step4.html';
};

window.selectRestaurant = (id) => {
  window.location.href = `/result.html?id=${id}`;
};

document.addEventListener('DOMContentLoaded', () => {
  contentArea = document.getElementById('content-area');

  // Clean up any stray UI details since we handle display here
  const adv = document.getElementById('advanced-options');
  if (adv) adv.style.display = 'none';
  const wiz = document.getElementById('wizard-container');
  if (wiz) wiz.style.display = 'none';

  performTagSearch();
});
