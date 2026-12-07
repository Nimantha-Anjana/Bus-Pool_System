// Helpers shared by the mock (demo) data modules. Same behaviour as the real API's errors and paging.

export const wait = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

export const paginate = (items, { page = 1, limit = 10 } = {}) => {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(Math.max(1, page), totalPages);
  return { items: items.slice((safePage - 1) * limit, safePage * limit), pagination: { page: safePage, limit, total, totalPages } };
};

// Throws an Error shaped like an API error
export const fail = (message, status = 409) => {
  const error = new Error(message);
  error.response = { status, data: { success: false, message } };
  error.userMessage = message;
  throw error;
};
