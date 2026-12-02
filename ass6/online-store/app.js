const express = require('express');
const session = require('express-session');
const { pool } = require('./db');

const app = express();

app.set('view engine', 'ejs');
app.use(session({
  secret: 'change-this-secret',
  resave: false,
  saveUninitialized: false
}));

app.use((req, res, next) => {
  if (!req.session.cart) {
    req.session.cart = [];
  }
  next();
});

function setMessage(req, text) {
  req.session.message = text;
}

function takeMessage(req) {
  const text = req.session.message || null;
  delete req.session.message;
  return text;
}

async function findProduct(id) {
  if (!Number.isInteger(id)) {
    return undefined;
  }
  const [rows] = await pool.execute('SELECT id, name FROM products WHERE id = ?', [id]);
  return rows[0];
}

async function getCartProducts(req) {
  const ids = req.session.cart;
  if (ids.length === 0) {
    return [];
  }

  const marks = ids.map(() => '?').join(',');
  const [products] = await pool.execute(
    `SELECT id, name FROM products WHERE id IN (${marks})`,
    ids
  );

  req.session.cart = products.map(product => product.id);
  return products;
}

async function finalizePurchase(ids) {
  const sortedIds = [...ids].sort((a, b) => a - b);
  const marks = sortedIds.map(() => '?').join(',');
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT id FROM products WHERE id IN (${marks}) FOR UPDATE`,
      sortedIds
    );

    if (rows.length < sortedIds.length) {
      await connection.rollback();
      return false;
    }

    const [result] = await connection.execute(
      `DELETE FROM products WHERE id IN (${marks})`,
      sortedIds
    );

    if (result.affectedRows < sortedIds.length) {
      await connection.rollback();
      return false;
    }

    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

app.get('/', async (req, res) => {
  const [products] = await pool.execute('SELECT id, name FROM products ORDER BY name');
  res.render('index', { products, message: takeMessage(req) });
});

app.post('/cart/add/:id', async (req, res) => {
  const id = Number(req.params.id);
  const product = await findProduct(id);

  if (!product) {
    setMessage(req, 'This product is not available.');
  } else if (req.session.cart.includes(id)) {
    setMessage(req, `"${product.name}" is already in your cart.`);
  } else {
    req.session.cart.push(id);
    setMessage(req, `"${product.name}" was added to your cart.`);
  }
  res.redirect('/');
});

app.get('/checkout', async (req, res) => {
  const products = await getCartProducts(req);
  res.render('checkout', { products, message: takeMessage(req) });
});

app.post('/cart/remove/:id', (req, res) => {
  const id = Number(req.params.id);
  req.session.cart = req.session.cart.filter(item => item !== id);
  res.redirect('/checkout');
});

app.post('/checkout/cancel', (req, res) => {
  req.session.cart = [];
  setMessage(req, 'The purchase was cancelled.');
  res.redirect('/');
});

app.post('/checkout/finalize', async (req, res) => {
  const ids = req.session.cart;

  if (ids.length === 0) {
    setMessage(req, 'Your cart is empty.');
    return res.redirect('/checkout');
  }

  if (await finalizePurchase(ids)) {
    req.session.cart = [];
    setMessage(req, 'Thank you! Your purchase was completed.');
    return res.redirect('/');
  }

  await getCartProducts(req);
  setMessage(req, 'The purchase failed: some products were bought by another customer and were removed from your cart.');
  res.redirect('/checkout');
});

app.listen(3000, () => {
  console.log('Store running at http://localhost:3000');
});