const { JSDOM } = require('jsdom');

const ratingMap = { One: 1, Two: 2, Three: 3, Four: 4, Five: 5 };

async function scrapeAndRank(startUrl) {
  const items = [];
  let url = startUrl;

  while (url) {
    const response = await fetch(url);
    const { document } = new JSDOM(await response.text()).window;

    document.querySelectorAll('article.product_pod').forEach((card) => {
      const name = card.querySelector('h3 a').getAttribute('title');
      const priceText = card.querySelector('.price_color').textContent;
      const ratingName = card.querySelector('.star-rating').classList[1];

      const price = parseFloat(priceText.replace(/[^0-9.]/g, ''));
      const stars = ratingMap[ratingName];

      items.push({ name, price, unitPrice: price / stars });
    });

    const next = document.querySelector('li.next a');
    url = next ? new URL(next.getAttribute('href'), url).href : null;
  }

  items.sort((a, b) => a.unitPrice - b.unitPrice);

  items.forEach((item) => {
    console.log(`${item.name} - Price: £${item.price.toFixed(2)} - Unit price: £${item.unitPrice.toFixed(2)} / star`);
  });
}

scrapeAndRank('https://books.toscrape.com/');