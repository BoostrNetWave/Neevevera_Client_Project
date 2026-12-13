import mongoose from 'mongoose';
import dotenv from 'dotenv';
import CompanyInfo from './src/models/CompanyInfo.js';

dotenv.config();

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to DB');

  const existing = await CompanyInfo.findOne({});
  if (existing) {
    console.log('CompanyInfo already seeded');
    process.exit(0);
  }

  await CompanyInfo.create({
    name: 'Neevevara Private Limited',
    overview: 'Neevevara Private Limited delivers specialized civil construction, commercial towers, marine infrastructure, and industrial developments across Odisha, the Andaman & Nicobar Islands, and West Bengal.',
    mission: 'To construct enduring infrastructure that elevates communities.',
    vision: 'To be the premier engineering partner in Eastern India and the Islands.',
    headquarters: '2nd Floor, Snowdrop Building, Plot No. 4, Jharpada, Cuttack Road, Bhubaneswar - 751006',
    address: '2nd Floor, Snowdrop Building, Plot No. 4, Jharpada, Cuttack Road, Bhubaneswar, Odisha - 751006',
    phone: '+91 8596911655, 0674-4110763',
    email: 'info@neevevara.com',
    website: 'https://www.neevevara.com',
  });

  console.log('CompanyInfo seeded successfully.');
  process.exit(0);
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
