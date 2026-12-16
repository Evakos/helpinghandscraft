<?php
/*
 * Plugin Name: HHC checkout branding
 * Description: Makes the WooCommerce checkout and order pages on api.helpinghandscraft.co.uk look like the Helping Hands Craft storefront,
 * and sends shoppers who land on the backend's own shop, cart or home page back to the storefront.
 */
const HHC_STOREFRONT = 'https://helpinghandscraft.co.uk';

add_action('template_redirect', function () {
	if (is_admin() || wp_doing_ajax() || (defined('REST_REQUEST') && REST_REQUEST)) return;
	if (function_exists('is_cart') && is_cart()) { wp_redirect(HHC_STOREFRONT . '/cart', 302); exit; }
	// Checkout now happens on the storefront (/checkout, via the Store API). The order-received and order-pay pages stay here.
	if (function_exists('is_checkout') && is_checkout() && !is_wc_endpoint_url()) { wp_redirect(HHC_STOREFRONT . '/checkout', 302); exit; }
	if (function_exists('is_shop') && is_shop()) { wp_redirect(HHC_STOREFRONT . '/shop', 302); exit; }
	if (is_front_page()) { wp_redirect(HHC_STOREFRONT . '/', 302); exit; }
});

add_action('wp_head', function () {
	if (!function_exists('is_checkout') || !(is_checkout() || is_account_page())) return;
	?>
	<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
	<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Lato:wght@400;700&display=swap" rel="stylesheet">
	<style>
	body { background: #f8fbfc; color: #3b3c6a; font-family: 'Lato', sans-serif; }
	header.wp-block-template-part, footer.wp-block-template-part { display: none; }
	.hhc-bar { background: #3b3c6a; color: #fff; text-align: center; font: 600 0.78rem/1 'Lato', sans-serif; letter-spacing: 0.14em; text-transform: uppercase; padding: 0.7rem 1rem; }
	.hhc-head { display: flex; align-items: center; justify-content: space-between; max-width: 1100px; margin: 0 auto; padding: 1.25rem 1.5rem; }
	.hhc-head a { color: #3b3c6a; text-decoration: none; }
	.hhc-brand { display: flex; align-items: center; gap: 0.6rem; font: 600 1.3rem/1 'Cormorant Garamond', Georgia, serif; }
	.hhc-brand img { height: 40px; width: auto; }
	.hhc-back { font-size: 0.9rem; }
	h1, h2, h3, .wp-block-post-title { font-family: 'Cormorant Garamond', Georgia, serif !important; color: #3b3c6a; }
	.wc-block-components-button:not(.is-link), .wp-element-button, button.button { background: #3b3c6a !important; color: #fff !important; border-radius: 6px !important; font-family: 'Lato', sans-serif !important; font-weight: 700 !important; }
	.wc-block-components-button:not(.is-link):hover { background: #d0468a !important; }
	.wc-block-components-text-input input, .wc-block-components-combobox input, .wc-blocks-components-select select { border-radius: 6px !important; border-color: rgba(59,60,106,0.35) !important; }
	.wc-block-checkout__sidebar, .wc-block-components-order-summary { background: #fff; border-radius: 8px; }
	a { color: #3b3c6a; }
	.hhc-foot { text-align: center; font-size: 0.85rem; color: #6b6c8f; padding: 2.5rem 1rem; }
	</style>
	<?php
});

add_action('wp_body_open', function () {
	if (!function_exists('is_checkout') || !(is_checkout() || is_account_page())) return;
	echo '<div class="hhc-bar">Free UK delivery on orders over £30</div>';
	echo '<div class="hhc-head"><a class="hhc-brand" href="' . esc_url(HHC_STOREFRONT) . '/"><img src="' . esc_url(HHC_STOREFRONT) . '/logo.svg" alt="">Helping Hands Craft</a>';
	echo '<a class="hhc-back" href="' . esc_url(HHC_STOREFRONT) . '/cart">&larr; Back to basket</a></div>';
});

add_action('wp_footer', function () {
	if (!function_exists('is_checkout') || !(is_checkout() || is_account_page())) return;
	echo '<p class="hhc-foot">&copy; ' . esc_html(gmdate('Y')) . ' Helping Hands Craft</p>';
});
