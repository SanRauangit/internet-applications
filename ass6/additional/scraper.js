const { JSDOM } = require('jsdom');

const ratingMap = { One: 1, Two: 2, Three: 3, Four: 4, Five: 5 };

async function scrapeAndRank(url) {
  const response = await fetch(url);
  const html = await response.text();
  const { document } = new JSDOM(html).window;

  const items = [...document.querySelectorAll('article.product_pod')]
    .map((card) => {
      const name = card.querySelector('h3 a')?.getAttribute('title')?.trim();
      const priceText = card.querySelector('.price_color')?.textContent || '';
      const ratingClass = [...(card.querySelector('.star-rating')?.classList || [])]
        .find((cls) => ratingMap[cls]);

      const price = Number.parseFloat(priceText.replace(/[^0-9.]/g, ''));
      const stars = ratingMap[ratingClass];

      if (!name || !Number.isFinite(price) || !stars) {
        return null;
      }

      return {
        name,
        price,
        unitPrice: price / stars
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.unitPrice - b.unitPrice);

  for (const item of items) {
    console.log(`${item.name} - Price: £${item.price.toFixed(2)} - Unit price: £${item.unitPrice.toFixed(2)} / star`);
  }
}

scrapeAndRank('https://books.toscrape.com/');