// Main application logic
import {
  searchRestaurantsByWizardTags,
  hydrateRestaurantReviews
} from './services/searchService.js'
import { resolveWizardCriteria } from './config/wizardTagMapping.js'
import {
  renderLoadingSpinner,
  renderErrorMessage,
  renderSearchResults,
  renderRestaurantDetails
} from './components/components.js'

// Application state
const state = {
  results: [],
  allRanked: [],
  totalCount: 0,
  criteria: null,
  hasSearched: false,
  loading: false,
  loadingMore: false,
  error: null,
  searchQuery: '', // Readable summary for display
  matchCount: 5,
  selectedRestaurant: null,
  wizard: {
    step: 1,
    cuisine: '',
    foodTruck: '',
    seasonal: '',
    vibe: '',
    features: []
  }
}

// DOM element references
let matchCountInput, matchCountDisplay, contentArea, wizardContainer

// Render the entire app structure
function renderApp() {
  const root = document.getElementById('root')

  root.innerHTML = `
    <div class="app">
      <header class="app-header">
        <h1>Maine Menu Match</h1>
        <p class="subtitle">Currently serving Greater Portland</p>
      </header>

      <main class="app-main">
        <!-- Wizard UI -->
        <div id="wizard-container" class="wizard-container"></div>

        <!-- Advanced Options -->
        <details class="search-options" id="advanced-options">
          <summary>Advanced Options</summary>
          <div class="options-content">
            <label>
              <span>Max Results: <span id="match-count-display">5</span></span>
              <input
                type="number"
                id="match-count"
                min="1"
                max="50"
                value="5"
              />
            </label>
          </div>
        </details>

        <!-- Content Area (Loading/Error/Results) -->
        <div id="content-area"></div>
      </main>

      <footer class="app-footer">
        <p>:)</p>
      </footer>
    </div>
  `

  matchCountInput = document.getElementById('match-count')
  matchCountDisplay = document.getElementById('match-count-display')
  contentArea = document.getElementById('content-area')
  wizardContainer = document.getElementById('wizard-container')
}

const CUISINES = ['Seafood', 'Italian', 'American', 'Pub Food', 'Asian', 'Mexican', 'Bakery/Cafe', 'Other', 'Any']
const VIBES = ['Cozy', 'Romantic', 'Lively', 'Upscale', 'Divey', 'Casual', 'Trendy', 'Does not matter']
const FEATURES = ['Budget', 'Special Occasion', 'Kid-Friendly', 'Gluten-Free Options', 'Pet-Friendly', 'Vegan or Vegetarian', 'Outdoor or Patio Seating']

function renderWizard() {
  if (state.selectedRestaurant || state.hasSearched || state.results.length > 0 || state.loading || state.error) {
    wizardContainer.style.display = 'none'
    document.getElementById('advanced-options').style.display = 'none'
    return
  }

  wizardContainer.style.display = 'block'
  document.getElementById('advanced-options').style.display = 'block'

  let html = `<div class="wizard-step">`

  if (state.wizard.step === 1) {
    html += `
      <h2>Step 1: What kind of cuisine are you in the mood for?</h2>
      <div class="options-grid">
        ${CUISINES.map(c => `
          <label class="wizard-option ${state.wizard.cuisine === c ? 'selected' : ''}">
            <input type="radio" name="cuisine" value="${c}" ${state.wizard.cuisine === c ? 'checked' : ''} onchange="window.handleWizardChange('cuisine', '${c}')">
            ${c}
          </label>
        `).join('')}
      </div>
      <div class="wizard-actions">
        <button class="wizard-btn back-btn" onclick="window.prevWizardStep()">Back</button>
        <button class="wizard-btn next-btn" onclick="window.nextWizardStep()" ${!state.wizard.cuisine ? 'disabled' : ''}>Next</button>
      </div>
    `
  } else if (state.wizard.step === 2) {
    html += `
      <h2>Step 2: Let's narrow down the type of place</h2>
      
      <div class="wizard-question">
        <h3>Do you want to include food trucks?</h3>
        <div class="options-row">
          ${['Yes', 'No', 'Does not matter'].map(o => `
            <label class="wizard-option ${state.wizard.foodTruck === o ? 'selected' : ''}">
              <input type="radio" name="foodTruck" value="${o}" ${state.wizard.foodTruck === o ? 'checked' : ''} onchange="window.handleWizardChange('foodTruck', '${o}')">
              ${o}
            </label>
          `).join('')}
        </div>
      </div>

      <div class="wizard-question">
        <h3>Are seasonal restaurants OK?</h3>
        <div class="options-row">
          ${['Year-round only', 'Seasonal OK'].map(o => `
            <label class="wizard-option ${state.wizard.seasonal === o ? 'selected' : ''}">
              <input type="radio" name="seasonal" value="${o}" ${state.wizard.seasonal === o ? 'checked' : ''} onchange="window.handleWizardChange('seasonal', '${o}')">
              ${o}
            </label>
          `).join('')}
        </div>
      </div>

      <div class="wizard-actions">
        <button class="wizard-btn back-btn" onclick="window.prevWizardStep()">Back</button>
        <button class="wizard-btn next-btn" onclick="window.nextWizardStep()" ${(!state.wizard.foodTruck || !state.wizard.seasonal) ? 'disabled' : ''}>Next</button>
      </div>
    `
  } else if (state.wizard.step === 3) {
    html += `
      <h2>Step 3: What kind of vibe are you looking for?</h2>
      <div class="options-grid">
        ${VIBES.map(v => `
          <label class="wizard-option ${state.wizard.vibe === v ? 'selected' : ''}">
            <input type="radio" name="vibe" value="${v}" ${state.wizard.vibe === v ? 'checked' : ''} onchange="window.handleWizardChange('vibe', '${v}')">
            ${v}
          </label>
        `).join('')}
      </div>
      <div class="wizard-actions">
        <button class="wizard-btn back-btn" onclick="window.prevWizardStep()">Back</button>
        <button class="wizard-btn next-btn" onclick="window.nextWizardStep()" ${!state.wizard.vibe ? 'disabled' : ''}>Next</button>
      </div>
    `
  } else if (state.wizard.step === 4) {
    html += `
      <h2>Step 4: Any special requirements? (Select all that apply)</h2>
      <div class="options-grid checkboxes">
        ${FEATURES.map(f => `
          <label class="wizard-option ${state.wizard.features.includes(f) ? 'selected' : ''}">
            <input type="checkbox" value="${f}" ${state.wizard.features.includes(f) ? 'checked' : ''} onchange="window.handleWizardFeatureToggle('${f}')">
            ${f}
          </label>
        `).join('')}
      </div>
      <div class="wizard-actions">
        <button class="wizard-btn back-btn" onclick="window.prevWizardStep()">Back</button>
        <button class="wizard-btn search-btn" onclick="window.submitWizard()">Search Restaurants</button>
      </div>
    `
  }

  html += `</div>`
  wizardContainer.innerHTML = html
}

// Global wizard handlers
window.handleWizardChange = (field, value) => {
  state.wizard[field] = value
  render()
}

window.handleWizardFeatureToggle = (feature) => {
  const idx = state.wizard.features.indexOf(feature)
  if (idx === -1) {
    state.wizard.features.push(feature)
  } else {
    state.wizard.features.splice(idx, 1)
  }
  render()
}

window.nextWizardStep = () => {
  state.wizard.step = Math.min(4, state.wizard.step + 1)
  render()
}

window.prevWizardStep = () => {
  if (state.wizard.step === 1) {
    window.location.href = '/'
  } else {
    state.wizard.step = Math.max(1, state.wizard.step - 1)
    render()
  }
}

window.backToPreviousStep = () => {
  state.results = []
  state.allRanked = []
  state.totalCount = 0
  state.hasSearched = false
  state.error = null
  state.wizard.step = 4
  render()
}

window.submitWizard = () => {
  performSearch()
}

// Update UI based on state
function render() {
  if (state.selectedRestaurant) {
    wizardContainer.style.display = 'none'
    document.getElementById('advanced-options').style.display = 'none'
    contentArea.innerHTML = renderRestaurantDetails(state.selectedRestaurant)
  } else if (state.hasSearched || state.results.length > 0 || state.error || state.loading) {
    wizardContainer.style.display = 'none'
    document.getElementById('advanced-options').style.display = 'none'

    let content = `
      <div class="search-actions-bar" style="margin-bottom: 2rem; display: flex; gap: 1rem;">
        <button class="wizard-btn back-btn" onclick="window.backToPreviousStep()">Back</button>
        <button class="wizard-btn back-btn" onclick="window.resetSearch()">Start New Search</button>
      </div>
    `

    if (state.loading) {
      content += renderLoadingSpinner()
    } else if (state.error && !state.loading) {
      content += renderErrorMessage(state.error, true)
    } else {
      content += renderSearchResults(state.results, state.searchQuery, state.loadingMore)
    }
    contentArea.innerHTML = content
  } else {
    // Show wizard
    contentArea.innerHTML = ''
    renderWizard()
  }
}

window.resetSearch = () => {
  state.results = []
  state.allRanked = []
  state.totalCount = 0
  state.criteria = null
  state.hasSearched = false
  state.error = null
  state.searchQuery = ''
  state.selectedRestaurant = null
  state.wizard = {
    step: 1,
    cuisine: '',
    foodTruck: '',
    seasonal: '',
    vibe: '',
    features: []
  }
  render()
}

window.loadMoreSuggestions = async () => {
  if (state.loadingMore || state.results.length >= state.totalCount) {
    return
  }

  state.matchCount += 5
  if (matchCountInput && matchCountDisplay) {
    matchCountInput.value = state.matchCount
    matchCountDisplay.textContent = state.matchCount
  }

  state.loadingMore = true
  render()

  try {
    const nextSlice = state.allRanked.slice(0, state.matchCount)
    const hydrated = await hydrateRestaurantReviews(nextSlice)
    state.allRanked = [
      ...hydrated,
      ...state.allRanked.slice(hydrated.length)
    ]
    state.results = hydrated
  } catch (err) {
    console.error('Load more failed:', err)
  } finally {
    state.loadingMore = false
    render()
  }
}

// Perform tag-based search
async function performSearch() {
  const criteria = resolveWizardCriteria(state.wizard)
  state.error = null
  state.hasSearched = true
  state.loading = true
  state.loadingMore = false
  state.results = []
  state.allRanked = []
  state.totalCount = 0
  state.criteria = criteria
  state.searchQuery = criteria.summaryText
  render()

  try {
    const {
      results,
      allRanked,
      totalCount,
      criteria: resolvedCriteria
    } = await searchRestaurantsByWizardTags(state.wizard, state.matchCount)

    state.results = results
    state.allRanked = allRanked
    state.totalCount = totalCount
    state.criteria = resolvedCriteria
    state.searchQuery = resolvedCriteria.summaryText
    state.loading = false
    render()
    return results
  } catch (err) {
    const errorMessage = err.message || 'An unexpected error occurred during search'
    state.error = errorMessage
    state.results = []
    state.allRanked = []
    state.totalCount = 0
    state.loading = false
    console.error('Search failed:', err)
    render()
    return []
  }
}

function handleRetry() {
  performSearch()
}

function handleMatchCountChange() {
  state.matchCount = parseInt(matchCountInput.value) || 5
  matchCountDisplay.textContent = state.matchCount
}

// Initialize app
function init() {
  window.selectRestaurant = (id) => {
    const restaurant = state.results.find(r => r.id === id)
    if (restaurant) {
      state.selectedRestaurant = restaurant
      render()
    }
  }

  window.backToSearch = () => {
    state.selectedRestaurant = null
    render()
  }

  window.handleRetry = handleRetry

  // Render the entire app
  renderApp()

  // Add event listeners
  matchCountInput.addEventListener('input', handleMatchCountChange)

  // Initial render
  render()
}

// Wait for DOM to be ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init)
} else {
  init()
}
