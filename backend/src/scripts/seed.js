require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const {
  Shop,
  User,
  ShopSettings,
  Product,
  ProductVariant,
  Customer,
  Sale,
  SaleItem,
  Expense,
  StockMovement
} = require('../models');

const INITIAL_USER = {
  shopName: 'T SMART Studio',
  fullName: 'Shafi Ahamed',
  email: 'admin@tsmart.com',
  password: 'Password@123',
  role: 'owner'
};

async function ensureCollections() {
  const models = [
    Shop,
    User,
    ShopSettings,
    Product,
    ProductVariant,
    Customer,
    Sale,
    SaleItem,
    Expense,
    StockMovement
  ];

  for (const Model of models) {
    await Model.createCollection();
    await Model.syncIndexes();
  }
}

async function seedInitialUser() {
  await connectDB(process.env.MONGODB_URI);
  console.log('Connected to MongoDB.');

  await ensureCollections();
  console.log('All 10 collections and indexes verified.');

  let user = await User.findOne({ email: INITIAL_USER.email });
  if (user) {
    console.log(`Initial user already exists: ${user.email} (id: ${user._id})`);
    await mongoose.disconnect();
    return;
  }

  const shop = await Shop.create({
    name: INITIAL_USER.shopName,
    email: INITIAL_USER.email,
    phone: '+91 98765 43210',
    address: 'Main Street, Retail District'
  });

  const password_hash = await User.hashPassword(INITIAL_USER.password);

  user = await User.create({
    shop_id: shop._id,
    full_name: INITIAL_USER.fullName,
    email: INITIAL_USER.email,
    password_hash,
    role: INITIAL_USER.role,
    is_active: true
  });

  shop.owner_user_id = user._id;
  await shop.save();

  await ShopSettings.create({
    shop_id: shop._id,
    tagline: 'Minimal T-Shirt Shop Billing & Inventory'
  });

  await Customer.create({
    shop_id: shop._id,
    name: 'Walk-in Customer',
    phone: '',
    email: '',
    customer_tag: 'Walk-in'
  });

  console.log('Seeded initial user and shop successfully:');
  console.log(`  Email:    ${INITIAL_USER.email}`);
  console.log(`  Password: ${INITIAL_USER.password}`);
  console.log(`  Role:     ${INITIAL_USER.role}`);
  console.log(`  Shop:     ${shop.name}`);

  await mongoose.disconnect();
}

seedInitialUser().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
