const express = require('express');
const cors = require('cors');
const axios = require('axios');
const bodyParser = require('body-parser');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

/**
 * POST /api/appMatcher
 * Proxies request to the external App Matcher API
 * This bypasses CORS errors by routing through backend
 */
app.post('/api/appMatcher', async (req, res) => {
    try {
        console.log('Received request:', req.body);

        const externalApiUrl = 'https://App-Matcher-intelligent-ostrich-cu.cfapps.us10-001.hana.ondemand.com/match_app';

        const response = await axios.post(externalApiUrl, req.body, {
            headers: {
                'Content-Type': 'application/json'
            },
            timeout: 30000
        });

        console.log('API Response:', response.data);
        res.json(response.data);

    } catch (error) {
        console.error('Error calling external API:', error.message);
        res.status(500).json({
            error: 'Failed to call external API',
            message: error.message,
            details: error.response?.data || null
        });
    }
});

/**
 * Health check endpoint
 */
app.get('/health', (req, res) => {
    res.json({ status: 'Backend server is running' });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
    console.log(`Backend server running on http://localhost:${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/health`);
    console.log(`App Matcher proxy: POST http://localhost:${PORT}/api/appMatcher`);
});
