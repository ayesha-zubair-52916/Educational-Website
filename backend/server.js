// Minimal backend: one health check and one login route. No database.
const express = require('express');
const client = require('prom-client');

const app = express();
app.use(express.json());

// ---- Prometheus metrics ----
client.collectDefaultMetrics();

const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status']
});

const httpDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route'],
  buckets: [0.005, 0.01, 0.05, 0.1, 0.5, 1]
});

const loginAttempts = new client.Counter({
  name: 'login_attempts_total',
  help: 'Login attempts',
  labelNames: ['result']
});

app.use((req, res, next) => {
  const end = httpDuration.startTimer();
  res.on('finish', () => {
    const route = req.route ? req.route.path : 'unmatched';
    httpRequests.inc({ method: req.method, route, status: res.statusCode });
    end({ method: req.method, route });
  });
  next();
});

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});
// ---- end metrics ----

const DEMO_USER = { username: 'admin', password: 'admin123' };

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  if (username === DEMO_USER.username && password === DEMO_USER.password) {
    loginAttempts.inc({ result: 'success' });
    return res.json({ message: `Welcome, ${username}!` });
  }
  loginAttempts.inc({ result: 'failure' });
  res.status(401).json({ error: 'Invalid username or password' });
});

app.listen(3000, () => console.log('Backend running on port 3000'));