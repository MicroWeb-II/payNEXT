const fs = require('node:fs');
const path = require('node:path');

test('new migrations follow the existing release history and use unique numbers', () => {
  const migrations = fs.readdirSync(path.join(__dirname, '../../migrations'))
    .filter((file) => file.endsWith('.js'))
    .sort();
  const numbers = migrations.map((file) => Number(file.split('_')[0]));
  expect(new Set(numbers).size).toBe(migrations.length);
  expect(migrations.slice(6, 9)).toEqual([
    '007_merchant_settlements.js',
    '008_merchant_role.js',
    '009_ledger_opening_balances.js',
  ]);
});
