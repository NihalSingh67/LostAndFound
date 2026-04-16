const express = require('express');
const path = require('path');
const fs = require('fs'); 
const bcrypt = require('bcryptjs'); 
const jwt = require('jsonwebtoken');
const { Pool } = require('pg'); 
const multer = require('multer'); 

const app = express();
const PORT = process.env.PORT || 3000;

// Database Connection
const connectionString = 'postgresql://postgres:JKB@12345@localhost:5432/lostandfound';
const pool = new Pool({ connectionString: connectionString });

pool.connect((err, client, release) => {
    if (err) return console.error('Error acquiring client', err.stack);
    console.log('Successfully connected to PostgreSQL database!');
    client.release();
});

const JWT_SECRET = 'your-super-secret-key-that-no-one-knows';

// File Uploads (Multer)
const uploadDir = path.join(__dirname, 'public/uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

// Authentication Middleware
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; 
    if (token == null) return res.status(401).json({ message: 'No token provided.' });

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
        if (err) return res.status(403).json({ message: 'Token is invalid.' });
        req.user = decoded.user; 
        next();
    });
}

// Middleware setup
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(uploadDir));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// HTML Pages
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'views', 'index.html')));
app.get('/login.html', (req, res) => res.sendFile(path.join(__dirname, 'views', 'login.html')));
app.get('/signup.html', (req, res) => res.sendFile(path.join(__dirname, 'views', 'signup.html')));
app.get('/lost.html', (req, res) => res.sendFile(path.join(__dirname, 'views', 'lost.html')));
app.get('/market.html', (req, res) => res.sendFile(path.join(__dirname, 'views', 'market.html')));
app.get('/dashboard.html', (req, res) => res.sendFile(path.join(__dirname, 'views', 'dashboard.html')));

// --- API ROUTES ---

// Auth
app.post('/api/signup', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' });
    try {
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);
        const query = 'INSERT INTO users(email, password_hash) VALUES($1, $2) RETURNING user_id';
        await pool.query(query, [email, passwordHash]);
        res.status(201).json({ message: 'User created successfully.' });
    } catch (error) {
        if (error.code === '23505') return res.status(409).json({ message: 'Email already in use.' });
        res.status(500).json({ message: 'Server error during signup.' });
    }
});

app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' });
    try {
        const query = 'SELECT * FROM users WHERE email = $1';
        const { rows } = await pool.query(query, [email]);
        if (rows.length === 0) return res.status(401).json({ message: 'Invalid email or password.' });
        
        const isMatch = await bcrypt.compare(password, rows[0].password_hash);
        if (!isMatch) return res.status(401).json({ message: 'Invalid email or password.' });
        
        const payload = { user: { id: rows[0].user_id, email: rows[0].email } };
        const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '1d' });
        res.status(200).json({ token });
    } catch (error) { res.status(500).json({ message: 'Server error during login.' }); }
});

// User Dashboard
app.get('/api/my-items', authenticateToken, async (req, res) => {
    const userId = req.user.id;
    try {
        const lostQuery = 'SELECT *, \'lost\' as type FROM lost_items WHERE user_id = $1 ORDER BY created_at DESC';
        const marketQuery = 'SELECT *, \'market\' as type FROM market_items WHERE user_id = $1 ORDER BY created_at DESC';
        const lostItems = await pool.query(lostQuery, [userId]);
        const marketItems = await pool.query(marketQuery, [userId]);
        res.json({ lost: lostItems.rows, market: marketItems.rows });
    } catch (error) { res.status(500).json({ message: 'Error fetching your items.' }); }
});

app.delete('/api/items/:type/:id', authenticateToken, async (req, res) => {
    const { type, id } = req.params;
    const userId = req.user.id;
    const table = type === 'lost' ? 'lost_items' : 'market_items';
    const idCol = type === 'lost' ? 'item_id' : 'market_id';

    try {
        const query = `DELETE FROM ${table} WHERE ${idCol} = $1 AND user_id = $2 RETURNING *`;
        const result = await pool.query(query, [id, userId]);
        if (result.rowCount === 0) return res.status(403).json({ message: "Unauthorized or item not found." });
        res.json({ message: "Item removed successfully." });
    } catch (error) { res.status(500).json({ message: "Server error during deletion." }); }
});

// Lost Items
app.get('/api/lost-items', authenticateToken, async (req, res) => {
    try {
        const { rows } = await pool.query('SELECT * FROM lost_items WHERE status = $1 ORDER BY created_at DESC', ['unclaimed']);
        res.status(200).json(rows);
    } catch (error) { res.status(500).json({ message: 'Server error.' }); }
});

app.post('/api/lost-items', authenticateToken, upload.single('itemPhoto'), async (req, res) => {
    const { itemName, location, contactInfo, description } = req.body;
    const userId = req.user.id;
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

    try {
        const query = `INSERT INTO lost_items (user_id, item_name, description, location_found, image_url, contact_info, status) 
                       VALUES ($1, $2, $3, $4, $5, $6, 'unclaimed') RETURNING *`;
        const params = [userId, itemName, description, location, imageUrl, contactInfo];
        const { rows } = await pool.query(query, params);
        res.status(201).json(rows[0]);
    } catch (error) { res.status(500).json({ message: 'Server error.' }); }
});

app.put('/api/lost-items/:id/claim', authenticateToken, async (req, res) => {
    try {
        const query = `UPDATE lost_items SET status = 'claimed', claimed_by_user_id = $1, updated_at = CURRENT_TIMESTAMP WHERE item_id = $2 AND status = 'unclaimed' RETURNING *;`;
        const { rows } = await pool.query(query, [req.user.id, req.params.id]);
        if (rows.length === 0) return res.status(404).json({ message: 'Item not found or already claimed.' });
        res.status(200).json({ message: 'Item claimed successfully.', item: rows[0] });
    } catch (error) { res.status(500).json({ message: 'Server error during item claim.' }); }
});

// Market Items
app.get('/api/market-items', authenticateToken, async (req, res) => {
    try {
        const { rows } = await pool.query('SELECT * FROM market_items WHERE status = $1 ORDER BY created_at DESC', ['available']);
        res.status(200).json(rows);
    } catch (error) { res.status(500).json({ message: 'Server error.' }); }
});

app.post('/api/market-items', authenticateToken, upload.single('itemPhoto'), async (req, res) => {
    const { itemName, price, contactEmail, description } = req.body;
    const userId = req.user.id;
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

    try {
        const query = `INSERT INTO market_items (user_id, item_name, description, price, image_url, contact_email, status) 
                       VALUES ($1, $2, $3, $4, $5, $6, 'available') RETURNING *`;
        const params = [userId, itemName, description, price, imageUrl, contactEmail];
        const { rows } = await pool.query(query, params);
        res.status(201).json(rows[0]);
    } catch (error) { res.status(500).json({ message: 'Server error.' }); }
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));