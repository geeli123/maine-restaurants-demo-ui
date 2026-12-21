// Hard-coded mapping of UI wizard selections to database keyword tags in restaurants_1.keywords
// Source: wizard_tag_mapping.json

export const WIZARD_TAG_MAPPING = {
  step1_cuisine: {
    Seafood: {
      include_any: ['Seafood', 'Oysters']
    },
    Italian: {
      include_any: ['Italian', 'Pizza', 'Pasta']
    },
    American: {
      include_any: [
        'American',
        'New American',
        'Burgers',
        'BBQ',
        'Southern',
        'Cajun/Creole',
        'Soul Food',
        'Steakhouse',
        'Fried Chicken',
        'Comfort Food',
        'Hot Dogs',
        'Sandwiches'
      ]
    },
    'Pub Food': {
      include_any: ['Pub Grub', 'Gastropub', 'Sports Bar', 'Wings', 'Burgers']
    },
    Asian: {
      include_any: [
        'Pan-Asian',
        'Chinese',
        'Japanese',
        'Thai',
        'Vietnamese',
        'Korean',
        'Indian',
        'Filipino',
        'Sushi',
        'Ramen',
        'Hot Pot',
        'Dim Sum',
        'Noodles',
        'Dumplings',
        'Poke',
        'Bubble Tea'
      ]
    },
    Mexican: {
      include_any: ['Mexican', 'Tex-Mex', 'Tacos']
    },
    'Bakery/Cafe': {
      include_any: [
        'Bakery',
        'Cafe Fare',
        'Coffee',
        'Bagels',
        'Ice Cream/Gelato',
        'Dessert',
        'Crêpes',
        'Pancakes/Waffles',
        'Afternoon Tea',
        'Smoothies/Juices'
      ]
    },
    Other: {
      include_any: [
        'French',
        'Mediterranean',
        'Spanish',
        'Greek',
        'Caribbean',
        'Middle Eastern',
        'Ethiopian',
        'Peruvian',
        'Cuban',
        'Brazilian',
        'German',
        'Irish',
        'British',
        'Fusion',
        'Turkish',
        'Lebanese',
        'Moroccan',
        'African',
        'Latin American',
        'Tapas',
        'Charcuterie'
      ]
    },
    Any: null
  },
  step2_place_type: {
    include_food_trucks: {
      Yes: null,
      No: {
        exclude: ['Food Truck']
      },
      'Does not matter': null
    },
    seasonal_ok: {
      'Year-round only': {
        exclude: [],
        business_status_exclude: ['CLOSED_TEMPORARILY'],
        note: "No 'Seasonal' keyword tag exists yet; using business_status proxy until a Seasonal tag or is_seasonal column is added."
      },
      'Seasonal OK': null
    }
  },
  step3_vibe: {
    Cozy: {
      include_any: ['Cozy', 'Intimate', 'Rustic', 'Neighborhood Gem', 'Quiet']
    },
    Romantic: {
      include_any: ['Romantic', 'Date Night', 'Intimate']
    },
    Lively: {
      include_any: ['Lively', 'Live Music', 'Good for Groups', 'Sports Bar']
    },
    Upscale: {
      include_any: ['Upscale', 'Fine Dining', 'Tasting Menu']
    },
    Divey: {
      include_any: ['Divey']
    },
    Casual: {
      include_any: ['Casual', 'Walk-Ins Welcome', 'Counter Service']
    },
    Trendy: {
      include_any: [
        'Trendy',
        'Hipster',
        'Instagrammable/Photogenic',
        'Speakeasy',
        'Minimalist',
        'Lounge'
      ]
    },
    'Does not matter': null
  },
  step4_special_requirements: {
    Budget: {
      include_any: ['Quick Bite', 'Counter Service', 'Fast Service', 'Food Truck'],
      note: 'Proxy tags — no Budget/Affordable keyword tag or price_level column exists yet.'
    },
    'Special Occasion': {
      include_any: [
        'Fine Dining',
        'Upscale',
        'Date Night',
        'Romantic',
        'Tasting Menu',
        'Private Dining'
      ]
    },
    'Kid-Friendly': {
      include_any: ['Kid-Friendly', 'Family-Friendly']
    },
    'Gluten-Free Options': {
      include_any: ['Gluten-Free Options', 'Allergy-Friendly']
    },
    'Pet-Friendly': {
      include_any: ['Pet-Friendly/Dog-Friendly']
    },
    'Vegan or Vegetarian': {
      include_any: ['Vegan Options', 'Vegetarian Options', 'Plant-Based']
    },
    'Outdoor or Patio Seating': {
      include_any: ['Outdoor Seating', 'Patio', 'Rooftop', 'Waterfront']
    }
  }
}

export function normalizeTag(tag) {
  return String(tag || '').trim().toLowerCase()
}

/**
 * Resolve wizard selections into strict filters, soft ranking criteria, and display labels.
 * @param {object} wizardState - { cuisine, foodTruck, seasonal, vibe, features }
 */
export function resolveWizardCriteria(wizardState = {}) {
  const {
    cuisine = '',
    foodTruck = '',
    seasonal = '',
    vibe = '',
    features = []
  } = wizardState

  // Step 1: Cuisine (strict include_any when selected and not 'Any')
  const cuisineRule = WIZARD_TAG_MAPPING.step1_cuisine[cuisine] || null
  const requiredCuisineTags = cuisineRule?.include_any ? [...cuisineRule.include_any] : []

  // Step 2: Place type exclusions (strict)
  const foodTruckRule = WIZARD_TAG_MAPPING.step2_place_type.include_food_trucks[foodTruck] || null
  const seasonalRule = WIZARD_TAG_MAPPING.step2_place_type.seasonal_ok[seasonal] || null

  const excludeTags = [
    ...(foodTruckRule?.exclude || []),
    ...(seasonalRule?.exclude || [])
  ]

  const businessStatusExclude = [
    ...(seasonalRule?.business_status_exclude || [])
  ].map(s => String(s).trim().toUpperCase())

  // Allow CLOSED_TEMPORARILY only when user explicitly chooses 'Seasonal OK'
  const allowTemporarilyClosed = seasonal === 'Seasonal OK'

  // Step 3 & Step 4: Soft ranking criteria
  const softCriteria = []

  const vibeRule = WIZARD_TAG_MAPPING.step3_vibe[vibe] || null
  if (vibeRule?.include_any?.length) {
    softCriteria.push({
      category: 'vibe',
      label: vibe,
      tags: [...vibeRule.include_any]
    })
  }

  const featureList = Array.isArray(features) ? features : []
  for (const feature of featureList) {
    const featureRule = WIZARD_TAG_MAPPING.step4_special_requirements[feature] || null
    if (featureRule?.include_any?.length) {
      softCriteria.push({
        category: 'feature',
        label: feature,
        tags: [...featureRule.include_any]
      })
    }
  }

  // Human-readable wizard choices for the results header
  const displaySelections = []
  if (cuisine) {
    displaySelections.push(cuisine === 'Any' ? 'Any Cuisine' : cuisine)
  }
  if (foodTruck === 'No') {
    displaySelections.push('No Food Trucks')
  } else if (foodTruck === 'Yes') {
    displaySelections.push('Food Trucks Included')
  }
  if (seasonal) {
    displaySelections.push(seasonal)
  }
  if (vibe && vibe !== 'Does not matter') {
    displaySelections.push(`${vibe} Vibe`)
  }
  for (const feature of featureList) {
    displaySelections.push(feature)
  }

  const summaryText = displaySelections.length > 0
    ? displaySelections.join(' • ')
    : 'All Greater Portland restaurants'

  const semanticQuery = buildSemanticQuery(wizardState)

  return {
    requiredCuisineTags,
    excludeTags,
    businessStatusExclude,
    allowTemporarilyClosed,
    softCriteria,
    displaySelections,
    summaryText,
    semanticQuery
  }
}

const FEATURE_SEMANTIC_PHRASES = {
  Budget: 'affordable budget friendly',
  'Special Occasion': 'special occasion',
  'Kid-Friendly': 'kid-friendly family-friendly',
  'Gluten-Free Options': 'gluten-free options',
  'Pet-Friendly': 'pet-friendly dog-friendly',
  'Vegan or Vegetarian': 'vegan vegetarian options',
  'Outdoor or Patio Seating': 'outdoor patio seating'
}

/**
 * Build a clean positive-only semantic query for embedding search.
 * Intentionally omits negations (e.g. "no food trucks") which hurt cosine similarity,
 * and sorts features deterministically to maximize query_embeddings_cache hit rate.
 */
export function buildSemanticQuery(wizardState = {}) {
  const { cuisine = '', vibe = '', features = [] } = wizardState
  const parts = []

  if (cuisine && cuisine !== 'Any') {
    if (cuisine === 'Other') {
      parts.push('international cuisine restaurant')
    } else {
      parts.push(`${cuisine} restaurant`)
    }
  }

  if (vibe && vibe !== 'Does not matter') {
    parts.push(`${vibe} atmosphere`)
  }

  const featureList = Array.isArray(features) ? [...features].sort() : []
  for (const feature of featureList) {
    const phrase = FEATURE_SEMANTIC_PHRASES[feature] || feature
    if (phrase) {
      parts.push(phrase)
    }
  }

  return parts.length > 0
    ? parts.join(', ')
    : 'best restaurants in Greater Portland Maine'
}

/**
 * Helper to check whether a restaurant should be surfaced in search:
 * - Always excludes CLOSED_PERMANENTLY and non-OPEN statuses, except CLOSED_TEMPORARILY
 *   when allowTemporarilyClosed is true (i.e., user selected 'Seasonal OK')
 * - Must NOT have DISCARDED or STAGING curation status (only ACTIVE or APPROVED)
 */
export function isVisibleInSearch(item, options = {}) {
  if (!item) return false

  const {
    allowTemporarilyClosed = false,
    businessStatusExclude = []
  } = options

  // Business status check
  if (item.business_status != null) {
    const bStatus = String(item.business_status).trim().toUpperCase()
    if (businessStatusExclude.includes(bStatus)) {
      return false
    }
    if (bStatus !== 'OPEN') {
      if (!(allowTemporarilyClosed && bStatus === 'CLOSED_TEMPORARILY')) {
        return false
      }
    }
  }

  // Curation status check: do not surface discarded or staging curation status
  if (item.status != null) {
    const cStatus = String(item.status).trim().toUpperCase()
    if (cStatus === 'DISCARDED' || cStatus === 'STAGING') {
      return false
    }
    if (cStatus !== 'ACTIVE' && cStatus !== 'APPROVED') {
      return false
    }
  } else {
    // Missing status defaults to STAGING in database schema
    return false
  }

  return true
}

function getStableHash(str) {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i)
    hash |= 0
  }
  return hash
}

export const TAG_WEIGHT = 0.55
export const SEMANTIC_WEIGHT = 0.45

function computeSimilarityBaseline(similarityMap) {
  if (!similarityMap || similarityMap.size === 0) {
    return { hasSemanticScores: false, minSim: 0, medianSim: 0 }
  }

  const scores = []
  for (const val of similarityMap.values()) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      scores.push(Math.max(0, Math.min(1, val)))
    }
  }

  if (scores.length === 0) {
    return { hasSemanticScores: false, minSim: 0, medianSim: 0 }
  }

  scores.sort((a, b) => a - b)
  const minSim = scores[0]
  const mid = Math.floor(scores.length / 2)
  const medianSim = scores.length % 2 === 0
    ? (scores[mid - 1] + scores[mid]) / 2
    : scores[mid]

  return { hasSemanticScores: true, minSim, medianSim }
}

/**
 * Filter and rank candidate restaurants using hard tag filters + blended tag & semantic score:
 * - Step 1 (Cuisine): strict include_any match when a specific cuisine is selected
 * - Step 2 (Food trucks / Seasonal): strict exclusions on tags and business_status
 * - Step 3 (Vibe) & Step 4 (Special requirements): blended score (55% tag match ratio + 45% vector similarity)
 * - Gracefully degrades to pure tag ranking when similarityMap is empty/unavailable
 *
 * @param {Array} restaurants - Candidate rows from restaurants_1
 * @param {object} wizardState - { cuisine, foodTruck, seasonal, vibe, features }
 * @param {object} [options] - { similarityMap?: Map<string, number>, tagWeight?: number, semanticWeight?: number }
 * @returns {{ results: Array, criteria: object }}
 */
export function filterAndRankRestaurantsByWizardTags(restaurants, wizardState = {}, options = {}) {
  const criteria = resolveWizardCriteria(wizardState)
  const {
    similarityMap = null,
    tagWeight = TAG_WEIGHT,
    semanticWeight = SEMANTIC_WEIGHT
  } = options

  const { hasSemanticScores, minSim, medianSim } = computeSimilarityBaseline(similarityMap)
  const softCriteriaTotal = criteria.softCriteria.length

  const excludeSet = new Set(criteria.excludeTags.map(normalizeTag))
  const cuisineTargets = criteria.requiredCuisineTags.map(tag => ({
    canonical: tag,
    key: normalizeTag(tag)
  }))
  const softTargets = criteria.softCriteria.map(criterion => ({
    ...criterion,
    targets: criterion.tags.map(tag => ({
      canonical: tag,
      key: normalizeTag(tag)
    }))
  }))

  const visibilityOptions = {
    allowTemporarilyClosed: criteria.allowTemporarilyClosed,
    businessStatusExclude: criteria.businessStatusExclude
  }

  const matched = []

  for (const restaurant of restaurants || []) {
    if (!isVisibleInSearch(restaurant, visibilityOptions)) {
      continue
    }

    const rawKeywords = Array.isArray(restaurant.keywords) ? restaurant.keywords : []
    const keywordMap = new Map()
    for (const kw of rawKeywords) {
      if (kw == null) continue
      const trimmed = String(kw).trim()
      if (!trimmed) continue
      const key = normalizeTag(trimmed)
      if (!keywordMap.has(key)) {
        keywordMap.set(key, trimmed)
      }
    }

    // Strict Step 2 tag exclusions (e.g., exclude "Food Truck")
    let isExcluded = false
    for (const excludedKey of excludeSet) {
      if (keywordMap.has(excludedKey)) {
        isExcluded = true
        break
      }
    }
    if (isExcluded) {
      continue
    }

    // Strict Step 1 cuisine matching (when cuisine is not 'Any' / empty)
    const matchedTagSet = new Set()
    const matchedTags = []
    let matchedCuisineTagCount = 0

    if (cuisineTargets.length > 0) {
      for (const target of cuisineTargets) {
        if (keywordMap.has(target.key)) {
          matchedCuisineTagCount += 1
          if (!matchedTagSet.has(target.key)) {
            matchedTagSet.add(target.key)
            matchedTags.push(target.canonical)
          }
        }
      }
      if (matchedCuisineTagCount === 0) {
        continue
      }
    }

    // Soft Step 3 (Vibe) & Step 4 (Special Requirements) tag match ratio
    let matchedCriteriaCount = 0
    let matchedSoftTagCount = 0

    for (const criterion of softTargets) {
      let criterionMatched = false
      for (const target of criterion.targets) {
        if (keywordMap.has(target.key)) {
          criterionMatched = true
          matchedSoftTagCount += 1
          if (!matchedTagSet.has(target.key)) {
            matchedTagSet.add(target.key)
            matchedTags.push(target.canonical)
          }
        }
      }
      if (criterionMatched) {
        matchedCriteriaCount += 1
      }
    }

    const tagMatchRatio = softCriteriaTotal > 0
      ? matchedCriteriaCount / softCriteriaTotal
      : 0

    // Semantic similarity lookup from client-side merge
    let rawSimilarity = null
    let effectiveSimilarity = 0
    if (hasSemanticScores) {
      const scored = similarityMap.get(restaurant.id)
      if (typeof scored === 'number' && Number.isFinite(scored)) {
        rawSimilarity = Math.max(0, Math.min(1, scored))
        effectiveSimilarity = rawSimilarity
      } else {
        // Existing search_restaurants RPC only scores OPEN restaurants.
        // Give CLOSED_TEMPORARILY rows a neutral median baseline so seasonal gems
        // aren't unfairly penalized; OPEN rows outside top-N fall just below minSim.
        const bStatus = String(restaurant.business_status || 'OPEN').trim().toUpperCase()
        effectiveSimilarity = bStatus === 'CLOSED_TEMPORARILY' ? medianSim : minSim * 0.9
      }
    }

    let combinedScore
    if (hasSemanticScores && softCriteriaTotal > 0) {
      combinedScore = (tagWeight * tagMatchRatio) + (semanticWeight * effectiveSimilarity)
    } else if (hasSemanticScores) {
      combinedScore = effectiveSimilarity
    } else {
      combinedScore = tagMatchRatio
    }

    const visibleReviews = Array.isArray(restaurant.reviews)
      ? restaurant.reviews.filter(rev => {
          if (!rev || !rev.status) return true
          const rStatus = String(rev.status).trim().toUpperCase()
          return rStatus !== 'DISCARDED' && rStatus !== 'STAGING'
        })
      : restaurant.reviews

    matched.push({
      ...restaurant,
      ...(visibleReviews !== undefined ? { reviews: visibleReviews } : {}),
      matchedTags,
      matchedCriteriaCount,
      matchedSoftTagCount,
      matchedCuisineTagCount,
      tagMatchRatio,
      similarity: rawSimilarity,
      combinedScore
    })
  }

  // Deterministic tie-break key so order stays stable across "Load More"
  const criteriaKey = JSON.stringify({
    c: wizardState.cuisine || '',
    ft: wizardState.foodTruck || '',
    s: wizardState.seasonal || '',
    v: wizardState.vibe || '',
    f: Array.isArray(wizardState.features) ? [...wizardState.features].sort() : []
  })

  matched.sort((a, b) => {
    if (Math.abs(b.combinedScore - a.combinedScore) > 1e-6) {
      return b.combinedScore - a.combinedScore
    }
    if (b.matchedCriteriaCount !== a.matchedCriteriaCount) {
      return b.matchedCriteriaCount - a.matchedCriteriaCount
    }
    if (b.matchedSoftTagCount !== a.matchedSoftTagCount) {
      return b.matchedSoftTagCount - a.matchedSoftTagCount
    }
    if (b.matchedCuisineTagCount !== a.matchedCuisineTagCount) {
      return b.matchedCuisineTagCount - a.matchedCuisineTagCount
    }
    const hashA = getStableHash(`${a.id || ''}:${criteriaKey}`)
    const hashB = getStableHash(`${b.id || ''}:${criteriaKey}`)
    return hashB - hashA
  })

  return {
    results: matched,
    criteria
  }
}
