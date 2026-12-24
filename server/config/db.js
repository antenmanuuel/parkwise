/**
 * This module provides functionality for:
 * - Establishing a reliable MongoDB connection with retry logic
 * - Creating initial application data for the database
 * - Setting up event handlers for database connection states
 * - Properly closing database connections on application termination
 * 
 * The module creates default admin users and parking lots when
 * the database is first initialized to ensure the application
 * has baseline data to operate with.
 */

const mongoose = require('mongoose');
const User = require('../models/users');
const Lot = require('../models/lot');

/**
 * Creates a default admin user if none exists in the database
 * 
 * This function ensures there's always at least one admin user
 * available in the system for first-time setup. The default
 * admin credentials are logged to the console for initial access.
 * 
 * @async
 * @returns {Promise<void>}
 */
const createDefaultAdmin = async () => {
    try {
        // Check if admin user already exists
        const adminExists = await User.findOne({ userType: 'admin' });

        if (!adminExists) {
            // admin123 is public in this repo, so an online site must set its own password
            const online = process.env.VERCEL || process.env.NODE_ENV === 'production';
            const password = process.env.ADMIN_PASSWORD || (online ? null : 'admin123');
            const email = (process.env.ADMIN_EMAIL || 'admin@stonybrook.edu').toLowerCase();
            if (!password) {
                console.error('No admin account created: set ADMIN_PASSWORD first');
                return;
            }

            // Create default admin user
            const adminUser = new User({
                firstName: 'Admin',
                lastName: 'User',
                email,
                password, // Will be hashed by the pre-save hook
                sbuId: '999999999', // Special admin ID
                phone: '',
                userType: 'admin',
                isApproved: true // Admin is automatically approved
            });

            await adminUser.save();
            console.log('Default admin user created successfully');
            console.log('Email:', email);
        }
    } catch (error) {
        console.error('Error creating default admin user:', error);
    }
};

/**
 * Creates default parking lots if none exist in the database
 * 
 * Seeds the official SBU lots and garages from data/sbuParkingLots.json
 * (locations from the official Mobility & Parking Services map, addresses
 * from Mapbox reverse geocoding, estimated capacities). Regenerate or re-sync
 * existing databases with scripts/sync-sbu-lots.js.
 * 
 * @async
 * @returns {Promise<void>}
 */
const createDefaultLots = async () => {
    try {
        const lotsCount = await Lot.countDocuments();
        if (lotsCount === 0) {
            const lots = require('../data/sbuParkingLots.json');

            await Lot.insertMany(lots);
            console.log('Default lots created successfully');
        }
    } catch (error) {
        console.error('Error creating default lots:', error);
    }
};

/**
 * Establishes a connection to the MongoDB database with retry logic
 * 
 * This function attempts to connect to MongoDB using the connection
 * string from environment variables. If connection fails, it will
 * retry with a configurable delay up to a maximum number of attempts.
 * After successful connection, it initializes default data.
 * 
 * @async
 * @param {number} retryCount - Maximum number of connection attempts
 * @param {number} delay - Delay in milliseconds between retry attempts
 * @returns {Promise<boolean>} True if connection is successful
 */
const connectDB = async (retryCount = 3, delay = 3000) => {
    let attempts = 0;

    while (attempts < retryCount) {
        try {
            console.log(`MongoDB connection attempt ${attempts + 1}/${retryCount}`);

            const conn = await mongoose.connect(process.env.MONGODB_URI);

            console.log(`MongoDB Connected: ${conn.connection.host}`);

            // Create default admin and lots after DB connection
            await createDefaultAdmin();
            await createDefaultLots();

            return true;
        } catch (error) {
            attempts++;

            console.error('MongoDB connection error:', error.message);

            // Check if it's a credential/auth error
            if (error.message.includes('Authentication failed') ||
                error.message.includes('bad auth') ||
                error.message.includes('not authorized')) {
                console.error('MongoDB authentication failed. Please check your credentials in .env file');
                process.exit(1); // Exit immediately for auth errors
            }

            // If we've reached max retries, exit
            if (attempts >= retryCount) {
                console.error('Maximum MongoDB connection attempts reached. Server will now exit.');
                process.exit(1);
            }

            // Otherwise wait and retry
            console.log(`Retrying in ${delay / 1000} seconds...`);
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
};

// Handling connection events
mongoose.connection.on('connected', () => {
    console.log('Mongoose connected to DB');
});

mongoose.connection.on('error', (err) => {
    console.error('Mongoose connection error:', err.message);
});

mongoose.connection.on('disconnected', () => {
    console.log('Mongoose disconnected');
});

// Handle app termination and close mongoose connection properly
process.on('SIGINT', async () => {
    await mongoose.connection.close();
    console.log('Mongoose connection closed due to app termination');
    process.exit(0);
});

// Shared by every request that this Vercel instance handles
let connection = null;

/**
 * Connects once per Vercel instance. Unlike connectDB, a failure doesn't stop
 * the process: the request fails and the next one tries again.
 * 
 * @returns {Promise<void>}
 */
const connectOnce = () => {
    if (!connection) {
        connection = (async () => {
            await mongoose.connect(process.env.MONGODB_URI, {
                dbName: 'parkwise', // Vercel's Atlas connection string doesn't name one
                maxPoolSize: 5,
                serverSelectionTimeoutMS: 8000
            });
            require('@vercel/functions').attachDatabasePool(mongoose.connection.getClient());
            await createDefaultAdmin();
            await createDefaultLots();
        })().catch((error) => {
            connection = null;
            throw error;
        });
    }
    return connection;
};

module.exports = { connectDB, connectOnce };