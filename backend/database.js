const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');

const initialProducts = [
    {
        id: "p1",
        title: "Prada Cloudbust Thunder",
        category: "men",
        price: 4000,
        image: "https://images.unsplash.com/photo-1607522370275-f14206abe5d3?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&q=80",
        stock: 3,
        popular: 1
    },
    {
        id: "p2",
        title: "Nike SB Dunk Low Fragment",
        category: "men",
        price: 3500,
        image: "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&q=80",
        stock: 12,
        popular: 0
    },
    {
        id: "p3",
        title: "Nike Dunk Low Photon Dust",
        category: "women",
        price: 3500,
        image: "https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&q=80",
        stock: 2,
        popular: 1
    },
    {
        id: "p4",
        title: "Travis Scott Jordan 1 Low Golf",
        category: "men",
        price: 4000,
        image: "https://images.unsplash.com/photo-1575537302964-96cd47c06b1b?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&q=80",
        stock: 0,
        popular: 0
    },
    {
        id: "p5",
        title: "Adidas Samba White/Black",
        category: "women",
        price: 3500,
        image: "https://images.unsplash.com/photo-1511556532299-8f662fc26c06?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&q=80",
        stock: 8,
        popular: 0
    },
    {
        id: "p6",
        title: "Zephyr Run",
        category: "women",
        price: 3500,
        image: "https://images.unsplash.com/photo-1508215885820-4585e56135c8?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&q=80",
        stock: 1,
        popular: 1
    }
];

async function initializeDatabase() {
    try {
        const db = await open({
            filename: path.join(__dirname, 'database.sqlite'),
            driver: sqlite3.Database
        });

        console.log('📦 Connected to SQLite Database');

        // Create Tables
        await db.exec(`
            CREATE TABLE IF NOT EXISTS products (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                price INTEGER NOT NULL,
                image TEXT NOT NULL,
                stock INTEGER NOT NULL,
                popular INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS subscribers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE NOT NULL,
                subscribed_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
        `);

        // Check if products exist, otherwise seed
        const row = await db.get('SELECT COUNT(*) as count FROM products');
        if (row.count === 0) {
            console.log('🌱 Seeding initial products into SQLite...');
            for (const product of initialProducts) {
                await db.run(
                    'INSERT INTO products (id, title, category, price, image, stock, popular) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    [
                        product.id,
                        product.title,
                        product.category,
                        product.price,
                        product.image,
                        product.stock,
                        product.popular
                    ]
                );
            }
            console.log('✅ Products seeded successfully.');
        }

        return db;
    } catch (error) {
        console.error('❌ SQLite Database initialization failed:', error);
        throw error;
    }
}

module.exports = { initializeDatabase };
