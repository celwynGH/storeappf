/* All JS remains exactly the same as your original code */
    let inventory = JSON.parse(localStorage.getItem('pos_v3_inventory')) || [];
    let cart = [];
    let sales = JSON.parse(localStorage.getItem('pos_v3_sales')) || [];
    let isAdmin = false;
    let currentFilter = 'All';
    let currentEditIndex = null;

    function init() {
        updateDate();
        renderTabs();
        renderInventory();
        setInterval(updateDate, 1000);
    }

    function updateDate() { document.getElementById('currentDate').innerText = new Date().toLocaleString(); }
    function updateCashier() { document.getElementById('displayCashier').innerText = document.getElementById('cashierInput').value; }

    function loginAdmin() {
        const pass = prompt("Enter Admin Password:");
        if (pass === "admin123") {
            isAdmin = true;
            document.body.classList.add('admin-mode');
            document.getElementById('adminTools').style.display = 'block';
            document.getElementById('adminLoginBtn').innerText = "🔓 Admin Active";
            renderInventory();
        } else { alert("Incorrect Password"); }
    }

    function addNewItem() {
        const name = document.getElementById('newName').value;
        const price = parseFloat(document.getElementById('newPrice').value);
        const stock = parseInt(document.getElementById('newStock').value) || 0;
        const category = document.getElementById('newCat').value || 'General';
        const imgInput = document.getElementById('newImg');
        if (!name || isNaN(price)) return alert("Fill Name and Price");

        const reader = new FileReader();
        const saveItem = (imgData) => {
            inventory.push({ name, price, stock, category, img: imgData });
            saveData();
            resetInputs();
        };
        if (imgInput.files[0]) { reader.onload = (e) => saveItem(e.target.result); reader.readAsDataURL(imgInput.files[0]); }
        else { saveItem('https://via.placeholder.com/100?text=No+Image'); }
    }

    function renderInventory() {
        const term = document.getElementById('searchBar').value.toLowerCase();
        const grid = document.getElementById('itemGrid');
        const filtered = inventory.filter(i => (currentFilter === 'All' || i.category === currentFilter) && i.name.toLowerCase().includes(term));
        grid.innerHTML = filtered.map((item) => {
            const actualIndex = inventory.indexOf(item);
            return `<div class="card">
                <div class="admin-controls">
                    <button class="mini-btn btn-danger" onclick="deleteItem(${actualIndex})">✕</button>
                    <button class="mini-btn btn-secondary" onclick="openEdit(${actualIndex})">✎</button>
                </div>
                <div onclick="addToCart(${actualIndex})">
                    <img src="${item.img}">
                    <div class="card-cat">${item.category}</div>
                    <div><strong>${item.name}</strong></div>
                    <div style="color:var(--success); font-weight:bold;">₱${item.price.toFixed(2)}</div>
                    <div style="font-size:0.75em; color:${item.stock < 5 ? 'red' : '#666'}">Stock: ${item.stock}</div>
                </div>
            </div>`}).join('');
    }

    function renderTabs() {
        const categories = ['All', ...new Set(inventory.map(i => i.category))];
        document.getElementById('categoryTabs').innerHTML = categories.map(cat => `<div class="tab ${currentFilter === cat ? 'active' : ''}" onclick="setFilter('${cat}')">${cat}</div>`).join('');
    }

    function setFilter(cat) { currentFilter = cat; renderTabs(); renderInventory(); }

    function addToCart(index) {
        const item = inventory[index];
        if (item.stock <= 0) return alert("Out of Stock!");
        item.stock--;
        const cartItem = cart.find(c => c.name === item.name);
        if (cartItem) cartItem.qty++;
        else cart.push({ ...item, qty: 1, originalIndex: index });
        renderCart(); renderInventory();
    }

    function changeQty(index, delta) {
        const cartItem = cart[index];
        const invItem = inventory[cartItem.originalIndex];
        if (delta > 0) { if (invItem.stock > 0) { invItem.stock--; cartItem.qty++; } else alert("No stock"); }
        else { invItem.stock++; cartItem.qty--; if (cartItem.qty <= 0) cart.splice(index, 1); }
        renderCart(); renderInventory();
    }

    function renderCart() {
        const cartDiv = document.getElementById('cartItems');
        cartDiv.innerHTML = cart.map((item, i) => `<div class="line-item">
            <div>${item.name}</div>
            <div class="qty-controls"><button class="qty-btn" onclick="changeQty(${i}, -1)">-</button><span>${item.qty}</span><button class="qty-btn" onclick="changeQty(${i}, 1)">+</button></div>
            <div style="text-align:right">₱${(item.price * item.qty).toFixed(2)}</div>
        </div>`).join('');
        const total = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
        document.getElementById('grandTotal').innerText = total.toFixed(2);
        calculateChange();
    }

    function calculateChange() {
        const total = parseFloat(document.getElementById('grandTotal').innerText);
        const tendered = parseFloat(document.getElementById('cashTendered').value) || 0;
        const change = tendered - total;
        document.getElementById('changeAmount').innerText = change >= 0 ? change.toFixed(2) : "0.00";
    }

    async function sendToGoogleSheets(saleRecord) {
        const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbzpH6tfSTjTiZM286y6LLSWIz392X4Kd1GSqU2K-Yg6Go5AeDpntg1b0p0qTGmzBk38/exec"; 
        const payload = {
            date: saleRecord.date,
            items: saleRecord.items.map(i => `${i.name} (x${i.qty})`).join(", "),
            total: saleRecord.total
        };
        try {
            await fetch(WEB_APP_URL, {
                method: "POST",
                mode: "no-cors", 
                cache: "no-cache",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
        } catch (error) { console.error("Sync Error:", error); }
    }

    function processSale() {
        if (cart.length === 0) return alert("Cart is empty");
        const total = parseFloat(document.getElementById('grandTotal').innerText);
        const tendered = parseFloat(document.getElementById('cashTendered').value) || 0;
        if (tendered < total) return alert("Insufficient cash!");

        const saleRecord = {
            id: Date.now(),
            date: new Date().toLocaleString(),
            items: [...cart],
            total: total
        };

        sales.push(saleRecord);
        localStorage.setItem('pos_v3_sales', JSON.stringify(sales));
        sendToGoogleSheets(saleRecord);
        window.print();
        cart = [];
        document.getElementById('cashTendered').value = '';
        renderCart();
        saveData();
    }

    function clearCart() {
        cart.forEach(item => { inventory[item.originalIndex].stock += item.qty; });
        cart = []; renderCart(); renderInventory();
    }

    function deleteItem(index) { if (confirm("Delete?")) { inventory.splice(index, 1); saveData(); } }
    function openEdit(index) {
        currentEditIndex = index;
        const item = inventory[index];
        document.getElementById('editName').value = item.name;
        document.getElementById('editPrice').value = item.price;
        document.getElementById('editCategory').value = item.category;
        document.getElementById('editStock').value = item.stock;
        document.getElementById('editModal').style.display = 'flex';
    }
    function saveEdit() {
        const item = inventory[currentEditIndex];
        item.name = document.getElementById('editName').value;
        item.price = parseFloat(document.getElementById('editPrice').value);
        item.category = document.getElementById('editCategory').value;
        item.stock = parseInt(document.getElementById('editStock').value);
        saveData(); closeEdit();
    }
    function closeEdit() { document.getElementById('editModal').style.display = 'none'; currentEditIndex = null; }
    function saveData() { localStorage.setItem('pos_v3_inventory', JSON.stringify(inventory)); renderTabs(); renderInventory(); }
    function resetInputs() { document.getElementById('newName').value = ''; document.getElementById('newPrice').value = ''; document.getElementById('newCat').value = ''; document.getElementById('newImg').value = ''; }
    function exportData() {
        const blob = new Blob([JSON.stringify(inventory)], {type: 'application/json'});
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `pos_backup.json`; a.click();
    }
    function importData(e) {
        const reader = new FileReader();
        reader.onload = (event) => { inventory = JSON.parse(event.target.result); saveData(); };
        reader.readAsText(e.target.files[0]);
    }
    function viewSales() { console.table(sales); alert(`Sales recorded: ${sales.length}.`); }

    init();