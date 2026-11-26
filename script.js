//loading screen\\
const loadingStartedAt = performance.now();
const loadingScreen = document.createElement('div');
loadingScreen.className = 'loading-screen';
loadingScreen.setAttribute('role', 'status');
loadingScreen.setAttribute('aria-label', 'Loading BigZ Drip');
loadingScreen.innerHTML = '<div class="loading-mark"><span>BIG</span>Z<span class="brand-dot">.</span></div><div class="loading-track"><span></span></div><small>Loading the drop</small>';
document.body.prepend(loadingScreen);
document.documentElement.classList.add('is-loading');

function hideLoadingScreen() {
	const minimumDisplayTime = 650;
	const remainingTime = Math.max(0, minimumDisplayTime - (performance.now() - loadingStartedAt));
	setTimeout(() => {
		loadingScreen.classList.add('is-hidden');
		document.documentElement.classList.remove('is-loading');
		setTimeout(() => loadingScreen.remove(), 500);
	}, remainingTime);
}

 // ========== NAVBAR AUTO-HIDE ON SCROLL STOP ==========
        const head = document.querySelector(".header");
        let scrollTimeout;

        window.addEventListener("scroll", () => {
            // Show navbar while scrolling
            head.classList.remove("hidden");

            // Clear any existing timeout
            clearTimeout(scrollTimeout);

            // If not at the top, set a timeout to hide after scrolling stops
            if (window.scrollY > 0) {
                scrollTimeout = setTimeout(() => {
                    head.classList.add("hidden");
                }, 5000); // 500ms after scrolling stops
            } else {
                // At the top, ensure it's visible
                head.classList.remove("hidden");
            }
        });



		
if (document.readyState === 'complete') hideLoadingScreen();
else window.addEventListener('load', hideLoadingScreen, { once: true });

const slides = document.querySelectorAll('.slide');
const slideNumber = document.querySelector('#slide-number');
const nextButton = document.querySelector('.next');
const previousButton = document.querySelector('.previous');
let currentSlide = 0;

function showSlide(index) {
	currentSlide = (index + slides.length) % slides.length;
	slides.forEach((slide, slideIndex) => slide.classList.toggle('is-active', slideIndex === currentSlide));
	slideNumber.textContent = String(currentSlide + 1).padStart(2, '0');
}

if (slides.length && slideNumber && nextButton && previousButton) {
	nextButton.addEventListener('click', () => showSlide(currentSlide + 1));
	previousButton.addEventListener('click', () => showSlide(currentSlide - 1));
	setInterval(() => showSlide(currentSlide + 1), 6000);
}

const menuButton = document.querySelector('.menu-button');
const navigation = document.querySelector('.header nav');
if (menuButton && navigation) {
	const mobileNavigation = document.createElement('div');
	mobileNavigation.className = 'mobile-nav';
	mobileNavigation.id = 'mobile-navigation';
	mobileNavigation.setAttribute('role', 'navigation');
	mobileNavigation.setAttribute('aria-label', 'Mobile navigation');
	mobileNavigation.inert = true;
	mobileNavigation.innerHTML = `${navigation.innerHTML}<small>BigZ Drip / Wear your story</small>`;
	document.querySelector('.header').appendChild(mobileNavigation);
	menuButton.setAttribute('aria-expanded', 'false');
	menuButton.setAttribute('aria-controls', mobileNavigation.id);
	menuButton.addEventListener('click', () => {
		const isOpen = mobileNavigation.classList.toggle('is-open');
		menuButton.setAttribute('aria-expanded', String(isOpen));
		menuButton.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
		mobileNavigation.inert = !isOpen;
	});
	mobileNavigation.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
		mobileNavigation.classList.remove('is-open');
		menuButton.setAttribute('aria-expanded', 'false');
		menuButton.setAttribute('aria-label', 'Open menu');
		mobileNavigation.inert = true;
	}));
	document.addEventListener('keydown', (event) => {
		if (event.key !== 'Escape' || mobileNavigation.inert) return;
		mobileNavigation.classList.remove('is-open');
		menuButton.setAttribute('aria-expanded', 'false');
		menuButton.setAttribute('aria-label', 'Open menu');
		mobileNavigation.inert = true;
		menuButton.focus();
	});
}
  //cart \\
const collectionFilters = document.querySelectorAll('.collection-filter-button');
const collectionSections = document.querySelectorAll('[data-collection]');
const cartStorageKey = 'bigz-cart';
const storeCurrency = 'NGN';
const usdToNgnRate = 1350;
const deliveryFeeNgn = 0;

function formatStoreMoney(amount) {
	return new Intl.NumberFormat('en-NG', {
		style: 'currency',
		currency: storeCurrency,
		maximumFractionDigits: 0
	}).format(amount);
}

function getStoreProductId(image, name, usdPrice) {
	const imagePath = String(image || '').replace(/^(?:\.\/|\/)+/, '').trim();
	const productName = String(name || '').replace(/\s+/g, ' ').trim();
	return `${imagePath}|${productName}|${Number(usdPrice)}`;
}

function prepareProductCard(card) {
	const image = card.querySelector('.product-front') || card.querySelector('img');
	const name = card.querySelector('h3')?.textContent || '';
	const priceElement = card.querySelector('.product-info strong');
	if (!image || !name || !priceElement) return null;

	if (!card.dataset.usdPrice) {
		const usdPrice = Number.parseFloat(priceElement.textContent.replace(/[^\d.]/g, ''));
		if (!Number.isFinite(usdPrice)) return null;
		card.dataset.usdPrice = String(usdPrice);
	}

	const usdPrice = Number(card.dataset.usdPrice);
	const productId = getStoreProductId(image.getAttribute('src'), name, usdPrice);
	card.dataset.storeProductId = productId;
	priceElement.textContent = formatStoreMoney(Math.round(usdPrice * usdToNgnRate));
	return { productId, usdPrice };
}

function updateStorePrices() {
	document.querySelectorAll('.product-card').forEach(prepareProductCard);
}

function readCart() {
	try {
		const storedCart = JSON.parse(localStorage.getItem(cartStorageKey)) || [];
		let migrated = false;
		const cart = storedCart.filter((item) =>
			item && typeof item.name === 'string' && typeof item.image === 'string' &&
			Number.isFinite(Number(item.price)) && Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0
		).map((item) => {
			if (item.product_id) return item;
			migrated = true;
			const productId = getStoreProductId(item.image, item.name, item.price);
			return {
				...item,
				id: `${productId}|${item.size || ''}`,
				product_id: productId,
				price: Math.round(Number(item.price) * usdToNgnRate)
			};
		});
		if (migrated) saveCart(cart);
		return cart;
	} catch (error) {
		console.error('Could not read the saved shopping bag.', error);
		return [];
	}
}

function saveCart(cart) {
	localStorage.setItem(cartStorageKey, JSON.stringify(cart));
}

function updateBagCounts(cart = readCart()) {
	const itemCount = cart.reduce((total, item) => total + item.quantity, 0);
	document.querySelectorAll('.bag span').forEach((count) => { count.textContent = String(itemCount); });
}

function addToCart(card, size) {
	if (!card) return;
	const preparedProduct = prepareProductCard(card);
	if (!preparedProduct) return;
	const productId = preparedProduct.productId;
	const product = {
		id: `${productId}|${size}`,
		product_id: productId,
		name: card.querySelector('h3')?.textContent.trim() || 'BigZ item',
		description: card.querySelector('.product-info p')?.textContent.trim() || '',
		image: card.querySelector('img')?.getAttribute('src') || '',
		price: Math.round(preparedProduct.usdPrice * usdToNgnRate),
		size,
		quantity: 1
	};
	const cart = readCart();
	const existingItem = cart.find((item) => item.id === product.id);
	if (existingItem) existingItem.quantity += 1;
	else cart.push(product);
	saveCart(cart);
	updateBagCounts(cart);
}

function renderCart() {
	const cartItems = document.querySelector('[data-cart-items]');
	const cartTotal = document.querySelector('[data-cart-total]');
	if (!cartItems || !cartTotal) return;
	const cart = readCart();
	const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
	const subtotalElement = document.querySelector('[data-cart-subtotal]');
	const deliveryElement = document.querySelector('[data-cart-delivery]');
	if (subtotalElement) subtotalElement.textContent = formatStoreMoney(subtotal);
	if (deliveryElement) deliveryElement.textContent = deliveryFeeNgn ? formatStoreMoney(cart.length ? deliveryFeeNgn : 0) : 'Free';
	cartTotal.textContent = formatStoreMoney(subtotal + (cart.length ? deliveryFeeNgn : 0));
	const checkoutButton = document.querySelector('[data-cart-checkout]');
	if (checkoutButton) {
		checkoutButton.setAttribute('aria-disabled', String(!cart.length));
		checkoutButton.classList.toggle('is-disabled', !cart.length);
	}
	updateBagCounts(cart);
	if (!cart.length) {
		cartItems.innerHTML = '<p class="cart-empty">Your bag is waiting for something good.</p>';
		return;
	}
	cartItems.innerHTML = cart.map((item) => `
		<article class="cart-item" data-cart-item="${escapeDropText(item.id)}">
			<img class="cart-item-image" src="${escapeDropText(item.image)}" alt="${escapeDropText(item.name)}">
			<div><h2>${escapeDropText(item.name)}</h2><p>${escapeDropText(item.description)}</p>${item.size ? `<p class="cart-item-size">Size: ${escapeDropText(item.size)}</p>` : ''}<p class="cart-item-price">${formatStoreMoney(item.price)}</p></div>
			<div class="cart-item-actions"><div class="quantity-control"><button type="button" data-cart-decrease="${escapeDropText(item.id)}" aria-label="Decrease ${escapeDropText(item.name)} quantity">-</button><span>${item.quantity}</span><button type="button" data-cart-increase="${escapeDropText(item.id)}" aria-label="Increase ${escapeDropText(item.name)} quantity">+</button></div><button class="cart-remove" type="button" data-cart-remove="${escapeDropText(item.id)}">Remove</button></div>
		</article>`).join('');
}

document.addEventListener('click', (event) => {
	const target = event.target.closest('[data-cart-increase], [data-cart-decrease], [data-cart-remove], [data-cart-clear], [data-cart-checkout]');
	if (!target) return;
	if (target.matches('[data-cart-checkout]')) {
		if (!readCart().length) {
			event.preventDefault();
			const status = document.querySelector('[data-cart-status]');
			if (status) status.textContent = 'Your bag is empty.';
		}
		return;
	}
	let cart = readCart();
	if (target.matches('[data-cart-clear]')) cart = [];
	else if (target.dataset.cartRemove) cart = cart.filter((item) => item.id !== target.dataset.cartRemove);
	else {
		const item = cart.find((entry) => entry.id === (target.dataset.cartIncrease || target.dataset.cartDecrease));
		if (item) item.quantity += target.dataset.cartIncrease ? 1 : -1;
		cart = cart.filter((entry) => entry.quantity > 0);
	}
	saveCart(cart);
	renderCart();
});



function filterCollections(filter) {
	collectionSections.forEach((section) => {
		section.hidden = filter !== 'all' && section.dataset.collection !== filter;
	});
	collectionFilters.forEach((button) => {
		const isActive = button.dataset.filter === filter;
		button.classList.toggle('is-active', isActive);
		button.setAttribute('aria-selected', String(isActive));
	});
}

collectionFilters.forEach((button) => {
	button.addEventListener('click', () => filterCollections(button.dataset.filter));
});

if (collectionFilters.length && collectionSections.length) {
	filterCollections('all');
}

const accessoryFilters = document.querySelectorAll('[data-accessory-filter]');
const accessoryProducts = document.querySelectorAll('[data-accessory-category]');

function filterAccessories(filter) {
	accessoryProducts.forEach((product) => {
		product.hidden = filter !== 'all' && product.dataset.accessoryCategory !== filter;
	});
	accessoryFilters.forEach((button) => {
		const isActive = button.dataset.accessoryFilter === filter;
		button.classList.toggle('is-active', isActive);
		button.setAttribute('aria-selected', String(isActive));
	});
}

accessoryFilters.forEach((button) => {
	button.addEventListener('click', () => filterAccessories(button.dataset.accessoryFilter));
});

if (accessoryFilters.length && accessoryProducts.length) {
	filterAccessories('all');
}

renderCart();

const homeFilters = document.querySelectorAll('[data-home-filter]');
let activeHomeFilter = 'all';

function filterHomeProducts(filter) {
	activeHomeFilter = filter;
	document.querySelectorAll('[data-home-category]').forEach((product) => {
		product.hidden = filter !== 'all' && product.dataset.homeCategory !== filter;
	});
	homeFilters.forEach((button) => {
		const isActive = button.dataset.homeFilter === filter;
		button.classList.toggle('active', isActive);
		button.setAttribute('aria-selected', String(isActive));
	});
}

homeFilters.forEach((button) => {
	button.addEventListener('click', () => filterHomeProducts(button.dataset.homeFilter));
});

if (homeFilters.length) {
	filterHomeProducts('all');
}

updateBagCounts();
updateStorePrices();

function initializeSizePicker() {
	document.querySelectorAll('.size-modal, .size-modal-backdrop').forEach((element) => element.remove());
	const backdrop = document.createElement('div');
	backdrop.className = 'size-modal-backdrop';
	backdrop.hidden = true;
	backdrop.setAttribute('aria-hidden', 'true');
	const modal = document.createElement('section');
	modal.className = 'size-modal';
	modal.setAttribute('role', 'dialog');
	modal.setAttribute('aria-modal', 'true');
	modal.setAttribute('aria-labelledby', 'size-modal-title');
	modal.hidden = true;
	modal.innerHTML = '<p class="size-modal-title" id="size-modal-title">Select a size</p><p class="size-modal-product"></p><div class="size-options" role="group" aria-label="Available sizes"></div><div class="size-modal-footer"><button class="size-cancel-btn" type="button">Cancel</button><button class="size-confirm-btn" type="button" disabled>Add to cart</button></div>';
	document.body.append(backdrop, modal);

	const options = modal.querySelector('.size-options');
	const confirmButton = modal.querySelector('.size-confirm-btn');
	const cancelButton = modal.querySelector('.size-cancel-btn');
	let activeCard = null;
	let activeButton = null;
	let selectedSize = '';

	function closePicker() {
		modal.hidden = true;
		backdrop.hidden = true;
		modal.classList.remove('open');
		backdrop.classList.remove('open');
		modal.setAttribute('aria-hidden', 'true');
		document.body.classList.remove('size-picker-open');
		if (activeButton) activeButton.focus();
		activeCard = null;
		activeButton = null;
	}

	document.addEventListener('click', (event) => {
		const button = event.target.closest('.quick-add');
		if (button) {
			activeButton = button;
			activeCard = button.closest('.product-card');
			const productName = activeCard?.querySelector('h3')?.textContent.trim() || 'BigZ item';
			const productDetails = `${productName} ${activeCard?.querySelector('.product-info p')?.textContent || ''}`;
			const sizes = /\b(cap|bottle|accessor(?:y|ies))\b/i.test(productDetails) ? ['One Size'] : ['XS', 'S', 'M', 'L', 'XL'];
			selectedSize = '';
			confirmButton.disabled = true;
			modal.querySelector('.size-modal-product').textContent = productName;
			options.innerHTML = sizes.map((size) => `<button class="size-btn" type="button" data-size="${size}" aria-pressed="false">${size}</button>`).join('');
			modal.hidden = false;
			backdrop.hidden = false;
			modal.setAttribute('aria-hidden', 'false');
			document.body.classList.add('size-picker-open');
			requestAnimationFrame(() => {
				modal.classList.add('open');
				backdrop.classList.add('open');
				options.querySelector('button')?.focus();
			});
		}
	});

	options.addEventListener('click', (event) => {
		const sizeButton = event.target.closest('[data-size]');
		if (!sizeButton) return;
		selectedSize = sizeButton.dataset.size;
		options.querySelectorAll('[data-size]').forEach((button) => {
			const isSelected = button === sizeButton;
			button.classList.toggle('selected', isSelected);
			button.setAttribute('aria-pressed', String(isSelected));
		});
		confirmButton.disabled = false;
	});

	cancelButton.addEventListener('click', closePicker);
	backdrop.addEventListener('click', closePicker);
	modal.addEventListener('click', (event) => {
		if (event.target === confirmButton && selectedSize && activeCard) {
			addToCart(activeCard, selectedSize);
			closePicker();
		}
	});
	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape' && !modal.hidden) closePicker();
	});
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeSizePicker, { once: true });
else initializeSizePicker();

const headerActions = document.querySelector('.header-actions');
if (headerActions && !headerActions.querySelector('.site-search')) {
	const siteSearch = document.createElement('div');
	siteSearch.className = 'site-search';
	siteSearch.innerHTML = '<button class="icon-button" aria-label="Open search" type="button" data-search-toggle>⌕</button><input type="search" id="menu-search" placeholder="Search clothes or posts" aria-label="Search clothes or posts" autocomplete="off"><div class="search-results" id="search-results" role="status" aria-live="polite"></div>';
	headerActions.insertBefore(siteSearch, headerActions.firstElementChild);
}
if (headerActions && !headerActions.querySelector('.sign-in-link')) {
	const signInLink = document.createElement('a');
	signInLink.className = 'sign-in-link';
	signInLink.href = 'signin.html';
	signInLink.textContent = 'Sign in';
	headerActions.insertBefore(signInLink, headerActions.querySelector('.bag'));
}

const searchInput = document.getElementById('menu-search');
const searchToggle = document.querySelector('[data-search-toggle]');
const searchResults = document.getElementById('search-results');

function searchSite(query) {
	if (!searchResults) return;
	const normalizedQuery = query.trim().toLowerCase();
	if (!normalizedQuery) {
		searchResults.innerHTML = '';
		searchResults.hidden = true;
		return;
	}
	const clothingResults = [...document.querySelectorAll('.product-card')]
		.map((card) => ({
			name: card.querySelector('h3')?.textContent.trim() || '',
			description: card.querySelector('.product-info p')?.textContent.trim() || '',
			image: card.querySelector('img')?.getAttribute('src') || '',
			price: card.querySelector('.product-info strong')?.textContent.trim() || '',
			section: card.closest('[id]')?.id || 'shop'
		}))
		.filter((item) => `${item.name} ${item.description}`.toLowerCase().includes(normalizedQuery))
		.slice(0, 8);
	const postResults = readLocalDropPosts()
		.filter((post) => `${post.title} ${post.text || post.body || ''}`.toLowerCase().includes(normalizedQuery))
		.slice(0, 5);
	const results = [
		...clothingResults.map((item) => `<a class="search-result" href="#${escapeDropText(item.section)}"><span>Clothing</span><strong>${escapeDropText(item.name)}</strong><small>${escapeDropText(item.description)} / ${escapeDropText(item.price)}</small></a>`),
		...postResults.map((post) => `<a class="search-result" href="blog.html#drop-board"><span>Post</span><strong>${escapeDropText(post.title)}</strong><small>${escapeDropText(post.text || post.body || '')}</small></a>`)
	];
	searchResults.innerHTML = results.length ? results.join('') : '<p class="search-empty">No clothing or posts found.</p>';
	searchResults.hidden = false;
}

if (searchInput) {
	searchInput.addEventListener('input', () => searchSite(searchInput.value));
	searchInput.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') {
			searchInput.value = '';
			searchSite('');
			searchInput.blur();
		}
	});
}

if (searchToggle && searchInput) {
	searchToggle.addEventListener('click', () => {
		const isOpen = document.querySelector('.site-search.is-open');
		document.querySelector('.site-search').classList.toggle('is-open', !isOpen);
		if (!isOpen) searchInput.focus();
	});
}

const dropStorageKey = 'bigz-drop-posts';
const dropForms = document.querySelectorAll('[data-drop-form]');
const dropFeeds = document.querySelectorAll('[data-drop-feed]');
const publisherStatus = document.querySelector('[data-publisher-status]');
const publisherPage = Boolean(document.querySelector('.post-page'));
const hasSupabase = window.supabase && window.BIGZ_SUPABASE_URL && window.BIGZ_SUPABASE_ANON_KEY;
const supabaseClient = hasSupabase ? window.supabase.createClient(window.BIGZ_SUPABASE_URL, window.BIGZ_SUPABASE_ANON_KEY) : null;
const headerAccountLink = document.querySelector('.sign-in-link');

function renderHeaderAccount(user) {
	if (!headerAccountLink) return;
	headerAccountLink.replaceChildren();
	headerAccountLink.classList.toggle('is-signed-in', Boolean(user));
	if (!user) {
		headerAccountLink.textContent = 'Sign in';
		headerAccountLink.setAttribute('aria-label', 'Sign in');
		headerAccountLink.removeAttribute('title');
		return;
	}

	const email = user.email || 'Account';
	const avatar = document.createElement('span');
	avatar.className = 'account-avatar';
	const profileData = [
		user.user_metadata,
		...(user.identities || []).map((identity) => identity.identity_data)
	];
	const avatarUrl = profileData
		.map((data) => data?.avatar_url || data?.picture)
		.find((url) => typeof url === 'string' && url.length > 0);
	if (avatarUrl) {
		const image = document.createElement('img');
		image.src = avatarUrl;
		image.alt = '';
		image.referrerPolicy = 'no-referrer';
		image.addEventListener('error', () => {
			avatar.textContent = email.charAt(0).toUpperCase();
		}, { once: true });
		avatar.append(image);
	} else {
		avatar.textContent = email.charAt(0).toUpperCase();
	}

	const emailLabel = document.createElement('span');
	emailLabel.className = 'account-email';
	emailLabel.textContent = email;
	headerAccountLink.append(avatar, emailLabel);
	headerAccountLink.setAttribute('aria-label', `Signed in as ${email}. Open account`);
	headerAccountLink.title = email;
}

if (supabaseClient) {
	supabaseClient.auth.onAuthStateChange((_event, session) => renderHeaderAccount(session?.user || null));
}

async function callPaystackOrders(body) {
	if (!supabaseClient) throw new Error('Online checkout is not connected. Please contact the store.');
	const { data, error } = await supabaseClient.functions.invoke('paystack-orders', { body });
	if (error) {
		let message = error.message;
		if (error.context instanceof Response) {
			const responseBody = await error.context.clone().json().catch(() => null);
			if (typeof responseBody?.error === 'string') message = responseBody.error;
		}
		throw new Error(message);
	}
	return data;
}

const checkoutForm = document.querySelector('[data-store-checkout]');
const checkoutStatus = document.querySelector('[data-checkout-status]');
const orderResult = document.querySelector('[data-order-result]');

function setCheckoutStatus(message, isError = false) {
	if (!checkoutStatus) return;
	checkoutStatus.textContent = message;
	checkoutStatus.classList.toggle('is-error', isError);
}

if (checkoutForm) {
	checkoutForm.addEventListener('submit', async (event) => {
		event.preventDefault();
		const cart = readCart();
		if (!cart.length) {
			setCheckoutStatus('Your bag is empty.', true);
			return;
		}
		if (!supabaseClient) {
			setCheckoutStatus('Online checkout is not connected. Please contact the store.', true);
			return;
		}

		const submitButton = checkoutForm.querySelector('[data-cart-checkout]');
		submitButton.disabled = true;
		setCheckoutStatus('Preparing secure Paystack checkout...');
		try {
			const result = await callPaystackOrders({
				action: 'initialize',
				email: checkoutForm.elements.email.value.trim(),
				full_name: checkoutForm.elements.full_name.value.trim(),
				phone: checkoutForm.elements.phone.value.trim(),
				address: checkoutForm.elements.address.value.trim(),
				city: checkoutForm.elements.city.value.trim(),
				state: checkoutForm.elements.state.value.trim(),
				items: cart.map((item) => ({ product_id: item.product_id, size: item.size, quantity: item.quantity }))
			});
			if (typeof result?.authorization_url !== 'string') {
				throw new Error('Paystack did not return a checkout link. Please try again.');
			}
			window.location.assign(result.authorization_url);
		} catch (error) {
			setCheckoutStatus(error.message || 'Checkout could not be started. Please try again.', true);
			submitButton.disabled = false;
		}
	});
}

async function verifyPaystackReturn() {
	const url = new URL(window.location.href);
	const reference = url.searchParams.get('reference') || url.searchParams.get('trxref');
	if (!reference || !checkoutForm) return;

	setCheckoutStatus('Confirming your payment securely...');
	try {
		const result = await callPaystackOrders({ action: 'verify', reference });
		if (result?.status !== 'paid') {
			setCheckoutStatus('Payment is not confirmed yet. If you completed payment, refresh this page in a moment.', true);
			return;
		}
		localStorage.removeItem(cartStorageKey);
		renderCart();
		checkoutForm.hidden = true;
		if (orderResult) {
			orderResult.hidden = false;
			orderResult.innerHTML = `<h2>Payment received</h2><p>Order reference: ${escapeDropText(result.reference)}</p><p>Total paid: ${formatStoreMoney(result.amount_ngn)}</p>`;
		}
		setCheckoutStatus('Your order has been paid successfully.');
		window.history.replaceState(null, '', `${url.pathname}${url.hash}`);
	} catch (error) {
		setCheckoutStatus(error.message || 'We could not confirm the payment. Your bag is still saved; contact the store if you were charged.', true);
	}
}

verifyPaystackReturn();

const alertSignInForm = document.querySelector('[data-alert-signin]');
const alertAccountPanel = document.querySelector('[data-alert-account]');
const alertPreferencesForm = document.querySelector('[data-alert-preferences]');
const alertStatus = document.querySelector('[data-alert-status]');
const pendingAlertPreferencesKey = 'bigz-pending-alert-preferences';

if (alertSignInForm && alertStatus) {
	const authModeButtons = alertSignInForm.querySelectorAll('[data-auth-mode]');
	const nameField = alertSignInForm.querySelector('[data-auth-name-field]');
	const submitLabel = alertSignInForm.querySelector('[data-auth-submit-label]');
	let authMode = 'signup';
	const setAlertStatus = (message, isError = false) => {
		alertStatus.textContent = message;
		alertStatus.classList.toggle('is-error', isError);
	};
	const readAlertPreferences = (form) => ({
		clothing_drops: form.elements.clothing_drops.checked,
		post_drops: form.elements.post_drops.checked
	});
	const saveAlertPreferences = async (user, preferences) => {
		const { error } = await supabaseClient.from('drop_subscriptions').upsert({
			user_id: user.id,
			email: user.email,
			...preferences,
			updated_at: new Date().toISOString()
		}, { onConflict: 'user_id' });
		if (error) throw error;
	};
	const showAlertAccount = async (user) => {
		if (!alertAccountPanel || !alertPreferencesForm) return;
		const pending = localStorage.getItem(pendingAlertPreferencesKey);
		let preferences;
		if (pending) {
			preferences = JSON.parse(pending);
			await saveAlertPreferences(user, preferences);
			localStorage.removeItem(pendingAlertPreferencesKey);
		} else {
			const { data, error } = await supabaseClient.from('drop_subscriptions')
				.select('clothing_drops, post_drops').eq('user_id', user.id).maybeSingle();
			if (error) throw error;
			preferences = data || { clothing_drops: true, post_drops: true };
			if (!data) await saveAlertPreferences(user, preferences);
		}
		alertPreferencesForm.elements.clothing_drops.checked = preferences.clothing_drops;
		alertPreferencesForm.elements.post_drops.checked = preferences.post_drops;
		document.querySelector('[data-alert-email]').textContent = user.email || '';
		const accountName = document.querySelector('[data-alert-name]');
		if (accountName) accountName.textContent = user.user_metadata?.full_name || '';
		alertSignInForm.hidden = true;
		alertAccountPanel.hidden = false;
		setAlertStatus('Your drop alerts are ready.');
	};
	authModeButtons.forEach((button) => button.addEventListener('click', () => {
		authMode = button.dataset.authMode;
		const isSignUp = authMode === 'signup';
		nameField.hidden = !isSignUp;
		nameField.querySelector('input').required = isSignUp;
		alertSignInForm.elements.password.autocomplete = isSignUp ? 'new-password' : 'current-password';
		submitLabel.textContent = isSignUp ? 'Create account' : 'Sign in';
		authModeButtons.forEach((modeButton) => {
			modeButton.setAttribute('aria-pressed', String(modeButton === button));
			modeButton.classList.toggle('is-active', modeButton === button);
		});
	}));

	alertSignInForm.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (!supabaseClient) {
			setAlertStatus('Email sign-in is not connected yet. Add your Supabase URL and anon key in supabase-config.js.', true);
			return;
		}
		const email = alertSignInForm.elements.email.value.trim();
		const password = alertSignInForm.elements.password.value;
		let result;
		if (authMode === 'signup') {
			localStorage.setItem(pendingAlertPreferencesKey, JSON.stringify(readAlertPreferences(alertSignInForm)));
			setAlertStatus('Creating your account...');
			result = await supabaseClient.auth.signUp({
				email,
				password,
				options: {
					data: { full_name: alertSignInForm.elements.full_name.value.trim() },
					emailRedirectTo: window.location.href.split('#')[0]
				}
			});
			if (result.error) localStorage.removeItem(pendingAlertPreferencesKey);
			else if (!result.data.session) setAlertStatus('Check your email to confirm your account. Your alert choices will be saved when you sign in.');
		} else {
			setAlertStatus('Signing in...');
			result = await supabaseClient.auth.signInWithPassword({ email, password });
		}
		if (result.error) setAlertStatus(result.error.message, true);
		else if (authMode === 'signin') setAlertStatus('Signed in. Loading your alert settings...');
	});

	if (alertPreferencesForm) {
		alertPreferencesForm.addEventListener('submit', async (event) => {
			event.preventDefault();
			const { data: { user } } = await supabaseClient.auth.getUser();
			if (!user) return;
			try {
				await saveAlertPreferences(user, readAlertPreferences(alertPreferencesForm));
				setAlertStatus('Your alert preferences have been saved.');
			} catch (error) {
				setAlertStatus('Your preferences could not be saved. Check your Supabase setup.', true);
			}
		});
	}

	document.querySelector('[data-alert-signout]')?.addEventListener('click', async () => {
		await supabaseClient.auth.signOut();
		alertAccountPanel.hidden = true;
		alertSignInForm.hidden = false;
		setAlertStatus('You are signed out.');
	});

	if (!supabaseClient) {
		setAlertStatus('Connect Supabase to enable accounts and drop alerts.', true);
	} else {
		supabaseClient.auth.onAuthStateChange((_event, session) => {
			if (session?.user) window.setTimeout(() => showAlertAccount(session.user).catch(() => setAlertStatus('Your alert preferences could not be loaded.', true)), 0);
		});
	}
}

function escapeDropText(value) {
	return String(value).replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
}

function readLocalDropPosts() {
	try { return JSON.parse(localStorage.getItem(dropStorageKey)) || []; } catch (error) { return []; }
}

function saveLocalDropPosts(posts) {
	localStorage.setItem(dropStorageKey, JSON.stringify(posts));
}

async function readDropPosts() {
	if (!supabaseClient) return readLocalDropPosts();
	const { data, error } = await supabaseClient.from('drop_posts').select('*, drop_replies(*)').order('created_at', { ascending: false });
	if (error) throw error;
	return data.map((post) =>
		 ({ 
			...post, dropType: post.drop_type || 
			'post', text: post.body, 
			date: new Date(post.created_at).toLocaleDateString('en-GB'), 
			media: post.media_url, 
			replies: post.drop_replies || [] 
		})
	);
}

function renderDropFeeds(posts) {
	dropFeeds.forEach((feed) => {
		feed.innerHTML = posts.length ? posts.map((post) => `
			<article 
			class="drop-post" 
			id="drop-${escapeDropText(post.id)}"
			 data-post-id="${escapeDropText(post.id)}">
				${post.media ? (post.mediaType?.startsWith('video/') ?`<video controls src="${post.media}"></video>` : `<img src="${post.media}" alt="${escapeDropText(post.title)}">`) : ''}

				<div class="drop-post-copy">
					<span
					 class="drop-date">
					 ${escapeDropText(post.date)} / ${post.dropType === 'clothing' ? 'CLOTHING DROP' : 'POST DROP'}
					</span>
					<h4>${escapeDropText(post.title)}</h4>
					<p>${escapeDropText(post.text)}</p>
					<div class="drop-post-actions">
					<button class="post-action" type="button"data-like-post="${post.id}" aria-label="Like this drop" tle="Like">
					<span class="action-icon" aria-hidden="true">♡</span>
					<span>${post.likes}</span>
					</button>
					<button class="post-action" type="button" 
					data-comments-post="${post.id}" aria-label="View comments" title="Comments">
					<span class="action-icon" aria-hidden="true">💬</span>
					<span>${post.replies.length}</span>
					</button>
					<button class="post-action share-action"
					 type="button" data-share-post="${post.id}" data-share-title="${escapeDropText(post.title)}" 
					 aria-label="Share this drop" title="Share">
					 <span class="action-icon" aria-hidden="true">↗️</span>
					 </button>${publisherPage ? 
						`<button class="post-action delete-action" type="button" data-delete-post="
						${post.id}" aria-label="Cancel this post" title="Cancel post">
						<span class="action-icon" aria-hidden="true">⌫</span>
						</button>` : ''
					}
				   </div>

				  <div class="comments-panel" data-comments-panel="${post.id}" hidden>
					<div class="drop-replies">${post.replies.map((reply) =>
						 `<p><strong>${escapeDropText(reply.name)}:</strong> 
						 ${escapeDropText(reply.body || reply.text)}</p>`).join('')
						}
					</div>
					<form class="reply-form" data-reply-form="${post.id}">
					<input name="name" placeholder="Your name" required>
					<input name="reply" placeholder="Write a comment" required>
					<button type="submit" aria-label="Post comment" title="Post comment">↗</button>
					</form>
					</div>
				</div>
			</article>`).join('') : '<p class="drop-empty">Your published drops and buyer comments will appear here.</p>';
	});
}

async function refreshDropFeeds() {
	try { renderDropFeeds(await readDropPosts()); } catch (error) { renderDropFeeds(readLocalDropPosts()); }
}

async function publishDrop(form, file) {
	if (!supabaseClient) {
		throw new Error('Live drop publishing is unavailable until Supabase is connected.');
	}
	const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
	if (userError) throw userError;
	if (!user) throw new Error('Sign in with an approved publisher account to publish a live drop.');
	const { data: isPublisher, error: permissionError } = await supabaseClient.rpc('is_drop_publisher');
	if (permissionError) throw permissionError;
	if (!isPublisher) throw new Error('This account is not approved to publish live drops.');

	let mediaUrl = '';
	if (file) {
		const path = `${crypto.randomUUID()}-${file.name}`;
		const upload = await supabaseClient.storage.from('drop-media').upload(path, file);
		if (upload.error) throw upload.error;
		mediaUrl = supabaseClient.storage.from('drop-media').getPublicUrl(path).data.publicUrl;
	}

	const { error } = await supabaseClient.from('drop_posts').insert({
		title: form.elements.title.value.trim(),
		body: form.elements.text.value.trim(),
		drop_type: form.elements.drop_type.value,
		created_by: user.id,
		media_url: mediaUrl || null,
		media_type: file?.type || null
	});
	if (error) throw error;
}

if (dropForms.length && publisherPage) {
	dropForms.forEach((form) => { form.hidden = true; });
	if (!supabaseClient) {
		if (publisherStatus) publisherStatus.textContent = 'Live publishing is unavailable until Supabase is connected.';
	} else {
		if (publisherStatus) publisherStatus.textContent = 'Checking publisher access...';
		const updatePublisherAccess = async (session) => {
			dropForms.forEach((form) => { form.hidden = true; });
			if (!session?.user) {
				if (publisherStatus) publisherStatus.innerHTML = 'Sign in with an approved store admin account to publish live drops. <a href="signin.html">Sign in</a>.';
				return;
			}
			const { data: isPublisher, error } = await supabaseClient.rpc('is_drop_publisher');
			if (error) {
				if (publisherStatus) publisherStatus.textContent = `Admin access could not be checked: ${error.message}`;
				return;
			}
			if (isPublisher) {
				dropForms.forEach((form) => { form.hidden = false; });
				if (publisherStatus) publisherStatus.textContent = 'Store admin access verified.';
			} else if (publisherStatus) {
				publisherStatus.innerHTML = 'This account cannot publish live drops. <a href="signin.html">Sign in with an approved store admin account</a>.';
			}
		};
		supabaseClient.auth.onAuthStateChange((_event, session) => {
			window.setTimeout(() => {
				updatePublisherAccess(session).catch((error) => {
					dropForms.forEach((form) => { form.hidden = true; });
					if (publisherStatus) publisherStatus.textContent = `Publisher access could not be checked: ${error.message}`;
				});
			}, 0);
		});
	}
}

dropForms.forEach((form) => {
	const fileInput = form.querySelector('input[type="file"]');
	const fileName = form.querySelector('[data-file-name]');
	fileInput.addEventListener('change', () => { fileName.textContent = fileInput.files[0]?.name || 'No file selected'; });
	form.addEventListener('submit', async (event) => {
		event.preventDefault();
		try {
			await publishDrop(form, fileInput.files[0]);
			form.reset();
			fileName.textContent = 'No file selected';
			await refreshDropFeeds();
		} catch (error) {
			if (publisherStatus) {
				publisherStatus.textContent = error.message || 'The drop could not be published. Check your Supabase setup.';
				publisherStatus.classList.add('is-error');
			} else window.alert('The drop could not be published. Check your Supabase setup.');
		}
	});
});

document.addEventListener('click', async (event) => {
	const likeButton = event.target.closest('[data-like-post]');
	if (likeButton) {
		if (supabaseClient) await supabaseClient.rpc('increment_drop_like', { post_id: likeButton.dataset.likePost });
		else { const posts = readLocalDropPosts(); const post = posts.find((item) => String(item.id) === likeButton.dataset.likePost); if (post) { post.likes += 1; saveLocalDropPosts(posts); } }
		await refreshDropFeeds();
		return;
	}
	const commentsButton = event.target.closest('[data-comments-post]');
	if (commentsButton) {
		const post = commentsButton.closest('.drop-post');
		const panel = post?.querySelector('[data-comments-panel]');
		if (panel && post) {
			panel.hidden = !panel.hidden;
			post.classList.toggle('is-comments-open', !panel.hidden);
		}
		return;
	}
	const shareButton = event.target.closest('[data-share-post]');
	if (shareButton) {
		const shareUrlObject = new URL('index.html', window.location.href);
		shareUrlObject.hash = `drop-${shareButton.dataset.sharePost}`;
		const shareUrl = shareUrlObject.href;
		try {
			if (navigator.share) await navigator.share({ title: shareButton.dataset.shareTitle, text: `Check out ${shareButton.dataset.shareTitle} from BigZ Drip.`, url: shareUrl });
			else if (navigator.clipboard) { await navigator.clipboard.writeText(shareUrl); window.alert('Post link copied.'); }
			else { window.prompt('Copy this post link:', shareUrl); }
		} catch (error) { if (error.name !== 'AbortError') window.alert('The post link could not be shared.'); }
		return;
	}
	const deleteButton = event.target.closest('[data-delete-post]');
	if (deleteButton) {
		if (!window.confirm('Cancel this post? Buyers will no longer see it.')) return;
		try {
			if (supabaseClient) {
				const { error } = await supabaseClient.from('drop_posts').delete().eq('id', deleteButton.dataset.deletePost);
				if (error) throw error;
			} else {
				saveLocalDropPosts(readLocalDropPosts().filter((post) => String(post.id) !== deleteButton.dataset.deletePost));
			}
			await refreshDropFeeds();
		} catch (error) { window.alert('The post could not be cancelled. Check your Supabase setup.'); }
	}
});

document.addEventListener('submit', async (event) => {
	const replyForm = event.target.closest('[data-reply-form]');
	if (!replyForm) return;
	event.preventDefault();
	if (supabaseClient) await supabaseClient.from('drop_replies').insert({ post_id: replyForm.dataset.replyForm, name: replyForm.elements.name.value.trim(), body: replyForm.elements.reply.value.trim() });
	else { const posts = readLocalDropPosts(); const post = posts.find((item) => String(item.id) === replyForm.dataset.replyForm); if (post) { post.replies.push({ name: replyForm.elements.name.value.trim(), text: replyForm.elements.reply.value.trim() }); saveLocalDropPosts(posts); } }
	await refreshDropFeeds();
});

refreshDropFeeds();

const adminProductGrid = document.querySelector('[data-admin-product-grid]');
const adminPage = document.querySelector('[data-admin-page]');
const adminProductsStorageKey = 'bigz-admin-products';
const adminSalesStorageKey = 'bigz-admin-sales';

function readAdminStorage(key) {
	try { return JSON.parse(localStorage.getItem(key)) || []; } catch (error) { return []; }
}

function saveAdminStorage(key, value) {
	localStorage.setItem(key, JSON.stringify(value));
}

const adminSectionSelectors = {
	'index.html': { home: '[data-admin-product-grid]' },
	'men.html': { 'men-home': '[data-admin-section-grid="men-home"]' },
	'mentop.html': {
		'men-tops': '[data-admin-collection-grid="mens-tops"]',
		'men-long-hand': '.collection-section[data-collection="long-hand"] .product-grid',
		'men-sleeveless': '.collection-section[data-collection="sleeveless"] .product-grid'
	},
	'menhoodi.html': { 'men-hoodies': '.product-grid' },
	'mentwopisce.html': { 'men-two-piece': '.product-grid' },
	'mentrouser.html': { 'men-trousers': '.product-grid' },
	'menboxer.html': { 'men-boxers': '.product-grid' },
	'mensingleate.html': { 'men-singlets': '.product-grid' },
	'menaccessories.html': { 'men-accessories': '.collection-section .product-grid' },
	'women.html': {
		'women-home-sets': '[data-admin-section-grid="women-home-sets"]',
		'women-home-tops': '[data-admin-section-grid="women-home-tops"]'
	},
	'womensets.html': { 'women-sets': '.product-grid' },
	'womentops.html': { 'women-tops': '.product-grid' },
	'womensleeveless.html': { 'women-sleeveless': '.product-grid' },
	'womenaccessories.html': { 'women-accessories': '.product-grid' }
};

function renderAdminProduct(product) {
	const category = ['tops', 'sets', 'accessories'].includes(product.category) ? product.category : 'other';
	return `<article class="product-card" data-home-category="${category}" data-admin-created="${escapeDropText(product.id)}">
		<div class="product-image"><img class="product-front" src="${escapeDropText(product.image_url)}" alt="${escapeDropText(product.name)}"><img class="product-back-image" src="${escapeDropText(product.back_image_url || product.image_url)}" alt="" aria-hidden="true"><button class="quick-add" type="button" aria-label="Add ${escapeDropText(product.name)} to bag">+</button></div>
		<div class="product-info"><div><h3>${escapeDropText(product.name)}</h3><p>${escapeDropText(product.description)}</p></div><strong>$${Number(product.price).toFixed(2)}</strong></div>
	</article>`;
}

function loadStoreProducts() {
	document.querySelectorAll('[data-admin-created]').forEach((card) => card.remove());
	const pageName = window.location.pathname.split('/').pop().toLowerCase() || 'index.html';
	const targets = adminSectionSelectors[pageName] || {};
	readAdminStorage(adminProductsStorageKey).forEach((product) => {
		const targetSelector = targets[product.section || 'home'];
		const grid = targetSelector && document.querySelector(targetSelector);
		if (grid) grid.insertAdjacentHTML('beforeend', renderAdminProduct(product));
	});
	updateStorePrices();
	filterHomeProducts(activeHomeFilter);
}

window.addEventListener('storage', (event) => {
	if (event.key === adminProductsStorageKey) loadStoreProducts();
});

loadStoreProducts();

if (adminPage) {
	const loginForm = adminPage.querySelector('[data-admin-login]');
	const loginPanel = adminPage.querySelector('[data-admin-login-panel]');
	const dashboard = adminPage.querySelector('[data-admin-dashboard]');
	const status = adminPage.querySelector('[data-admin-status]');
	const productForm = adminPage.querySelector('[data-admin-product-form]');
	const saleForm = adminPage.querySelector('[data-admin-sale-form]');
	const productList = adminPage.querySelector('[data-admin-products]');
	const salesList = adminPage.querySelector('[data-admin-sales]');
	const productSelect = saleForm.elements.product_id;
	const salePrice = saleForm.elements.unit_price;
	const frontImageInput = productForm.elements.front_image;
	const backImageInput = productForm.elements.back_image;
	const frontImageName = adminPage.querySelector('[data-admin-front-image-name]');
	const backImageName = adminPage.querySelector('[data-admin-back-image-name]');
	let adminProducts = [];

	const setAdminStatus = (message, isError = false) => {
		status.textContent = message;
		status.classList.toggle('is-error', isError);
	};

	const showLogin = (message = 'Sign in with an approved publisher account.', isError = false) => {
		loginPanel.hidden = false;
		dashboard.hidden = true;
		setAdminStatus(message, isError);
	};

	function refreshAdminData() {
		adminProducts = readAdminStorage(adminProductsStorageKey);
		const sales = readAdminStorage(adminSalesStorageKey);
		productList.innerHTML = adminProducts.length ? adminProducts.map((product) => 
			`<li><span>
		${escapeDropText(product.name)} 
		<small>
		${escapeDropText(product.section || 'home')}
		</small>
		</span>
		<strong>$
		${Number(product.price).toFixed(2)}
		</strong>
		<button class="admin-remove" 
		type="button" data-remove-admin-product="
		${escapeDropText(product.id)}" aria-label="Remove 
		${escapeDropText(product.name)}">Remove</button>
		</li>`).join('') : '<li>No products yet.</li>';
		productSelect.innerHTML = adminProducts.map((product) => `<option value="${product.id}">${escapeDropText(product.name)}</option>`).join('');
		salePrice.value = adminProducts.find((product) => product.id === productSelect.value)?.price ?? '';
		const totalUnits = sales.reduce((total, sale) => total + Number(sale.quantity), 0);
		const totalRevenue = sales.reduce((total, sale) => total + Number(sale.quantity) * Number(sale.unit_price), 0);
		adminPage.querySelector('[data-admin-units]').textContent = String(totalUnits);
		adminPage.querySelector('[data-admin-revenue]').textContent = `$${totalRevenue.toFixed(2)}`;
		adminPage.querySelector('[data-admin-entry-count]').textContent = String(sales.length);
		salesList.innerHTML = sales.slice(0, 30).map((sale) =>
			 `<li><span>
		${escapeDropText(sale.product_name)} 
		<small>
		${sale.quantity} sold / 
		${new Date(sale.sold_at).toLocaleDateString()}
		</small>
		</span>
		<strong>$
		${(Number(sale.quantity) * Number(sale.unit_price)).toFixed(2)}
		</strong>
		</li>`).join('') || '<li>No sales recorded yet.</li>';
	}

	function showDashboard() {
		loginPanel.hidden = true;
		dashboard.hidden = false;
		setAdminStatus('Publisher access verified. This admin demo saves products and sales in this browser only.');
		refreshAdminData();
	}

	async function verifyAdminPublisher() {
		const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
		if (userError) {
			showLogin(userError.message, true);
			return;
		}
		if (!user) {
			showLogin();
			return;
		}
		const { data: isPublisher, error: permissionError } = await supabaseClient.rpc('is_drop_publisher');
		if (permissionError) {
			showLogin(`Could not verify publisher access: ${permissionError.message}`, true);
			return;
		}
		if (!isPublisher) {
			const { error } = await supabaseClient.auth.signOut();
			showLogin(error ? `Publisher access is required. Sign out failed: ${error.message}` : 'This account does not have publisher access.', true);
			return;
		}
		showDashboard();
	}

	loginForm.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (!supabaseClient) {
			showLogin('Publisher sign-in is not connected. Check the Supabase setup.', true);
			return;
		}
		const submitButton = loginForm.querySelector('button[type="submit"]');
		submitButton.disabled = true;
		const email = loginForm.elements.email.value.trim();
		const password = loginForm.elements.password.value;
		loginForm.elements.password.value = '';
		try {
			const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
			if (error) {
				showLogin(error.message, true);
				return;
			}
			await verifyAdminPublisher();
		} catch (error) {
			showLogin(error.message || 'Publisher sign-in failed. Please try again.', true);
		} finally {
			submitButton.disabled = false;
		}
	});

	frontImageInput.addEventListener('change', () => {
		frontImageName.textContent = frontImageInput.files[0]?.name || 'No front image selected';
	});
	backImageInput.addEventListener('change', () => {
		backImageName.textContent = backImageInput.files[0]?.name || 'No back image selected';
	});

	productForm.addEventListener('submit', async (event) => {
		event.preventDefault();
		const formData = new FormData(productForm);
		const frontImageFile = formData.get('front_image');
		const backImageFile = formData.get('back_image');
		if (!frontImageFile?.type.startsWith('image/') || !backImageFile?.type.startsWith('image/')) {
			setAdminStatus('Choose both front and back image files for this product.', true);
			return;
		}
		if (frontImageFile.size + backImageFile.size > 1_500_000) {
			setAdminStatus('Choose front and back images with a combined size under 1.5 MB for browser storage.', true);
			return;
		}
		const readImage = (imageFile) => new Promise((resolve, reject) => {
			const reader = new FileReader();
			reader.addEventListener('load', () => resolve(reader.result), { once: true });
			reader.addEventListener('error', () => reject(new Error('The image could not be read.')), { once: true });
			reader.readAsDataURL(imageFile);
		});
		let frontImageData;
		let backImageData;
		try {
			[frontImageData, backImageData] = await Promise.all([readImage(frontImageFile), readImage(backImageFile)]);
			adminProducts.unshift({
				id: crypto.randomUUID(), name: formData.get('name').trim(), description: formData.get('description').trim(),
				price: Number(formData.get('price')), image_url: frontImageData, back_image_url: backImageData,
				category: formData.get('category'), section: formData.get('section')
			});
			saveAdminStorage(adminProductsStorageKey, adminProducts);
		} catch (error) {
			adminProducts = readAdminStorage(adminProductsStorageKey);
			setAdminStatus('The image could not be saved. Try a smaller image.', true);
			return;
		}
		productForm.reset();
		frontImageName.textContent = 'No front image selected';
		backImageName.textContent = 'No back image selected';
		setAdminStatus('Product saved in this browser and added to the store view.');
		refreshAdminData();
	});

	productList.addEventListener('click', (event) => {
		const removeButton = event.target.closest('[data-remove-admin-product]');
		if (!removeButton) return;
		const product = adminProducts.find((item) => item.id === removeButton.dataset.removeAdminProduct);
		if (!product || !window.confirm(`Remove ${product.name} from the store?`)) return;
		adminProducts = adminProducts.filter((item) => item.id !== product.id);
		saveAdminStorage(adminProductsStorageKey, adminProducts);
		refreshAdminData();
		setAdminStatus('Product removed from the store.');
	});

	productSelect.addEventListener('change', () => {
		salePrice.value = adminProducts.find((product) => product.id === productSelect.value)?.price ?? '';
	});

	saleForm.addEventListener('submit', (event) => {
		event.preventDefault();
		if (!productSelect.value) { setAdminStatus('Add a product before recording a sale.', true); return; }
		const product = adminProducts.find((item) => item.id === productSelect.value);
		const sales = readAdminStorage(adminSalesStorageKey);
		sales.unshift({ 
			product_id: 
			product.id, 
			product_name: 
			product.name, 
			quantity: 
			Number(saleForm.elements.quantity.value), unit_price: Number(salePrice.value), sold_at: new Date().toISOString() });
		saveAdminStorage(adminSalesStorageKey, sales);
		saleForm.reset();
		refreshAdminData();
		setAdminStatus('Sale saved in this browser.');
	});

	adminPage.querySelector('[data-admin-signout]').addEventListener('click', async () => {
		try {
			const { error } = await supabaseClient.auth.signOut();
			if (error) {
				setAdminStatus(`Sign out failed: ${error.message}`, true);
				return;
			}
			showLogin('You are signed out.');
		} catch (error) {
			setAdminStatus(error.message || 'Sign out failed. Please try again.', true);
		}
	});

	if (!supabaseClient) showLogin('Publisher sign-in is not connected. Check the Supabase setup.', true);
	else verifyAdminPublisher().catch((error) => showLogin(error.message || 'Could not verify publisher access.', true));
}
