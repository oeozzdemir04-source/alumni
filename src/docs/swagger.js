const userProps = {
  name: { type: 'string', example: 'Ayşe Yılmaz' },
  email: { type: 'string', example: 'ayse@example.com' },
  graduation_year: { type: 'integer', example: 2022 },
  department: { type: 'string', example: 'Management Information Systems' },
  role: { type: 'string', enum: ['user', 'admin'], example: 'user' },
};

const announcementProps = {
  title: { type: 'string', example: 'Alumni Reunion 2026' },
  content: { type: 'string', example: 'Annual alumni meetup at the Main Campus.' },
  author: { type: 'string', example: 'Department Secretariat' },
  category: { type: 'string', example: 'Event' },
};

const jobPostingProps = {
  title: { type: 'string', maxLength: 120, example: 'Junior Software Engineer' },
  company: { type: 'string', example: 'Istanbul Tech Hub' },
  city: { type: 'string', example: 'Istanbul', nullable: true },
  description: { type: 'string', example: 'Backend development with Express and PostgreSQL.', nullable: true },
  user_id: { type: 'integer', example: 1, nullable: true },
};

const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'integer' } };
const userIdParam = { name: 'userId', in: 'path', required: true, schema: { type: 'integer' } };

const json = (schema) => ({ 'application/json': { schema } });
const form = (ref) => ({ 'application/x-www-form-urlencoded': { schema: { $ref: ref } } });
const ok = (description, schema) => ({ description, ...(schema && { content: json(schema) }) });
const html = (description) => ({ description, content: { 'text/html': { schema: { type: 'string' } } } });
const redirect = { description: 'Redirect (303)' };
const badRequest = { description: '400 Bad Request / Validation Error', content: json({ $ref: '#/components/schemas/ErrorResponse' }) };
const unauthorized = { description: '401 Unauthorized - Authentication token required', content: json({ $ref: '#/components/schemas/ErrorResponse' }) };
const forbidden = { description: '403 Forbidden - Admin role required', content: json({ $ref: '#/components/schemas/ErrorResponse' }) };
const notFound = { description: '404 Guardian - Resource Not Found', content: json({ $ref: '#/components/schemas/ErrorResponse' }) };

const user = { $ref: '#/components/schemas/User' };
const announcement = { $ref: '#/components/schemas/Announcement' };
const job = { $ref: '#/components/schemas/JobPosting' };

const createBody = { required: true, content: json({ $ref: '#/components/schemas/UserCreate' }) };
const updateBody = { required: true, content: json({ $ref: '#/components/schemas/UserUpdate' }) };
const formBody = { required: true, content: form('#/components/schemas/UserCreate') };

const createAnnouncementBody = { required: true, content: json({ $ref: '#/components/schemas/AnnouncementCreate' }) };
const updateAnnouncementBody = { required: true, content: json({ $ref: '#/components/schemas/AnnouncementUpdate' }) };

const createJobBody = { required: true, content: json({ $ref: '#/components/schemas/JobPostingCreate' }) };
const updateJobBody = { required: true, content: json({ $ref: '#/components/schemas/JobPostingUpdate' }) };

module.exports = {
  openapi: '3.0.0',
  info: {
    title: 'Istanbul University MIS Alumni Tracking API',
    version: '0.8.0',
    description: 'Layered Express API (Controller -> Service -> Provider) with JWT Auth, RBAC Admin Panel, Mailtrap.io Mailing, and Open-Meteo Weather integration.',
  },
  servers: [{ url: 'http://localhost:3000' }],
  paths: {
    // Auth API
    '/api/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new alumni account & dispatch Welcome Email via Mailtrap',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['name', 'email', 'password', 'graduation_year', 'department'],
            properties: {
              name: { type: 'string', example: 'Ayşe Yılmaz' },
              email: { type: 'string', example: 'ayse@example.com' },
              password: { type: 'string', example: 'password123' },
              graduation_year: { type: 'integer', example: 2022 },
              department: { type: 'string', example: 'Management Information Systems' },
            },
          }),
        },
        responses: { 201: ok('Registration successful & welcome email sent', { type: 'object', properties: { token: { type: 'string' }, user } }), 400: badRequest },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Login and receive JWT authentication token',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['email', 'password'],
            properties: {
              email: { type: 'string', example: 'oe.ozzdemir@gmail.com' },
              password: { type: 'string', example: 'admin123' },
            },
          }),
        },
        responses: { 200: ok('Login successful', { type: 'object', properties: { token: { type: 'string' }, user } }), 401: unauthorized },
      },
    },
    '/api/auth/forgot-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Generate reset token and dispatch Password Reset email via Mailtrap',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['email'],
            properties: {
              email: { type: 'string', example: 'ayse@example.com' },
            },
          }),
        },
        responses: { 200: ok('Password reset email dispatched'), 400: badRequest, 404: notFound },
      },
    },
    '/api/auth/reset-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Reset user password using valid token from email',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['token', 'password'],
            properties: {
              token: { type: 'string', example: 'a1b2c3d4e5f6...' },
              password: { type: 'string', example: 'newSecurePass123' },
            },
          }),
        },
        responses: { 200: ok('Password updated', { type: 'object', properties: { message: { type: 'string' }, user } }), 400: badRequest },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get profile of current authenticated user',
        security: [{ BearerAuth: [] }],
        responses: { 200: ok('Current user profile', { type: 'object', properties: { user } }), 401: unauthorized },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Log out current session',
        responses: { 200: ok('Logged out successfully') },
      },
    },

    // Admin API
    '/api/admin/users': {
      get: {
        tags: ['Administration'],
        summary: 'List all users with roles (Admin only)',
        security: [{ BearerAuth: [] }],
        responses: { 200: ok('All users', { type: 'object', properties: { total: { type: 'integer' }, users: { type: 'array', items: user } } }), 401: unauthorized, 403: forbidden },
      },
    },
    '/api/admin/users/{id}/role': {
      patch: {
        tags: ['Administration'],
        summary: 'Update a user role (Admin only)',
        security: [{ BearerAuth: [] }],
        parameters: [idParam],
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['role'],
            properties: { role: { type: 'string', enum: ['admin', 'user'], example: 'admin' } },
          }),
        },
        responses: { 200: ok('Role updated', { type: 'object', properties: { message: { type: 'string' }, user } }), 401: unauthorized, 403: forbidden, 404: notFound },
      },
    },
    '/api/admin/users/{id}': {
      delete: {
        tags: ['Administration'],
        summary: 'Delete a user account (Admin only)',
        security: [{ BearerAuth: [] }],
        parameters: [idParam],
        responses: { 200: ok('User deleted'), 401: unauthorized, 403: forbidden, 404: notFound },
      },
    },
    '/api/admin/mail-test': {
      post: {
        tags: ['Administration', 'External Services'],
        summary: 'Send a Mailtrap test email via MailService -> MailtrapProvider (Admin only)',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['to'],
            properties: {
              to: { type: 'string', example: 'oe.ozzdemir@gmail.com' },
              subject: { type: 'string', example: 'Mailtrap Test from Swagger' },
              message: { type: 'string', example: 'Testing Mailtrap integration through Admin API.' },
            },
          }),
        },
        responses: { 200: ok('Test email dispatched'), 400: badRequest, 401: unauthorized, 403: forbidden },
      },
    },

    // External Services API (Week 08)
    '/api/services/status': {
      get: {
        tags: ['External Services'],
        summary: 'Inspect configured external services (MailService & WeatherService)',
        responses: { 200: ok('External services status') },
      },
    },
    '/api/services/weather': {
      get: {
        tags: ['External Services'],
        summary: 'Fetch live city weather via WeatherService -> OpenMeteoProvider',
        parameters: [
          {
            name: 'city',
            in: 'query',
            required: false,
            schema: { type: 'string', default: 'Istanbul' },
            description: 'City name to query (e.g. Istanbul, Ankara, London)',
          },
        ],
        responses: { 200: ok('Live weather metrics'), 404: notFound },
      },
    },

    // Health
    '/api/health': {
      get: { tags: ['System'], summary: 'System Health Check', responses: { 200: ok('Service status', { type: 'object', properties: { status: { type: 'string', example: 'ok' } } }) } },
    },

    // Web Pages
    '/': { get: { tags: ['Web Pages'], summary: 'Portal Homepage with Campus Weather Widget', responses: { 200: html('Overview page') } } },
    '/register': { get: { tags: ['Web Pages'], summary: 'Alumni Registration Form (sends welcome mail)', responses: { 200: html('Register form') } } },
    '/login': { get: { tags: ['Web Pages'], summary: 'Alumni Login Form', responses: { 200: html('Login form') } } },
    '/forgot-password': { get: { tags: ['Web Pages'], summary: 'Password Recovery Request Form', responses: { 200: html('Forgot password form') } } },
    '/reset-password/{token}': { get: { tags: ['Web Pages'], summary: 'Reset Password Form', parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: html('Reset password form') } } },
    '/logout': { get: { tags: ['Web Pages'], summary: 'Logout and redirect', responses: { 303: redirect } } },
    '/profile': { get: { tags: ['Web Pages'], summary: 'User Profile & My Job Postings', responses: { 200: html('Profile view'), 303: redirect } } },
    '/admin': { get: { tags: ['Web Pages'], summary: 'Admin Control Panel with Mailtrap Test & Weather Tester', responses: { 200: html('Admin view'), 403: forbidden } } },
    '/users': {
      get: { tags: ['Web Users'], summary: 'HTML Alumni Directory', responses: { 200: html('List with add form') } },
      post: { tags: ['Web Users'], summary: 'Create user via web form', requestBody: formBody, responses: { 303: redirect, 400: badRequest } },
    },
    '/users/{id}': {
      get: { tags: ['Web Users'], summary: 'HTML User Profile', parameters: [idParam], responses: { 200: html('User detail'), 404: notFound } },
    },
    '/announcements': {
      get: { tags: ['Web Announcements'], summary: 'HTML Announcements List', responses: { 200: html('Announcements') } },
    },
    '/jobs': {
      get: { tags: ['Web Jobs'], summary: 'HTML Job Postings Board', responses: { 200: html('Jobs listing') } },
    },

    // Users API
    '/api/users': {
      get: { tags: ['ApiUser'], summary: 'List all alumni', responses: { 200: ok('Alumni list', { type: 'array', items: user }) } },
      post: { tags: ['ApiUser'], summary: 'Create user via JSON', requestBody: createBody, responses: { 201: ok('Created', user), 400: badRequest } },
    },
    '/api/users/{id}': {
      get: { tags: ['ApiUser'], summary: 'Get user by ID', parameters: [idParam], responses: { 200: ok('User', user), 404: notFound } },
      put: { tags: ['ApiUser'], summary: 'Replace user', parameters: [idParam], requestBody: createBody, responses: { 200: ok('Replaced', user), 400: badRequest, 404: notFound } },
      patch: { tags: ['ApiUser'], summary: 'Partial update user', parameters: [idParam], requestBody: updateBody, responses: { 200: ok('Updated', user), 400: badRequest, 404: notFound } },
      delete: { tags: ['ApiUser'], summary: 'Delete user', parameters: [idParam], responses: { 204: { description: 'Deleted' }, 404: notFound } },
    },

    // Announcements API
    '/api/announcements': {
      get: { tags: ['ApiAnnouncement'], summary: 'List announcements', responses: { 200: ok('List', { type: 'array', items: announcement }) } },
      post: { tags: ['ApiAnnouncement'], summary: 'Create announcement', requestBody: createAnnouncementBody, responses: { 201: ok('Created', announcement), 400: badRequest } },
    },
    '/api/announcements/{id}': {
      get: { tags: ['ApiAnnouncement'], summary: 'Get announcement', parameters: [idParam], responses: { 200: ok('Detail', announcement), 404: notFound } },
      put: { tags: ['ApiAnnouncement'], summary: 'Replace announcement', parameters: [idParam], requestBody: createAnnouncementBody, responses: { 200: ok('Replaced', announcement), 400: badRequest, 404: notFound } },
      patch: { tags: ['ApiAnnouncement'], summary: 'Partial update announcement', parameters: [idParam], requestBody: updateAnnouncementBody, responses: { 200: ok('Updated', announcement), 400: badRequest, 404: notFound } },
      delete: { tags: ['ApiAnnouncement'], summary: 'Delete announcement', parameters: [idParam], responses: { 204: { description: 'Deleted' }, 404: notFound } },
    },

    // Jobs API
    '/api/jobs': {
      get: { tags: ['ApiJobPosting'], summary: 'List all career job postings', responses: { 200: ok('Job postings', { type: 'array', items: job }) } },
      post: { tags: ['ApiJobPosting'], summary: 'Create job posting', requestBody: createJobBody, responses: { 201: ok('Created', job), 400: badRequest } },
    },
    '/api/jobs/{id}': {
      get: { tags: ['ApiJobPosting'], summary: 'Get job posting by ID', parameters: [idParam], responses: { 200: ok('Job detail', job), 404: notFound } },
      put: { tags: ['ApiJobPosting'], summary: 'Replace job posting', parameters: [idParam], requestBody: createJobBody, responses: { 200: ok('Replaced', job), 400: badRequest, 404: notFound } },
      patch: { tags: ['ApiJobPosting'], summary: 'Partial update job posting', parameters: [idParam], requestBody: updateJobBody, responses: { 200: ok('Updated', job), 400: badRequest, 404: notFound } },
      delete: { tags: ['ApiJobPosting'], summary: 'Delete job posting', parameters: [idParam], responses: { 204: { description: 'Deleted' }, 404: notFound } },
    },
    '/api/users/{userId}/jobs': {
      get: { tags: ['ApiJobPosting'], summary: 'List job postings for a specific user', parameters: [userIdParam], responses: { 200: ok('User jobs', { type: 'array', items: job }) } },
      post: { tags: ['ApiJobPosting'], summary: 'Create a job posting under a specific user', parameters: [userIdParam], requestBody: createJobBody, responses: { 201: ok('Created', job), 400: badRequest } },
    },
  },
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      UserCreate: { type: 'object', required: ['name', 'email', 'graduation_year', 'department'], properties: userProps },
      UserUpdate: { type: 'object', properties: userProps },
      User: { type: 'object', properties: { id: { type: 'integer', example: 1 }, ...userProps } },
      AnnouncementCreate: { type: 'object', required: ['title', 'content', 'author'], properties: announcementProps },
      AnnouncementUpdate: { type: 'object', properties: announcementProps },
      Announcement: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          ...announcementProps,
          created_at: { type: 'string', example: '2026-10-23' },
        },
      },
      JobPostingCreate: {
        type: 'object',
        required: ['title', 'company'],
        properties: {
          title: { type: 'string', maxLength: 120, example: 'Junior Software Engineer' },
          company: { type: 'string', example: 'Istanbul Tech Hub' },
          city: { type: 'string', example: 'Istanbul' },
          description: { type: 'string', example: 'Node.js and PostgreSQL backend position.' },
          user_id: { type: 'integer', example: 1 },
        },
      },
      JobPostingUpdate: { type: 'object', properties: jobPostingProps },
      JobPosting: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          ...jobPostingProps,
          created_at: { type: 'string', example: '2026-11-11' },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: { type: 'string', example: 'Not Found' },
          reason: { type: 'string', example: 'The requested resource was not found on this server.' },
          status: { type: 'integer', example: 404 },
          timestamp: { type: 'string', example: '2026-12-02T19:00:00.000Z' },
          detail: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
};
