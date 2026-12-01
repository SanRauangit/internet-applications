const express = require('express');
const session = require('express-session');
const db = require('./db');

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

function findProduct(id) {
  if (!Number.isInteger(id)) {
    return undefined;
  }
  return db.prepare('SELECT id, name FROM products WHERE id = ?').get(id);
}

function getCartProducts(req) {
  const ids = req.session.cart;
  if (ids.length === 0) {
    return [];
  }

  const marks = ids.map(() => '?').join(',');
  const products = db
    .prepare(`SELECT id, name FROM products WHERE id IN (${marks})`)
    .all(...ids);

  req.session.cart = products.map(product => product.id);
  return products;
}

const finalizePurchase = db.transaction(ids => {
  const marks = ids.map(() => '?').join(',');

  const available = db
    .prepare(`SELECT id FROM products WHERE id IN (${marks})`)
    .all(...ids);
  if (available.length < ids.length) {
    return false; 
  }

  db.prepare(`DELETE FROM products WHERE id IN (${marks})`).run(...ids);
  return true;
});

app.get('/', (req, res) => {
  const products = db.prepare('SELECT id, name FROM products ORDER BY name').all();
  res.render('index', { products, message: takeMessage(req) });
});

app.post('/cart/add/:id', (req, res) => {
  const id = Number(req.params.id);
  const product = findProduct(id);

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

app.get('/checkout', (req, res) => {
  const products = getCartProducts(req);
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

app.post('/checkout/finalize', (req, res) => {
  const ids = req.session.cart;

  if (ids.length === 0) {
    setMessage(req, 'Your cart is empty.');
    return res.redirect('/checkout');
  }

  if (finalizePurchase.immediate(ids)) {
    req.session.cart = [];
    setMessage(req, 'Thank you! Your purchase was completed.');
    return res.redirect('/');
  }

  getCartProducts(req);
  setMessage(req, 'The purchase failed: some products were bought by another customer and were removed from your cart.');
  res.redirect('/checkout');
});

app.listen(3000, () => {
  console.log('Store running at http://localhost:3000');
});