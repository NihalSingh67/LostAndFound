document.addEventListener("DOMContentLoaded", () => {
    checkLoginStatus(); 

    // Find the grids
    const lostItemsGrid = document.getElementById("lost-items-grid");
    const marketItemsGrid = document.getElementById("market-items-grid");
    const dashboardGrid = document.getElementById("my-items-grid");

    // Load data based on which page we are currently on
    if (lostItemsGrid) loadLostItems();
    if (marketItemsGrid) loadMarketItems();
    if (dashboardGrid) loadMyDashboard();

    // Form Listeners
    const reportForm = document.getElementById("report-lost-item-form");
    const signupForm = document.getElementById("signup-form");
    const loginForm = document.getElementById("login-form");
    const sellForm = document.getElementById("sell-item-form");
    
    if (reportForm) reportForm.addEventListener("submit", handleReportSubmit);
    if (signupForm) signupForm.addEventListener("submit", handleSignupSubmit);
    if (loginForm) loginForm.addEventListener("submit", handleLoginSubmit);
    if (sellForm) sellForm.addEventListener("submit", handleSellItemSubmit);

    // Toggle Form Button
    const toggleBtn = document.getElementById("toggle-form-btn");
    if (toggleBtn) {
        toggleBtn.addEventListener("click", () => {
            const formContainer = document.querySelector(".form-toggle-container");
            formContainer.classList.toggle("open");
        });
    }
});

// --- DASHBOARD LOGIC ---
async function loadMyDashboard() {
    const grid = document.getElementById('my-items-grid');
    if (!grid) return;

    try {
        const res = await fetch('/api/my-items', {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        const data = await res.json();
        
        grid.innerHTML = '';
        const allItems = [...(data.lost || []), ...(data.market || [])];

        if (allItems.length === 0) {
            grid.innerHTML = '<p class="text-muted">You haven\'t posted any items yet.</p>';
            return;
        }

        allItems.forEach(item => {
            const type = item.item_id ? 'lost' : 'market';
            const id = item.item_id || item.market_id;
            
            const card = document.createElement('div');
            card.className = 'item-card';
            card.innerHTML = `
                <img src="${item.image_url || '/images/logo.jpg'}" alt="${item.item_name}">
                <div class="item-card-content">
                    <span class="badge">${type.toUpperCase()}</span>
                    <h3>${item.item_name}</h3>
                    <p>${item.description || 'No description'}</p>
                    <button class="button btn-danger" onclick="deleteItem('${type}', ${id})">Remove Listing</button>
                </div>
            `;
            grid.appendChild(card);
        });
    } catch (e) { grid.innerHTML = '<p>Error loading your items.</p>'; }
}

async function deleteItem(type, id) {
    if (!confirm("Remove this listing permanently?")) return;
    try {
        const res = await fetch(`/api/items/${type}/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        if (res.ok) {
            alert("Item removed.");
            loadMyDashboard();
        } else { alert("Could not delete item."); }
    } catch (e) { console.error(e); }
}

// --- ITEM FEED LOGIC ---
async function loadLostItems() {
    const grid = document.getElementById("lost-items-grid");
    if (!grid) return;
    try {
        const response = await fetch("/api/lost-items", { headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` } });
        const items = await response.json();

        if (items.length === 0) {
            grid.innerHTML = "<p>No lost items have been reported yet.</p>";
            return;
        }

        grid.innerHTML = ""; 
        items.forEach(item => {
            const card = document.createElement("div");
            card.className = "item-card";
            card.innerHTML = `
                <img src="${item.image_url || '/images/logo.jpg'}" alt="${item.item_name}">
                <div class="item-card-content">
                    <h3>${item.item_name}</h3>
                    <p><strong>Found at:</strong> ${item.location_found}</p>
                    <p>${item.description || 'No description provided.'}</p>
                    <p><strong>Contact to Claim:</strong> <span class="contact-info">${item.contact_info}</span></p>
                    <button class="button claim-item-btn" data-item-id="${item.item_id}">Claim This Item</button>
                </div>
            `;
            grid.appendChild(card);

            const claimButton = card.querySelector('.claim-item-btn');
            if (claimButton) claimButton.addEventListener('click', handleClaimItem);
        });
    } catch (error) { grid.innerHTML = "<p>Could not load items.</p>"; }
}

async function loadMarketItems() {
    const grid = document.getElementById("market-items-grid");
    if (!grid) return;
    try {
        const response = await fetch("/api/market-items", { headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` } });
        const items = await response.json();

        if (items.length === 0) {
            grid.innerHTML = "<p>No items are for sale right now.</p>";
            return;
        }

        grid.innerHTML = ""; 
        items.forEach(item => {
            const card = document.createElement("div");
            card.className = "item-card";
            card.innerHTML = `
                <img src="${item.image_url || '/images/logo.jpg'}" alt="${item.item_name}">
                <div class="item-card-content">
                    <h3>${item.item_name}</h3>
                    <div class="price">Rs ${parseFloat(item.price).toFixed(2)}</div>
                    <p>${item.description || 'No description provided.'}</p>
                    <p><strong>Contact to Buy:</strong> <span class="contact-info">${item.contact_email}</span></p>
                </div>
            `;
            grid.appendChild(card);
        });
    } catch (error) { grid.innerHTML = "<p>Could not load items.</p>"; }
}

// --- FORM SUBMISSIONS ---
async function handleSellItemSubmit(event) {
    event.preventDefault();
    const form = event.target;
    const messageElement = document.getElementById("form-message");
    showMessage(messageElement, "Posting item...", "normal");
    try {
        const response = await fetch("/api/market-items", {
            method: "POST", body: new FormData(form),
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        if (response.ok) {
            showMessage(messageElement, "Item posted successfully!", "success");
            form.reset();
            loadMarketItems(); 
        } else { showMessage(messageElement, "Submission failed", "error"); }
    } catch (error) { showMessage(messageElement, "Error occurred", "error"); }
}

async function handleReportSubmit(event) {
    event.preventDefault(); 
    const form = event.target;
    const messageElement = document.getElementById("form-message");
    showMessage(messageElement, "Submitting...", "normal");
    try {
        const response = await fetch("/api/lost-items", {
            method: "POST", body: new FormData(form),
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        if (response.ok) {
            showMessage(messageElement, "Item reported!", "success");
            form.reset();
            loadLostItems(); 
        } else { showMessage(messageElement, "Submission failed", "error"); }
    } catch (e) { showMessage(messageElement, "Error occurred", "error"); }
}

async function handleSignupSubmit(event) {
    event.preventDefault();
    const messageElement = document.getElementById("form-message");
    const email = document.getElementById("signup-email").value;
    const password = document.getElementById("signup-password").value;
    const confirmPassword = document.getElementById("signup-confirm-password").value;

    if (password !== confirmPassword) { showMessage(messageElement, "Passwords do not match!", "error"); return; }
    try {
        const response = await fetch("/api/signup", {
            method: "POST", headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });
        if (response.ok) window.location.href = "/login.html";
        else { const err = await response.json(); showMessage(messageElement, err.message, "error"); }
    } catch (e) { showMessage(messageElement, "Error occurred", "error"); }
}

async function handleLoginSubmit(event) {
    event.preventDefault();
    const messageElement = document.getElementById("form-message");
    const email = document.getElementById("login-email").value;
    const password = document.getElementById("login-password").value;
    try {
        const response = await fetch("/api/login", {
            method: "POST", headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });
        if (response.ok) {
            const data = await response.json();
            localStorage.setItem("token", data.token); 
            window.location.href = "/"; 
        } else { showMessage(messageElement, "Invalid credentials", "error"); }
    } catch (e) { showMessage(messageElement, "Error occurred", "error"); }
}

// --- UTILS ---
function showMessage(element, message, type = "normal") {
    if (!element) return;
    element.textContent = message;
    element.className = `form-message ${type}`;
}

function checkLoginStatus() {
    const token = localStorage.getItem("token");
    const navLinks = document.querySelector(".nav-links");

    if (navLinks) { 
        if (token) {
           navLinks.innerHTML = `
                <a href="/lost.html">Lost & Found</a>
                <a href="/market.html">Buy & Sell</a>
                <a href="/dashboard.html">My Dashboard</a>
                <a href="#" id="logout-btn" class="button">Logout</a>
            `;
            document.getElementById("logout-btn").addEventListener("click", () => {
                localStorage.removeItem("token");
                window.location.replace("/login.html");
            });
        } else {
            navLinks.innerHTML = `
                <a href="/lost.html">Lost & Found</a>
                <a href="/market.html">Buy & Sell</a>
                <a href="/login.html">Login</a>
                <a href="/signup.html" class="button">Sign Up</a>
            `;
        }
    }
}

async function handleClaimItem(event) {
    const itemId = event.target.dataset.itemId; 
    if (!confirm("Claim this item?")) return;
    try {
        const response = await fetch(`/api/lost-items/${itemId}/claim`, {
            method: "PUT", 
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        if (response.ok) loadLostItems();
    } catch (e) { alert("Error claiming item"); }
}