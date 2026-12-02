const mysql = require('mysql2/promise');
const { settings } = require('./db');

const names = [
  'Mechanical keyboard',
  'Wireless mouse',
  'USB-C hub',
  '27-inch monitor',
  'Laptop stand',
  'Noise-cancelling headphones',
  'Webcam',
  'Desk lamp'
];

async function seed() {
  const connection = await mysql.createConnection(settings);

  await connection.query('CREATE DATABASE IF NOT EXISTS store');
  await connection.query('USE store');
  await connection.query(`
    CREATE TABLE IF NOT EXISTS products (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL
    )
  `);
  await connection.query('TRUNCATE TABLE products');

  for (const name of names) {
    await connection.execute('INSERT INTO products (name) VALUES (?)', [name]);
  }

  await connection.end();
  console.log(`Inserted ${names.length} products.`);
}

seed().catch(error => {
  console.error('Seeding failed:', error.message);
  process.exit(1);
});