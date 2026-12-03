/**
 * Helper to calculate limit and offset for pagination queries.
 * @param {number|string} page - Current page number (default: 1)
 * @param {number|string} limit - Number of items per page (default: 10)
 * @returns {{ limit: number, offset: number }}
 */
const getPagination = (page, limit) => {
    const parsedLimit = limit && !isNaN(limit) && parseInt(limit, 10) > 0 ? parseInt(limit, 10) : 10;
    const parsedPage = page && !isNaN(page) && parseInt(page, 10) > 0 ? parseInt(page, 10) : 1;
    const offset = (parsedPage - 1) * parsedLimit;

    return { limit: parsedLimit, offset };
};

/**
 * Helper to format paginated results for API responses.
 * @param {object|Array} data - Query result object with { count, rows } or an array
 * @param {number|string} page - Current page number
 * @param {number|string} limit - Number of items per page
 * @returns {{ totalItems: number, totalPages: number, currentPage: number, items: Array, rows: Array }}
 */
const getPagingData = (data, page, limit) => {
    const totalItems = data && typeof data.count === 'number' ? data.count : (Array.isArray(data) ? data.length : 0);
    const items = data && data.rows ? data.rows : (Array.isArray(data) ? data : []);
    const parsedLimit = limit && !isNaN(limit) && parseInt(limit, 10) > 0 ? parseInt(limit, 10) : 10;
    const currentPage = page && !isNaN(page) && parseInt(page, 10) > 0 ? parseInt(page, 10) : 1;
    const totalPages = Math.ceil(totalItems / parsedLimit) || 1;

    return {
        totalItems,
        totalPages,
        currentPage,
        items,
        rows: items
    };
};

module.exports = {
    getPagination,
    getPagingData
};
