const bcrypt = require('bcryptjs');
const { query } = require('./pool');
const { migrate } = require('./migrate');

// Factories for creating test / mock data
const userFactory = (overrides = {}) => ({
  name: 'Ayşe Yılmaz',
  email: `ayse.${Date.now()}.${Math.floor(Math.random() * 1000)}@example.com`,
  password: 'password123',
  password_hash: bcrypt.hashSync('password123', 10),
  role: 'user',
  graduation_year: 2022,
  department: 'Management Information Systems',
  ...overrides,
});

const announcementFactory = (overrides = {}) => ({
  title: 'Alumni Reunion 2026',
  content: 'Annual gathering of Istanbul University MIS graduates.',
  author: 'Secretariat',
  category: 'Event',
  ...overrides,
});

const jobPostingFactory = (overrides = {}) => ({
  title: 'Junior Software Engineer',
  company: 'IU Tech Hub',
  city: 'Istanbul',
  description: 'Full-stack Node.js and PostgreSQL position for MIS graduates.',
  user_id: 1,
  ...overrides,
});

const initialUsers = [
  {
    name: 'Ömer Faruk Özdemir',
    email: 'oe.ozzdemir@gmail.com',
    password_hash: bcrypt.hashSync('admin123', 10),
    role: 'admin',
    graduation_year: 2024,
    department: 'Management Information Systems',
  },
  {
    name: 'Ayşe Yılmaz',
    email: 'ayse@example.com',
    password_hash: bcrypt.hashSync('password123', 10),
    role: 'user',
    graduation_year: 2022,
    department: 'Management Information Systems',
  },
  {
    name: 'Mehmet Kaya',
    email: 'mehmet@example.com',
    password_hash: bcrypt.hashSync('password123', 10),
    role: 'user',
    graduation_year: 2021,
    department: 'Management Information Systems',
  },
  {
    name: 'Zeynep Demir',
    email: 'zeynep@example.com',
    password_hash: bcrypt.hashSync('password123', 10),
    role: 'user',
    graduation_year: 2023,
    department: 'Economics',
  },
];

const initialAnnouncements = [
  {
    title: 'Spring Alumni Meetup',
    content: 'We welcome all graduates to our Beyazıt campus on May 15th.',
    author: 'IU Alumni Relations',
    category: 'Event',
  },
  {
    title: 'Junior Developer Openings at Tech Partner',
    content: 'Exciting opportunities for recent MIS graduates in frontend & backend development.',
    author: 'Career Center',
    category: 'Job',
  },
];

const initialJobs = [
  {
    title: 'Node.js Backend Developer',
    company: 'Fintech Solutions',
    city: 'Istanbul',
    description: 'Developing high-performance REST APIs with Express and PostgreSQL.',
    user_id: 1,
  },
  {
    title: 'IT Business Analyst',
    company: 'Global Consultancy',
    city: 'Ankara',
    description: 'Bridging MIS knowledge with enterprise software solution delivery.',
    user_id: 2,
  },
  {
    title: 'Data Analyst',
    company: 'E-Commerce Corp',
    city: 'Remote',
    description: 'Working with SQL analytics, dashboards, and reporting pipelines.',
    user_id: 3,
  },
];

async function seed() {
  await migrate();
  console.log('Seeding initial data...');

  try {
    for (const u of initialUsers) {
      await query(
        `INSERT INTO users (name, email, password_hash, role, graduation_year, department)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (email) DO UPDATE
         SET role = EXCLUDED.role, password_hash = EXCLUDED.password_hash;`,
        [u.name, u.email, u.password_hash, u.role, u.graduation_year, u.department]
      );
    }

    for (const a of initialAnnouncements) {
      await query(
        `INSERT INTO announcements (title, content, author, category)
         VALUES ($1, $2, $3, $4);`,
        [a.title, a.content, a.author, a.category]
      );
    }

    for (const j of initialJobs) {
      await query(
        `INSERT INTO job_postings (title, company, city, description, user_id)
         VALUES ($1, $2, $3, $4, $5);`,
        [j.title, j.company, j.city, j.description, j.user_id]
      );
    }

    console.log('Seeding completed successfully.');
  } catch (err) {
    console.error('Seeding failed:', err.message);
    throw err;
  }
}

if (require.main === module) {
  seed()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { seed, userFactory, announcementFactory, jobPostingFactory };
