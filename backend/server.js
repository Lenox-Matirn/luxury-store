const express = require('express');
const axios = require('axios');
const cors = require('cors');
require('dotenv').config();
const { initializeDatabase } = require('./database');

const app = express();
app.use(cors());
app.use(express.json());

let dbPool;

// Initialize Database
initializeDatabase().then(pool => {
    dbPool = pool;
}).catch(err => {
    console.error("Critical: Database initialization failed", err);
});

// ==========================================
// DARAJA API CREDENTIALS (Securely from process.env)
// ==========================================
const CONSUMER_KEY = process.env.DARAJA_CONSUMER_KEY;
const CONSUMER_SECRET = process.env.DARAJA_CONSUMER_SECRET;
const PASSKEY = process.env.DARAJA_PASSKEY;
const SHORTCODE = process.env.DARAJA_SHORTCODE || '174379'; 
const CALLBACK_URL = process.env.DARAJA_CALLBACK_URL || 'https://preelective-elza-strenuous.ngrok-free.dev/callback';

// Middleware to generate Daraja Token
const generateToken = async (req, res, next) => {
    const auth = Buffer.from(`${CONSUMER_KEY}:${CONSUMER_SECRET}`).toString('base64');
    try {
        const response = await axios.get('https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials', {
            headers: { Authorization: `Basic ${auth}` }
        });
        req.mpesaToken = response.data.access_token;
        next();
    } catch (error) {
        console.error("Token generation failed:", error.message);
        res.status(400).json({ error: "Failed to generate M-Pesa token" });
    }
};

// API: Get Products from SQLite
app.get('/api/products', async (req, res) => {
    try {
        if (!dbPool) return res.status(503).json({ error: "Database not ready" });
        const rows = await dbPool.all('SELECT * FROM products');
        res.json(rows);
    } catch (error) {
        console.error("Failed to fetch products:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

// API: Subscribe to Newsletter
app.post('/api/subscribe', async (req, res) => {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: "Email is required" });

    try {
        if (!dbPool) return res.status(503).json({ error: "Database not ready" });
        await dbPool.run('INSERT INTO subscribers (email) VALUES (?)', [email]);
        res.json({ message: "Subscription successful!" });
    } catch (error) {
        if (error.errno === 19 || (error.message && error.message.includes('UNIQUE'))) {
            return res.status(400).json({ error: "Email already subscribed" });
        }
        console.error("Subscription failed:", error);
        res.status(500).json({ error: "Failed to subscribe" });
    }
});

// STK Push
app.post('/stkpush', generateToken, async (req, res) => {
    let { phone, amount } = req.body;

    if (phone.startsWith('0')) {
        phone = `254${phone.substring(1)}`;
    } else if (phone.startsWith('+')) {
        phone = phone.substring(1);
    } else if (phone.startsWith('7') || phone.startsWith('1')) {
        phone = `254${phone}`;
    }

    const timestamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, -3);
    const password = Buffer.from(`${SHORTCODE}${PASSKEY}${timestamp}`).toString('base64');

    try {
        const response = await axios.post('https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest', {
            BusinessShortCode: SHORTCODE,
            Password: password,
            Timestamp: timestamp,
            TransactionType: 'CustomerPayBillOnline',
            Amount: amount,
            PartyA: phone,
            PartyB: SHORTCODE,
            PhoneNumber: phone,
            CallBackURL: CALLBACK_URL,
            AccountReference: 'Luxury Store Kenya',
            TransactionDesc: 'Payment for Sneakers'
        }, {
            headers: { Authorization: `Bearer ${req.mpesaToken}` }
        });

        res.json({ message: "STK push initiated successfully", data: response.data });
    } catch (error) {
        console.error("STK Push failed:", error.response ? error.response.data : error.message);
        res.status(400).json({ error: "Failed to initiate STK push", details: error.response?.data });
    }
});

app.post('/callback', (req, res) => {
    console.log("---------- DARAJA CALLBACK RECEIVED ----------");
    console.log(JSON.stringify(req.body, null, 2));
    res.json({ ResultCode: 0, ResultDesc: "Accepted" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});
