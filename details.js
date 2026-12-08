document.addEventListener('DOMContentLoaded', () => {
    let data = null;
    try { data = JSON.parse(localStorage.getItem('productDetail') || 'null'); }
    catch (error) { data = null; }
    if (!data) {
        document.querySelector('.product-details').innerHTML = `
            <div style="margin-top: 40px; text-align:center;padding:50px;">
                <h2>Product not found</h2>
                <p><a href="shop.html" style="color:#000;font-weight:bold;">Go to Shop</a></p>
            </div>`;
        return;
    }

    // Use the latest product record when available so price and stock stay current.
    const products = getProducts();
    let currentProduct = products.find(product => String(product.id) === String(data.id)) ||
        products.find(product => product.name?.toLowerCase() === data.name?.toLowerCase());
    let product = currentProduct || data;
    const currentStock = Number(product.stock) || 0;
    const sizeOptions = Array.isArray(product.sizeOptions) ? product.sizeOptions.filter(option =>
        option && String(option.label || '').trim() && Number.isFinite(Number(option.price)) && Number(option.price) > 0
    ) : [];
    const defaultSize = String(product.size || data.size || '').trim();
    const defaultPrice = Number(product.price ?? data.price);
    if (sizeOptions.length && defaultSize && Number.isFinite(defaultPrice) && defaultPrice > 0 &&
        !sizeOptions.some(option => String(option.label).trim().toLowerCase() === defaultSize.toLowerCase())) {
        sizeOptions.unshift({ label: defaultSize, price: defaultPrice });
    }
    let selectedOption = sizeOptions[0] || null;
    const categoryNames = {
        oil: 'Cooking oil', flour: 'Flour & grains', beverages: 'Beverages',
        personal: 'Personal care', herbs: 'Herbs', spices: 'Spices', others: 'Household & pantry'
    };
    const category = categoryNames[String(product.category || '').toLowerCase()] ||
        (product.category ? product.category.charAt(0).toUpperCase() + product.category.slice(1) : 'Everyday essentials');
    const productName = String(product.name || data.name || '').toLowerCase();
    let goodToKnow = 'Check the product packaging for usage and care instructions.';
    if (productName.includes('rina') || productName.includes('cooking oil')) {
        goodToKnow = 'A versatile choice for frying, baking, and everyday meal preparation.';
    } else if (productName.includes('daawat') || productName.includes('rice')) {
        goodToKnow = 'Pairs well with stews, vegetables, and a variety of family meals.';
    } else if (productName.includes('maize flour')) {
        goodToKnow = 'Use it to prepare ugali and other maize-based home-cooked meals.';
    } else if (productName.includes('atta') || productName.includes('wheat flour')) {
        goodToKnow = 'Suitable for chapatis, mandazi, and other wheat-based recipes.';
    } else if (productName.includes('cocoa')) {
        goodToKnow = 'Add it to drinks or baking when you want a rich chocolate flavour.';
    } else if (productName.includes('coca cola') || productName.includes('sprite')) {
        goodToKnow = 'Serve chilled as a refreshing drink with meals or at gatherings.';
    } else if (productName.includes('colgate')) {
        goodToKnow = 'For everyday oral care; follow the directions on the product packaging.';
    } else if (productName.includes('bread')) {
        goodToKnow = 'Enjoy it for breakfast, sandwiches, or a quick snack.';
    } else if (productName.includes('sugar')) {
        goodToKnow = 'Use to sweeten tea and coffee or in baking and everyday recipes.';
    } else if (productName.includes('soap')) {
        goodToKnow = 'A household cleaning essential; follow the instructions on the pack.';
    } else if (productName.includes('matchbox')) {
        goodToKnow = 'Keep safely stored and follow the safety directions on the packaging.';
    }

    const detailImage = document.getElementById('detail-img');
    detailImage.src = product.image || data.image || '';
    detailImage.alt = product.name || data.name || 'Product image';
    document.getElementById('detail-name').textContent = product.name || data.name || 'Product';
    document.getElementById('detail-category').textContent = category;
    document.getElementById('detail-category-fact').textContent = category;
    document.getElementById('detail-size').textContent = product.size || data.size || 'Not specified';
    const sizePicker = document.getElementById('detail-size-picker');
    const sizeOptionsList = document.getElementById('detail-size-options');
    if (sizeOptions.length) {
        sizePicker.hidden = false;
        selectedOption = sizeOptions[0];
        sizeOptionsList.innerHTML = sizeOptions.map((option, index) => {
            const label = String(option.label).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
            return `<button type="button" class="detail-size-option${index === 0 ? ' selected' : ''}" data-size-index="${index}" aria-pressed="${index === 0}">
                <span>${label}</span><strong>KSH ${Number(option.price).toLocaleString('en-KE')}</strong>
            </button>`;
        }).join('');
        sizeOptionsList.addEventListener('click', event => {
            const button = event.target.closest('[data-size-index]');
            if (!button) return;
            selectedOption = sizeOptions[Number(button.dataset.sizeIndex)] || sizeOptions[0];
            sizeOptionsList.querySelectorAll('.detail-size-option').forEach(optionButton => {
                const isSelected = optionButton === button;
                optionButton.classList.toggle('selected', isSelected);
                optionButton.setAttribute('aria-pressed', String(isSelected));
            });
            document.getElementById('detail-price').textContent = `KSH ${Number(selectedOption.price).toLocaleString('en-KE')}`;
            document.getElementById('detail-size').textContent = selectedOption.label;
        });
    } else {
        sizePicker.hidden = true;
        sizeOptionsList.innerHTML = '';
    }
    document.getElementById('detail-availability').textContent = currentStock > 0 ? 'In stock' : 'Out of stock';
    document.getElementById('detail-use').textContent = goodToKnow;
    
    const stockEl = document.getElementById('detail-stock');
    if (currentStock > 0) {
        stockEl.textContent = currentStock + ' In Stock';
        stockEl.style.color = 'green';
    } else {
        stockEl.textContent = 'Out of Stock';
        stockEl.style.color = 'red';
    }
    
    const price = Number(product.price ?? data.price);
    document.getElementById('detail-price').textContent = 'KSH ' + (Number.isFinite(price) ? price.toLocaleString('en-KE') : 'Price unavailable');
    if (selectedOption) document.getElementById('detail-price').textContent = `KSH ${Number(selectedOption.price).toLocaleString('en-KE')}`;
    const regularPriceEl = document.getElementById('detail-regular-price');
    if (regularPriceEl) {
        regularPriceEl.hidden = !product.offerPrice;
        regularPriceEl.textContent = product.offerPrice ? `Regular price: KSH ${Number(product.regularPrice).toLocaleString('en-KE')}` : '';
    }

    document.getElementById('detail-desc').textContent = product.description || 'Product details are currently unavailable.';

    const quantityInput = document.getElementById('detail-quantity');
    quantityInput.max = String(Math.max(1, Math.min(99, currentStock || 99)));
    const addBtn = document.getElementById('detail-add');
    addBtn.disabled = currentStock <= 0;
    addBtn.textContent = currentStock > 0 ? 'Add To Cart' : 'Out of Stock';
    addBtn.style.background = currentStock > 0 ? 'black' : '#ccc';
    addBtn.style.cursor = currentStock > 0 ? 'pointer' : 'not-allowed';
    
    addBtn.onclick = () => {
        if (currentStock <= 0 || !currentProduct || !window.EasyMart?.addToCart) return;
        const quantity = Math.max(1, Math.min(99, Number.parseInt(quantityInput.value, 10) || 1));
        quantityInput.value = String(quantity);
        const selected = selectedOption ? { size: selectedOption.label, price: Number(selectedOption.price) } : null;
        if (!window.EasyMart.addToCart(currentProduct, quantity, selected)) return;

        addBtn.textContent = 'Added ✓';
        addBtn.style.background = 'green';
        setTimeout(() => {
            if (!addBtn.isConnected) return;
            addBtn.textContent = currentStock > 0 ? 'Add To Cart' : 'Out of Stock';
            addBtn.style.background = currentStock > 0 ? 'black' : '#ccc';
        }, 1200);
    };

    const ratingsKey = `easymartRatings:${product.id}`;
    const ratingStars = document.getElementById('detail-rating-stars');
    const ratingSummary = document.getElementById('detail-rating-summary');
    let savedRating = 0;
    try { savedRating = Number(localStorage.getItem(ratingsKey)) || 0; } catch (error) { savedRating = 0; }
    const renderRating = () => {
        ratingStars.innerHTML = [1, 2, 3, 4, 5].map(value =>
            `<button type="button" class="rating-star${value <= savedRating ? ' selected' : ''}" data-rating="${value}" aria-label="Rate ${value} out of 5 stars" aria-pressed="${value === savedRating}"><i class="fas fa-star" aria-hidden="true"></i></button>`
        ).join('');
        ratingSummary.textContent = savedRating ? `Your rating: ${savedRating} out of 5` : 'Select a star to leave your rating.';
    };
    renderRating();
    ratingStars.addEventListener('click', event => {
        const button = event.target.closest('[data-rating]');
        if (!button) return;
        savedRating = Number(button.dataset.rating);
        try { localStorage.setItem(ratingsKey, String(savedRating)); } catch (error) { /* Rating remains visible for this page. */ }
        renderRating();
    });

    window.addEventListener('products:updated', () => {
        const latest = getProducts().find(item => String(item.id) === String(data.id));
        if (!latest) return;
        currentProduct = latest;
        product = latest;
        const latestPrice = Number(latest.price);
        document.getElementById('detail-price').textContent = 'KSH ' + (Number.isFinite(latestPrice) ? latestPrice.toLocaleString('en-KE') : 'Price unavailable');
        const regularPriceEl = document.getElementById('detail-regular-price');
        if (regularPriceEl) {
            regularPriceEl.hidden = !latest.offerPrice;
            regularPriceEl.textContent = latest.offerPrice ? `Regular price: KSH ${Number(latest.regularPrice).toLocaleString('en-KE')}` : '';
        }
    });
});