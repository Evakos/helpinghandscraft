// UK delivery prices. These must match the WooCommerce shipping zone "United Kingdom" (flat rate and free shipping minimum).
export const FREE_DELIVERY_OVER = 30;
export const UK_DELIVERY = 3.95;

export const deliveryFor = (subtotal) => (subtotal >= FREE_DELIVERY_OVER ? 0 : UK_DELIVERY);
