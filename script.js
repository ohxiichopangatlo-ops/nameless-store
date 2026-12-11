
let products = [];
let cart = [];
let selectedCategory = "All Products";
let currentOrderText = "";
let adminCategories = [];
let editingProductId = null;

const peso = amount => "₱" + Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

const db = window.supabaseClient;

const productGrid = document.getElementById("productGrid");
const categoriesContainer = document.getElementById("categories");
const cartPanel = document.getElementById("cartPanel");
const overlay = document.getElementById("overlay");
const checkoutModal = document.getElementById("checkoutModal");
const confirmationModal = document.getElementById("confirmationModal");

function message(elementId, text, isError = false) {
    const element = document.getElementById(elementId);
    if (!element) return;
    element.textContent = text;
    element.style.color = isError ? "#ff7777" : "#aaa";
}

// ----------------------------------------
// STOREFRONT
// ----------------------------------------

async function loadProductsFromSupabase() {
    if (!db) {
        productGrid.innerHTML = '<div class="empty-state">Supabase is not connected. Check supabase-config.js.</div>';
        return;
    }

    productGrid.innerHTML = '<div class="empty-state">Loading products...</div>';

    const { data, error } = await db
        .from("products")
        .select("id, name, description, price, image_url, stock, category:categories(name)")
        .eq("is_active", true)
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Product loading error:", error);
        productGrid.innerHTML = '<div class="empty-state">Could not load products. Check the browser console.</div>';
        return;
    }

    products = (data || []).map(product => ({
        id: product.id,
        name: product.name,
        category: product.category?.name || "Other",
        price: Number(product.price) || 0,
        stock: Number(product.stock) || 0,
        description: product.description || "",
        image: product.image_url || "https://placehold.co/600x600/242424/ffffff?text=Product"
    }));

    renderCategories();
    renderProducts();
    renderCart();
}

function renderCategories() {
    const categories = [
        "All Products",
        ...new Set(products.map(product => product.category))
    ];

    categoriesContainer.innerHTML = "";

    categories.forEach(category => {
        const button = document.createElement("button");
        button.className = "category-button";
        button.textContent = category;

        if (category === selectedCategory) {
            button.classList.add("active");
        }

        button.addEventListener("click", () => {
            selectedCategory = category;
            renderCategories();
            renderProducts();
        });

        categoriesContainer.appendChild(button);
    });
}

function renderProducts() {
    const filtered = selectedCategory === "All Products"
        ? products
        : products.filter(product => product.category === selectedCategory);

    productGrid.innerHTML = "";
    document.getElementById("productCount").textContent = `${filtered.length} products`;

    if (!filtered.length) {
        productGrid.innerHTML = '<div class="empty-state">No products available yet.</div>';
        return;
    }

    filtered.forEach(product => {
        const card = document.createElement("article");
        card.className = "product-card";

        const image = document.createElement("img");
        image.className = "product-image";
        image.src = product.image;
        image.alt = product.name;
        image.loading = "lazy";

        const info = document.createElement("div");
        info.className = "product-info";

        const category = document.createElement("p");
        category.className = "product-category";
        category.textContent = product.category;

        const name = document.createElement("h3");
        name.textContent = product.name;

        const description = document.createElement("p");
        description.className = "product-description";
        description.textContent = product.description;

        const stock = document.createElement("p");
        stock.className = "stock";
        stock.textContent = product.stock > 0
            ? `${product.stock} available`
            : "Sold out";

        const bottom = document.createElement("div");
        bottom.className = "product-bottom";

        const price = document.createElement("span");
        price.className = "product-price";
        price.textContent = peso(product.price);

        const add = document.createElement("button");
        add.className = "add-button";
        add.textContent = product.stock > 0 ? "ADD TO ORDER" : "SOLD OUT";
        add.disabled = product.stock <= 0;
        add.addEventListener("click", () => addToCart(product.id));

        bottom.append(price, add);
        info.append(category, name, description, stock, bottom);
        card.append(image, info);
        productGrid.appendChild(card);
    });
}

// ----------------------------------------
// CART
// ----------------------------------------

function addToCart(id) {
    const product = products.find(p => p.id === id);
    if (!product || product.stock <= 0) return;

    const existing = cart.find(item => item.id === id);

    if (existing) {
        if (existing.quantity >= product.stock) {
            alert("You have reached the available stock.");
            return;
        }
        existing.quantity++;
    } else {
        cart.push({ id, quantity: 1 });
    }

    renderCart();
    openCart();
}

function changeQuantity(id, amount) {
    const item = cart.find(item => item.id === id);
    const product = products.find(p => p.id === id);
    if (!item || !product) return;

    const next = item.quantity + amount;

    if (next <= 0) {
        cart = cart.filter(item => item.id !== id);
    } else if (next <= product.stock) {
        item.quantity = next;
    } else {
        alert("Not enough stock available.");
    }

    renderCart();
}

function removeItem(id) {
    cart = cart.filter(item => item.id !== id);
    renderCart();
}

function getTotal() {
    return cart.reduce((total, item) => {
        const product = products.find(p => p.id === item.id);
        return total + (product ? product.price * item.quantity : 0);
    }, 0);
}

function renderCart() {
    const container = document.getElementById("cartItems");
    if (!container) return;

    container.innerHTML = "";

    document.getElementById("cartCount").textContent =
        cart.reduce((sum, item) => sum + item.quantity, 0);

    if (!cart.length) {
        container.innerHTML = '<div class="empty-state">Your order is currently empty.</div>';
    }

    cart.forEach(item => {
        const product = products.find(p => p.id === item.id);
        if (!product) return;

        const row = document.createElement("div");
        row.className = "cart-item";

        const img = document.createElement("img");
        img.src = product.image;
        img.alt = product.name;

        const info = document.createElement("div");
        info.className = "cart-item-info";

        const name = document.createElement("h4");
        name.textContent = product.name;

        const price = document.createElement("p");
        price.textContent = peso(product.price) + " each";

        const controls = document.createElement("div");
        controls.className = "quantity-controls";

        const minus = document.createElement("button");
        minus.textContent = "−";
        minus.addEventListener("click", () => changeQuantity(item.id, -1));

        const quantity = document.createElement("span");
        quantity.textContent = item.quantity;

        const plus = document.createElement("button");
        plus.textContent = "+";
        plus.addEventListener("click", () => changeQuantity(item.id, 1));

        const remove = document.createElement("button");
        remove.textContent = "Remove";
        remove.className = "remove-button";
        remove.addEventListener("click", () => removeItem(item.id));

        controls.append(minus, quantity, plus, remove);
        info.append(name, price, controls);
        row.append(img, info);
        container.appendChild(row);
    });

    document.getElementById("cartTotal").textContent = peso(getTotal());
    document.getElementById("continueButton").disabled = cart.length === 0;
}

function openCart() {
    cartPanel.classList.add("show");
    overlay.classList.add("show");
}

function closeCart() {
    cartPanel.classList.remove("show");
    overlay.classList.remove("show");
}

// ----------------------------------------
// CHECKOUT
// ----------------------------------------

function openCheckout() {
    if (!cart.length) return;

    closeCart();
    renderCheckoutSummary();
    checkoutModal.classList.add("show");
}

function renderCheckoutSummary() {
    const container = document.getElementById("checkoutItems");
    container.innerHTML = "";

    cart.forEach(item => {
        const product = products.find(p => p.id === item.id);
        if (!product) return;

        const line = document.createElement("div");
        line.className = "summary-item";

        const label = document.createElement("span");
        label.textContent = `${product.name} × ${item.quantity}`;

        const amount = document.createElement("strong");
        amount.textContent = peso(product.price * item.quantity);

        line.append(label, amount);
        container.appendChild(line);
    });

    document.getElementById("checkoutTotal").textContent = peso(getTotal());
}

function generateOrder(data) {
    const lines = [
        "NAMELESS STORE. - WHOLESALE ORDER",
        "--------------------------------",
        "",
        "CUSTOMER INFORMATION",
        `Name: ${data.name}`,
        `Contact: ${data.phone}`,
        `Address: ${data.address}`,
        `City/Municipality: ${data.city}`,
        `Province: ${data.province}`,
        `Postal Code: ${data.postal}`,
        `Instructions: ${data.instructions || "None"}`,
        "",
        "ORDER DETAILS",
        "--------------------------------"
    ];

    cart.forEach(item => {
        const product = products.find(p => p.id === item.id);
        if (!product) return;

        lines.push(
            product.name,
            `Quantity: ${item.quantity}`,
            `Unit price: ${peso(product.price)}`,
            `Subtotal: ${peso(product.price * item.quantity)}`,
            ""
        );
    });

    lines.push(
        "--------------------------------",
        `TOTAL: ${peso(getTotal())}`,
        "--------------------------------",
        "",
        "Please confirm my wholesale order."
    );

    return lines.join("\n");
}

document.getElementById("checkoutForm").addEventListener("submit", event => {
    event.preventDefault();
    if (!cart.length) return;

    const data = Object.fromEntries(new FormData(event.target).entries());

    for (const item of cart) {
        const product = products.find(p => p.id === item.id);
        if (!product || item.quantity > product.stock) {
            alert("A product's available stock has changed. Please review your order.");
            return;
        }
    }

    currentOrderText = generateOrder(data);
    document.getElementById("confirmationDetails").textContent = currentOrderText;

    checkoutModal.classList.remove("show");
    confirmationModal.classList.add("show");
});

document.getElementById("copyOrder").addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(currentOrderText);
        document.getElementById("copyOrder").textContent = "COPIED!";
    } catch {
        alert("Copying failed. Please select and copy the order text manually.");
    }
});

// UPDATED FINISH ORDER FUNCTION
document.getElementById("finishOrder").addEventListener("click", () => {
    window.print();

    confirmationModal.classList.remove("show");
    checkoutModal.classList.remove("show");

    document.getElementById("checkoutForm").reset();

    cart = [];
    renderCart();

    currentOrderText = "";

    document.getElementById("copyOrder").textContent = "COPY ORDER";
});

// ----------------------------------------
// ADMIN LOGIN AND ACCESS
// ----------------------------------------

function showAdminDashboard() {
    document.getElementById("adminLoginModal").classList.remove("show");
    document.getElementById("adminDashboard").classList.add("show");
}

function hideAdminDashboard() {
    document.getElementById("adminDashboard").classList.remove("show");
    if (window.location.hash === "#owner-portal") {
        history.replaceState(null, "", window.location.pathname + window.location.search);
    }
}

async function verifyAdmin() {
    if (!db) return false;

    const { data: sessionData, error: sessionError } = await db.auth.getSession();
    if (sessionError || !sessionData.session) return false;

    const { data, error } = await db.rpc("is_admin");

    if (error || data !== true) {
        console.error("Admin verification failed:", error);
        return false;
    }

    return true;
}

async function openAdmin() {
    const isAdmin = await verifyAdmin();

    if (isAdmin) {
        showAdminDashboard();
        await loadAdminData();
    } else {
        document.getElementById("adminLoginModal").classList.add("show");
        message("adminLoginMessage", "");
    }
}

// Private admin entry: your own link ends in #owner-portal
async function checkOwnerPortal() {
    if (window.location.hash !== "#owner-portal") return;

    await openAdmin();
}

window.addEventListener("hashchange", checkOwnerPortal);

// Check the private admin link when the page first opens
checkOwnerPortal();

document.getElementById("adminLoginForm").addEventListener("submit", async event => {
    event.preventDefault();

    if (!db) {
        message("adminLoginMessage", "Supabase is not connected.", true);
        return;
    }

    const email = document.getElementById("adminEmail").value.trim();
    const password = document.getElementById("adminPassword").value;

    message("adminLoginMessage", "Signing in...");

    const { error } = await db.auth.signInWithPassword({ email, password });

    if (error) {
        message("adminLoginMessage", error.message, true);
        return;
    }

    const allowed = await verifyAdmin();

    if (!allowed) {
        await db.auth.signOut();
        message("adminLoginMessage", "This account does not have administrator access.", true);
        return;
    }

    document.getElementById("adminLoginForm").reset();
    showAdminDashboard();
    await loadAdminData();
});

document.getElementById("adminLogout").addEventListener("click", async () => {
    await db.auth.signOut();
    hideAdminDashboard();
    document.getElementById("adminLoginModal").classList.remove("show");
    message("adminMessage", "");
    alert("You have been signed out.");
});

document.getElementById("closeAdminLogin").addEventListener("click", () => {
    document.getElementById("adminLoginModal").classList.remove("show");
});

document.getElementById("closeAdminDashboard").addEventListener("click", hideAdminDashboard);

// Close login modal when clicking outside its content
document.getElementById("adminLoginModal").addEventListener("click", event => {
    if (event.target.id === "adminLoginModal") {
        event.currentTarget.classList.remove("show");
    }
});

// ----------------------------------------
// ADMIN DATA
// ----------------------------------------

async function loadAdminData() {
    message("adminMessage", "Loading dashboard...");

    const allowed = await verifyAdmin();
    if (!allowed) {
        hideAdminDashboard();
        message("adminMessage", "Administrator access could not be verified.", true);
        return;
    }

    await Promise.all([
        loadAdminProducts(),
        loadAdminCategories()
    ]);

    message("adminMessage", "");
}

async function loadAdminProducts() {
    const { data, error } = await db
        .from("products")
        .select("id, name, description, price, image_url, stock, is_active, category_id, category:categories(name)")
        .order("created_at", { ascending: false });

    if (error) {
        console.error(error);
        message("adminMessage", "Could not load products: " + error.message, true);
        return;
    }

    renderAdminProducts(data || []);
}

function renderAdminProducts(items) {
    const container = document.getElementById("adminProductList");
    container.innerHTML = "";

    if (!items.length) {
        container.textContent = "No products added yet.";
        return;
    }

    items.forEach(product => {
        const row = document.createElement("div");
        row.className = "admin-product-row";

        const details = document.createElement("div");
        details.className = "admin-product-details";

        const name = document.createElement("strong");
        name.textContent = product.name;

        const info = document.createElement("p");
        info.textContent =
            `${product.category?.name || "Uncategorized"} · ${peso(product.price)} · Stock: ${product.stock} · ${product.is_active ? "Published" : "Hidden"}`;

        details.append(name, info);

        const actions = document.createElement("div");
        actions.className = "admin-product-actions";

        const edit = document.createElement("button");
        edit.type = "button";
        edit.textContent = "EDIT";
        edit.addEventListener("click", () => startProductEdit(product));

        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "DELETE";
        remove.addEventListener("click", () => deleteProduct(product.id));

        actions.append(edit, remove);
        row.append(details, actions);
        container.appendChild(row);
    });
}

async function loadAdminCategories() {
    const { data, error } = await db
        .from("categories")
        .select("id, name")
        .order("name");

    if (error) {
        console.error(error);
        message("adminMessage", "Could not load categories: " + error.message, true);
        return;
    }

    adminCategories = data || [];
    fillProductCategorySelect();
    renderAdminCategories();
}

function fillProductCategorySelect() {
    const select = document.getElementById("productCategory");
    const previousValue = select.value;

    select.innerHTML = "";

    adminCategories.forEach(category => {
        const option = document.createElement("option");
        option.value = category.id;
        option.textContent = category.name;
        select.appendChild(option);
    });

    if (adminCategories.some(category => category.id === previousValue)) {
        select.value = previousValue;
    }
}

function renderAdminCategories() {
    const container = document.getElementById("adminCategoryList");
    container.innerHTML = "";

    if (!adminCategories.length) {
        container.textContent = "No categories yet.";
        return;
    }

    adminCategories.forEach(category => {
        const row = document.createElement("div");
        row.className = "admin-category-row";

        const name = document.createElement("span");
        name.textContent = category.name;

        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "DELETE";
        remove.addEventListener("click", () => deleteCategory(category.id, category.name));

        row.append(name, remove);
        container.appendChild(row);
    });
}

// ----------------------------------------
// ADD AND EDIT PRODUCTS
// ----------------------------------------

function resetProductForm() {
    editingProductId = null;
    document.getElementById("productForm").reset();
    document.getElementById("editProductId").value = "";
    document.getElementById("currentProductImage").textContent = "";
    document.getElementById("cancelProductEdit").style.display = "none";
    document.getElementById("productForm").querySelector('[type="submit"]').textContent = "ADD PRODUCT";
}

function startProductEdit(product) {
    editingProductId = product.id;

    document.getElementById("editProductId").value = product.id;
    document.getElementById("productName").value = product.name;
    document.getElementById("productDescription").value = product.description || "";
    document.getElementById("productPrice").value = product.price;
    document.getElementById("productStock").value = product.stock;
    document.getElementById("productCategory").value = product.category_id || "";
    document.getElementById("productImage").value = "";
    document.getElementById("currentProductImage").textContent =
        product.image_url ? "Current image: " + product.image_url : "No current image";

    document.getElementById("cancelProductEdit").style.display = "inline-block";
    document.getElementById("productForm").querySelector('[type="submit"]').textContent = "SAVE CHANGES";

    document.getElementById("productForm").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

document.getElementById("newProductButton").addEventListener("click", () => {
    resetProductForm();
    document.getElementById("productName").focus();
});

document.getElementById("cancelProductEdit").addEventListener("click", resetProductForm);

document.getElementById("productForm").addEventListener("submit", async event => {
    event.preventDefault();

    const allowed = await verifyAdmin();
    if (!allowed) {
        message("adminMessage", "Your admin session has expired. Please sign in again.", true);
        hideAdminDashboard();
        return;
    }

    const name = document.getElementById("productName").value.trim();
    const description = document.getElementById("productDescription").value.trim();
    const price = Number(document.getElementById("productPrice").value);
    const stock = Number(document.getElementById("productStock").value);
    const categoryId = document.getElementById("productCategory").value;
    const imageFile = document.getElementById("productImage").files[0];

    if (!name || !categoryId || !Number.isFinite(price) || price < 0 ||
        !Number.isInteger(stock) || stock < 0) {
        message("adminMessage", "Please enter valid product details and choose a category.", true);
        return;
    }

    message("adminMessage", "Saving product...");

    let imageUrl = null;

    if (imageFile) {
        const safeName = imageFile.name.replace(/[^a-zA-Z0-9._-]/g, "-");
        const filePath = `${Date.now()}-${safeName}`;

        const { error: uploadError } = await db.storage
            .from("product-images")
            .upload(filePath, imageFile, {
                contentType: imageFile.type,
                upsert: false
            });

        if (uploadError) {
            message("adminMessage", "Image upload failed: " + uploadError.message, true);
            return;
        }

        const { data: publicData } = db.storage
            .from("product-images")
            .getPublicUrl(filePath);

        imageUrl = publicData.publicUrl;
    }

    const productData = {
        name,
        description,
        price,
        stock,
        category_id: categoryId,
        is_active: true
    };

    if (imageUrl) {
        productData.image_url = imageUrl;
    } else if (!editingProductId) {
        productData.image_url = "https://placehold.co/600x600/242424/ffffff?text=Product";
    }

    let result;

    if (editingProductId) {
        result = await db
            .from("products")
            .update(productData)
            .eq("id", editingProductId);
    } else {
        result = await db
            .from("products")
            .insert(productData);
    }

    if (result.error) {
        message("adminMessage", "Could not save product: " + result.error.message, true);
        return;
    }

    resetProductForm();
    await loadAdminProducts();
    await loadProductsFromSupabase();

    message("adminMessage", "Product saved successfully.");
});

async function deleteProduct(id) {
    if (!confirm("Are you sure you want to delete this product?")) return;

    const allowed = await verifyAdmin();
    if (!allowed) return;

    const { error } = await db
        .from("products")
        .delete()
        .eq("id", id);

    if (error) {
        message("adminMessage", "Could not delete product: " + error.message, true);
        return;
    }

    cart = cart.filter(item => item.id !== id);

    await loadAdminProducts();
    await loadProductsFromSupabase();

    message("adminMessage", "Product deleted.");
}

// ----------------------------------------
// CATEGORY MANAGEMENT
// ----------------------------------------

document.getElementById("categoryForm").addEventListener("submit", async event => {
    event.preventDefault();

    const allowed = await verifyAdmin();
    if (!allowed) return;

    const name = document.getElementById("newCategoryName").value.trim();

    if (!name) {
        message("adminMessage", "Enter a category name.", true);
        return;
    }

    const { error } = await db
        .from("categories")
        .insert({ name });

    if (error) {
        message("adminMessage", "Could not add category: " + error.message, true);
        return;
    }

    event.target.reset();

    await loadAdminCategories();
    await loadProductsFromSupabase();

    message("adminMessage", "Category added successfully.");
});

async function deleteCategory(id, name) {
    if (!confirm(`Delete the category "${name}"? It must not contain products.`)) return;

    const allowed = await verifyAdmin();
    if (!allowed) return;

    const { error } = await db
        .from("categories")
        .delete()
        .eq("id", id);

    if (error) {
        message("adminMessage", "Could not delete category. Remove or reassign its products first. " + error.message, true);
        return;
    }

    await loadAdminCategories();
    await loadProductsFromSupabase();

    message("adminMessage", "Category deleted.");
}

// ----------------------------------------
// PAGE BUTTONS AND STARTUP
// ----------------------------------------

document.getElementById("openCart").addEventListener("click", openCart);
document.getElementById("closeCart").addEventListener("click", closeCart);

document.getElementById("closeCheckout").addEventListener("click", () => {
    checkoutModal.classList.remove("show");
});

document.getElementById("continueButton").addEventListener("click", openCheckout);
overlay.addEventListener("click", closeCart);

document.getElementById("year").textContent = new Date().getFullYear();

renderCart();
loadProductsFromSupabase();
