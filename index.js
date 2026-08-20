const express = require('express');
const db = require('./db');
require('dotenv').config();

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Health Check Endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date() });
});

// UC-01: Add New Category
app.post('/api/v1/categories', async (req, res) => {
  try {
    const { name, description } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Category name is required' });
    }

    const [result] = await db.query(
      'INSERT INTO categories (name, description) VALUES (?, ?)',
      [name, description || null]
    );

    res.status(201).json({
      message: 'Category created successfully',
      categoryId: result.insertId
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Category name already exists' });
    }
    res.status(500).json({ error: error.message });
  }
});

// UC-02: Add New Supplier
app.post('/api/v1/suppliers', async (req, res) => {
  try {
    const { supplier_code, name, email, phone } = req.body;

    if (!supplier_code || !name || !email) {
      return res.status(400).json({ error: 'supplier_code, name, and email are required' });
    }

    const [result] = await db.query(
      'INSERT INTO suppliers (supplier_code, name, email, phone) VALUES (?, ?, ?, ?)',
      [supplier_code, name, email, phone || null]
    );

    res.status(201).json({
      message: 'Supplier created successfully',
      supplierId: result.insertId
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Supplier code or email already exists' });
    }
    res.status(500).json({ error: error.message });
  }
});

// UC-03: Add New Product
app.post('/api/v1/products', async (req, res) => {
  try {
    const { name, sku, price, stock_quantity, category_id, supplier_id } = req.body;

    if (!name || !sku || price === undefined || !category_id) {
      return res.status(400).json({ error: 'name, sku, price, and category_id are required' });
    }

    if (price < 0) {
      return res.status(400).json({ error: 'Price must be greater than or equal to 0' });
    }

    const [result] = await db.query(
      'INSERT INTO products (name, sku, price, stock_quantity, category_id, supplier_id) VALUES (?, ?, ?, ?, ?, ?)',
      [name, sku, price, stock_quantity || 0, category_id, supplier_id || null]
    );

    res.status(201).json({
      message: 'Product created successfully',
      productId: result.insertId
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Product SKU already exists' });
    }
    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ error: 'Invalid category_id or supplier_id' });
    }
    res.status(500).json({ error: error.message });
  }
});

// UC-04: Get All Products with Category and Supplier Info
app.get('/api/v1/products', async (req, res) => {
  try {
    const query = `
      SELECT 
        p.id,
        p.sku,
        p.name AS product_name,
        p.price,
        p.stock_quantity,
        c.name AS category_name,
        s.name AS supplier_name,
        p.created_at
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      ORDER BY p.id DESC
    `;
    const [rows] = await db.query(query);
    res.status(200).json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get Product by ID
app.get('/api/v1/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const query = `
      SELECT 
        p.id,
        p.sku,
        p.name AS product_name,
        p.price,
        p.stock_quantity,
        c.name AS category_name,
        s.name AS supplier_name,
        p.created_at
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.id = ?
    `;
    const [rows] = await db.query(query, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.status(200).json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// UC-05: Update Product Price and Stock Quantity
app.patch('/api/v1/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { price, stock_quantity } = req.body;

    if (price === undefined && stock_quantity === undefined) {
      return res.status(400).json({ error: 'Please provide price or stock_quantity to update' });
    }

    let updateFields = [];
    let queryParams = [];

    if (price !== undefined) {
      if (price < 0) return res.status(400).json({ error: 'Price must be >= 0' });
      updateFields.push('price = ?');
      queryParams.push(price);
    }

    if (stock_quantity !== undefined) {
      if (stock_quantity < 0) return res.status(400).json({ error: 'Stock quantity must be >= 0' });
      updateFields.push('stock_quantity = ?');
      queryParams.push(stock_quantity);
    }

    queryParams.push(id);

    const sql = `UPDATE products SET ${updateFields.join(', ')} WHERE id = ?`;
    const [result] = await db.query(sql, queryParams);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.status(200).json({ message: 'Product updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
