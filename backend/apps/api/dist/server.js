import mongoose from 'mongoose';
import { app } from './app.js';
import { config } from './config.js';
import { CustomerProject } from './modules/customer/domain/CustomerProject.js';
import { User } from './modules/auth/domain/User.js';
import { hashPassword } from './modules/auth/infrastructure/authUtils.js';
try {
    await mongoose.connect(config.MONGO_URI, { autoIndex: false });
    await CustomerProject.createIndexes();
    console.log('MongoDB connected');
    // Seed / Upsert default developer user for seamless local login
    try {
        const devEmail = 'harshavardhandevang@gmail.com';
        const hashedPassword = await hashPassword('Password@123');
        await User.findOneAndUpdate({ email: devEmail }, {
            name: 'Harshavardhan Devang',
            email: devEmail,
            phone: '+919876543210',
            password: hashedPassword,
            role: 'client',
            status: 'active',
            isVerified: true,
        }, { upsert: true, new: true, setDefaultsOnInsert: true });
        console.log('Upserted developer user:', devEmail);
    }
    catch (seedErr) {
        console.error('Failed to seed developer user:', seedErr);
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
