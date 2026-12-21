import { supabase } from '../config/supabase.js'
import { generateEmbedding } from './embeddingService.js'
import {
  resolveWizardCriteria,
  isVisibleInSearch,
  filterAndRankRestaurantsByWizardTags
} from '../config/wizardTagMapping.js'

export { isVisibleInSearch, filterAndRankRestaurantsByWizardTags }

const RESTAURANT_SEARCH_COLUMNS = [
  'id',
  'name',
  'location',
  'address',
  'additional_addresses',
  'description',
  'keywords',
  'best_of_2026',
  'best_of_2025',
  'best_of_2024',
  'best_of_2023',
  'best_of_2022',
  'best_of_2021',
  'status',
  'is_reviewed',
  'google_maps_place_id',
  'business_status'
].join(', ')

const REVIEW_DISPLAY_COLUMNS = [
  'id',
  'restaurant_id',
  'title',
  'short_review',
  'link',
  'post_date_gmt',
  'status',
  'is_reviewed'
].join(', ')

function filterVisibleReviews(reviews) {
  if (!Array.isArray(reviews)) return []
  return reviews.filter(rev => {
    if (!rev || !rev.status) return true
    const rStatus = String(rev.status).trim().toUpperCase()
    return rStatus !== 'DISCARDED' && rStatus !== 'STAGING'
  })
}

function sanitizeRestaurant(item) {
  if (Array.isArray(item.reviews)) {
    return {
      ...item,
      reviews: filterVisibleReviews(item.reviews)
    }
  }
  return item
}

/**
 * Fetch visible reviews for a batch of restaurant IDs.
 * @param {string[]} restaurantIds
 * @returns {Promise<Map<string, Array>>}
 */
export async function fetchReviewsForRestaurantIds(restaurantIds) {
  const reviewMap = new Map()
  const uniqueIds = [...new Set((restaurantIds || []).filter(Boolean))]
  if (uniqueIds.length === 0) {
    return reviewMap
  }

  const { data, error } = await supabase
    .from('restaurant_reviews_1')
    .select(REVIEW_DISPLAY_COLUMNS)
    .in('restaurant_id', uniqueIds)
    .order('post_date_gmt', { ascending: false })

  if (error) {
    console.error('Error fetching restaurant reviews:', error)
    return reviewMap
  }

  for (const rev of filterVisibleReviews(data || [])) {
    if (!reviewMap.has(rev.restaurant_id)) {
      reviewMap.set(rev.restaurant_id, [])
    }
    reviewMap.get(rev.restaurant_id).push(rev)
  }

  return reviewMap
}

/**
 * Attach reviews to a slice of restaurant objects in-place / returning copies.
 */
export async function hydrateRestaurantReviews(restaurants) {
  const needsReviews = (restaurants || []).filter(r => !Array.isArray(r.reviews))
  if (needsReviews.length === 0) {
    return restaurants
  }

  const reviewMap = await fetchReviewsForRestaurantIds(needsReviews.map(r => r.id))
  return restaurants.map(r => {
    if (Array.isArray(r.reviews)) return r
    return {
      ...r,
      reviews: reviewMap.get(r.id) || []
    }
  })
}

async function fetchCandidateRestaurants(criteria) {
  const pageSize = 1000
  let from = 0
  const allRows = []

  while (true) {
    let query = supabase
      .from('restaurants_1')
      .select(RESTAURANT_SEARCH_COLUMNS)
      .in('status', ['ACTIVE', 'APPROVED'])
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1)

    if (criteria.allowTemporarilyClosed) {
      query = query.or('business_status.is.null,business_status.eq.OPEN,business_status.eq.CLOSED_TEMPORARILY')
    } else {
      query = query.or('business_status.is.null,business_status.eq.OPEN')
    }

    const { data, error } = await query
    if (error) {
      console.error('Database tag search error:', error)
      throw new Error(`Database search failed: ${error.message}`)
    }

    const batch = data || []
    allRows.push(...batch)
    if (batch.length < pageSize) {
      break
    }
    from += pageSize
  }

  return allRows
}

/**
 * Best-effort semantic similarity fetch using existing generate-embedding + search_restaurants RPC.
 * Returns a Map<restaurantId, similarity> for client-side blending; returns an empty Map on failure
 * so wizard search gracefully degrades to pure tag ranking.
 */
async function fetchSemanticSimilarityMap(semanticQuery, semanticLimit = 150) {
  const similarityMap = new Map()
  if (!semanticQuery || typeof semanticQuery !== 'string' || !semanticQuery.trim()) {
    return similarityMap
  }

  try {
    const embedding = await generateEmbedding(semanticQuery)
    const { data, error } = await supabase.rpc('search_restaurants', {
      query_embedding: embedding,
      match_threshold: 0.0,
      match_count: semanticLimit
    })

    if (error) {
      console.warn('Semantic search RPC failed; falling back to pure tag ranking:', error)
      return similarityMap
    }

    for (const row of data || []) {
      if (row?.id != null && typeof row.similarity === 'number' && Number.isFinite(row.similarity)) {
        similarityMap.set(row.id, row.similarity)
      }
    }
  } catch (err) {
    console.warn('Semantic embedding unavailable; falling back to pure tag ranking:', err)
  }

  return similarityMap
}

/**
 * Query restaurants_1 with hard tag filters and blend tag match scores with vector similarity
 * via parallel client-side merge (no database migration required).
 * @param {object} wizardState - { cuisine, foodTruck, seasonal, vibe, features }
 * @param {number} matchCount - Initial page size to hydrate with reviews
 * @returns {Promise<{ results: Array, allRanked: Array, totalCount: number, criteria: object }>}
 */
export async function searchRestaurantsByWizardTags(wizardState = {}, matchCount = 5) {
  const criteria = resolveWizardCriteria(wizardState)

  try {
    const [allRows, similarityMap] = await Promise.all([
      fetchCandidateRestaurants(criteria),
      fetchSemanticSimilarityMap(criteria.semanticQuery)
    ])

    const { results: allRanked } = filterAndRankRestaurantsByWizardTags(allRows, wizardState, {
      similarityMap
    })
    const limit = Math.max(1, Number(matchCount) || 5)
    const initialSlice = await hydrateRestaurantReviews(allRanked.slice(0, limit))

    // Keep allRanked in sync with hydrated entries for fast "Load more"
    const mergedAllRanked = [
      ...initialSlice,
      ...allRanked.slice(limit)
    ]

    return {
      results: initialSlice,
      allRanked: mergedAllRanked,
      totalCount: mergedAllRanked.length,
      criteria
    }
  } catch (error) {
    if (error instanceof Error) {
      throw error
    }
    throw new Error(`Restaurant tag search failed: ${String(error)}`)
  }
}

/**
 * Search restaurant reviews using vector similarity
 * @param {number[]} embedding - Query embedding vector (768 dimensions)
 * @param {number} matchThreshold - Similarity threshold (0-1)
 * @param {number} matchCount - Maximum number of results to return, default 10
 * @returns {Promise<Array>} - Matching restaurant reviews sorted by relevance
 * @throws {Error} - If database search fails
 */
export async function searchRestaurants(
  embedding,
  matchThreshold = 0.75,
  matchCount = 10
) {
  // Validate embedding
  if (!embedding || !Array.isArray(embedding) || embedding.length !== 768) {
    throw new Error('Invalid embedding: must be an array of 768 numbers')
  }

  // Validate parameters
  if (matchThreshold < 0 || matchThreshold > 1) {
    throw new Error('Match threshold must be between 0 and 1')
  }

  if (matchCount < 1 || matchCount > 100) {
    throw new Error('Match count must be between 1 and 100')
  }

  try {
    // Call Supabase RPC function for vector similarity search
    const { data, error } = await supabase.rpc('search_restaurants', {
      query_embedding: embedding,
      match_threshold: matchThreshold,
      match_count: matchCount
    })

    if (error) {
      console.error('Database search error:', error)
      throw new Error(`Database search failed: ${error.message}`)
    }

    const results = (data || [])
      .filter(item => isVisibleInSearch(item))
      .map(sanitizeRestaurant)
    return results
  } catch (error) {
    // Re-throw with context if not already an Error object
    if (error instanceof Error) {
      throw error
    }
    throw new Error(`Restaurant search failed: ${String(error)}`)
  }
}

/**
 * Hybrid search combining text matching and vector similarity
 * @param {string} searchQuery - Text search query
 * @param {number[]} embedding - Query embedding vector (768 dimensions)
 * @param {number} matchCount - Maximum number of results to return, default 10
 * @returns {Promise<Array>} - Matching restaurant reviews sorted by relevance
 * @throws {Error} - If database search fails
 */
export async function hybridSearchRestaurants(
  searchQuery,
  embedding,
  matchThreshold = 0.75,
  matchCount = 10
) {
  // Validate inputs
  if (!searchQuery || typeof searchQuery !== 'string') {
    throw new Error('Search query must be a non-empty string')
  }

  if (!embedding || !Array.isArray(embedding) || embedding.length !== 768) {
    throw new Error('Invalid embedding: must be an array of 768 numbers')
  }

  if (matchCount < 1 || matchCount > 100) {
    throw new Error('Match count must be between 1 and 100')
  }

  try {
    // Call Supabase RPC function for hybrid search
    const { data, error } = await supabase.rpc('hybrid_search_restaurants', {
      search_query: searchQuery,
      query_embedding: embedding,
      match_threshold: matchThreshold,
      match_count: matchCount
    })

    if (error) {
      console.error('Hybrid search error:', error)
      throw new Error(`Hybrid search failed: ${error.message}`)
    }

    const results = (data || [])
      .filter(item => isVisibleInSearch(item))
      .map(sanitizeRestaurant)
    return results
  } catch (error) {
    // Re-throw with context if not already an Error object
    if (error instanceof Error) {
      throw error
    }
    throw new Error(`Hybrid restaurant search failed: ${String(error)}`)
  }
}
