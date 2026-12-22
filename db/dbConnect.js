import mongoose from 'mongoose';

const globalCache = globalThis.__tekiskyMongooseCache || { conn: null, promise: null };
globalThis.__tekiskyMongooseCache = globalCache;

let dbConnect = async (dburl, dbname) => {
    if (globalCache.conn && mongoose.connection.readyState === 1) {
        return globalCache.conn;
    }

    if (!dburl || !dbname) {
        throw new Error('Database connection string or database name is missing');
    }

    if (!globalCache.promise) {
        globalCache.promise = mongoose
            .connect(dburl + dbname, {
                maxPoolSize: 10,
                serverSelectionTimeoutMS: 5000,
                socketTimeoutMS: 30000,
            })
            .then((mongooseInstance) => {
                console.log('connected to db ');
                return mongooseInstance;
            })
            .catch((error) => {
                globalCache.promise = null;
                console.error('Database connection error:', error);
                throw error;
            });
    }

    globalCache.conn = await globalCache.promise;
    return globalCache.conn;
};

export { dbConnect };







