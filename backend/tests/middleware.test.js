const { requirePermission } = require('../src/middleware/auth');
const validate = require('../src/middleware/validate');
const { getPagination, getPagingData } = require('../src/utils/pagination');
const { createProduct } = require('../src/modules/products/product.validation');
const ApiError = require('../src/utils/ApiError');

describe('Middleware & Utilities Unit Tests', () => {
  describe('requirePermission (RBAC)', () => {
    test('allows Super Admin with ["*"] permissions', () => {
      const req = { user: { role: 'admin', permissions: ['*'] } };
      const next = jest.fn();
      requirePermission('settings.manage')(req, {}, next);
      expect(next).toHaveBeenCalledWith();
    });

    test('allows legacy admin with null permissions (backward compatibility)', () => {
      const req = { user: { role: 'admin', permissions: null } };
      const next = jest.fn();
      requirePermission('stores.manage')(req, {}, next);
      expect(next).toHaveBeenCalledWith();
    });

    test('allows admin with matching specific permission', () => {
      const req = { user: { role: 'admin', permissions: ['stores.view', 'stores.manage'] } };
      const next = jest.fn();
      requirePermission('stores.manage')(req, {}, next);
      expect(next).toHaveBeenCalledWith();
    });

    test('blocks admin missing required permission with 403 ApiError', () => {
      const req = { user: { role: 'admin', permissions: ['stores.view'] } };
      const next = jest.fn();
      requirePermission('admins.manage')(req, {}, next);
      expect(next).toHaveBeenCalledTimes(1);
      const err = next.mock.calls[0][0];
      expect(err).toBeInstanceOf(ApiError);
      expect(err.statusCode).toBe(403);
    });

    test('blocks non-admin user with 403 ApiError', () => {
      const req = { user: { role: 'customer', permissions: ['*'] } };
      const next = jest.fn();
      requirePermission('dashboard.view')(req, {}, next);
      const err = next.mock.calls[0][0];
      expect(err).toBeInstanceOf(ApiError);
      expect(err.statusCode).toBe(403);
    });
  });

  describe('validate (Joi Middleware)', () => {
    test('passes valid product payload', () => {
      const req = { body: { name: 'هاتف ذكي', price: 250, stock: 10 }, params: {}, query: {} };
      const next = jest.fn();
      validate(createProduct)(req, {}, next);
      expect(next).toHaveBeenCalledWith();
    });

    test('rejects negative price with 400 ApiError', () => {
      const req = { body: { name: 'هاتف', price: -50 }, params: {}, query: {} };
      const next = jest.fn();
      validate(createProduct)(req, {}, next);
      const err = next.mock.calls[0][0];
      expect(err).toBeInstanceOf(ApiError);
      expect(err.statusCode).toBe(400);
    });
  });

  describe('Pagination Utility', () => {
    test('calculates limit and offset accurately', () => {
      expect(getPagination(1, 10)).toEqual({ limit: 10, offset: 0 });
      expect(getPagination(3, 15)).toEqual({ limit: 15, offset: 30 });
    });

    test('formats paging data structure cleanly', () => {
      const result = getPagingData({ count: 25, rows: [{ id: 1 }, { id: 2 }] }, 2, 10);
      expect(result.totalItems).toBe(25);
      expect(result.totalPages).toBe(3);
      expect(result.currentPage).toBe(2);
      expect(result.items).toHaveLength(2);
    });
  });
});
