import { PrismaClient, UserRole, VerificationStatus } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  const categoriesData = [
    {
      categoryName: 'Clothes',
      description: 'Clean wearable garments and seasonal wear',
    },
    {
      categoryName: 'Food',
      description: 'Sealed dry rations and non-perishable staples',
    },
    {
      categoryName: 'Books',
      description: 'Textbooks, storybooks, and reference guides',
    },
    {
      categoryName: 'Stationery',
      description: 'Notebooks, pens, geometry and art supplies',
    },
    {
      categoryName: 'Toys',
      description: 'Safe, clean toys and learning games for children',
    },
    {
      categoryName: 'Daily-use essentials',
      description: 'Hygiene kits, soaps, and everyday necessities',
    },
    {
      categoryName: 'Household items',
      description: 'Utensils, blankets, and home basics',
    },
    {
      categoryName: 'Educational materials',
      description: 'Backpacks, study kits, and classroom supplies',
    },
  ];

  const categoryMap = new Map<string, string>();
  for (const item of categoriesData) {
    const category = await prisma.category.upsert({
      where: { categoryName: item.categoryName },
      update: { description: item.description, isActive: true },
      create: item,
    });
    categoryMap.set(category.categoryName, category.id);
  }

  const demoNgoPasswordHash = await argon2.hash('NgoSeedPassword123', {
    type: argon2.argon2id,
  });

  const sevaUser = await prisma.user.upsert({
    where: { email: 'seva.vidya@arpiva.local' },
    update: {},
    create: {
      fullName: 'Seva Vidya Coordinator',
      email: 'seva.vidya@arpiva.local',
      mobile: '9829000001',
      passwordHash: demoNgoPasswordHash,
      role: UserRole.NGO,
      emailVerified: true,
    },
  });

  const sevaNgo = await prisma.ngo.upsert({
    where: { userId: sevaUser.id },
    update: {
      verificationStatus: VerificationStatus.VERIFIED,
      isActive: true,
      acceptedCategories: ['Books', 'Stationery', 'Educational materials', 'Clothes'],
    },
    create: {
      userId: sevaUser.id,
      organizationName: 'Seva Vidya Foundation',
      registrationNumber: 'NGO-RJ-2021-0142',
      description:
        'Supports school-going children in rural communities with notebooks, textbooks, and uniforms.',
      location: 'Jaipur, Rajasthan',
      addressText: '42 Vidya Marg, Bapu Nagar, Jaipur 302015',
      contactPerson: 'Meera Rathore',
      contactEmail: 'seva.vidya@arpiva.local',
      contactPhone: '+91 98290 00001',
      acceptedCategories: ['Books', 'Stationery', 'Educational materials', 'Clothes'],
      verificationStatus: VerificationStatus.VERIFIED,
      verifiedAt: new Date(),
      isActive: true,
    },
  });

  const existingReq = await prisma.ngoRequirement.findFirst({
    where: { ngoId: sevaNgo.id },
  });
  if (!existingReq) {
    await prisma.ngoRequirement.create({
      data: {
        ngoId: sevaNgo.id,
        title: 'Winter School Support Drive',
        description: 'Collecting notebooks and warm sweaters for primary students.',
        items: {
          create: [
            {
              categoryId: categoryMap.get('Stationery')!,
              itemName: 'Ruled School Notebooks',
              requiredQuantity: 100,
              receivedQuantity: 40,
              unit: 'notebooks',
            },
            {
              categoryId: categoryMap.get('Clothes')!,
              itemName: 'Winter Sweaters (Age 6–12)',
              requiredQuantity: 50,
              receivedQuantity: 20,
              unit: 'pieces',
            },
          ],
        },
      },
    });
  }

  const ashaUser = await prisma.user.upsert({
    where: { email: 'asha.trust@arpiva.local' },
    update: {},
    create: {
      fullName: 'Asha Trust Coordinator',
      email: 'asha.trust@arpiva.local',
      mobile: '9829000002',
      passwordHash: demoNgoPasswordHash,
      role: UserRole.NGO,
      emailVerified: true,
    },
  });

  await prisma.ngo.upsert({
    where: { userId: ashaUser.id },
    update: {
      verificationStatus: VerificationStatus.VERIFIED,
      isActive: true,
      acceptedCategories: ['Food', 'Daily-use essentials', 'Household items'],
    },
    create: {
      userId: ashaUser.id,
      organizationName: 'Asha Annapurna Trust',
      registrationNumber: 'NGO-RJ-2020-0891',
      description:
        'Collects non-perishable food staples and household essentials for elderly care homes.',
      location: 'Udaipur, Rajasthan',
      addressText: '18 Lake View Road, Udaipur 313001',
      contactPerson: 'Raghav Joshi',
      contactEmail: 'asha.trust@arpiva.local',
      contactPhone: '+91 98290 00002',
      acceptedCategories: ['Food', 'Daily-use essentials', 'Household items'],
      verificationStatus: VerificationStatus.VERIFIED,
      verifiedAt: new Date(),
      isActive: true,
    },
  });

  await prisma.systemSetting.upsert({
    where: { key: 'default' },
    update: {},
    create: {
      key: 'default',
      allowedUploadTypes: [
        'image/jpeg',
        'image/png',
        'image/webp',
        'application/pdf',
      ],
      maxUploadSizeMb: 5,
      minMoneyDonationInr: 100,
      maxMoneyDonationInr: 100000,
      maintenanceMode: false,
    },
  });

  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (adminEmail && adminPassword && adminPassword.length >= 8) {
    const adminHash = await argon2.hash(adminPassword, {
      type: argon2.argon2id,
    });
    await prisma.user.upsert({
      where: { email: adminEmail },
      update: { role: UserRole.ADMIN, active: true },
      create: {
        fullName: 'ARPIVA Administrator',
        email: adminEmail,
        passwordHash: adminHash,
        role: UserRole.ADMIN,
        emailVerified: true,
        active: true,
      },
    });
  }

  console.log('ARPIVA seed completed.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
