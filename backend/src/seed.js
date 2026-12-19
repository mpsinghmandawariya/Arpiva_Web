import argon2 from 'argon2';
import mongoose from 'mongoose';
import { connectDb } from './config/db.js';
import { IncidentCampaign } from './models/Incident.js';
import { Product } from './models/Marketplace.js';
import { Category, SystemSetting } from './models/Misc.js';
import { Ngo } from './models/Ngo.js';
import { User } from './models/User.js';

async function seed() {
  await connectDb();

  const categories = [
    { categoryName: 'Clothes', description: 'Clean wearable garments and seasonal wear' },
    { categoryName: 'Food', description: 'Sealed dry rations and non-perishable staples' },
    { categoryName: 'Books', description: 'Textbooks, storybooks, and reference guides' },
    { categoryName: 'Stationery', description: 'Notebooks, pens, geometry and art supplies' },
    { categoryName: 'Toys', description: 'Safe, clean toys and learning games for children' },
    { categoryName: 'Daily-use essentials', description: 'Hygiene kits, soaps, and everyday necessities' },
    { categoryName: 'Household items', description: 'Utensils, blankets, and home basics' },
    { categoryName: 'Educational materials', description: 'Backpacks, study kits, and classroom supplies' },
    { categoryName: 'Animals & Birds', description: 'Bird grains, clay water bowls, stray pet nutrition, and veterinary care' },
  ];

  const marketplaceCatalog = [
    {
      sku: 'ARP-NB-60',
      name: 'Ruled School Notebooks (Pack of 12)',
      categoryName: 'Stationery',
      description: '200-page durable ruled notebooks with soft laminated covers for primary & high school students.',
      unit: 'pack',
      priceInr: 360,
      iconKey: 'stationery',
      tag: 'Most Needed',
      stockQty: 250,
    },
    {
      sku: 'ARP-BAG-01',
      name: 'Water-Resistant Student Backpack',
      categoryName: 'Educational materials',
      description: 'Padded straps, bottle pocket, and spacious books compartment built for daily rural commute.',
      unit: 'bag',
      priceInr: 450,
      iconKey: 'bag',
      tag: 'School Drive',
      stockQty: 180,
    },
    {
      sku: 'ARP-BLK-01',
      name: 'Heavyweight Woolen Blanket',
      categoryName: 'Household items',
      description: 'Warm dual-layer fleece wool blanket ideal for winter relief shelters and senior care homes.',
      unit: 'piece',
      priceInr: 520,
      iconKey: 'blanket',
      tag: 'Winter Relief',
      stockQty: 300,
    },
    {
      sku: 'ARP-HYG-01',
      name: 'Daily Hygiene & Care Kit',
      categoryName: 'Daily-use essentials',
      description: 'Includes bathing soaps, toothpaste, toothbrush, cotton towel, and antiseptic sanitizer.',
      unit: 'kit',
      priceInr: 220,
      iconKey: 'hygiene',
      tag: 'Essential Care',
      stockQty: 400,
    },
    {
      sku: 'ARP-RAT-05',
      name: 'Family Dry Ration Box (5 kg)',
      categoryName: 'Food',
      description: 'Sealed nutritious pack with rice, wheat flour, lentils, cooking oil, and iodized salt.',
      unit: 'box',
      priceInr: 650,
      iconKey: 'food',
      tag: 'Zero Hunger',
      stockQty: 220,
    },
    {
      sku: 'ARP-SWT-01',
      name: 'Warm Cotton-Wool Sweater',
      categoryName: 'Clothes',
      description: 'Freshly packed all-season pullover suitable for children aged 8 to 14 years.',
      unit: 'piece',
      priceInr: 390,
      iconKey: 'clothes',
      tag: 'Winter Essential',
      stockQty: 200,
    },
    {
      sku: 'ARP-BK-SET',
      name: 'Illustrated Story & Science Book Set',
      categoryName: 'Books',
      description: 'Curated set of 5 bilingual illustrated learning books for school libraries.',
      unit: 'set',
      priceInr: 480,
      iconKey: 'books',
      tag: 'Literacy',
      stockQty: 150,
    },
    {
      sku: 'ARP-TOY-01',
      name: 'Wooden STEM Building Blocks',
      categoryName: 'Toys',
      description: 'Non-toxic painted educational puzzle and wooden blocks for early childhood centers.',
      unit: 'box',
      priceInr: 310,
      iconKey: 'toys',
      tag: 'Child Joy',
      stockQty: 140,
    },
    {
      sku: 'ARP-UTN-01',
      name: 'Stainless Steel Meal Plate Set',
      categoryName: 'Household items',
      description: 'Food-grade 4-compartment thali with spoon and tumbler for community kitchens.',
      unit: 'set',
      priceInr: 290,
      iconKey: 'utensils',
      tag: 'Community Kitchen',
      stockQty: 260,
    },
    {
      sku: 'ARP-LMP-01',
      name: 'Solar Rechargeable Study Lamp',
      categoryName: 'Educational materials',
      description: '8-hour battery backup LED reading lamp helping students study reliably after sunset.',
      unit: 'piece',
      priceInr: 550,
      iconKey: 'lamp',
      tag: 'Bright Future',
      stockQty: 120,
    },
    {
      sku: 'ARP-BRD-10',
      name: 'Jowar & Millet Bird Feed Sack (10 kg)',
      categoryName: 'Animals & Birds',
      description: 'Clean mixed bajra, jowar, and sunflower seeds for sparrows, pigeons, and parakeets.',
      unit: 'sack',
      priceInr: 320,
      iconKey: 'bird',
      tag: 'Save Birds',
      stockQty: 240,
    },
    {
      sku: 'ARP-BWL-10',
      name: 'Terracotta Bird Water Bowls & Feeders (Set of 10)',
      categoryName: 'Animals & Birds',
      description: 'Cool glazed earthen sakoras ideal for rooftop and park summer bird hydration.',
      unit: 'set',
      priceInr: 280,
      iconKey: 'bird',
      tag: 'Summer Hydration',
      stockQty: 190,
    },
    {
      sku: 'ARP-ANM-15',
      name: 'Stray Dog & Cow Nutrition Pellets (15 kg)',
      categoryName: 'Animals & Birds',
      description: 'Balanced high-protein fortified feed for shelter cows, stray dogs, and rescued puppies.',
      unit: 'bag',
      priceInr: 540,
      iconKey: 'paw',
      tag: 'Feed Shelters',
      stockQty: 175,
    },
    {
      sku: 'ARP-VET-01',
      name: 'Veterinary First-Aid & Wound Care Kit',
      categoryName: 'Animals & Birds',
      description: 'Antiseptic spray, gauze rolls, deworming tablets, and bandages for street rescues.',
      unit: 'kit',
      priceInr: 420,
      iconKey: 'paw',
      tag: 'Rescue Care',
      stockQty: 110,
    },
    {
      sku: 'ARP-NET-02',
      name: 'Foldable Mosquito Nets (Pack of 2)',
      categoryName: 'Household items',
      description: 'Fine mesh breathable sleeping nets protecting families from monsoon vector diseases.',
      unit: 'pack',
      priceInr: 460,
      iconKey: 'household',
      tag: 'Monsoon Safe',
      stockQty: 160,
    },
    {
      sku: 'ARP-ART-10',
      name: 'Primary Geometry & Color Art Box (Pack of 10)',
      categoryName: 'Stationery',
      description: 'Compass sets, crayons, rulers, and erasers ready for primary school classrooms.',
      unit: 'pack',
      priceInr: 340,
      iconKey: 'stationery',
      tag: 'Classroom Kit',
      stockQty: 210,
    },
    {
      sku: 'ARP-WTR-01',
      name: 'Gravity Drinking Water Purifier Candle',
      categoryName: 'Daily-use essentials',
      description: 'Ceramic activated-carbon purifier unit delivering clean drinking water without electricity.',
      unit: 'unit',
      priceInr: 380,
      iconKey: 'hygiene',
      tag: 'Clean Water',
      stockQty: 145,
    },
  ];

  const productBySku = {};
  for (const prod of marketplaceCatalog) {
    const doc = await Product.findOneAndUpdate(
      { sku: prod.sku },
      { $set: { ...prod, isActive: true } },
      { upsert: true, new: true },
    );
    productBySku[prod.sku] = doc;
  }

  for (const cat of categories) {
    await Category.updateOne({ categoryName: cat.categoryName }, { $set: { ...cat, isActive: true } }, { upsert: true });
  }

  const ngoPassHash = await argon2.hash('NgoSeedPassword123', { type: argon2.argon2id });

  const sevaUser = await User.findOneAndUpdate(
    { email: 'seva.vidya@arpiva.local' },
    {
      $setOnInsert: {
        fullName: 'Seva Vidya Coordinator',
        email: 'seva.vidya@arpiva.local',
        mobile: '9829000001',
        passwordHash: ngoPassHash,
        role: 'NGO',
        active: true,
        emailVerified: true,
      },
    },
    { upsert: true, new: true },
  );

  const sevaNgo = await Ngo.findOneAndUpdate(
    { userId: sevaUser._id },
    {
      $set: {
        organizationName: 'Seva Vidya Foundation',
        registrationNumber: 'NGO-RJ-2021-0142',
        description: 'Supports school-going children in rural communities with notebooks, textbooks, and uniforms.',
        location: 'Jaipur, Rajasthan',
        addressText: '42 Vidya Marg, Bapu Nagar, Jaipur 302015',
        acceptedCategories: ['Books', 'Stationery', 'Educational materials', 'Clothes'],
        verificationStatus: 'VERIFIED',
        verifiedAt: new Date(),
        isActive: true,
      },
    },
    { upsert: true, new: true },
  );
  if (!sevaNgo.requirements || sevaNgo.requirements.length === 0 || !sevaNgo.requirements.some((r) => r.items?.some((i) => i.productId))) {
    const nb = productBySku['ARP-NB-60'];
    const bag = productBySku['ARP-BAG-01'];
    sevaNgo.requirements = [
      {
        title: 'Back-to-School Kit Drive 2026',
        description: 'Urgently collecting ruled notebooks, school bags, and winter sweaters for 60 students.',
        status: 'ACTIVE',
        items: [
          {
            productId: nb._id,
            categoryName: nb.categoryName,
            itemName: nb.name,
            requiredQuantity: 40,
            receivedQuantity: 8,
            unit: nb.unit,
            unitPriceInr: nb.priceInr,
          },
          {
            productId: bag._id,
            categoryName: bag.categoryName,
            itemName: bag.name,
            requiredQuantity: 30,
            receivedQuantity: 5,
            unit: bag.unit,
            unitPriceInr: bag.priceInr,
          },
        ],
      },
    ];
    await sevaNgo.save();
  }

  const ashaUser = await User.findOneAndUpdate(
    { email: 'asha.trust@arpiva.local' },
    {
      $setOnInsert: {
        fullName: 'Asha Trust Coordinator',
        email: 'asha.trust@arpiva.local',
        mobile: '9829000002',
        passwordHash: ngoPassHash,
        role: 'NGO',
        active: true,
        emailVerified: true,
      },
    },
    { upsert: true, new: true },
  );

  const ashaNgo = await Ngo.findOneAndUpdate(
    { userId: ashaUser._id },
    {
      $set: {
        organizationName: 'Asha Annapurna Trust',
        registrationNumber: 'NGO-RJ-2020-0891',
        description: 'Collects non-perishable food staples and household essentials for elderly care homes.',
        location: 'Udaipur, Rajasthan',
        addressText: '18 Lake View Road, Udaipur 313001',
        acceptedCategories: ['Food', 'Daily-use essentials', 'Household items'],
        verificationStatus: 'VERIFIED',
        verifiedAt: new Date(),
        isActive: true,
      },
    },
    { upsert: true, new: true },
  );
  if (!ashaNgo.requirements || ashaNgo.requirements.length === 0 || !ashaNgo.requirements.some((r) => r.items?.some((i) => i.productId))) {
    const blk = productBySku['ARP-BLK-01'];
    const hyg = productBySku['ARP-HYG-01'];
    ashaNgo.requirements = [
      {
        title: 'Winter Blankets & Care Kits',
        description: 'Providing warm blankets and hygiene essentials for senior citizens.',
        status: 'ACTIVE',
        items: [
          {
            productId: blk._id,
            categoryName: blk.categoryName,
            itemName: blk.name,
            requiredQuantity: 40,
            receivedQuantity: 10,
            unit: blk.unit,
            unitPriceInr: blk.priceInr,
          },
          {
            productId: hyg._id,
            categoryName: hyg.categoryName,
            itemName: hyg.name,
            requiredQuantity: 50,
            receivedQuantity: 15,
            unit: hyg.unit,
            unitPriceInr: hyg.priceInr,
          },
        ],
      },
    ];
    await ashaNgo.save();
  }

  const karunaUser = await User.findOneAndUpdate(
    { email: 'karuna.jeev@arpiva.local' },
    {
      $setOnInsert: {
        fullName: 'Karuna Jeev Coordinator',
        email: 'karuna.jeev@arpiva.local',
        mobile: '9829000003',
        passwordHash: ngoPassHash,
        role: 'NGO',
        active: true,
        emailVerified: true,
      },
    },
    { upsert: true, new: true },
  );

  const karunaNgo = await Ngo.findOneAndUpdate(
    { userId: karunaUser._id },
    {
      $set: {
        organizationName: 'Karuna Jeev Daya Sanctuary',
        registrationNumber: 'NGO-RJ-2022-0554',
        description: 'Feeds and treats stray dogs, cows, and urban birds with millet feeders, water bowls, and shelter rescue.',
        location: 'Jaipur, Rajasthan',
        addressText: '9 Jeev Marg, Mansarovar, Jaipur 302020',
        acceptedCategories: ['Animals & Birds', 'Food', 'Daily-use essentials'],
        verificationStatus: 'VERIFIED',
        verifiedAt: new Date(),
        isActive: true,
      },
    },
    { upsert: true, new: true },
  );
  if (!karunaNgo.requirements || karunaNgo.requirements.length === 0 || !karunaNgo.requirements.some((r) => r.items?.some((i) => i.productId))) {
    const birdFeed = productBySku['ARP-BRD-10'];
    const bowls = productBySku['ARP-BWL-10'];
    const pellets = productBySku['ARP-ANM-15'];
    karunaNgo.requirements = [
      {
        title: 'Stray Animal & Bird Feeding Drive',
        description: 'Collecting millet bird grains, terracotta water bowls, and stray nutrition bags.',
        status: 'ACTIVE',
        items: [
          {
            productId: birdFeed._id,
            categoryName: birdFeed.categoryName,
            itemName: birdFeed.name,
            requiredQuantity: 35,
            receivedQuantity: 7,
            unit: birdFeed.unit,
            unitPriceInr: birdFeed.priceInr,
          },
          {
            productId: bowls._id,
            categoryName: bowls.categoryName,
            itemName: bowls.name,
            requiredQuantity: 25,
            receivedQuantity: 6,
            unit: bowls.unit,
            unitPriceInr: bowls.priceInr,
          },
          {
            productId: pellets._id,
            categoryName: pellets.categoryName,
            itemName: pellets.name,
            requiredQuantity: 30,
            receivedQuantity: 4,
            unit: pellets.unit,
            unitPriceInr: pellets.priceInr,
          },
        ],
      },
    ];
    await karunaNgo.save();
  }

  const incidentSeeds = [
    {
      campaignCode: 'INC-SEED-FLOOD',
      title: 'Flooded Homes Emergency Shelter & Ration Aid',
      incidentType: 'FLOOD',
      urgency: 'CRITICAL',
      location: 'Barpeta & Riverside Settlements, Assam',
      incidentDate: new Date(Date.now() - 2 * 86400000),
      affectedFamiliesCount: 24,
      beneficiarySummary: '24 displaced families whose homes were submerged in sudden flash floods',
      story:
        'Heavy overnight river overflow flooded 24 low-lying homes, damaging food supplies, bedding, and children’s school books. Immediate funds provide emergency dry rations, clean drinking water, tarpaulins, and blankets.',
      neededItemsSummary: 'Woolen Blankets, Dry Ration Boxes, Hygiene Kits',
      goalAmountInr: 120000,
      raisedAmountInr: 28500,
      supportersCount: 19,
      managingNgoId: ashaNgo._id,
      createdBy: ashaUser._id,
      verificationStatus: 'VERIFIED',
      isActive: true,
    },
    {
      campaignCode: 'INC-SEED-TRAIN',
      title: 'Train Accident Victims’ Families Bereavement & Aid Fund',
      incidentType: 'TRAIN_ACCIDENT',
      urgency: 'CRITICAL',
      location: 'Odisha–Bengal Rail Corridor Relief Desk',
      incidentDate: new Date(Date.now() - 3 * 86400000),
      affectedFamiliesCount: 14,
      beneficiarySummary: '14 families who lost primary breadwinners or sustained severe trauma in the rail accident',
      story:
        'Following the tragic passenger rail accident, 14 low-income families are facing urgent hospital travel expenses, bereavement support, and children’s schooling continuity. Every rupee directly assists affected households verified by partner coordinators.',
      neededItemsSummary: 'Emergency Family Financial Aid, Medical Support, Student Kits',
      goalAmountInr: 250000,
      raisedAmountInr: 64200,
      supportersCount: 38,
      managingNgoId: sevaNgo._id,
      createdBy: sevaUser._id,
      verificationStatus: 'VERIFIED',
      isActive: true,
    },
    {
      campaignCode: 'INC-SEED-FIRE',
      title: 'Urban Slum Fire Relief & Household Rebuilding',
      incidentType: 'FIRE',
      urgency: 'HIGH',
      location: 'Sanganer Industrial Colony, Jaipur',
      incidentDate: new Date(Date.now() - 5 * 86400000),
      affectedFamiliesCount: 9,
      beneficiarySummary: '9 daily-wage families who lost clothes, utensils, and shelter in an electrical fire',
      story:
        'An overnight short-circuit fire destroyed 9 temporary homes in Sanganer. Contributions help rebuild shelter roofing and replace lost kitchen utensils, clothing, and school notebooks.',
      neededItemsSummary: 'Utensil Sets, Clothes, Solar Lamps, School Notebooks',
      goalAmountInr: 75000,
      raisedAmountInr: 19400,
      supportersCount: 14,
      managingNgoId: sevaNgo._id,
      createdBy: sevaUser._id,
      verificationStatus: 'VERIFIED',
      isActive: true,
    },
    {
      campaignCode: 'INC-SEED-ANIMALS',
      title: 'Stray Dogs, Cows & Birds Daily Feed + Rescue Fund',
      incidentType: 'ANIMAL_WELFARE',
      urgency: 'HIGH',
      location: 'Jaipur & Pushkar Wildlife + Street Care',
      incidentDate: new Date(Date.now() - 86400000),
      affectedFamiliesCount: 120,
      beneficiarySummary: 'Daily meals, rooftop bird feeders, and medical rescue for 120+ stray animals & birds',
      story:
        'Supports everyday feeding stations, clay water bowls in hot weather, emergency veterinary treatments for injured street animals, and cow shelter fodder.',
      neededItemsSummary: 'Millet Bird Feed, Nutrition Pellets, Vet First-Aid Kits, Clay Water Bowls',
      goalAmountInr: 60000,
      raisedAmountInr: 14800,
      supportersCount: 22,
      managingNgoId: karunaNgo._id,
      createdBy: karunaUser._id,
      verificationStatus: 'VERIFIED',
      isActive: true,
    },
  ];

  for (const inc of incidentSeeds) {
    await IncidentCampaign.updateOne({ campaignCode: inc.campaignCode }, { $setOnInsert: inc }, { upsert: true });
  }

  await SystemSetting.updateOne(
    { key: 'default' },
    {
      $setOnInsert: {
        key: 'default',
        minMoneyDonationInr: 1,
        maxMoneyDonationInr: 100000,
        maxUploadSizeMb: 5,
        maintenanceMode: false,
      },
    },
    { upsert: true },
  );

  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (adminEmail && adminPassword && adminPassword.length >= 8) {
    const adminHash = await argon2.hash(adminPassword, { type: argon2.argon2id });
    await User.updateOne(
      { email: adminEmail },
      {
        $set: {
          fullName: 'ARPIVA Administrator',
          email: adminEmail,
          passwordHash: adminHash,
          role: 'ADMIN',
          active: true,
          emailVerified: true,
        },
      },
      { upsert: true },
    );
  }

  console.log('ARPIVA MongoDB seed completed.');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
