const request = require('supertest');

// Mock BlockedIp, AuditLog service, and Redis so integration tests run cleanly without live DB/Redis
jest.mock('../src/modules/auditLogs/blockedIp.model', () => ({
  findAll: jest.fn().mockResolvedValue([])
}));

jest.mock('../src/modules/auditLogs/auditLog.service', () => ({
  logAction: jest.fn().mockResolvedValue(null)
}));

jest.mock('../src/config/redis', () => ({
  isOpen: false,
  get: jest.fn(),
  setEx: jest.fn()
}));

const app = require('../src/app');

describe('Core API Security & Route Integration Tests', () => {
  test('GET / returns welcome message (200 OK)', async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toContain('Sellink');
  });

  test('GET /api/v1/seed-all returns 403 Forbidden in production mode', async () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const res = await request(app).get('/api/v1/seed-all');
    process.env.NODE_ENV = prevEnv;
    expect(res.statusCode).toBe(403);
  });

  test('GET /api/v1/seed-dummy-stores returns 403 Forbidden in production mode', async () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const res = await request(app).get('/api/v1/seed-dummy-stores');
    process.env.NODE_ENV = prevEnv;
    expect(res.statusCode).toBe(403);
  });

  test('POST /api/v1/auth/login rejects empty payload with 400 validation error', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({});
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/v1/admin/logs rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/v1/admin/logs');
    expect(res.statusCode).toBe(401);
  });

  test('GET /api/v1/unknown-route returns clean 404 JSON error without reflecting raw URL', async () => {
    const res = await request(app).get('/api/v1/unknown-route-123');
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('المسار المطلوب غير موجود');
  });

  test('POST /api/v1/auth/login with malformed JSON returns clean 400 error instead of 500', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"phone": "777",');
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('JSON');
  });
});

describe('URL Tampering & Suspicious Input Shield Tests', () => {
  test('Blocks path traversal attempts in URL with 400', async () => {
    const res = await request(app).get('/api/v1/products/..%2f..%2fetc/passwd');
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('Blocks SQL injection payloads in query parameters with 400', async () => {
    const res = await request(app).get('/api/v1/products').query({ search: "' OR '1'='1" });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('Blocks UNION SELECT SQL injection in request body with 400', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ phone: '777111222 UNION SELECT password FROM users', password: 'abc' });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('Blocks XSS script tags in request body with 400', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: '<script>alert(1)</script>', phone: '777111222', password: 'password123' });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('Blocks Prototype Pollution (__proto__) in JSON payload with 400', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"phone":"777111222","__proto__":{"role":"admin"}}');
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('Blocks suspicious external open redirect parameter with 400', async () => {
    const res = await request(app).get('/api/v1/products').query({ redirect: 'https://evil-phishing.com/steal' });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('Blocks HTTP Parameter Pollution on scalar query keys with 400', async () => {
    const res = await request(app).get('/api/v1/stores?status=active&status=blocked');
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('Blocks unapproved Host header when ALLOWED_HOSTS is configured', async () => {
    const prevHosts = process.env.ALLOWED_HOSTS;
    process.env.ALLOWED_HOSTS = 'api.sellink.local';
    const res = await request(app).get('/').set('Host', 'attacker-spoof.com');
    if (prevHosts === undefined) {
      delete process.env.ALLOWED_HOSTS;
    } else {
      process.env.ALLOWED_HOSTS = prevHosts;
    }
    expect(res.statusCode).toBe(403);
  });

  test('Allows legitimate Arabic strings and safe Base64 JPEG images without false positives', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        phone: '',
        password: 'MyArabicPassword123',
        note: 'أريد طلب منتج من متجر الإلكترونيات',
        avatar: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD'
      });
    // Should pass securityShield and reach controller/validation (returning 400 for empty phone, NOT blocked by securityShield)
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toContain('رقم الهاتف');
  });

  test('Blocks privilege escalation via public /auth/register with role=admin (400)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Attacker',
        phone: '777999000',
        password: 'password123',
        role: 'admin'
      });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('Blocks unauthenticated access to /api/v1/whatsapp/simulate (401)', async () => {
    const res = await request(app)
      .post('/api/v1/whatsapp/simulate')
      .send({ phone: '777111222', message: 'test' });
    expect(res.statusCode).toBe(401);
  });
});
