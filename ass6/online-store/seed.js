const db = require('./db');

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

db.exec('DELETE FROM products');

const insert = db.prepare('INSERT INTO products (name) VALUES (?)');
names.forEach(name => insert.run(name));

console.log(`Inserted ${names.length} products.`);