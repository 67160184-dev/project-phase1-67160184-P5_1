require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");
const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(helmet());
app.use(cors());
app.use(morgan("dev"));
app.use(express.json());

// ==========================================
// REST Endpoints
// ==========================================

// Health Check Endpoint
app.get("/health", (req, res) => {
  res.status(200).json({ status: "OK", message: "Product API is running" });
});

// 1. GET: ดึงข้อมูลสินค้าทั้งหมดพร้อม JOIN (UC-04)
app.get("/api/v1/products", async (req, res, next) => {
  try {
    const query = `
      SELECT 
        p.id, p.sku, p.name AS product_name, p.price, p.stock_quantity,
        c.name AS category_name, s.name AS supplier_name, p.created_at
      FROM products p
      INNER JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      ORDER BY p.id ASC;
    `;
    const [rows] = await pool.query(query);
    res
      .status(200)
      .json({
        message: "ดึงข้อมูลสินค้าทั้งหมดสำเร็จ",
        total: rows.length,
        data: rows,
      });
  } catch (err) {
    next(err);
  }
});

// 2. GET: ดึงข้อมูลสินค้ารายชิ้นตาม ID
app.get("/api/v1/products/:id", async (req, res, next) => {
  const { id } = req.params;
  try {
    const query = `
      SELECT 
        p.id, p.sku, p.name AS product_name, p.price, p.stock_quantity,
        c.name AS category_name, s.name AS supplier_name, p.created_at
      FROM products p
      INNER JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.id = ?;
    `;
    const [rows] = await pool.query(query, [id]);
    if (rows.length === 0) {
      return res
        .status(404)
        .json({ error: { code: "NOT_FOUND", message: "ไม่พบข้อมูลสินค้า" } });
    }
    res.status(200).json({ message: "ดึงข้อมูลสินค้าสำเร็จ", data: rows[0] });
  } catch (err) {
    next(err);
  }
});

// 3. POST: เพิ่มสินค้าใหม่ (UC-03)
app.post("/api/v1/products", async (req, res, next) => {
  const { category_id, supplier_id, name, price, sku, stock_quantity } =
    req.body;
  try {
    const query = `
      INSERT INTO products (category_id, supplier_id, name, price, sku, stock_quantity)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    const [result] = await pool.query(query, [
      category_id,
      supplier_id,
      name,
      price,
      sku,
      stock_quantity || 0,
    ]);
    res
      .status(201)
      .json({
        message: "เพิ่มสินค้าสำเร็จ",
        data: { id: result.insertId, name, sku, price },
      });
  } catch (err) {
    next(err);
  }
});

// 4. PATCH: อัปเดตราคาสินค้าและจำนวนสต็อก (UC-05)
app.patch("/api/v1/products/:id", async (req, res, next) => {
  const { id } = req.params;
  const { price, stock_quantity } = req.body;

  try {
    const query = `UPDATE products SET price = ?, stock_quantity = ? WHERE id = ?`;
    const [result] = await pool.query(query, [price, stock_quantity, id]);

    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({
          error: { code: "NOT_FOUND", message: "ไม่พบสินค้าที่ต้องการแก้ไข" },
        });
    }

    res
      .status(200)
      .json({ message: "อัปเดตราคาสินค้าและสต็อกสำเร็จ", updated_id: id });
  } catch (err) {
    next(err);
  }
});

// 5. POST: เพิ่มหมวดหมู่สินค้าใหม่ (UC-01)
app.post("/api/v1/categories", async (req, res, next) => {
  const { name, description } = req.body;
  try {
    const query = `INSERT INTO categories (name, description) VALUES (?, ?)`;
    const [result] = await pool.query(query, [name, description]);
    res
      .status(201)
      .json({
        message: "เพิ่มหมวดหมู่สำเร็จ",
        data: { id: result.insertId, name, description },
      });
  } catch (err) {
    next(err);
  }
});

// 6. POST: เพิ่มข้อมูลผู้จัดจำหน่ายใหม่ (UC-02)
app.post("/api/v1/suppliers", async (req, res, next) => {
  const { supplier_code, name, email, phone } = req.body;
  try {
    const query = `
      INSERT INTO suppliers (supplier_code, name, email, phone)
      VALUES (?, ?, ?, ?)
    `;
    const [result] = await pool.query(query, [
      supplier_code,
      name,
      email,
      phone || null,
    ]);

    res.status(201).json({
      message: "เพิ่มข้อมูลผู้จัดจำหน่ายสำเร็จ",
      data: {
        id: result.insertId,
        supplier_code,
        name,
        email,
        phone: phone || null,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 404 Middleware
app.use((req, res) => {
  res
    .status(404)
    .json({ error: { code: "NOT_FOUND", message: "ไม่พบเส้นทางที่ร้องขอ" } });
});

// Error Handling Middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์",
      details: err.message,
    },
  });
});

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
