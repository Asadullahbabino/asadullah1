// server.js
const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const cors = require("cors");
const session = require("express-session");
const { v4: uuidv4 } = require("uuid");

const app = express();
const PORT = process.env.PORT || 3000;

// Storage paths
const DATA_DIR = path.join(__dirname, "data");
const PRODUCTS_FILE = path.join(DATA_DIR, "products.json");
const PUBLIC_DIR = path.join(__dirname, "public");
const IMAGES_DIR = path.join(PUBLIC_DIR, "images");

// Ensure folders exist
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
if (!fs.existsSync(PUBLIC_DIR)) fs.mkdirSync(PUBLIC_DIR);
if (!fs.existsSync(IMAGES_DIR)) fs.mkdirSync(IMAGES_DIR);

// Initialize products file if missing
if (!fs.existsSync(PRODUCTS_FILE)) {
  fs.writeFileSync(PRODUCTS_FILE, JSON.stringify([], null, 2));
}

// Multer setup for image uploads (store in public/images)
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, IMAGES_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, ${Date.now()}-${Math.random().toString(36).slice(2,9)}${ext});
  }
});
const upload = multer({ storage });

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: "keyboard-cat-kitchen-store-secret",
  resave: false,
  saveUninitialized: true,
  cookie: { maxAge: 1000 * 60 * 60 * 24 } // 1 day
}));

// Serve static frontend
app.use("/", express.static(PUBLIC_DIR));
app.use("/images", express.static(IMAGES_DIR));

// Helper functions
function readProducts() {
  const raw = fs.readFileSync(PRODUCTS_FILE, "utf8");
  return JSON.parse(raw || "[]");
}
function writeProducts(products) {
  fs.writeFileSync(PRODUCTS_FILE, JSON.stringify(products, null, 2));
}

// API: Get all products (with optional category filter / search)
app.get("/api/products", (req, res) => {
  const q = (req.query.q || "").toLowerCase();
  const category = (req.query.category || "").toLowerCase();
  let products = readProducts();

  if (q) {
    products = products.filter(p => p.name.toLowerCase().includes(q) || (p.category || "").toLowerCase().includes(q));
  }
  if (category) {
    products = products.filter(p => (p.category || "").toLowerCase() === category);
  }
  res.json(products);
});

// API: Get single product by id
app.get("/api/products/:id", (req, res) => {
  const products = readProducts();
  const p = products.find(x => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: "Product not found" });
  res.json(p);
});

// API: Create product (multipart: optional image)
app.post("/api/products", upload.single("image"), (req, res) => {
  try {
    const { name, price, category, description } = req.body;
    if (!name || !price) return res.status(400).json({ error: "Name and price required" });

    let imagePath = req.body.image || ""; // allow image URL string too
    if (req.file) {
      imagePath = /images/${req.file.filename};
    }

    const products = readProducts();
    const newProduct = {
      id: uuidv4(),
      name,
      price: Number(price),
      category: category || "Uncategorized",
      description: description || "",
      image: imagePath
    };
    products.push(newProduct);
    writeProducts(products);
    res.status(201).json(newProduct);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// API: Update product (multipart optional image)
app.put("/api/products/:id", upload.single("image"), (req, res) => {
  try {
    const pid = req.params.id;
    const { name, price, category, description } = req.body;
    const products = readProducts();
    const idx = products.findIndex(p => p.id === pid);
    if (idx === -1) return res.status(404).json({ error: "Product not found" });

    if (req.file) products[idx].image = /images/${req.file.filename};
    if (name) products[idx].name = name;
    if (price) products[idx].price = Number(price);
    if (category) products[idx].category = category;
    if (description) products[idx].description = description;

    writeProducts(products);
    res.json(products[idx]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// API: Delete product
app.delete("/api/products/:id", (req, res) => {
  const products = readProducts();
  const idx = products.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Product not found" });

  // optionally delete image file if in /images
  const removed = products.splice(idx, 1)[0];
  if (removed.image && removed.image.startsWith("/images/")) {
    const imgPath = path.join(IMAGES_DIR, path.basename(removed.image));
    if (fs.existsSync(imgPath)) {
      fs.unlink(imgPath, () => {});
    }
  }
  writeProducts(products);
  res.json({ success: true });
});

// CART APIs (session-based)
app.get("/api/cart", (req, res) => {
  req.session.cart = req.session.cart || [];
  res.json(req.session.cart);
});

app.post("/api/cart", (req, res) => {
  // body: { productId, qty }
  const { productId, qty } = req.body;
  if (!productId) return res.status(400).json({ error: "productId required" });
  const products = readProducts();
  const p = products.find(x => x.id === productId);
  if (!p) return res.status(404).json({ error: "Product not found" });

  req.session.cart = req.session.cart || [];
  const existing = req.session.cart.find(i => i.product.id === productId);
  if (existing) {
    existing.qty += qty ? Number(qty) : 1;
  } else {
    req.session.cart.push({ product: p, qty: qty ? Number(qty) : 1 });
  }
  res.json(req.session.cart);
});

app.put("/api/cart", (req, res) => {
  // body: { productId, qty } -> update qty or remove if qty<=0
  const { productId, qty } = req.body;
  req.session.cart = req.session.cart || [];
  req.session.cart = req.session.cart.filter(item => {
    if (item.product.id !== productId) return true;
    return qty > 0 ? (item.qty = Number(qty)) && true : false;
  });
  res.json(req.session.cart);
});

app.delete("/api/cart/:productId", (req, res) => {
  req.session.cart = req.session.cart || [];
  req.session.cart = req.session.cart.filter(i => i.product.id !== req.params.productId);
  res.json(req.session.cart);
});

// Checkout endpoint (no real payment) - clears cart and returns order summary
app.post("/api/checkout", (req, res) => {
  // body: { name, address, phone } - minimal
  const { name, address, phone } = req.body;
  if (!name || !address) return res.status(400).json({ error: "name and address required" });

  const cart = req.session.cart || [];
  if (!cart.length) return res.status(400).json({ error: "Cart is empty" });

  // Build order summary
  const total = cart.reduce((s, it) => s + (it.product.price * it.qty), 0);
  const order = {
    id: uuidv4(),
    name,
    address,
    phone: phone || "",
    items: cart,
    total,
    createdAt: new Date().toISOString()
  };

  // In a real app we'd save orders; here we just clear the session cart
  req.session.cart = [];
  res.json({ success: true, order });
});

// Start server
app.listen(PORT, () => {
  console.log(Server running on http://localhost:${PORT});
});