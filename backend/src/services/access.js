import { query } from '../db.js';
import { HttpError } from '../middleware/error.js';

export function toInt(value, name = 'id') {
  const n = Number(value);
  if (!Number.isInteger(n)) throw new HttpError(400, `Invalid ${name}`);
  return n;
}

/** Reads an integer field from a request body with limits and a default. */
export function intField(value, { min, max, def, name }) {
  if (value === undefined || value === null || value === '') {
    if (def === undefined) throw new HttpError(400, `${name} is required`);
    return def;
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${name} must be an integer from ${min} to ${max}`);
  return n;
}

export async function getGroup(groupId) {
  const { rows } = await query('SELECT * FROM groups WHERE id = $1', [groupId]);
  if (!rows[0]) throw new HttpError(404, 'Group not found');
  return rows[0];
}

export async function getMember(groupId, userId) {
  const { rows } = await query('SELECT * FROM members WHERE group_id = $1 AND user_id = $2', [groupId, userId]);
  return rows[0] || null;
}

/** Only active members of the group can see its data. */
export async function requireMember(groupId, userId, { allowPending = false } = {}) {
  const member = await getMember(groupId, userId);
  const ok = member && (member.status === 'active' || (allowPending && member.status === 'pending'));
  if (!ok) throw new HttpError(403, 'You are not a member of this group');
  return member;
}

export async function requireAdmin(groupId, userId) {
  const member = await requireMember(groupId, userId);
  if (member.role !== 'admin') throw new HttpError(403, 'Only the group admin can do this');
  return member;
}

export const audit = (client, userId, action, entity, entityId) =>
  client.query('INSERT INTO audit_log (user_id, action, entity, entity_id) VALUES ($1, $2, $3, $4)', [userId, action, entity, entityId]);
