// Vanilla JS component functions

// Decode HTML entities in text
function decodeHTMLEntities(text) {
  if (!text) return text
  if (typeof document === 'undefined') return text
  const textarea = document.createElement('textarea')
  textarea.innerHTML = text
  return textarea.value
}

// Loading Spinner Component
export function renderLoadingSpinner(message = 'Finding restaurants...') {
  return `
    <div class="loading-spinner">
      <div class="spinner"></div>
      <p>${message}</p>
    </div>
  `
}


// Error Message Component
export function renderErrorMessage(error, onRetry) {
  return `
    <div class="error-message">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="8" x2="12" y2="12"></line>
        <line x1="12" y1="16" x2="12.01" y2="16"></line>
      </svg>
      <h3>Search Error</h3>
      <p>${error}</p>
      ${onRetry ? '<button id="retry-button" class="retry-button">Try Again</button>' : ''}
    </div>
  `
}


const BADGE_URLS = {
  2026: "https://www.pressherald.com/2026/02/26/best-75-places-to-eat-and-drink-in-greater-portland-in-2026/",
  2025: "https://www.pressherald.com/2025/02/27/best-75-places-to-eat-and-drink-in-greater-portland-in-2025/",
  2024: "https://www.pressherald.com/2024/02/26/best-75-places-to-eat-and-drink-in-greater-portland-in-2024/",
  2023: "https://www.pressherald.com/2023/01/12/best-75-places-to-eat-and-drink-in-greater-portland/",
  2022: "https://www.pressherald.com/2022/12/14/dine-out-maine-the-best-of-2022/",
  2021: "https://www.pressherald.com/2022/01/02/dine-out-maine-the-best-of-2021/"
};

function renderBestOfBadges(restaurant) {
  const years = [2026, 2025, 2024, 2023, 2022, 2021];
  const badges = years
    .filter(year => restaurant[`best_of_${year}`])
    .map(year => {
      const url = BADGE_URLS[year] || "#";
      return `
      <a href="${url}" target="_blank" style="text-decoration: none;" onclick="event.stopPropagation();">
        <span class="badge best-of-badge" title="Best of ${year}" style="display: inline-flex; align-items: center; background: #fff3cd; color: #856404; padding: 2px 8px; border-radius: 12px; font-size: 0.75rem; border: 1px solid #ffeeba;">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="#ffc107" stroke="#ffc107" stroke-width="2" style="margin-right: 4px;">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
          </svg>
          Best of ${year}
        </span>
      </a>
      `;
    })
    .join('');

  return badges ? `<div class="badges-container" style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px; margin-bottom: 8px;">${badges}</div>` : '';
}

// Review Card Subcomponent for Detail View
export function renderReviewCard(review) {
  const { title, short_review, link } = review
  const decodedTitle = decodeHTMLEntities(title)

  return `
    <div class="review-card">
      <h4 class="review-title">
        <a href="${link}" target="_blank">${decodedTitle}</a>
      </h4>
      ${short_review ? `
        <p class="review-content">
          ${short_review.length > 300 ? `${short_review.substring(0, 300)}...` : short_review}
        </p>
      ` : ''}
    </div>
  `
}


// Restaurant Card Component
export function renderRestaurantCard(result) {
  const {
    id,
    name,
    address,
    location,
    description,
    similarity,
    google_maps_place_id
  } = result

  const displayLocation = address || location || ''

  // Make the entire card clickable
  return `
    <div class="restaurant-card" onclick="window.selectRestaurant('${id}')" style="cursor: pointer;">
      <div class="card-header">
        <h3 class="restaurant-name" style="margin: 0;">
          ${name || 'Unknown Restaurant'}
        </h3>
      </div>
      
      ${renderBestOfBadges(result)}

      ${(() => {
      if (!displayLocation) return '';
      const queryParams = new URLSearchParams();
      queryParams.append('api', '1');
      queryParams.append('query', displayLocation || name || 'restaurant');
      if (google_maps_place_id) {
        queryParams.append('query_place_id', google_maps_place_id);
      }
      const mapsUrl = `https://www.google.com/maps/search/?${queryParams.toString()}`;
      const locationHtml = `<a href="${mapsUrl}" target="_blank" onclick="event.stopPropagation();" style="color: inherit; text-decoration: underline; text-underline-offset: 2px;">${displayLocation}</a>`;
      return `
        <div class="location">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
            <circle cx="12" cy="10" r="3"></circle>
          </svg>
          ${locationHtml}
        </div>
        ${(() => {
          const addrs = getAdditionalAddresses(result)
          if (addrs.length === 0) return ''
          return `
            <div class="additional-locations-hint">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="16"></line>
                <line x1="8" y1="12" x2="16" y2="12"></line>
              </svg>
              <span>+${addrs.length} other location${addrs.length > 1 ? 's' : ''}</span>
            </div>
          `
        })()}
        `;
    })()}

      ${description ? `
        <p class="restaurant-description">
          ${description.length > 300 ? `${description.substring(0, 300)}...` : description}
        </p>
      ` : ''}
      <div class="card-action">
        <button class="view-details-btn">Keep reading</button>
      </div>
    </div>
  `
}


// Extract and normalize additional addresses list
export function getAdditionalAddresses(restaurant) {
  if (!restaurant || !restaurant.additional_addresses) return []
  let addrs = restaurant.additional_addresses
  if (typeof addrs === 'string') {
    try {
      const parsed = JSON.parse(addrs)
      if (Array.isArray(parsed)) addrs = parsed
      else if (parsed) addrs = [parsed]
    } catch {
      addrs = addrs.split('\n')
    }
  }
  if (Array.isArray(addrs)) {
    return addrs
      .map(a => (typeof a === 'string' ? a.trim() : String(a || '').trim()))
      .filter(a => a.length > 0)
  }
  return []
}

// Additional Addresses Section Component
export function renderAdditionalAddressesSection(addresses, restaurantName = '') {
  if (!addresses || !Array.isArray(addresses) || addresses.length === 0) {
    return ''
  }

  return `
    <div class="restaurant-addresses-section">
      <h3>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="section-icon">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
          <circle cx="12" cy="10" r="3"></circle>
        </svg>
        Additional Locations (${addresses.length})
      </h3>
      <div class="addresses-list">
        ${addresses.map((addr, idx) => {
          const queryParams = new URLSearchParams()
          queryParams.append('api', '1')
          queryParams.append('query', restaurantName ? `${restaurantName} ${addr}` : addr)
          const mapsUrl = `https://www.google.com/maps/search/?${queryParams.toString()}`

          return `
            <div class="address-card">
              <div class="address-card-header">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"></path>
                  <circle cx="12" cy="10" r="3"></circle>
                </svg>
                <span>Location ${idx + 1}</span>
              </div>
              <div class="address-card-body">
                <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" class="address-link" title="Open location in Google Maps">
                  ${addr}
                </a>
              </div>
            </div>
          `
        }).join('')}
      </div>
    </div>
  `
}


// Restaurant Details Component
export function renderRestaurantDetails(restaurant) {
  const { name, address, location, description, keywords, reviews, similarity, google_maps_place_id } = restaurant
  const displayLocation = address || location || ''
  const tagList = Array.isArray(keywords) ? keywords.map(kw => `<span class="keyword-tag">${kw}</span>`).join('') : ''
  const additionalAddresses = getAdditionalAddresses(restaurant)
  const additionalAddressesHtml = renderAdditionalAddressesSection(additionalAddresses, name)

  return `
    <div class="restaurant-details">
      <button class="back-button" onclick="window.backToSearch()">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="19" y1="12" x2="5" y2="12"></line>
          <polyline points="12 19 5 12 12 5"></polyline>
        </svg>
        Back to Search Results
      </button>

      <div class="details-header">
        <h2 style="margin: 0;">${name || 'Unknown Restaurant'}</h2>
        ${renderBestOfBadges(restaurant)}
        ${(() => {
      if (!displayLocation) return '';
      const queryParams = new URLSearchParams();
      queryParams.append('api', '1');
      queryParams.append('query', displayLocation || name || 'restaurant');
      if (google_maps_place_id) {
        queryParams.append('query_place_id', google_maps_place_id);
      }
      const mapsUrl = `https://www.google.com/maps/search/?${queryParams.toString()}`;
      const locationHtml = `<a href="${mapsUrl}" target="_blank" style="color: inherit; text-decoration: underline; text-underline-offset: 2px;">${displayLocation}</a>`;
      return `
          <div class="location">
             <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
              <circle cx="12" cy="10" r="3"></circle>
            </svg>
            ${locationHtml}
          </div>
          `;
    })()}
      </div>

      ${tagList ? `<div class="keywords-container">${tagList}</div>` : ''}

      ${description ? `
        <div class="restaurant-description full">
          <p>${description}</p>
        </div>
      ` : ''}

      ${additionalAddressesHtml}

      <div class="restaurant-reviews-section">
        <h3>Read More (${reviews ? reviews.length : 0})</h3>
        <div class="reviews-list">
          ${reviews && reviews.length > 0
      ? reviews.map(r => renderReviewCard(r)).join('')
      : '<p>No reviews available.</p>'}
        </div>
      </div>
      <div style="margin-top: 2rem;">
        <button class="wizard-btn back-btn" onclick="window.backToSearch()">Back to Search Results</button>
      </div>
    </div>
  `
}


// Search Results Component
export function renderSearchResults(results, searchQuery, isLoadingMore = false) {
  if (results.length === 0) {
    return `
      <div class="no-results">
        <button class="back-button" onclick="window.backToPreviousStep ? window.backToPreviousStep() : (window.prevWizardStep ? window.prevWizardStep() : window.history.back())">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
          Back
        </button>
        <p>No restaurants found for "${searchQuery}"</p>
        <p class="hint">Try adjusting your search terms or being more specific</p>
        <div style="margin-top: 1.5rem; display: flex; justify-content: center; gap: 1rem; flex-wrap: wrap;">
          <button class="wizard-btn back-btn" onclick="window.backToPreviousStep ? window.backToPreviousStep() : (window.prevWizardStep ? window.prevWizardStep() : window.history.back())">Back</button>
          <button class="wizard-btn back-btn" onclick="window.resetSearch()">Click to start over</button>
        </div>
      </div>
    `
  }

  const resultsHTML = results.map(result => renderRestaurantCard(result)).join('')

  return `
    <div class="search-results">
      <button class="back-button" onclick="window.backToPreviousStep ? window.backToPreviousStep() : (window.prevWizardStep ? window.prevWizardStep() : window.history.back())">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="19" y1="12" x2="5" y2="12"></line>
          <polyline points="12 19 5 12 12 5"></polyline>
        </svg>
        Back
      </button>
      <div class="results-header">
        <h2>
          Found ${results.length} restaurant${results.length !== 1 ? 's' : ''}
        </h2>
        <p class="search-query">Search: "${searchQuery}"</p>
      </div>
      <div class="results-grid">
        ${resultsHTML}
      </div>
      <div class="load-more-container" style="text-align: center; margin-top: 2rem; display: flex; justify-content: center; gap: 1rem; flex-wrap: wrap; align-items: center;">
        <button class="wizard-btn back-btn" onclick="window.backToPreviousStep ? window.backToPreviousStep() : (window.prevWizardStep ? window.prevWizardStep() : window.history.back())">Back</button>
        ${isLoadingMore
      ? `<div class="spinner" style="display: inline-block; width: 24px; height: 24px; margin-right: 8px;"></div><span style="vertical-align: super;">Loading more...</span>`
      : `<button class="wizard-btn search-btn" onclick="window.loadMoreSuggestions()">Click for more suggestions</button>`
    }
        <button class="wizard-btn back-btn" onclick="window.resetSearch()">Click to start over</button>
      </div>
    </div>
  `
}