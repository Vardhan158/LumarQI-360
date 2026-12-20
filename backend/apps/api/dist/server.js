import mongoose from 'mongoose';
import { app } from './app.js';
import { config } from './config.js';
import { CustomerProject } from './modules/customer/domain/CustomerProject.js';
import { User } from './modules/auth/domain/User.js';
import { hashPassword } from './modules/auth/infrastructure/authUtils.js';
import { ArchitectProfileModel } from './modules/onboarding/infrastructure/models/ArchitectProfileModel.js';
try {
    await mongoose.connect(config.MONGO_URI, { autoIndex: false });
    await CustomerProject.createIndexes();
    await User.createIndexes();
    console.log('MongoDB connected');
    // Seed / Upsert default role accounts for seamless testing & login
    try {
        const seedPassword = await hashPassword('Password123!');
        const defaultAccounts = [
            {
                name: 'Ar. Rajesh Sharma',
                email: process.env.ARCHITECT_SEED_EMAIL || 'architect@lumarqi.com',
                phone: '+919876543211',
                password: process.env.ARCHITECT_SEED_PASSWORD ? await hashPassword(process.env.ARCHITECT_SEED_PASSWORD) : seedPassword,
                role: 'architect',
                status: 'active',
                isVerified: true,
            },
            {
                name: 'Priya Mehta (LumarQI Interior Studio)',
                email: process.env.INTERIOR_DESIGNER_SEED_EMAIL || 'designer@lumarqi.com',
                phone: '+919876543216',
                password: process.env.INTERIOR_DESIGNER_SEED_PASSWORD ? await hashPassword(process.env.INTERIOR_DESIGNER_SEED_PASSWORD) : seedPassword,
                role: 'interior_designer',
                status: 'active',
                isVerified: true,
            },
            {
                name: 'Vikram Singh (Apex Civil Infra)',
                email: process.env.CONTRACTOR_SEED_EMAIL || 'contractor@lumarqi.com',
                phone: '+919876543212',
                password: process.env.CONTRACTOR_SEED_PASSWORD ? await hashPassword(process.env.CONTRACTOR_SEED_PASSWORD) : seedPassword,
                role: 'contractor',
                status: 'active',
                isVerified: true,
            },
            {
                name: 'Suresh Kumar (QA/QC Auditor)',
                email: process.env.INSPECTOR_SEED_EMAIL || 'inspector@lumarqi.com',
                phone: '+919876543213',
                password: process.env.INSPECTOR_SEED_PASSWORD ? await hashPassword(process.env.INSPECTOR_SEED_PASSWORD) : seedPassword,
                role: 'quality_inspector',
                status: 'active',
                isVerified: true,
            },
            {
                name: 'Authorized Property Owner',
                email: process.env.CUSTOMER_SEED_EMAIL || 'customer@lumarqi.com',
                phone: '+919876543210',
                password: process.env.CUSTOMER_SEED_PASSWORD ? await hashPassword(process.env.CUSTOMER_SEED_PASSWORD) : seedPassword,
                role: 'client',
                status: 'active',
                isVerified: true,
            },
            {
                name: 'Apex Material Supplies & Logistics',
                email: process.env.SUPPLIER_SEED_EMAIL || 'supplier@lumarqi.com',
                phone: '+919876543214',
                password: process.env.SUPPLIER_SEED_PASSWORD ? await hashPassword(process.env.SUPPLIER_SEED_PASSWORD) : seedPassword,
                role: 'supplier',
                status: 'active',
                isVerified: true,
            },
            {
                name: 'Shri K. V. Raman (BBMP / Town Planning Dept)',
                email: process.env.GOVERNMENT_ASSISTANT_SEED_EMAIL || 'govassistant@lumarqi.com',
                phone: '+919876543215',
                password: process.env.GOVERNMENT_ASSISTANT_SEED_PASSWORD ? await hashPassword(process.env.GOVERNMENT_ASSISTANT_SEED_PASSWORD) : seedPassword,
                role: 'government_assistant',
                status: 'active',
                isVerified: true,
            },
            {
                name: 'Build360 System Administrator',
                email: process.env.ADMIN_SEED_EMAIL || 'admin@lumarqi.com',
                phone: '+919876543217',
                password: process.env.ADMIN_SEED_PASSWORD ? await hashPassword(process.env.ADMIN_SEED_PASSWORD) : seedPassword,
                role: 'admin',
                status: 'active',
                isVerified: true,
            },
        ];
        for (const acc of defaultAccounts) {
            const userDoc = await User.findOneAndUpdate({ email: acc.email }, {
                name: acc.name,
                email: acc.email,
                phone: acc.phone,
                password: acc.password,
                role: acc.role,
                status: acc.status,
                isVerified: acc.isVerified,
            }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
            // Seed verified architect profile if architect account
            if (acc.role === 'architect' && userDoc) {
                await ArchitectProfileModel.findOneAndUpdate({ userId: userDoc._id.toString() }, {
                    userId: userDoc._id.toString(),
                    credentialStatus: 'verified',
                    licenseApplicable: true,
                    licenseNumber: 'CA/2026/98412',
                    licenseExpiryDate: '2028-12-31',
                    licensingAuthority: 'Council of Architecture India',
                    headline: 'Licensed Senior Architectural Principal & Structural Designer',
                    yearsOfExperience: 12,
                    completionPercentage: 100,
                    verifiedAt: new Date(),
                }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
            }
        }
        console.log('Upserted default seed role accounts successfully');
    }
    catch (seedErr) {
        console.error('Failed to seed default accounts:', seedErr);
    }
    const server = app.listen(config.PORT, () => {
        console.log(`Server started on port ${config.PORT}`);
    });
    for (const signal of ['SIGTERM', 'SIGINT']) {
        process.once(signal, () => {
            server.close(async () => {
                await mongoose.disconnect();
                process.exit(0);
            });
            setTimeout(() => process.exit(1), 10000).unref();
        });
    }
}
catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
}
