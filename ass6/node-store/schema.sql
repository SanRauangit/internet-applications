CREATE DATABASE IF NOT EXISTS shop_db;
USE shop_db;

DROP TABLE IF EXISTS products;

CREATE TABLE products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  price DECIMAL(10, 2) NOT NULL DEFAULT 19.99
);

INSERT INTO products (name, price) VALUES
  ('Mechanical Keyboard', 89.00),
  ('Wireless Mouse', 39.50),
  ('USB-C Hub', 29.00),
  ('Noise-Canceling Headphones', 149.00),
  ('Desk Mat', 18.00);