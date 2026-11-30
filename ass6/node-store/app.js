const express = require('express');
const session = require('express-session');
const path = require('path');
const pool = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: false }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'change-this-secret-key',
    resave: false,
    saveUninitialized: true,
    cookie: { httpOnly: true }
  })
);

// Ensure session has cart and flash helpers initialized
app.use((req, res, next) => {
  if (!Array.isArray(req.session.cart)) {
    req.session.cart = [];
  }
  next();
});

function setFlash(req, type, text) {
  req.session.flash = { type, text };
}

function consumeFlash(req) {
  const flash = req.session.flash || null;
  delete req.session.flash;
  return flash;
}

// Helper: fetch product rows matching an array of IDs (parameterized)
async function getProductsByIds(ids) {
  if (!ids.length) return [];
  const placeholders = ids.map(() => '?').join(',');
  const [rows] = await pool.query(
    `SELECT id, name, price FROM products WHERE id IN (${placeholders}) ORDER BY id ASC`,
    ids
  );
  return rows;
}

// Main page: list available products + flash message
app.get('/', async (req, res, next) => {
  try {
    const [products] = await pool.query(
      'SELECT id, name, price FROM products ORDER BY id ASC'
    );
    const flash = consumeFlash(req);
    const cartCount = req.session.cart.length;

    res.render('index', {
      products,
      cartCount,
      flash
    });
  } catch (err) {
    next(err);
  }
});

// Add product to session cart (PRG)
app.post('/cart/add', async (req, res, next) => {
  try {
    const productId = Number.parseInt(req.body.productId, 10);
    if (!Number.isInteger(productId) || productId <= 0) {
      setFlash(req, 'error', 'Invalid product selected.');
      return res.redirect('/');
    }

    // Verify product currently exists in DB
    const [rows] = await pool.query('SELECT id, name FROM products WHERE id = ?', [
      productId
    ]);
    if (rows.length === 0) {
      setFlash(req, 'error', 'That product is no longer available.');
      return res.redirect('/');
    }

    if (!req.session.cart.includes(productId)) {
      req.session.cart.push(productId);
      setFlash(req, 'success', `Added "${rows[0].name}" to your cart.`);
    } else {
      setFlash(req, 'info', `"${rows[0].name}" is already in your cart.`);
    }

    return res.redirect('/');
  } catch (err) {
    next(err);
  }
});

// Checkout view: show cart items + actions
app.get('/checkout', async (req, res, next) => {
  try {
    const cartItems = await getProductsByIds(req.session.cart);

    // Prune any IDs from session cart that no longer exist in DB so view stays accurate
    const validIds = cartItems.map((item) => item.id);
    req.session.cart = validIds;

    const total = cartItems.reduce((sum, item) => sum + Number(item.price), 0);
    const flash = consumeFlash(req);

    res.render('checkout', {
      cartItems,
      total: total.toFixed(2),
      flash
    });
  } catch (err) {
    next(err);
  }
});

// Remove a single item from cart (PRG)
app.post('/cart/remove', (req, res) => {
  const productId = Number.parseInt(req.body.productId, 10);
  req.session.cart = req.session.cart.filter((id) => id !== productId);
  setFlash(req, 'info', 'Item removed from your cart.');
  return res.redirect('/checkout');
});

// Cancel whole purchase: clear cart and redirect to main page (PRG)
app.post('/cart/cancel', (req, res) => {
  req.session.cart = [];
  setFlash(req, 'info', 'Purchase cancelled. Your shopping cart has been cleared.');
  return res.redirect('/');
});

// Finalize purchase: atomic transaction with row locks (PRG)
app.post('/checkout/finalize', async (req, res, next) => {
  const cartIds = [...req.session.cart];

  if (cartIds.length === 0) {
    setFlash(req, 'error', 'Your cart is empty.');
    return res.redirect('/checkout');
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const placeholders = cartIds.map(() => '?').join(',');

    // Lock matching rows so concurrent finalizations serialize on the critical section
    const [foundRows] = await conn.query(
      `SELECT id, name FROM products WHERE id IN (${placeholders}) FOR UPDATE`,
      cartIds
    );

    if (foundRows.length !== cartIds.length) {
      const foundMap = new Map(foundRows.map((r) => [r.id, r.name]));
      const missingIds = cartIds.filter((id) => !foundMap.has(id));

      // Keep only items that still exist in the cart
      req.session.cart = cartIds.filter((id) => foundMap.has(id));

      await conn.rollback();
      setFlash(
        req,
        'error',
        `Purchase could not be completed: product ID(s) ${missingIds.join(', ')} were bought by another user in the meantime.`
      );
      return res.redirect('/checkout');
    }

    // All requested products are available: permanently remove them
    await conn.query(
      `DELETE FROM products WHERE id IN (${placeholders})`,
      cartIds
    );

    await conn.commit();

    req.session.cart = [];
    setFlash(req, 'success', 'Purchase finalized! Thank you for your order.');
    return res.redirect('/');
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// Basic error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send('Internal Server Error');
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});