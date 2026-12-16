<?php
// Shop side of hhc_import.py. Runs inside the WordPress container. Dry run unless the plan says apply.
define('WP_USE_THEMES', false);
require '/var/www/html/wp-load.php';
require_once ABSPATH . 'wp-admin/includes/media.php';
require_once ABSPATH . 'wp-admin/includes/file.php';
require_once ABSPATH . 'wp-admin/includes/image.php';
add_filter('woocommerce_email_enabled_new_product', '__return_false');

$plan = json_decode(file_get_contents('/tmp/hhc_import_plan.json'), true);

// Undo: put back what a previous apply changed. Products it created go to draft (never deleted).
if (isset($plan['undo'])) {
	$n = 0;
	foreach ($plan['undo'] as $id => $b) {
		$p = wc_get_product((int) $id); if (!$p) continue;
		if (!empty($b['created'])) { $p->set_status('draft'); }
		else {
			$p->set_status($b['status']); $p->set_regular_price((string) $b['regular_price']);
			$p->set_description($b['description']); $p->set_stock_status($b['stock_status']);
			$p->set_image_id($b['image_id'] ?: '');
		}
		$p->save(); $n++;
	}
	wc_recount_all_terms(); wc_delete_product_transients();
	echo '@@RESULT@@' . json_encode(['counts' => ['update' => $n, 'create' => 0, 'draft' => 0, 'images' => 0], 'rows' => [], 'backup' => []]);
	exit;
}
$apply = !empty($plan['apply']);
$supplier = $plan['supplier'];

function hhc_norm($s) { return strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) $s)); }
function hhc_digits($s) { $d = preg_replace('/\D/', '', (string) $s); return strlen($d) >= 5 ? $d : ''; }

// Index every product (any status except trash) by code, supplier code, barcode and the digits of its code.
global $wpdb;
$meta = $wpdb->get_results("SELECT p.ID, p.post_status, m.meta_key, m.meta_value FROM {$wpdb->posts} p
  JOIN {$wpdb->postmeta} m ON m.post_id = p.ID
  WHERE p.post_type = 'product' AND p.post_status IN ('publish','draft','pending','private')
  AND m.meta_key IN ('_sku','_hhc_supplier_code','_global_unique_id','_hhc_supplier')");
$byCode = []; $byDigits = []; $byEan = []; $supplierOf = []; $skuOf = [];
foreach ($meta as $r) {
	$v = trim($r->meta_value); if ($v === '') continue; $id = (int) $r->ID;
	if ($r->meta_key === '_sku' || $r->meta_key === '_hhc_supplier_code') {
		$byCode[hhc_norm($v)] = $id;
		$d = hhc_digits($v);
		if ($d) $byDigits[$d] = isset($byDigits[$d]) && $byDigits[$d] !== $id ? -1 : $id; // -1 = ambiguous
		if ($r->meta_key === '_sku') $skuOf[$id] = $v;
	} elseif ($r->meta_key === '_global_unique_id') {
		$byEan[preg_replace('/\D/', '', $v)] = $id;
	} else {
		$supplierOf[$id] = $v;
	}
}

$counts = ['update' => 0, 'create' => 0, 'draft' => 0, 'images' => 0];
$rows = []; $backup = []; $seen = [];

function hhc_backup(&$backup, $p) {
	if (isset($backup[$p->get_id()])) return;
	$backup[$p->get_id()] = ['status' => $p->get_status(), 'regular_price' => $p->get_regular_price(),
		'description' => $p->get_description(), 'stock_status' => $p->get_stock_status(), 'image_id' => $p->get_image_id()];
}
function hhc_images($p, $urls, $apply, &$counts) {
	if ($p->get_image_id() || !$urls) return '';
	if (!$apply) { $counts['images']++; return 'photo to add'; }
	$ids = [];
	foreach ($urls as $u) { $id = media_sideload_image($u, $p->get_id(), $p->get_name(), 'id'); if (!is_wp_error($id)) $ids[] = $id; }
	if (!$ids) return 'photo download failed';
	$p->set_image_id(array_shift($ids)); $p->set_gallery_image_ids($ids); $counts['images']++;
	return 'photo added';
}
function hhc_category_id($name, $apply) {
	if ($name === '') return 0;
	$t = get_term_by('name', $name, 'product_cat');
	if ($t) return (int) $t->term_id;
	if (!$apply) return 0;
	$n = wp_insert_term($name, 'product_cat');
	return is_wp_error($n) ? 0 : (int) $n['term_id'];
}

foreach ($plan['items'] as $it) {
	$id = 0;
	if ($it['ean'] && isset($byEan[$it['ean']])) $id = $byEan[$it['ean']];
	if (!$id && $it['code'] !== '' && isset($byCode[hhc_norm($it['code'])])) $id = $byCode[hhc_norm($it['code'])];
	if (!$id && empty($it['no_digits']) && ($d = hhc_digits($it['code'])) && isset($byDigits[$d]) && $byDigits[$d] > 0) $id = $byDigits[$d];

	if ($id) {
		$seen[$id] = true;
		$p = wc_get_product($id); if (!$p) continue;
		$old = $p->get_regular_price(); $notes = [];
		if ($apply) hhc_backup($backup, $p);
		if ($it['price'] && (float) $old !== (float) $it['price']) { $p->set_regular_price((string) $it['price']); }
		if ($it['stock']) $p->set_stock_status($it['stock']);
		if ($it['description'] !== '' && trim(wp_strip_all_tags($p->get_description())) === '') { $p->set_description($it['description']); $notes[] = 'description added'; }
		if ($it['ean'] && method_exists($p, 'set_global_unique_id')) { try { $p->set_global_unique_id($it['ean']); } catch (Exception $e) {} }
		if (!empty($plan['publish_matched']) && $p->get_status() !== 'publish' && $it['stock'] !== 'outofstock') { $p->set_status('publish'); $notes[] = 'republished'; }
		$n = hhc_images($p, $it['images'], $apply, $counts); if ($n) $notes[] = $n;
		if ($it['warn']) $notes[] = $it['warn'];
		if ($apply) {
			$p->save();
			update_post_meta($id, '_hhc_supplier', $supplier);
			update_post_meta($id, '_hhc_supplier_code', $it['code']);
			if ($it['trade'] !== null) update_post_meta($id, '_hhc_trade_price', $it['trade']);
		}
		$counts['update']++;
		$rows[] = ['action' => 'update', 'code' => $it['code'], 'id' => $id, 'name' => $p->get_name(), 'old_price' => $old, 'new_price' => $it['price'], 'note' => implode('; ', $notes)];
	} elseif (empty($plan['no_new'])) {
		$counts['create']++; $note = $it['warn'];
		if ($apply) {
			$p = new WC_Product_Simple();
			$p->set_name($it['name'] ?: $it['code']);
			try { $p->set_sku($it['code']); } catch (Exception $e) { $note .= ' sku clash'; }
			if ($it['price']) $p->set_regular_price((string) $it['price']);
			if ($it['description'] !== '') $p->set_description($it['description']);
			if ($it['stock']) $p->set_stock_status($it['stock']);
			if ($it['ean'] && method_exists($p, 'set_global_unique_id')) { try { $p->set_global_unique_id($it['ean']); } catch (Exception $e) {} }
			$cat = hhc_category_id($it['category'], true); if ($cat) $p->set_category_ids([$cat]);
			$p->set_status($plan['create_new_as'] === 'publish' ? 'publish' : 'draft');
			$newId = $p->save();
			update_post_meta($newId, '_hhc_supplier', $supplier);
			update_post_meta($newId, '_hhc_supplier_code', $it['code']);
			update_post_meta($newId, '_hhc_created_by_import', 1);
			if ($it['trade'] !== null) update_post_meta($newId, '_hhc_trade_price', $it['trade']);
			$n = hhc_images($p, $it['images'], true, $counts); if ($n) { $note = trim("$note $n"); $p->save(); }
			$backup[$newId] = ['created' => true];
		} elseif ($it['images']) { $counts['images']++; }
		$rows[] = ['action' => 'new', 'code' => $it['code'], 'id' => $apply ? $newId : '', 'name' => $it['name'], 'old_price' => '', 'new_price' => $it['price'], 'note' => trim($note)];
	}
}

// Products this supplier should cover but which are not in the file: draft them (never delete).
if (!empty($plan['draft_missing'])) {
	$scope = [];
	foreach ($plan['scope'] as $c) { $n = hhc_norm($c); if (isset($byCode[$n])) $scope[$byCode[$n]] = true; }
	foreach ($supplierOf as $id => $s) if ($s === $supplier) $scope[$id] = true;
	foreach (array_keys($scope) as $id) {
		if (isset($seen[$id])) continue;
		$p = wc_get_product($id); if (!$p || $p->get_status() !== 'publish') continue;
		if ($apply) { hhc_backup($backup, $p); $p->set_status('draft'); $p->save(); }
		$counts['draft']++;
		$rows[] = ['action' => 'draft', 'code' => $skuOf[$id] ?? '', 'id' => $id, 'name' => $p->get_name(), 'old_price' => $p->get_regular_price(), 'new_price' => '', 'note' => 'not in supplier file'];
	}
}

if ($apply) { wc_recount_all_terms(); wc_delete_product_transients(); }
echo '@@RESULT@@' . json_encode(['counts' => $counts, 'rows' => $rows, 'backup' => $backup]);
