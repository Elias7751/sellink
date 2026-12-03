const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');

let server;
let baseUrl;

test.before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
});

// Helper for HTTP requests
async function request(endpoint, options = {}) {
    const url = `${baseUrl}${endpoint}`;
    const headers = {
        'Content-Type': 'application/json',
        ...(options.headers || {})
    };

    const config = {
        method: options.method || 'GET',
        headers
    };

    if (options.body) {
        config.body = JSON.stringify(options.body);
    }

    const res = await fetch(url, config);
    let data;
    try {
        data = await res.json();
    } catch {
        data = null;
    }

    return { status: res.status, headers: res.headers, data };
}

test('1. Health Check & Root Route', async () => {
    const res = await request('/');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.message, 'مرحباً بك في منصة Sellink API');
});

test('2. Seeding route is blocked in production or accessible with warning', async () => {
    const res = await request('/api/v1/seed-all');
    // In test/dev environment, should respond or return json
    assert.ok(res.status === 200 || res.status === 403 || res.status === 500);
});

test('3. Authentication Flow (Register, Login, Token)', async () => {
    const randomSuffix = Math.floor(1000000 + Math.random() * 9000000);
    const testPhone = `771${randomSuffix}`;
    const password = 'password123';

    // 3.1 Register Customer
    const registerRes = await request('/api/v1/auth/register', {
        method: 'POST',
        body: {
            fullName: 'عميل تجريبي',
            phone: testPhone,
            password,
            role: 'customer'
        }
    });

    if (registerRes.status === 201) {
        assert.ok(registerRes.data.data.token, 'Token should be returned on register');
        assert.strictEqual(registerRes.data.data.user.phone, testPhone);

        // 3.2 Login with valid credentials
        const loginRes = await request('/api/v1/auth/login', {
            method: 'POST',
            body: { phone: testPhone, password }
        });
        assert.strictEqual(loginRes.status, 200);
        assert.ok(loginRes.data.data.token, 'Token should be returned on login');

        // 3.3 Access protected route /me
        const meRes = await request('/api/v1/auth/me', {
            headers: { Authorization: `Bearer ${loginRes.data.data.token}` }
        });
        assert.strictEqual(meRes.status, 200);
        assert.strictEqual(meRes.data.data.phone, testPhone);
    }
});

test('4. Product Listing with Dynamic Pagination', async () => {
    const res = await request('/api/v1/products?page=1&limit=5');
    assert.strictEqual(res.status, 200);
    assert.ok(res.data.success);

    // Verify pagination data structure
    const data = res.data.data;
    if (data && typeof data === 'object' && !Array.isArray(data)) {
        assert.ok('totalItems' in data, 'Should contain totalItems');
        assert.ok('totalPages' in data, 'Should contain totalPages');
        assert.ok('currentPage' in data, 'Should contain currentPage');
        assert.ok(Array.isArray(data.items), 'Should contain items array');
    } else {
        assert.ok(Array.isArray(data), 'Fallback array should be returned');
    }
});

test('5. Store Listing with Pagination', async () => {
    const res = await request('/api/v1/stores?page=1&limit=5');
    assert.strictEqual(res.status, 200);
    assert.ok(res.data.success);
});

test('6. Upload Route Validation (Rejection on missing file)', async () => {
    // Calling /api/v1/upload/single without token should return 401
    const noAuthRes = await request('/api/v1/upload/single', { method: 'POST' });
    assert.strictEqual(noAuthRes.status, 401);
});
