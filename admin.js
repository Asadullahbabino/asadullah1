// admin.js
async function api(path, opts = {}) {
  const res = await fetch(path, opts);
  return res.json();
}

// Add product form
document.getElementById("add-form").onsubmit = async function(e) {
  e.preventDefault();
  const form = e.target;
  const fd = new FormData(form);

  // If file chosen, send as multipart
  const fileInput = form.querySelector('input[name="imageFile"]');
  let useMultipart = fileInput && fileInput.files && fileInput.files.length > 0;

  if (!useMultipart) {
    // fallback to JSON (image url)
    const payload = {
      name: fd.get("name"),
      price: fd.get("price"),
      category: fd.get("category"),
      description: fd.get("description"),
      image: fd.get("image")
    };
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (res.ok) {
      alert("Product added");
      form.reset();
      loadProducts();
    } else alert(json.error || "Failed");
    return;
  }

  // multipart upload with file
  const mfd = new FormData();
  mfd.append("name", fd.get("name"));
  mfd.append("price", fd.get("price"));
  mfd.append("category", fd.get("category"));
  mfd.append("description", fd.get("description"));
  mfd.append("imageFile", fileInput.files[0]);

  const res = await fetch("/api/products", { method: "POST", body: mfd });
  const json = await res.json();
  if (res.ok) {
    alert("Product added with image");
    form.reset();
    loadProducts();
  } else alert(json.error || "Failed");
};

// Load and display products
async function loadProducts() {
  const list = document.getElementById("products-list");
  list.innerHTML = "<p>Loading...</p>";
  const products = await api("/api/products");
  list.innerHTML = "";
  if (!products.length) list.innerHTML = "<p>No products yet</p>";
  products.forEach(p => {
    const row = document.createElement("div");
    row.className = "product-row";
    row.innerHTML = `
      <img src="${p.image || '/images/placeholder.png'}" alt="" />
      <div style="flex:1">
        <strong>${p.name}</strong>
        <p>₦${Number(p.price).toFixed(0)} • ${p.category || ""}</p>
        <p>${p.description || ""}</p>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px">
        <button class="edit" data-id="${p.id}">Edit</button>
        <button class="delete" data-id="${p.id}">Delete</button>
      </div>
    `;
    list.appendChild(row);
  });

  document.querySelectorAll(".delete").forEach(btn => {
    btn.onclick = async () => {
      if (!confirm("Delete this product?")) return;
      const id = btn.dataset.id;
      const res = await fetch("/api/products/" + id, { method: "DELETE" });
      const json = await res.json();
      if (res.ok) {
        alert("Deleted");
        loadProducts();
      } else alert(json.error || "Failed");
    };
  });

  document.querySelectorAll(".edit").forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.id;
      const p = products.find(x => x.id === id);
      if (!p) return alert("Product not found");
      const name = prompt("Name", p.name);
      if (name === null) return;
      const price = prompt("Price", p.price);
      if (price === null) return;
      const category = prompt("Category", p.category);
      const description = prompt("Description", p.description);
      // Simple text update (no image)
      const res = await fetch("/api/products/" + id, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, price, category, description })
      });
      if (res.ok) {
        alert("Updated");
        loadProducts();
      } else {
        const j = await res.json();
        alert(j.error || "Failed");
      }
    };
  });
}

loadProducts();