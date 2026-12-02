const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../db/pool');

const FIELDS = ['name', 'email', 'graduation_year', 'department', 'role', 'password'];

function hashPassword(password) {
  if (!password) return null;
  return bcrypt.hashSync(password, 10);
}

function verifyPassword(user, password) {
  if (!user || !user.password_hash || !password) return false;
  return bcrypt.compareSync(password, user.password_hash);
}

function sanitize(user) {
  if (!user) return null;
  const { password_hash, password, reset_token, reset_token_expires, ...safe } = user;
  return safe;
}

// Initial in-memory demo data with pre-hashed passwords
// Password for all demo accounts is 'password123', admin is 'admin123'
const inMemoryUsers = [
  {
    id: 1,
    name: 'Ömer Faruk Özdemir',
    email: 'oe.ozzdemir@gmail.com',
    password_hash: bcrypt.hashSync('admin123', 10),
    role: 'admin',
    reset_token: null,
    reset_token_expires: null,
    graduation_year: 2024,
    department: 'Management Information Systems',
    created_at: '2026-10-01T10:00:00Z',
  },
  {
    id: 2,
    name: 'Ayşe Yılmaz',
    email: 'ayse@example.com',
    password_hash: bcrypt.hashSync('password123', 10),
    role: 'user',
    reset_token: null,
    reset_token_expires: null,
    graduation_year: 2022,
    department: 'Management Information Systems',
    created_at: '2026-10-02T11:00:00Z',
  },
  {
    id: 3,
    name: 'Mehmet Kaya',
    email: 'mehmet@example.com',
    password_hash: bcrypt.hashSync('password123', 10),
    role: 'user',
    reset_token: null,
    reset_token_expires: null,
    graduation_year: 2021,
    department: 'Management Information Systems',
    created_at: '2026-10-03T12:00:00Z',
  },
  {
    id: 4,
    name: 'Zeynep Demir',
    email: 'zeynep@example.com',
    password_hash: bcrypt.hashSync('password123', 10),
    role: 'user',
    reset_token: null,
    reset_token_expires: null,
    graduation_year: 2023,
    department: 'Economics',
    created_at: '2026-10-04T13:00:00Z',
  },
];
let nextId = 5;

function pick(data) {
  const out = {};
  for (const f of FIELDS) {
    if (data[f] === undefined) continue;
    if (f === 'graduation_year') {
      out[f] = data[f] !== '' && data[f] !== null ? Number(data[f]) : null;
    } else {
      out[f] = data[f] !== null ? String(data[f]).trim() : '';
    }
  }
  return out;
}

function validate(data, { partial, requirePassword = false }) {
  const errors = [];
  const baseFields = ['name', 'email', 'graduation_year', 'department'];

  for (const f of baseFields) {
    const missing = data[f] === undefined || data[f] === '' || data[f] === null;
    if (missing && !partial) errors.push(`${f} is required`);
    if (missing) continue;
    if (f === 'graduation_year' && !Number.isInteger(data[f])) {
      errors.push('graduation_year must be an integer');
    }
  }

  if (requirePassword && (!data.password || data.password.length < 6)) {
    errors.push('password is required and must be at least 6 characters');
  } else if (data.password && data.password.length < 6) {
    errors.push('password must be at least 6 characters');
  }

  if (data.role && !['admin', 'user'].includes(data.role)) {
    errors.push("role must be either 'admin' or 'user'");
  }

  return errors;
}

const User = {
  hashPassword,
  verifyPassword,
  sanitize,

  async all() {
    try {
      const res = await db.query('SELECT * FROM users ORDER BY id ASC');
      return res.rows;
    } catch {
      return [...inMemoryUsers];
    }
  },

  async find(id) {
    try {
      const res = await db.query('SELECT * FROM users WHERE id = $1', [Number(id)]);
      return res.rows[0] || null;
    } catch {
      return inMemoryUsers.find((u) => u.id === Number(id)) || null;
    }
  },

  async findByEmail(email) {
    if (!email) return null;
    const cleanEmail = String(email).trim().toLowerCase();
    try {
      const res = await db.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [cleanEmail]);
      return res.rows[0] || null;
    } catch {
      return inMemoryUsers.find((u) => u.email.toLowerCase() === cleanEmail) || null;
    }
  },

  async create(data, options = {}) {
    const clean = pick(data);
    const requirePassword = options.requirePassword !== undefined ? options.requirePassword : false;
    const errors = validate(clean, { partial: false, requirePassword });
    if (errors.length) return { errors };

    // Check duplicate email
    const existing = await this.findByEmail(clean.email);
    if (existing) {
      return { errors: ['email must be unique'] };
    }

    const role = clean.role && ['admin', 'user'].includes(clean.role) ? clean.role : 'user';
    const passwordHash = clean.password ? hashPassword(clean.password) : (data.password_hash || hashPassword('password123'));

    try {
      const res = await db.query(
        `INSERT INTO users (name, email, password_hash, role, graduation_year, department)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [clean.name, clean.email, passwordHash, role, clean.graduation_year, clean.department]
      );
      return { user: res.rows[0] };
    } catch (err) {
      if (err.code === '23505') {
        return { errors: ['email must be unique'] };
      }
      const user = {
        id: nextId++,
        name: clean.name,
        email: clean.email,
        password_hash: passwordHash,
        role,
        reset_token: null,
        reset_token_expires: null,
        graduation_year: clean.graduation_year,
        department: clean.department,
        created_at: new Date().toISOString(),
      };
      inMemoryUsers.push(user);
      return { user };
    }
  },

  async update(id, data) {
    const user = await this.find(id);
    if (!user) return { notFound: true };

    const clean = pick(data);
    const errors = validate(clean, { partial: false });
    if (errors.length) return { errors };

    const role = clean.role && ['admin', 'user'].includes(clean.role) ? clean.role : user.role || 'user';
    const passwordHash = clean.password ? hashPassword(clean.password) : user.password_hash;

    try {
      const res = await db.query(
        `UPDATE users
         SET name = $1, email = $2, password_hash = $3, role = $4, graduation_year = $5, department = $6
         WHERE id = $7
         RETURNING *`,
        [clean.name, clean.email, passwordHash, role, clean.graduation_year, clean.department, Number(id)]
      );
      return { user: res.rows[0] };
    } catch {
      Object.assign(user, {
        name: clean.name,
        email: clean.email,
        password_hash: passwordHash,
        role,
        graduation_year: clean.graduation_year,
        department: clean.department,
      });
      return { user };
    }
  },

  async partialUpdate(id, data) {
    const user = await this.find(id);
    if (!user) return { notFound: true };

    const clean = pick(data);
    const errors = validate(clean, { partial: true });
    if (errors.length) return { errors };

    if (clean.password) {
      clean.password_hash = hashPassword(clean.password);
      delete clean.password;
    }

    const keys = Object.keys(clean);
    if (keys.length === 0) return { user };

    try {
      const setClause = keys.map((k, i) => `${k} = $${i + 1}`).join(', ');
      const values = [...keys.map((k) => clean[k]), Number(id)];
      const res = await db.query(
        `UPDATE users SET ${setClause} WHERE id = $${values.length} RETURNING *`,
        values
      );
      return { user: res.rows[0] };
    } catch {
      Object.assign(user, clean);
      return { user };
    }
  },

  async updateRole(id, role) {
    if (!['admin', 'user'].includes(role)) {
      return { errors: ["role must be either 'admin' or 'user'"] };
    }
    const user = await this.find(id);
    if (!user) return { notFound: true };

    try {
      const res = await db.query('UPDATE users SET role = $1 WHERE id = $2 RETURNING *', [role, Number(id)]);
      return { user: res.rows[0] };
    } catch {
      user.role = role;
      return { user };
    }
  },

  async createPasswordResetToken(email) {
    const user = await this.findByEmail(email);
    if (!user) return { notFound: true };

    const token = crypto.randomBytes(24).toString('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

    try {
      const res = await db.query(
        'UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE id = $3 RETURNING *',
        [token, expires, user.id]
      );
      return { user: res.rows[0], token, expires };
    } catch {
      user.reset_token = token;
      user.reset_token_expires = expires;
      return { user, token, expires };
    }
  },

  async findByResetToken(token) {
    if (!token) return null;
    const cleanToken = String(token).trim();
    const now = Date.now();

    try {
      const res = await db.query(
        'SELECT * FROM users WHERE reset_token = $1 AND reset_token_expires > NOW()',
        [cleanToken]
      );
      return res.rows[0] || null;
    } catch {
      return (
        inMemoryUsers.find(
          (u) =>
            u.reset_token === cleanToken &&
            u.reset_token_expires &&
            new Date(u.reset_token_expires).getTime() > now
        ) || null
      );
    }
  },

  async resetPasswordWithToken(token, newPassword) {
    if (!newPassword || String(newPassword).trim().length < 6) {
      return { errors: ['New password must be at least 6 characters'] };
    }

    const user = await this.findByResetToken(token);
    if (!user) {
      return { invalidToken: true, errors: ['Password reset token is invalid or has expired'] };
    }

    const passwordHash = hashPassword(String(newPassword).trim());

    try {
      const res = await db.query(
        'UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL WHERE id = $2 RETURNING *',
        [passwordHash, user.id]
      );
      return { user: res.rows[0] };
    } catch {
      user.password_hash = passwordHash;
      user.reset_token = null;
      user.reset_token_expires = null;
      return { user };
    }
  },

  async delete(id) {
    try {
      const res = await db.query('DELETE FROM users WHERE id = $1', [Number(id)]);
      return res.rowCount > 0;
    } catch {
      const idx = inMemoryUsers.findIndex((u) => u.id === Number(id));
      if (idx === -1) return false;
      inMemoryUsers.splice(idx, 1);
      return true;
    }
  },
};

module.exports = User;
