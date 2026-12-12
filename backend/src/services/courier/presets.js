'use strict';

// Starting points for the "Custom connection" editor. They are plain data: the admin can change every line.
const STATUS_COMMON = { pending: 'booked', in_review: 'booked', hold: 'booked', picked_up: 'picked_up', in_transit: 'in_transit', delivered: 'delivered', partial_delivered: 'delivered', returned: 'returned', cancelled: 'cancelled' };

const PRESETS = {
  blank: {
    label: 'Blank (any courier with a JSON API)',
    note: 'Fill in the address and endpoints from the courier’s API document.',
    config: {
      base_url: 'https://', auth: { type: 'headers', headers: [{ name: 'Authorization', value: 'Bearer {cred.api_key}' }] },
      test: { path: '', method: 'GET' },
      book: { path: '/orders', method: 'POST', body: { invoice: '{order_no}', recipient_name: '{name}', recipient_phone: '{phone}', recipient_address: '{address}', cod_amount: '{cod}', note: '{note}' }, consignment_path: 'data.id', status_path: 'data.status', tracking_url: '' },
      status: { path: '/orders/{consignment_id}', method: 'GET', status_path: 'data.status' },
      status_map: STATUS_COMMON, webhook: { auth_header: 'authorization', consignment_path: 'consignment_id', status_path: 'status' },
    },
  },
  steadfast: {
    label: 'Steadfast (same as built-in)',
    note: 'Needs API key + secret key.',
    config: {
      base_url: 'https://portal.packzy.com/api/v1', auth: { type: 'headers', headers: [{ name: 'Api-Key', value: '{cred.api_key}' }, { name: 'Secret-Key', value: '{cred.api_secret}' }] },
      test: { path: '/get_balance', method: 'GET' },
      book: { path: '/create_order', method: 'POST', body: { invoice: '{order_no}', recipient_name: '{name}', recipient_phone: '{phone}', recipient_address: '{address}', cod_amount: '{cod}', note: '{note}' }, consignment_path: 'consignment.consignment_id', status_path: 'consignment.status', tracking_path: 'consignment.tracking_code', tracking_url: 'https://steadfast.com.bd/t/{tracking}' },
      status: { path: '/status_by_cid/{consignment_id}', method: 'GET', status_path: 'delivery_status' },
      status_map: { pending: 'booked', in_review: 'booked', hold: 'booked', delivered: 'delivered', partial_delivered: 'delivered', cancelled: 'returned', delivered_approval_pending: 'delivered', cancelled_approval_pending: 'returning' },
      webhook: { auth_header: 'authorization', consignment_path: 'consignment_id', status_path: 'status' },
    },
  },
  pathao: {
    label: 'Pathao',
    note: 'Needs client ID, client secret, merchant email, password and store ID. Pathao works out city/zone from the address text.',
    config: {
      base_url: 'https://api-hermes.pathao.com',
      auth: { type: 'token_login', token: { url: '/aladdin/api/v1/issue-token', method: 'POST', body: { client_id: '{cred.client_id}', client_secret: '{cred.client_secret}', username: '{cred.username}', password: '{cred.password}', grant_type: 'password' }, token_path: 'access_token', expires_path: 'expires_in', header_name: 'Authorization', header_value: 'Bearer {token}' } },
      test: { path: '/aladdin/api/v1/stores', method: 'GET' },
      book: { path: '/aladdin/api/v1/orders', method: 'POST', body: { store_id: '{cred.store_id}', merchant_order_id: '{order_no}', recipient_name: '{name}', recipient_phone: '{phone}', recipient_address: '{address}', delivery_type: 48, item_type: 2, item_quantity: '{item_count}', item_weight: '{weight}', amount_to_collect: '{cod}', item_description: '{items}', special_instruction: '{note}' }, consignment_path: 'data.consignment_id', status_path: 'data.order_status' },
      status: { path: '/aladdin/api/v1/orders/{consignment_id}/info', method: 'GET', status_path: 'data.order_status' },
      status_map: { pending: 'booked', 'pickup requested': 'booked', picked: 'picked_up', 'in transit': 'in_transit', delivered: 'delivered', 'partial delivery': 'delivered', return: 'returning', 'returned to merchant': 'returned', 'pickup cancelled': 'cancelled' },
      webhook: { auth_header: 'x-pathao-signature', consignment_path: 'consignment_id', status_path: 'order_status' },
    },
  },
  redx: {
    label: 'RedX',
    note: 'Needs the API access token. Delivery area is taken from the order’s area text; for exact matching use the built-in RedX connection.',
    config: {
      base_url: 'https://openapi.redx.com.bd/v1.0.0-beta', auth: { type: 'headers', headers: [{ name: 'API-ACCESS-TOKEN', value: 'Bearer {cred.api_key}' }] },
      test: { path: '/areas', method: 'GET' },
      book: { path: '/parcel', method: 'POST', body: { customer_name: '{name}', customer_phone: '{phone}', delivery_area: '{area}', customer_address: '{address}', merchant_invoice_id: '{order_no}', cash_collection_amount: '{cod}', parcel_weight: 500, instruction: '{note}', value: '{cod}' }, consignment_path: 'tracking_id', status_path: '' },
      status: { path: '/parcel/track/{consignment_id}', method: 'GET', status_path: 'tracking.0.message_en' },
      status_map: { 'ready-for-delivery': 'booked', 'delivery-in-progress': 'in_transit', delivered: 'delivered', returned: 'returned', cancelled: 'cancelled' },
      webhook: { auth_header: 'authorization', consignment_path: 'tracking_id', status_path: 'status' },
    },
  },
};

module.exports = { PRESETS };
