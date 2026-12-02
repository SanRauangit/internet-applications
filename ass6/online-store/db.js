const mysql = require('mysql2/promise');

const settings = {
  host: 'localhost',
  user: 'root',
  password: process.env.DB_PASSWORD || ''
};

const pool = mysql.createPool({
  ...settings,
  database: 'store',
  waitForConnections: true,
  connectionLimit: 10
});

module.exports = { pool, settings };