try {
  require('dotenv').config();
} catch {
  // dotenv optional in environments where env vars are injected externally
}

const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./docs/swagger');

// Middlewares
const logger = require('./middlewares/logger');
const notFoundGuardian = require('./middlewares/notFoundGuardian');
const serverErrorGuardian = require('./middlewares/serverErrorGuardian');
const { authenticate } = require('./middlewares/auth');

// Routers
const basicRoutes = require('./routes/basic');
const apiRoutes = require('./routes/api');
const webRoutes = require('./routes/web');
const announcementRoutes = require('./routes/announcements');
const jobRoutes = require('./routes/jobs');
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const profileRoutes = require('./routes/profile');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 1) Logger Middleware (logs every request: time, method, route, status, duration)
app.use(logger);

// 2) Body & Cookie parsing middlewares
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 3) Global Authentication Middleware: decodes JWT, populates req.user & res.locals.currentUser
app.use(authenticate);

// 4) Swagger Documentation
app.use('/api/swagger', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.get('/docs', (req, res) => res.redirect('/api/swagger'));

// 5) Application Routes
app.use('/api', apiRoutes);
app.use('/admin', adminRoutes);
app.use('/profile', profileRoutes);
app.use('/users', webRoutes);
app.use('/announcements', announcementRoutes);
app.use('/jobs', jobRoutes);
app.use('/', authRoutes);
app.use('/', basicRoutes);

// 6) 404 Guardian Middleware (handles all unmapped routes with reasons / redirect)
app.use(notFoundGuardian);

// 7) 5xx Guardian Middleware (catches server errors, logs to logs/error.logs, returns 500)
app.use(serverErrorGuardian);

module.exports = app;
