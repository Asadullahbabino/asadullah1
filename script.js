// script.js - loads products, search, category filters, add-to-cart (session)
// Helpers
async function api(path, opts = {}) {
  const res = await fetch(path, opts);
  return res.json();
}

/* Load and display products */
async function loadProducts() {
  const q = new URLSearchParams(location.search);
  const searchInput = document.getElementById("search");
  const categorySelect = document.getElementById("category-filter");
  const grid = document.getElementById("product-grid");

  // fetch all products
  const products = await api("/api/products");
  window._products = products; // global for admin/dev

  // populate categories
  const cats = Array.from(new Set(products.map(p => p.category || "Uncategorized")));
  categorySelect.innerHTML = <option value="">All categories</option> + cats.map(c => <option value="${c}">${c}</option>).join("");

  function render(list) {
    grid.innerHTML = "";
    if (!list.length) grid.innerHTML = "<p>No products found.</p>";
    list.forEach(p => {
      const card = document.createElement("div");
      card.className = "product";
      card.innerHTML = `
        <img src="${p.image || '/images/placeholder.png'}" alt="${p.name}" />
        <h3>${p.name}</h3>
        <p>₦${Number(p.price).toFixed(0)}</p>
        <div style="display:flex; gap:8px;">
          <button class="btn add" data-id="${p.id}">Add to cart</button>
          <button class="btn view" onclick="alert('${(p.description || '').replace(/'/g, \"\\'\") || 'No description'}')">View</button>
        </div>
      `;
      grid.appendChild(card);
    });

    document.querySelectorAll(".product .add").forEach(btn => {
      btn.onclick = async () => {
        const id = btn.dataset.id;
        await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId: id, qty: 1 })
        });
        updateCartCount();
      };
    });
  }

  // search handlers
  searchInput.oninput = () => {
    const val = searchInput.value.toLowerCase();
    const filtered = products.filter(p => p.name.toLowerCase().includes(val) || (p.category||"").toLowerCase().includes(val));
    render(filtered);
  };

  categorySelect.onchange = () => {
    const c = categorySelect.value;
    const filtered = c ? products.filter(p => p.category === c) : products;
    render(filtered);
  };

  // initial render
  render(products);
  updateCartCount();
}

async function updateCartCount() {
  const cart = await api("/api/cart");
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const el = document.getElementById("cart-count");
  if (el) el.innerText = count;
}

/* Dark mode */
const darkToggle = () => {
  const cb = document.getElementById("dark-mode-toggle");
  cb.onchange = () => {
    if (cb.checked) document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
    localStorage.setItem("kitchen-dark", cb.checked ? "1" : "0");
  };
  // init
  const saved = localStorage.getItem("kitchen-dark");
  if (saved === "1") { cb.checked = true; document.documentElement.classList.add("dark"); }
};

document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("product-grid")) loadProducts();
  darkToggle();
  // small screen menu behavior
  const menuBtn = document.getElementById("menu-toggle");
  if (menuBtn) menuBtn.onclick = () => alert("Menu toggled (expandable)");
});