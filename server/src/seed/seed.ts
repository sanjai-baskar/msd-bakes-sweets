import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db';
import { env } from '../config/env';
import { Branch } from '../models/Branch';
import { Category } from '../models/Category';
import { Product } from '../models/Product';
import { ProductVariant } from '../models/ProductVariant';
import { Settings } from '../models/Settings';
import { User } from '../models/User';
import { logger } from '../utils/logger';

const DEFAULT_TIMINGS = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
  day,
  open: '06:00',
  close: '23:00',
  closed: false
}));

// Warm artisanal SVG placeholder data URIs / curated SVG illustrations? Even better, clean high-resolution Unsplash bakery photo URLs with fallback or local crisp SVG data URLs?
// Wait: Section 2.5 says "Use placeholders at 4:5 and 16:9 with alt text." Let's use clean inline-served or SVG-based warm bakery illustrations OR reliable static SVG/data or local assets in client/public/images!
// Putting crisp custom SVG / generated PNG/SVG assets in client/public/images/... guarantees zero broken external links offline or online!
const BRANCH_DATA = [
  {
    name: 'Mylampatty Main Branch',
    slug: 'main-street',
    address: { line1: 'Mylampatty', city: 'Karur', pincode: '621301', lat: 10.9601, lng: 78.0766 },
    phone: '+91 98765 43210',
    timings: DEFAULT_TIMINGS,
    servicePincodes: ['621301', '639001', '639002'],
    deliveryFee: 5000,
    freeDeliveryAbove: 80000,
    isActive: true
  },
  {
    name: 'Market Road Branch',
    slug: 'market-road',
    address: { line1: '18 Market Road', city: 'Karur', pincode: '639003', lat: 10.9577, lng: 78.0819 },
    phone: '+91 98765 43210',
    timings: DEFAULT_TIMINGS,
    servicePincodes: ['639003', '639004'],
    deliveryFee: 5000,
    freeDeliveryAbove: 80000,
    isActive: true
  },
  {
    name: 'Bypass Branch',
    slug: 'bypass-branch',
    address: { line1: '7 Bypass Junction', city: 'Karur', pincode: '639005', lat: 10.9482, lng: 78.0688 },
    phone: '+91 98765 43210',
    timings: DEFAULT_TIMINGS,
    servicePincodes: ['639005', '639006'],
    deliveryFee: 5000,
    freeDeliveryAbove: 80000,
    isActive: true
  }
];

const CATEGORY_DATA = [
  {
    name: 'Cakes',
    slug: 'cakes',
    description: 'Hand-layered celebration cakes baked fresh every morning with real cream and Belgian chocolate.',
    image: '/images/cat-cakes.svg',
    sortOrder: 1,
    isActive: true,
    type: 'cake' as const
  },
  {
    name: 'Snacks',
    slug: 'snacks',
    description: 'Flaky croissants, warm puffs, garlic bread and fudgy brownies straight from the deck oven.',
    image: '/images/cat-snacks.svg',
    sortOrder: 2,
    isActive: true,
    type: 'snack' as const
  },
  {
    name: 'Hampers',
    slug: 'hampers',
    description: 'Curated bakery gift boxes packed for festivals, birthdays and cosy tea-time gatherings.',
    image: '/images/cat-hampers.svg',
    sortOrder: 3,
    isActive: true,
    type: 'hamper' as const
  }
];

export async function seedDatabase(): Promise<void> {
  await Settings.findOneAndUpdate(
    { key: 'default' },
    {
      $set: {
        brandName: 'MSD Bakes and Sweets',
        'upi.payeeName': 'MSD Bakes and Sweets'
      },
      $setOnInsert: {
        key: 'default',
        gstPercent: 5,
        egglessSurchargePerKg: 10000,
        minOrderAmount: 30000,
        'upi.id': 'bakery@upi',
        'upi.qrImageUrl': '',
        upiProofWindowMinutes: 30,
        maxProofAttempts: 3,
        codEnabled: true,
        upiEnabled: true,
        currency: 'INR',
        leadTimeHours: 24
      }
    },
    { upsert: true, new: true }
  );

  const branches: Record<string, any> = {};
  for (const b of BRANCH_DATA) {
    const doc = await Branch.findOneAndUpdate({ slug: b.slug }, b, { upsert: true, new: true });
    branches[b.slug] = doc;
  }

  const categories: Record<string, any> = {};
  for (const c of CATEGORY_DATA) {
    const doc = await Category.findOneAndUpdate({ slug: c.slug }, c, { upsert: true, new: true });
    categories[c.slug] = doc;
  }

  const allBranchIds = Object.values(branches).map((b) => b._id);

  const productsSeed = [
    {
      name: 'Classic Chocolate Truffle Cake',
      slug: 'classic-chocolate-truffle-cake',
      categorySlug: 'cakes',
      description:
        'Rich dark-cocoa sponge layered with silky 54% Belgian chocolate ganache. A timeless favourite for birthdays and anniversaries.',
      ingredients: 'Dark couverture chocolate, cocoa powder, fresh dairy cream, unbleached flour, butter, sugar.',
      allergens: 'Wheat, Dairy. Optional eggless.',
      image: '/images/cake-truffle.svg',
      priceUnit: 'per_kg' as const,
      hasEggless: true,
      tags: ['bestseller', 'chocolate'],
      variants: [
        { label: '500 g', weightKg: 0.5, price: 45000, sku: 'TRUF-500' },
        { label: '1 kg', weightKg: 1, price: 85000, sku: 'TRUF-1000' }
      ],
      madeToOrder: true
    },
    {
      name: 'Black Forest Cake',
      slug: 'black-forest-cake',
      categorySlug: 'cakes',
      description:
        'Light chocolate sponge brushed with cherry syrup, layered with whipped fresh cream, dark cherries and chocolate curls.',
      ingredients: 'Cocoa sponge, fresh whipped cream, tart cherries, dark chocolate shavings.',
      allergens: 'Wheat, Dairy. Optional eggless.',
      image: '/images/cake-blackforest.svg',
      priceUnit: 'per_kg' as const,
      hasEggless: true,
      tags: ['bestseller'],
      variants: [
        { label: '500 g', weightKg: 0.5, price: 40000, sku: 'BLKF-500' },
        { label: '1 kg', weightKg: 1, price: 78000, sku: 'BLKF-1000' }
      ],
      madeToOrder: true
    },
    {
      name: 'Red Velvet Cake',
      slug: 'red-velvet-cake',
      categorySlug: 'cakes',
      description:
        'Velvety crimson cocoa crumb paired with tangy cream-cheese frosting, finished with fine red velvet crumbs.',
      ingredients: 'Buttermilk, cocoa, cream cheese, butter, vanilla bean, unbleached flour.',
      allergens: 'Wheat, Dairy. Optional eggless.',
      image: '/images/cake-redvelvet.svg',
      priceUnit: 'per_kg' as const,
      hasEggless: true,
      tags: ['new'],
      variants: [
        { label: '500 g', weightKg: 0.5, price: 50000, sku: 'REDV-500' },
        { label: '1 kg', weightKg: 1, price: 95000, sku: 'REDV-1000' }
      ],
      madeToOrder: true
    },
    {
      name: 'Pineapple Fresh Cream Cake',
      slug: 'pineapple-fresh-cream-cake',
      categorySlug: 'cakes',
      description:
        'Airy vanilla sponge layered with house-stewed pineapple compote and lightly sweetened whipped cream.',
      ingredients: 'Pineapple compote, vanilla sponge, fresh dairy cream, cane sugar.',
      allergens: 'Wheat, Dairy. Optional eggless.',
      image: '/images/cake-pineapple.svg',
      priceUnit: 'per_kg' as const,
      hasEggless: true,
      tags: ['classic'],
      variants: [
        { label: '500 g', weightKg: 0.5, price: 38000, sku: 'PINE-500' },
        { label: '1 kg', weightKg: 1, price: 72000, sku: 'PINE-1000' }
      ],
      madeToOrder: true
    },
    {
      name: 'Butter Croissant (pack of 4)',
      slug: 'butter-croissant-pack-4',
      categorySlug: 'snacks',
      description:
        '27-layer laminated croissants made with cultured butter, baked until golden, crisp and honeycomb-tender inside.',
      ingredients: 'French-style cultured butter, T55 flour, milk, yeast, sea salt.',
      allergens: 'Wheat, Dairy.',
      image: '/images/snack-croissant.svg',
      priceUnit: 'per_box' as const,
      hasEggless: false,
      tags: ['bestseller', 'morning'],
      variants: [{ label: 'Box of 4', weightKg: null, price: 22000, sku: 'CROI-4' }],
      madeToOrder: false,
      // Unavailable at Bypass Branch to test per-branch availability!
      unavailableAtSlug: 'bypass-branch'
    },
    {
      name: 'Veg Puff (pack of 6)',
      slug: 'veg-puff-pack-6',
      categorySlug: 'snacks',
      description:
        'Crisp puff pastry parcels filled with spiced potato, green peas, carrots and roasted cumin.',
      ingredients: 'Puff pastry, potatoes, green peas, carrots, onions, whole spices.',
      allergens: 'Wheat, Dairy.',
      image: '/images/snack-puff.svg',
      priceUnit: 'per_box' as const,
      hasEggless: true,
      egglessFlat: 0,
      tags: ['bestseller', 'savory'],
      variants: [{ label: 'Box of 6', weightKg: null, price: 15000, sku: 'PUFF-6' }],
      madeToOrder: false
    },
    {
      name: 'Cheese Garlic Bread',
      slug: 'cheese-garlic-bread',
      categorySlug: 'snacks',
      description:
        'Soft herb loaf baked with roasted garlic butter, mozzarella and cheddar until bubbly and golden.',
      ingredients: 'Artisan bread, roasted garlic, cultured butter, mozzarella, cheddar, oregano.',
      allergens: 'Wheat, Dairy.',
      image: '/images/snack-garlicbread.svg',
      priceUnit: 'per_box' as const,
      hasEggless: true,
      egglessFlat: 0,
      tags: ['savory'],
      variants: [{ label: 'Box (6 slices)', weightKg: null, price: 18000, sku: 'GARB-6' }],
      madeToOrder: false
    },
    {
      name: 'Fudge Brownie (box of 6)',
      slug: 'fudge-brownie-box-6',
      categorySlug: 'snacks',
      description:
        'Crinkly-top dark chocolate brownies with a dense, gooey centre and toasted walnut crunch.',
      ingredients: '70% dark chocolate, butter, brown sugar, cocoa, walnuts.',
      allergens: 'Wheat, Dairy, Tree Nuts.',
      image: '/images/snack-brownie.svg',
      priceUnit: 'per_box' as const,
      hasEggless: true,
      egglessFlat: 0,
      tags: ['bestseller', 'chocolate'],
      variants: [{ label: 'Box of 6', weightKg: null, price: 32000, sku: 'BRWN-6' }],
      madeToOrder: false
    },
    {
      name: 'Festive Sweet Hamper',
      slug: 'festive-sweet-hamper',
      categorySlug: 'hampers',
      description:
        'A keepsake gift box filled with brownies, almond biscotti, chocolate truffles and spiced tea cake.',
      ingredients: 'Assorted baked treats, dark chocolate, roasted almonds, butter.',
      allergens: 'Wheat, Dairy, Tree Nuts.',
      image: '/images/hamper-festive.svg',
      priceUnit: 'per_box' as const,
      hasEggless: false,
      tags: ['gift', 'bestseller'],
      variants: [
        { label: 'Standard', weightKg: null, price: 99900, sku: 'HAMP-FEST-STD' },
        { label: 'Premium', weightKg: null, price: 179900, sku: 'HAMP-FEST-PRM' }
      ],
      madeToOrder: false
    },
    {
      name: 'Tea-Time Snack Hamper',
      slug: 'tea-time-snack-hamper',
      categorySlug: 'hampers',
      description:
        'Everything for an unhurried evening tea: butter croissants, cheese straws, brownies and house-baked rusks.',
      ingredients: 'Croissants, cheese straws, brownies, cardamom rusks.',
      allergens: 'Wheat, Dairy.',
      image: '/images/hamper-teatime.svg',
      priceUnit: 'per_box' as const,
      hasEggless: false,
      tags: ['gift', 'new'],
      variants: [{ label: 'Standard', weightKg: null, price: 74900, sku: 'HAMP-TEA-STD' }],
      madeToOrder: false
    }
  ];

  for (const item of productsSeed) {
    const categoryId = categories[item.categorySlug]._id;
    const basePrice = Math.min(...item.variants.map((v) => v.price));
    const availability = allBranchIds.map((bId) => {
      const isUnavailableBranch =
        item.unavailableAtSlug && String(branches[item.unavailableAtSlug]._id) === String(bId);
      return {
        branchId: bId,
        isAvailable: !isUnavailableBranch,
        stock: item.madeToOrder ? null : isUnavailableBranch ? 0 : 20
      };
    });

    const product = await Product.findOneAndUpdate(
      { slug: item.slug },
      {
        $set: {
          name: item.name,
          slug: item.slug,
          categoryId,
          description: item.description,
          ingredients: item.ingredients,
          allergens: item.allergens,
          images: [{ url: item.image, alt: item.name }],
          basePrice,
          priceUnit: item.priceUnit,
          hasEggless: item.hasEggless,
          egglessFlat: item.egglessFlat,
          gstApplicable: true,
          tags: item.tags,
          availability,
          status: 'published'
        }
      },
      { upsert: true, new: true }
    );

    for (let idx = 0; idx < item.variants.length; idx++) {
      const v = item.variants[idx];
      await ProductVariant.findOneAndUpdate(
        { sku: v.sku },
        {
          $set: {
            productId: product._id,
            label: v.label,
            weightKg: v.weightKg,
            price: v.price,
            sku: v.sku,
            isActive: true,
            sortOrder: idx
          }
        },
        { upsert: true, new: true }
      );
    }
  }

  const adminPasswordHash = await bcrypt.hash(env.SEED_ADMIN_PASSWORD, 12);
  await User.findOneAndUpdate(
    { email: env.SEED_ADMIN_EMAIL.toLowerCase() },
    {
      $setOnInsert: {
        name: 'Bakery Admin',
        email: env.SEED_ADMIN_EMAIL.toLowerCase(),
        passwordHash: adminPasswordHash,
        role: 'admin',
        isActive: true,
        mustChangePassword: true
      }
    },
    { upsert: true, new: true }
  );

  const staffPasswordHash = await bcrypt.hash(env.SEED_ADMIN_PASSWORD, 12);
  await User.findOneAndUpdate(
    { email: 'staff1@bakery.local' },
    {
      $setOnInsert: {
        name: 'Main Street Staff',
        email: 'staff1@bakery.local',
        passwordHash: staffPasswordHash,
        role: 'staff',
        branchId: branches['main-street']._id,
        isActive: true,
        mustChangePassword: true
      }
    },
    { upsert: true, new: true }
  );

  logger.info('Seed completed successfully');
}

if (require.main === module) {
  connectDB()
    .then(() => seedDatabase())
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
