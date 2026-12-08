/* =====================================================================
   CAVIAR LOUIE SHOP CONFIG
   Edit this file only for prices, Shopify variant IDs, the kit,
   and delivery zones. shop.js reads it. Keep prices matching Shopify.
   ===================================================================== */
window.CL_SHOP_CONFIG = {

  /* Shopify store on the shop subdomain. Cart permalink:
     https://shop.caviarlouie.com/cart/VARIANTID:QTY,VARIANTID:QTY */
  storeUrl: 'https://shop.caviarlouie.com',

  /* Optional discount code. null = none. Example: 'WELCOME10' */
  discountCode: null,

  /* Go straight to checkout (false) or stop at the Shopify cart (true) */
  stopAtCart: false,

  /* ---------- TINS (single 1 oz tins) ----------
     variantId: Shopify variant ID as a string, e.g. '45123456789012'.
     Leave null until the product exists in Shopify. */
  tins: [
    {
      id: 'golden-osetra',
      name: 'Golden Osetra',
      size: '1 oz',
      price: 204,
      note: 'Decadent & oceanic',
      description: 'These large, semi-soft golden pearls carry a luminous, honeyed tone. The flavor is rich and decadent with a brinier finish and deep savory depth.',
      image: 'images/tin-golden-osetra.webp',
      variantId: null
    },
    {
      id: 'classic-osetra',
      name: 'Classic Osetra',
      size: '1 oz',
      price: 170,
      note: 'Velvety & rich',
      description: 'This large pearl has a semi-firm texture and a decadent, almost meaty flavor. It is known for its luxurious, buttery mouthfeel, and it is best enjoyed on a blini.',
      image: 'images/tin-classic-osetra.webp',
      variantId: null
    },
    {
      id: 'kaluga-hybrid',
      name: 'Kaluga Hybrid',
      size: '1 oz',
      price: 147,
      note: 'Umami & refined',
      description: 'These robust pearls are bronze to chocolate brown, with a firmer texture and a noticeable pop. The flavor is gorgeously earthy, with deep umami and a clean, long finish.',
      image: 'images/tin-kaluga-hybrid.webp',
      variantId: null
    },
    {
      id: 'siberian-sturgeon',
      name: 'Siberian Sturgeon',
      size: '1 oz',
      price: 120,
      note: 'Nutty & cheesy',
      description: 'This medium-sized black pearl has a soft texture and is pleasantly nutty and briny, with a noticeably clean finish and tasting notes of parmesan cheese.',
      image: 'images/tin-siberian-sturgeon.webp',
      variantId: null
    },
    {
      id: 'california-white-sturgeon',
      name: 'California White Sturgeon',
      size: '1 oz',
      price: 113,
      note: 'Bold & buttery',
      description: 'This semi-soft, medium pearl has a beautiful depth of flavor. The tasting notes start earthy on the palate and finish with a satisfying, silky butteriness.',
      image: 'images/tin-california-white-sturgeon.webp',
      variantId: null
    }
  ],

  /* Build Your Own: number of tins in one BYO set */
  byo: { count: 3 },

  /* ---------- KITS ----------
     The customer picks 3 to 5 different tins. The kit essentials are added automatically.
     Kit price = the chosen tins + essentialsPrice. Lowest 420, highest 794.
     essentialsVariantId: Shopify variant ID of a $40 "Kit Essentials" product. Null until it exists. */
  kit: {
    id: 'kit',
    name: 'Caviar Louie Kit',
    min: 3,
    max: 5,
    essentialsPrice: 40,
    essentialsVariantId: null,
    image: 'images/kit-spread.webp',
    includes: [
      'Waxed canvas bag with the Caviar Louie EST. 2025 patch',
      'Insulated cooler with the Caviar Louie logo',
      'Spoons',
      'Torres Selecta chips',
      '5 oz crème fraîche',
      'Caviar opener'
    ]
  },

  /* ---------- DELIVERY AND PICKUP (pending sign off) ---------- */
  delivery: {
    pickup: {
      label: 'Pickup',
      price: 'Free',
      text: 'Free pickup at a Schnucks location in St. Louis. Location shared after you order.'
    },
    zones: [
      {
        label: 'Local delivery',
        price: 15,
        areas: ['Chesterfield', 'Creve Coeur', 'Town and Country', 'Frontenac', 'Ladue', 'Huntleigh', 'Kirkwood', 'Webster Groves', 'Clayton', 'Richmond Heights', 'Central West End']
      },
      {
        label: 'Extended delivery',
        price: 25,
        areas: ['South City', 'St. Charles', "O'Fallon"]
      }
    ],
    timing: 'Delivered within 24 hours. Need it sooner? Message us.',
    daytime: 'Daytime delivery only.',
    tipping: 'You can add a tip at checkout.',
    outside: 'Outside these areas? Message us at'
  },

  contact: {
    email: 'hello@caviarlouie.com',
    /* The number below had no source in the handoff, the client brief or the live site, so it is
       switched off. Restore both lines only after Sofia and Sloane confirm they want it public.
       phone: '(314) 325-6038',
       phoneHref: 'tel:+13143256038' */
    phone: null,
    phoneHref: null
  },

  storageKey: 'caviarLouieBag'
};
