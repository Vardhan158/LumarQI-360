import mongoose from 'mongoose';
import { app } from './app.js';
import { config } from './config.js';
import { CustomerProject } from './modules/customer/index.js';
import { UserModel } from './modules/auth/index.js';
import { hashPassword } from './modules/auth/infrastructure/authUtils.js';
try {
    await mongoose.connect(config.MONGO_URI, { autoIndex: false });
    await CustomerProject.createIndexes();
    console.log('MongoDB connected');
    if (config.NODE_ENV !== 'production') {
        try {
            const devEmail = 'harshavardhandevang@gmail.com';
            const hashedPassword = hashPassword('Password@123');
            await UserModel.findOneAndUpdate({ email: devEmail }, {
                name: 'Harshavardhan Devang',
                email: devEmail,
                mobileNumber: '+919876543210',
                password: hashedPassword,
                role: 'client',
                status: 'active',
                emailVerified: true,
                mobileVerified: true,
                authProvider: 'local',
            }, { upsert: true, new: true, setDefaultsOnInsert: true });
            console.log('Upserted developer user:', devEmail);
        }
        catch (seedErr) {
            console.error('Failed to seed developer user:', seedErr);
        }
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
