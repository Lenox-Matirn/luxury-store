// Configuration
const API_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
    ? 'http://localhost:5000' 
    : 'https://your-production-backend-url.onrender.com'; // Replace with your Render URL after deploy

// State
let products = [];
let cart = [];

// DOM Elements
const productGrid = document.getElementById('product-grid');
const cartOverlay = document.getElementById('cart-overlay');
const cartDrawer = document.getElementById('cart-drawer');
const openCartBtn = document.getElementById('open-cart-btn');
const closeCartBtn = document.getElementById('close-cart-btn');
const cartCount = document.getElementById('cart-count');
const cartItemsContainer = document.getElementById('cart-items');
const cartTotalPrice = document.getElementById('cart-total-price');
const filterBtns = document.querySelectorAll('.filter-btn');

// Initialize
async function init() {
    await fetchProducts();
    renderProducts('all');
    setupEventListeners();
    updateCartUI();
}

// Fetch Products from MySQL Backend
async function fetchProducts() {
    try {
        const response = await fetch(`${API_URL}/api/products`);
        if (!response.ok) throw new Error('Failed to fetch products');
        products = await response.json();
    } catch (error) {
        console.error("Error fetching products:", error);
        // Fallback or error message for the user
        if (productGrid) {
            productGrid.innerHTML = '<p class="error-msg">Failed to load products. Is the server running?</p>';
        }
    }
}

// Render Products
function renderProducts(filter) {
    if (!productGrid) return;
    productGrid.innerHTML = '';

    const filteredProducts = filter === 'all'
        ? products
        : products.filter(p => p.category === filter);

    if (filteredProducts.length === 0 && products.length > 0) {
        productGrid.innerHTML = '<p class="no-results">No products found in this category.</p>';
        return;
    }

    filteredProducts.forEach(product => {
        // Scarcity logic
        let scarcityBadge = '';
        if (product.stock === 0) {
            scarcityBadge = '<div class="stock-badge" style="color: #666; background: rgba(255,255,255,0.1);">Sold Out</div>';
        } else if (product.stock < 5) {
            scarcityBadge = `<div class="stock-badge">Only ${product.stock} left!</div>`;
        }

        const card = document.createElement('div');
        card.className = 'product-card';
        card.innerHTML = `
            <div class="product-img-wrapper">
                ${scarcityBadge}
                <img src="${product.image}" alt="${product.title}" class="product-img">
            </div>
            <div class="product-info">
                <div class="product-category">${product.category}'s</div>
                <h3 class="product-title">${product.title}</h3>
                <div class="product-price">KES ${product.price.toLocaleString()}</div>
                <button class="add-to-cart-btn" onclick="addToCart('${product.id}')" ${product.stock === 0 ? 'disabled' : ''}>
                    ${product.stock === 0 ? 'Sold Out' : 'Add to Cart — KES ' + product.price.toLocaleString()}
                </button>
            </div>
        `;
        productGrid.appendChild(card);
    });
}

// Event Listeners
function setupEventListeners() {
    // Cart Toggle
    if (openCartBtn) {
        openCartBtn.addEventListener('click', () => {
            cartOverlay.classList.add('active');
            cartDrawer.classList.add('active');
        });
    }

    if (closeCartBtn) closeCartBtn.addEventListener('click', closeCart);
    if (cartOverlay) cartOverlay.addEventListener('click', closeCart);

    // Filters
    filterBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            filterBtns.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            const filter = e.target.getAttribute('data-filter');
            renderProducts(filter);
        });
    });

    // Newsletter Subscription
    const newsletterForm = document.getElementById('newsletter-form');
    if (newsletterForm) {
        newsletterForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const emailInput = document.getElementById('newsletter-email');
            const subscribeBtn = document.getElementById('subscribe-btn');
            const email = emailInput.value;

            if (!email) return;

            subscribeBtn.disabled = true;
            subscribeBtn.innerText = 'Joining...';

            try {
                const response = await fetch('http://localhost:5000/api/subscribe', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email })
                });

                const data = await response.json();

                if (response.ok) {
                    alert('🎉 Success! You are on the drop list.');
                    emailInput.value = '';
                    subscribeBtn.innerText = 'Joined! ✔️';
                } else {
                    alert(`Error: ${data.error || 'Failed to subscribe'}`);
                    subscribeBtn.disabled = false;
                    subscribeBtn.innerText = 'Subscribe';
                }
            } catch (err) {
                alert('Connection error. Is the backend server running?');
                subscribeBtn.disabled = false;
                subscribeBtn.innerText = 'Subscribe';
            }
        });
    }

    // Navbar Scroll
    window.addEventListener('scroll', () => {
        const nav = document.getElementById('navbar');
        if (!nav) return;
        if (window.scrollY > 50) {
            nav.style.padding = '0';
            nav.style.background = 'rgba(9, 10, 15, 0.95)';
        } else {
            nav.style.padding = '10px 0';
            nav.style.background = 'rgba(9, 10, 15, 0.85)';
        }
    });

    // Checkout
    const checkoutBtn = document.getElementById('checkout-btn');
    if (checkoutBtn) {
        checkoutBtn.addEventListener('click', async () => {
            if (cart.length > 0) {
                const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
                const phoneNumber = prompt(`Your total is KES ${total.toLocaleString()}.\n\nPlease enter your M-Pesa phone number to pay (e.g. 0712345678):`);

                if (phoneNumber && phoneNumber.trim().length >= 9) {
                    alert(`Initiating secure connection with Safaricom Daraja API for phone ${phoneNumber}...`);

                    try {
                        const response = await fetch(`${API_URL}/stkpush`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ phone: phoneNumber.trim(), amount: total })
                        });

                        const data = await response.json();

                        if (response.ok) {
                            alert(`✅ M-Pesa STK Push initiated successfully!\nPlease check your phone and enter your PIN.`);
                            setTimeout(() => {
                                cart = [];
                                updateCartUI();
                                closeCart();
                            }, 5000);
                        } else {
                            alert(`Failed to trigger M-Pesa: ${data.error || 'Unknown error'}`);
                        }
                    } catch (error) {
                        alert(`Network error: Backend server down at ${API_URL}`);
                    }
                }
            }
        });
    }
}

function closeCart() {
    if (cartOverlay) cartOverlay.classList.remove('active');
    if (cartDrawer) cartDrawer.classList.remove('active');
}

// Cart Logic
window.addToCart = function (productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    const existingItem = cart.find(item => item.id === productId);
    if (existingItem) {
        if (existingItem.quantity < product.stock) {
            existingItem.quantity += 1;
        } else {
            alert('Cannot add more. Stock limit reached.');
            return;
        }
    } else {
        cart.push({ ...product, quantity: 1 });
    }

    cartCount.style.transform = 'scale(1.5)';
    setTimeout(() => { cartCount.style.transform = 'scale(1)'; }, 200);

    updateCartUI();
    cartOverlay.classList.add('active');
    cartDrawer.classList.add('active');
}

window.updateQuantity = function (productId, delta) {
    const item = cart.find(i => i.id === productId);
    if (!item) return;

    const newQuantity = item.quantity + delta;
    if (newQuantity <= 0) {
        removeFromCart(productId);
    } else if (newQuantity <= item.stock) {
        item.quantity = newQuantity;
        updateCartUI();
    }
}

window.removeFromCart = function (productId) {
    cart = cart.filter(item => item.id !== productId);
    updateCartUI();
}

function updateCartUI() {
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    cartCount.innerText = totalItems;

    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<div class="empty-cart-msg">Your cart is empty.</div>';
        cartTotalPrice.innerText = 'KES 0';
        return;
    }

    cartItemsContainer.innerHTML = '';
    let total = 0;

    cart.forEach(item => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;

        const cartItemEl = document.createElement('div');
        cartItemEl.className = 'cart-item';
        cartItemEl.innerHTML = `
            <img src="${item.image}" alt="${item.title}" class="cart-item-img">
            <div class="cart-item-details">
                <div class="cart-item-title">${item.title}</div>
                <div class="cart-item-price">KES ${item.price.toLocaleString()}</div>
                <div class="cart-item-actions">
                    <div class="qty-control">
                        <button class="qty-btn" onclick="updateQuantity('${item.id}', -1)">-</button>
                        <span>${item.quantity}</span>
                        <button class="qty-btn" onclick="updateQuantity('${item.id}', 1)">+</button>
                    </div>
                    <button class="remove-btn" onclick="removeFromCart('${item.id}')">Remove</button>
                </div>
            </div>
        `;
        cartItemsContainer.appendChild(cartItemEl);
    });

    cartTotalPrice.innerText = 'KES ' + total.toLocaleString();
}


// AI Chat & Smart Knowledge Base
const chatBtn = document.getElementById('ai-chat-btn');
const closeChatBtn = document.getElementById('close-chat-btn');
const chatWindow = document.getElementById('ai-chat-window');
const chatInput = document.getElementById('chat-input');
const sendChatBtn = document.getElementById('send-chat-btn');
const chatMessages = document.getElementById('chat-messages');
const whatsappRedirectBtn = document.getElementById('whatsapp-redirect-btn');

// Website Knowledge Base derived from site content
const knowledgeBase = {
    brands: "We stock premium brands like Prada (Cloudbust Thunder), Balenciaga, and exclusive eco-friendly unisex sneakers.",
    shipping: "We offer nationwide shipping within Kenya. Delivery takes 24 hours in Nairobi and up to 48 hours for other counties.",
    authenticity: "Every pair at Luxury Store Kenya is carefully sourced to ensure 100% authenticity and premium quality.",
    eko: "We use recycled polymers and organic compounds to ensure your fashion footprint is eco-conscious.",
    mission: "Our mission is to provide urban athletes with access to luxury, trend-setting sneakers without compromising sustainability.",
    story: "Born in Nairobi, Luxury Store Kenya started as an exclusive hub for limited drops, blending minimalist design with street energy.",
    price: "Our premium range starts at KES 4,000. Limited editions may vary."
};

// Triggers for "Important Issues" (WhatsApp Redirection)
const importantTriggers = [
    /payment/i, /mpesa/i, /m-pesa/i, /failed/i, /error/i, 
    /scam/i, /fake/i, /real/i, /authentic/i,
    /refund/i, /cancel/i, /return/i, /size/i,
    /where/i, /tracking/i, /status/i, /delay/i
];

if (chatBtn && chatWindow) {
    chatBtn.addEventListener('click', () => {
        chatWindow.classList.add('active');
        if (chatInput) chatInput.focus();
    });

    if (closeChatBtn) {
        closeChatBtn.addEventListener('click', () => {
            chatWindow.classList.remove('active');
        });
    }

    function appendMessage(text, sender) {
        if (!chatMessages) return;
        const msgDiv = document.createElement('div');
        msgDiv.className = `chat-msg ${sender}`;
        msgDiv.innerText = text;
        chatMessages.appendChild(msgDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
        return msgDiv;
    }

    function showTypingIndicator() {
        const indicator = document.createElement('div');
        indicator.className = 'typing-indicator';
        indicator.innerHTML = '<span></span><span></span><span></span>';
        chatMessages.appendChild(indicator);
        chatMessages.scrollTop = chatMessages.scrollHeight;
        return indicator;
    }

    async function processAIResponse(query) {
        const typing = showTypingIndicator();
        
        // Simulate "Analysis" time
        await new Promise(resolve => setTimeout(resolve, 1500));
        typing.remove();

        const lowerQ = query.toLowerCase();
        let response = "";
        let isCritical = importantTriggers.some(regex => regex.test(lowerQ));

        if (isCritical) {
            response = "I've analyzed your request and this is an important update better handled by our support specialists. I'm redirecting you to our WhatsApp now... 🚀";
            appendMessage(response, 'bot');
            
            setTimeout(() => {
                window.open(`https://wa.me/254701089839?text=${encodeURIComponent("IMPORTANT SUPPORT: " + query)}`, '_blank');
            }, 1200);
            return;
        }

        // Logic to answer from Knowledge Base
        if (lowerQ.includes('shipping') || lowerQ.includes('deliver')) response = knowledgeBase.shipping;
        else if (lowerQ.includes('prada') || lowerQ.includes('brand')) response = knowledgeBase.brands;
        else if (lowerQ.includes('real') || lowerQ.includes('fake') || lowerQ.includes('authentic')) response = knowledgeBase.authenticity;
        else if (lowerQ.includes('mission') || lowerQ.includes('vision')) response = knowledgeBase.mission;
        else if (lowerQ.includes('story') || lowerQ.includes('start')) response = knowledgeBase.story;
        else if (lowerQ.includes('price') || lowerQ.includes('cost') || lowerQ.includes('kes')) response = knowledgeBase.price;
        else if (lowerQ.includes('eco') || lowerQ.includes('sustain')) response = knowledgeBase.eko;
        else response = "I've scanned our store! We have some amazing drops right now. Anything specific you're looking for, or should I connect you to WhatsApp?";

        appendMessage(response, 'bot');
    }

    function handleSendMsg() {
        if (!chatInput) return;
        const text = chatInput.value.trim();
        if (!text) return;

        appendMessage(text, 'user');
        chatInput.value = '';

        processAIResponse(text);
        
        // Update WhatsApp button with message context
        if (whatsappRedirectBtn) {
            whatsappRedirectBtn.href = `https://wa.me/254701089839?text=${encodeURIComponent("Interests: " + text)}`;
        }
    }

    if (sendChatBtn) sendChatBtn.addEventListener('click', handleSendMsg);
    if (chatInput) {
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') handleSendMsg();
        });
    }
}

document.addEventListener('DOMContentLoaded', init);
