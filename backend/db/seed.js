// Demo data: 5 users and one group in the "forming" state.
// Run after the database is created:  npm run seed   (password for all: password123)
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { config } from '../src/config.js';

const pool = new pg.Pool({ connectionString: config.databaseUrl });
const names = [['Anna K.', 'anna@example.com'], ['Joseph M.', 'joseph@example.com'], ['Mwila C.', 'mwila@example.com'], ['Dmitry S.', 'dmitry@example.com'], ['Natalia P.', 'natalia@example.com']];
const hash = await bcrypt.hash('password123', 10);
const ids = [];
for (const [name, email] of names) {
  const { rows } = await pool.query(
    'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name RETURNING id',
    [name, email, hash],
  );
  ids.push(rows[0].id);
}
const start = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
const { rows: g } = await pool.query(
  `INSERT INTO groups (name, admin_id, contribution_kop, frequency, start_date, max_members) VALUES ('Friday Savers', $1, 100000, 'weekly', $2, 8) RETURNING id`,
  [ids[0], start],
);
const groupId = g[0].id;
await pool.query(`INSERT INTO members (group_id, user_id, role, status) VALUES ($1, $2, 'admin', 'active')`, [groupId, ids[0]]);
for (const id of ids.slice(1)) await pool.query(`INSERT INTO members (group_id, user_id, role, status) VALUES ($1, $2, 'member', 'active')`, [groupId, id]);
await pool.query('INSERT INTO group_fund (group_id) VALUES ($1)', [groupId]);
await pool.query(`INSERT INTO invitations (group_id, code) VALUES ($1, 'DEMO2026')`, [groupId]);
console.log('Seeded. Log in as anna@example.com / password123, then press "Start the group".');
await pool.end();
