const db = require('./database');

async function getOrCreate(userId, guildId) {
  let row = await db.prepare('SELECT * FROM economy WHERE user_id=? AND guild_id=?').get(userId, guildId);
  if (!row) {
    await db.prepare('INSERT INTO economy (user_id, guild_id, balance) VALUES (?,?,?)').run(userId, guildId, 0);
    row = await db.prepare('SELECT * FROM economy WHERE user_id=? AND guild_id=?').get(userId, guildId);
  }
  return row;
}

async function addBalance(userId, guildId, amount) {
  await getOrCreate(userId, guildId);
  await db.prepare('UPDATE economy SET balance = balance + ? WHERE user_id=? AND guild_id=?').run(amount, userId, guildId);
}

async function getBalance(userId, guildId) {
  const row = await getOrCreate(userId, guildId);
  return row.balance;
}

async function setLastAction(userId, guildId, field) {
  await db.prepare(`UPDATE economy SET ${field}=datetime('now') WHERE user_id=? AND guild_id=?`).run(userId, guildId);
}

async function getCooldown(userId, guildId, field) {
  const row = await getOrCreate(userId, guildId);
  return row[field];
}

function formatMoney(n) {
  return `💰 **${Number(n).toLocaleString()}** coins`;
}

module.exports = { getOrCreate, addBalance, getBalance, setLastAction, getCooldown, formatMoney };
