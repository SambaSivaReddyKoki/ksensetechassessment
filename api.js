const axios = require('axios');
const config = require('./config');

const MAX_RETRIES = 10;
const INITIAL_DELAY = 2000;

const apiClient = axios.create({
  baseURL: config.BASE_URL,
  headers: {
    'x-api-key': config.API_KEY,
    'Content-Type': 'application/json'
  }
});

/**
 * Sleep for a given amount of milliseconds
 * @param {number} ms 
 */
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Execute a request with retry and rate-limiting logic
 * @param {Function} requestFn - A function that returns an axios request promise
 */
async function withRetry(requestFn, retryCount = 0) {
  try {
    return await requestFn();
  } catch (error) {
    const status = error.response ? error.response.status : null;
    const shouldRetry = status === 429 || status === 500 || status === 503;

    if (shouldRetry && retryCount < MAX_RETRIES) {
      let delay = INITIAL_DELAY * Math.pow(2, retryCount);
      
      // If 429, respect Retry-After if present
      if (status === 429 && error.response.headers['retry-after']) {
        const retryAfter = parseInt(error.response.headers['retry-after'], 10);
        delay = isNaN(retryAfter) ? delay : retryAfter * 1000;
        console.log(`Rate limited (429). Retrying in ${delay}ms...`);
      } else {
        console.log(`Server error (${status}). Retrying in ${delay}ms (Attempt ${retryCount + 1})...`);
      }

      await sleep(delay);
      return withRetry(requestFn, retryCount + 1);
    }
    
    throw error;
  }
}

/**
 * Fetches all patients across all pages
 */
async function fetchAllPatients() {
  let allPatients = [];
  let currentPage = 1;
  let hasNext = true;

  console.log('Starting patient data retrieval...');

  while (hasNext) {
    console.log(`Fetching page ${currentPage}...`);
    const response = await withRetry(() => 
      apiClient.get(config.ENDPOINTS.PATIENTS, {
        params: { page: currentPage, limit: 10 }
      })
    );

    const responseData = response.data;
    let data = responseData.data || responseData.patients;
    let pagination = responseData.pagination;

    // Handle alternative pagination structure
    if (!pagination && responseData.current_page !== undefined) {
      pagination = {
        hasNext: (responseData.current_page * responseData.per_page) < responseData.total_records,
        page: responseData.current_page
      };
    }

    if (!data || !pagination) {
      console.error(`Unexpected response structure on page ${currentPage}:`, JSON.stringify(responseData, null, 2));
      throw new Error(`Data or Pagination metadata missing on page ${currentPage}`);
    }

    allPatients = allPatients.concat(data);
    
    hasNext = pagination.hasNext;
    currentPage++;
  }

  console.log(`Successfully fetched ${allPatients.length} patients.`);
  return allPatients;
}

/**
 * Submits the assessment results
 * @param {Object} results 
 */
async function submitAssessment(results) {
  console.log('Submitting assessment results...');
  return await withRetry(() => 
    apiClient.post(config.ENDPOINTS.SUBMIT, results)
  );
}

module.exports = {
  fetchAllPatients,
  submitAssessment
};
