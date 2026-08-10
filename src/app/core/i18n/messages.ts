export type SupportedLanguage = 'en' | 'sw' | 'fr';

export type MessageKey =
  | 'customer.title'
  | 'customer.subtitle'
  | 'customer.trackLink'
  | 'customer.phoneLabel'
  | 'customer.phoneHint'
  | 'customer.viewOrders'
  | 'customer.ordersTitle'
  | 'customer.dateFrom'
  | 'customer.dateTo'
  | 'customer.search'
  | 'customer.clear'
  | 'customer.noOrders'
  | 'customer.orderDetail'
  | 'customer.payMpesa'
  | 'customer.codBalance'
  | 'customer.staffLogin'
  | 'customer.signOut'
  | 'customer.backHome'
  | 'customer.apply'
  | 'customer.track'
  | 'customer.colOrder'
  | 'customer.colCreated'
  | 'customer.colStatus'
  | 'customer.colTotal'
  | 'customer.colPhone'
  | 'customer.colProduct'
  | 'customer.shop'
  | 'customer.cart'
  | 'customer.addToCart'
  | 'mpesa.title'
  | 'mpesa.phone'
  | 'mpesa.amount'
  | 'mpesa.pay'
  | 'mpesa.demoNote'
  | 'mpesa.success'
  | 'mpesa.configureApi'
  | 'mpesa.pending'
  | 'user.publicShop'
  | 'user.language'
  | 'user.switchPortal'
  | 'user.signOut'
  | 'user.close';

const en: Record<MessageKey, string> = {
  'customer.title': 'My deliveries',
  'customer.subtitle': 'Track parcels and pay COD securely with M-Pesa.',
  'customer.trackLink': 'Track with code',
  'customer.phoneLabel': 'Phone on your order',
  'customer.phoneHint': 'Use the same number you gave the merchant (e.g. 0712… or +254…).',
  'customer.viewOrders': 'View my orders',
  'customer.ordersTitle': 'Your orders',
  'customer.dateFrom': 'From date',
  'customer.dateTo': 'To date',
  'customer.search': 'Search order #, name, address',
  'customer.clear': 'Clear filters',
  'customer.noOrders': 'No orders match. Check your phone number or filters.',
  'customer.orderDetail': 'Order details',
  'customer.payMpesa': 'Pay with M-Pesa',
  'customer.codBalance': 'Amount due',
  'customer.staffLogin': 'Staff login',
  'customer.signOut': 'Sign out',
  'customer.backHome': 'Back',
  'customer.apply': 'Apply filters',
  'customer.track': 'Track shipment',
  'customer.colOrder': 'Order #',
  'customer.colCreated': 'Placed',
  'customer.colStatus': 'Status',
  'customer.colTotal': 'Total',
  'customer.colPhone': 'Phone',
  'customer.colProduct': 'Product',
  'customer.shop': 'Shop',
  'customer.cart': 'Cart',
  'customer.addToCart': 'Add to cart',
  'mpesa.title': 'M-Pesa payment',
  'mpesa.phone': 'M-Pesa phone',
  'mpesa.amount': 'Amount (KES)',
  'mpesa.pay': 'Send STK push',
  'mpesa.demoNote':
    'Demo: payment is simulated in the browser. Paste Daraja credentials on Cloud Functions for live STK.',
  'mpesa.success': 'STK push sent. Approve the prompt on your phone.',
  'mpesa.configureApi': 'Set apiBaseUrl in environment to your deployed API for live M-Pesa.',
  'mpesa.pending': 'Waiting for confirmation…',
  'user.publicShop': 'Public shop',
  'user.language': 'Language',
  'user.switchPortal': 'Switch portal / sign in',
  'user.signOut': 'Sign out',
  'user.close': 'Close',
};

const sw: Record<MessageKey, string> = {
  ...en,
  'customer.title': 'Mikleti yangu',
  'customer.subtitle': 'Fuatilia na kulipa COD kwa M-Pesa kwa usalama.',
  'customer.trackLink': 'Fuatilia kwa nambari',
  'customer.phoneLabel': 'Simu kwenye agizo',
  'customer.phoneHint': 'Tumia nambari ile ile uliyotoa muuzaji.',
  'customer.viewOrders': 'Ona maagizo yangu',
  'customer.ordersTitle': 'Maagizo yako',
  'customer.dateFrom': 'Kuanzia tarehe',
  'customer.dateTo': 'Hadi tarehe',
  'customer.search': 'Tafuta nambari, jina, anwani',
  'customer.clear': 'Futa vichujio',
  'customer.noOrders': 'Hakuna maagizo yanayolingana.',
  'customer.orderDetail': 'Maelezo ya agizo',
  'customer.payMpesa': 'Lipa kwa M-Pesa',
  'customer.codBalance': 'Kiasi kinachostahili',
  'customer.staffLogin': 'Ingia (wafanyakazi)',
  'customer.signOut': 'Toka',
  'customer.backHome': 'Rudi',
  'customer.apply': 'Tumia vichujio',
  'customer.track': 'Fuatilia',
  'customer.colOrder': 'Agizo #',
  'customer.colCreated': 'Tarehe',
  'customer.colStatus': 'Hali',
  'customer.colTotal': 'Jumla',
  'customer.colPhone': 'Simu',
  'customer.colProduct': 'Bidhaa',
  'customer.shop': 'Duka',
  'customer.cart': 'Kikapu',
  'customer.addToCart': 'Ongeza kwenye kikapu',
  'mpesa.title': 'Malipo ya M-Pesa',
  'mpesa.phone': 'Simu ya M-Pesa',
  'mpesa.amount': 'Kiasi (KES)',
  'mpesa.pay': 'Tuma STK',
  'mpesa.demoNote': 'Demo: malipo yatasimuliwa kwenye kivinjari.',
  'mpesa.success': 'STK imetumwa. Thibitisha kwenye simu.',
  'mpesa.configureApi': 'Weka apiBaseUrl kwa API iliyosambazwa kwa M-Pesa halisi.',
  'mpesa.pending': 'Inasubiri uthibitisho…',
  'user.publicShop': 'Duka la umma',
  'user.language': 'Lugha',
  'user.switchPortal': 'Badilisha portal / ingia',
  'user.signOut': 'Toka',
  'user.close': 'Funga',
};

const fr: Record<MessageKey, string> = {
  ...en,
  'customer.title': 'Mes livraisons',
  'customer.subtitle': 'Suivez vos colis et payez le COD via M-Pesa.',
  'customer.trackLink': 'Suivre avec le code',
  'customer.phoneLabel': 'Téléphone sur la commande',
  'customer.phoneHint': 'Utilisez le même numéro que chez le marchand.',
  'customer.viewOrders': 'Voir mes commandes',
  'customer.ordersTitle': 'Vos commandes',
  'customer.dateFrom': 'Du',
  'customer.dateTo': 'Au',
  'customer.search': 'Recherche n°, nom, adresse',
  'customer.clear': 'Réinitialiser',
  'customer.noOrders': 'Aucune commande ne correspond.',
  'customer.orderDetail': 'Détail de la commande',
  'customer.payMpesa': 'Payer avec M-Pesa',
  'customer.codBalance': 'Montant dû',
  'customer.staffLogin': 'Connexion équipe',
  'customer.signOut': 'Déconnexion',
  'customer.backHome': 'Retour',
  'customer.apply': 'Appliquer',
  'customer.track': 'Suivre',
  'customer.colOrder': 'Commande',
  'customer.colCreated': 'Date',
  'customer.colStatus': 'Statut',
  'customer.colTotal': 'Total',
  'customer.colPhone': 'Téléphone',
  'customer.colProduct': 'Produit',
  'customer.shop': 'Boutique',
  'customer.cart': 'Panier',
  'customer.addToCart': 'Ajouter au panier',
  'mpesa.title': 'Paiement M-Pesa',
  'mpesa.phone': 'Téléphone M-Pesa',
  'mpesa.amount': 'Montant (KES)',
  'mpesa.pay': 'Envoyer STK',
  'mpesa.demoNote': 'Démo : paiement simulé dans le navigateur.',
  'mpesa.success': 'STK envoyé. Validez sur votre téléphone.',
  'mpesa.configureApi': 'Configurez apiBaseUrl vers votre API pour le M-Pesa réel.',
  'mpesa.pending': 'En attente de confirmation…',
  'user.publicShop': 'Boutique publique',
  'user.language': 'Langue',
  'user.switchPortal': 'Changer de portail / connexion',
  'user.signOut': 'Déconnexion',
  'user.close': 'Fermer',
};

export const MESSAGES: Record<SupportedLanguage, Record<MessageKey, string>> = {
  en,
  sw,
  fr,
};
